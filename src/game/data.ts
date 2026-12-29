import {
  AeroKit,
  BossDefinition,
  BumperStyle,
  CarCustomization,
  CarDefinition,
  CarSpecs,
  CarUpgrades,
  CareerObjective,
  DecalStyle,
  HoodStyle,
  PaintFinish,
  RaceEvent,
  RimStyle,
  SkirtStyle,
  SpoilerStyle,
  TrackDefinition,
  UpgradeKey,
  VinylStyle,
} from './types';

export const DEFAULT_UPGRADES: CarUpgrades = {
  engine: 0,
  turbo: 0,
  ecu: 0,
  transmission: 0,
  exhaust: 0,
  suspension: 0,
  tires: 0,
  brakes: 0,
  cooling: 0,
};

export function createDefaultCustomization(color: string): CarCustomization {
  return {
    paintColor: color,
    paintFinish: 'metalico',
    vinyl: 'ninguno',
    vinylColor: '#f59e0b',
    decal: 'ninguno',
    neonColor: 'none',
    rimStyle: 'sport5',
    rimColor: '#d4d8e0',
    spoiler: 'ninguno',
    bumper: 'serie',
    hood: 'serie',
    skirt: 'serie',
    tint: 0.35,
    rideHeight: 0,
    aeroKit: 'serie',
  };
}

