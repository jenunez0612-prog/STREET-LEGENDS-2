import * as THREE from 'three';
import { createSkyDome } from './sky';
import {
  createAsphaltTexture,
  createBuildingFacadeTexture,
  createCheckerTexture,
  createCurbTexture,
  createFoliageSpriteTexture,
  createNeonSignTexture,
  createTerrainTexture,
  createVolumetricFogTexture,
} from './textures';
import { TimeOfDay, TrackDefinition, TrackId, WeatherType } from './types';

export interface TrackSample {
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  s: number;
  t: number;
  curvature: number;
}

export interface BuiltTrack {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  samples: TrackSample[];
  totalLength: number;
  width: number;
  isDrag: boolean;
  minimapPoints: Array<{ x: number; z: number }>;
  dragTreeLights: THREE.MeshStandardMaterial[];
  skyColor: THREE.Color;
  fogColor: THREE.Color;
  fogDensity: number;
  skyMesh: THREE.Mesh;
  volumetricFogGroup: THREE.Group;
  getNearestSample: (
    x: number,
    z: number,
    hintIndex?: number,
  ) => { sample: TrackSample; index: number; lateralOffset: number; distanceSq: number };
  getSampleAtS: (s: number) => TrackSample;
  dispose: () => void;
}

function getControlPoints(id: TrackId): { points: THREE.Vector3[]; closed: boolean } {
  switch (id) {
    case 'pista_drag':
      return {
        closed: false,
        points: [
          new THREE.Vector3(0, 0, 80),
          new THREE.Vector3(0, 0, -180),
          new THREE.Vector3(0, 0, -480),
          new THREE.Vector3(0, 0, -820),
          new THREE.Vector3(0, 0, -1040),
        ],
      };
    case 'autopista_puerto':
      return {
        closed: true,
        points: [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0, -240),
          new THREE.Vector3(70, 0, -410),
          new THREE.Vector3(240, 0, -440),
          new THREE.Vector3(360, 0, -320),
          new THREE.Vector3(350, 0, -60),
          new THREE.Vector3(260, 0, 140),
          new THREE.Vector3(100, 0, 160),
          new THREE.Vector3(10, 0, 110),
        ],
      };
    case 'paso_sierra':
      return {
        closed: true,
        points: [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(-15, 0, -160),
          new THREE.Vector3(75, 0, -270),
          new THREE.Vector3(190, 0, -210),
          new THREE.Vector3(280, 0, -310),
          new THREE.Vector3(370, 0, -190),
          new THREE.Vector3(320, 0, -20),
          new THREE.Vector3(220, 0, 40),
          new THREE.Vector3(150, 0, 150),
          new THREE.Vector3(20, 0, 120),
        ],
      };
    case 'ruta_costera':
      return {
        closed: true,
        points: [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(-30, 0, -210),
          new THREE.Vector3(55, 0, -390),
          new THREE.Vector3(220, 0, -430),
          new THREE.Vector3(390, 0, -310),
          new THREE.Vector3(410, 0, -80),
          new THREE.Vector3(290, 0, 90),
          new THREE.Vector3(110, 0, 140),
        ],
      };
    case 'circuito_apex':
      return {
        closed: true,
        points: [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0, -210),
          new THREE.Vector3(95, 0, -320),
          new THREE.Vector3(230, 0, -290),
          new THREE.Vector3(270, 0, -170),
          new THREE.Vector3(175, 0, -110),
          new THREE.Vector3(240, 0, 45),
          new THREE.Vector3(310, 0, 120),
          new THREE.Vector3(170, 0, 175),
          new THREE.Vector3(35, 0, 130),
        ],
      };
    case 'distrito_nocturno':
    default:
      return {
        closed: true,
        points: [
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(0, 0, -220),
          new THREE.Vector3(85, 0, -335),
          new THREE.Vector3(240, 0, -335),
          new THREE.Vector3(335, 0, -230),
          new THREE.Vector3(325, 0, -60),
          new THREE.Vector3(210, 0, 10),
          new THREE.Vector3(185, 0, 125),
          new THREE.Vector3(55, 0, 145),
        ],
      };
  }
}

