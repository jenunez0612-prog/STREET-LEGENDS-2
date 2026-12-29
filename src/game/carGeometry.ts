import * as THREE from 'three';
import { CarBlueprint } from './carBlueprints';
import { CarDefinition, RimStyle } from './types';

export type DetailLevel = 'high' | 'medium' | 'low';

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

// ---------------- SHARED GEOMETRY CACHE (Mobile Optimization) ----------------

const tireGeoCache = new Map<string, THREE.LatheGeometry>();
const discGeoCache = new Map<string, THREE.CylinderGeometry>();

export function getCachedTireGeometry(
  radius: number,
  width: number,
  style: CarBlueprint['tireStyle'],
  segments = 28,
): THREE.LatheGeometry {
  const key = `${radius.toFixed(3)}_${width.toFixed(3)}_${style}_${segments}`;
  const existing = tireGeoCache.get(key);
  if (existing) return existing;

  const hw = width * 0.5;
  const rimR = radius * (style === 'allTerrain' ? 0.52 : 0.68);
  const profile: THREE.Vector2[] =
    style === 'allTerrain'
      ? [
          new THREE.Vector2(rimR, -hw + 0.02),
          new THREE.Vector2(radius * 0.84, -hw * 1.04),
          new THREE.Vector2(radius * 0.96, -hw * 0.98),
          new THREE.Vector2(radius * 1.0, -hw * 0.72),
          new THREE.Vector2(radius * 0.985, -hw * 0.5),
          new THREE.Vector2(radius * 1.01, -hw * 0.25),
          new THREE.Vector2(radius * 0.99, 0),
          new THREE.Vector2(radius * 1.01, hw * 0.25),
          new THREE.Vector2(radius * 0.985, hw * 0.5),
          new THREE.Vector2(radius * 1.0, hw * 0.72),
          new THREE.Vector2(radius * 0.96, hw * 0.98),
          new THREE.Vector2(radius * 0.84, hw * 1.04),
          new THREE.Vector2(rimR, hw - 0.02),
          new THREE.Vector2(rimR, -hw + 0.02),
        ]
      : [
          new THREE.Vector2(rimR, -hw + 0.015),
          new THREE.Vector2(radius * 0.88, -hw),
          new THREE.Vector2(radius * 0.975, -hw * 0.86),
          new THREE.Vector2(radius, -hw * 0.56),
          new THREE.Vector2(radius, hw * 0.56),
          new THREE.Vector2(radius * 0.975, hw * 0.86),
          new THREE.Vector2(radius * 0.88, hw),
          new THREE.Vector2(rimR, hw - 0.015),
          new THREE.Vector2(rimR, -hw + 0.015),
        ];

  const geo = new THREE.LatheGeometry(profile, segments);
  geo.rotateZ(Math.PI / 2);
  tireGeoCache.set(key, geo);
  return geo;
}

export function getCachedDiscGeometry(radius: number): THREE.CylinderGeometry {
  const key = radius.toFixed(3);
  const existing = discGeoCache.get(key);
  if (existing) return existing;
  const geo = new THREE.CylinderGeometry(radius, radius, 0.045, 18);
  geo.rotateZ(Math.PI / 2);
  discGeoCache.set(key, geo);
  return geo;
}

// ---------------- 1. SCULPTED MULTI-STATION BODY LOFT ----------------

/**
 * Generates an organic or rugged-boxy automotive lower body shell via lofted cross-sections
 * tailored to each CarBlueprint (with real fender haunches, arched wheel cutouts,
 * Porsche headlamp fender pods, waist pinch, shoulder crease, and pickup cargo drop).
 */
