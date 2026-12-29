import { CarDefinition, RimStyle } from './types';

export type GrilleStyle =
  | 'honeycomb'
  | 'triSlot'
  | 'sevenSlot'
  | 'muscleRecess'
  | 'twinKidney'
  | 'luxurySlats'
  | 'angularSplit'
  | 'hexWedge'
  | 'truckBold'
  | 'ovalClassic'
  | 'carbonMouth';

export type HeadlightStyle =
  | 'cShape'
  | 'hawkEye'
  | 'round911'
  | 'roundJeep'
  | 'quadRound'
  | 'twinL'
  | 'ysl'
  | 'laser'
  | 'projector'
  | 'truckBar'
  | 'roundClassic';

export type TaillightStyle =
  | 'blade'
  | 'quadJdm'
  | 'triBar'
  | 'dualL'
  | 'ysl'
  | 'laser'
  | 'split'
  | 'truckVertical'
  | 'suvSquare'
  | 'roundClassic';

export type ExhaustLayout =
  | 'dualCenter'
  | 'quadCenter'
  | 'quadWide'
  | 'dualWide'
  | 'tripleHigh'
  | 'singleSide'
  | 'rectDual';

export type CabinType =
  | 'hatchback'
  | 'sedan'
  | 'wagon'
  | 'coupe'
  | 'fastback911'
  | 'superWedge'
  | 'openRoadster'
  | 'speedster'
  | 'suvBoxy'
  | 'suvCoupe'
  | 'pickupCab';

export type TireStyle = 'sport' | 'track' | 'allTerrain';

export type BumperStyleSpec =
  | 'urban'
  | 'sportHatch'
  | 'rally'
  | 'luxury'
  | 'muscle'
  | 'porsche'
  | 'offroadWinch'
  | 'truckArmor'
  | 'superAero'
  | 'hyperBlade';

export interface CarBlueprint {
  // Ground clearance & vertical body framing (meters)
  groundClearance: number;
  noseDrop: number; // ratio of height
  hoodHeight: number; // ratio of height
  beltHeight: number; // ratio of height
  rearDeckHeight: number; // ratio of height
  tailDrop: number; // ratio of height
  hoodBulge: number; // meters (+ dome / - recess valley)
  hoodScoop: 'none' | 'rally' | 'muscle' | 'powerDome' | 'jeep' | 'vents';

  // Planform & fender haunch sculpting
  frontTaper: number;
  rearTaper: number;
  frontFlare: number;
  rearFlare: number;
  fenderPod: number; // 911-style raised headlamp pods
  doorPinch: number; // hourglass waist curvature
  shoulderCrease: number; // sharpness of side body character line
  boxiness: number; // 0 = organic sculpted, 1 = crisp rugged boxy (Jeep / Pickup)

  // Greenhouse / cabin station ratios along length [0 = nose, 1 = tail]
  cabinType: CabinType;
  cabinStart: number; // windshield base
  roofStart: number; // windshield top
  roofEnd: number; // rear glass top
  cabinEnd: number; // rear glass base
  roofWidthRatio: number; // tumblehome
  roofCrown: number; // meters roof dome curve
  doorCount: 0 | 2 | 4 | 5;
  roofColorMode: 'body' | 'black' | 'carbon' | 'softTop';

  // Signature exterior styling
  grilleStyle: GrilleStyle;
  headlightStyle: HeadlightStyle;
  taillightStyle: TaillightStyle;
  bumperStyle: BumperStyleSpec;
  exhaustLayout: ExhaustLayout;
  tireStyle: TireStyle;
  tireWidthRatio: number; // multiplier around 0.28..0.38
  wheelScaleFront: number;
  wheelScaleRear: number;

  // Individual visual details
  defaultRim: RimStyle;
  caliperColor: string;
  interiorColor: string;
  interiorAccent: string;
  midEngine: boolean;
  hasSideIntakes: boolean;
  hasSideBlades: boolean;
  hasButtresses: boolean;
  hasSharkFin: boolean;
  hasWhipAntenna: boolean;
  hasDucktail: boolean;
  hasRoofRails: boolean;
  hasRearSpare: boolean;
  hasCargoBed: boolean;
  hasExposedFenders: boolean;
  hasTowHooks: boolean;
  hasIntercooler: boolean;
  hasChromeTrim: boolean;
  hasRearLouvers: boolean;
  hasRollHoops: boolean;
  hasDefaultWing: 'none' | 'lip' | 'rally' | 'gt' | 'duck';
}