function getAtmosphere(time: TimeOfDay, weather: WeatherType) {
  const rainDim = weather === 'lluvia' ? 0.78 : 1.0;
  if (time === 'dia') {
    return {
      sky: weather === 'lluvia' ? 0x4b5563 : 0x5d9bd5,
      fog: weather === 'lluvia' ? 0x526072 : 0xaad0ed,
      density: weather === 'lluvia' ? 0.0036 : 0.0014,
      sunColor: weather === 'lluvia' ? 0xcbd5e1 : 0xfff5dc,
      sunIntensity: 2.35 * rainDim,
      sunPos: [160, 210, 90] as [number, number, number],
      hemiSky: 0xdbeafe,
      hemiGround: 0x44403c,
      hemiIntensity: 1.08,
    };
  }
  if (time === 'atardecer') {
    return {
      sky: weather === 'lluvia' ? 0x3b2c35 : 0xc26c48,
      fog: weather === 'lluvia' ? 0x3b2c35 : 0xb55d42,
      density: weather === 'lluvia' ? 0.004 : 0.0019,
      sunColor: 0xffa65e,
      sunIntensity: 2.0 * rainDim,
      sunPos: [-190, 58, -130] as [number, number, number],
      hemiSky: 0xfdba74,
      hemiGround: 0x1e293b,
      hemiIntensity: 0.78,
    };
  }
  return {
    sky: weather === 'lluvia' ? 0x070a12 : 0x080e1c,
    fog: weather === 'lluvia' ? 0x0b1020 : 0x0d1528,
    density: weather === 'lluvia' ? 0.0042 : 0.0024,
    sunColor: 0x93c5fd,
    sunIntensity: 0.82 * rainDim,
    sunPos: [90, 140, -90] as [number, number, number],
    hemiSky: 0x334155,
    hemiGround: 0x0a0d14,
    hemiIntensity: 0.72,
  };
}

export function applySceneLighting(
  scene: THREE.Scene,
  time: TimeOfDay,
  weather: WeatherType,
): { sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight; rim: THREE.DirectionalLight } {
  const atm = getAtmosphere(time, weather);
  scene.background = new THREE.Color(atm.sky);
  scene.fog = new THREE.FogExp2(atm.fog, atm.density);

  const hemi = new THREE.HemisphereLight(atm.hemiSky, atm.hemiGround, atm.hemiIntensity);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(atm.sunColor, atm.sunIntensity);
  sun.position.set(...atm.sunPos);
  sun.castShadow = true;
  sun.shadow.mapSize.width = 1024;
  sun.shadow.mapSize.height = 1024;
  const d = 58;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 420;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.025;
  scene.add(sun);
  scene.add(sun.target);

  const rim = new THREE.DirectionalLight(time === 'noche' ? 0x38bdf8 : 0xf59e0b, time === 'noche' ? 0.55 : 0.32);
  rim.position.set(-100, 65, 100);
  scene.add(rim);

  return { sun, hemi, rim };
}

