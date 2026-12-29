export type CarClass =
  | 'Compacto'
  | 'Hatchback'
  | 'Sedán Deportivo'
  | 'Sedán de Lujo'
  | 'Station Wagon'
  | 'Coupé Japonés'
  | 'Coupé Deportivo'
  | 'Muscle Car'
  | 'Deportivo Europeo'
  | 'Roadster'
  | 'SUV / Todoterreno'
  | 'Pick-up'
  | 'Superdeportivo'
  | 'Hypercar';

export type Drivetrain = 'FWD' | 'RWD' | 'AWD';

export type EngineSoundType = 'i4' | 'i6' | 'v8' | 'flat6' | 'v10' | 'hyper';

export type BodyStyle =
  | 'compact'
  | 'hatch'
  | 'sedan'
  | 'luxury'
  | 'wagon'
  | 'jdm'
  | 'coupe'
  | 'muscle'
  | 'euro'
  | 'roadster'
  | 'suv'
  | 'pickup'
  | 'super'
  | 'hyper';

export type PaintFinish = 'mate' | 'metalico' | 'gloss' | 'cromado' | 'perlado';

export type VinylStyle = 'ninguno' | 'franjas' | 'carreras' | 'jdm' | 'fuego' | 'apex';

export type DecalStyle = 'ninguno' | 'numero' | 'turbo' | 'leyenda' | 'circuito';

export type RimStyle =
  | 'sport5'
  | 'spoke6'
  | 'spoke7'
  | 'mesh'
  | 'multiradio'
  | 'turbofan'
  | 'forjada'
  | 'clasica'
  | 'offroad';

export type SpoilerStyle = 'ninguno' | 'lip' | 'gt' | 'carbono';

export type BumperStyle = 'serie' | 'sport' | 'racing';

export type HoodStyle = 'serie' | 'ventilado' | 'toma';

export type SkirtStyle = 'serie' | 'extendido' | 'carbono';

export type AeroKit = 'serie' | 'street' | 'widebody' | 'track';

export type UpgradeKey =
  | 'engine'
  | 'turbo'
  | 'ecu'
  | 'transmission'
  | 'exhaust'
  | 'suspension'
  | 'tires'
  | 'brakes'
  | 'cooling';

export type CarUpgrades = Record<UpgradeKey, number>;

export interface CarCustomization {
  paintColor: string;
  paintFinish: PaintFinish;
  vinyl: VinylStyle;
  vinylColor: string;
  decal: DecalStyle;
  neonColor: string; // 'none' or hex
  rimStyle: RimStyle;
  rimColor: string;
  spoiler: SpoilerStyle;
  bumper: BumperStyle;
  hood: HoodStyle;
  skirt: SkirtStyle;
  tint: number; // 0..0.9
  rideHeight: number; // -0.06..0.04 meters offset
  aeroKit: AeroKit;
}

export interface CarSpecs {
  topSpeedKmh: number;
  accel0to100: number; // seconds
  horsepower: number;
  torqueNm: number;
  weightKg: number;
  braking: number; // 0..100 rating
  grip: number; // 0..100 rating
  stability: number; // 0..100 rating
  cornering: number; // 0..100 rating
  performanceIndex: number; // PI rating e.g. 240..999
}

export interface CarDefinition {
  id: string;
  name: string;
  brand: string;
  carClass: CarClass;
  bodyStyle: BodyStyle;
  drivetrain: Drivetrain;
  engineSound: EngineSoundType;
  price: number;
  unlockRep: number;
  unlockBossId?: string;
  baseColor: string;
  baseSpecs: Omit<CarSpecs, 'performanceIndex'>;
  dimensions: {
    length: number;
    width: number;
    height: number;
    wheelbase: number;
    wheelRadius: number;
  };
}

export interface OwnedCar {
  carId: string;
  upgrades: CarUpgrades;
  customization: CarCustomization;
  wins: number;
  distanceKm: number;
}

export type TrackId =
  | 'distrito_nocturno'
  | 'autopista_puerto'
  | 'paso_sierra'
  | 'ruta_costera'
  | 'circuito_apex'
  | 'pista_drag';

export type TimeOfDay = 'dia' | 'atardecer' | 'noche';
export type WeatherType = 'despejado' | 'lluvia';

export type RaceMode =
  | 'circuito'
  | 'callejera'
  | 'velocidad'
  | 'drag'
  | 'contrarreloj'
  | 'eliminacion'
  | 'lider'
  | 'especial';

export interface TrackDefinition {
  id: TrackId;
  name: string;
  district: string;
  description: string;
  lengthMeters: number;
  width: number;
  defaultTime: TimeOfDay;
  defaultWeather: WeatherType;
  surfaceGrip: number; // base grip multiplier
  isDrag?: boolean;
  unlockRep: number;
}