export const CARS: CarDefinition[] = [
  {
    id: 'kiro_civic_rs',
    name: 'Civic RS',
    brand: 'Kiro',
    carClass: 'Hatchback',
    bodyStyle: 'hatch',
    drivetrain: 'FWD',
    engineSound: 'i4',
    price: 0,
    unlockRep: 0,
    baseColor: '#16a34a',
    baseSpecs: {
      topSpeedKmh: 210,
      accel0to100: 7.2,
      horsepower: 185,
      torqueNm: 240,
      weightKg: 1190,
      braking: 52,
      grip: 55,
      stability: 60,
      cornering: 58,
    },
    dimensions: { length: 4.28, width: 1.84, height: 1.44, wheelbase: 2.66, wheelRadius: 0.34 },
  },
  {
    id: 'sola_mini_gt',
    name: 'Pulse GT',
    brand: 'Sola',
    carClass: 'Compacto',
    bodyStyle: 'compact',
    drivetrain: 'FWD',
    engineSound: 'i4',
    price: 8500,
    unlockRep: 0,
    baseColor: '#eab308',
    baseSpecs: {
      topSpeedKmh: 202,
      accel0to100: 7.0,
      horsepower: 165,
      torqueNm: 225,
      weightKg: 1080,
      braking: 54,
      grip: 58,
      stability: 57,
      cornering: 64,
    },
    dimensions: { length: 3.88, width: 1.78, height: 1.45, wheelbase: 2.52, wheelRadius: 0.32 },
  },
  {
    id: 'vortex_gt4',
    name: 'GT-4 STI',
    brand: 'Vortex',
    carClass: 'Sedán Deportivo',
    bodyStyle: 'sedan',
    drivetrain: 'AWD',
    engineSound: 'i4',
    price: 14500,
    unlockRep: 180,
    baseColor: '#1d4ed8',
    baseSpecs: {
      topSpeedKmh: 240,
      accel0to100: 5.4,
      horsepower: 280,
      torqueNm: 380,
      weightKg: 1430,
      braking: 60,
      grip: 66,
      stability: 69,
      cornering: 63,
    },
    dimensions: { length: 4.58, width: 1.88, height: 1.42, wheelbase: 2.74, wheelRadius: 0.34 },
  },
  {
    id: 'monarch_s8',
    name: 'S8 Executive',
    brand: 'Monarch',
    carClass: 'Sedán de Lujo',
    bodyStyle: 'luxury',
    drivetrain: 'AWD',
    engineSound: 'v8',
    price: 54000,
    unlockRep: 950,
    baseColor: '#334155',
    baseSpecs: {
      topSpeedKmh: 274,
      accel0to100: 4.1,
      horsepower: 520,
      torqueNm: 710,
      weightKg: 1860,
      braking: 76,
      grip: 75,
      stability: 84,
      cornering: 68,
    },
    dimensions: { length: 5.04, width: 1.94, height: 1.45, wheelbase: 3.04, wheelRadius: 0.36 },
  },
  {
    id: 'nordic_v90_r',
    name: 'V90 Avant R',
    brand: 'Nordic',
    carClass: 'Station Wagon',
    bodyStyle: 'wagon',
    drivetrain: 'AWD',
    engineSound: 'i6',
    price: 38500,
    unlockRep: 650,
    baseColor: '#475569',
    baseSpecs: {
      topSpeedKmh: 256,
      accel0to100: 4.6,
      horsepower: 390,
      torqueNm: 510,
      weightKg: 1710,
      braking: 68,
      grip: 72,
      stability: 78,
      cornering: 66,
    },
    dimensions: { length: 4.86, width: 1.9, height: 1.47, wheelbase: 2.9, wheelRadius: 0.35 },
  },
  {
    id: 'sierra_rubicon',
    name: 'Rubicon 4x4',
    brand: 'Sierra',
    carClass: 'SUV / Todoterreno',
    bodyStyle: 'suv',
    drivetrain: 'AWD',
    engineSound: 'v8',
    price: 32000,
    unlockRep: 480,
    baseColor: '#64748b',
    baseSpecs: {
      topSpeedKmh: 214,
      accel0to100: 5.8,
      horsepower: 385,
      torqueNm: 540,
      weightKg: 2040,
      braking: 58,
      grip: 76,
      stability: 72,
      cornering: 52,
    },
    dimensions: { length: 4.62, width: 2.02, height: 1.84, wheelbase: 2.94, wheelRadius: 0.43 },
  },
  {
    id: 'kodiak_x6_m',
    name: 'X6 Sport M',
    brand: 'Kodiak',
    carClass: 'SUV / Todoterreno',
    bodyStyle: 'suv',
    drivetrain: 'AWD',
    engineSound: 'v8',
    price: 72000,
    unlockRep: 1400,
    baseColor: '#0f172a',
    baseSpecs: {
      topSpeedKmh: 278,
      accel0to100: 3.9,
      horsepower: 560,
      torqueNm: 730,
      weightKg: 2140,
      braking: 74,
      grip: 78,
      stability: 80,
      cornering: 66,
    },
    dimensions: { length: 4.84, width: 2.0, height: 1.66, wheelbase: 2.96, wheelRadius: 0.4 },
  },
  {
    id: 'granite_raptor_x',
    name: 'Raptor V8',
    brand: 'Granite',
    carClass: 'Pick-up',
    bodyStyle: 'pickup',
    drivetrain: 'AWD',
    engineSound: 'v8',
    price: 44000,
    unlockRep: 820,
    baseColor: '#0284c7',
    baseSpecs: {
      topSpeedKmh: 226,
      accel0to100: 5.2,
      horsepower: 465,
      torqueNm: 690,
      weightKg: 2380,
      braking: 62,
      grip: 74,
      stability: 76,
      cornering: 54,
    },
    dimensions: { length: 5.28, width: 2.08, height: 1.86, wheelbase: 3.24, wheelRadius: 0.44 },
  },
  {
    id: 'sakura_s15',
    name: 'S15 Drift',
    brand: 'Sakura',
    carClass: 'Coupé Japonés',
    bodyStyle: 'jdm',
    drivetrain: 'RWD',
    engineSound: 'i4',
    price: 24000,
    unlockRep: 420,
    baseColor: '#f59e0b',
    baseSpecs: {
      topSpeedKmh: 256,
      accel0to100: 4.9,
      horsepower: 310,
      torqueNm: 390,
      weightKg: 1245,
      braking: 62,
      grip: 66,
      stability: 60,
      cornering: 74,
    },
    dimensions: { length: 4.48, width: 1.86, height: 1.28, wheelbase: 2.65, wheelRadius: 0.34 },
  },
  {
    id: 'riviera_z4_spyder',
    name: 'Spyder RS',
    brand: 'Riviera',
    carClass: 'Roadster',
    bodyStyle: 'roadster',
    drivetrain: 'RWD',
    engineSound: 'i6',
    price: 42000,
    unlockRep: 780,
    baseColor: '#e2e8f0',
    baseSpecs: {
      topSpeedKmh: 268,
      accel0to100: 4.3,
      horsepower: 365,
      torqueNm: 450,
      weightKg: 1360,
      braking: 72,
      grip: 74,
      stability: 72,
      cornering: 80,
    },
    dimensions: { length: 4.38, width: 1.88, height: 1.26, wheelbase: 2.58, wheelRadius: 0.34 },
  },
  {
    id: 'ironclad_mustang69',
    name: 'Hellcat 69',
    brand: 'Ironclad',
    carClass: 'Muscle Car',
    bodyStyle: 'muscle',
    drivetrain: 'RWD',
    engineSound: 'v8',
    price: 36000,
    unlockRep: 700,
    baseColor: '#991b1b',
    baseSpecs: {
      topSpeedKmh: 274,
      accel0to100: 4.1,
      horsepower: 520,
      torqueNm: 690,
      weightKg: 1640,
      braking: 59,
      grip: 61,
      stability: 64,
      cornering: 58,
    },
    dimensions: { length: 4.82, width: 1.98, height: 1.36, wheelbase: 2.86, wheelRadius: 0.36 },
  },
  {
    id: 'titan_camaro_z',
    name: 'Apex Z28',
    brand: 'Titan',
    carClass: 'Muscle Car',
    bodyStyle: 'muscle',
    drivetrain: 'RWD',
    engineSound: 'v8',
    price: 51000,
    unlockRep: 1100,
    baseColor: '#ea580c',
    baseSpecs: {
      topSpeedKmh: 288,
      accel0to100: 3.7,
      horsepower: 585,
      torqueNm: 740,
      weightKg: 1610,
      braking: 70,
      grip: 70,
      stability: 69,
      cornering: 71,
    },
    dimensions: { length: 4.74, width: 1.96, height: 1.31, wheelbase: 2.8, wheelRadius: 0.36 },
  },
  {
    id: 'ronin_rx9',
    name: 'RX-9 Apex',
    brand: 'Ronin',
    carClass: 'Coupé Japonés',
    bodyStyle: 'jdm',
    drivetrain: 'RWD',
    engineSound: 'i6',
    price: 49000,
    unlockRep: 1050,
    baseColor: '#dc2626',
    baseSpecs: {
      topSpeedKmh: 282,
      accel0to100: 3.9,
      horsepower: 415,
      torqueNm: 470,
      weightKg: 1290,
      braking: 72,
      grip: 74,
      stability: 70,
      cornering: 80,
    },
    dimensions: { length: 4.42, width: 1.92, height: 1.24, wheelbase: 2.62, wheelRadius: 0.34 },
  },
  {
    id: 'aurora_gt_coupe',
    name: 'GT-R Stradale',
    brand: 'Aurora',
    carClass: 'Coupé Deportivo',
    bodyStyle: 'coupe',
    drivetrain: 'RWD',
    engineSound: 'v8',
    price: 62000,
    unlockRep: 1320,
    baseColor: '#047857',
    baseSpecs: {
      topSpeedKmh: 292,
      accel0to100: 3.7,
      horsepower: 490,
      torqueNm: 610,
      weightKg: 1490,
      braking: 76,
      grip: 78,
      stability: 79,
      cornering: 80,
    },
    dimensions: { length: 4.64, width: 1.94, height: 1.29, wheelbase: 2.74, wheelRadius: 0.35 },
  },
  {
    id: 'bavaria_m4',
    name: 'M4 Coupe',
    brand: 'Bavaria',
    carClass: 'Deportivo Europeo',
    bodyStyle: 'euro',
    drivetrain: 'RWD',
    engineSound: 'i6',
    price: 68000,
    unlockRep: 1500,
    baseColor: '#0f766e',
    baseSpecs: {
      topSpeedKmh: 296,
      accel0to100: 3.6,
      horsepower: 510,
      torqueNm: 650,
      weightKg: 1560,
      braking: 78,
      grip: 77,
      stability: 79,
      cornering: 78,
    },
    dimensions: { length: 4.62, width: 1.94, height: 1.31, wheelbase: 2.8, wheelRadius: 0.35 },
  },
  {
    id: 'valkyrie_911',
    name: '911 Turbo',
    brand: 'Valkyrie',
    carClass: 'Deportivo Europeo',
    bodyStyle: 'euro',
    drivetrain: 'AWD',
    engineSound: 'flat6',
    price: 105000,
    unlockRep: 2200,
    baseColor: '#dc2626',
    baseSpecs: {
      topSpeedKmh: 318,
      accel0to100: 3.0,
      horsepower: 610,
      torqueNm: 680,
      weightKg: 1440,
      braking: 88,
      grip: 88,
      stability: 86,
      cornering: 90,
    },
    dimensions: { length: 4.52, width: 1.96, height: 1.27, wheelbase: 2.52, wheelRadius: 0.35 },
  },
  {
    id: 'solstice_r800',
    name: 'R800 V10',
    brand: 'Solstice',
    carClass: 'Superdeportivo',
    bodyStyle: 'super',
    drivetrain: 'AWD',
    engineSound: 'v10',
    price: 168000,
    unlockRep: 3200,
    baseColor: '#eab308',
    baseSpecs: {
      topSpeedKmh: 334,
      accel0to100: 2.9,
      horsepower: 680,
      torqueNm: 640,
      weightKg: 1470,
      braking: 88,
      grip: 90,
      stability: 89,
      cornering: 87,
    },
    dimensions: { length: 4.58, width: 2.02, height: 1.18, wheelbase: 2.66, wheelRadius: 0.36 },
  },
  {
    id: 'apex_vento_sv',
    name: 'Vento SV',
    brand: 'Apex',
    carClass: 'Superdeportivo',
    bodyStyle: 'super',
    drivetrain: 'AWD',
    engineSound: 'v10',
    price: 255000,
    unlockRep: 4400,
    baseColor: '#f97316',
    baseSpecs: {
      topSpeedKmh: 356,
      accel0to100: 2.6,
      horsepower: 790,
      torqueNm: 760,
      weightKg: 1390,
      braking: 92,
      grip: 93,
      stability: 91,
      cornering: 91,
    },
    dimensions: { length: 4.68, width: 2.08, height: 1.14, wheelbase: 2.7, wheelRadius: 0.36 },
  },
  {
    id: 'corsa_spyder_v12',
    name: 'V12 Barchetta',
    brand: 'Corsa',
    carClass: 'Roadster',
    bodyStyle: 'super',
    drivetrain: 'RWD',
    engineSound: 'v10',
    price: 285000,
    unlockRep: 4900,
    baseColor: '#b91c1c',
    baseSpecs: {
      topSpeedKmh: 362,
      accel0to100: 2.5,
      horsepower: 830,
      torqueNm: 740,
      weightKg: 1310,
      braking: 93,
      grip: 94,
      stability: 90,
      cornering: 94,
    },
    dimensions: { length: 4.62, width: 2.06, height: 1.12, wheelbase: 2.68, wheelRadius: 0.36 },
  },
  {
    id: 'hyperion_x1',
    name: 'X1 Horizon',
    brand: 'Hyperion',
    carClass: 'Hypercar',
    bodyStyle: 'hyper',
    drivetrain: 'AWD',
    engineSound: 'hyper',
    price: 420000,
    unlockRep: 6000,
    unlockBossId: 'boss_luna',
    baseColor: '#111827',
    baseSpecs: {
      topSpeedKmh: 398,
      accel0to100: 2.1,
      horsepower: 1120,
      torqueNm: 1080,
      weightKg: 1280,
      braking: 97,
      grip: 98,
      stability: 96,
      cornering: 96,
    },
    dimensions: { length: 4.74, width: 2.12, height: 1.08, wheelbase: 2.74, wheelRadius: 0.37 },
  },
];

