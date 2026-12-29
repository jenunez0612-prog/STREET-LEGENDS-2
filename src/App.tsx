import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flag, Settings } from 'lucide-react';
import { EventsPanel } from './components/EventsPanel';
import { GaragePanel } from './components/GaragePanel';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RaceHUD } from './components/RaceHUD';
import { SettingsModal } from './components/SettingsModal';
import {
  CAREER_OBJECTIVES,
  computeCarSpecs,
  createDefaultCustomization,
  DEFAULT_UPGRADES,
  formatCash,
  getBossById,
  getCarById,
  getDriverRankTitle,
  getLevelFromRep,
  getUpgradeCost,
} from './game/data';
import { StreetLegendsEngine } from './game/engine';
import { loadCareerSave, persistCareerSave, resetCareerSave } from './game/storage';
import {
  CameraMode,
  CarCustomization,
  CareerSave,
  GameSettings,
  InputState,
  RaceEvent,
  RaceHUDSnapshot,
  RaceResultSummary,
  UpgradeKey,
} from './game/types';

type GarageTab = 'garaje' | 'concesionario' | 'mejoras' | 'taller';

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<StreetLegendsEngine | null>(null);

  const [save, setSave] = useState<CareerSave>(() => loadCareerSave());
  const saveRef = useRef<CareerSave>(save);
  saveRef.current = save;

  const [screen, setScreen] = useState<'garage' | 'race'>('garage');
  const [garageTab, setGarageTab] = useState<GarageTab>('garaje');
  const [previewCarId, setPreviewCarId] = useState<string | null>(null);
  const [showEvents, setShowEvents] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [activeEvent, setActiveEvent] = useState<RaceEvent | null>(null);
  const activeEventRef = useRef<RaceEvent | null>(null);
  activeEventRef.current = activeEvent;

  const [hud, setHud] = useState<RaceHUDSnapshot | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const updateSave = useCallback((updater: (prev: CareerSave) => CareerSave) => {
    setSave((prev) => {
      const next = updater(prev);
      persistCareerSave(next);
      return next;
    });
  }, []);

  const activeOwned = useMemo(
    () => save.ownedCars.find((c) => c.carId === save.activeCarId) ?? save.ownedCars[0],
    [save.ownedCars, save.activeCarId],
  );
  const activeCarDef = useMemo(() => getCarById(activeOwned.carId), [activeOwned.carId]);
  const playerSpecs = useMemo(
    () => computeCarSpecs(activeCarDef, activeOwned.upgrades, activeOwned.customization),
    [activeCarDef, activeOwned.upgrades, activeOwned.customization],
  );

  // Handle race completion rewards & progression
  const handleRaceComplete = useCallback(
    (result: RaceResultSummary) => {
      const ev = activeEventRef.current;
      if (!ev) return;

      updateSave((prev) => {
        const nextRep = prev.rep + result.repEarned;
        const nextLevel = getLevelFromRep(nextRep);
        const completed = result.won && !prev.completedEvents.includes(ev.id)
          ? [...prev.completedEvents, ev.id]
          : prev.completedEvents;

        let defeatedBosses = prev.defeatedBosses;
        let ownedCars = prev.ownedCars.map((oc) =>
          oc.carId === prev.activeCarId
            ? { ...oc, wins: oc.wins + (result.won ? 1 : 0) }
            : oc,
        );

        if (result.won && ev.bossId) {
          if (!defeatedBosses.includes(ev.bossId)) {
            defeatedBosses = [...defeatedBosses, ev.bossId];
          }
          const boss = getBossById(ev.bossId);
          if (boss?.unlocksCarId && !ownedCars.some((c) => c.carId === boss.unlocksCarId)) {
            const unlocked = getCarById(boss.unlocksCarId);
            ownedCars = [
              ...ownedCars,
              {
                carId: unlocked.id,
                upgrades: { ...DEFAULT_UPGRADES },
                customization: createDefaultCustomization(unlocked.baseColor),
                wins: 0,
                distanceKm: 0,
              },
            ];
          }
        }

        const prevBestTime = prev.bestTimes[ev.id];
        const bestTimes =
          !result.eliminated && (prevBestTime === undefined || result.elapsedSec < prevBestTime)
            ? { ...prev.bestTimes, [ev.id]: result.elapsedSec }
            : prev.bestTimes;

        const prevBestSpeed = prev.bestSpeeds[ev.id] ?? 0;
        const bestSpeeds =
          result.topSpeedKmh > prevBestSpeed
            ? { ...prev.bestSpeeds, [ev.id]: result.topSpeedKmh }
            : prev.bestSpeeds;

        return {
          ...prev,
          cash: prev.cash + result.totalCash,
          rep: nextRep,
          level: nextLevel,
          completedEvents: completed,
          defeatedBosses,
          ownedCars,
          bestTimes,
          bestSpeeds,
          stats: {
            ...prev.stats,
            races: prev.stats.races + 1,
            wins: prev.stats.wins + (result.won ? 1 : 0),
            cleanRaces: prev.stats.cleanRaces + (result.cleanBonusCash > 0 ? 1 : 0),
            topSpeedKmh: Math.max(prev.stats.topSpeedKmh, result.topSpeedKmh),
            totalEarnings: prev.stats.totalEarnings + result.totalCash,
          },
        };
      });
    },
    [updateSave],
  );

  // Initialize Three.js Engine once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new StreetLegendsEngine(el, saveRef.current.settings, {
      onHUDUpdate: (snapshot) => setHud(snapshot),
      onRaceComplete: handleRaceComplete,
      onContextLost: () => setContextLost(true),
    });
    engineRef.current = engine;

    const initialOwned =
      saveRef.current.ownedCars.find((c) => c.carId === saveRef.current.activeCarId) ??
      saveRef.current.ownedCars[0];
    engine.showGarage(getCarById(initialOwned.carId), initialOwned.customization);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleRaceComplete]);

  // Keep 3D showroom car synced when user switches car, previews dealership car, or customizes
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || screen !== 'garage') return;
    if (garageTab === 'concesionario' && previewCarId) {
      const def = getCarById(previewCarId);
      const owned = save.ownedCars.find((c) => c.carId === def.id);
      engine.updateGarageCar(def, owned ? owned.customization : createDefaultCustomization(def.baseColor));
    } else {
      engine.updateGarageCar(activeCarDef, activeOwned.customization);
    }
  }, [screen, garageTab, previewCarId, activeCarDef, activeOwned.customization, save.ownedCars]);

  // Actions
  const handleSelectCar = (carId: string) => {
    updateSave((prev) => ({ ...prev, activeCarId: carId }));
  };

  const handleBuyCar = (carId: string) => {
    const def = getCarById(carId);
    updateSave((prev) => {
      if (prev.ownedCars.some((c) => c.carId === carId)) return prev;
      if (prev.cash < def.price || prev.rep < def.unlockRep) return prev;
      if (def.unlockBossId && !prev.defeatedBosses.includes(def.unlockBossId)) return prev;
      return {
        ...prev,
        cash: prev.cash - def.price,
        activeCarId: carId,
        ownedCars: [
          ...prev.ownedCars,
          {
            carId,
            upgrades: { ...DEFAULT_UPGRADES },
            customization: createDefaultCustomization(def.baseColor),
            wins: 0,
            distanceKm: 0,
          },
        ],
      };
    });
    setPreviewCarId(null);
    setGarageTab('garaje');
  };

  const handleUpgrade = (key: UpgradeKey) => {
    updateSave((prev) => {
      const owned = prev.ownedCars.find((c) => c.carId === prev.activeCarId);
      if (!owned) return prev;
      const lvl = owned.upgrades[key];
      if (lvl >= 5) return prev;
      const cost = getUpgradeCost(getCarById(owned.carId), key, lvl);
      if (prev.cash < cost) return prev;
      return {
        ...prev,
        cash: prev.cash - cost,
        stats: { ...prev.stats, upgrades: prev.stats.upgrades + 1 },
        ownedCars: prev.ownedCars.map((c) =>
          c.carId === owned.carId
            ? { ...c, upgrades: { ...c.upgrades, [key]: lvl + 1 } }
            : c,
        ),
      };
    });
  };

  const handleUpdateCustomization = (
    patch: Partial<CarCustomization>,
    cost: number,
    unlockKey?: string,
  ) => {
    updateSave((prev) => {
      if (prev.cash < cost) return prev;
      const unlockedCosmetics =
        unlockKey && !prev.unlockedCosmetics.includes(unlockKey)
          ? [...prev.unlockedCosmetics, unlockKey]
          : prev.unlockedCosmetics;
      return {
        ...prev,
        cash: prev.cash - cost,
        unlockedCosmetics,
        ownedCars: prev.ownedCars.map((c) =>
          c.carId === prev.activeCarId
            ? { ...c, customization: { ...c.customization, ...patch } }
            : c,
        ),
      };
    });
  };

  const handleStartEvent = (event: RaceEvent) => {
    const engine = engineRef.current;
    if (!engine) return;
    setActiveEvent(event);
    setShowEvents(false);
    setScreen('race');
    engine.unlockAudio();
    engine.startRace(
      event,
      activeCarDef,
      activeOwned.upgrades,
      activeOwned.customization,
      save.rep,
      save.completedEvents,
    );
  };

  const handleRestartRace = () => {
    if (activeEvent) handleStartEvent(activeEvent);
  };

  const handleExitRace = () => {
    const engine = engineRef.current;
    setScreen('garage');
    setHud(null);
    if (engine) {
      engine.exitRaceToGarage(activeCarDef, activeOwned.customization);
    }
  };

  const handleClaimObjective = (objId: string) => {
    const obj = CAREER_OBJECTIVES.find((o) => o.id === objId);
    if (!obj) return;
    updateSave((prev) => {
      if (prev.claimedObjectives.includes(objId)) return prev;
      const nextRep = prev.rep + obj.rewardRep;
      return {
        ...prev,
        cash: prev.cash + obj.rewardCash,
        rep: nextRep,
        level: getLevelFromRep(nextRep),
        claimedObjectives: [...prev.claimedObjectives, objId],
      };
    });
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    updateSave((prev) => {
      const nextSettings = { ...prev.settings, ...patch };
      engineRef.current?.updateSettings(nextSettings);
      return { ...prev, settings: nextSettings };
    });
  };

  const handleResetCareer = () => {
    const fresh = resetCareerSave();
    setSave(fresh);
    setShowSettings(false);
    setPreviewCarId(null);
    setGarageTab('garaje');
    if (screen === 'race') {
      setScreen('garage');
      setHud(null);
    }
    const car = getCarById(fresh.activeCarId);
    engineRef.current?.updateSettings(fresh.settings);
    engineRef.current?.showGarage(car, fresh.ownedCars[0].customization);
  };

  const handleCycleCamera = (): CameraMode => {
    const next = engineRef.current?.cycleCamera() ?? save.settings.cameraMode;
    handleUpdateSettings({ cameraMode: next });
    return next;
  };

  const handleTouchInput = (partial: Partial<InputState>) => {
    engineRef.current?.setTouchInput(partial);
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0a0b0e]">
      {/* Isolated Full-Viewport WebGL Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {contextLost && (
        <div className="fixed inset-0 z-50 bg-[#0a0b0e] flex items-center justify-center p-6 text-center">
          <div>
            <h1 className="font-display text-2xl font-bold mb-2">Contexto 3D interrumpido</h1>
            <p className="text-sm text-white/65 mb-4">
              Recarga la página para restaurar el motor gráfico WebGL.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 rounded-lg bg-amber-500 text-[#0a0b0e] font-semibold text-sm"
            >
              Recargar
            </button>
          </div>
        </div>
      )}

      {/* Garage Top Bar */}
      {screen === 'garage' && (
        <header className="pointer-events-auto fixed top-0 left-0 right-0 z-20 px-safe pt-safe">
          <div className="flex items-center justify-between gap-4 px-2 sm:px-4 py-2 bg-[#0a0c12]/86 border border-white/10 rounded-xl mx-auto max-w-6xl">
            <div className="font-display text-lg sm:text-xl font-bold tracking-tight whitespace-nowrap shrink-0">
              Street <span className="text-amber-400">Legends</span>
            </div>

            <div className="hidden sm:flex items-center gap-2 text-xs text-white/75 tabular-nums whitespace-nowrap">
              <span className="font-mono font-bold text-amber-400 text-sm">{formatCash(save.cash)}</span>
              <span aria-hidden="true">·</span>
              <span>{save.rep} REP</span>
              <span aria-hidden="true">·</span>
              <span>Niv. {save.level} {getDriverRankTitle(save.level)}</span>
              <span aria-hidden="true">·</span>
              <span>{save.defeatedBosses.length}/5 líderes</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="sm:hidden font-mono font-bold text-amber-400 text-xs tabular-nums">
                {formatCash(save.cash)}
              </span>
              <PWAInstallButton compact />
              <button
                onClick={() => setShowSettings(true)}
                className="min-h-[40px] min-w-[40px] rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/80 hover:bg-white/10 transition"
                aria-label="Ajustes"
              >
                <Settings className="w-4 h-4" />
              </button>
              <button
                onClick={() => setShowEvents(true)}
                className="min-h-[40px] px-4 rounded-lg bg-amber-500 text-[#0a0b0e] font-display font-bold text-sm flex items-center gap-1.5 hover:bg-amber-400 active:scale-95 transition whitespace-nowrap shrink-0"
              >
                <Flag className="w-4 h-4" />
                Correr
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Garage / Dealership / Upgrades / Workshop Bottom Dock */}
      {screen === 'garage' && !showEvents && !showSettings && (
        <GaragePanel
          save={save}
          activeTab={garageTab}
          onSelectTab={setGarageTab}
          onSelectCar={handleSelectCar}
          onPreviewCar={setPreviewCarId}
          onBuyCar={handleBuyCar}
          onUpgrade={handleUpgrade}
          onUpdateCustomization={handleUpdateCustomization}
          previewCarId={previewCarId}
        />
      )}

      {/* Career Events, Bosses & Objectives Modal */}
      {screen === 'garage' && showEvents && (
        <EventsPanel
          save={save}
          playerPI={playerSpecs.performanceIndex}
          onStartEvent={handleStartEvent}
          onClaimObjective={handleClaimObjective}
          onClose={() => setShowEvents(false)}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          settings={save.settings}
          onChange={handleUpdateSettings}
          onResetCareer={handleResetCareer}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Live Race HUD */}
      {screen === 'race' && hud && activeEvent && (
        <RaceHUD
          hud={hud}
          settings={save.settings}
          eventTitle={activeEvent.title}
          targetTimeSec={activeEvent.targetTimeSec}
          targetSpeedKmh={activeEvent.targetSpeedKmh}
          onTouchInput={handleTouchInput}
          onCycleCamera={handleCycleCamera}
          onTogglePause={() => engineRef.current?.togglePause()}
          onRestart={handleRestartRace}
          onExit={handleExitRace}
        />
      )}
      <OfflineIndicator />
    </div>
  );
}
