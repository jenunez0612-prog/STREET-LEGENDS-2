import { CARS, createDefaultCustomization, DEFAULT_UPGRADES } from './data';
import { CareerSave, GameSettings } from './types';

const STORAGE_KEY = 'street_legends_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  controlMode: 'botones',
  steeringSensitivity: 1.0,
  gearbox: 'auto',
  cameraMode: 'chase',
  graphicsQuality: 'alta',
  motionBlur: true,
  volumetricFog: true,
  soundEnabled: true,
  engineVolume: 0.7,
  timeOverride: 'auto',
  weatherOverride: 'auto',
};

export function createInitialSave(): CareerSave {
  const starter = CARS[0];
  return {
    version: 1,
    driverName: 'Piloto',
    cash: 5500,
    rep: 0,
    level: 1,
    activeCarId: starter.id,
    ownedCars: [
      {
        carId: starter.id,
        upgrades: { ...DEFAULT_UPGRADES },
        customization: createDefaultCustomization(starter.baseColor),
        wins: 0,
        distanceKm: 0,
      },
    ],
    defeatedBosses: [],
    completedEvents: [],
    bestTimes: {},
    bestSpeeds: {},
    claimedObjectives: [],
    unlockedCosmetics: [],
    stats: {
      races: 0,
      wins: 0,
      upgrades: 0,
      cleanRaces: 0,
      topSpeedKmh: 0,
      totalEarnings: 0,
      driftMeters: 0,
    },
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadCareerSave(): CareerSave {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw) as Partial<CareerSave>;
    const base = createInitialSave();
    return {
      ...base,
      ...parsed,
      ownedCars:
        Array.isArray(parsed.ownedCars) && parsed.ownedCars.length > 0
          ? parsed.ownedCars.map((oc) => ({
              ...oc,
              upgrades: { ...DEFAULT_UPGRADES, ...(oc.upgrades ?? {}) },
              customization: {
                ...createDefaultCustomization(CARS.find((c) => c.id === oc.carId)?.baseColor ?? '#cbd5e1'),
                ...(oc.customization ?? {}),
              },
            }))
          : base.ownedCars,
      stats: { ...base.stats, ...(parsed.stats ?? {}) },
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
      defeatedBosses: Array.isArray(parsed.defeatedBosses) ? parsed.defeatedBosses : [],
      completedEvents: Array.isArray(parsed.completedEvents) ? parsed.completedEvents : [],
      bestTimes: parsed.bestTimes ?? {},
      bestSpeeds: parsed.bestSpeeds ?? {},
      claimedObjectives: Array.isArray(parsed.claimedObjectives) ? parsed.claimedObjectives : [],
      unlockedCosmetics: Array.isArray(parsed.unlockedCosmetics) ? parsed.unlockedCosmetics : [],
    };
  } catch {
    return createInitialSave();
  }
}

export function persistCareerSave(save: CareerSave): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetCareerSave(): CareerSave {
  const fresh = createInitialSave();
  persistCareerSave(fresh);
  return fresh;
}
