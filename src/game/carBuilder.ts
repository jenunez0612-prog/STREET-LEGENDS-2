import * as THREE from 'three';
import { getCarBlueprint } from './carBlueprints';
import {
  buildFrontFascia,
  buildModularGreenhouse,
  buildModularRim,
  buildSculptedBodyShell,
  DetailLevel,
  getCachedDiscGeometry,
  getCachedTireGeometry,
  lerp,
} from './carGeometry';
import {
  createCarbonFiberTexture,
  createContactShadowTexture,
  createDashClusterCanvas,
  createIntercoolerTexture,
  createLicensePlateTexture,
  createLiveryTexture,
  createMeshGrilleTexture,
  createNeonGlowTexture,
  createPaintFlakeRoughnessTexture,
  createTireTreadTexture,
  drawDashCluster,
} from './textures';
import { CarCustomization, CarDefinition, PaintFinish } from './types';

export interface BuiltCar {
  root: THREE.Group;
  chassis: THREE.Group;
  wheels: THREE.Group[]; // [FL, FR, RL, RR] steering pivot
  wheelMeshes: THREE.Group[]; // [FL, FR, RL, RR] spin pivot
  wheelBaseY: number;
  wheelBaseYs: [number, number, number, number];
  exhaustLocalOffsets: Array<[number, number, number]>;
  bodyMaterial: THREE.MeshPhysicalMaterial;
  glassMaterial: THREE.MeshPhysicalMaterial;
  tailLightMaterial: THREE.MeshStandardMaterial;
  thirdBrakeLightMat: THREE.MeshStandardMaterial;
  headLightMaterial: THREE.MeshStandardMaterial;
  neonMaterial: THREE.MeshBasicMaterial;
  neonLight: THREE.PointLight | null;
  neonPlane: THREE.Mesh;
  nitroFlames: THREE.Mesh[];
  brakeLightGlow: THREE.Mesh[];
  steeringPivot: THREE.Group;
  cockpitGroup: THREE.Group;
  exteriorCabinGroup: THREE.Group;
  damageOverlays: THREE.Mesh[];
  headlightBeamLeft: THREE.SpotLight | null;
  cockpitOffset: THREE.Vector3;
  hoodOffset: THREE.Vector3;
  liveryTexture: THREE.CanvasTexture | null;
  updateDash: (speedKmh: number, rpm: number, maxRpm: number, gear: number, nitro: number) => void;
  setCockpitView: (active: boolean) => void;
  dispose: () => void;
}

const sharedTextures = {
  contact: null as THREE.CanvasTexture | null,
  neon: null as THREE.CanvasTexture | null,
  carbon: null as THREE.CanvasTexture | null,
  grille: null as THREE.CanvasTexture | null,
  intercooler: null as THREE.CanvasTexture | null,
  plate: null as THREE.CanvasTexture | null,
  paintFlake: null as THREE.CanvasTexture | null,
  tireTread: null as THREE.CanvasTexture | null,
};

function getSharedTextures() {
  if (!sharedTextures.contact) sharedTextures.contact = createContactShadowTexture();
  if (!sharedTextures.neon) sharedTextures.neon = createNeonGlowTexture();
  if (!sharedTextures.carbon) sharedTextures.carbon = createCarbonFiberTexture(5);
  if (!sharedTextures.grille) sharedTextures.grille = createMeshGrilleTexture();
  if (!sharedTextures.intercooler) sharedTextures.intercooler = createIntercoolerTexture();
  if (!sharedTextures.plate) sharedTextures.plate = createLicensePlateTexture('SL · 707');
  if (!sharedTextures.paintFlake) sharedTextures.paintFlake = createPaintFlakeRoughnessTexture(42);
  if (!sharedTextures.tireTread) sharedTextures.tireTread = createTireTreadTexture();
  return sharedTextures;
}

function applyPaintFinish(mat: THREE.MeshPhysicalMaterial, color: string, finish: PaintFinish) {
  mat.color.set(color);
  switch (finish) {
    case 'mate':
      mat.metalness = 0.1;
      mat.roughness = 0.72;
      mat.clearcoat = 0.04;
      mat.clearcoatRoughness = 0.68;
      mat.iridescence = 0;
      break;
    case 'gloss':
      mat.metalness = 0.24;
      mat.roughness = 0.16;
      mat.clearcoat = 0.92;
      mat.clearcoatRoughness = 0.06;
      mat.iridescence = 0;
      break;
    case 'cromado':
      mat.metalness = 0.94;
      mat.roughness = 0.14;
      mat.clearcoat = 0.74;
      mat.clearcoatRoughness = 0.09;
      mat.iridescence = 0;
      break;
    case 'perlado':
      mat.metalness = 0.56;
      mat.roughness = 0.26;
      mat.clearcoat = 0.82;
      mat.clearcoatRoughness = 0.1;
      mat.iridescence = 0.55;
      mat.iridescenceIOR = 1.44;
      break;
    case 'metalico':
    default:
      mat.metalness = 0.6;
      mat.roughness = 0.27;
      mat.clearcoat = 0.82;
      mat.clearcoatRoughness = 0.1;
      mat.iridescence = 0;
      break;
  }
  mat.needsUpdate = true;
}