export interface UpgradeCategoryMeta {
  key: UpgradeKey;
  label: string;
  description: string;
  baseCost: number;
  costMultiplier: number;
  maxLevel: number;
}

export const UPGRADE_CATEGORIES: UpgradeCategoryMeta[] = [
  {
    key: 'engine',
    label: 'Motor',
    description: 'Aumenta potencia, par motor y velocidad punta.',
    baseCost: 1400,
    costMultiplier: 1.85,
    maxLevel: 5,
  },
  {
    key: 'turbo',
    label: 'Turbo',
    description: 'Impulso forzado para aceleración explosiva y sonido de descarga.',
    baseCost: 1800,
    costMultiplier: 1.9,
    maxLevel: 5,
  },
  {
    key: 'ecu',
    label: 'ECU',
    description: 'Reprogramación electrónica para mejor curva de par y RPM.',
    baseCost: 1200,
    costMultiplier: 1.8,
    maxLevel: 5,
  },
  {
    key: 'transmission',
    label: 'Transmisión',
    description: 'Cambios más cortos y menor pérdida de velocidad al cambiar.',
    baseCost: 1350,
    costMultiplier: 1.82,
    maxLevel: 5,
  },
  {
    key: 'exhaust',
    label: 'Escape',
    description: 'Flujo libre de gases y reducción de peso trasero.',
    baseCost: 950,
    costMultiplier: 1.75,
    maxLevel: 5,
  },
  {
    key: 'suspension',
    label: 'Suspensión',
    description: 'Estabilidad en curvas, menor balanceo y mejor paso por pianos.',
    baseCost: 1100,
    costMultiplier: 1.78,
    maxLevel: 5,
  },
  {
    key: 'tires',
    label: 'Neumáticos',
    description: 'Compuesto blando para mayor agarre lateral y tracción de salida.',
    baseCost: 1250,
    costMultiplier: 1.85,
    maxLevel: 5,
  },
  {
    key: 'brakes',
    label: 'Frenos',
    description: 'Discos ventilados y pinzas para frenar más tarde sin bloqueo.',
    baseCost: 900,
    costMultiplier: 1.72,
    maxLevel: 5,
  },
  {
    key: 'cooling',
    label: 'Refrigeración',
    description: 'Intercooler y radiador mejorados que potencian el nitro.',
    baseCost: 1000,
    costMultiplier: 1.75,
    maxLevel: 5,
  },
];

