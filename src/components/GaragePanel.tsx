import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Lock, Wrench } from 'lucide-react';
import {
  AERO_KIT_OPTIONS,
  BUMPER_OPTIONS,
  CARS,
  computeCarSpecs,
  DECAL_OPTIONS,
  formatCash,
  getCarById,
  getUpgradeCost,
  HOOD_OPTIONS,
  NEON_OPTIONS,
  PAINT_COLORS,
  PAINT_FINISHES,
  RIM_COLORS,
  RIM_OPTIONS,
  SKIRT_OPTIONS,
  SPOILER_OPTIONS,
  UPGRADE_CATEGORIES,
  VINYL_OPTIONS,
} from '../game/data';
import { CarCustomization, CareerSave, UpgradeKey } from '../game/types';

type SubTab = 'garaje' | 'concesionario' | 'mejoras' | 'taller';
type CustomGroup = 'pintura' | 'vinilos' | 'ruedas' | 'aero' | 'neon';

interface GaragePanelProps {
  save: CareerSave;
  activeTab: SubTab;
  onSelectTab: (tab: SubTab) => void;
  onSelectCar: (carId: string) => void;
  onPreviewCar: (carId: string | null) => void;
  onBuyCar: (carId: string) => void;
  onUpgrade: (key: UpgradeKey) => void;
  onUpdateCustomization: (patch: Partial<CarCustomization>, cost: number, unlockKey?: string) => void;
  previewCarId: string | null;
}