const DEFAULT_BP: CarBlueprint = {
  groundClearance: 0.14,
  noseDrop: 0.3,
  hoodHeight: 0.56,
  beltHeight: 0.61,
  rearDeckHeight: 0.62,
  tailDrop: 0.53,
  hoodBulge: 0.03,
  hoodScoop: 'none',
  frontTaper: 0.85,
  rearTaper: 0.88,
  frontFlare: 0.06,
  rearFlare: 0.08,
  fenderPod: 0.01,
  doorPinch: 0.025,
  shoulderCrease: 0.55,
  boxiness: 0.12,
  cabinType: 'coupe',
  cabinStart: 0.28,
  roofStart: 0.44,
  roofEnd: 0.72,
  cabinEnd: 0.88,
  roofWidthRatio: 0.74,
  roofCrown: 0.045,
  doorCount: 2,
  roofColorMode: 'body',
  grilleStyle: 'honeycomb',
  headlightStyle: 'projector',
  taillightStyle: 'split',
  bumperStyle: 'sportHatch',
  exhaustLayout: 'dualWide',
  tireStyle: 'sport',
  tireWidthRatio: 1.0,
  wheelScaleFront: 1.0,
  wheelScaleRear: 1.0,
  defaultRim: 'sport5',
  caliperColor: '#dc2626',
  interiorColor: '#1a1d24',
  interiorAccent: '#f59e0b',
  midEngine: false,
  hasSideIntakes: false,
  hasSideBlades: false,
  hasButtresses: false,
  hasSharkFin: false,
  hasWhipAntenna: false,
  hasDucktail: false,
  hasRoofRails: false,
  hasRearSpare: false,
  hasCargoBed: false,
  hasExposedFenders: false,
  hasTowHooks: false,
  hasIntercooler: false,
  hasChromeTrim: false,
  hasRearLouvers: false,
  hasRollHoops: false,
  hasDefaultWing: 'none',
};