export function getUpgradeCost(car: CarDefinition, key: UpgradeKey, currentLevel: number): number {
  const meta = UPGRADE_CATEGORIES.find((u) => u.key === key)!;
  const classFactor = 1 + Math.max(0, (car.price / 90000) * 0.75);
  return Math.round(meta.baseCost * Math.pow(meta.costMultiplier, currentLevel) * classFactor / 50) * 50;
}

export function computeCarSpecs(
  car: CarDefinition,
  upgrades: CarUpgrades,
  customization?: CarCustomization,
): CarSpecs {
  const b = car.baseSpecs;
  const aeroBonus =
    customization?.spoiler === 'carbono'
      ? 2.2
      : customization?.spoiler === 'gt'
        ? 1.5
        : customization?.spoiler === 'lip'
          ? 0.6
          : 0;
  const kitGrip =
    customization?.aeroKit === 'track'
      ? 2.5
      : customization?.aeroKit === 'widebody'
        ? 1.6
        : customization?.aeroKit === 'street'
          ? 0.7
          : 0;

  const hpBoost =
    1 +
    upgrades.engine * 0.085 +
    upgrades.turbo * 0.09 +
    upgrades.ecu * 0.045 +
    upgrades.exhaust * 0.032 +
    upgrades.cooling * 0.025;
  const torqueBoost =
    1 +
    upgrades.engine * 0.075 +
    upgrades.turbo * 0.1 +
    upgrades.ecu * 0.055 +
    upgrades.exhaust * 0.025;

  const horsepower = Math.round(b.horsepower * hpBoost);
  const torqueNm = Math.round(b.torqueNm * torqueBoost);
  const weightKg = Math.max(
    920,
    Math.round(b.weightKg - upgrades.exhaust * 14 - upgrades.transmission * 8 - upgrades.suspension * 6),
  );

  const topSpeedKmh = Math.round(
    b.topSpeedKmh +
      upgrades.engine * 8.5 +
      upgrades.turbo * 6.5 +
      upgrades.ecu * 4.5 +
      upgrades.transmission * 6 +
      upgrades.exhaust * 2.5 +
      upgrades.cooling * 2,
  );

  const accelFactor =
    upgrades.engine * 0.16 +
    upgrades.turbo * 0.2 +
    upgrades.transmission * 0.18 +
    upgrades.ecu * 0.1 +
    upgrades.tires * 0.14;
  const accel0to100 = Math.max(1.6, Number((b.accel0to100 - accelFactor * (b.accel0to100 / 5.2)).toFixed(2)));

  const braking = Math.min(100, Math.round(b.braking + upgrades.brakes * 5.2 + upgrades.tires * 2.0));
  const grip = Math.min(
    100,
    Math.round(b.grip + upgrades.tires * 5.0 + upgrades.suspension * 2.2 + aeroBonus + kitGrip),
  );
  const stability = Math.min(
    100,
    Math.round(b.stability + upgrades.suspension * 4.6 + upgrades.tires * 1.8 + aeroBonus * 1.1),
  );
  const cornering = Math.min(
    100,
    Math.round(b.cornering + upgrades.suspension * 4.4 + upgrades.tires * 3.4 + kitGrip * 0.9),
  );

  const piRaw =
    topSpeedKmh * 0.95 +
    (10 - accel0to100) * 32 +
    grip * 1.45 +
    braking * 0.75 +
    cornering * 1.1 +
    (horsepower / (weightKg / 1000)) * 0.22;
  const performanceIndex = Math.min(999, Math.max(180, Math.round(piRaw - 210)));

  return {
    topSpeedKmh,
    accel0to100,
    horsepower,
    torqueNm,
    weightKg,
    braking,
    grip,
    stability,
    cornering,
    performanceIndex,
  };
}

export const PAINT_COLORS = [
  { name: 'Blanco Glaciar', hex: '#e5e7eb' },
  { name: 'Plata Titanio', hex: '#94a3b8' },
  { name: 'Gris Grafito', hex: '#334155' },
  { name: 'Negro Obsidiana', hex: '#111827' },
  { name: 'Rojo Carmesí', hex: '#dc2626' },
  { name: 'Rojo Vino', hex: '#7f1d1d' },
  { name: 'Naranja Apex', hex: '#f97316' },
  { name: 'Ámbar Solar', hex: '#f59e0b' },
  { name: 'Amarillo Corsa', hex: '#eab308' },
  { name: 'Verde Esmeralda', hex: '#059669' },
  { name: 'Verde Racing', hex: '#14532d' },
  { name: 'Turquesa Eléctrico', hex: '#0891b2' },
  { name: 'Azul Cobalto', hex: '#2563eb' },
  { name: 'Azul Medianoche', hex: '#1e3a8a' },
  { name: 'Bronce Oscuro', hex: '#78350f' },
];