export function buildSculptedBodyShell(
  car: CarDefinition,
  bp: CarBlueprint,
  wideExtra: number,
  detail: DetailLevel,
): THREE.BufferGeometry {
  const { length, width, height, wheelbase, wheelRadius } = car.dimensions;
  const halfL = length * 0.5;
  const baseHalfW = (width - 0.08 + wideExtra * 0.55) * 0.5;
  const frontAxleZ = -wheelbase * 0.5;
  const rearAxleZ = wheelbase * 0.5;

  const NZ = detail === 'high' ? 42 : detail === 'medium' ? 28 : 20;
  const halfRingPts = detail === 'high' ? 10 : 8;
  const ringPts = halfRingPts * 2 - 2;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= NZ; i++) {
    const u = i / NZ; // 0 = front nose, 1 = rear tail
    const z = lerp(-halfL, halfL, u);

    // Planform nose/tail taper (boxy trucks stay square, supercars taper sharply)
    const noseSpan = lerp(0.16, 0.045, bp.boxiness);
    const tailSpan = lerp(0.13, 0.035, bp.boxiness);
    const noseFactor = smoothstep(0, noseSpan, u);
    const tailFactor = smoothstep(1, 1 - tailSpan, u);
    const endTaper = lerp(bp.frontTaper, 1, noseFactor) * lerp(bp.rearTaper, 1, tailFactor);

    // Smooth wheel haunch flares (squared for off-roaders)
    const flareSpreadF = bp.boxiness > 0.7 ? 1.25 : 1.5;
    const flareSpreadR = bp.boxiness > 0.7 ? 1.3 : 1.6;
    const dFront = (z - frontAxleZ) / (wheelRadius * flareSpreadF);
    const dRear = (z - rearAxleZ) / (wheelRadius * flareSpreadR);
    const fBulge = bp.boxiness > 0.7 ? smoothstep(1.2, 0.3, Math.abs(dFront)) : Math.exp(-dFront * dFront);
    const rBulge = bp.boxiness > 0.7 ? smoothstep(1.2, 0.3, Math.abs(dRear)) : Math.exp(-dRear * dRear);
    const haunchExtra = (fBulge * bp.frontFlare + rBulge * bp.rearFlare) * (bp.hasExposedFenders ? 0.52 : 1.0);

    // Hourglass mid-door waist pinch
    const dCenter = z / (halfL * 0.62);
    const doorPinch = -bp.doorPinch * Math.exp(-dCenter * dCenter * 2.6);

    const wMax = baseHalfW * endTaper + haunchExtra + doorPinch;

    // Arched wheel cutouts
    const archRadiusF = wheelRadius * bp.wheelScaleFront * (bp.tireStyle === 'allTerrain' ? 1.15 : 1.08);
    const archRadiusR = wheelRadius * bp.wheelScaleRear * (bp.tireStyle === 'allTerrain' ? 1.15 : 1.08);
    const archF = Math.max(0, 1 - ((z - frontAxleZ) / archRadiusF) ** 2);
    const archR = Math.max(0, 1 - ((z - rearAxleZ) / archRadiusR) ** 2);
    const archCut = Math.sqrt(Math.max(archF, archR));
    const archLift = archCut * wheelRadius * (bp.tireStyle === 'allTerrain' ? 0.7 : 0.9);

    // Base clearance & beltline curve
    const yBaseCenter = bp.groundClearance + (1 - noseFactor) * 0.03 + (1 - tailFactor) * 0.04;
    let yBelt: number;
    if (u < 0.08) {
      yBelt = lerp(height * bp.noseDrop, height * bp.hoodHeight, smoothstep(0, 0.08, u));
    } else if (u < 0.32) {
      yBelt = lerp(height * bp.hoodHeight, height * bp.beltHeight, smoothstep(0.08, 0.32, u));
    } else if (u < 0.86) {
      yBelt = lerp(height * bp.beltHeight, height * bp.rearDeckHeight, smoothstep(0.32, 0.86, u));
    } else {
      yBelt = lerp(height * bp.rearDeckHeight, height * bp.tailDrop, smoothstep(0.86, 1.0, u));
    }

    // Open-top roadster slightly dips door beltline behind A-pillar for sleek silhouette
    if (bp.cabinType === 'openRoadster' || bp.cabinType === 'speedster') {
      const dipZone = smoothstep(bp.cabinStart, bp.cabinStart + 0.08, u) * smoothstep(bp.cabinEnd + 0.05, bp.cabinEnd - 0.08, u);
      yBelt -= dipZone * 0.04;
    }

    yBelt = Math.max(yBelt, yBaseCenter + 0.1);
    const ySideBottom = Math.min(yBaseCenter + archLift, yBelt - 0.035);

    // Hood dome / recessed 911 valley / open cargo bed / open cockpit
    const hoodZone = smoothstep(0.02, 0.13, u) * smoothstep(bp.cabinStart + 0.05, bp.cabinStart - 0.05, u);
    const fenderPodLift = fBulge * bp.fenderPod * height * 0.62;
    const ducktailLift = bp.hasDucktail ? smoothstep(0.89, 0.985, u) * 0.088 : 0;

    let yTopCenter = Math.max(
      yBaseCenter + 0.075,
      yBelt + hoodZone * bp.hoodBulge + ducktailLift + (u < 0.03 ? -0.02 : 0),
    );

    // Carve real recessed cavity inside Pick-up cargo bed!
    if (bp.hasCargoBed && u > 0.67 && u < 0.955) {
      yTopCenter = Math.min(yTopCenter, yBelt - 0.34);
    }

    // Carve open cockpit well for Roadsters & Speedsters!
    if ((bp.cabinType === 'openRoadster' || bp.cabinType === 'speedster') && u > bp.cabinStart + 0.04 && u < bp.cabinEnd - 0.05) {
      yTopCenter = Math.min(yTopCenter, yBelt - 0.26);
    }

    // Right-half cross-section profile transitioning smoothly between organic & boxy
    const edgeRound = lerp(0.84, 0.97, bp.boxiness);
    const shoulderX = lerp(0.89, 0.97, bp.boxiness);
    const hipSwell = lerp(1.0 + bp.shoulderCrease * 0.03, 1.0, bp.boxiness);

    const pts: Array<[number, number]> =
      halfRingPts === 10
        ? [
            [0, yBaseCenter],
            [wMax * 0.66, ySideBottom * 0.94],
            [wMax * edgeRound, lerp(ySideBottom, yBelt, 0.12)],
            [wMax * 0.96, lerp(ySideBottom, yBelt, 0.34)],
            [wMax * hipSwell, lerp(ySideBottom, yBelt, 0.62)],
            [wMax * 0.98, lerp(ySideBottom, yBelt, 0.84)],
            [wMax * shoulderX, yBelt + fenderPodLift],
            [wMax * (bp.hasCargoBed && u > 0.67 && u < 0.955 ? 0.84 : 0.72), bp.hasCargoBed && u > 0.67 && u < 0.955 ? yBelt : yBelt + fenderPodLift * 0.6],
            [wMax * (bp.hasCargoBed && u > 0.67 && u < 0.955 ? 0.76 : 0.36), lerp(yBelt, yTopCenter, bp.hasCargoBed && u > 0.67 && u < 0.955 ? 0.98 : 0.88)],
            [0, yTopCenter],
          ]
        : [
            [0, yBaseCenter],
            [wMax * 0.72, ySideBottom * 0.95],
            [wMax * 0.92, lerp(ySideBottom, yBelt, 0.22)],
            [wMax * hipSwell, lerp(ySideBottom, yBelt, 0.58)],
            [wMax * shoulderX, yBelt + fenderPodLift],
            [wMax * 0.74, bp.hasCargoBed && u > 0.67 && u < 0.955 ? yBelt : yBelt + fenderPodLift * 0.55],
            [wMax * 0.38, lerp(yBelt, yTopCenter, 0.88)],
            [0, yTopCenter],
          ];

    for (let j = 0; j < halfRingPts; j++) {
      positions.push(pts[j][0], pts[j][1], z);
      uvs.push(u, 0.5 + (j / (halfRingPts - 1)) * 0.5);
    }
    for (let j = halfRingPts - 2; j >= 1; j--) {
      positions.push(-pts[j][0], pts[j][1], z);
      uvs.push(u, 0.5 - (j / (halfRingPts - 1)) * 0.5);
    }
  }

  for (let i = 0; i < NZ; i++) {
    const a0 = i * ringPts;
    const b0 = (i + 1) * ringPts;
    for (let j = 0; j < ringPts; j++) {
      const jn = (j + 1) % ringPts;
      indices.push(a0 + j, b0 + jn, b0 + j);
      indices.push(a0 + j, a0 + jn, b0 + jn);
    }
  }

  // Front cap
  const fCenterIdx = positions.length / 3;
  positions.push(0, Math.max(bp.groundClearance + 0.08, height * bp.noseDrop * 0.62), -halfL - 0.018);
  uvs.push(0, 0.5);
  for (let j = 0; j < ringPts; j++) {
    const jn = (j + 1) % ringPts;
    indices.push(fCenterIdx, jn, j);
  }

  // Rear cap
  const rStart = NZ * ringPts;
  const rCenterIdx = positions.length / 3;
  positions.push(0, Math.max(bp.groundClearance + 0.08, height * bp.tailDrop * 0.62), halfL + 0.014);
  uvs.push(1, 0.5);
  for (let j = 0; j < ringPts; j++) {
    const jn = (j + 1) % ringPts;
    indices.push(rCenterIdx, rStart + j, rStart + jn);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// ---------------- 2. EXTRUDED & LOFTED GREENHOUSE WITH REAL PILLARS ----------------

export interface GreenhouseBuild {
  glassMesh: THREE.Mesh;
  roofMesh: THREE.Mesh | null;
  pillarGroup: THREE.Group;
  frameMeshes: THREE.Object3D[];
}

/**
 * Builds an authentic category-specific greenhouse using ExtrudeGeometry profiles,
 * curved sloped windshields, real body-colored arched roofs, transparent tinted side glass
 * that reveals the cabin interior, and crisp A/B/C pillars.
 */
export function buildModularGreenhouse(
  car: CarDefinition,
  bp: CarBlueprint,
  wideExtra: number,
  bodyMat: THREE.Material,
  glassMat: THREE.Material,
  trimMat: THREE.Material,
  carbonMat: THREE.Material,
  chromeMat: THREE.Material,
  track: <T extends { dispose: () => void }>(res: T) => T,
): GreenhouseBuild {
  const { length, width, height } = car.dimensions;
  const halfL = length * 0.5;
  const bodyW = width - 0.1 + wideExtra * 0.52;
  const yBelt = height * bp.beltHeight - 0.025;
  const yRoof = height + bp.roofCrown;

  const cabinStartZ = lerp(-halfL, halfL, bp.cabinStart);
  const roofStartZ = lerp(-halfL, halfL, bp.roofStart);
  const roofEndZ = lerp(-halfL, halfL, bp.roofEnd);
  const cabinEndZ = lerp(-halfL, halfL, bp.cabinEnd);
  const beltW = bodyW * 0.87;
  const roofW = bodyW * bp.roofWidthRatio * 0.94;

  const pillarGroup = new THREE.Group();
  const frameMeshes: THREE.Object3D[] = [];

  // Open-top Roadster / Speedster: sleek raked windshield only + twin speedster roll hoops!
  if (bp.cabinType === 'openRoadster' || bp.cabinType === 'speedster') {
    const wsHeight = bp.cabinType === 'speedster' ? (height - yBelt) * 0.78 : (height - yBelt) * 0.96;
    const wsLen = Math.hypot(roofStartZ - cabinStartZ, wsHeight);
    const wsTilt = Math.atan2(roofStartZ - cabinStartZ, wsHeight);

    const wsMesh = new THREE.Mesh(
      track(new THREE.BoxGeometry(beltW * 0.88, wsLen, 0.032)),
      glassMat,
    );
    wsMesh.position.set(0, yBelt + wsHeight * 0.48, lerp(cabinStartZ, roofStartZ, 0.5));
    wsMesh.rotation.x = wsTilt;
    wsMesh.castShadow = true;

    // Curved windshield top header bar & A-pillars
    [-1, 1].forEach((dir) => {
      const aP = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, wsLen + 0.04, 0.055)), trimMat);
      aP.position.set(dir * (beltW * 0.44), yBelt + wsHeight * 0.48, lerp(cabinStartZ, roofStartZ, 0.5));
      aP.rotation.x = wsTilt;
      aP.rotation.z = dir * 0.1;
      pillarGroup.add(aP);
    });
    const topBar = new THREE.Mesh(track(new THREE.BoxGeometry(beltW * 0.84, 0.05, 0.06)), trimMat);
    topBar.position.set(0, yBelt + wsHeight - 0.01, roofStartZ);
    pillarGroup.add(topBar);

    if (bp.hasRollHoops) {
      [-0.36, 0.36].forEach((hx) => {
        const hoop = new THREE.Mesh(
          track(new THREE.TorusGeometry(0.14, 0.025, 10, 18, Math.PI)),
          bp.cabinType === 'speedster' ? carbonMat : chromeMat,
        );
        hoop.position.set(hx, yBelt + 0.09, cabinEndZ - 0.35);
        pillarGroup.add(hoop);
      });
    }

    if (bp.cabinType === 'speedster') {
      // Sculpted aerodynamic rear humps behind headrests
      [-0.36, 0.36].forEach((hx) => {
        const humpGeo = track(new THREE.SphereGeometry(0.28, 16, 12));
        const hump = new THREE.Mesh(humpGeo, bodyMat);
        hump.scale.set(0.88, 0.58, 2.35);
        hump.position.set(hx, yBelt + 0.05, cabinEndZ + 0.05);
        pillarGroup.add(hump);
      });
    }

    return { glassMesh: wsMesh, roofMesh: null, pillarGroup, frameMeshes };
  }

  // Closed Cabins: build contoured ExtrudeGeometry greenhouse profile!
  const sideShape = new THREE.Shape();
  // Shape coords: x = z (front negative → rear positive), y = vertical above yBelt
  const hTop = yRoof - yBelt;
  sideShape.moveTo(cabinStartZ, 0);
  if (bp.cabinType === 'suvBoxy' || bp.cabinType === 'pickupCab') {
    sideShape.lineTo(roofStartZ, hTop);
    sideShape.lineTo(roofEndZ, hTop);
    sideShape.lineTo(cabinEndZ, 0);
  } else if (bp.cabinType === 'fastback911') {
    sideShape.quadraticCurveTo(lerp(cabinStartZ, roofStartZ, 0.55), hTop * 0.72, roofStartZ, hTop * 0.96);
    sideShape.quadraticCurveTo(lerp(roofStartZ, roofEndZ, 0.5), hTop * 1.07, roofEndZ, hTop * 0.94);
    sideShape.quadraticCurveTo(lerp(roofEndZ, cabinEndZ, 0.45), hTop * 0.62, cabinEndZ, 0);
  } else if (bp.cabinType === 'hatchback' || bp.cabinType === 'wagon') {
    sideShape.quadraticCurveTo(lerp(cabinStartZ, roofStartZ, 0.5), hTop * 0.72, roofStartZ, hTop * 0.97);
    sideShape.lineTo(roofEndZ, hTop * 0.94);
    sideShape.quadraticCurveTo(lerp(roofEndZ, cabinEndZ, 0.55), hTop * 0.66, cabinEndZ, 0);
  } else {
    // Sedán / Coupé / SuperWedge
    sideShape.quadraticCurveTo(lerp(cabinStartZ, roofStartZ, 0.52), hTop * 0.68, roofStartZ, hTop * 0.98);
    sideShape.quadraticCurveTo(lerp(roofStartZ, roofEndZ, 0.5), hTop * 1.04, roofEndZ, hTop * 0.96);
    sideShape.quadraticCurveTo(lerp(roofEndZ, cabinEndZ, 0.48), hTop * 0.58, cabinEndZ, 0);
  }
  sideShape.closePath();

  const extrudeDepth = roofW;
  const glassGeo = new THREE.ExtrudeGeometry(sideShape, {
    depth: extrudeDepth,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.045,
    bevelThickness: 0.06,
  });
  // Rotate -90 deg around Y so shape +X maps to world +Z (front negative -> rear positive)
  glassGeo.translate(0, 0, -extrudeDepth * 0.5);
  glassGeo.rotateY(-Math.PI / 2);

  // Apply realistic tumblehome taper (wider at beltline, narrower at roof!)
  const posAttr = glassGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const hFrac = THREE.MathUtils.clamp(vy / Math.max(0.05, hTop), 0, 1);
    const tumbleScale = lerp(beltW / Math.max(0.1, roofW), 0.96, Math.pow(hFrac, 0.85));
    // Slight front/rear planform taper for non-boxy cars
    const uLocal = THREE.MathUtils.clamp((vz - cabinStartZ) / Math.max(0.1, cabinEndZ - cabinStartZ), 0, 1);
    const planTaper =
      bp.boxiness > 0.7
        ? lerp(0.95, 1.0, smoothstep(0, 0.15, uLocal))
        : lerp(0.84, 1.0, smoothstep(0, 0.28, uLocal)) * lerp(1.0, bp.midEngine ? 0.72 : 0.86, smoothstep(0.68, 1.0, uLocal));
    posAttr.setX(i, vx * tumbleScale * planTaper);
  }
  posAttr.needsUpdate = true;
  glassGeo.computeVertexNormals();
  track(glassGeo);

  const glassMesh = new THREE.Mesh(glassGeo, glassMat);
  glassMesh.position.set(0, yBelt, 0);
  glassMesh.castShadow = true;

  // Solid sculpted roof shell capping the extruded greenhouse
  const roofMat =
    bp.roofColorMode === 'carbon'
      ? carbonMat
      : bp.roofColorMode === 'black'
        ? trimMat
        : bodyMat;

  const roofLen = Math.max(0.3, Math.abs(roofEndZ - roofStartZ));
  const roofMidZ = (roofStartZ + roofEndZ) * 0.5;
  const roofShape = new THREE.Shape();
  const rwHalf = roofW * 0.48;
  roofShape.moveTo(-rwHalf, 0);
  roofShape.quadraticCurveTo(0, bp.roofCrown + 0.032, rwHalf, 0);
  roofShape.lineTo(rwHalf * 0.96, -0.042);
  roofShape.quadraticCurveTo(0, bp.roofCrown - 0.014, -rwHalf * 0.96, -0.042);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: roofLen + 0.1,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.035,
    bevelThickness: 0.04,
  });
  roofGeo.translate(0, 0, -(roofLen + 0.1) * 0.5);
  track(roofGeo);
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.position.set(0, yRoof - 0.02, roofMidZ);
  roofMesh.castShadow = true;

  // Crisp A / B / C (and D for Wagon/SUV) Pillars hugging the greenhouse sides
  const makePillar = (
    zBot: number,
    zTop: number,
    mat: THREE.Material,
    widthX: number,
    depthZ: number,
    isOuterBody: boolean,
  ) => {
    const pLen = Math.hypot(zTop - zBot, hTop) + 0.02;
    const tilt = Math.atan2(zTop - zBot, hTop);
    const xBot = (beltW * 0.5) * (bp.boxiness > 0.7 ? 0.94 : 0.92);
    const xTop = (roofW * 0.5) * 0.92;
    const sideAng = Math.atan2(xBot - xTop, hTop);

    [-1, 1].forEach((dir) => {
      const p = new THREE.Mesh(track(new THREE.BoxGeometry(widthX, pLen, depthZ)), mat);
      p.position.set(dir * lerp(xBot, xTop, 0.5) + (isOuterBody ? dir * 0.008 : 0), yBelt + hTop * 0.49, lerp(zBot, zTop, 0.5));
      p.rotation.x = tilt;
      p.rotation.z = dir * sideAng;
      pillarGroup.add(p);
    });
  };

  makePillar(cabinStartZ, roofStartZ, bp.boxiness > 0.7 ? bodyMat : trimMat, 0.055, 0.068, bp.boxiness > 0.7);
  if (bp.doorCount >= 4) {
    const bZ = lerp(roofStartZ, roofEndZ, bp.cabinType === 'pickupCab' ? 0.5 : 0.46);
    makePillar(bZ, bZ + 0.03, trimMat, 0.05, 0.065, false);
  }
  if (bp.cabinType === 'wagon' || bp.cabinType === 'suvBoxy') {
    const cZ = lerp(roofStartZ, roofEndZ, 0.72);
    makePillar(cZ, cZ + 0.04, bp.boxiness > 0.7 ? bodyMat : trimMat, 0.06, 0.08, bp.boxiness > 0.7);
  }
  makePillar(cabinEndZ, roofEndZ, bp.cabinType === 'superWedge' ? trimMat : bodyMat, 0.068, bp.cabinType === 'suvBoxy' ? 0.14 : 0.11, true);

  // Subtle horizontal window chrome/black beltline trim
  if (bp.hasChromeTrim || bp.cabinType === 'sedan' || bp.cabinType === 'hatchback' || bp.cabinType === 'wagon') {
    const trimColorMat = bp.hasChromeTrim ? chromeMat : trimMat;
    const beltLen = Math.max(0.4, cabinEndZ - cabinStartZ - 0.18);
    const beltGeo = track(new THREE.BoxGeometry(0.024, 0.024, beltLen));
    [-1, 1].forEach((dir) => {
      const strip = new THREE.Mesh(beltGeo, trimColorMat);
      strip.position.set(dir * (beltW * 0.48), yBelt + 0.015, (cabinStartZ + cabinEndZ) * 0.5);
      pillarGroup.add(strip);
    });
  }

  return { glassMesh, roofMesh, pillarGroup, frameMeshes };
}