export function buildCarMesh(
  car: CarDefinition,
  customization: CarCustomization,
  options?: { isPlayer?: boolean; isSoftwareGl?: boolean; detailLevel?: DetailLevel },
): BuiltCar {
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };
  const shared = getSharedTextures();
  const bp = getCarBlueprint(car);
  const detail: DetailLevel =
    options?.detailLevel ?? (options?.isSoftwareGl ? 'medium' : options?.isPlayer ? 'high' : 'medium');

  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const { length, width, height, wheelbase, wheelRadius } = car.dimensions;
  const wideExtra =
    customization.aeroKit === 'widebody'
      ? 0.14
      : customization.aeroKit === 'track'
        ? 0.17
        : 0.0;
  const bodyWidth = width - 0.1 + wideExtra * 0.52;
  const halfL = length * 0.5;
  const yBeltAbs = height * bp.beltHeight - 0.02;

  // ---------------- MATERIALS ----------------
  const bodyMaterial = track(
    new THREE.MeshPhysicalMaterial({
      color: customization.paintColor,
      metalness: 0.6,
      roughness: 0.27,
      roughnessMap: shared.paintFlake,
      clearcoat: 0.84,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.08,
    }),
  );
  applyPaintFinish(bodyMaterial, customization.paintColor, customization.paintFinish);

  const liveryTexture: THREE.CanvasTexture | null = createLiveryTexture(
    customization.paintColor,
    customization.vinyl,
    customization.vinylColor,
    customization.decal,
  );
  if (liveryTexture) {
    bodyMaterial.map = liveryTexture;
    bodyMaterial.color.set('#ffffff');
    bodyMaterial.needsUpdate = true;
  }

  const glassMaterial = track(
    new THREE.MeshPhysicalMaterial({
      color: '#0b1019',
      metalness: 0.1,
      roughness: 0.09,
      clearcoat: 0.72,
      clearcoatRoughness: 0.12,
      transparent: true,
      opacity: THREE.MathUtils.clamp(0.42 + customization.tint * 0.42, 0.42, 0.9),
      side: THREE.DoubleSide,
    }),
  );

  const trimMaterial = track(
    new THREE.MeshStandardMaterial({
      color: '#11141b',
      metalness: 0.22,
      roughness: 0.68,
    }),
  );

  const chromeMaterial = track(
    new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      metalness: 0.9,
      roughness: 0.18,
    }),
  );

  const carbonMaterial = track(
    new THREE.MeshStandardMaterial({
      map: shared.carbon,
      color: '#9aa4b4',
      metalness: 0.36,
      roughness: 0.38,
    }),
  );

  const grilleMaterial = track(
    new THREE.MeshStandardMaterial({
      map: shared.grille,
      color: '#525b68',
      roughness: 0.78,
      metalness: 0.48,
    }),
  );

  const intercoolerMat = track(
    new THREE.MeshStandardMaterial({
      map: shared.intercooler,
      color: '#b0bac8',
      metalness: 0.75,
      roughness: 0.34,
    }),
  );

  const tireMaterial = track(
    new THREE.MeshStandardMaterial({
      map: shared.tireTread,
      color: bp.tireStyle === 'allTerrain' ? '#1c1e22' : '#20232a',
      metalness: 0.04,
      roughness: bp.tireStyle === 'allTerrain' ? 0.96 : 0.9,
    }),
  );

  const thirdBrakeLightMat = track(
    new THREE.MeshStandardMaterial({
      color: '#7f1d1d',
      emissive: '#ef4444',
      emissiveIntensity: 0.14,
      roughness: 0.2,
    }),
  );

  const headLightMaterial = track(
    new THREE.MeshStandardMaterial({
      color: '#f1f5f9',
      emissive: '#dbeafe',
      emissiveIntensity: 1.12,
      roughness: 0.16,
    }),
  );

  const amberLedMaterial = track(
    new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#f59e0b',
      emissiveIntensity: 1.05,
      roughness: 0.2,
    }),
  );

  const tailLightMaterial = track(
    new THREE.MeshStandardMaterial({
      color: '#b91c1c',
      emissive: '#dc2626',
      emissiveIntensity: 0.88,
      roughness: 0.22,
    }),
  );

  const interiorMat = track(
    new THREE.MeshStandardMaterial({
      color: bp.interiorColor,
      roughness: 0.82,
      metalness: 0.05,
    }),
  );
  const interiorAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: bp.interiorAccent,
      roughness: 0.65,
      metalness: 0.12,
    }),
  );

  // ---------------- 1. SCULPTED LOWER BODY SHELL ----------------
  const lowerBodyGeo = track(buildSculptedBodyShell(car, bp, wideExtra, detail));
  const lowerBodyMesh = new THREE.Mesh(lowerBodyGeo, bodyMaterial);
  lowerBodyMesh.castShadow = true;
  lowerBodyMesh.receiveShadow = true;
  chassis.add(lowerBodyMesh);

  // ---------------- 2. WHEEL POSITIONS, WELLS & EXPOSED FLARES ----------------
  const halfTrackX = width * (bp.tireStyle === 'allTerrain' ? 0.49 : 0.46) + wideExtra * 0.42;
  const halfWheelbase = wheelbase * 0.5;
  const wheelPositions: Array<[number, number, number, number]> = [
    [-halfTrackX, wheelRadius * bp.wheelScaleFront, -halfWheelbase, bp.wheelScaleFront],
    [halfTrackX, wheelRadius * bp.wheelScaleFront, -halfWheelbase, bp.wheelScaleFront],
    [-halfTrackX, wheelRadius * bp.wheelScaleRear, halfWheelbase, bp.wheelScaleRear],
    [halfTrackX, wheelRadius * bp.wheelScaleRear, halfWheelbase, bp.wheelScaleRear],
  ];

  // Dark inner wheel wells so arches always look solid
  wheelPositions.forEach(([wx, wy, wz, wScale]) => {
    const r = wheelRadius * wScale;
    const well = new THREE.Mesh(
      track(new THREE.CylinderGeometry(r + 0.045, r + 0.045, 0.34, 16)),
      trimMaterial,
    );
    well.rotation.z = Math.PI / 2;
    well.position.set(wx * 0.82, wy, wz);
    chassis.add(well);
  });

  // Prominent rugged exposed fender flares (Rubicon / Raptor / Hellcat / Widebody!)
  if (bp.hasExposedFenders || customization.aeroKit === 'widebody' || customization.aeroKit === 'track') {
    const flareMat =
      bp.boxiness > 0.7
        ? trimMaterial
        : customization.aeroKit === 'track'
          ? carbonMaterial
          : bodyMaterial;
    const flareTube = bp.tireStyle === 'allTerrain' ? 0.095 : 0.052;
    wheelPositions.forEach(([wx, wy, wz, wScale]) => {
      const r = wheelRadius * wScale;
      const arch = new THREE.Mesh(
        track(new THREE.TorusGeometry(r + (bp.tireStyle === 'allTerrain' ? 0.1 : 0.068), flareTube, 8, 20, Math.PI)),
        flareMat,
      );
      arch.rotation.y = Math.PI / 2;
      arch.position.set(wx * (bp.boxiness > 0.7 ? 0.94 : 0.99), wy + (bp.boxiness > 0.7 ? 0.04 : 0.02), wz);
      chassis.add(arch);
    });
  }

  // ---------------- 3. EXTRUDED GREENHOUSE, ROOF, PILLARS ----------------
  const exteriorCabinGroup = new THREE.Group();
  chassis.add(exteriorCabinGroup);

  const cabinStartZ = lerp(-halfL, halfL, bp.cabinStart);
  const roofEndZ = lerp(-halfL, halfL, bp.roofEnd);
  const cabinEndZ = lerp(-halfL, halfL, bp.cabinEnd);

  const gh = buildModularGreenhouse(
    car,
    bp,
    wideExtra,
    bodyMaterial,
    glassMaterial,
    trimMaterial,
    carbonMaterial,
    chromeMaterial,
    track,
  );
  exteriorCabinGroup.add(gh.glassMesh);
  if (gh.roofMesh) exteriorCabinGroup.add(gh.roofMesh);
  exteriorCabinGroup.add(gh.pillarGroup);

  // ---------------- 4. VISIBLE CABIN INTERIOR (SEATS, CONSOLE, DASH, WHEEL) ----------------
  const cockpitGroup = new THREE.Group();
  chassis.add(cockpitGroup);

  const dashCanvas = createDashClusterCanvas();
  track(dashCanvas.texture);
  const dashScreenMat = track(new THREE.MeshBasicMaterial({ map: dashCanvas.texture }));
  drawDashCluster(dashCanvas.ctx, dashCanvas.texture, 0, 950, 8000, 1, 100);

  const cabinZ = (cabinStartZ + cabinEndZ) * 0.5;
  const dashZ = cabinStartZ + (bp.boxiness > 0.7 ? 0.24 : 0.36);

  // Sculpted dashboard & center console tunnel
  const dashBody = new THREE.Mesh(
    track(new THREE.BoxGeometry(bodyWidth * 0.8, 0.22, 0.44)),
    interiorMat,
  );
  dashBody.position.set(0, height * 0.59, dashZ);
  cockpitGroup.add(dashBody);

  const consoleTunnel = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.24, 0.19, Math.max(0.7, cabinEndZ - dashZ - 0.3))),
    interiorMat,
  );
  consoleTunnel.position.set(0, height * 0.49, (dashZ + cabinEndZ) * 0.48);
  exteriorCabinGroup.add(consoleTunnel);

  const gaugeScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(0.42, 0.14)), dashScreenMat);
  gaugeScreen.position.set(-bodyWidth * 0.19, height * 0.69, dashZ + 0.205);
  gaugeScreen.rotation.x = -0.18;
  cockpitGroup.add(gaugeScreen);

  // Infotainment screen
  const centerScreen = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.22, 0.2, 0.032)),
    track(new THREE.MeshStandardMaterial({ color: '#0b1220', emissive: '#1e293b', emissiveIntensity: 0.32, roughness: 0.2 })),
  );
  centerScreen.position.set(0.04, height * 0.64, dashZ + 0.22);
  centerScreen.rotation.x = -0.25;
  cockpitGroup.add(centerScreen);

  // Circular chrome vents
  [-bodyWidth * 0.34, -bodyWidth * 0.01, bodyWidth * 0.28].forEach((vx) => {
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.042, 0.008, 8, 16)), chromeMaterial);
    ring.position.set(vx, height * 0.67, dashZ + 0.22);
    cockpitGroup.add(ring);
  });

  // Steering wheel + shift paddles + driver gloves
  const steeringPivot = new THREE.Group();
  steeringPivot.position.set(-bodyWidth * 0.19, height * 0.66, dashZ + 0.36);
  steeringPivot.rotation.x = -0.28;
  cockpitGroup.add(steeringPivot);

  steeringPivot.add(new THREE.Mesh(track(new THREE.TorusGeometry(0.145, 0.022, 10, 24)), trimMaterial));
  const topMarker = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.024, 0.028, 0.032)),
    track(new THREE.MeshBasicMaterial({ color: bp.interiorAccent })),
  );
  topMarker.position.set(0, 0.145, 0);
  steeringPivot.add(topMarker);
  steeringPivot.add(new THREE.Mesh(track(new THREE.BoxGeometry(0.25, 0.034, 0.024)), carbonMaterial));
  const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 0.044, 14)), carbonMaterial);
  hub.rotation.x = Math.PI / 2;
  steeringPivot.add(hub);

  [-0.088, 0.088].forEach((px) => {
    const paddle = new THREE.Mesh(track(new THREE.BoxGeometry(0.028, 0.08, 0.011)), chromeMaterial);
    paddle.position.set(px, 0.024, -0.026);
    steeringPivot.add(paddle);
  });

  const gloveMat = track(new THREE.MeshStandardMaterial({ color: '#27272a', roughness: 0.72 }));
  [-0.145, 0.145].forEach((hx) => {
    const hand = new THREE.Mesh(track(new THREE.SphereGeometry(0.035, 8, 8)), gloveMat);
    hand.scale.set(0.85, 1.3, 0.9);
    hand.position.set(hx, -0.01, 0.02);
    steeringPivot.add(hand);
  });

  // Twin bolstered front sport seats + headrests (+ rear bench for 4/5-door cars!)
  const seatBackGeo = track(new THREE.BoxGeometry(0.38, 0.44, 0.1));
  const headrestGeo = track(new THREE.BoxGeometry(0.22, 0.14, 0.085));
  const bolsterGeo = track(new THREE.BoxGeometry(0.06, 0.38, 0.14));
  const seatZ = bp.cabinType === 'pickupCab' ? cabinZ - 0.18 : cabinZ + 0.06;

  [-0.35, 0.35].forEach((sx) => {
    const sGroup = new THREE.Group();
    sGroup.position.set(sx, height * 0.56, seatZ);
    sGroup.rotation.x = -0.18;
    sGroup.add(new THREE.Mesh(seatBackGeo, interiorMat));
    const hr = new THREE.Mesh(headrestGeo, interiorAccentMat);
    hr.position.set(0, 0.28, 0.01);
    sGroup.add(hr);
    [-0.19, 0.19].forEach((bx) => {
      const bolster = new THREE.Mesh(bolsterGeo, interiorAccentMat);
      bolster.position.set(bx, -0.02, -0.03);
      sGroup.add(bolster);
    });
    exteriorCabinGroup.add(sGroup);
  });

  if (bp.doorCount >= 4 && detail !== 'low') {
    const rearBench = new THREE.Mesh(
      track(new THREE.BoxGeometry(bodyWidth * 0.72, 0.36, 0.12)),
      interiorMat,
    );
    rearBench.position.set(0, height * 0.56, cabinEndZ - 0.22);
    exteriorCabinGroup.add(rearBench);
  }

  // First-person cockpit A-pillar frame (hidden in exterior chase/garage)
  const cockpitFrame = new THREE.Group();
  cockpitFrame.visible = false;
  cockpitGroup.add(cockpitFrame);
  [-1, 1].forEach((dir) => {
    const p = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, 0.62, 0.095)), trimMaterial);
    p.position.set(dir * (bodyWidth * 0.41), height * 0.85, dashZ + 0.1);
    p.rotation.x = 0.58;
    p.rotation.z = dir * 0.14;
    cockpitFrame.add(p);
  });
  const headerBar = new THREE.Mesh(track(new THREE.BoxGeometry(bodyWidth * 0.9, 0.08, 0.2)), trimMaterial);
  headerBar.position.set(0, height * 1.04, dashZ + 0.24);
  cockpitFrame.add(headerBar);
  const rvMirror = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.072, 0.036)), trimMaterial);
  rvMirror.position.set(0.02, height * 0.95, dashZ + 0.2);
  cockpitFrame.add(rvMirror);

  // ---------------- 5. FRONT FASCIA, GRILLE, HEADLIGHTS & BUMPERS ----------------
  const frontFascia = buildFrontFascia(
    car,
    bp,
    bodyWidth,
    wideExtra,
    {
      body: bodyMaterial,
      trim: trimMaterial,
      carbon: carbonMaterial,
      grille: grilleMaterial,
      chrome: chromeMaterial,
      intercooler: intercoolerMat,
      headLight: headLightMaterial,
      amberLed: amberLedMaterial,
    },
    track,
  );
  chassis.add(frontFascia);

  // Side skirts / running boards
  const skirtMat =
    bp.tireStyle === 'allTerrain'
      ? trimMaterial
      : customization.skirt === 'carbono'
        ? carbonMaterial
        : trimMaterial;
  const skirtH = bp.tireStyle === 'allTerrain' ? 0.068 : customization.skirt === 'serie' ? 0.042 : 0.072;
  const skirtGeo = track(new THREE.BoxGeometry(bp.tireStyle === 'allTerrain' ? 0.15 : 0.1, skirtH, wheelbase * 0.66));
  [-1, 1].forEach((dir) => {
    const sk = new THREE.Mesh(skirtGeo, skirtMat);
    sk.position.set(dir * (bodyWidth * 0.47 + wideExtra * 0.24), bp.groundClearance + 0.04, 0);
    chassis.add(sk);
  });

  // ---------------- 6. SIGNATURE DETAILS: INTAKES, SCOOPS, BED, SPARE, RAILS ----------------
  // Sculpted side air intakes (911 Turbo / Revuelto / R800!)
  if (bp.hasSideIntakes) {
    [-1, 1].forEach((dir) => {
      const intake = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.11, height * 0.28, length * 0.13)),
        trimMaterial,
      );
      intake.position.set(dir * (bodyWidth * 0.495), height * 0.44, 0.56);
      intake.rotation.y = dir * 0.18;
      chassis.add(intake);
      const meshIn = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.04, height * 0.22, length * 0.1)),
        grilleMaterial,
      );
      meshIn.position.set(dir * (bodyWidth * 0.52), height * 0.44, 0.56);
      meshIn.rotation.y = dir * 0.18;
      chassis.add(meshIn);
    });
  }

  // Super/Hypercar side blades & flying buttresses & shark fin
  if (bp.hasSideBlades) {
    [-1, 1].forEach((dir) => {
      const blade = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.1, height * 0.3, length * 0.2)),
        carbonMaterial,
      );
      blade.position.set(dir * (bodyWidth * 0.5), height * 0.38, 0.34);
      blade.rotation.y = dir * 0.15;
      chassis.add(blade);
    });
  }
  if (bp.hasButtresses) {
    [-1, 1].forEach((dir) => {
      const btr = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.15, 0.11, length * 0.25)),
        bodyMaterial,
      );
      btr.position.set(dir * (bodyWidth * 0.33), height * 0.72, halfL * 0.55);
      btr.rotation.x = 0.22;
      btr.rotation.y = -dir * 0.12;
      chassis.add(btr);
    });
  }
  if (bp.hasSharkFin) {
    const fin = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.028, 0.12, 0.22)),
      bp.roofColorMode === 'carbon' ? carbonMaterial : trimMaterial,
    );
    fin.position.set(0, height + bp.roofCrown + 0.045, roofEndZ - 0.16);
    fin.rotation.x = 0.24;
    exteriorCabinGroup.add(fin);
  }
  if (bp.hasWhipAntenna && detail !== 'low') {
    const ant = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.012, 0.42, 6)), trimMaterial);
    ant.position.set(bodyWidth * 0.42, height * bp.hoodHeight + 0.24, cabinStartZ - 0.1);
    chassis.add(ant);
  }

  // Hood scoops (stock blueprint OR user customization)
  const effectiveHood =
    customization.hood !== 'serie'
      ? customization.hood
      : bp.hoodScoop === 'rally' || bp.hoodScoop === 'muscle' || bp.hoodScoop === 'jeep'
        ? 'toma'
        : bp.hoodScoop === 'vents'
          ? 'ventilado'
          : 'serie';

  if (effectiveHood === 'toma') {
    const scoopW = bp.hoodScoop === 'rally' ? bodyWidth * 0.34 : bp.hoodScoop === 'muscle' ? bodyWidth * 0.28 : bodyWidth * 0.26;
    const scoopH = bp.hoodScoop === 'jeep' ? 0.08 : 0.095;
    const scoopMat = customization.hood === 'toma' ? carbonMaterial : bodyMaterial;
    const scoop = new THREE.Mesh(track(new THREE.BoxGeometry(scoopW, scoopH, 0.56)), scoopMat);
    scoop.position.set(0, height * bp.hoodHeight + 0.065, -length * 0.25);
    scoop.rotation.x = 0.05;
    chassis.add(scoop);
    const mouth = new THREE.Mesh(track(new THREE.PlaneGeometry(scoopW * 0.8, scoopH * 0.55)), grilleMaterial);
    mouth.position.set(0, height * bp.hoodHeight + 0.062, -length * 0.25 - 0.282);
    mouth.rotation.y = Math.PI;
    chassis.add(mouth);
  } else if (effectiveHood === 'ventilado') {
    [-0.22, 0.22].forEach((vx) => {
      const vent = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.025, 0.36)), trimMaterial);
      vent.position.set(vx, height * bp.hoodHeight + 0.04, -length * 0.25);
      vent.rotation.x = 0.06;
      chassis.add(vent);
    });
  }

  // Station Wagon / Coupe-SUV Silver Roof Rails
  if (bp.hasRoofRails) {
    const railLen = Math.max(0.8, Math.abs(roofEndZ - lerp(-halfL, halfL, bp.roofStart)) - 0.14);
    const railMidZ = (lerp(-halfL, halfL, bp.roofStart) + roofEndZ) * 0.5;
    [-1, 1].forEach((dir) => {
      const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.042, 0.052, railLen)), chromeMaterial);
      rail.position.set(dir * (bodyWidth * bp.roofWidthRatio * 0.42), height + bp.roofCrown + 0.03, railMidZ);
      exteriorCabinGroup.add(rail);
    });
  }

  // Pick-up Open Cargo Bed Liner & Protective Side Rails
  if (bp.hasCargoBed) {
    const bedFloor = new THREE.Mesh(
      track(new THREE.PlaneGeometry(bodyWidth * 0.78, length * 0.28)),
      trimMaterial,
    );
    bedFloor.rotation.x = -Math.PI / 2;
    bedFloor.position.set(0, height * bp.beltHeight - 0.32, halfL * 0.62);
    chassis.add(bedFloor);
    [-1, 1].forEach((dir) => {
      const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.04, length * 0.28)), trimMaterial);
      rail.position.set(dir * (bodyWidth * 0.43), height * bp.beltHeight - 0.005, halfL * 0.62);
      chassis.add(rail);
    });
  }

  // Off-road SUV Tailgate Spare Tire & Rim!
  if (bp.hasRearSpare) {
    const spareTire = new THREE.Mesh(
      getCachedTireGeometry(wheelRadius * 0.94, 0.26, 'allTerrain', 22),
      tireMaterial,
    );
    spareTire.rotation.y = Math.PI / 2;
    spareTire.position.set(0, height * 0.52, halfL + 0.14);
    spareTire.castShadow = true;
    chassis.add(spareTire);

    const spareRim = buildModularRim('offroad', wheelRadius * 0.9, customization.rimColor, chromeMaterial, track);
    spareRim.rotation.y = -Math.PI / 2;
    spareRim.position.set(0, height * 0.52, halfL + 0.21);
    chassis.add(spareRim);
  }

  // Mid-engine louvers
  if (bp.hasRearLouvers && detail !== 'low') {
    for (let l = 0; l < 5; l++) {
      const slat = new THREE.Mesh(
        track(new THREE.BoxGeometry(bodyWidth * 0.48, 0.025, 0.1)),
        carbonMaterial,
      );
      slat.position.set(0, height * 0.74 - l * 0.032, roofEndZ + 0.24 + l * 0.16);
      slat.rotation.x = 0.22;
      exteriorCabinGroup.add(slat);
    }
  }

  // Exterior mirrors, door handles & windshield wipers
  [-1, 1].forEach((dir) => {
    const stalk = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.032, 0.044)), trimMaterial);
    stalk.position.set(dir * (bodyWidth * 0.47), yBeltAbs + 0.04, cabinStartZ + 0.22);
    chassis.add(stalk);
    const cap = new THREE.Mesh(
      track(bp.boxiness > 0.7 ? new THREE.BoxGeometry(0.18, 0.13, 0.095) : new THREE.SphereGeometry(0.068, 12, 10)),
      bp.boxiness > 0.7 ? trimMaterial : bodyMaterial,
    );
    if (bp.boxiness <= 0.7) cap.scale.set(1.4, 0.68, 1.0);
    cap.position.set(dir * (bodyWidth * 0.53), yBeltAbs + 0.075, cabinStartZ + 0.24);
    chassis.add(cap);

    // Door handles (1 per side for 2-door, 2 per side for 4/5-door!)
    if (detail !== 'low') {
      const handleZs = bp.doorCount >= 4 ? [0.02, 0.76] : [0.26];
      for (const hz of handleZs) {
        const handle = new THREE.Mesh(track(new THREE.BoxGeometry(0.028, 0.03, 0.16)), bp.boxiness > 0.7 ? trimMaterial : bodyMaterial);
        handle.position.set(dir * (bodyWidth * 0.502), yBeltAbs - 0.1, hz);
        chassis.add(handle);
      }
      // Subtle vertical door seam lines
      const seam = new THREE.Mesh(track(new THREE.BoxGeometry(0.012, height * 0.34, 0.012)), trimMaterial);
      seam.position.set(dir * (bodyWidth * 0.498), yBeltAbs - 0.16, cabinStartZ + 0.18);
      chassis.add(seam);
    }
  });

  // Windshield wipers
  if (detail === 'high') {
    [-0.24, 0.16].forEach((wx) => {
      const wiper = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.016, 0.02)), trimMaterial);
      wiper.position.set(wx, yBeltAbs + 0.035, cabinStartZ - 0.03);
      wiper.rotation.z = 0.08;
      wiper.rotation.y = 0.12;
      exteriorCabinGroup.add(wiper);
    });
  }

  // ---------------- 7. REAR DIFFUSER, TAILLIGHTS & PLATE ----------------
  const rearW = bodyWidth * bp.rearTaper;
  if (!bp.hasRearSpare) {
    const rearMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(rearW * 0.8, 0.18)), grilleMaterial);
    rearMesh.position.set(0, Math.max(bp.groundClearance + 0.16, height * bp.tailDrop * 0.6), halfL + 0.018);
    chassis.add(rearMesh);

    const plate = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.42, 0.105)),
      track(new THREE.MeshStandardMaterial({ map: shared.plate, roughness: 0.48, metalness: 0.1 })),
    );
    plate.position.set(0, height * bp.tailDrop * 0.68, halfL + 0.024);
    chassis.add(plate);
  }

  const diffuser = new THREE.Mesh(
    track(new THREE.BoxGeometry(rearW * 0.86, bp.tireStyle === 'allTerrain' ? 0.15 : 0.115, 0.22)),
    bp.tireStyle === 'allTerrain' ? trimMaterial : carbonMaterial,
  );
  diffuser.position.set(0, bp.groundClearance + 0.06, halfL - 0.01);
  chassis.add(diffuser);

  if (bp.tireStyle !== 'allTerrain') {
    const finGeo = track(new THREE.BoxGeometry(0.024, 0.125, 0.24));
    [-0.56, -0.32, 0, 0.32, 0.56].forEach((fx) => {
      const fin = new THREE.Mesh(finGeo, carbonMaterial);
      fin.position.set(fx * rearW * 0.68, bp.groundClearance + 0.06, halfL + 0.015);
      chassis.add(fin);
    });
  }

  // Signature Taillights
  const tlY = height * bp.tailDrop * 0.84;
  const brakeLightGlow: THREE.Mesh[] = [];
  if (bp.taillightStyle === 'blade' || bp.taillightStyle === 'laser') {
    const bar = new THREE.Mesh(
      track(new THREE.BoxGeometry(rearW * 0.84, bp.taillightStyle === 'laser' ? 0.032 : 0.048, 0.042)),
      tailLightMaterial,
    );
    bar.position.set(0, tlY, halfL + 0.014);
    chassis.add(bar);
    brakeLightGlow.push(bar);
  } else if (bp.taillightStyle === 'quadJdm') {
    [-0.38, -0.25, 0.25, 0.38].forEach((tx) => {
      const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.052, 0.015, 8, 16)), tailLightMaterial);
      ring.position.set(tx * rearW, tlY, halfL + 0.018);
      chassis.add(ring);
      brakeLightGlow.push(ring);
    });
  } else if (bp.taillightStyle === 'triBar') {
    [-1, 1].forEach((dir) => {
      [-0.08, 0, 0.08].forEach((off) => {
        const bar = new THREE.Mesh(track(new THREE.BoxGeometry(0.038, 0.145, 0.038)), tailLightMaterial);
        bar.position.set(dir * (rearW * 0.34 + off), tlY, halfL + 0.016);
        chassis.add(bar);
        brakeLightGlow.push(bar);
      });
    });
  } else if (bp.taillightStyle === 'truckVertical' || bp.taillightStyle === 'suvSquare') {
    [-1, 1].forEach((dir) => {
      const h = bp.taillightStyle === 'truckVertical' ? 0.28 : 0.16;
      const w = bp.taillightStyle === 'truckVertical' ? 0.1 : 0.14;
      const tl = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, 0.05)), tailLightMaterial);
      tl.position.set(dir * (rearW * 0.44), tlY - 0.03, halfL + 0.02);
      chassis.add(tl);
      brakeLightGlow.push(tl);
    });
  } else if (bp.taillightStyle === 'ysl') {
    [-1, 1].forEach((dir) => {
      const main = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.036, 0.04)), tailLightMaterial);
      main.position.set(dir * rearW * 0.33, tlY, halfL + 0.016);
      chassis.add(main);
      const wing = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.028, 0.038)), tailLightMaterial);
      wing.position.set(dir * rearW * 0.39, tlY + 0.042, halfL + 0.016);
      wing.rotation.z = dir * 0.55;
      chassis.add(wing);
      brakeLightGlow.push(main);
    });
  } else {
    [-1, 1].forEach((dir) => {
      const tl = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.068, 0.04)), tailLightMaterial);
      tl.position.set(dir * (rearW * 0.32), tlY, halfL + 0.016);
      chassis.add(tl);
      brakeLightGlow.push(tl);
    });
  }

  // Third high-mount brake light
  const thirdBrake = new THREE.Mesh(
    track(new THREE.BoxGeometry(bodyWidth * 0.28, 0.024, 0.04)),
    thirdBrakeLightMat,
  );
  thirdBrake.position.set(0, height - 0.04, roofEndZ + 0.05);
  exteriorCabinGroup.add(thirdBrake);

  // ---------------- 8. SPOILER / RALLY WING ----------------
  const effSpoiler =
    customization.spoiler !== 'ninguno'
      ? customization.spoiler
      : bp.hasDefaultWing === 'rally' || bp.hasDefaultWing === 'gt'
        ? 'gt'
        : bp.hasDefaultWing === 'lip'
          ? 'lip'
          : 'ninguno';

  if (effSpoiler !== 'ninguno' && !bp.hasCargoBed && !bp.hasRearSpare) {
    const spMat = customization.spoiler === 'carbono' ? carbonMaterial : bodyMaterial;
    const deckY =
      bp.cabinType === 'hatchback' || bp.cabinType === 'wagon'
        ? height + bp.roofCrown - 0.02
        : height * bp.rearDeckHeight + (bp.hasDucktail ? 0.06 : 0.0);
    const wingZ =
      bp.cabinType === 'hatchback' || bp.cabinType === 'wagon'
        ? roofEndZ + 0.1
        : halfL - 0.12;

    if (effSpoiler === 'lip') {
      const lip = new THREE.Mesh(track(new THREE.BoxGeometry(rearW * 0.88, 0.055, 0.18)), spMat);
      lip.position.set(0, deckY + 0.02, wingZ);
      lip.rotation.x = 0.28;
      chassis.add(lip);
    } else {
      const wingH = customization.spoiler === 'carbono' ? 0.32 : bp.hasDefaultWing === 'rally' ? 0.24 : 0.21;
      const wingW = customization.spoiler === 'carbono' ? width + 0.16 : width - 0.06;
      const blade = new THREE.Mesh(track(new THREE.BoxGeometry(wingW, 0.036, 0.26)), spMat);
      blade.position.set(0, deckY + wingH, wingZ);
      blade.rotation.x = 0.14;
      blade.castShadow = true;
      chassis.add(blade);

      const plateGeo = track(new THREE.BoxGeometry(0.028, 0.15, 0.32));
      [-1, 1].forEach((dir) => {
        const endplate = new THREE.Mesh(plateGeo, bp.hasDefaultWing === 'rally' ? bodyMaterial : carbonMaterial);
        endplate.position.set(dir * wingW * 0.5, deckY + wingH, wingZ);
        chassis.add(endplate);
        const strut = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, wingH + 0.04, 0.14)), bp.hasDefaultWing === 'rally' ? bodyMaterial : carbonMaterial);
        strut.position.set(dir * (rearW * 0.3), deckY + wingH * 0.5, wingZ - 0.03);
        strut.rotation.x = -0.18;
        chassis.add(strut);
      });
    }
  }

  // ---------------- 9. EXHAUSTS & NITRO FLAMES ----------------
  const exhaustInnerMat = track(new THREE.MeshBasicMaterial({ color: '#050608' }));
  const nitroFlames: THREE.Mesh[] = [];
  const flameMat = track(
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  const exY = bp.groundClearance + 0.08;
  const exhaustPositions: Array<[number, number, number]> =
    bp.exhaustLayout === 'dualCenter'
      ? [[-0.14, exY, 0.066], [0.14, exY, 0.066]]
      : bp.exhaustLayout === 'quadCenter'
        ? [[-0.22, exY, 0.046], [-0.08, exY, 0.046], [0.08, exY, 0.046], [0.22, exY, 0.046]]
        : bp.exhaustLayout === 'tripleHigh'
          ? [[-0.14, exY + 0.19, 0.052], [0, exY + 0.19, 0.058], [0.14, exY + 0.19, 0.052]]
          : bp.exhaustLayout === 'singleSide'
            ? [[rearW * 0.36, exY, 0.058]]
            : bp.exhaustLayout === 'rectDual'
              ? [[-0.44, exY, 0.065], [0.44, exY, 0.065]]
              : bp.exhaustLayout === 'dualWide'
                ? [[-0.48, exY, 0.064], [0.48, exY, 0.064]]
                : [[-0.5, exY, 0.046], [-0.36, exY, 0.046], [0.36, exY, 0.046], [0.5, exY, 0.046]];

  exhaustPositions.forEach(([ex, ey, r]) => {
    const pipe = new THREE.Mesh(
      track(bp.exhaustLayout === 'rectDual' ? new THREE.BoxGeometry(r * 2.2, r * 1.15, 0.22) : new THREE.CylinderGeometry(r, r, 0.22, 12)),
      chromeMaterial,
    );
    if (bp.exhaustLayout !== 'rectDual') pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, ey, halfL + 0.035);
    chassis.add(pipe);

    const bore = new THREE.Mesh(track(new THREE.CircleGeometry(r * 0.78, 10)), exhaustInnerMat);
    bore.position.set(ex, ey, halfL + 0.147);
    chassis.add(bore);

    const flame = new THREE.Mesh(track(new THREE.ConeGeometry(r * 1.4, 1.05, 8)), flameMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(ex, ey, halfL + 0.6);
    flame.visible = false;
    chassis.add(flame);
    nitroFlames.push(flame);
  });

  // ---------------- 10. WHEELS, ALL-TERRAIN TIRES, DISCS, CALIPERS & 9 RIMS ----------------
  const wheels: THREE.Group[] = [];
  const wheelMeshes: THREE.Group[] = [];
  const discMat = track(new THREE.MeshStandardMaterial({ color: '#6b7280', metalness: 0.85, roughness: 0.34 }));
  const caliperMat = track(new THREE.MeshStandardMaterial({ color: bp.caliperColor, metalness: 0.45, roughness: 0.36 }));
  const caliperGeo = track(new THREE.BoxGeometry(0.08, 0.16, 0.11));

  // If player kept default 'sport5', showcase each vehicle's signature blueprint rim!
  const effectiveRim =
    customization.rimStyle === 'sport5' ? bp.defaultRim : customization.rimStyle;

  wheelPositions.forEach(([wx, wy, wz, wScale], idx) => {
    const r = wheelRadius * wScale;
    const isRear = idx >= 2;
    const wWidth = (0.27 + wideExtra * 0.24) * bp.tireWidthRatio * (isRear && bp.wheelScaleRear > 1 ? 1.1 : 1.0);

    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, wy, wz);
    root.add(steerPivot);
    wheels.push(steerPivot);

    const cal = new THREE.Mesh(caliperGeo, caliperMat);
    cal.position.set(idx % 2 === 0 ? -0.035 : 0.035, 0.035, -r * 0.38);
    steerPivot.add(cal);

    const spinPivot = new THREE.Group();
    steerPivot.add(spinPivot);
    wheelMeshes.push(spinPivot);

    const tireGeo = getCachedTireGeometry(r, wWidth, bp.tireStyle, detail === 'high' ? 28 : 20);
    const tire = new THREE.Mesh(tireGeo, tireMaterial);
    tire.castShadow = true;
    spinPivot.add(tire);

    const disc = new THREE.Mesh(getCachedDiscGeometry(r * (bp.tireStyle === 'allTerrain' ? 0.44 : 0.6)), discMat);
    spinPivot.add(disc);

    const rim = buildModularRim(effectiveRim, r, customization.rimColor, chromeMaterial, track);
    rim.position.x = idx % 2 === 0 ? -wWidth * 0.36 : wWidth * 0.36;
    if (idx % 2 === 0) rim.rotation.y = Math.PI;
    spinPivot.add(rim);
  });

  // ---------------- 11. UNDERGLOW, LIGHTS, DAMAGE & CONTACT SHADOWS ----------------
  let headlightBeamLeft: THREE.SpotLight | null = null;
  if (options?.isPlayer && !options?.isSoftwareGl) {
    headlightBeamLeft = new THREE.SpotLight('#e2e8f0', 11, 55, Math.PI * 0.24, 0.72, 1.4);
    headlightBeamLeft.position.set(0, height * 0.52, -halfL + 0.1);
    headlightBeamLeft.target.position.set(0, 0.05, -24);
    chassis.add(headlightBeamLeft);
    chassis.add(headlightBeamLeft.target);
  }

  const hasNeon = customization.neonColor !== 'none';
  const neonMaterial = track(
    new THREE.MeshBasicMaterial({
      map: shared.neon,
      color: hasNeon ? customization.neonColor : '#000000',
      transparent: true,
      opacity: hasNeon ? 0.62 : 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const neonPlane = new THREE.Mesh(track(new THREE.PlaneGeometry(width + 1.0, length + 1.0)), neonMaterial);
  neonPlane.rotation.x = -Math.PI / 2;
  neonPlane.position.y = 0.034;
  neonPlane.visible = hasNeon;
  root.add(neonPlane);

  const neonLight =
    hasNeon && options?.isPlayer && !options?.isSoftwareGl
      ? new THREE.PointLight(customization.neonColor, 2.5, 6, 1.8)
      : null;
  if (neonLight) {
    neonLight.position.set(0, 0.28, 0);
    root.add(neonLight);
  }

  const damageOverlays: THREE.Mesh[] = [];
  const dmgMat = track(new THREE.MeshStandardMaterial({ color: '#1c1917', roughness: 0.95, metalness: 0.1 }));
  [
    [0, bp.groundClearance + 0.2, -halfL - 0.02],
    [-bodyWidth * 0.48, bp.groundClearance + 0.28, -0.45],
    [bodyWidth * 0.48, bp.groundClearance + 0.28, -0.45],
  ].forEach(([dx, dy, dz], i) => {
    const patch = new THREE.Mesh(
      track(new THREE.BoxGeometry(i === 0 ? 0.85 : 0.05, 0.14, i === 0 ? 0.08 : 0.8)),
      dmgMat,
    );
    patch.position.set(dx, dy, dz);
    patch.visible = false;
    chassis.add(patch);
    damageOverlays.push(patch);
  });

  // Double-layer soft grounding contact shadows
  const shadowOuter = new THREE.Mesh(
    track(new THREE.PlaneGeometry(width + 1.55, length + 1.45)),
    track(new THREE.MeshBasicMaterial({ map: shared.contact, transparent: true, opacity: 0.56, depthWrite: false })),
  );
  shadowOuter.rotation.x = -Math.PI / 2;
  shadowOuter.position.y = 0.021;
  root.add(shadowOuter);

  const shadowCore = new THREE.Mesh(
    track(new THREE.PlaneGeometry(width + 0.45, length + 0.4)),
    track(new THREE.MeshBasicMaterial({ map: shared.contact, transparent: true, opacity: 0.72, depthWrite: false })),
  );
  shadowCore.rotation.x = -Math.PI / 2;
  shadowCore.position.y = 0.025;
  root.add(shadowCore);

  chassis.position.y = customization.rideHeight;

  const cockpitOffset = new THREE.Vector3(-bodyWidth * 0.19, height * 0.84, dashZ + 0.54);
  const hoodOffset = new THREE.Vector3(0, height * 0.68, -length * 0.25);
  const exhaustLocalOffsets: Array<[number, number, number]> = exhaustPositions.map(([ex, ey]) => [
    ex,
    ey,
    halfL + 0.16,
  ]);

  return {
    root,
    chassis,
    wheels,
    wheelMeshes,
    wheelBaseY: wheelRadius * bp.wheelScaleFront,
    wheelBaseYs: [
      wheelRadius * bp.wheelScaleFront,
      wheelRadius * bp.wheelScaleFront,
      wheelRadius * bp.wheelScaleRear,
      wheelRadius * bp.wheelScaleRear,
    ],
    exhaustLocalOffsets,
    bodyMaterial,
    glassMaterial,
    tailLightMaterial,
    thirdBrakeLightMat,
    headLightMaterial,
    neonMaterial,
    neonLight,
    neonPlane,
    nitroFlames,
    brakeLightGlow,
    steeringPivot,
    cockpitGroup,
    exteriorCabinGroup,
    damageOverlays,
    headlightBeamLeft,
    cockpitOffset,
    hoodOffset,
    liveryTexture,
    updateDash: (speedKmh, rpm, maxRpm, gear, nitro) => {
      drawDashCluster(dashCanvas.ctx, dashCanvas.texture, speedKmh, rpm, maxRpm, gear, nitro);
    },
    setCockpitView: (active) => {
      exteriorCabinGroup.visible = !active;
      cockpitFrame.visible = active;
    },
    dispose: () => {
      if (liveryTexture) liveryTexture.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