export const PAINT_FINISHES: Array<{ id: PaintFinish; label: string; price: number; unlockRep: number }> = [
  { id: 'mate', label: 'Mate', price: 350, unlockRep: 0 },
  { id: 'metalico', label: 'Metálico', price: 0, unlockRep: 0 },
  { id: 'gloss', label: 'Brillante', price: 650, unlockRep: 0 },
  { id: 'perlado', label: 'Perlado', price: 1400, unlockRep: 200 },
  { id: 'cromado', label: 'Cromado', price: 3200, unlockRep: 800 },
];

export const VINYL_OPTIONS: Array<{ id: VinylStyle; label: string; price: number; unlockRep: number }> = [
  { id: 'ninguno', label: 'Sin vinilo', price: 0, unlockRep: 0 },
  { id: 'franjas', label: 'Franjas Racing', price: 650, unlockRep: 0 },
  { id: 'carreras', label: 'Corte Diagonal', price: 1100, unlockRep: 150 },
  { id: 'jdm', label: 'Línea Drift', price: 1500, unlockRep: 350 },
  { id: 'apex', label: 'Geometría Apex', price: 2200, unlockRep: 700 },
  { id: 'fuego', label: 'Llama Clásica', price: 2600, unlockRep: 1100 },
];

export const DECAL_OPTIONS: Array<{ id: DecalStyle; label: string; price: number; unlockRep: number }> = [
  { id: 'ninguno', label: 'Ninguna', price: 0, unlockRep: 0 },
  { id: 'numero', label: 'Dorsal #07', price: 300, unlockRep: 0 },
  { id: 'turbo', label: 'Insignia Turbo', price: 500, unlockRep: 150 },
  { id: 'circuito', label: 'Sello Circuito', price: 750, unlockRep: 400 },
  { id: 'leyenda', label: 'Emblema Leyenda', price: 1600, unlockRep: 1200 },
];

export const NEON_OPTIONS = [
  { id: 'none', label: 'Apagado', hex: 'none', price: 0, unlockRep: 0 },
  { id: 'amber', label: 'Ámbar', hex: '#f59e0b', price: 850, unlockRep: 0 },
  { id: 'red', label: 'Rojo', hex: '#ef4444', price: 850, unlockRep: 0 },
  { id: 'cyan', label: 'Cian', hex: '#06b6d4', price: 1100, unlockRep: 150 },
  { id: 'emerald', label: 'Verde', hex: '#10b981', price: 1100, unlockRep: 200 },
  { id: 'white', label: 'Blanco', hex: '#f8fafc', price: 1250, unlockRep: 350 },
];

export const RIM_OPTIONS: Array<{ id: RimStyle; label: string; price: number; unlockRep: number }> = [
  { id: 'sport5', label: 'Serie / 5 Radios', price: 0, unlockRep: 0 },
  { id: 'spoke6', label: '6 Radios Sport', price: 750, unlockRep: 0 },
  { id: 'spoke7', label: '7 Radios GT', price: 950, unlockRep: 120 },
  { id: 'mesh', label: 'Malla BBS', price: 900, unlockRep: 0 },
  { id: 'multiradio', label: 'Multiradio Pro', price: 1300, unlockRep: 250 },
  { id: 'clasica', label: 'Clásica Disco', price: 1100, unlockRep: 150 },
  { id: 'offroad', label: 'Beadlock 4x4', price: 1450, unlockRep: 200 },
  { id: 'turbofan', label: 'Turbofan Aero', price: 1900, unlockRep: 600 },
  { id: 'forjada', label: 'Forjada Y-Spoke', price: 2800, unlockRep: 1200 },
];

export const RIM_COLORS = [
  { name: 'Plata', hex: '#d4d8e0' },
  { name: 'Grafito', hex: '#374151' },
  { name: 'Negro', hex: '#111827' },
  { name: 'Bronce', hex: '#b45309' },
  { name: 'Oro', hex: '#eab308' },
  { name: 'Rojo', hex: '#b91c1c' },
];

export const SPOILER_OPTIONS: Array<{ id: SpoilerStyle; label: string; price: number; unlockRep: number }> = [
  { id: 'ninguno', label: 'Sin alerón', price: 0, unlockRep: 0 },
  { id: 'lip', label: 'Lip Trasero', price: 700, unlockRep: 0 },
  { id: 'gt', label: 'Alerón GT', price: 1600, unlockRep: 300 },
  { id: 'carbono', label: 'Ala Carbono Pro', price: 2900, unlockRep: 900 },
];

export const BUMPER_OPTIONS: Array<{ id: BumperStyle; label: string; price: number; unlockRep: number }> = [
  { id: 'serie', label: 'Serie', price: 0, unlockRep: 0 },
  { id: 'sport', label: 'Splitter Sport', price: 850, unlockRep: 100 },
  { id: 'racing', label: 'Aero Racing', price: 1750, unlockRep: 450 },
];

export const HOOD_OPTIONS: Array<{ id: HoodStyle; label: string; price: number; unlockRep: number }> = [
  { id: 'serie', label: 'Serie', price: 0, unlockRep: 0 },
  { id: 'ventilado', label: 'Ventilado', price: 950, unlockRep: 180 },
  { id: 'toma', label: 'Toma de Aire', price: 1500, unlockRep: 500 },
];