function buildRibbonGeometry(
  samples: TrackSample[],
  halfWidth: number,
  offsetLeft: number,
  offsetRight: number,
  yOffset: number,
  vScale: number,
  closed: boolean,
): THREE.BufferGeometry {
  const count = samples.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < count; i++) {
    const s = samples[i];
    const lx = s.point.x + s.right.x * (-halfWidth + offsetLeft);
    const lz = s.point.z + s.right.z * (-halfWidth + offsetLeft);
    const rx = s.point.x + s.right.x * (halfWidth + offsetRight);
    const rz = s.point.z + s.right.z * (halfWidth + offsetRight);

    positions.push(lx, yOffset, lz, rx, yOffset, rz);
    const v = s.s / vScale;
    uvs.push(0, v, 1, v);
  }

  for (let i = 0; i < count - 1; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, b, c, b, d, c);
  }
  if (closed) {
    const a = (count - 1) * 2;
    const b = a + 1;
    indices.push(a, b, 0, b, 1, 0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildTrack(
  track: TrackDefinition,
  timeOfDay: TimeOfDay,
  weather: WeatherType,
  maxAniso: number,
): BuiltTrack {
  const disposables: Array<{ dispose: () => void }> = [];
  const keep = <T extends { dispose: () => void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  const group = new THREE.Group();

  // Procedural Sky Dome with sun, clouds, and stars
  const sky = createSkyDome(timeOfDay, weather);
  sky.mesh.position.set(170, 0, -180);
  group.add(sky.mesh);
  disposables.push(sky);

  const { points, closed } = getControlPoints(track.id);
  const curve = new THREE.CatmullRomCurve3(points, closed, 'catmullrom', 0.45);
  const totalLength = curve.getLength();
  const sampleCount = closed ? 260 : 120;
  const samples: TrackSample[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < sampleCount; i++) {
    const t = closed ? i / sampleCount : i / (sampleCount - 1);
    const point = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    tangent.y = 0;
    tangent.normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    samples.push({ point, tangent, right, s: t * totalLength, t, curvature: 0 });
  }

  for (let i = 0; i < sampleCount; i++) {
    const prev = samples[(i - 2 + sampleCount) % sampleCount];
    const next = samples[(i + 2) % sampleCount];
    if (!closed && (i < 2 || i >= sampleCount - 2)) {
      samples[i].curvature = 0;
    } else {
      samples[i].curvature = prev.tangent.angleTo(next.tangent) / 4;
    }
  }

  const width = track.width;
  const halfW = width * 0.5;
  const isNightCity = track.id === 'distrito_nocturno' && timeOfDay === 'noche';
  const wet = weather === 'lluvia' || isNightCity;
  const isCircuit = track.id === 'circuito_apex';
  const isDrag = Boolean(track.isDrag);
  const isSierra = track.id === 'paso_sierra';

  // Terrain ground plane
  const terrainColors: Record<TrackId, [string, string]> = {
    distrito_nocturno: ['#131720', '#1a202c'],
    autopista_puerto: ['#2a2c2b', '#333633'],
    paso_sierra: ['#4f422b', '#6d4b26'], // Autumn mountain ground
    ruta_costera: ['#c2b280', '#a99a6a'],
    circuito_apex: ['#264226', '#2e4e2d'],
    pista_drag: ['#1e2228', '#252a32'],
  };
  const [tcA, tcB] = terrainColors[track.id];
  const terrainTex = keep(createTerrainTexture(tcA, tcB, Math.min(maxAniso, 4)));
  const groundMat = keep(new THREE.MeshStandardMaterial({ map: terrainTex, roughness: 0.96, metalness: 0.02 }));
  const ground = new THREE.Mesh(keep(new THREE.PlaneGeometry(2600, 2600)), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(180, -0.05, -220);
  ground.receiveShadow = true;
  group.add(ground);

  // Coastal water plane
  if (track.id === 'ruta_costera' || track.id === 'autopista_puerto') {
    const waterColor = timeOfDay === 'noche' ? 0x0a1c2e : timeOfDay === 'atardecer' ? 0x1e3a52 : 0x0e7490;
    const water = new THREE.Mesh(
      keep(new THREE.PlaneGeometry(2400, 2400)),
      keep(
        new THREE.MeshPhysicalMaterial({
          color: waterColor,
          roughness: 0.14,
          metalness: 0.38,
          clearcoat: 0.92,
          clearcoatRoughness: 0.12,
        }),
      ),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(track.id === 'ruta_costera' ? 1240 : 1280, -0.01, -200);
    group.add(water);
  }

  // Main road ribbon (with neon reflection streaks in night city & double-yellow in alpine sierra)
  const { map: roadMap, roughnessMap: roadRough, emissiveMap: roadEmissive } = createAsphaltTexture({
    wet,
    lanes: track.id === 'autopista_puerto' ? 4 : 2,
    circuit: isCircuit,
    drag: isDrag,
    doubleYellow: isSierra,
    neonReflections: isNightCity,
    maxAniso,
  });
  keep(roadMap);
  keep(roadRough);
  if (roadEmissive) keep(roadEmissive);

  const roadMat = keep(
    wet
      ? new THREE.MeshPhysicalMaterial({
          map: roadMap,
          roughnessMap: roadRough,
          roughness: 0.24,
          metalness: 0.28,
          clearcoat: 0.68,
          clearcoatRoughness: 0.22,
          envMapIntensity: 1.15,
          emissive: roadEmissive ? '#ffffff' : '#000000',
          emissiveMap: roadEmissive,
          emissiveIntensity: isNightCity ? 0.26 : 0,
        })
      : new THREE.MeshStandardMaterial({
          map: roadMap,
          roughnessMap: roadRough,
          roughness: 0.86,
          metalness: 0.04,
          envMapIntensity: 0.65,
        }),
  );
  const roadGeo = keep(buildRibbonGeometry(samples, halfW, 0, 0, 0.01, 18, closed));
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Curbs / Shoulders
  const curbTex = keep(
    createCurbTexture(
      isCircuit ? '#dc2626' : isSierra ? '#57534e' : '#f59e0b',
      isCircuit ? '#f8fafc' : isSierra ? '#78716c' : '#1f2937',
      Math.min(maxAniso, 4),
    ),
  );
  const curbMat = keep(new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.78, metalness: 0.06 }));
  const leftCurbGeo = keep(buildRibbonGeometry(samples, 0.65, -halfW - 0.65, -halfW - 0.65, 0.03, 6, closed));
  const rightCurbGeo = keep(buildRibbonGeometry(samples, 0.65, halfW + 0.65, halfW + 0.65, 0.03, 6, closed));
  group.add(new THREE.Mesh(leftCurbGeo, curbMat));
  group.add(new THREE.Mesh(rightCurbGeo, curbMat));

  // Start / Finish checker line
  const checkerTex = keep(createCheckerTexture(Math.min(maxAniso, 4)));
  const startLine = new THREE.Mesh(
    keep(new THREE.PlaneGeometry(width, 2.8)),
    keep(
      new THREE.MeshStandardMaterial({
        map: checkerTex,
        roughness: 0.75,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
    ),
  );
  const s0 = samples[0];
  startLine.rotation.x = -Math.PI / 2;
  startLine.position.set(s0.point.x, 0.026, s0.point.z);
  startLine.rotation.z = Math.atan2(s0.tangent.x, s0.tangent.z);
  group.add(startLine);

  // Start Gantry
  const gantryMat = keep(new THREE.MeshStandardMaterial({ color: '#1f2937', metalness: 0.72, roughness: 0.34 }));
  const accentBarMat = keep(
    new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#f59e0b',
      emissiveIntensity: timeOfDay === 'noche' ? 0.82 : 0.22,
    }),
  );
  const gantry = new THREE.Group();
  gantry.position.set(s0.point.x, 0, s0.point.z);
  gantry.rotation.y = Math.atan2(s0.tangent.x, s0.tangent.z);
  const pillarGeo = keep(new THREE.BoxGeometry(0.9, 8.2, 0.9));
  [-halfW - 1.2, halfW + 1.2].forEach((px) => {
    const p = new THREE.Mesh(pillarGeo, gantryMat);
    p.position.set(px, 4.1, 0);
    gantry.add(p);
  });
  const beam = new THREE.Mesh(keep(new THREE.BoxGeometry(width + 3.4, 1.35, 1.2)), gantryMat);
  beam.position.set(0, 8.0, 0);
  gantry.add(beam);
  const neonStrip = new THREE.Mesh(keep(new THREE.BoxGeometry(width + 2.2, 0.25, 1.32)), accentBarMat);
  neonStrip.position.set(0, 7.65, 0);
  gantry.add(neonStrip);
  group.add(gantry);

  // Drag Tree
  const dragTreeLights: THREE.MeshStandardMaterial[] = [];
  if (isDrag) {
    const treeGroup = new THREE.Group();
    treeGroup.position.set(0, 0, s0.point.z - 16);
    const post = new THREE.Mesh(keep(new THREE.BoxGeometry(0.32, 4.2, 0.32)), gantryMat);
    post.position.y = 2.1;
    treeGroup.add(post);
    const lightColors = ['#f59e0b', '#f59e0b', '#22c55e'];
    lightColors.forEach((col, i) => {
      const lm = keep(
        new THREE.MeshStandardMaterial({
          color: '#1e293b',
          emissive: col,
          emissiveIntensity: 0,
          roughness: 0.2,
        }),
      );
      dragTreeLights.push(lm);
      const bulb = new THREE.Mesh(keep(new THREE.SphereGeometry(0.28, 12, 12)), lm);
      bulb.position.set(0, 3.3 - i * 0.72, 0.24);
      treeGroup.add(bulb);
    });
    group.add(treeGroup);

    const finishSample = samples[Math.min(samples.length - 1, Math.floor((800 / totalLength) * samples.length))];
    const fGantry = gantry.clone();
    fGantry.position.set(finishSample.point.x, 0, finishSample.point.z);
    group.add(fGantry);
  }

  // Guardrail posts
  const dummy = new THREE.Object3D();
  if (!isSierra) {
    const railPostGeo = keep(new THREE.BoxGeometry(0.35, 1.05, 0.35));
    const railPostMat = keep(new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.6, roughness: 0.45 }));
    const stepPosts = isDrag ? 3 : 2;
    const totalPosts = Math.ceil(sampleCount / stepPosts) * 2;
    const postsIM = new THREE.InstancedMesh(railPostGeo, railPostMat, totalPosts);
    let pIdx = 0;
    for (let i = 0; i < sampleCount; i += stepPosts) {
      const s = samples[i];
      [-halfW - 1.5, halfW + 1.5].forEach((off) => {
        dummy.position.set(s.point.x + s.right.x * off, 0.52, s.point.z + s.right.z * off);
        dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postsIM.setMatrixAt(pIdx++, dummy.matrix);
      });
    }
    postsIM.instanceMatrix.needsUpdate = true;
    postsIM.computeBoundingSphere();
    group.add(postsIM);
  }

  // Streetlamps (skip dense poles on alpine mountain pass for clean nature sightlines)
  if (!isSierra) {
    const lampStep = 5;
    const lampCount = Math.ceil(sampleCount / lampStep) * 2;
    const lampPoleGeo = keep(new THREE.CylinderGeometry(0.11, 0.16, 7.8, 6));
    const lampPoleMat = keep(new THREE.MeshStandardMaterial({ color: '#2b313d', metalness: 0.7, roughness: 0.4 }));
    const lampBulbGeo = keep(new THREE.BoxGeometry(1.15, 0.22, 0.44));
    const lampBulbMat = keep(
      new THREE.MeshStandardMaterial({
        color: '#ffffff',
        emissive: timeOfDay === 'noche' ? '#cbd5e1' : timeOfDay === 'atardecer' ? '#fdba74' : '#64748b',
        emissiveIntensity: timeOfDay === 'noche' ? 1.05 : timeOfDay === 'atardecer' ? 0.55 : 0,
      }),
    );
    const polesIM = new THREE.InstancedMesh(lampPoleGeo, lampPoleMat, lampCount);
    const bulbsIM = new THREE.InstancedMesh(lampBulbGeo, lampBulbMat, lampCount);
    let lIdx = 0;
    for (let i = 0; i < sampleCount; i += lampStep) {
      const s = samples[i];
      [-1, 1].forEach((dir) => {
        const off = dir * (halfW + 2.3);
        const yaw = Math.atan2(s.right.x, s.right.z);
        dummy.position.set(s.point.x + s.right.x * off, 3.9, s.point.z + s.right.z * off);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        polesIM.setMatrixAt(lIdx, dummy.matrix);

        dummy.position.set(
          s.point.x + s.right.x * (dir * (halfW + 1.5)),
          7.8,
          s.point.z + s.right.z * (dir * (halfW + 1.5)),
        );
        dummy.updateMatrix();
        bulbsIM.setMatrixAt(lIdx, dummy.matrix);
        lIdx++;
      });
    }
    polesIM.instanceMatrix.needsUpdate = true;
    polesIM.computeBoundingSphere();
    bulbsIM.instanceMatrix.needsUpdate = true;
    bulbsIM.computeBoundingSphere();
    group.add(polesIM);
    group.add(bulbsIM);
  }

  // ---------------- ENVIRONMENT SPECIFIC DETAILS ----------------
  if (track.id === 'distrito_nocturno') {
    // Dense Tokyo-style neon storefronts + vertical illuminated billboards (image_867bddff)
    const facade = createBuildingFacadeTexture(
      timeOfDay === 'noche' ? 'night' : timeOfDay === 'atardecer' ? 'sunset' : 'day',
    );
    keep(facade.map);
    keep(facade.emissiveMap);
    const bMat = keep(
      new THREE.MeshStandardMaterial({
        map: facade.map,
        emissive: '#ffffff',
        emissiveMap: facade.emissiveMap,
        emissiveIntensity: timeOfDay === 'noche' ? 0.58 : timeOfDay === 'atardecer' ? 0.28 : 0.06,
        roughness: 0.42,
        metalness: 0.45,
      }),
    );
    const bGeo = keep(new THREE.BoxGeometry(1, 1, 1));
    const count = 104;
    const bIM = new THREE.InstancedMesh(bGeo, bMat, count);
    const tint = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const s = samples[Math.floor((i / count) * samples.length)];
      const side = i % 2 === 0 ? -1 : 1;
      const dist = halfW + 12 + (i % 4) * 7.5;
      const w = 13 + (i % 4) * 4.5;
      const d = 13 + ((i * 3) % 4) * 4.5;
      const h = 24 + ((i * 17) % 64);
      dummy.position.set(s.point.x + s.right.x * side * dist, h * 0.5, s.point.z + s.right.z * side * dist);
      dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      bIM.setMatrixAt(i, dummy.matrix);
      tint.setHSL(0.6 + (i % 3) * 0.04, 0.12, 0.8 + (i % 4) * 0.05);
      bIM.setColorAt(i, tint);
    }
    bIM.instanceMatrix.needsUpdate = true;
    if (bIM.instanceColor) bIM.instanceColor.needsUpdate = true;
    bIM.computeBoundingSphere();
    group.add(bIM);

    // Tall vertical neon sign billboards protruding over sidewalks
    const signMats = [0, 1, 2, 3, 4, 5].map((v) => {
      const tex = keep(createNeonSignTexture(v));
      return keep(
        new THREE.MeshBasicMaterial({
          map: tex,
          color: '#b8c0cc',
          side: THREE.DoubleSide,
        }),
      );
    });
    const signGeo = keep(new THREE.PlaneGeometry(2.6, 8.2));
    for (let i = 0; i < sampleCount; i += 4) {
      if (i >= 102 && i <= 148) continue; // Keep tunnel clear
      const s = samples[i];
      const side = i % 8 === 0 ? -1 : 1;
      const sign = new THREE.Mesh(signGeo, signMats[i % signMats.length]);
      const h = 7.5 + (i % 3) * 3.8;
      sign.position.set(
        s.point.x + s.right.x * side * (halfW + 4.8),
        h,
        s.point.z + s.right.z * side * (halfW + 4.8),
      );
      sign.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
      group.add(sign);
    }

    // Illuminated Tunnel segment
    const tunnelMat = keep(new THREE.MeshStandardMaterial({ color: '#141822', roughness: 0.72, side: THREE.DoubleSide }));
    const tStripMat = keep(new THREE.MeshBasicMaterial({ color: '#b45309' }));
    for (let i = 105; i <= 145; i += 2) {
      const s = samples[i % sampleCount];
      const arch = new THREE.Mesh(keep(new THREE.BoxGeometry(width + 4.8, 0.85, 8.4)), tunnelMat);
      arch.position.set(s.point.x, 6.9, s.point.z);
      arch.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
      group.add(arch);
      if (i % 4 === 0) {
        const strip = new THREE.Mesh(keep(new THREE.BoxGeometry(width + 1.5, 0.18, 0.72)), tStripMat);
        strip.position.set(s.point.x, 6.42, s.point.z);
        strip.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
        group.add(strip);
      }
    }
  } else if (track.id === 'paso_sierra') {
    // ALPINE AUTUMN MOUNTAIN PASS (matches image_9cc333fb!)
    const trunkGeo = keep(new THREE.CylinderGeometry(0.28, 0.48, 5.2, 6));
    const trunkMat = keep(new THREE.MeshStandardMaterial({ color: '#3b2618', roughness: 0.96 }));
    const leafGeo = keep(new THREE.PlaneGeometry(6.8, 6.8));

    const mapleRedTex = keep(createFoliageSpriteTexture('maple_red'));
    const autumnGoldTex = keep(createFoliageSpriteTexture('autumn_gold'));
    const pineTex = keep(createFoliageSpriteTexture('pine'));

    const mapleRedMat = keep(new THREE.MeshStandardMaterial({ map: mapleRedTex, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.85 }));
    const goldMat = keep(new THREE.MeshStandardMaterial({ map: autumnGoldTex, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.85 }));
    const pineMat = keep(new THREE.MeshStandardMaterial({ map: pineTex, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9 }));

    const treeCount = 150;
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const leavesA = new THREE.InstancedMesh(leafGeo, mapleRedMat, Math.ceil(treeCount / 3) * 2);
    const leavesB = new THREE.InstancedMesh(leafGeo, goldMat, Math.ceil(treeCount / 3) * 2);
    const leavesC = new THREE.InstancedMesh(leafGeo, pineMat, Math.ceil(treeCount / 3) * 2);

    let aIdx = 0, bIdx = 0, cIdx = 0;
    for (let i = 0; i < treeCount; i++) {
      const s = samples[Math.floor((i / treeCount) * sampleCount)];
      const side = i % 2 === 0 ? -1 : 1;
      const dist = halfW + 5.8 + (i % 7) * 5.8;
      const sc = 0.85 + ((i * 19) % 55) / 100;
      const px = s.point.x + s.right.x * side * dist;
      const pz = s.point.z + s.right.z * side * dist;
      const tall = i % 3 === 2;

      dummy.position.set(px, (tall ? 4.2 : 2.6) * sc, pz);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.scale.set(sc, tall ? sc * 1.6 : sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      // Crossed double leaf cards for lush 3D volume
      const targetIM = i % 3 === 0 ? leavesA : i % 3 === 1 ? leavesB : leavesC;
      for (const rotY of [0, Math.PI / 2]) {
        dummy.position.set(px, (tall ? 7.8 : 5.4) * sc, pz);
        dummy.rotation.set(0, rotY + i * 0.4, 0);
        dummy.scale.set(sc * (tall ? 1.15 : 1.38), sc * (tall ? 1.8 : 1.12), sc);
        dummy.updateMatrix();
        if (targetIM === leavesA && aIdx < leavesA.count) targetIM.setMatrixAt(aIdx++, dummy.matrix);
        else if (targetIM === leavesB && bIdx < leavesB.count) targetIM.setMatrixAt(bIdx++, dummy.matrix);
        else if (targetIM === leavesC && cIdx < leavesC.count) targetIM.setMatrixAt(cIdx++, dummy.matrix);
      }
    }
    trunks.instanceMatrix.needsUpdate = true;
    leavesA.instanceMatrix.needsUpdate = true;
    leavesB.instanceMatrix.needsUpdate = true;
    leavesC.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    leavesA.computeBoundingSphere();
    leavesB.computeBoundingSphere();
    leavesC.computeBoundingSphere();
    group.add(trunks, leavesA, leavesB, leavesC);

    // Stone bridge wall accent on opening stretch (image_9cc333fb)
    const stoneMat = keep(new THREE.MeshStandardMaterial({ color: '#78716c', roughness: 0.92 }));
    for (let i = 4; i <= 26; i += 2) {
      const s = samples[i];
      const wall = new THREE.Mesh(keep(new THREE.BoxGeometry(0.9, 1.35, 6.2)), stoneMat);
      wall.position.set(s.point.x - s.right.x * (halfW + 1.4), 0.65, s.point.z - s.right.z * (halfW + 1.4));
      wall.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
      group.add(wall);
    }

    // Distant snow-capped alpine mountain range
    const rockMat = keep(new THREE.MeshStandardMaterial({ color: '#57534e', roughness: 0.96 }));
    const snowMat = keep(new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.78 }));
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const rDist = 470 + (i % 3) * 45;
      const h = 135 + (i % 4) * 38;
      const peak = new THREE.Group();
      const base = new THREE.Mesh(keep(new THREE.ConeGeometry(105, h, 7)), rockMat);
      base.position.y = h * 0.45;
      peak.add(base);
      const cap = new THREE.Mesh(keep(new THREE.ConeGeometry(46, h * 0.42, 7)), snowMat);
      cap.position.y = h * 0.72;
      peak.add(cap);
      peak.position.set(170 + Math.cos(angle) * rDist, -6, -120 + Math.sin(angle) * rDist);
      group.add(peak);
    }
  } else if (track.id === 'autopista_puerto' || track.id === 'pista_drag') {
    const contGeo = keep(new THREE.BoxGeometry(3.2, 3.0, 9.5));
    const contMat = keep(new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.35 }));
    const cCount = 68;
    const cIM = new THREE.InstancedMesh(contGeo, contMat, cCount);
    const palette = ['#b91c1c', '#1d4ed8', '#d97706', '#047857', '#475569'];
    const cColor = new THREE.Color();
    for (let i = 0; i < cCount; i++) {
      const s = samples[Math.floor((i / cCount) * (samples.length - 4))];
      const side = i % 2 === 0 ? -1 : 1;
      const dist = halfW + 10 + (i % 3) * 6;
      const stack = i % 4 === 0 ? 1 : 0;
      dummy.position.set(
        s.point.x + s.right.x * side * dist,
        1.5 + stack * 3.0,
        s.point.z + s.right.z * side * dist,
      );
      dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      cIM.setMatrixAt(i, dummy.matrix);
      cColor.set(palette[i % palette.length]);
      cIM.setColorAt(i, cColor);
    }
    cIM.instanceMatrix.needsUpdate = true;
    if (cIM.instanceColor) cIM.instanceColor.needsUpdate = true;
    cIM.computeBoundingSphere();
    group.add(cIM);

    const craneMat = keep(new THREE.MeshStandardMaterial({ color: '#d97706', metalness: 0.6, roughness: 0.45 }));
    for (let i = 0; i < 4; i++) {
      const crane = new THREE.Group();
      const leg = new THREE.Mesh(keep(new THREE.BoxGeometry(2.5, 42, 2.5)), craneMat);
      leg.position.y = 21;
      crane.add(leg);
      const arm = new THREE.Mesh(keep(new THREE.BoxGeometry(48, 2.2, 2.2)), craneMat);
      arm.position.set(18, 38, 0);
      crane.add(arm);
      crane.position.set(isDrag ? -55 : 420, 0, isDrag ? -150 - i * 210 : -360 + i * 160);
      group.add(crane);
    }
  } else if (track.id === 'ruta_costera') {
    const count = 90;
    const trunkGeo = keep(new THREE.CylinderGeometry(0.22, 0.38, 8.5, 6));
    const trunkMat = keep(new THREE.MeshStandardMaterial({ color: '#6b4f35', roughness: 0.9 }));
    const crownGeo = keep(new THREE.SphereGeometry(2.6, 7, 5));
    crownGeo.scale(1.4, 0.38, 1.4);
    const crownMat = keep(new THREE.MeshStandardMaterial({ color: '#2f6d34', roughness: 0.8 }));
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, count);
    for (let i = 0; i < count; i++) {
      const s = samples[Math.floor((i / count) * sampleCount)];
      const side = i % 2 === 0 ? -1 : 1;
      const dist = halfW + 7.5 + (i % 3) * 4.5;
      const sc = 0.85 + (i % 4) * 0.12;
      const px = s.point.x + s.right.x * side * dist;
      const pz = s.point.z + s.right.z * side * dist;
      dummy.position.set(px, 4.2 * sc, pz);
      dummy.rotation.set(0.08 * side, i, 0.08);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(px + 0.5 * side, 8.6 * sc, pz);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    group.add(trunks, crowns);
  } else if (track.id === 'circuito_apex') {
    const standMat = keep(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.72, metalness: 0.2 }));
    const roofMat = keep(new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45, metalness: 0.35 }));
    for (const side of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const gStand = new THREE.Group();
        const base = new THREE.Mesh(keep(new THREE.BoxGeometry(10, 7, 46)), standMat);
        base.position.y = 3.5;
        gStand.add(base);
        const roof = new THREE.Mesh(keep(new THREE.BoxGeometry(13, 0.6, 48)), roofMat);
        roof.position.set(side * -1, 11.2, 0);
        gStand.add(roof);
        gStand.position.set(side * (halfW + 14), 0, -45 - k * 60);
        group.add(gStand);
      }
    }
    const tireWallGeo = keep(new THREE.BoxGeometry(1.4, 1.1, 4.2));
    const tireWallMat = keep(new THREE.MeshStandardMaterial({ roughness: 0.85 }));
    const twCount = 80;
    const twIM = new THREE.InstancedMesh(tireWallGeo, tireWallMat, twCount);
    const col = new THREE.Color();
    for (let i = 0; i < twCount; i++) {
      const s = samples[Math.floor((i / twCount) * sampleCount)];
      const side = i % 2 === 0 ? -1 : 1;
      dummy.position.set(
        s.point.x + s.right.x * side * (halfW + 2.8),
        0.55,
        s.point.z + s.right.z * side * (halfW + 2.8),
      );
      dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      twIM.setMatrixAt(i, dummy.matrix);
      col.set(i % 2 === 0 ? '#dc2626' : '#f8fafc');
      twIM.setColorAt(i, col);
    }
    twIM.instanceMatrix.needsUpdate = true;
    if (twIM.instanceColor) twIM.instanceColor.needsUpdate = true;
    twIM.computeBoundingSphere();
    group.add(twIM);
  }

  const minimapPoints = samples
    .filter((_, idx) => idx % 4 === 0)
    .map((s) => ({ x: s.point.x, z: s.point.z }));

  const atm = getAtmosphere(timeOfDay, weather);

  // Soft volumetric fog / atmospheric haze banks (procedural fBm sprites)
  const volumetricFogGroup = new THREE.Group();
  const fogSpriteTex = keep(createVolumetricFogTexture());
  const fogSpriteMat = keep(
    new THREE.SpriteMaterial({
      map: fogSpriteTex,
      color: atm.fog,
      transparent: true,
      opacity: weather === 'lluvia' ? 0.2 : timeOfDay === 'atardecer' ? 0.16 : 0.11,
      depthWrite: false,
    }),
  );
  const fogCount = weather === 'lluvia' ? 28 : 16;
  for (let i = 0; i < fogCount; i++) {
    const s = samples[Math.floor((i / fogCount) * samples.length)];
    const side = i % 2 === 0 ? -1 : 1;
    const dist = halfW + 24 + (i % 3) * 18;
    const spr = new THREE.Sprite(fogSpriteMat);
    spr.position.set(
      s.point.x + s.right.x * side * dist,
      9 + (i % 3) * 6,
      s.point.z + s.right.z * side * dist,
    );
    const sc = 48 + (i % 4) * 16;
    spr.scale.set(sc * 1.45, sc * 0.72, 1);
    volumetricFogGroup.add(spr);
  }
  group.add(volumetricFogGroup);

  const getNearestSample = (x: number, z: number, hintIndex?: number) => {
    let bestIdx = 0;
    let bestDistSq = Infinity;
    const searchWindow = hintIndex !== undefined ? 26 : samples.length;
    const start = hintIndex !== undefined ? hintIndex - searchWindow : 0;
    const end = hintIndex !== undefined ? hintIndex + searchWindow : samples.length;

    for (let k = start; k < end; k++) {
      const idx = closed
        ? ((k % sampleCount) + sampleCount) % sampleCount
        : Math.max(0, Math.min(sampleCount - 1, k));
      const p = samples[idx].point;
      const dx = x - p.x;
      const dz = z - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }

    const s = samples[bestIdx];
    const lateralOffset = (x - s.point.x) * s.right.x + (z - s.point.z) * s.right.z;
    return { sample: s, index: bestIdx, lateralOffset, distanceSq: bestDistSq };
  };

  const getSampleAtS = (sVal: number): TrackSample => {
    const wrapped = closed
      ? ((sVal % totalLength) + totalLength) % totalLength
      : Math.max(0, Math.min(totalLength - 1, sVal));
    const idx = Math.floor((wrapped / totalLength) * sampleCount) % sampleCount;
    return samples[idx];
  };

  return {
    group,
    curve,
    samples,
    totalLength,
    width,
    isDrag,
    minimapPoints,
    dragTreeLights,
    skyColor: new THREE.Color(atm.sky),
    fogColor: new THREE.Color(atm.fog),
    fogDensity: atm.density,
    skyMesh: sky.mesh,
    volumetricFogGroup,
    getNearestSample,
    getSampleAtS,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