export const CAR_BLUEPRINTS: Record<string, CarBlueprint> = {
  // 1. Hatchback 5-Door (Inspired by Green Focus ST Reference #2)
  kiro_civic_rs: {
    ...DEFAULT_BP,
    groundClearance: 0.14,
    noseDrop: 0.34,
    hoodHeight: 0.56,
    beltHeight: 0.61,
    rearDeckHeight: 0.64,
    tailDrop: 0.54,
    hoodBulge: 0.035,
    hoodScoop: 'none',
    frontTaper: 0.85,
    rearTaper: 0.86,
    frontFlare: 0.05,
    rearFlare: 0.065,
    doorPinch: 0.032,
    shoulderCrease: 0.72,
    boxiness: 0.16,
    cabinType: 'hatchback',
    cabinStart: 0.24,
    roofStart: 0.41,
    roofEnd: 0.84,
    cabinEnd: 0.96,
    roofWidthRatio: 0.79,
    roofCrown: 0.052,
    doorCount: 5,
    grilleStyle: 'honeycomb',
    headlightStyle: 'cShape',
    taillightStyle: 'split',
    bumperStyle: 'sportHatch',
    exhaustLayout: 'dualWide',
    defaultRim: 'spoke6',
    caliperColor: '#ef4444',
    interiorColor: '#17191f',
    interiorAccent: '#22c55e',
    hasSharkFin: true,
    hasIntercooler: true,
    hasDefaultWing: 'lip',
  },

  // 2. Urban Compact Supermini
  sola_mini_gt: {
    ...DEFAULT_BP,
    groundClearance: 0.14,
    noseDrop: 0.38,
    hoodHeight: 0.58,
    beltHeight: 0.63,
    rearDeckHeight: 0.65,
    tailDrop: 0.58,
    hoodBulge: 0.025,
    frontTaper: 0.86,
    rearTaper: 0.88,
    frontFlare: 0.045,
    rearFlare: 0.055,
    fenderPod: 0.03,
    doorPinch: 0.015,
    shoulderCrease: 0.4,
    boxiness: 0.32,
    cabinType: 'hatchback',
    cabinStart: 0.27,
    roofStart: 0.38,
    roofEnd: 0.88,
    cabinEnd: 0.97,
    roofWidthRatio: 0.84,
    roofCrown: 0.045,
    doorCount: 2,
    roofColorMode: 'black',
    grilleStyle: 'ovalClassic',
    headlightStyle: 'roundClassic',
    taillightStyle: 'suvSquare',
    bumperStyle: 'urban',
    exhaustLayout: 'dualCenter',
    defaultRim: 'clasica',
    caliperColor: '#f59e0b',
    interiorColor: '#23201e',
    interiorAccent: '#eab308',
    hasChromeTrim: true,
    hasWhipAntenna: true,
  },

  // 3. Sport Rally Sedan (Inspired by Blue WRX STI Reference #5)
  vortex_gt4: {
    ...DEFAULT_BP,
    groundClearance: 0.15,
    noseDrop: 0.33,
    hoodHeight: 0.56,
    beltHeight: 0.61,
    rearDeckHeight: 0.62,
    tailDrop: 0.53,
    hoodBulge: 0.045,
    hoodScoop: 'rally',
    frontTaper: 0.86,
    rearTaper: 0.88,
    frontFlare: 0.06,
    rearFlare: 0.075,
    doorPinch: 0.024,
    shoulderCrease: 0.68,
    boxiness: 0.18,
    cabinType: 'sedan',
    cabinStart: 0.27,
    roofStart: 0.43,
    roofEnd: 0.69,
    cabinEnd: 0.83,
    roofWidthRatio: 0.77,
    roofCrown: 0.042,
    doorCount: 4,
    grilleStyle: 'honeycomb',
    headlightStyle: 'hawkEye',
    taillightStyle: 'dualL',
    bumperStyle: 'rally',
    exhaustLayout: 'quadWide',
    defaultRim: 'multiradio',
    caliperColor: '#a3e635',
    interiorColor: '#181920',
    interiorAccent: '#dc2626',
    hasIntercooler: true,
    hasSharkFin: true,
    hasDefaultWing: 'rally',
  },

  // 4. Flagship Luxury Executive Sedan
  monarch_s8: {
    ...DEFAULT_BP,
    groundClearance: 0.15,
    noseDrop: 0.38,
    hoodHeight: 0.59,
    beltHeight: 0.63,
    rearDeckHeight: 0.62,
    tailDrop: 0.54,
    hoodBulge: 0.032,
    frontTaper: 0.9,
    rearTaper: 0.9,
    frontFlare: 0.038,
    rearFlare: 0.048,
    doorPinch: 0.015,
    shoulderCrease: 0.48,
    boxiness: 0.24,
    cabinType: 'sedan',
    cabinStart: 0.3,
    roofStart: 0.44,
    roofEnd: 0.73,
    cabinEnd: 0.86,
    roofWidthRatio: 0.79,
    roofCrown: 0.04,
    doorCount: 4,
    grilleStyle: 'luxurySlats',
    headlightStyle: 'twinL',
    taillightStyle: 'blade',
    bumperStyle: 'luxury',
    exhaustLayout: 'rectDual',
    defaultRim: 'spoke7',
    caliperColor: '#64748b',
    interiorColor: '#574334',
    interiorAccent: '#d4b483',
    hasChromeTrim: true,
    hasSharkFin: true,
  },

  // 5. Performance Station Wagon / Estate
  nordic_v90_r: {
    ...DEFAULT_BP,
    groundClearance: 0.15,
    noseDrop: 0.36,
    hoodHeight: 0.58,
    beltHeight: 0.63,
    rearDeckHeight: 0.65,
    tailDrop: 0.57,
    hoodBulge: 0.028,
    frontTaper: 0.89,
    rearTaper: 0.9,
    frontFlare: 0.048,
    rearFlare: 0.06,
    doorPinch: 0.018,
    shoulderCrease: 0.62,
    boxiness: 0.25,
    cabinType: 'wagon',
    cabinStart: 0.28,
    roofStart: 0.42,
    roofEnd: 0.89,
    cabinEnd: 0.96,
    roofWidthRatio: 0.8,
    roofCrown: 0.036,
    doorCount: 5,
    grilleStyle: 'luxurySlats',
    headlightStyle: 'twinL',
    taillightStyle: 'truckVertical',
    bumperStyle: 'luxury',
    exhaustLayout: 'rectDual',
    defaultRim: 'multiradio',
    caliperColor: '#f59e0b',
    interiorColor: '#272320',
    interiorAccent: '#94a3b8',
    hasChromeTrim: true,
    hasRoofRails: true,
    hasSharkFin: true,
  },

  // 6. Japanese Tuner Drift Coupe
  sakura_s15: {
    ...DEFAULT_BP,
    groundClearance: 0.11,
    noseDrop: 0.26,
    hoodHeight: 0.52,
    beltHeight: 0.58,
    rearDeckHeight: 0.59,
    tailDrop: 0.49,
    hoodBulge: 0.038,
    hoodScoop: 'vents',
    frontTaper: 0.82,
    rearTaper: 0.86,
    frontFlare: 0.072,
    rearFlare: 0.095,
    fenderPod: 0.018,
    doorPinch: 0.035,
    shoulderCrease: 0.68,
    cabinType: 'coupe',
    cabinStart: 0.31,
    roofStart: 0.47,
    roofEnd: 0.69,
    cabinEnd: 0.84,
    roofWidthRatio: 0.72,
    roofCrown: 0.044,
    doorCount: 2,
    grilleStyle: 'carbonMouth',
    headlightStyle: 'hawkEye',
    taillightStyle: 'split',
    bumperStyle: 'rally',
    exhaustLayout: 'dualWide',
    defaultRim: 'mesh',
    caliperColor: '#f59e0b',
    interiorColor: '#18181b',
    interiorAccent: '#f59e0b',
    hasIntercooler: true,
    hasDucktail: true,
    hasDefaultWing: 'gt',
  },

  // 7. Rotary Apex JDM Coupe
  ronin_rx9: {
    ...DEFAULT_BP,
    groundClearance: 0.11,
    noseDrop: 0.29,
    hoodHeight: 0.55,
    beltHeight: 0.61,
    rearDeckHeight: 0.63,
    tailDrop: 0.55,
    hoodBulge: 0.042,
    hoodScoop: 'vents',
    frontTaper: 0.85,
    rearTaper: 0.88,
    frontFlare: 0.08,
    rearFlare: 0.1,
    fenderPod: 0.025,
    doorPinch: 0.038,
    shoulderCrease: 0.55,
    cabinType: 'coupe',
    cabinStart: 0.3,
    roofStart: 0.45,
    roofEnd: 0.7,
    cabinEnd: 0.85,
    roofWidthRatio: 0.72,
    roofCrown: 0.042,
    doorCount: 2,
    grilleStyle: 'carbonMouth',
    headlightStyle: 'projector',
    taillightStyle: 'quadJdm',
    bumperStyle: 'rally',
    exhaustLayout: 'dualWide',
    defaultRim: 'forjada',
    caliperColor: '#ef4444',
    interiorColor: '#1b1d24',
    interiorAccent: '#ef4444',
    hasIntercooler: true,
    hasDefaultWing: 'gt',
  },

  // 8. Widebody American Muscle Car (Inspired by Red Hellcat Reference #4)
  ironclad_mustang69: {
    ...DEFAULT_BP,
    groundClearance: 0.13,
    noseDrop: 0.43,
    hoodHeight: 0.62,
    beltHeight: 0.64,
    rearDeckHeight: 0.63,
    tailDrop: 0.56,
    hoodBulge: 0.075,
    hoodScoop: 'muscle',
    frontTaper: 0.92,
    rearTaper: 0.92,
    frontFlare: 0.085,
    rearFlare: 0.115,
    fenderPod: 0.015,
    doorPinch: 0.026,
    shoulderCrease: 0.82,
    boxiness: 0.34,
    cabinType: 'coupe',
    cabinStart: 0.36,
    roofStart: 0.5,
    roofEnd: 0.69,
    cabinEnd: 0.9,
    roofWidthRatio: 0.74,
    roofCrown: 0.032,
    doorCount: 2,
    grilleStyle: 'muscleRecess',
    headlightStyle: 'quadRound',
    taillightStyle: 'triBar',
    bumperStyle: 'muscle',
    exhaustLayout: 'quadWide',
    tireWidthRatio: 1.18,
    wheelScaleRear: 1.04,
    defaultRim: 'sport5',
    caliperColor: '#ef4444',
    interiorColor: '#191416',
    interiorAccent: '#dc2626',
    hasDucktail: true,
    hasExposedFenders: true,
  },

  // 9. Modern Aggressive Muscle Coupe
  titan_camaro_z: {
    ...DEFAULT_BP,
    groundClearance: 0.12,
    noseDrop: 0.36,
    hoodHeight: 0.59,
    beltHeight: 0.64,
    rearDeckHeight: 0.64,
    tailDrop: 0.55,
    hoodBulge: 0.068,
    hoodScoop: 'powerDome',
    frontTaper: 0.87,
    rearTaper: 0.91,
    frontFlare: 0.078,
    rearFlare: 0.108,
    doorPinch: 0.034,
    shoulderCrease: 0.86,
    boxiness: 0.24,
    cabinType: 'coupe',
    cabinStart: 0.35,
    roofStart: 0.49,
    roofEnd: 0.68,
    cabinEnd: 0.88,
    roofWidthRatio: 0.7,
    roofCrown: 0.03,
    doorCount: 2,
    grilleStyle: 'angularSplit',
    headlightStyle: 'twinL',
    taillightStyle: 'triBar',
    bumperStyle: 'muscle',
    exhaustLayout: 'quadCenter',
    tireWidthRatio: 1.15,
    wheelScaleRear: 1.03,
    defaultRim: 'spoke6',
    caliperColor: '#f59e0b',
    interiorColor: '#18191e',
    interiorAccent: '#f97316',
    hasDefaultWing: 'lip',
  },

  // 10. European Sport Coupe (Twin-Kidney GT)
  bavaria_m4: {
    ...DEFAULT_BP,
    groundClearance: 0.12,
    noseDrop: 0.31,
    hoodHeight: 0.56,
    beltHeight: 0.61,
    rearDeckHeight: 0.62,
    tailDrop: 0.53,
    hoodBulge: 0.056,
    hoodScoop: 'powerDome',
    frontTaper: 0.86,
    rearTaper: 0.88,
    frontFlare: 0.072,
    rearFlare: 0.095,
    fenderPod: 0.014,
    doorPinch: 0.032,
    shoulderCrease: 0.72,
    cabinType: 'coupe',
    cabinStart: 0.32,
    roofStart: 0.47,
    roofEnd: 0.7,
    cabinEnd: 0.84,
    roofWidthRatio: 0.73,
    roofCrown: 0.046,
    doorCount: 2,
    roofColorMode: 'carbon',
    grilleStyle: 'twinKidney',
    headlightStyle: 'twinL',
    taillightStyle: 'dualL',
    bumperStyle: 'sportHatch',
    exhaustLayout: 'quadCenter',
    defaultRim: 'spoke7',
    caliperColor: '#2563eb',
    interiorColor: '#271e1c',
    interiorAccent: '#b45309',
    hasDucktail: true,
    hasIntercooler: true,
    hasSharkFin: true,
  },

  // 11. Rear-Engine European Fastback (Inspired by Red Porsche 911 Turbo Reference #1)
  valkyrie_911: {
    ...DEFAULT_BP,
    groundClearance: 0.11,
    noseDrop: 0.25,
    hoodHeight: 0.46,
    beltHeight: 0.59,
    rearDeckHeight: 0.64,
    tailDrop: 0.52,
    hoodBulge: -0.04,
    hoodScoop: 'none',
    frontTaper: 0.82,
    rearTaper: 0.92,
    frontFlare: 0.09,
    rearFlare: 0.145,
    fenderPod: 0.155,
    doorPinch: 0.048,
    shoulderCrease: 0.36,
    boxiness: 0.04,
    cabinType: 'fastback911',
    cabinStart: 0.26,
    roofStart: 0.45,
    roofEnd: 0.61,
    cabinEnd: 0.9,
    roofWidthRatio: 0.68,
    roofCrown: 0.062,
    doorCount: 2,
    grilleStyle: 'triSlot',
    headlightStyle: 'round911',
    taillightStyle: 'blade',
    bumperStyle: 'porsche',
    exhaustLayout: 'dualCenter',
    tireWidthRatio: 1.16,
    wheelScaleRear: 1.03,
    defaultRim: 'forjada',
    caliperColor: '#eab308',
    interiorColor: '#d6cbb9',
    interiorAccent: '#1f2937',
    midEngine: true,
    hasSideIntakes: true,
    hasDucktail: true,
  },

  // 12. Open-Top 2-Seat Roadster / Convertible
  riviera_z4_spyder: {
    ...DEFAULT_BP,
    groundClearance: 0.12,
    noseDrop: 0.29,
    hoodHeight: 0.54,
    beltHeight: 0.6,
    rearDeckHeight: 0.61,
    tailDrop: 0.52,
    hoodBulge: 0.04,
    frontTaper: 0.84,
    rearTaper: 0.86,
    frontFlare: 0.065,
    rearFlare: 0.088,
    doorPinch: 0.04,
    shoulderCrease: 0.52,
    boxiness: 0.08,
    cabinType: 'openRoadster',
    cabinStart: 0.35,
    roofStart: 0.48,
    roofEnd: 0.68,
    cabinEnd: 0.8,
    roofWidthRatio: 0.72,
    roofCrown: 0.02,
    doorCount: 2,
    roofColorMode: 'softTop',
    grilleStyle: 'twinKidney',
    headlightStyle: 'cShape',
    taillightStyle: 'dualL',
    bumperStyle: 'luxury',
    exhaustLayout: 'dualWide',
    defaultRim: 'multiradio',
    caliperColor: '#dc2626',
    interiorColor: '#7c2d12',
    interiorAccent: '#e5e7eb',
    hasRollHoops: true,
    hasChromeTrim: true,
    hasDucktail: true,
  },

  // 13. Boxy Off-Road SUV / Jeep (Inspired by Blue-Grey Wrangler Rubicon Reference #3)
  sierra_rubicon: {
    ...DEFAULT_BP,
    groundClearance: 0.34,
    noseDrop: 0.56,
    hoodHeight: 0.6,
    beltHeight: 0.62,
    rearDeckHeight: 0.62,
    tailDrop: 0.61,
    hoodBulge: 0.055,
    hoodScoop: 'jeep',
    frontTaper: 0.94,
    rearTaper: 0.96,
    frontFlare: 0.125,
    rearFlare: 0.125,
    doorPinch: 0.004,
    shoulderCrease: 0.92,
    boxiness: 0.95,
    cabinType: 'suvBoxy',
    cabinStart: 0.31,
    roofStart: 0.37,
    roofEnd: 0.94,
    cabinEnd: 0.98,
    roofWidthRatio: 0.88,
    roofCrown: 0.022,
    doorCount: 4,
    roofColorMode: 'body',
    grilleStyle: 'sevenSlot',
    headlightStyle: 'roundJeep',
    taillightStyle: 'suvSquare',
    bumperStyle: 'offroadWinch',
    exhaustLayout: 'singleSide',
    tireStyle: 'allTerrain',
    tireWidthRatio: 1.38,
    defaultRim: 'offroad',
    caliperColor: '#2563eb',
    interiorColor: '#1e2026',
    interiorAccent: '#dc2626',
    hasRearSpare: true,
    hasExposedFenders: true,
    hasTowHooks: true,
    hasWhipAntenna: true,
  },

  // 14. Aggressive Coupe-SUV Performance
  kodiak_x6_m: {
    ...DEFAULT_BP,
    groundClearance: 0.24,
    noseDrop: 0.44,
    hoodHeight: 0.61,
    beltHeight: 0.64,
    rearDeckHeight: 0.65,
    tailDrop: 0.59,
    hoodBulge: 0.05,
    hoodScoop: 'powerDome',
    frontTaper: 0.9,
    rearTaper: 0.92,
    frontFlare: 0.088,
    rearFlare: 0.11,
    doorPinch: 0.02,
    shoulderCrease: 0.78,
    boxiness: 0.36,
    cabinType: 'suvCoupe',
    cabinStart: 0.29,
    roofStart: 0.44,
    roofEnd: 0.75,
    cabinEnd: 0.93,
    roofWidthRatio: 0.79,
    roofCrown: 0.048,
    doorCount: 5,
    grilleStyle: 'angularSplit',
    headlightStyle: 'twinL',
    taillightStyle: 'blade',
    bumperStyle: 'muscle',
    exhaustLayout: 'quadWide',
    tireStyle: 'sport',
    tireWidthRatio: 1.24,
    defaultRim: 'spoke7',
    caliperColor: '#ef4444',
    interiorColor: '#2c1e1b',
    interiorAccent: '#f59e0b',
    hasRoofRails: true,
    hasSharkFin: true,
    hasDefaultWing: 'lip',
  },

  // 15. Off-Road Crew-Cab Pick-up Truck
  granite_raptor_x: {
    ...DEFAULT_BP,
    groundClearance: 0.32,
    noseDrop: 0.53,
    hoodHeight: 0.6,
    beltHeight: 0.62,
    rearDeckHeight: 0.61,
    tailDrop: 0.59,
    hoodBulge: 0.06,
    hoodScoop: 'vents',
    frontTaper: 0.95,
    rearTaper: 0.96,
    frontFlare: 0.12,
    rearFlare: 0.125,
    doorPinch: 0.006,
    shoulderCrease: 0.88,
    boxiness: 0.88,
    cabinType: 'pickupCab',
    cabinStart: 0.27,
    roofStart: 0.36,
    roofEnd: 0.63,
    cabinEnd: 0.66,
    roofWidthRatio: 0.86,
    roofCrown: 0.025,
    doorCount: 4,
    grilleStyle: 'truckBold',
    headlightStyle: 'truckBar',
    taillightStyle: 'truckVertical',
    bumperStyle: 'truckArmor',
    exhaustLayout: 'dualWide',
    tireStyle: 'allTerrain',
    tireWidthRatio: 1.4,
    defaultRim: 'offroad',
    caliperColor: '#f97316',
    interiorColor: '#1b1e26',
    interiorAccent: '#f97316',
    hasCargoBed: true,
    hasExposedFenders: true,
    hasTowHooks: true,
    hasWhipAntenna: true,
  },

  // 16. Grand Touring Sport Coupe
  aurora_gt_coupe: {
    ...DEFAULT_BP,
    groundClearance: 0.12,
    noseDrop: 0.28,
    hoodHeight: 0.53,
    beltHeight: 0.6,
    rearDeckHeight: 0.62,
    tailDrop: 0.53,
    hoodBulge: 0.042,
    hoodScoop: 'vents',
    frontTaper: 0.83,
    rearTaper: 0.88,
    frontFlare: 0.068,
    rearFlare: 0.095,
    fenderPod: 0.04,
    doorPinch: 0.04,
    shoulderCrease: 0.5,
    boxiness: 0.08,
    cabinType: 'fastback911',
    cabinStart: 0.33,
    roofStart: 0.49,
    roofEnd: 0.69,
    cabinEnd: 0.88,
    roofWidthRatio: 0.71,
    roofCrown: 0.048,
    doorCount: 2,
    grilleStyle: 'ovalClassic',
    headlightStyle: 'projector',
    taillightStyle: 'blade',
    bumperStyle: 'luxury',
    exhaustLayout: 'quadWide',
    defaultRim: 'spoke7',
    caliperColor: '#f59e0b',
    interiorColor: '#452b20',
    interiorAccent: '#eab308',
    hasChromeTrim: true,
    hasDucktail: true,
  },

  // 17. Mid-Engine V10 Supercar
  solstice_r800: {
    ...DEFAULT_BP,
    groundClearance: 0.1,
    noseDrop: 0.22,
    hoodHeight: 0.48,
    beltHeight: 0.57,
    rearDeckHeight: 0.61,
    tailDrop: 0.51,
    hoodBulge: 0.015,
    frontTaper: 0.8,
    rearTaper: 0.93,
    frontFlare: 0.088,
    rearFlare: 0.128,
    fenderPod: 0.045,
    doorPinch: 0.042,
    shoulderCrease: 0.62,
    boxiness: 0.08,
    cabinType: 'superWedge',
    cabinStart: 0.22,
    roofStart: 0.43,
    roofEnd: 0.6,
    cabinEnd: 0.88,
    roofWidthRatio: 0.67,
    roofCrown: 0.044,
    doorCount: 2,
    grilleStyle: 'hexWedge',
    headlightStyle: 'laser',
    taillightStyle: 'split',
    bumperStyle: 'superAero',
    exhaustLayout: 'dualWide',
    tireStyle: 'track',
    tireWidthRatio: 1.2,
    wheelScaleRear: 1.03,
    defaultRim: 'spoke6',
    caliperColor: '#eab308',
    interiorColor: '#17191e',
    interiorAccent: '#eab308',
    midEngine: true,
    hasSideBlades: true,
    hasSideIntakes: true,
    hasRearLouvers: true,
  },

  // 18. Extreme Wedge V12 Supercar (Inspired by Orange Revuelto Reference #6)
  apex_vento_sv: {
    ...DEFAULT_BP,
    groundClearance: 0.095,
    noseDrop: 0.19,
    hoodHeight: 0.44,
    beltHeight: 0.56,
    rearDeckHeight: 0.61,
    tailDrop: 0.5,
    hoodBulge: 0.012,
    frontTaper: 0.78,
    rearTaper: 0.95,
    frontFlare: 0.098,
    rearFlare: 0.145,
    fenderPod: 0.06,
    doorPinch: 0.048,
    shoulderCrease: 0.85,
    boxiness: 0.12,
    cabinType: 'superWedge',
    cabinStart: 0.2,
    roofStart: 0.44,
    roofEnd: 0.58,
    cabinEnd: 0.87,
    roofWidthRatio: 0.64,
    roofCrown: 0.028,
    doorCount: 2,
    roofColorMode: 'carbon',
    grilleStyle: 'hexWedge',
    headlightStyle: 'ysl',
    taillightStyle: 'ysl',
    bumperStyle: 'hyperBlade',
    exhaustLayout: 'tripleHigh',
    tireStyle: 'track',
    tireWidthRatio: 1.24,
    wheelScaleRear: 1.04,
    defaultRim: 'forjada',
    caliperColor: '#f97316',
    interiorColor: '#18181b',
    interiorAccent: '#f97316',
    midEngine: true,
    hasSideBlades: true,
    hasSideIntakes: true,
    hasButtresses: true,
    hasRearLouvers: true,
  },

  // 19. Exotic V12 Open-Top Barchetta / Speedster
  corsa_spyder_v12: {
    ...DEFAULT_BP,
    groundClearance: 0.095,
    noseDrop: 0.2,
    hoodHeight: 0.45,
    beltHeight: 0.56,
    rearDeckHeight: 0.6,
    tailDrop: 0.49,
    hoodBulge: 0.02,
    hoodScoop: 'vents',
    frontTaper: 0.79,
    rearTaper: 0.94,
    frontFlare: 0.095,
    rearFlare: 0.138,
    fenderPod: 0.075,
    doorPinch: 0.052,
    shoulderCrease: 0.65,
    boxiness: 0.06,
    cabinType: 'speedster',
    cabinStart: 0.24,
    roofStart: 0.36,
    roofEnd: 0.58,
    cabinEnd: 0.8,
    roofWidthRatio: 0.64,
    roofCrown: 0.02,
    doorCount: 2,
    grilleStyle: 'carbonMouth',
    headlightStyle: 'ysl',
    taillightStyle: 'quadJdm',
    bumperStyle: 'superAero',
    exhaustLayout: 'quadCenter',
    tireStyle: 'track',
    tireWidthRatio: 1.22,
    wheelScaleRear: 1.03,
    defaultRim: 'multiradio',
    caliperColor: '#ef4444',
    interiorColor: '#7f1d1d',
    interiorAccent: '#f8fafc',
    midEngine: true,
    hasSideIntakes: true,
    hasRollHoops: true,
    hasButtresses: true,
  },

  // 20. Flagship Track Hypercar
  hyperion_x1: {
    ...DEFAULT_BP,
    groundClearance: 0.09,
    noseDrop: 0.18,
    hoodHeight: 0.42,
    beltHeight: 0.55,
    rearDeckHeight: 0.59,
    tailDrop: 0.49,
    hoodBulge: 0.022,
    frontTaper: 0.76,
    rearTaper: 0.95,
    frontFlare: 0.11,
    rearFlare: 0.15,
    fenderPod: 0.085,
    doorPinch: 0.055,
    shoulderCrease: 0.7,
    boxiness: 0.04,
    cabinType: 'superWedge',
    cabinStart: 0.19,
    roofStart: 0.42,
    roofEnd: 0.57,
    cabinEnd: 0.86,
    roofWidthRatio: 0.58,
    roofCrown: 0.055,
    doorCount: 2,
    roofColorMode: 'carbon',
    grilleStyle: 'hexWedge',
    headlightStyle: 'laser',
    taillightStyle: 'laser',
    bumperStyle: 'hyperBlade',
    exhaustLayout: 'dualCenter',
    tireStyle: 'track',
    tireWidthRatio: 1.28,
    wheelScaleRear: 1.05,
    defaultRim: 'turbofan',
    caliperColor: '#f59e0b',
    interiorColor: '#111827',
    interiorAccent: '#f59e0b',
    midEngine: true,
    hasSideBlades: true,
    hasSideIntakes: true,
    hasButtresses: true,
    hasSharkFin: true,
    hasRearLouvers: true,
    hasDefaultWing: 'gt',
  },
};