export const SKIRT_OPTIONS: Array<{ id: SkirtStyle; label: string; price: number; unlockRep: number }> = [
  { id: 'serie', label: 'Serie', price: 0, unlockRep: 0 },
  { id: 'extendido', label: 'Extendido', price: 650, unlockRep: 120 },
  { id: 'carbono', label: 'Carbono', price: 1350, unlockRep: 450 },
];

export const AERO_KIT_OPTIONS: Array<{ id: AeroKit; label: string; price: number; unlockRep: number }> = [
  { id: 'serie', label: 'Estándar', price: 0, unlockRep: 0 },
  { id: 'street', label: 'Kit Street', price: 1800, unlockRep: 250 },
  { id: 'widebody', label: 'Widebody', price: 3800, unlockRep: 850 },
  { id: 'track', label: 'Track Spec', price: 6200, unlockRep: 1800 },
];

export const TRACKS: TrackDefinition[] = [
  {
    id: 'distrito_nocturno',
    name: 'Distrito Nocturno',
    district: 'Centro Urbano',
    description: 'Avenidas iluminadas, rascacielos y túnel subterráneo de alta velocidad.',
    lengthMeters: 1680,
    width: 15.5,
    defaultTime: 'noche',
    defaultWeather: 'despejado',
    surfaceGrip: 1.0,
    unlockRep: 0,
  },
  {
    id: 'autopista_puerto',
    name: 'Autopista del Puerto',
    district: 'Zona Industrial',
    description: 'Rectas infinitas junto a grúas portuarias y contenedores ideales para velocidad punta.',
    lengthMeters: 1920,
    width: 17,
    defaultTime: 'atardecer',
    defaultWeather: 'despejado',
    surfaceGrip: 1.02,
    unlockRep: 120,
  },
  {
    id: 'paso_sierra',
    name: 'Paso de la Sierra',
    district: 'Carretera de Montaña',
    description: 'Curvas técnicas entre pinares y barrancos donde manda la precisión y el derrape.',
    lengthMeters: 1540,
    width: 13.5,
    defaultTime: 'atardecer',
    defaultWeather: 'despejado',
    surfaceGrip: 0.94,
    unlockRep: 350,
  },
  {
    id: 'ruta_costera',
    name: 'Ruta Costera',
    district: 'Bahía del Sol',
    description: 'Curvas rápidas frente al mar con asfalto cálido y gran visibilidad.',
    lengthMeters: 1820,
    width: 16,
    defaultTime: 'dia',
    defaultWeather: 'despejado',
    surfaceGrip: 1.04,
    unlockRep: 650,
  },
  {
    id: 'circuito_apex',
    name: 'Circuito Apex',
    district: 'Autódromo Profesional',
    description: 'Trazado profesional con pianos, chicanes y recta de meta iluminada.',
    lengthMeters: 1750,
    width: 16.5,
    defaultTime: 'dia',
    defaultWeather: 'lluvia',
    surfaceGrip: 1.08,
    unlockRep: 1100,
  },
  {
    id: 'pista_drag',
    name: 'Recta del Puerto (Drag)',
    district: 'Aceleración 1/2 Milla',
    description: 'Semáforo de salida, dos carriles y 800 metros puros de aceleración.',
    lengthMeters: 800,
    width: 14,
    defaultTime: 'noche',
    defaultWeather: 'despejado',
    surfaceGrip: 1.12,
    isDrag: true,
    unlockRep: 0,
  },
];

export const BOSSES: BossDefinition[] = [
  {
    id: 'boss_mateo',
    name: 'Mateo Herrera',
    alias: 'Sombra',
    territory: 'Distrito Nocturno',
    carId: 'vortex_gt4',
    carColor: '#1e293b',
    accentColor: '#f59e0b',
    carClass: 'Sedán Deportivo',
    difficulty: 0.72,
    rewardCash: 9500,
    rewardRep: 450,
    quote: 'Aquí nadie sube sin dominar las curvas del túnel.',
  },
  {
    id: 'boss_kenji',
    name: 'Kenji Sato',
    alias: 'Kaze',
    territory: 'Paso de la Sierra',
    carId: 'sakura_s15',
    carColor: '#f59e0b',
    accentColor: '#111827',
    carClass: 'Coupé Japonés',
    difficulty: 0.8,
    rewardCash: 16500,
    rewardRep: 750,
    quote: 'El ángulo lo es todo cuando la montaña decide quién manda.',
  },
  {
    id: 'boss_elena',
    name: 'Elena Morales',
    alias: 'Tormenta',
    territory: 'Autopista del Puerto',
    carId: 'ironclad_mustang69',
    carColor: '#991b1b',
    accentColor: '#f8fafc',
    carClass: 'Muscle Car',
    difficulty: 0.87,
    rewardCash: 28000,
    rewardRep: 1100,
    quote: 'En la autopista manda el par motor. Si dudas, te quedas atrás.',
  },
  {
    id: 'boss_viktor',
    name: 'Viktor Kaine',
    alias: 'Cero',
    territory: 'Ruta Costera',
    carId: 'valkyrie_911',
    carColor: '#e2e8f0',
    accentColor: '#dc2626',
    carClass: 'Deportivo Europeo',
    difficulty: 0.94,
    rewardCash: 48000,
    rewardRep: 1650,
    quote: 'Precisión europea. Cero errores en cada trazada.',
  },
  {
    id: 'boss_luna',
    name: 'Luna Vega',
    alias: 'Leyenda',
    territory: 'Circuito Apex',
    carId: 'hyperion_x1',
    carColor: '#0f172a',
    accentColor: '#f59e0b',
    carClass: 'Hypercar',
    difficulty: 1.0,
    rewardCash: 95000,
    rewardRep: 2800,
    unlocksCarId: 'hyperion_x1',
    quote: 'Si logras vencerme en mi circuito, la ciudad será tuya.',
  },
];