// ---------------- 3. SIGNATURE FRONT GRILLES, HEADLIGHTS & BUMPERS ----------------

export function buildFrontFascia(
  car: CarDefinition,
  bp: CarBlueprint,
  bodyWidth: number,
  wideExtra: number,
  mats: {
    body: THREE.Material;
    trim: THREE.Material;
    carbon: THREE.Material;
    grille: THREE.Material;
    chrome: THREE.Material;
    intercooler: THREE.Material;
    headLight: THREE.Material;
    amberLed: THREE.Material;
  },
  track: <T extends { dispose: () => void }>(res: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  const { length, height } = car.dimensions;
  const halfL = length * 0.5;
  const noseY = height * bp.noseDrop;
  const frontW = bodyWidth * bp.frontTaper;
  const baseY = bp.groundClearance;

  // --- GRILLE STYLES ---
  if (bp.grilleStyle === 'sevenSlot') {
    // Iconic Jeep Rubicon 7-slot vertical front grille!
    const surround = new THREE.Mesh(track(new THREE.BoxGeometry(frontW * 0.78, height * 0.24, 0.08)), mats.body);
    surround.position.set(0, noseY * 0.85, -halfL - 0.015);
    g.add(surround);

    const backing = new THREE.Mesh(track(new THREE.BoxGeometry(frontW * 0.56, height * 0.21, 0.06)), mats.grille);
    backing.position.set(0, noseY * 0.85, -halfL - 0.032);
    g.add(backing);

    for (let s = -3; s <= 3; s++) {
      const slot = new THREE.Mesh(track(new THREE.BoxGeometry(0.052, height * 0.17, 0.04)), mats.trim);
      slot.position.set(s * 0.095, noseY * 0.85, -halfL - 0.048);
      g.add(slot);
    }
    const bezel = new THREE.Mesh(track(new THREE.BoxGeometry(frontW * 0.58, 0.018, 0.03)), mats.chrome);
    bezel.position.set(0, noseY * 0.85 + height * 0.105, -halfL - 0.052);
    g.add(bezel);
  } else if (bp.grilleStyle === 'triSlot') {
    // Porsche 911 Turbo wide tri-slot lower front air intakes
    [-0.31, 0, 0.31].forEach((ox, idx) => {
      const slotW = idx === 1 ? frontW * 0.26 : frontW * 0.28;
      const intake = new THREE.Mesh(track(new THREE.BoxGeometry(slotW, 0.15, 0.08)), mats.grille);
      intake.position.set(ox * frontW, baseY + 0.14, -halfL - 0.008);
      intake.rotation.y = idx === 0 ? 0.14 : idx === 2 ? -0.14 : 0;
      g.add(intake);

      if (idx !== 1) {
        for (let r = -1; r <= 1; r++) {
          const vane = new THREE.Mesh(track(new THREE.BoxGeometry(slotW * 0.94, 0.016, 0.04)), mats.trim);
          vane.position.set(ox * frontW, baseY + 0.14 + r * 0.042, -halfL - 0.032);
          vane.rotation.y = idx === 0 ? 0.14 : -0.14;
          g.add(vane);
        }
        // Thin LED DRL indicator strip above outer intake
        const drl = new THREE.Mesh(track(new THREE.BoxGeometry(slotW * 0.72, 0.018, 0.03)), mats.headLight);
        drl.position.set(ox * frontW, baseY + 0.23, -halfL - 0.018);
        drl.rotation.y = idx === 0 ? 0.14 : -0.14;
        g.add(drl);
      }
    });
  } else if (bp.grilleStyle === 'twinKidney') {
    [-0.17, 0.17].forEach((kx) => {
      const surround = new THREE.Mesh(track(new THREE.BoxGeometry(0.27, 0.25, 0.06)), mats.trim);
      surround.position.set(kx, noseY * 0.78, -halfL - 0.016);
      g.add(surround);
      const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.23, 0.21, 0.04)), mats.grille);
      mesh.position.set(kx, noseY * 0.78, -halfL - 0.03);
      g.add(mesh);
    });
  } else if (bp.grilleStyle === 'muscleRecess') {
    // Dodge Challenger Hellcat full-width horizontal recessed mouth
    const recess = new THREE.Mesh(track(new THREE.BoxGeometry(frontW * 0.88, 0.17, 0.09)), mats.trim);
    recess.position.set(0, noseY * 0.8, -halfL - 0.008);
    g.add(recess);
    const grilleMesh = new THREE.Mesh(track(new THREE.BoxGeometry(frontW * 0.56, 0.125, 0.04)), mats.grille);
    grilleMesh.position.set(0, noseY * 0.8, -halfL - 0.042);
    g.add(grilleMesh);

    const lowerMouth = new THREE.Mesh(track(new THREE.BoxGeometry(frontW * 0.74, 0.11, 0.06)), mats.grille);
    lowerMouth.position.set(0, baseY + 0.1, -halfL - 0.02);
    g.add(lowerMouth);
  } else if (bp.grilleStyle === 'luxurySlats') {
    const frame = new THREE.Mesh(track(new THREE.BoxGeometry(frontW * 0.52, 0.26, 0.06)), mats.chrome);
    frame.position.set(0, noseY * 0.78, -halfL - 0.015);
    g.add(frame);
    const back = new THREE.Mesh(track(new THREE.BoxGeometry(frontW * 0.48, 0.22, 0.04)), mats.trim);
    back.position.set(0, noseY * 0.78, -halfL - 0.032);
    g.add(back);
    for (let s = -4; s <= 4; s++) {
      const slat = new THREE.Mesh(track(new THREE.BoxGeometry(0.014, 0.21, 0.025)), mats.chrome);
      slat.position.set(s * 0.08, noseY * 0.78, -halfL - 0.046);
      g.add(slat);
    }
  } else if (bp.grilleStyle === 'truckBold') {
    // Raptor wide bold pickup grille with 3 amber marker lights
    const housing = new THREE.Mesh(track(new THREE.BoxGeometry(frontW * 0.82, height * 0.22, 0.08)), mats.trim);
    housing.position.set(0, noseY * 0.88, -halfL - 0.016);
    g.add(housing);
    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(frontW * 0.76, height * 0.17, 0.05)), mats.grille);
    mesh.position.set(0, noseY * 0.88, -halfL - 0.036);
    g.add(mesh);
    [-0.14, 0, 0.14].forEach((mx) => {
      const marker = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 0.022, 0.03)), mats.amberLed);
      marker.position.set(mx, noseY * 0.88 + height * 0.085, -halfL - 0.055);
      g.add(marker);
    });
  } else if (bp.grilleStyle === 'honeycomb' || bp.grilleStyle === 'hexWedge') {
    const hex = new THREE.Shape();
    const gw = frontW * (bp.grilleStyle === 'hexWedge' ? 0.42 : 0.34);
    const gh = bp.grilleStyle === 'hexWedge' ? 0.095 : 0.115;
    hex.moveTo(-gw * 0.75, gh);
    hex.lineTo(gw * 0.75, gh);
    hex.lineTo(gw, 0);
    hex.lineTo(gw * 0.7, -gh);
    hex.lineTo(-gw * 0.7, -gh);
    hex.lineTo(-gw, 0);
    hex.closePath();

    const gGeo = track(new THREE.ExtrudeGeometry(hex, { depth: 0.04, bevelEnabled: false }));
    const grilleMesh = new THREE.Mesh(gGeo, mats.grille);
    grilleMesh.position.set(0, Math.max(baseY + 0.14, noseY * 0.68), -halfL - 0.04);
    g.add(grilleMesh);

    // Side brake-cooling intakes
    [-1, 1].forEach((dir) => {
      const pocket = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.13, 0.06)), mats.trim);
      pocket.position.set(dir * frontW * 0.34, baseY + 0.15, -halfL - 0.01);
      pocket.rotation.y = dir * -0.18;
      g.add(pocket);
    });
  } else if (bp.grilleStyle === 'ovalClassic') {
    const oval = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 18)), mats.grille);
    oval.scale.set(1.9, 0.56, 1);
    oval.rotation.x = Math.PI / 2;
    oval.position.set(0, Math.max(baseY + 0.16, noseY * 0.68), -halfL - 0.025);
    g.add(oval);
  } else {
    const mouth = new THREE.Mesh(track(new THREE.BoxGeometry(frontW * 0.62, 0.15, 0.06)), mats.grille);
    mouth.position.set(0, Math.max(baseY + 0.12, noseY * 0.64), -halfL - 0.018);
    g.add(mouth);
  }

  // Front-mounted intercooler behind open bumper mouth
  if (bp.hasIntercooler) {
    const ic = new THREE.Mesh(track(new THREE.PlaneGeometry(frontW * 0.42, 0.115)), mats.intercooler);
    ic.position.set(0, Math.max(baseY + 0.11, noseY * 0.5), -halfL - 0.044);
    ic.rotation.y = Math.PI;
    g.add(ic);
  }

  // --- OFF-ROAD WINCH BUMPER / ARMOR (SUV & PICKUP) ---
  if (bp.bumperStyle === 'offroadWinch' || bp.bumperStyle === 'truckArmor') {
    const steelBumper = new THREE.Mesh(track(new THREE.BoxGeometry(frontW + 0.12, 0.19, 0.28)), mats.trim);
    steelBumper.position.set(0, baseY + 0.12, -halfL - 0.07);
    g.add(steelBumper);

    // Bull-bar hoop via TubeGeometry on CatmullRomCurve3
    const barCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-frontW * 0.28, baseY + 0.2, -halfL - 0.14),
      new THREE.Vector3(-frontW * 0.22, baseY + 0.44, -halfL - 0.19),
      new THREE.Vector3(frontW * 0.22, baseY + 0.44, -halfL - 0.19),
      new THREE.Vector3(frontW * 0.28, baseY + 0.2, -halfL - 0.14),
    ]);
    const bullBar = new THREE.Mesh(track(new THREE.TubeGeometry(barCurve, 14, 0.032, 8, false)), mats.trim);
    g.add(bullBar);

    // Integrated fog lights
    [-frontW * 0.34, frontW * 0.34].forEach((fx) => {
      const fog = new THREE.Mesh(track(new THREE.CylinderGeometry(0.042, 0.042, 0.035, 12)), mats.headLight);
      fog.rotation.x = Math.PI / 2;
      fog.position.set(fx, baseY + 0.13, -halfL - 0.215);
      g.add(fog);
    });

    if (bp.hasTowHooks) {
      const hookMat = track(new THREE.MeshStandardMaterial({ color: '#dc2626', metalness: 0.5, roughness: 0.38 }));
      [-0.26, 0.26].forEach((hx) => {
        const hook = new THREE.Mesh(track(new THREE.TorusGeometry(0.045, 0.015, 8, 12)), hookMat);
        hook.position.set(hx, baseY + 0.13, -halfL - 0.21);
        g.add(hook);
      });
    }
  } else {
    // Sculpted aerodynamic front splitter lip for street/sport/super cars
    const splitterMat = bp.bumperStyle === 'superAero' || bp.bumperStyle === 'hyperBlade' ? mats.carbon : mats.trim;
    const spDepth = bp.bumperStyle === 'hyperBlade' ? 0.24 : 0.16;
    const sp = new THREE.Mesh(track(new THREE.BoxGeometry(frontW + 0.08 + wideExtra * 0.32, 0.038, spDepth)), splitterMat);
    sp.position.set(0, baseY + 0.015, -halfL - spDepth * 0.18);
    g.add(sp);
  }

  // Generic center sculpted chrome emblem badge on nose
  const crest = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.042, 0.034, 0.02, 12)),
    mats.chrome,
  );
  crest.rotation.x = Math.PI / 2 - 0.28;
  crest.position.set(0, noseY + 0.06, -halfL + 0.055);
  g.add(crest);

  // --- SIGNATURE HEADLIGHTS PER MODEL ---
  const hlY = height * (bp.noseDrop + (bp.headlightStyle === 'round911' ? 0.15 : 0.085));
  const hlX = frontW * 0.37;

  [-1, 1].forEach((dir) => {
    if (bp.headlightStyle === 'round911') {
      // Iconic tilted oval Porsche 911 Turbo headlamp pods
      const bezel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.118, 0.128, 0.11, 20)), mats.trim);
      bezel.rotation.x = Math.PI / 2 - 0.52;
      bezel.position.set(dir * hlX * 1.07, hlY + 0.035, -halfL + 0.22);
      g.add(bezel);
      const lens = new THREE.Mesh(track(new THREE.CylinderGeometry(0.095, 0.095, 0.022, 20)), mats.headLight);
      lens.rotation.x = Math.PI / 2 - 0.52;
      lens.position.set(dir * hlX * 1.07, hlY + 0.045, -halfL + 0.168);
      g.add(lens);
      // 4-point LED ring dots inside
      const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.068, 0.009, 6, 16)), mats.headLight);
      ring.rotation.x = -0.52;
      ring.position.set(dir * hlX * 1.07, hlY + 0.052, -halfL + 0.158);
      g.add(ring);
    } else if (bp.headlightStyle === 'roundJeep' || bp.headlightStyle === 'roundClassic') {
      // Iconic circular Jeep Wrangler / Classic Mini headlights with halo ring
      const r = bp.headlightStyle === 'roundJeep' ? 0.088 : 0.095;
      const housing = new THREE.Mesh(track(new THREE.CylinderGeometry(r + 0.018, r + 0.02, 0.08, 18)), mats.trim);
      housing.rotation.x = Math.PI / 2;
      housing.position.set(dir * (bp.headlightStyle === 'roundJeep' ? frontW * 0.34 : hlX * 1.02), noseY * 0.85, -halfL - 0.024);
      g.add(housing);
      const lens = new THREE.Mesh(track(new THREE.CylinderGeometry(r * 0.85, r * 0.85, 0.02, 18)), mats.headLight);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(dir * (bp.headlightStyle === 'roundJeep' ? frontW * 0.34 : hlX * 1.02), noseY * 0.85, -halfL - 0.058);
      g.add(lens);
      const halo = new THREE.Mesh(track(new THREE.TorusGeometry(r * 0.9, 0.009, 6, 20)), mats.headLight);
      halo.position.set(dir * (bp.headlightStyle === 'roundJeep' ? frontW * 0.34 : hlX * 1.02), noseY * 0.85, -halfL - 0.068);
      g.add(halo);
    } else if (bp.headlightStyle === 'quadRound') {
      // Hellcat quad circular halo headlights inside recessed grille
      [-0.088, 0.088].forEach((off) => {
        const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.056, 0.012, 8, 18)), mats.headLight);
        ring.position.set(dir * (hlX * 0.98 + off), noseY * 0.8, -halfL - 0.052);
        g.add(ring);
        const core = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 14)), mats.headLight);
        core.rotation.x = Math.PI / 2;
        core.position.set(dir * (hlX * 0.98 + off), noseY * 0.8, -halfL - 0.048);
        g.add(core);
      });
    } else if (bp.headlightStyle === 'ysl') {
      // Lamborghini Revuelto Y-shaped DRL blade signature!
      const stem = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.026, 0.06)), mats.headLight);
      stem.position.set(dir * hlX * 0.88, hlY, -halfL + 0.06);
      stem.rotation.y = dir * -0.26;
      g.add(stem);
      const armUp = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.022, 0.05)), mats.headLight);
      armUp.position.set(dir * (hlX * 1.06), hlY + 0.048, -halfL + 0.11);
      armUp.rotation.z = dir * 0.62;
      armUp.rotation.y = dir * -0.22;
      g.add(armUp);
      const armDown = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.022, 0.05)), mats.headLight);
      armDown.position.set(dir * (hlX * 1.06), hlY - 0.048, -halfL + 0.11);
      armDown.rotation.z = dir * -0.62;
      armDown.rotation.y = dir * -0.22;
      g.add(armDown);
    } else if (bp.headlightStyle === 'cShape' || bp.headlightStyle === 'hawkEye') {
      // Swept-back hot hatch C-signature / WRX STI hawk-eye LEDs
      const housing = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.1, 0.08)), mats.trim);
      housing.position.set(dir * hlX, hlY + 0.015, -halfL + 0.055);
      housing.rotation.y = dir * -0.22;
      g.add(housing);
      const brow = new THREE.Mesh(track(new THREE.BoxGeometry(0.31, 0.022, 0.04)), mats.headLight);
      brow.position.set(dir * hlX, hlY + 0.042, -halfL + 0.015);
      brow.rotation.y = dir * -0.22;
      g.add(brow);
      const hook = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.02, 0.04)), mats.headLight);
      hook.position.set(dir * (hlX - 0.02), hlY - 0.022, -halfL + 0.012);
      hook.rotation.y = dir * -0.22;
      hook.rotation.z = dir * 0.12;
      g.add(hook);
    } else if (bp.headlightStyle === 'truckBar') {
      // C-clamp LED truck headlights
      const vBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.22, 0.05)), mats.amberLed);
      vBar.position.set(dir * (frontW * 0.44), noseY * 0.88, -halfL - 0.028);
      g.add(vBar);
      const proj = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.11, 0.05)), mats.headLight);
      proj.position.set(dir * (frontW * 0.36), noseY * 0.88, -halfL - 0.032);
      g.add(proj);
    } else {
      // Twin-L / Laser / Projector
      const housing = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.075, 0.07)), mats.trim);
      housing.position.set(dir * hlX, hlY, -halfL + 0.04);
      housing.rotation.y = dir * -0.18;
      g.add(housing);
      const drl = new THREE.Mesh(track(new THREE.BoxGeometry(0.3, 0.028, 0.038)), mats.headLight);
      drl.position.set(dir * hlX, hlY, -halfL + 0.004);
      drl.rotation.y = dir * -0.18;
      g.add(drl);
    }
  });

  return g;
}

