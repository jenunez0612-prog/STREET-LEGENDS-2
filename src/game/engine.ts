import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { RacingAudio } from './audio';
import { buildCarMesh, BuiltCar } from './carBuilder';
import { RaceParticleSystem } from './particles';
import { CinematicPostPipeline } from './postProcessing';
import {
  CARS,
  computeCarSpecs,
  createDefaultCustomization,
  DEFAULT_UPGRADES,
  getBossById,
  getCarById,
  getLevelFromRep,
  getTrackById,
  RIVAL_NAMES,
} from './data';
import {
  computeAIInput,
  createVehicleState,
  resolveVehicleCollisions,
  stepVehiclePhysics,
  VehiclePhysicsState,
} from './physics';
import {
  createGarageFloorTexture,
  createGarageWallTexture,
  createPosterTexture,
  createSmokeTexture,
} from './textures';
import { applySceneLighting, buildTrack, BuiltTrack } from './trackBuilder';
import {
  CameraMode,
  CarCustomization,
  CarDefinition,
  CarSpecs,
  CarUpgrades,
  GameSettings,
  InputState,
  RaceEvent,
  RaceHUDSnapshot,
  RaceResultSummary,
  TimeOfDay,
  WeatherType,
} from './types';

// Reusable scratch math objects (zero-GC inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _garageFogTint = new THREE.Color('#0c0f15');

interface RacerInstance {
  id: string;
  name: string;
  car: CarDefinition;
  specs: CarSpecs;
  color: string;
  isPlayer: boolean;
  isBoss: boolean;
  built: BuiltCar;
  state: VehiclePhysicsState;
  baseRideHeight: number;
}