export const RACE_EVENTS: RaceEvent[] = [
  {
    id: 'ev_noche_callejera_1',
    title: 'Luces de Inicio',
    subtitle: 'Tu primera carrera callejera en el centro.',
    trackId: 'distrito_nocturno',
    mode: 'callejera',
    laps: 2,
    timeOfDay: 'noche',
    weather: 'despejado',
    unlockRep: 0,
    recommendedPI: 260,
    rivalCount: 3,
    aiSkill: 0.56,
    rewardCash: 3200,
    rewardRep: 120,
  },
  {
    id: 'ev_drag_1',
    title: 'Duelo de Arranque',
    subtitle: 'Aceleración pura de 800m con semáforo.',
    trackId: 'pista_drag',
    mode: 'drag',
    laps: 1,
    timeOfDay: 'noche',
    weather: 'despejado',
    unlockRep: 0,
    recommendedPI: 280,
    rivalCount: 1,
    aiSkill: 0.6,
    rewardCash: 2600,
    rewardRep: 95,
  },
  {
    id: 'ev_contrarreloj_1',
    title: 'Vuelta Rápida Nocturna',
    subtitle: 'Bate el crono en el Distrito Nocturno.',
    trackId: 'distrito_nocturno',
    mode: 'contrarreloj',
    laps: 2,
    timeOfDay: 'noche',
    weather: 'despejado',
    unlockRep: 60,
    recommendedPI: 300,
    rivalCount: 0,
    aiSkill: 0.6,
    rewardCash: 3800,
    rewardRep: 140,
    targetTimeSec: 86,
  },
  {
    id: 'ev_velocidad_puerto',
    title: 'Radar del Puerto',
    subtitle: 'Alcanza la velocidad objetivo en autopista.',
    trackId: 'autopista_puerto',
    mode: 'velocidad',
    laps: 1,
    timeOfDay: 'atardecer',
    weather: 'despejado',
    unlockRep: 120,
    recommendedPI: 340,
    rivalCount: 2,
    aiSkill: 0.65,
    rewardCash: 4500,
    rewardRep: 165,
    targetSpeedKmh: 225,
  },
  {
    id: 'ev_boss_mateo',
    title: 'Líder: Mateo "Sombra"',
    subtitle: 'Duelo 1v1 por el control del Distrito Nocturno.',
    trackId: 'distrito_nocturno',
    mode: 'lider',
    laps: 2,
    timeOfDay: 'noche',
    weather: 'lluvia',
    unlockRep: 220,
    recommendedPI: 380,
    rivalCount: 1,
    aiSkill: 0.72,
    rewardCash: 9500,
    rewardRep: 450,
    bossId: 'boss_mateo',
  },
  {
    id: 'ev_eliminacion_puerto',
    title: 'Eliminación Industrial',
    subtitle: 'El último piloto cae cada 20 segundos.',
    trackId: 'autopista_puerto',
    mode: 'eliminacion',
    laps: 3,
    timeOfDay: 'atardecer',
    weather: 'despejado',
    unlockRep: 300,
    recommendedPI: 420,
    rivalCount: 3,
    aiSkill: 0.72,
    rewardCash: 7200,
    rewardRep: 240,
    championshipId: 'copa_puerto',
  },
  {
    id: 'ev_sierra_circuito',
    title: 'Curvas de la Sierra',
    subtitle: 'Técnica, transferencia de peso y derrapes.',
    trackId: 'paso_sierra',
    mode: 'circuito',
    laps: 2,
    timeOfDay: 'atardecer',
    weather: 'despejado',
    unlockRep: 350,
    recommendedPI: 460,
    rivalCount: 3,
    aiSkill: 0.75,
    rewardCash: 8400,
    rewardRep: 290,
  },
  {
    id: 'ev_boss_kenji',
    title: 'Líder: Kenji "Kaze"',
    subtitle: 'Duelo en montaña contra el rey del drift.',
    trackId: 'paso_sierra',
    mode: 'lider',
    laps: 2,
    timeOfDay: 'noche',
    weather: 'despejado',
    unlockRep: 550,
    recommendedPI: 510,
    rivalCount: 1,
    aiSkill: 0.8,
    rewardCash: 16500,
    rewardRep: 750,
    bossId: 'boss_kenji',
  },
  {
    id: 'ev_costera_circuito',
    title: 'Gran Premio Costero',
    subtitle: 'Alta velocidad bajo el sol de la bahía.',
    trackId: 'ruta_costera',
    mode: 'circuito',
    laps: 3,
    timeOfDay: 'dia',
    weather: 'despejado',
    unlockRep: 680,
    recommendedPI: 560,
    rivalCount: 3,
    aiSkill: 0.81,
    rewardCash: 14500,
    rewardRep: 420,
    championshipId: 'copa_costera',
  },
  {
    id: 'ev_boss_elena',
    title: 'Líder: Elena "Tormenta"',
    subtitle: 'Duelo de potencia bruta en la Autopista del Puerto.',
    trackId: 'autopista_puerto',
    mode: 'lider',
    laps: 2,
    timeOfDay: 'atardecer',
    weather: 'lluvia',
    unlockRep: 900,
    recommendedPI: 610,
    rivalCount: 1,
    aiSkill: 0.87,
    rewardCash: 28000,
    rewardRep: 1100,
    bossId: 'boss_elena',
  },
  {
    id: 'ev_drag_pro',
    title: 'Drag de Medianoche Pro',
    subtitle: 'Rival turboalimentado en 800m.',
    trackId: 'pista_drag',
    mode: 'drag',
    laps: 1,
    timeOfDay: 'noche',
    weather: 'despejado',
    unlockRep: 950,
    recommendedPI: 640,
    rivalCount: 1,
    aiSkill: 0.86,
    rewardCash: 15000,
    rewardRep: 380,
  },
  {
    id: 'ev_apex_lluvia',
    title: 'Apex Bajo la Lluvia',
    subtitle: 'Circuito profesional con asfalto mojado.',
    trackId: 'circuito_apex',
    mode: 'circuito',
    laps: 3,
    timeOfDay: 'dia',
    weather: 'lluvia',
    unlockRep: 1150,
    recommendedPI: 680,
    rivalCount: 3,
    aiSkill: 0.88,
    rewardCash: 24000,
    rewardRep: 640,
  },
  {
    id: 'ev_especial_tormenta',
    title: 'Evento Especial: Noche Torrencial',
    subtitle: 'Alta dificultad, visibilidad reducida y premio mayor.',
    trackId: 'distrito_nocturno',
    mode: 'especial',
    laps: 3,
    timeOfDay: 'noche',
    weather: 'lluvia',
    unlockRep: 1600,
    recommendedPI: 750,
    rivalCount: 3,
    aiSkill: 0.92,
    rewardCash: 42000,
    rewardRep: 1200,
    championshipId: 'copa_leyenda',
  },
  {
    id: 'ev_boss_viktor',
    title: 'Líder: Viktor "Cero"',
    subtitle: 'Precisión absoluta frente al mar.',
    trackId: 'ruta_costera',
    mode: 'lider',
    laps: 3,
    timeOfDay: 'atardecer',
    weather: 'despejado',
    unlockRep: 2000,
    recommendedPI: 790,
    rivalCount: 1,
    aiSkill: 0.94,
    rewardCash: 48000,
    rewardRep: 1650,
    bossId: 'boss_viktor',
  },
  {
    id: 'ev_boss_luna',
    title: 'Final: Luna "Leyenda"',
    subtitle: 'La corona del asfalto se decide en Circuito Apex.',
    trackId: 'circuito_apex',
    mode: 'lider',
    laps: 3,
    timeOfDay: 'noche',
    weather: 'despejado',
    unlockRep: 3200,
    recommendedPI: 870,
    rivalCount: 1,
    aiSkill: 1.0,
    rewardCash: 95000,
    rewardRep: 2800,
    bossId: 'boss_luna',
  },
];