export interface BossDefinition {
  id: string;
  name: string;
  alias: string;
  territory: string;
  carId: string;
  carColor: string;
  accentColor: string;
  carClass: CarClass;
  difficulty: number; // 0.65..1.02
  rewardCash: number;
  rewardRep: number;
  unlocksCarId?: string;
  quote: string;
}

export interface RaceEvent {
  id: string;
  title: string;
  subtitle: string;
  trackId: TrackId;
  mode: RaceMode;
  laps: number;
  timeOfDay: TimeOfDay;
  weather: WeatherType;
  unlockRep: number;
  recommendedPI: number;
  rivalCount: number;
  aiSkill: number; // 0.55..1.0
  rewardCash: number;
  rewardRep: number;
  targetTimeSec?: number; // for contrarreloj
  targetSpeedKmh?: number; // for velocidad
  bossId?: string;
  championshipId?: string;
  carClassFilter?: CarClass;
}

export interface CareerObjective {
  id: string;
  title: string;
  description: string;
  rewardCash: number;
  rewardRep: number;
  target: number;
  progressKey: 'wins' | 'races' | 'upgrades' | 'cars' | 'bosses' | 'cleanRaces' | 'topSpeed';
}

export type ControlMode = 'botones' | 'volante';
export type GearboxMode = 'auto' | 'manual';
export type CameraMode = 'chase' | 'hood' | 'cockpit';
export type GraphicsQuality = 'baja' | 'media' | 'alta';

export interface GameSettings {
  controlMode: ControlMode;
  steeringSensitivity: number; // 0.5..1.5
  gearbox: GearboxMode;
  cameraMode: CameraMode;
  graphicsQuality: GraphicsQuality;
  motionBlur: boolean;
  volumetricFog: boolean;
  soundEnabled: boolean;
  engineVolume: number; // 0..1
  timeOverride: TimeOfDay | 'auto';
  weatherOverride: WeatherType | 'auto';
}

export interface CareerSave {
  version: number;
  driverName: string;
  cash: number;
  rep: number;
  level: number;
  activeCarId: string;
  ownedCars: OwnedCar[];
  defeatedBosses: string[];
  completedEvents: string[];
  bestTimes: Record<string, number>;
  bestSpeeds: Record<string, number>;
  claimedObjectives: string[];
  unlockedCosmetics: string[];
  stats: {
    races: number;
    wins: number;
    upgrades: number;
    cleanRaces: number;
    topSpeedKmh: number;
    totalEarnings: number;
    driftMeters: number;
  };
  settings: GameSettings;
}

export interface RaceRivalHUD {
  id: string;
  name: string;
  color: string;
  position: number;
  progress: number;
  x: number;
  z: number;
  eliminated?: boolean;
  isBoss?: boolean;
  speedKmh: number;
}

export interface RaceHUDSnapshot {
  phase: 'countdown' | 'racing' | 'paused' | 'finished';
  countdownValue: number; // 3,2,1,0
  speedKmh: number;
  rpm: number; // 0..8500
  maxRpm: number;
  gear: number; // -1 = R, 0 = N, 1..6
  nitro: number; // 0..100
  nitroActive: boolean;
  drifting: boolean;
  position: number;
  totalRacers: number;
  lap: number;
  totalLaps: number;
  elapsedSec: number;
  bestLapSec: number | null;
  damage: number; // 0..100
  cleanBonus: boolean;
  surfaceLabel: string;
  eliminationTimer: number | null;
  eliminated: boolean;
  topSpeedRecord: number;
  wrongWay: boolean;
  dragShiftHint: 'idle' | 'rev' | 'perfect' | 'late' | 'early';
  dragDistanceMeters: number;
  dragTotalMeters: number;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  rivals: RaceRivalHUD[];
  minimapPoints: Array<{ x: number; z: number }>;
  result?: RaceResultSummary;
}

export interface RaceResultSummary {
  won: boolean;
  position: number;
  totalRacers: number;
  elapsedSec: number;
  topSpeedKmh: number;
  cleanBonusCash: number;
  positionCash: number;
  winBonusCash: number;
  bossBonusCash: number;
  championshipBonusCash: number;
  totalCash: number;
  repEarned: number;
  leveledUp: boolean;
  newLevel: number;
  bossDefeatedName?: string;
  unlockedCarName?: string;
  eliminated?: boolean;
  driftBonusCash: number;
  mode: RaceMode;
  targetHit?: boolean;
  eventTitle: string;
}

export interface InputState {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1..1 (negative left, positive right)
  handbrake: boolean;
  nitro: boolean;
  shiftUp: boolean;
  shiftDown: boolean;
}