export class StreetLegendsEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private postPipeline: CinematicPostPipeline | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private isSoftwareGl: boolean;
  private maxAniso: number;
  private audio = new RacingAudio();

  private mode: 'garage' | 'race' = 'garage';
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private accumulator = 0;
  private hudEmitTimer = 0;
  private dashEmitTimer = 0;

  // Garage showroom objects
  private garageGroup: THREE.Group | null = null;
  private garageDisposables: Array<{ dispose: () => void }> = [];
  private garageCar: BuiltCar | null = null;
  private garageCarDef: CarDefinition | null = null;
  private showroomYaw = Math.PI - 0.62;
  private showroomTargetYaw = Math.PI - 0.62;
  private showroomPitch = 0.19;
  private showroomTargetPitch = 0.19;
  private showroomDist = 6.2;
  private showroomDragging = false;
  private showroomLastX = 0;
  private showroomLastY = 0;
  private showroomAutoSpin = true;

  // Active Race objects
  private raceGroup: THREE.Group | null = null;
  private builtTrack: BuiltTrack | null = null;
  private sunLight: THREE.DirectionalLight | null = null;
  private racers: RacerInstance[] = [];
  private activeEvent: RaceEvent | null = null;
  private activeTime: TimeOfDay = 'noche';
  private activeWeather: WeatherType = 'despejado';
  private racePhase: 'countdown' | 'racing' | 'paused' | 'finished' = 'countdown';
  private countdownTimer = 3.2;
  private lastCountdownInt = 4;
  private elapsedSec = 0;
  private eliminationTimer = 20;
  private playerCoolingBonus = 0;
  private raceSettings: GameSettings;
  private raceResult: RaceResultSummary | undefined;
  private prevPlayerRep = 0;
  private prevCompletedEvents: string[] = [];

  // Rain, speed lines & zero-GC 7-pool particle system
  private rainPoints: THREE.Points | null = null;
  private speedLines: THREE.LineSegments | null = null;
  private speedLineSeeds: Float32Array | null = null;
  private particles: RaceParticleSystem | null = null;
  private smokeTex: THREE.CanvasTexture;

  // Automatic performance degradation monitor (real GPUs only)
  private fpsAccum = 0;
  private fpsFrames = 0;
  private lowFpsStreak = 0;
  private envKey = '';

  // Inputs
  private keys = new Set<string>();
  private touchInput: InputState = {
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
    nitro: false,
    shiftUp: false,
    shiftDown: false,
  };
  private pendingShiftUp = false;
  private pendingShiftDown = false;
  private onHUDUpdate: (snapshot: RaceHUDSnapshot) => void;
  private onRaceComplete: (result: RaceResultSummary) => void;
  private onContextLost: () => void;

  constructor(
    container: HTMLElement,
    initialSettings: GameSettings,
    callbacks: {
      onHUDUpdate: (snapshot: RaceHUDSnapshot) => void;
      onRaceComplete: (result: RaceResultSummary) => void;
      onContextLost?: () => void;
    },
  ) {
    this.container = container;
    this.raceSettings = { ...initialSettings };
    this.onHUDUpdate = callbacks.onHUDUpdate;
    this.onRaceComplete = callbacks.onRaceComplete;
    this.onContextLost = callbacks.onContextLost ?? (() => {});

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.applyQualitySettings(initialSettings.graphicsQuality);

    this.maxAniso = this.isSoftwareGl ? 1 : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      52,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.2,
      1400,
    );

    // Dynamic PBR environment reflections initialized for garage
    this.updateEnvironment('garage', 'noche', 'despejado');

    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      this.postPipeline = new CinematicPostPipeline(this.renderer, this.scene, this.camera, w, h);
      this.postPipeline.applyQuality(initialSettings.graphicsQuality);
    }

    this.smokeTex = createSmokeTexture();
    this.audio.setSettings(initialSettings.soundEnabled, initialSettings.engineVolume);

    this.bindEvents();
    this.lastTime = performance.now();
    this.loop();
  }

  private updateEnvironment(mode: 'garage' | 'race', time: TimeOfDay, weather: WeatherType): void {
    const key = mode === 'garage' ? 'garage' : `race_${time}_${weather}`;
    if (key === this.envKey && this.envRenderTarget) return;
    this.envKey = key;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    let nextTarget: THREE.WebGLRenderTarget;

    if (mode === 'garage') {
      const room = new RoomEnvironment();
      nextTarget = pmrem.fromScene(room, 0.04);
      room.dispose();
    } else {
      // Procedural sky/horizon/ground reflection dome matched to time & weather
      const envScene = new THREE.Scene();
      const disposables: Array<{ dispose: () => void }> = [];
      const track = <T extends { dispose: () => void }>(res: T): T => {
        disposables.push(res);
        return res;
      };

      let topHex = '#2f65a8';
      let midHex = '#9ec5ea';
      let groundHex = '#242930';
      let sunHex = '#fff3d6';
      let sunIntensity = 2.6;
      let sunPos: [number, number, number] = [14, 16, 10];

      if (time === 'atardecer') {
        topHex = '#28365c';
        midHex = '#e07a42';
        groundHex = '#1f1816';
        sunHex = '#fb923c';
        sunIntensity = 2.2;
        sunPos = [18, 5, -10];
      } else if (time === 'noche') {
        topHex = '#070b14';
        midHex = '#162542';
        groundHex = '#0b0e14';
        sunHex = '#7dd3fc';
        sunIntensity = 1.1;
        sunPos = [-12, 10, 12];
      }
      if (weather === 'lluvia') {
        topHex = time === 'noche' ? '#090d16' : '#3a4654';
        midHex = time === 'noche' ? '#1e2c42' : '#707e8c';
        sunIntensity *= 0.55;
      }

      const domeGeo = track(new THREE.SphereGeometry(28, 16, 12));
      const domeMat = track(
        new THREE.ShaderMaterial({
          side: THREE.BackSide,
          uniforms: {
            uTop: { value: new THREE.Color(topHex) },
            uMid: { value: new THREE.Color(midHex) },
            uBot: { value: new THREE.Color(groundHex) },
          },
          vertexShader: /* glsl */ `
            varying vec3 vDir;
            void main() {
              vDir = normalize(position);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: /* glsl */ `
            uniform vec3 uTop;
            uniform vec3 uMid;
            uniform vec3 uBot;
            varying vec3 vDir;
            void main() {
              float y = vDir.y;
              vec3 c = y >= 0.0
                ? mix(uMid, uTop, pow(clamp(y, 0.0, 1.0), 0.65))
                : mix(uMid, uBot, pow(clamp(-y, 0.0, 1.0), 0.5));
              gl_FragColor = vec4(c, 1.0);
            }
          `,
        }),
      );
      envScene.add(new THREE.Mesh(domeGeo, domeMat));

      const sunCardGeo = track(new THREE.PlaneGeometry(8, 8));
      const sunCardMat = track(new THREE.MeshBasicMaterial({ color: new THREE.Color(sunHex).multiplyScalar(sunIntensity) }));
      const sunCard = new THREE.Mesh(sunCardGeo, sunCardMat);
      sunCard.position.set(sunPos[0], sunPos[1], sunPos[2]);
      sunCard.lookAt(0, 0, 0);
      envScene.add(sunCard);

      // Subtle street/horizon bounce strips for crisp automotive clearcoat highlights
      const stripGeo = track(new THREE.PlaneGeometry(18, 1.4));
      const stripColor = time === 'noche' ? '#38bdf8' : time === 'atardecer' ? '#fdba74' : '#f1f5f9';
      const stripMat = track(new THREE.MeshBasicMaterial({ color: new THREE.Color(stripColor).multiplyScalar(time === 'noche' ? 1.5 : 1.0) }));
      for (const sx of [-12, 12]) {
        const sMesh = new THREE.Mesh(stripGeo, stripMat);
        sMesh.position.set(sx, 3.2, 0);
        sMesh.lookAt(0, 1, 0);
        envScene.add(sMesh);
      }

      nextTarget = pmrem.fromScene(envScene, 0.045);
      disposables.forEach((d) => d.dispose());
    }

    pmrem.dispose();
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
    }
    this.envRenderTarget = nextTarget;
    this.scene.environment = nextTarget.texture;
  }

  public applyQualitySettings(quality: GameSettings['graphicsQuality']): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      return;
    }
    if (quality === 'baja') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.0));
      this.renderer.shadowMap.enabled = false;
    } else if (quality === 'media') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.35));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFShadowMap;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2.0));
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    if (this.sunLight) {
      this.sunLight.castShadow = quality !== 'baja';
    }
    if (this.builtTrack) {
      this.builtTrack.volumetricFogGroup.visible = this.raceSettings.volumetricFog && quality !== 'baja';
    }
    if (this.postPipeline) {
      this.postPipeline.applyQuality(quality);
      this.postPipeline.setPixelRatio(this.renderer.getPixelRatio());
    }
  }

  public updateSettings(settings: GameSettings): void {
    const prevTime = this.activeTime;
    const prevWeather = this.activeWeather;
    this.raceSettings = { ...settings };
    this.applyQualitySettings(settings.graphicsQuality);
    this.audio.setSettings(settings.soundEnabled, settings.engineVolume);
    if (this.mode === 'race' && this.activeEvent) {
      const nextTime = settings.timeOverride !== 'auto' ? settings.timeOverride : this.activeEvent.timeOfDay;
      const nextWeather = settings.weatherOverride !== 'auto' ? settings.weatherOverride : this.activeEvent.weather;
      if (nextTime !== prevTime || nextWeather !== prevWeather) {
        this.updateEnvironment('race', nextTime, nextWeather);
      }
    }
  }

  public setTouchInput(partial: Partial<InputState>): void {
    if (partial.shiftUp) this.pendingShiftUp = true;
    if (partial.shiftDown) this.pendingShiftDown = true;
    Object.assign(this.touchInput, partial);
  }

  public cycleCamera(): CameraMode {
    const order: CameraMode[] = ['chase', 'hood', 'cockpit'];
    const idx = order.indexOf(this.raceSettings.cameraMode);
    const next = order[(idx + 1) % order.length];
    this.raceSettings.cameraMode = next;
    return next;
  }

  public togglePause(): void {
    if (this.mode !== 'race' || this.racePhase === 'finished') return;
    if (this.racePhase === 'paused') {
      this.racePhase = this.countdownTimer > 0 ? 'countdown' : 'racing';
      this.audio.unlock();
    } else if (this.racePhase === 'racing' || this.racePhase === 'countdown') {
      this.racePhase = 'paused';
    }
    this.emitHUD();
  }

  public unlockAudio(): void {
    this.audio.unlock();
  }

  // ---------------- GARAGE SHOWROOM ----------------

  public showGarage(car: CarDefinition, customization: CarCustomization): void {
    this.mode = 'garage';
    this.audio.stopEngine();
    this.clearRace();

    if (!this.garageGroup) {
      this.garageGroup = new THREE.Group();
      this.scene.add(this.garageGroup);
      this.buildGarageEnvironment(this.garageGroup);
    }

    this.scene.background = new THREE.Color('#0c0f15');
    this.scene.fog = new THREE.FogExp2('#0c0f15', 0.028);
    this.renderer.toneMappingExposure = 0.92;
    this.updateEnvironment('garage', 'noche', 'despejado');
    this.garageGroup.visible = true;

    this.updateGarageCar(car, customization);
  }

  private buildGarageEnvironment(group: THREE.Group): void {
    // Clear scene lights first
    this.clearSceneLights();

    const track = <T extends { dispose: () => void }>(res: T): T => {
      this.garageDisposables.push(res);
      return res;
    };

    const roomW = 18;
    const roomD = 16;
    const roomH = 5.6;

    // Cinematic warm-amber vs cool-blue industrial lighting (inspired by image_2d68537c)
    const hemi = new THREE.HemisphereLight('#7dd3fc', '#1f1612', 0.55);
    group.add(hemi);

    const warmKey = new THREE.DirectionalLight('#f8e4c8', 1.3);
    warmKey.position.set(5.5, 4.9, 5.2);
    warmKey.castShadow = !this.isSoftwareGl;
    warmKey.shadow.mapSize.width = 1024;
    warmKey.shadow.mapSize.height = 1024;
    warmKey.shadow.camera.left = -7.5;
    warmKey.shadow.camera.right = 7.5;
    warmKey.shadow.camera.top = 7.5;
    warmKey.shadow.camera.bottom = -7.5;
    warmKey.shadow.bias = -0.0006;
    group.add(warmKey);

    const coolRim = new THREE.DirectionalLight('#7dd3fc', 0.65);
    coolRim.position.set(-7, 3.8, -5.5);
    group.add(coolRim);

    const rearWarmFill = new THREE.PointLight('#fb923c', 4.5, 16, 1.6);
    rearWarmFill.position.set(3.2, 2.2, -5.8);
    group.add(rearWarmFill);

    const windowGlowLight = new THREE.PointLight('#7dd3fc', 5.5, 18, 1.5);
    windowGlowLight.position.set(-7.6, 4.1, 0.5);
    group.add(windowGlowLight);

    if (!this.isSoftwareGl) {
      const stripA = new THREE.RectAreaLight('#fdebd0', 1.35, 7.6, 0.9);
      stripA.position.set(0, roomH - 0.35, -1.6);
      stripA.lookAt(0, 0, -1.2);
      group.add(stripA);

      const stripB = new THREE.RectAreaLight('#dbeafe', 1.2, 7.6, 0.9);
      stripB.position.set(0, roomH - 0.35, 1.8);
      stripB.lookAt(0, 0, 1.2);
      group.add(stripB);
    }

    // Sealed dark concrete garage floor (realistic matte-satin sheen without mirror glare)
    const floorTex = track(createGarageFloorTexture(this.maxAniso));
    const floor = new THREE.Mesh(
      track(new THREE.PlaneGeometry(roomW, roomD)),
      track(
        new THREE.MeshPhysicalMaterial({
          map: floorTex,
          roughness: 0.38,
          metalness: 0.18,
          clearcoat: 0.32,
          clearcoatRoughness: 0.3,
        }),
      ),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);

    // Subtle red workshop bay mat under car
    const matGeo = track(new THREE.PlaneGeometry(3.8, 6.2));
    const matMat = track(
      new THREE.MeshStandardMaterial({
        color: '#2b1315',
        roughness: 0.85,
        metalness: 0.05,
      }),
    );
    const mat = new THREE.Mesh(matGeo, matMat);
    mat.rotation.x = -Math.PI / 2;
    mat.position.y = 0.008;
    mat.receiveShadow = true;
    group.add(mat);

    // Thin amber bay outline around car
    const stripeMat = track(new THREE.MeshBasicMaterial({ color: '#f59e0b' }));
    const stripeH = track(new THREE.PlaneGeometry(4.0, 0.06));
    const stripeV = track(new THREE.PlaneGeometry(0.06, 6.4));
    [
      [stripeH, 0, -3.2],
      [stripeH, 0, 3.2],
      [stripeV, -2.0, 0],
      [stripeV, 2.0, 0],
    ].forEach(([geo, sx, sz]) => {
      const s = new THREE.Mesh(geo as THREE.BufferGeometry, stripeMat);
      s.rotation.x = -Math.PI / 2;
      s.position.set(sx as number, 0.011, sz as number);
      group.add(s);
    });

    // Enclosed concrete walls
    const wallTex = track(createGarageWallTexture());
    const wallMat = track(
      new THREE.MeshStandardMaterial({
        map: wallTex,
        roughness: 0.88,
        metalness: 0.08,
      }),
    );

    const wallBack = new THREE.Mesh(track(new THREE.PlaneGeometry(roomW, roomH)), wallMat);
    wallBack.position.set(0, roomH / 2, -roomD / 2);
    wallBack.receiveShadow = true;
    group.add(wallBack);

    const wallFront = new THREE.Mesh(track(new THREE.PlaneGeometry(roomW, roomH)), wallMat);
    wallFront.rotation.y = Math.PI;
    wallFront.position.set(0, roomH / 2, roomD / 2);
    group.add(wallFront);

    const wallLeft = new THREE.Mesh(track(new THREE.PlaneGeometry(roomD, roomH)), wallMat);
    wallLeft.rotation.y = Math.PI / 2;
    wallLeft.position.set(-roomW / 2, roomH / 2, 0);
    wallLeft.receiveShadow = true;
    group.add(wallLeft);

    const wallRight = new THREE.Mesh(track(new THREE.PlaneGeometry(roomD, roomH)), wallMat);
    wallRight.rotation.y = -Math.PI / 2;
    wallRight.position.set(roomW / 2, roomH / 2, 0);
    wallRight.receiveShadow = true;
    group.add(wallRight);

    // Industrial dark ceiling & steel I-beams
    const ceiling = new THREE.Mesh(
      track(new THREE.PlaneGeometry(roomW, roomD)),
      track(new THREE.MeshStandardMaterial({ color: '#0d1016', roughness: 0.92, metalness: 0.25 })),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = roomH;
    group.add(ceiling);

    const beamMat = track(new THREE.MeshStandardMaterial({ color: '#1b202a', roughness: 0.65, metalness: 0.55 }));
    const beamGeo = track(new THREE.BoxGeometry(roomW, 0.28, 0.26));
    for (let bz = -6; bz <= 6; bz += 3) {
      const b = new THREE.Mesh(beamGeo, beamMat);
      b.position.set(0, roomH - 0.14, bz);
      group.add(b);
    }

    // Structural wall columns
    const colGeo = track(new THREE.BoxGeometry(0.45, roomH, 0.45));
    for (const cx of [-8.75, 0, 8.75]) {
      if (cx !== 0) {
        const c1 = new THREE.Mesh(colGeo, beamMat);
        c1.position.set(cx, roomH / 2, -roomD / 2 + 0.22);
        group.add(c1);
        const c2 = new THREE.Mesh(colGeo, beamMat);
        c2.position.set(cx, roomH / 2, roomD / 2 - 0.22);
        group.add(c2);
      }
    }

    // Overhead fluorescent LED tube fixtures (balanced natural luminance, no harsh glare)
    const warmTubeMat = track(
      new THREE.MeshStandardMaterial({
        color: '#f5e6d3',
        emissive: '#f59e0b',
        emissiveIntensity: 0.85,
      }),
    );
    const coolTubeMat = track(
      new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        emissive: '#93c5fd',
        emissiveIntensity: 0.85,
      }),
    );
    const housingMat = track(new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.7, roughness: 0.35 }));
    const tubeGeo = track(new THREE.BoxGeometry(3.2, 0.06, 0.14));
    const houseGeo = track(new THREE.BoxGeometry(3.38, 0.1, 0.32));

    const tubeLayout: Array<[number, number, boolean]> = [
      [-4.2, -3.5, true],
      [4.2, -3.5, false],
      [0, -1.6, true],
      [0, 1.6, false],
      [-4.2, 3.5, false],
      [4.2, 3.5, true],
    ];
    for (const [tx, tz, warm] of tubeLayout) {
      const h = new THREE.Mesh(houseGeo, housingMat);
      h.position.set(tx, roomH - 0.34, tz);
      group.add(h);
      const t = new THREE.Mesh(tubeGeo, warm ? warmTubeMat : coolTubeMat);
      t.position.set(tx, roomH - 0.4, tz);
      group.add(t);
    }

    // High clerestory cool ambient side windows on left wall
    const winMat = track(
      new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        emissive: '#38bdf8',
        emissiveIntensity: 0.72,
      }),
    );
    const winGeo = track(new THREE.PlaneGeometry(3.4, 0.72));
    for (const wz of [-3.2, 1.6]) {
      const w = new THREE.Mesh(winGeo, winMat);
      w.rotation.y = Math.PI / 2;
      w.position.set(-roomW / 2 + 0.03, 4.35, wz);
      group.add(w);
    }

    // Framed automotive posters covering back & side walls
    const posterTexs = [0, 1, 2, 3].map((v) => track(createPosterTexture(v)));
    const posterGeo = track(new THREE.PlaneGeometry(1.45, 1.85));
    const frameGeo = track(new THREE.BoxGeometry(1.56, 1.96, 0.06));
    const frameMat = track(new THREE.MeshStandardMaterial({ color: '#0b0d12', roughness: 0.45, metalness: 0.5 }));

    const addPoster = (x: number, y: number, z: number, ry: number, variant: number, scale = 1) => {
      const holder = new THREE.Group();
      holder.position.set(x, y, z);
      holder.rotation.y = ry;
      holder.scale.setScalar(scale);
      const fr = new THREE.Mesh(frameGeo, frameMat);
      holder.add(fr);
      const pm = new THREE.Mesh(
        posterGeo,
        track(
          new THREE.MeshStandardMaterial({
            map: posterTexs[variant % posterTexs.length],
            roughness: 0.55,
            metalness: 0.05,
          }),
        ),
      );
      pm.position.z = 0.035;
      holder.add(pm);
      group.add(holder);
    };

    // Back wall gallery
    addPoster(-5.6, 2.7, -roomD / 2 + 0.06, 0, 0, 1.05);
    addPoster(-3.5, 2.9, -roomD / 2 + 0.06, 0, 1, 0.92);
    addPoster(-1.4, 2.55, -roomD / 2 + 0.06, 0, 2, 1.15);
    addPoster(1.2, 2.85, -roomD / 2 + 0.06, 0, 3, 1.0);
    addPoster(3.4, 2.6, -roomD / 2 + 0.06, 0, 0, 0.9);
    addPoster(5.6, 2.75, -roomD / 2 + 0.06, 0, 2, 1.05);

    // Right wall gallery
    addPoster(roomW / 2 - 0.06, 2.65, -4.4, -Math.PI / 2, 1, 1.0);
    addPoster(roomW / 2 - 0.06, 2.8, -1.8, -Math.PI / 2, 3, 0.95);
    addPoster(roomW / 2 - 0.06, 2.6, 0.9, -Math.PI / 2, 2, 1.12);
    addPoster(roomW / 2 - 0.06, 2.75, 3.6, -Math.PI / 2, 0, 0.92);

    // Left wall gallery (below clerestory windows)
    addPoster(-roomW / 2 + 0.06, 2.45, -4.6, Math.PI / 2, 3, 0.95);
    addPoster(-roomW / 2 + 0.06, 2.5, 0.0, Math.PI / 2, 0, 1.1);
    addPoster(-roomW / 2 + 0.06, 2.45, 4.4, Math.PI / 2, 1, 0.95);

    // Rolling red tool cabinet
    const toolRedMat = track(new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.35, metalness: 0.45 }));
    const steelMat = track(new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.3, metalness: 0.85 }));
    const darkMetalMat = track(new THREE.MeshStandardMaterial({ color: '#1e2430', roughness: 0.6, metalness: 0.65 }));

    const cabinet = new THREE.Group();
    cabinet.position.set(5.4, 0, -5.8);
    cabinet.rotation.y = -0.35;
    const cabBody = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, 1.2, 0.72)), toolRedMat);
    cabBody.position.y = 0.72;
    cabBody.castShadow = true;
    cabinet.add(cabBody);
    const cabTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.82, 0.06, 0.76)), steelMat);
    cabTop.position.y = 1.35;
    cabinet.add(cabTop);
    const handleGeo = track(new THREE.BoxGeometry(1.48, 0.04, 0.06));
    for (let dy = 0.35; dy <= 1.15; dy += 0.2) {
      const h = new THREE.Mesh(handleGeo, steelMat);
      h.position.set(0, dy, 0.38);
      cabinet.add(h);
    }
    const casterGeo = track(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12));
    [[-0.72, -0.25], [0.72, -0.25], [-0.72, 0.25], [0.72, 0.25]].forEach(([cx, cz]) => {
      const c = new THREE.Mesh(casterGeo, darkMetalMat);
      c.rotation.z = Math.PI / 2;
      c.position.set(cx, 0.08, cz);
      cabinet.add(c);
    });
    group.add(cabinet);

    // Workbench along back wall
    const bench = new THREE.Group();
    bench.position.set(-4.6, 0, -6.9);
    const benchTop = new THREE.Mesh(track(new THREE.BoxGeometry(3.8, 0.1, 0.9)), track(new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.72 })));
    benchTop.position.y = 0.92;
    bench.add(benchTop);
    const legGeo = track(new THREE.BoxGeometry(0.1, 0.92, 0.1));
    [[-1.8, -0.35], [1.8, -0.35], [-1.8, 0.35], [1.8, 0.35]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, darkMetalMat);
      leg.position.set(lx, 0.46, lz);
      bench.add(leg);
    });
    const shelf = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, 0.05, 0.8)), darkMetalMat);
    shelf.position.y = 0.25;
    bench.add(shelf);
    group.add(bench);

    // Stacked spare tires / wheels
    const spareTireGeo = track(new THREE.TorusGeometry(0.32, 0.14, 12, 22));
    const spareTireMat = track(new THREE.MeshStandardMaterial({ color: '#111317', roughness: 0.92, metalness: 0.05 }));
    const rimRingGeo = track(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 16));
    const addTireStack = (tx: number, tz: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const tire = new THREE.Mesh(spareTireGeo, spareTireMat);
        tire.rotation.x = Math.PI / 2;
        tire.position.set(tx, 0.14 + i * 0.27, tz);
        tire.castShadow = true;
        group.add(tire);
        const rim = new THREE.Mesh(rimRingGeo, steelMat);
        rim.position.set(tx, 0.14 + i * 0.27, tz);
        group.add(rim);
      }
    };
    addTireStack(-6.6, -4.4, 3);
    addTireStack(6.9, 3.2, 2);

    // Oil drum
    const drum = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.34, 0.34, 0.96, 18)),
      track(new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.48, metalness: 0.55 })),
    );
    drum.position.set(-7.1, 0.48, -2.5);
    drum.castShadow = true;
    group.add(drum);

    // Floor hydraulic jack & scattered workshop cans/tools near the car
    const jackGroup = new THREE.Group();
    jackGroup.position.set(2.8, 0, 1.4);
    jackGroup.rotation.y = 0.55;
    const jackBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.14, 0.72)), toolRedMat);
    jackBody.position.y = 0.09;
    jackGroup.add(jackBody);
    const jackHandle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.02, 1.15, 8)), steelMat);
    jackHandle.position.set(0, 0.55, 0.62);
    jackHandle.rotation.x = -0.52;
    jackGroup.add(jackHandle);
    group.add(jackGroup);

    const canGeo = track(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 12));
    const toolGeo = track(new THREE.BoxGeometry(0.05, 0.025, 0.32));
    const scattered: Array<[number, number, string, boolean]> = [
      [2.25, -0.8, '#ef4444', true],
      [2.45, -0.55, '#f59e0b', true],
      [2.32, 0.2, '#94a3b8', false],
      [2.6, 0.38, '#ef4444', false],
      [-2.35, 1.05, '#38bdf8', true],
      [-2.5, 0.6, '#94a3b8', false],
    ];
    for (const [sx, sz, col, isCan] of scattered) {
      const m = new THREE.Mesh(
        isCan ? canGeo : toolGeo,
        track(new THREE.MeshStandardMaterial({ color: col, roughness: 0.38, metalness: 0.6 })),
      );
      m.position.set(sx, isCan ? 0.1 : 0.015, sz);
      if (!isCan) m.rotation.y = sx * 3.1;
      group.add(m);
    }
  }

  public updateGarageCar(car: CarDefinition, customization: CarCustomization): void {
    if (!this.garageGroup) return;
    if (this.garageCar) {
      this.garageGroup.remove(this.garageCar.root);
      this.garageCar.dispose();
      this.garageCar = null;
    }
    this.garageCarDef = car;
    this.garageCar = buildCarMesh(car, customization, {
      isPlayer: true,
      isSoftwareGl: this.isSoftwareGl,
      detailLevel: 'high',
    });
    this.garageCar.root.position.set(0, 0.0, 0);
    this.garageGroup.add(this.garageCar.root);
  }

  // ---------------- RACE MODE ----------------

  public startRace(
    event: RaceEvent,
    playerCar: CarDefinition,
    playerUpgrades: CarUpgrades,
    playerCustom: CarCustomization,
    playerRep: number,
    completedEvents: string[],
  ): void {
    this.mode = 'race';
    this.activeEvent = event;
    this.prevPlayerRep = playerRep;
    this.prevCompletedEvents = [...completedEvents];
    this.playerCoolingBonus = playerUpgrades.cooling;
    this.raceResult = undefined;

    if (this.garageGroup) {
      this.garageGroup.visible = false;
    }
    this.clearRace();
    this.clearSceneLights();

    const trackDef = getTrackById(event.trackId);
    this.activeTime =
      this.raceSettings.timeOverride !== 'auto' ? this.raceSettings.timeOverride : event.timeOfDay;
    this.activeWeather =
      this.raceSettings.weatherOverride !== 'auto' ? this.raceSettings.weatherOverride : event.weather;

    this.updateEnvironment('race', this.activeTime, this.activeWeather);
    this.renderer.toneMappingExposure =
      this.activeTime === 'dia' ? 0.98 : this.activeTime === 'atardecer' ? 0.94 : 1.04;

    const lights = applySceneLighting(this.scene, this.activeTime, this.activeWeather);
    this.sunLight = lights.sun;
    if (this.isSoftwareGl || this.raceSettings.graphicsQuality === 'baja') {
      this.sunLight.castShadow = false;
    }

    this.raceGroup = new THREE.Group();
    this.scene.add(this.raceGroup);

    this.builtTrack = buildTrack(trackDef, this.activeTime, this.activeWeather, this.maxAniso);
    this.builtTrack.volumetricFogGroup.visible =
      this.raceSettings.volumetricFog && this.raceSettings.graphicsQuality !== 'baja';
    this.raceGroup.add(this.builtTrack.group);

    // Spawn racers
    this.racers = [];
    const s0 = this.builtTrack.samples[0];
    const startHeading = Math.atan2(-s0.tangent.x, -s0.tangent.z);

    const playerSpecs = computeCarSpecs(playerCar, playerUpgrades, playerCustom);
    const totalRacers = event.rivalCount + 1;
    const gridSlots = trackDef.isDrag
      ? [
          { lat: -3.2, back: 2 },
          { lat: 3.2, back: 2 },
        ]
      : [
          { lat: -2.6, back: 4 },
          { lat: 2.6, back: 8 },
          { lat: -2.6, back: 12 },
          { lat: 2.6, back: 16 },
        ];

    // Player starts at back slot on normal races, lane 0 on drag
    const playerSlot = trackDef.isDrag ? gridSlots[0] : gridSlots[Math.min(gridSlots.length - 1, totalRacers - 1)];
    const px = s0.point.x + s0.right.x * playerSlot.lat - s0.tangent.x * playerSlot.back;
    const pz = s0.point.z + s0.right.z * playerSlot.lat - s0.tangent.z * playerSlot.back;

    const playerBuilt = buildCarMesh(playerCar, playerCustom, {
      isPlayer: true,
      isSoftwareGl: this.isSoftwareGl,
      detailLevel: this.raceSettings.graphicsQuality === 'baja' ? 'medium' : 'high',
    });
    playerBuilt.root.position.set(px, 0, pz);
    playerBuilt.root.rotation.y = startHeading;
    this.raceGroup.add(playerBuilt.root);

    const playerState = createVehicleState(px, pz, startHeading, {
      isPlayer: true,
      laneTarget: playerSlot.lat,
      maxRpm: 7800 + playerUpgrades.ecu * 220,
    });
    playerState.suspensionStiffness = 0.88 + playerUpgrades.suspension * 0.14;

    this.racers.push({
      id: 'player',
      name: 'Tú',
      car: playerCar,
      specs: playerSpecs,
      color: playerCustom.paintColor,
      isPlayer: true,
      isBoss: false,
      built: playerBuilt,
      baseRideHeight: playerCustom.rideHeight,
      state: playerState,
    });

    // Spawn AI Rivals or Boss — every rival uses a DIFFERENT vehicle model than the player!
    const boss = getBossById(event.bossId);
    const usedCarIds = new Set<string>([playerCar.id]);
    if (boss) usedCarIds.add(boss.carId);

    const rivalPool = CARS
      .filter((c) => !usedCarIds.has(c.id))
      .sort((a, b) => {
        const piA = a.baseSpecs.horsepower * 0.72 + a.baseSpecs.topSpeedKmh * 0.6;
        const piB = b.baseSpecs.horsepower * 0.72 + b.baseSpecs.topSpeedKmh * 0.6;
        return Math.abs(piA - event.recommendedPI) - Math.abs(piB - event.recommendedPI);
      });

    const aiColors = ['#b91c1c', '#1d4ed8', '#047857', '#e2e8f0', '#c2410c', '#334155', '#a16207'];
    const aiFinishes: Array<CarCustomization['paintFinish']> = ['metalico', 'gloss', 'mate', 'perlado'];
    const aiRims: Array<CarCustomization['rimStyle']> = ['sport5', 'spoke6', 'spoke7', 'mesh', 'multiradio', 'forjada'];
    const aiSpoilers: Array<CarCustomization['spoiler']> = ['lip', 'gt', 'carbono', 'ninguno'];

    for (let i = 0; i < event.rivalCount; i++) {
      const slot = trackDef.isDrag ? gridSlots[1] : gridSlots[i % gridSlots.length];
      const rx = s0.point.x + s0.right.x * slot.lat - s0.tangent.x * slot.back;
      const rz = s0.point.z + s0.right.z * slot.lat - s0.tangent.z * slot.back;

      const rivalCar =
        boss && i === 0
          ? getCarById(boss.carId)
          : rivalPool[i % rivalPool.length] ?? getCarById(CARS[(i + 1) % CARS.length].id);
      const rivalCustom = createDefaultCustomization(
        boss && i === 0 ? boss.carColor : aiColors[(i + Math.floor(event.recommendedPI)) % aiColors.length],
      );
      if (boss && i === 0) {
        rivalCustom.vinyl = 'apex';
        rivalCustom.vinylColor = boss.accentColor;
        rivalCustom.spoiler = 'carbono';
        rivalCustom.aeroKit = 'widebody';
        rivalCustom.neonColor = boss.accentColor;
      } else {
        rivalCustom.paintFinish = aiFinishes[i % aiFinishes.length];
        rivalCustom.rimStyle =
          rivalCar.bodyStyle === 'suv' || rivalCar.bodyStyle === 'pickup'
            ? 'offroad'
            : aiRims[(i + 1) % aiRims.length];
        rivalCustom.rimColor = i % 2 === 0 ? '#d4d8e0' : '#27272a';
        rivalCustom.spoiler =
          rivalCar.bodyStyle === 'suv' || rivalCar.bodyStyle === 'pickup' || rivalCar.bodyStyle === 'roadster'
            ? 'ninguno'
            : aiSpoilers[(i + 1) % aiSpoilers.length];
        if (i % 2 === 0 && rivalCar.bodyStyle !== 'suv' && rivalCar.bodyStyle !== 'pickup') {
          rivalCustom.vinyl = 'franjas';
          rivalCustom.vinylColor = '#e2e8f0';
        }
      }

      // Scale rival upgrades near event recommended PI
      const upgLevel = Math.min(5, Math.max(0, Math.round((event.recommendedPI - 220) / 140) + (boss ? 1 : 0)));
      const aiUpgrades: CarUpgrades = {
        ...DEFAULT_UPGRADES,
        engine: upgLevel,
        turbo: upgLevel,
        transmission: Math.max(0, upgLevel - 1),
        tires: upgLevel,
        suspension: Math.max(0, upgLevel - 1),
      };
      const aiSpecs = computeCarSpecs(rivalCar, aiUpgrades, rivalCustom);
      if (boss && i === 0) {
        aiSpecs.topSpeedKmh = Math.max(aiSpecs.topSpeedKmh, playerSpecs.topSpeedKmh * (0.94 + boss.difficulty * 0.08));
      } else {
        aiSpecs.topSpeedKmh = Math.round(playerSpecs.topSpeedKmh * (0.86 + event.aiSkill * 0.14 + i * 0.025));
        aiSpecs.accel0to100 = Math.max(1.8, playerSpecs.accel0to100 * (1.16 - event.aiSkill * 0.16));
      }

      const rivalBuilt = buildCarMesh(rivalCar, rivalCustom, {
        isPlayer: false,
        isSoftwareGl: this.isSoftwareGl,
        detailLevel: this.raceSettings.graphicsQuality === 'alta' ? 'medium' : 'low',
      });
      rivalBuilt.root.position.set(rx, 0, rz);
      rivalBuilt.root.rotation.y = startHeading;
      this.raceGroup.add(rivalBuilt.root);

      const aiState = createVehicleState(rx, rz, startHeading, {
        isPlayer: false,
        aiSkill: boss && i === 0 ? boss.difficulty : event.aiSkill + (i - 1) * 0.03,
        laneTarget: trackDef.isDrag ? 3.2 : (i % 2 === 0 ? -2.8 : 2.8),
      });
      aiState.suspensionStiffness = 0.88 + aiUpgrades.suspension * 0.14;

      this.racers.push({
        id: boss && i === 0 ? boss.id : `ai_${i}`,
        name: boss && i === 0 ? `${boss.name} "${boss.alias}"` : RIVAL_NAMES[(i * 3 + Math.floor(event.recommendedPI)) % RIVAL_NAMES.length],
        car: rivalCar,
        specs: aiSpecs,
        color: rivalCustom.paintColor,
        isPlayer: false,
        isBoss: Boolean(boss && i === 0),
        built: rivalBuilt,
        baseRideHeight: 0,
        state: aiState,
      });
    }

    // Zero-GC 7-pool particle system scaled by graphics tier
    const q = this.raceSettings.graphicsQuality;
    this.particles = new RaceParticleSystem(
      {
        maxSmoke: q === 'baja' ? 16 : q === 'media' ? 28 : 42,
        maxSparks: q === 'baja' ? 14 : q === 'media' ? 26 : 40,
        maxDust: q === 'baja' ? 14 : q === 'media' ? 24 : 36,
        maxSpray: this.activeWeather === 'lluvia' ? (q === 'baja' ? 16 : q === 'media' ? 32 : 48) : 8,
        maxExhaust: q === 'baja' ? 8 : 16,
        maxNitro: q === 'baja' ? 12 : 24,
        maxDebris: q === 'baja' ? 8 : 18,
      },
      this.smokeTex,
    );
    this.raceGroup.add(this.particles.group);

    // Rain particle field
    if (this.activeWeather === 'lluvia') {
      const count = this.raceSettings.graphicsQuality === 'baja' ? 350 : 820;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 60;
        positions[i * 3 + 1] = Math.random() * 24;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 60;
      }
      const rainGeo = new THREE.BufferGeometry();
      rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const rainMat = new THREE.PointsMaterial({
        color: '#bae6fd',
        size: 0.16,
        transparent: true,
        opacity: 0.58,
      });
      this.rainPoints = new THREE.Points(rainGeo, rainMat);
      this.raceGroup.add(this.rainPoints);
    }

    // High-speed kinetic streak lines around camera
    const streakCount = 34;
    const streakPositions = new Float32Array(streakCount * 6);
    this.speedLineSeeds = new Float32Array(streakCount * 3);
    for (let i = 0; i < streakCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 3.2 + Math.random() * 5.4;
      this.speedLineSeeds[i * 3] = Math.cos(ang) * rad;
      this.speedLineSeeds[i * 3 + 1] = 0.8 + Math.random() * 4.2;
      this.speedLineSeeds[i * 3 + 2] = (Math.random() - 0.5) * 38;
    }
    const streakGeo = new THREE.BufferGeometry();
    streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPositions, 3));
    const streakMat = new THREE.LineBasicMaterial({
      color: '#f8fafc',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.speedLines = new THREE.LineSegments(streakGeo, streakMat);
    this.raceGroup.add(this.speedLines);

    // Position camera behind player immediately
    const p = this.racers[0].state;
    this.camera.position.set(p.x + Math.sin(p.heading) * 7.8, 3.1, p.z + Math.cos(p.heading) * 7.8);
    this.camera.lookAt(p.x, 1.0, p.z);

    this.racePhase = 'countdown';
    this.countdownTimer = 3.2;
    this.lastCountdownInt = 4;
    this.elapsedSec = 0;
    this.eliminationTimer = 20;

    this.audio.unlock();
    this.audio.startEngine(playerCar.engineSound);
    this.emitHUD();
  }

  public exitRaceToGarage(car: CarDefinition, customization: CarCustomization): void {
    this.showGarage(car, customization);
  }

  private clearSceneLights(): void {
    const toRemove: THREE.Object3D[] = [];
    this.scene.children.forEach((child) => {
      if ((child as THREE.Light).isLight || child.name === 'sunTarget') {
        toRemove.push(child);
      }
    });
    if (this.sunLight?.target) {
      this.scene.remove(this.sunLight.target);
      this.sunLight = null;
    }
    toRemove.forEach((o) => this.scene.remove(o));
  }

  private clearRace(): void {
    if (this.raceGroup) {
      this.scene.remove(this.raceGroup);
      this.racers.forEach((r) => r.built.dispose());
      this.racers = [];
      if (this.builtTrack) {
        this.builtTrack.dispose();
        this.builtTrack = null;
      }
      if (this.rainPoints) {
        this.rainPoints.geometry.dispose();
        (this.rainPoints.material as THREE.Material).dispose();
        this.rainPoints = null;
      }
      if (this.speedLines) {
        this.speedLines.geometry.dispose();
        (this.speedLines.material as THREE.Material).dispose();
        this.speedLines = null;
        this.speedLineSeeds = null;
      }
      if (this.particles) {
        this.particles.dispose();
        this.particles = null;
      }
      this.raceGroup = null;
    }
  }

  // ---------------- INPUT & EVENTS ----------------

  private handleKeyDown = (e: KeyboardEvent) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.keys.add(e.code);
    if (e.code === 'KeyE' || e.code === 'KeyX') this.pendingShiftUp = true;
    if (e.code === 'KeyQ' || e.code === 'KeyZ') this.pendingShiftDown = true;
    if (e.code === 'KeyC' && this.mode === 'race') this.cycleCamera();
    if ((e.code === 'Escape' || e.code === 'KeyP') && this.mode === 'race') this.togglePause();
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (this.mode !== 'garage') return;
    this.showroomDragging = true;
    this.showroomAutoSpin = false;
    this.showroomLastX = e.clientX;
    this.showroomLastY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.showroomDragging || this.mode !== 'garage') return;
    const dx = e.clientX - this.showroomLastX;
    const dy = e.clientY - this.showroomLastY;
    this.showroomLastX = e.clientX;
    this.showroomLastY = e.clientY;
    this.showroomTargetYaw -= dx * 0.007;
    this.showroomTargetPitch = THREE.MathUtils.clamp(this.showroomTargetPitch + dy * 0.004, 0.08, 0.62);
  };

  private handlePointerUp = () => {
    this.showroomDragging = false;
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.postPipeline) {
      this.postPipeline.setSize(w, h);
    }
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.onContextLost();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private getPlayerInput(): InputState {
    const keyThrottle = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
    const keyBrake = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
    const keyLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? -1 : 0;
    const keyRight = this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0;
    const keyHandbrake = this.keys.has('Space');
    const keyNitro = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyN');

    const input: InputState = {
      throttle: Math.max(keyThrottle, this.touchInput.throttle),
      brake: Math.max(keyBrake, this.touchInput.brake),
      steer: Math.abs(this.touchInput.steer) > 0.01 ? this.touchInput.steer : keyLeft + keyRight,
      handbrake: keyHandbrake || this.touchInput.handbrake,
      nitro: keyNitro || this.touchInput.nitro,
      shiftUp: this.pendingShiftUp,
      shiftDown: this.pendingShiftDown,
    };
    this.pendingShiftUp = false;
    this.pendingShiftDown = false;
    return input;
  }

  // ---------------- MAIN LOOP ----------------

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private loop = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (this.mode === 'garage') {
      this.tickGarage(dt);
    } else {
      this.tickRace(dt);
      this.monitorAutoQuality(dt);
    }

    if (this.postPipeline && !this.isSoftwareGl && this.raceSettings.graphicsQuality !== 'baja') {
      this.updatePostPipelineUniforms();
      this.postPipeline.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private monitorAutoQuality(dt: number): void {
    if (this.isSoftwareGl || this.racePhase !== 'racing' || this.raceSettings.graphicsQuality === 'baja') {
      this.fpsAccum = 0;
      this.fpsFrames = 0;
      this.lowFpsStreak = 0;
      return;
    }
    this.fpsAccum += dt;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.75) {
      const avgFps = this.fpsFrames / this.fpsAccum;
      this.fpsAccum = 0;
      this.fpsFrames = 0;
      if (avgFps < 36) {
        this.lowFpsStreak += 0.75;
        if (this.lowFpsStreak >= 2.5) {
          this.lowFpsStreak = 0;
          const nextQuality = this.raceSettings.graphicsQuality === 'alta' ? 'media' : 'baja';
          this.raceSettings.graphicsQuality = nextQuality;
          this.applyQualitySettings(nextQuality);
        }
      } else {
        this.lowFpsStreak = Math.max(0, this.lowFpsStreak - 0.5);
      }
    }
  }

  private updatePostPipelineUniforms(): void {
    if (!this.postPipeline) return;
    if (this.mode === 'garage' || !this.builtTrack || this.racers.length === 0) {
      this.postPipeline.updateFrame({
        motionBlurAmount: 0,
        contrast: 1.05,
        saturation: 1.05,
        vignette: 0.22,
        fogTint: _garageFogTint,
        volumetricHaze: 0,
      });
      return;
    }

    const player = this.racers[0].state;
    const isRain = this.activeWeather === 'lluvia';
    const baseHaze =
      this.activeTime === 'dia'
        ? (isRain ? 0.11 : 0.04)
        : this.activeTime === 'atardecer'
          ? (isRain ? 0.13 : 0.08)
          : (isRain ? 0.15 : 0.09);

    let blurAmount = 0;
    if (this.raceSettings.motionBlur && this.racePhase === 'racing') {
      const normSpeed = THREE.MathUtils.clamp((player.speedKmh - 110) / 230, 0, 1);
      blurAmount = Math.min(0.85, normSpeed * normSpeed * 0.72 + (player.nitroActive ? 0.16 : 0));
    }

    this.postPipeline.updateFrame({
      motionBlurAmount: blurAmount,
      contrast: this.activeTime === 'noche' ? 1.08 : 1.05,
      saturation: isRain ? 1.02 : 1.08,
      vignette: this.activeTime === 'noche' ? 0.24 : 0.18,
      fogTint: this.builtTrack.fogColor,
      volumetricHaze: this.raceSettings.volumetricFog ? baseHaze : 0,
    });
  }

  private tickGarage(dt: number): void {
    if (this.showroomAutoSpin) {
      this.showroomTargetYaw += dt * 0.22;
    }
    this.showroomYaw = THREE.MathUtils.damp(this.showroomYaw, this.showroomTargetYaw, 6, dt);
    this.showroomPitch = THREE.MathUtils.damp(this.showroomPitch, this.showroomTargetPitch, 6, dt);
    const lenScale = this.garageCarDef ? this.garageCarDef.dimensions.length * 0.16 : 0.7;
    const dist = Math.min(6.9, this.showroomDist + lenScale);
    const cx = THREE.MathUtils.clamp(Math.sin(this.showroomYaw) * Math.cos(this.showroomPitch) * dist, -8.1, 8.1);
    const cy = THREE.MathUtils.clamp(Math.sin(this.showroomPitch) * dist + 0.62, 0.55, 4.7);
    const cz = THREE.MathUtils.clamp(Math.cos(this.showroomYaw) * Math.cos(this.showroomPitch) * dist, -7.1, 7.1);
    this.camera.position.set(cx, cy, cz);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 43, 6, dt);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(0, 0.72, 0);
  }

  private tickRace(dt: number): void {
    if (!this.builtTrack || !this.activeEvent || this.racers.length === 0) return;
    const player = this.racers[0];

    if (this.racePhase === 'countdown') {
      this.countdownTimer -= dt;
      const cInt = Math.ceil(this.countdownTimer);
      if (cInt !== this.lastCountdownInt && cInt >= 0 && cInt <= 3) {
        this.lastCountdownInt = cInt;
        this.audio.playCountdownBeep(cInt === 0);
        // Update Drag Christmas Tree lights
        if (this.builtTrack.dragTreeLights.length === 3) {
          this.builtTrack.dragTreeLights[0].emissiveIntensity = cInt <= 2 ? 1.3 : 0;
          this.builtTrack.dragTreeLights[1].emissiveIntensity = cInt <= 1 ? 1.3 : 0;
          this.builtTrack.dragTreeLights[2].emissiveIntensity = cInt === 0 ? 1.6 : 0;
        }
      }
      // Allow revving engine on launch line
      const input = this.getPlayerInput();
      player.state.rpm += ((950 + input.throttle * 5800) - player.state.rpm) * Math.min(1, 10 * dt);
      this.audio.updateEngine(player.state.rpm, player.state.maxRpm, player.car.engineSound, input.throttle, false, false);
      if (this.countdownTimer <= 0) {
        this.racePhase = 'racing';
      }
    } else if (this.racePhase === 'racing') {
      this.elapsedSec += dt;

      // Fixed physics substeps for stability
      this.accumulator += dt;
      const fixedDt = 1 / 60;
      let steps = 0;
      const pInput = this.getPlayerInput();

      while (this.accumulator >= fixedDt && steps < 4) {
        this.accumulator -= fixedDt;
        steps++;

        for (let i = 0; i < this.racers.length; i++) {
          const r = this.racers[i];
          const inp = r.isPlayer
            ? pInput
            : computeAIInput(r.state, this.builtTrack, player.state.progress, r.isBoss, fixedDt);
          const { finishedRace } = stepVehiclePhysics(
            r.state,
            r.car,
            r.specs,
            inp,
            this.builtTrack,
            this.activeWeather,
            this.raceSettings.gearbox,
            this.raceSettings.steeringSensitivity,
            r.isPlayer ? this.playerCoolingBonus : 1,
            fixedDt,
            this.elapsedSec,
            this.activeEvent.laps,
          );

          if (r.state.collisionIntensity > 0.15 && this.particles) {
            this.particles.emitCollisionBurst(r.state.x, r.state.y + 0.5, r.state.z, r.state.collisionIntensity, r.color);
          }

          if (r.isPlayer) {
            if (r.state.justShifted) this.audio.playTurboShift();
            if (r.state.collisionIntensity > 0.15) this.audio.playCollision(r.state.collisionIntensity);
          }

          if (finishedRace && r.isPlayer) {
            this.finishRace(false);
          }
        }

        const { playerImpact } = resolveVehicleCollisions(this.racers.map((r) => r.state));
        if (playerImpact > 0.15 && this.particles) {
          this.particles.emitCollisionBurst(
            player.state.x,
            player.state.y + 0.55,
            player.state.z,
            playerImpact,
            player.color,
          );
        }
        if (playerImpact > 0.18) {
          this.audio.playCollision(playerImpact);
        }
      }

      // Elimination mode timer
      if (this.activeEvent.mode === 'eliminacion') {
        this.eliminationTimer -= dt;
        if (this.eliminationTimer <= 0) {
          this.eliminationTimer = 20;
          const active = this.racers
            .filter((r) => !r.state.eliminated)
            .sort((a, b) => a.state.progress - b.state.progress);
          if (active.length > 1) {
            const last = active[0];
            last.state.eliminated = true;
            if (last.isPlayer) {
              this.finishRace(true);
            } else if (active.length === 2 && !player.state.eliminated) {
              this.finishRace(false);
            }
          }
        }
      }

      // Top-speed mode instant win check once finished 1000m or reached goal
      if (this.activeEvent.mode === 'velocidad' && player.state.progress >= 980) {
        this.finishRace(false);
      }

      this.audio.updateEngine(
        player.state.rpm,
        player.state.maxRpm,
        player.car.engineSound,
        pInput.throttle,
        player.state.drifting,
        player.state.nitroActive,
      );
    } else if (this.racePhase === 'paused' || this.racePhase === 'finished') {
      this.audio.updateEngine(950, player.state.maxRpm, player.car.engineSound, 0, false, false);
    }

    // Sync 3D meshes & visual effects for all racers
    this.syncCarMeshes(dt);
    this.updateCamera(dt, player);
    this.updateWeatherAndParticles(dt, player);

    // Keep sky dome centered on player & toggle volumetric haze banks
    this.builtTrack.skyMesh.position.set(player.state.x, 0, player.state.z);
    this.builtTrack.volumetricFogGroup.visible =
      this.raceSettings.volumetricFog && this.raceSettings.graphicsQuality !== 'baja';

    // Move texel-snapped directional shadow frustum with player (prevents shadow shimmering)
    if (this.sunLight && !this.isSoftwareGl && this.raceSettings.graphicsQuality !== 'baja') {
      const mapSize = this.sunLight.shadow.mapSize.width || 2048;
      const frustumWidth = (this.sunLight.shadow.camera.right - this.sunLight.shadow.camera.left) || 120;
      const texelWorld = frustumWidth / mapSize;
      const snapX = Math.round(player.state.x / texelWorld) * texelWorld;
      const snapZ = Math.round(player.state.z / texelWorld) * texelWorld;
      this.sunLight.position.set(snapX + 48, 85, snapZ + 36);
      this.sunLight.target.position.set(snapX, 0, snapZ);
      this.sunLight.target.updateMatrixWorld();
    }

    // Emit HUD snapshot ~18Hz
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.055) {
      this.hudEmitTimer = 0;
      this.emitHUD();
    }
  }

  private syncCarMeshes(dt: number): void {
    const isNight = this.activeTime === 'noche';
    const isRain = this.activeWeather === 'lluvia';
    const isSunset = this.activeTime === 'atardecer';
    const headIntensity = isNight ? 1.55 : isRain ? 1.3 : isSunset ? 1.05 : 0.5;
    const brakeOnIntensity = isNight || isRain ? 1.85 : 1.5;
    const tailIdleIntensity = isNight || isRain ? 0.82 : 0.42;
    const thirdBrakeOnIntensity = isNight || isRain ? 2.0 : 1.65;
    const neonPulse = isNight || isRain ? 0.42 + Math.sin(this.elapsedSec * 2.2) * 0.06 : 0.14;

    for (const r of this.racers) {
      const s = r.state;
      const b = r.built;
      b.root.position.set(s.x, s.y, s.z);
      b.root.rotation.y = s.heading;

      // Functional suspension & weight transfer (anchored to rideHeight so it never drifts)
      b.chassis.rotation.x = s.pitch;
      b.chassis.rotation.z = s.roll;
      b.chassis.position.y = r.baseRideHeight + s.suspBounce * 0.4;

      // Independent 4-wheel suspension travel + steering + spin
      for (let wi = 0; wi < 4; wi++) {
        b.wheels[wi].position.y = b.wheelBaseYs[wi] + s.wheelCompression[wi] * 0.55;
      }
      b.wheels[0].rotation.y = -s.steerAngle;
      b.wheels[1].rotation.y = -s.steerAngle;
      for (const wm of b.wheelMeshes) {
        wm.rotation.x = -s.wheelSpin;
      }

      // Cockpit steering wheel turns
      b.steeringPivot.rotation.z = -s.steerAngle * 2.1;

      if (r.isPlayer) {
        const isCockpit = this.raceSettings.cameraMode === 'cockpit';
        b.setCockpitView(isCockpit);
        if (isCockpit) {
          this.dashEmitTimer += dt;
          if (this.dashEmitTimer >= 0.05) {
            this.dashEmitTimer = 0;
            b.updateDash(s.speedKmh, s.rpm, s.maxRpm, s.gear, s.nitro);
          }
        }
      }

      // Dynamic emissive lighting reacting to driving, time & weather
      b.headLightMaterial.emissiveIntensity = headIntensity;
      b.tailLightMaterial.emissiveIntensity = s.braking ? brakeOnIntensity : tailIdleIntensity;
      b.thirdBrakeLightMat.emissiveIntensity = s.braking ? thirdBrakeOnIntensity : 0.12;
      if (b.neonMaterial.opacity > 0.01) {
        b.neonMaterial.opacity = neonPulse;
      }

      // Nitro flames flicker
      b.nitroFlames.forEach((f, idx) => {
        f.visible = s.nitroActive;
        if (s.nitroActive) {
          const pulse = 0.78 + Math.random() * 0.55;
          f.scale.set(1, pulse, 1);
          f.rotation.y = idx * 0.5 + dt * 5;
        }
      });

      // Visual damage scuffs
      b.damageOverlays[0].visible = s.damage > 20;
      b.damageOverlays[1].visible = s.damage > 45;
      b.damageOverlays[2].visible = s.damage > 70;

      // Multi-type particle emissions (smoke, dust, rain spray, backfire, nitro trail)
      if (this.particles) {
        const sinH = Math.sin(s.heading);
        const cosH = Math.cos(s.heading);

        if (s.drifting && Math.random() < 0.72) {
          const bx = s.x + sinH * 1.65 + (Math.random() - 0.5) * 1.2;
          const bz = s.z + cosH * 1.65 + (Math.random() - 0.5) * 1.2;
          this.particles.emitSmoke(bx, 0.35, bz, s.vx, s.vz);
        }

        if (s.surface === 'Fuera de Pista' && s.speedMs > 5 && Math.random() < 0.55) {
          const bx = s.x + sinH * 1.45 + (Math.random() - 0.5) * 1.4;
          const bz = s.z + cosH * 1.45 + (Math.random() - 0.5) * 1.4;
          this.particles.emitDust(bx, 0.25, bz, s.vx, s.vz);
        }

        if (isRain && s.speedMs > 10 && Math.random() < (r.isPlayer ? 0.65 : 0.32)) {
          const side = Math.random() < 0.5 ? -0.82 : 0.82;
          const bx = s.x + sinH * 1.55 + cosH * side;
          const bz = s.z + cosH * 1.55 - sinH * side;
          this.particles.emitWaterSpray(bx, 0.24, bz, s.vx, s.vz);
        }

        if (s.justShifted) {
          for (let ei = 0; ei < b.exhaustLocalOffsets.length; ei++) {
            const off = b.exhaustLocalOffsets[ei];
            _v1.set(off[0], off[1], off[2]).applyAxisAngle(THREE.Object3D.DEFAULT_UP, s.heading);
            this.particles.emitExhaustBackfire(s.x + _v1.x, s.y + _v1.y, s.z + _v1.z, sinH, cosH);
          }
        }

        if (s.nitroActive && Math.random() < 0.8) {
          for (let ei = 0; ei < b.exhaustLocalOffsets.length; ei++) {
            const off = b.exhaustLocalOffsets[ei];
            _v1.set(off[0], off[1], off[2]).applyAxisAngle(THREE.Object3D.DEFAULT_UP, s.heading);
            this.particles.emitNitroTrail(s.x + _v1.x, s.y + _v1.y, s.z + _v1.z, sinH, cosH);
          }
        }
      }
    }
  }

  private updateCamera(dt: number, player: RacerInstance): void {
    const s = player.state;
    const mode = this.raceSettings.cameraMode;
    const speedRatio = Math.min(1, s.speedKmh / 340);

    if (mode === 'cockpit') {
      _v1.copy(player.built.cockpitOffset).applyAxisAngle(THREE.Object3D.DEFAULT_UP, s.heading);
      _camTarget.set(s.x + _v1.x, player.baseRideHeight + _v1.y, s.z + _v1.z);
      this.camera.position.copy(_camTarget);
      _lookTarget.set(s.x - Math.sin(s.heading) * 32, player.baseRideHeight + 0.94, s.z - Math.cos(s.heading) * 32);
      this.camera.lookAt(_lookTarget);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 68 + speedRatio * 14 + (s.nitroActive ? 8 : 0), 6, dt);
    } else if (mode === 'hood') {
      _v1.copy(player.built.hoodOffset).applyAxisAngle(THREE.Object3D.DEFAULT_UP, s.heading);
      _camTarget.set(s.x + _v1.x, _v1.y, s.z + _v1.z);
      this.camera.position.copy(_camTarget);
      _lookTarget.set(s.x - Math.sin(s.heading) * 38, 0.65, s.z - Math.cos(s.heading) * 38);
      this.camera.lookAt(_lookTarget);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 64 + speedRatio * 15 + (s.nitroActive ? 9 : 0), 6, dt);
    } else {
      const dist = 6.9 + speedRatio * 1.45 + (s.nitroActive ? 0.65 : 0);
      const height = 2.65 + speedRatio * 0.25;
      _camTarget.set(
        s.x + Math.sin(s.heading) * dist,
        height,
        s.z + Math.cos(s.heading) * dist,
      );
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTarget.x, 8.5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTarget.y, 7.0, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTarget.z, 8.5, dt);

      _v2.set(
        s.x - Math.sin(s.heading) * 8.5,
        1.05,
        s.z - Math.cos(s.heading) * 8.5,
      );
      this.camera.lookAt(_v2);
      this.camera.rotation.z += s.roll * 0.25;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54 + speedRatio * 16 + (s.nitroActive ? 10 : 0), 5, dt);
    }
    this.camera.updateProjectionMatrix();
  }

  private updateWeatherAndParticles(dt: number, player: RacerInstance): void {
    if (this.particles) {
      this.particles.update(dt);
    }

    // Update rain box centered around player
    if (this.rainPoints) {
      const pos = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        let y = pos.getY(i) - 34 * dt;
        if (y < 0) y = 24;
        pos.setY(i, y);
      }
      pos.needsUpdate = true;
      this.rainPoints.position.set(player.state.x, 0, player.state.z);
    }

    // Update kinetic speed streaks above 175 km/h
    if (this.speedLines && this.speedLineSeeds) {
      const mat = this.speedLines.material as THREE.LineBasicMaterial;
      const spd = player.state.speedKmh;
      const alpha = spd > 175 ? Math.min(0.42, (spd - 175) / 210 + (player.state.nitroActive ? 0.16 : 0)) : 0;
      mat.opacity = alpha;
      this.speedLines.visible = alpha > 0.01;
      if (this.speedLines.visible) {
        const h = player.state.heading;
        const fx = -Math.sin(h);
        const fz = -Math.cos(h);
        const rx = Math.cos(h);
        const rz = -Math.sin(h);
        const pos = this.speedLines.geometry.attributes.position as THREE.BufferAttribute;
        const streakLen = 2.6 + (spd - 175) * 0.04;
        const advance = (spd / 3.6) * dt * 1.15;
        const count = this.speedLineSeeds.length / 3;
        for (let i = 0; i < count; i++) {
          const sx = this.speedLineSeeds[i * 3];
          const sy = this.speedLineSeeds[i * 3 + 1];
          let sz = this.speedLineSeeds[i * 3 + 2] - advance;
          if (sz < -14) sz += 38;
          this.speedLineSeeds[i * 3 + 2] = sz;
          const bx = player.state.x + rx * sx + fx * sz;
          const bz = player.state.z + rz * sx + fz * sz;
          pos.setXYZ(i * 2, bx, sy, bz);
          pos.setXYZ(i * 2 + 1, bx + fx * streakLen, sy, bz + fz * streakLen);
        }
        pos.needsUpdate = true;
      }
    }
  }

  private finishRace(eliminated: boolean): void {
    if (this.racePhase === 'finished' || !this.activeEvent) return;
    this.racePhase = 'finished';

    const ev = this.activeEvent;
    const sorted = [...this.racers].sort((a, b) => b.state.progress - a.state.progress);
    const playerIdx = sorted.findIndex((r) => r.isPlayer);
    const position = eliminated ? this.racers.length : playerIdx + 1;
    const player = this.racers[0];
    const boss = getBossById(ev.bossId);

    let targetHit: boolean | undefined;
    let won = position === 1 && !eliminated;
    if (ev.mode === 'contrarreloj' && ev.targetTimeSec) {
      targetHit = this.elapsedSec <= ev.targetTimeSec;
      won = targetHit;
    } else if (ev.mode === 'velocidad' && ev.targetSpeedKmh) {
      targetHit = player.state.topSpeedKmh >= ev.targetSpeedKmh;
      won = targetHit;
    }

    const posMulti = position === 1 ? 1.0 : position === 2 ? 0.65 : position === 3 ? 0.4 : 0.22;
    const positionCash = eliminated ? 400 : Math.round(ev.rewardCash * posMulti);
    const winBonusCash = won ? Math.round(ev.rewardCash * 0.25) : 0;
    const cleanBonusCash = player.state.damage < 12 && !eliminated ? Math.round(ev.rewardCash * 0.15) : 0;
    const driftBonusCash = Math.min(2500, Math.round(player.state.driftAccumMeters * 1.4));
    const bossBonusCash = won && boss ? Math.round(boss.rewardCash * 0.35) : 0;
    const championshipBonusCash =
      won && ev.championshipId && !this.prevCompletedEvents.includes(ev.id) ? 5000 : 0;

    const totalCash = positionCash + winBonusCash + cleanBonusCash + driftBonusCash + bossBonusCash + championshipBonusCash;
    const repEarned = Math.round(ev.rewardRep * (won ? 1.0 : 0.42));
    const oldLevel = getLevelFromRep(this.prevPlayerRep);
    const newLevel = getLevelFromRep(this.prevPlayerRep + repEarned);

    const unlockedCar = won && boss?.unlocksCarId ? getCarById(boss.unlocksCarId).name : undefined;

    if (won) this.audio.playVictory();

    const summary: RaceResultSummary = {
      won,
      position,
      totalRacers: this.racers.length,
      elapsedSec: this.elapsedSec,
      topSpeedKmh: player.state.topSpeedKmh,
      cleanBonusCash,
      positionCash,
      winBonusCash,
      bossBonusCash,
      championshipBonusCash,
      driftBonusCash,
      totalCash,
      repEarned,
      leveledUp: newLevel > oldLevel,
      newLevel,
      bossDefeatedName: won && boss ? `${boss.name} "${boss.alias}"` : undefined,
      unlockedCarName: unlockedCar,
      eliminated,
      mode: ev.mode,
      targetHit,
      eventTitle: ev.title,
    };

    this.raceResult = summary;
    this.emitHUD();
    this.onRaceComplete(summary);
  }

  private emitHUD(): void {
    if (!this.builtTrack || !this.activeEvent || this.racers.length === 0) return;
    const sorted = [...this.racers].sort((a, b) => b.state.progress - a.state.progress);
    const player = this.racers[0];
    const pPos = sorted.findIndex((r) => r.isPlayer) + 1;

    const snapshot: RaceHUDSnapshot = {
      phase: this.racePhase,
      countdownValue: Math.max(0, Math.ceil(this.countdownTimer)),
      speedKmh: player.state.speedKmh,
      rpm: Math.round(player.state.rpm),
      maxRpm: player.state.maxRpm,
      gear: player.state.gear,
      nitro: Math.round(player.state.nitro),
      nitroActive: player.state.nitroActive,
      drifting: player.state.drifting,
      position: pPos,
      totalRacers: this.racers.length,
      lap: Math.min(this.activeEvent.laps, player.state.lap),
      totalLaps: this.activeEvent.laps,
      elapsedSec: this.elapsedSec,
      bestLapSec: player.state.bestLapSec,
      damage: Math.round(player.state.damage),
      cleanBonus: player.state.damage < 12,
      surfaceLabel: player.state.surface,
      eliminationTimer: this.activeEvent.mode === 'eliminacion' ? Math.max(0, this.eliminationTimer) : null,
      eliminated: player.state.eliminated,
      topSpeedRecord: player.state.topSpeedKmh,
      wrongWay: player.state.wrongWay,
      dragShiftHint: player.state.dragShiftHint,
      dragDistanceMeters: Math.min(800, Math.round(player.state.progress)),
      dragTotalMeters: 800,
      playerX: player.state.x,
      playerZ: player.state.z,
      playerHeading: player.state.heading,
      rivals: sorted.map((r, idx) => ({
        id: r.id,
        name: r.name,
        color: r.color,
        position: idx + 1,
        progress: r.state.progress,
        x: r.state.x,
        z: r.state.z,
        eliminated: r.state.eliminated,
        isBoss: r.isBoss,
        speedKmh: r.state.speedKmh,
      })),
      minimapPoints: this.builtTrack.minimapPoints,
      result: this.raceResult,
    };
    this.onHUDUpdate(snapshot);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.clearRace();
    if (this.garageCar) this.garageCar.dispose();
    this.garageDisposables.forEach((d) => d.dispose());
    this.garageDisposables = [];
    this.smokeTex.dispose();
    this.audio.dispose();
    if (this.envRenderTarget) {
      this.envRenderTarget.dispose();
      this.envRenderTarget = null;
    }
    if (this.postPipeline) {
      this.postPipeline.dispose();
      this.postPipeline = null;
    }
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