export function getCarBlueprint(car: CarDefinition): CarBlueprint {
  const exact = CAR_BLUEPRINTS[car.id];
  if (exact) return exact;
  switch (car.bodyStyle) {
    case 'suv':
      return CAR_BLUEPRINTS.sierra_rubicon;
    case 'pickup':
      return CAR_BLUEPRINTS.granite_raptor_x;
    case 'wagon':
      return CAR_BLUEPRINTS.nordic_v90_r;
    case 'roadster':
      return CAR_BLUEPRINTS.riviera_z4_spyder;
    case 'luxury':
      return CAR_BLUEPRINTS.monarch_s8;
    case 'compact':
      return CAR_BLUEPRINTS.sola_mini_gt;
    case 'hatch':
      return CAR_BLUEPRINTS.kiro_civic_rs;
    case 'sedan':
      return CAR_BLUEPRINTS.vortex_gt4;
    case 'jdm':
      return CAR_BLUEPRINTS.sakura_s15;
    case 'coupe':
      return CAR_BLUEPRINTS.aurora_gt_coupe;
    case 'muscle':
      return CAR_BLUEPRINTS.ironclad_mustang69;
    case 'euro':
      return CAR_BLUEPRINTS.valkyrie_911;
    case 'super':
      return CAR_BLUEPRINTS.apex_vento_sv;
    case 'hyper':
    default:
      return CAR_BLUEPRINTS.hyperion_x1;
  }
}