export const GaragePanel: React.FC<GaragePanelProps> = ({
  save,
  activeTab,
  onSelectTab,
  onSelectCar,
  onPreviewCar,
  onBuyCar,
  onUpgrade,
  onUpdateCustomization,
  previewCarId,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [customGroup, setCustomGroup] = useState<CustomGroup>('pintura');
  const [dealerFilter, setDealerFilter] = useState<string>('todos');

  const activeOwned = save.ownedCars.find((c) => c.carId === save.activeCarId) ?? save.ownedCars[0];
  const displayCar = getCarById(activeTab === 'concesionario' && previewCarId ? previewCarId : activeOwned.carId);
  const displayOwned = save.ownedCars.find((c) => c.carId === displayCar.id);
  const specs = computeCarSpecs(
    displayCar,
    displayOwned ? displayOwned.upgrades : { engine: 0, turbo: 0, ecu: 0, transmission: 0, exhaust: 0, suspension: 0, tires: 0, brakes: 0, cooling: 0 },
    displayOwned ? displayOwned.customization : undefined,
  );

  const isOwned = Boolean(displayOwned);
  const repUnlocked = save.rep >= displayCar.unlockRep;
  const bossUnlocked = !displayCar.unlockBossId || save.defeatedBosses.includes(displayCar.unlockBossId);
  const canBuy = !isOwned && repUnlocked && bossUnlocked && save.cash >= displayCar.price;

  const custom = activeOwned.customization;

  const applyCosmetic = (key: string, patch: Partial<CarCustomization>, price: number, unlockRep: number) => {
    if (save.rep < unlockRep) return;
    const alreadyOwned = save.unlockedCosmetics.includes(key) || price === 0;
    const cost = alreadyOwned ? 0 : price;
    if (save.cash < cost) return;
    onUpdateCustomization(patch, cost, alreadyOwned ? undefined : key);
  };

  return (
    <div className="pointer-events-auto fixed bottom-0 left-0 right-0 z-20 flex flex-col items-center px-safe pb-safe">
      {/* Compact Vehicle Spec Strip & Collapse Toggle */}
      <div className="w-full max-w-5xl flex items-center justify-between gap-3 mb-2">
        <div className="bg-[#0d1016]/90 border border-white/10 rounded-lg px-4 py-2 flex items-center gap-4 min-w-0">
          <div className="min-w-0">
            <div className="text-[11px] text-white/55 truncate">
              {displayCar.brand} · {displayCar.carClass} · {displayCar.drivetrain}
            </div>
            <div className="font-display text-xl font-bold leading-tight truncate">
              {displayCar.name}
            </div>
          </div>
          <div className="hidden md:flex items-center gap-4 pl-3 border-l border-white/10 text-xs tabular-nums">
            <div>
              <div className="text-white/50">IP</div>
              <div className="font-display text-lg font-bold text-amber-400 leading-none">{specs.performanceIndex}</div>
            </div>
            <div>
              <div className="text-white/50">Potencia</div>
              <div className="font-mono font-semibold">{specs.horsepower} CV</div>
            </div>
            <div>
              <div className="text-white/50">Par</div>
              <div className="font-mono font-semibold">{specs.torqueNm} Nm</div>
            </div>
            <div>
              <div className="text-white/50">Máxima</div>
              <div className="font-mono font-semibold">{specs.topSpeedKmh} km/h</div>
            </div>
            <div>
              <div className="text-white/50">0-100</div>
              <div className="font-mono font-semibold">{specs.accel0to100}s</div>
            </div>
            <div>
              <div className="text-white/50">Peso</div>
              <div className="font-mono font-semibold">{specs.weightKg} kg</div>
            </div>
          </div>
        </div>

        <button
          onClick={() => setCollapsed((v) => !v)}
          className="min-h-[44px] px-3.5 rounded-lg bg-[#0d1016]/90 border border-white/10 text-xs font-medium text-white/85 flex items-center gap-1.5 hover:bg-white/10 transition shrink-0 whitespace-nowrap"
        >
          {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          {collapsed ? 'Mostrar panel' : 'Ocultar'}
        </button>
      </div>

      {/* Main Collapsible Bottom Dock */}
      {!collapsed && (
        <div className="w-full max-w-5xl bg-[#0d1016]/94 border border-white/12 rounded-xl overflow-hidden">
          {/* Segmented Sub-tabs */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10 overflow-x-auto">
            <div className="flex items-center gap-1">
              {([
                { id: 'garaje', label: 'Garaje' },
                { id: 'concesionario', label: 'Concesionario' },
                { id: 'mejoras', label: 'Mejoras' },
                { id: 'taller', label: 'Taller visual' },
              ] as Array<{ id: SubTab; label: string }>).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => {
                    onSelectTab(tab.id);
                    if (tab.id !== 'concesionario') onPreviewCar(null);
                  }}
                  className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                    activeTab === tab.id
                      ? 'bg-amber-500 text-[#0a0b0e]'
                      : 'text-white/70 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab === 'concesionario' && !isOwned && (
              <button
                onClick={() => canBuy && onBuyCar(displayCar.id)}
                disabled={!canBuy}
                className={`min-h-[38px] px-4 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition tabular-nums ${
                  canBuy
                    ? 'bg-emerald-500 text-[#0a0b0e] hover:bg-emerald-400'
                    : 'bg-white/10 text-white/40 cursor-not-allowed'
                }`}
              >
                {!bossUnlocked
                  ? 'Derrota a Luna Vega'
                  : !repUnlocked
                    ? `Requiere ${displayCar.unlockRep} REP`
                    : `Comprar ${formatCash(displayCar.price)}`}
              </button>
            )}
          </div>

          {/* Content Area */}
          <div className="p-3 max-h-[215px] overflow-y-auto custom-scroll">
            {/* GARAJE: Owned cars */}
            {activeTab === 'garaje' && (
              <div className="flex gap-2.5 overflow-x-auto pb-1">
                {save.ownedCars.map((oc) => {
                  const def = getCarById(oc.carId);
                  const s = computeCarSpecs(def, oc.upgrades, oc.customization);
                  const selected = oc.carId === save.activeCarId;
                  return (
                    <button
                      key={oc.carId}
                      onClick={() => onSelectCar(oc.carId)}
                      className={`min-w-[190px] text-left rounded-lg border p-3 transition shrink-0 ${
                        selected
                          ? 'bg-white/10 border-amber-400'
                          : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-[11px] text-white/55">{def.carClass}</span>
                        <span className="font-display text-sm font-bold text-amber-400 tabular-nums">
                          IP {s.performanceIndex}
                        </span>
                      </div>
                      <div className="font-display text-base font-bold leading-tight">{def.brand} {def.name}</div>
                      <div className="text-[11px] text-white/60 mt-1 tabular-nums">
                        {s.horsepower} CV · {def.drivetrain} · {oc.wins} victorias
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 mt-2.5 text-[10px] text-white/65 tabular-nums">
                        <div>Agarre {s.grip}</div>
                        <div>Freno {s.braking}</div>
                        <div>Curva {s.cornering}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* CONCESIONARIO: All 20 vehicles with category filter */}
            {activeTab === 'concesionario' && (
              <div className="space-y-2">
                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  {[
                    { id: 'todos', label: 'Todos (20)' },
                    { id: 'compact', label: 'Compacto / Hatch' },
                    { id: 'sedan', label: 'Sedán / Wagon' },
                    { id: 'coupe', label: 'Coupé / JDM' },
                    { id: 'muscle', label: 'Muscle' },
                    { id: 'suv', label: 'SUV / Pick-up' },
                    { id: 'roadster', label: 'Roadster' },
                    { id: 'super', label: 'Super / Hyper' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setDealerFilter(f.id)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition border ${
                        dealerFilter === f.id
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                          : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2.5 overflow-x-auto pb-1">
                  {CARS.filter((def) => {
                    if (dealerFilter === 'todos') return true;
                    if (dealerFilter === 'compact') return def.carClass === 'Compacto' || def.carClass === 'Hatchback';
                    if (dealerFilter === 'sedan') return def.carClass === 'Sedán Deportivo' || def.carClass === 'Sedán de Lujo' || def.carClass === 'Station Wagon';
                    if (dealerFilter === 'coupe') return def.carClass === 'Coupé Japonés' || def.carClass === 'Coupé Deportivo' || def.carClass === 'Deportivo Europeo';
                    if (dealerFilter === 'muscle') return def.carClass === 'Muscle Car';
                    if (dealerFilter === 'suv') return def.carClass === 'SUV / Todoterreno' || def.carClass === 'Pick-up';
                    if (dealerFilter === 'roadster') return def.carClass === 'Roadster';
                    if (dealerFilter === 'super') return def.carClass === 'Superdeportivo' || def.carClass === 'Hypercar';
                    return true;
                  }).map((def) => {
                    const owned = save.ownedCars.some((c) => c.carId === def.id);
                    const locked = save.rep < def.unlockRep || (def.unlockBossId ? !save.defeatedBosses.includes(def.unlockBossId) : false);
                    const active = displayCar.id === def.id;
                  return (
                    <button
                      key={def.id}
                      onClick={() => onPreviewCar(def.id)}
                      className={`min-w-[196px] text-left rounded-lg border p-3 transition shrink-0 ${
                        active
                          ? 'bg-white/10 border-amber-400'
                          : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07]'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-white/55 mb-1">
                        <span>{def.carClass}</span>
                        {locked && <Lock className="w-3.5 h-3.5 text-white/45" />}
                      </div>
                      <div className="font-display text-base font-bold leading-tight">{def.brand} {def.name}</div>
                      <div className="text-[11px] text-white/60 mt-1 tabular-nums">
                        {def.baseSpecs.horsepower} CV · {def.baseSpecs.topSpeedKmh} km/h · {def.drivetrain}
                      </div>
                      <div className="mt-2 font-mono text-xs font-semibold tabular-nums">
                        {owned ? (
                          <span className="text-emerald-400">En tu garaje</span>
                        ) : locked ? (
                          <span className="text-white/45">
                            {def.unlockBossId ? 'Líder final' : `${def.unlockRep} REP`}
                          </span>
                        ) : (
                          <span className="text-amber-400">{formatCash(def.price)}</span>
                        )}
                      </div>
                    </button>
                  );
                })}
                </div>
              </div>
            )}

            {/* MEJORAS MECÁNICAS: 9 categories */}
            {activeTab === 'mejoras' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {UPGRADE_CATEGORIES.map((cat) => {
                  const lvl = activeOwned.upgrades[cat.key];
                  const isMax = lvl >= cat.maxLevel;
                  const cost = isMax ? 0 : getUpgradeCost(getCarById(activeOwned.carId), cat.key, lvl);
                  const affordable = !isMax && save.cash >= cost;
                  return (
                    <div
                      key={cat.key}
                      className="rounded-lg bg-white/[0.04] border border-white/10 p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold">{cat.label}</span>
                          <span className="text-[11px] text-amber-400 font-mono tabular-nums">
                            Niv. {lvl}/{cat.maxLevel}
                          </span>
                        </div>
                        <p className="text-[11px] text-white/50 truncate">{cat.description}</p>
                        <div className="flex gap-1 mt-1.5">
                          {Array.from({ length: cat.maxLevel }).map((_, i) => (
                            <div
                              key={i}
                              className={`h-1.5 w-5 rounded-[1px] ${
                                i < lvl ? 'bg-amber-400' : 'bg-white/12'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      <button
                        onClick={() => affordable && onUpgrade(cat.key)}
                        disabled={!affordable}
                        className={`min-h-[40px] px-2.5 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 flex items-center gap-1 tabular-nums transition ${
                          isMax
                            ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                            : affordable
                              ? 'bg-amber-500 text-[#0a0b0e] hover:bg-amber-400'
                              : 'bg-white/10 text-white/40 cursor-not-allowed'
                        }`}
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        {isMax ? 'Máx.' : formatCash(cost)}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {/* TALLER VISUAL */}
            {activeTab === 'taller' && (
              <div className="space-y-3">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {([
                    { id: 'pintura', label: 'Pintura y acabado' },
                    { id: 'vinilos', label: 'Vinilos y pegatinas' },
                    { id: 'ruedas', label: 'Llantas y altura' },
                    { id: 'aero', label: 'Aero y carrocería' },
                    { id: 'neon', label: 'Neón y polarizado' },
                  ] as Array<{ id: CustomGroup; label: string }>).map((g) => (
                    <button
                      key={g.id}
                      onClick={() => setCustomGroup(g.id)}
                      className={`min-h-[34px] px-3 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition ${
                        customGroup === g.id
                          ? 'bg-white/15 text-white'
                          : 'text-white/55 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>

                {customGroup === 'pintura' && (
                  <div className="flex flex-col sm:flex-row gap-4">
                    <div className="flex flex-wrap gap-2 flex-1">
                      {PAINT_COLORS.map((c) => (
                        <button
                          key={c.hex}
                          onClick={() => onUpdateCustomization({ paintColor: c.hex }, 0)}
                          title={c.name}
                          className={`w-9 h-9 rounded-lg border-2 transition ${
                            custom.paintColor === c.hex ? 'border-amber-400 scale-105' : 'border-white/20'
                          }`}
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {PAINT_FINISHES.map((f) => {
                        const key = `finish_${f.id}`;
                        const owned = save.unlockedCosmetics.includes(key) || f.price === 0;
                        const locked = save.rep < f.unlockRep;
                        const active = custom.paintFinish === f.id;
                        return (
                          <button
                            key={f.id}
                            disabled={locked || (!owned && save.cash < f.price)}
                            onClick={() => applyCosmetic(key, { paintFinish: f.id }, f.price, f.unlockRep)}
                            className={`min-h-[38px] px-3 rounded-lg border text-xs font-medium tabular-nums transition ${
                              active
                                ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                : locked
                                  ? 'border-white/10 text-white/35 cursor-not-allowed'
                                  : 'border-white/15 bg-white/5 text-white hover:bg-white/10'
                            }`}
                          >
                            {f.label} {!owned && !locked ? `· ${formatCash(f.price)}` : locked ? `· ${f.unlockRep} REP` : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {customGroup === 'vinilos' && (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap gap-2">
                      {VINYL_OPTIONS.map((v) => {
                        const key = `vinyl_${v.id}`;
                        const owned = save.unlockedCosmetics.includes(key) || v.price === 0;
                        const locked = save.rep < v.unlockRep;
                        return (
                          <button
                            key={v.id}
                            disabled={locked || (!owned && save.cash < v.price)}
                            onClick={() => applyCosmetic(key, { vinyl: v.id }, v.price, v.unlockRep)}
                            className={`min-h-[36px] px-3 rounded-lg border text-xs font-medium tabular-nums transition ${
                              custom.vinyl === v.id
                                ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                : 'border-white/15 bg-white/5 text-white/85 disabled:text-white/35'
                            }`}
                          >
                            {v.label} {!owned && !locked ? `· ${formatCash(v.price)}` : locked ? `· ${v.unlockRep} REP` : ''}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-white/50">Color vinilo:</span>
                      {['#f59e0b', '#ef4444', '#f8fafc', '#111827', '#06b6d4', '#10b981', '#eab308'].map((hex) => (
                        <button
                          key={hex}
                          onClick={() => onUpdateCustomization({ vinylColor: hex }, 0)}
                          className={`w-6 h-6 rounded-md border-2 ${
                            custom.vinylColor === hex ? 'border-amber-400' : 'border-white/20'
                          }`}
                          style={{ backgroundColor: hex }}
                          aria-label={`Color de vinilo ${hex}`}
                        />
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-white/50">Pegatina:</span>
                      {DECAL_OPTIONS.map((d) => {
                        const key = `decal_${d.id}`;
                        const owned = save.unlockedCosmetics.includes(key) || d.price === 0;
                        const locked = save.rep < d.unlockRep;
                        return (
                          <button
                            key={d.id}
                            disabled={locked || (!owned && save.cash < d.price)}
                            onClick={() => applyCosmetic(key, { decal: d.id }, d.price, d.unlockRep)}
                            className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-medium tabular-nums transition ${
                              custom.decal === d.id
                                ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                : 'border-white/15 bg-white/5 text-white/80 disabled:text-white/35'
                            }`}
                          >
                            {d.label} {!owned && !locked ? `· ${formatCash(d.price)}` : ''}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {customGroup === 'ruedas' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {RIM_OPTIONS.map((r) => {
                        const key = `rim_${r.id}`;
                        const owned = save.unlockedCosmetics.includes(key) || r.price === 0;
                        const locked = save.rep < r.unlockRep;
                        return (
                          <button
                            key={r.id}
                            disabled={locked || (!owned && save.cash < r.price)}
                            onClick={() => applyCosmetic(key, { rimStyle: r.id }, r.price, r.unlockRep)}
                            className={`min-h-[36px] px-3 rounded-lg border text-xs font-medium tabular-nums ${
                              custom.rimStyle === r.id
                                ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                : 'border-white/15 bg-white/5 text-white/85 disabled:text-white/35'
                            }`}
                          >
                            {r.label} {!owned && !locked ? `· ${formatCash(r.price)}` : ''}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap items-center gap-4">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-white/50">Color:</span>
                        {RIM_COLORS.map((rc) => (
                          <button
                            key={rc.hex}
                            onClick={() => onUpdateCustomization({ rimColor: rc.hex }, 0)}
                            className={`w-7 h-7 rounded-md border-2 ${
                              custom.rimColor === rc.hex ? 'border-amber-400' : 'border-white/20'
                            }`}
                            style={{ backgroundColor: rc.hex }}
                            title={rc.name}
                          />
                        ))}
                      </div>
                      <label className="flex items-center gap-2 text-xs text-white/70">
                        <span>Altura suspensión</span>
                        <input
                          type="range"
                          min={-0.06}
                          max={0.04}
                          step={0.01}
                          value={custom.rideHeight}
                          onChange={(e) => onUpdateCustomization({ rideHeight: Number(e.target.value) }, 0)}
                          className="accent-amber-500"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {customGroup === 'aero' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div>
                      <div className="text-[11px] text-white/50 mb-1.5">Alerón</div>
                      <div className="flex flex-wrap gap-1.5">
                        {SPOILER_OPTIONS.map((o) => {
                          const key = `spoiler_${o.id}`;
                          const owned = save.unlockedCosmetics.includes(key) || o.price === 0;
                          const locked = save.rep < o.unlockRep;
                          return (
                            <button
                              key={o.id}
                              disabled={locked || (!owned && save.cash < o.price)}
                              onClick={() => applyCosmetic(key, { spoiler: o.id }, o.price, o.unlockRep)}
                              className={`min-h-[34px] px-2.5 rounded-lg border tabular-nums ${
                                custom.spoiler === o.id
                                  ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                  : 'border-white/15 bg-white/5 text-white/80 disabled:text-white/35'
                              }`}
                            >
                              {o.label} {!owned && !locked ? `· ${formatCash(o.price)}` : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-white/50 mb-1.5">Kit aerodinámico</div>
                      <div className="flex flex-wrap gap-1.5">
                        {AERO_KIT_OPTIONS.map((o) => {
                          const key = `aero_${o.id}`;
                          const owned = save.unlockedCosmetics.includes(key) || o.price === 0;
                          const locked = save.rep < o.unlockRep;
                          return (
                            <button
                              key={o.id}
                              disabled={locked || (!owned && save.cash < o.price)}
                              onClick={() => applyCosmetic(key, { aeroKit: o.id }, o.price, o.unlockRep)}
                              className={`min-h-[34px] px-2.5 rounded-lg border tabular-nums ${
                                custom.aeroKit === o.id
                                  ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                  : 'border-white/15 bg-white/5 text-white/80 disabled:text-white/35'
                              }`}
                            >
                              {o.label} {!owned && !locked ? `· ${formatCash(o.price)}` : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-white/50 mb-1.5">Parachoques / Splitter</div>
                      <div className="flex flex-wrap gap-1.5">
                        {BUMPER_OPTIONS.map((o) => {
                          const key = `bumper_${o.id}`;
                          const owned = save.unlockedCosmetics.includes(key) || o.price === 0;
                          const locked = save.rep < o.unlockRep;
                          return (
                            <button
                              key={o.id}
                              disabled={locked || (!owned && save.cash < o.price)}
                              onClick={() => applyCosmetic(key, { bumper: o.id }, o.price, o.unlockRep)}
                              className={`min-h-[34px] px-2.5 rounded-lg border tabular-nums ${
                                custom.bumper === o.id
                                  ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                  : 'border-white/15 bg-white/5 text-white/80 disabled:text-white/35'
                              }`}
                            >
                              {o.label} {!owned && !locked ? `· ${formatCash(o.price)}` : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-white/50 mb-1.5">Capó y faldones</div>
                      <div className="flex flex-wrap gap-1.5">
                        {HOOD_OPTIONS.map((o) => {
                          const key = `hood_${o.id}`;
                          const owned = save.unlockedCosmetics.includes(key) || o.price === 0;
                          const locked = save.rep < o.unlockRep;
                          return (
                            <button
                              key={o.id}
                              disabled={locked || (!owned && save.cash < o.price)}
                              onClick={() => applyCosmetic(key, { hood: o.id }, o.price, o.unlockRep)}
                              className={`min-h-[34px] px-2.5 rounded-lg border tabular-nums ${
                                custom.hood === o.id
                                  ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                  : 'border-white/15 bg-white/5 text-white/80 disabled:text-white/35'
                              }`}
                            >
                              {o.label}
                            </button>
                          );
                        })}
                        {SKIRT_OPTIONS.map((o) => {
                          const key = `skirt_${o.id}`;
                          const owned = save.unlockedCosmetics.includes(key) || o.price === 0;
                          const locked = save.rep < o.unlockRep;
                          return (
                            <button
                              key={o.id}
                              disabled={locked || (!owned && save.cash < o.price)}
                              onClick={() => applyCosmetic(key, { skirt: o.id }, o.price, o.unlockRep)}
                              className={`min-h-[34px] px-2.5 rounded-lg border tabular-nums ${
                                custom.skirt === o.id
                                  ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                  : 'border-white/15 bg-white/5 text-white/80 disabled:text-white/35'
                              }`}
                            >
                              Faldón {o.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {customGroup === 'neon' && (
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="flex flex-wrap gap-2">
                      {NEON_OPTIONS.map((n) => {
                        const key = `neon_${n.id}`;
                        const owned = save.unlockedCosmetics.includes(key) || n.price === 0;
                        const locked = save.rep < n.unlockRep;
                        return (
                          <button
                            key={n.id}
                            disabled={locked || (!owned && save.cash < n.price)}
                            onClick={() => applyCosmetic(key, { neonColor: n.hex }, n.price, n.unlockRep)}
                            className={`min-h-[36px] px-3 rounded-lg border text-xs font-medium flex items-center gap-2 tabular-nums ${
                              custom.neonColor === n.hex
                                ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                : 'border-white/15 bg-white/5 text-white/85 disabled:text-white/35'
                            }`}
                          >
                            {n.hex !== 'none' && (
                              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: n.hex }} />
                            )}
                            {n.label} {!owned && !locked ? `· ${formatCash(n.price)}` : ''}
                          </button>
                        );
                      })}
                    </div>
                    <label className="flex items-center gap-2 text-xs text-white/75">
                      <span>Polarizado</span>
                      <input
                        type="range"
                        min={0}
                        max={0.9}
                        step={0.05}
                        value={custom.tint}
                        onChange={(e) => onUpdateCustomization({ tint: Number(e.target.value) }, 0)}
                        className="accent-amber-500"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