// ---------------- 4. DETAILED 9-STYLE RIMS ----------------

export function buildModularRim(
  style: RimStyle,
  radius: number,
  color: string,
  chromeMat: THREE.Material,
  track: <T extends { dispose: () => void }>(res: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  const rimMat = track(
    new THREE.MeshStandardMaterial({
      color,
      metalness: 0.84,
      roughness: 0.24,
    }),
  );

  const lipRadius = style === 'offroad' ? radius * 0.54 : radius * 0.69;
  const lipTube = style === 'offroad' ? radius * 0.068 : radius * 0.056;
  const outerLip = new THREE.Mesh(
    track(new THREE.TorusGeometry(lipRadius, lipTube, 10, 24)),
    style === 'offroad' ? rimMat : chromeMat,
  );
  outerLip.rotation.y = Math.PI / 2;
  outerLip.position.x = 0.036;
  g.add(outerLip);

  const barrel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(lipRadius * 0.96, lipRadius * 0.96, 0.17, 20, 1, true)),
    chromeMat,
  );
  barrel.rotation.z = Math.PI / 2;
  barrel.position.x = -0.05;
  g.add(barrel);

  const hub = new THREE.Mesh(
    track(new THREE.CylinderGeometry(radius * 0.18, radius * 0.2, 0.11, 14)),
    rimMat,
  );
  hub.rotation.z = Math.PI / 2;
  hub.position.x = -0.015;
  g.add(hub);

  const nut = new THREE.Mesh(
    track(new THREE.CylinderGeometry(radius * 0.075, radius * 0.075, 0.13, 6)),
    track(new THREE.MeshStandardMaterial({ color: '#b91c1c', metalness: 0.72, roughness: 0.32 })),
  );
  nut.rotation.z = Math.PI / 2;
  nut.position.x = -0.01;
  g.add(nut);

  if (style === 'offroad') {
    // Beadlock bolts around perimeter + chunky 8-spoke off-road wheel
    const boltGeo = track(new THREE.BoxGeometry(0.025, 0.025, 0.025));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const b = new THREE.Mesh(boltGeo, chromeMat);
      b.position.set(0.052, Math.cos(a) * lipRadius, Math.sin(a) * lipRadius);
      g.add(b);
    }
    const spGeo = track(new THREE.BoxGeometry(0.05, lipRadius * 0.9, 0.068));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sp = new THREE.Mesh(spGeo, rimMat);
      sp.position.set(-0.012, Math.cos(a) * lipRadius * 0.48, Math.sin(a) * lipRadius * 0.48);
      sp.rotation.x = -a;
      g.add(sp);
    }
  } else if (style === 'clasica') {
    // Classic retro solid dish with outer chrome vents
    const dish = new THREE.Mesh(track(new THREE.CylinderGeometry(lipRadius * 0.88, lipRadius * 0.88, 0.04, 22)), rimMat);
    dish.rotation.z = Math.PI / 2;
    dish.position.x = -0.01;
    g.add(dish);
    const holeGeo = track(new THREE.CylinderGeometry(0.032, 0.032, 0.055, 8));
    const holeMat = track(new THREE.MeshBasicMaterial({ color: '#0a0b0e' }));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const hole = new THREE.Mesh(holeGeo, holeMat);
      hole.rotation.z = Math.PI / 2;
      hole.position.set(0.0, Math.cos(a) * lipRadius * 0.62, Math.sin(a) * lipRadius * 0.62);
      g.add(hole);
    }
  } else {
    const spokeCount =
      style === 'sport5'
        ? 5
        : style === 'spoke6'
          ? 6
          : style === 'spoke7'
            ? 7
            : style === 'mesh'
              ? 10
              : style === 'multiradio'
                ? 12
                : style === 'turbofan'
                  ? 16
                  : 10; // forjada Y-spoke
    const spokeThick =
      style === 'turbofan'
        ? 0.06
        : style === 'mesh' || style === 'multiradio' || style === 'forjada'
          ? 0.024
          : 0.044;
    const spokeGeo = track(new THREE.BoxGeometry(0.042, lipRadius * 0.86, spokeThick));
    for (let i = 0; i < spokeCount; i++) {
      const angle = (i / spokeCount) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.position.set(-0.015, Math.cos(angle) * lipRadius * 0.49, Math.sin(angle) * lipRadius * 0.49);
      spoke.rotation.x = -angle;
      spoke.rotation.z = 0.09;
      if (style === 'mesh' || style === 'forjada') {
        spoke.rotation.x += i % 2 === 0 ? 0.24 : -0.24;
      }
      g.add(spoke);
    }
  }

  return g;
}