export const CAREER_OBJECTIVES: CareerObjective[] = [
  {
    id: 'obj_first_win',
    title: 'Primera Victoria',
    description: 'Gana tu primera carrera callejera.',
    rewardCash: 2500,
    rewardRep: 100,
    target: 1,
    progressKey: 'wins',
  },
  {
    id: 'obj_tune_3',
    title: 'Mecánico en Ascenso',
    description: 'Instala 3 mejoras mecánicas en cualquier vehículo.',
    rewardCash: 3500,
    rewardRep: 140,
    target: 3,
    progressKey: 'upgrades',
  },
  {
    id: 'obj_speed_240',
    title: 'Rompe el Viento',
    description: 'Alcanza 240 km/h en cualquier evento.',
    rewardCash: 4500,
    rewardRep: 180,
    target: 240,
    progressKey: 'topSpeed',
  },
  {
    id: 'obj_clean_2',
    title: 'Manos Limpias',
    description: 'Completa 2 carreras con conducción limpia.',
    rewardCash: 5500,
    rewardRep: 220,
    target: 2,
    progressKey: 'cleanRaces',
  },
  {
    id: 'obj_second_car',
    title: 'Coleccionista',
    description: 'Posee 2 vehículos distintos en tu garaje.',
    rewardCash: 8000,
    rewardRep: 300,
    target: 2,
    progressKey: 'cars',
  },
  {
    id: 'obj_boss_1',
    title: 'Cazador de Líderes',
    description: 'Derrota a tu primer líder de categoría.',
    rewardCash: 10000,
    rewardRep: 400,
    target: 1,
    progressKey: 'bosses',
  },
  {
    id: 'obj_speed_320',
    title: 'Zona Hipervelocidad',
    description: 'Supera los 320 km/h.',
    rewardCash: 18000,
    rewardRep: 650,
    target: 320,
    progressKey: 'topSpeed',
  },
  {
    id: 'obj_boss_5',
    title: 'Leyenda de la Ciudad',
    description: 'Derrota a los 5 líderes de categoría.',
    rewardCash: 75000,
    rewardRep: 2000,
    target: 5,
    progressKey: 'bosses',
  },
];

export const RIVAL_NAMES = [
  'Diego R.',
  'Camila V.',
  'Riku T.',
  'Sofía M.',
  'Marco D.',
  'Tarek N.',
  'Noa K.',
  'Hugo L.',
  'Valeria P.',
  'Dante S.',
];

export function getLevelFromRep(rep: number): number {
  return Math.max(1, Math.floor(Math.sqrt(rep / 65)) + 1);
}

export function getRepForNextLevel(level: number): number {
  return Math.pow(level, 2) * 65;
}

export function getDriverRankTitle(level: number): string {
  if (level < 3) return 'Novato';
  if (level < 5) return 'Corredor Urbano';
  if (level < 8) return 'Especialista';
  if (level < 12) return 'Piloto Élite';
  if (level < 16) return 'Maestro del Asfalto';
  return 'Leyenda Urbana';
}

export function getCarById(id: string): CarDefinition {
  return CARS.find((c) => c.id === id) ?? CARS[0];
}

export function getTrackById(id: string): TrackDefinition {
  return TRACKS.find((t) => t.id === id) ?? TRACKS[0];
}

export function getBossById(id?: string): BossDefinition | undefined {
  if (!id) return undefined;
  return BOSSES.find((b) => b.id === id);
}

export function formatCash(amount: number): string {
  return `$${Math.round(amount).toLocaleString('es-ES')}`;
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 100);
  return `${m}:${String(s).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
}
