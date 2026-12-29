import { BuiltTrack } from './trackBuilder';
import { CarDefinition, CarSpecs, Drivetrain, GearboxMode, InputState, WeatherType } from './types';

export interface VehiclePhysicsState {
  x: number;
  y: number;
  z: number;
  heading: number; // radians; 0 faces -Z
  vx: number; // world X velocity m/s
  vz: number; // world Z velocity m/s
  angularVelocity: number;
  speedMs: number;
  speedKmh: number;
  forwardSpeed: number;
  lateralSpeed: number;
  steerAngle: number; // visual front wheel angle
  wheelSpin: number;
  rpm: number;
  maxRpm: number;
  gear: number; // -1 = R, 1..6
  shiftCooldown: number;
  nitro: number; // 0..100
  nitroActive: boolean;
  drifting: boolean;
  braking: boolean;
  pitch: number; // weight transfer forward/back
  roll: number; // body roll in corners
  suspBounce: number;
  wheelCompression: [number, number, number, number]; // [FL, FR, RL, RR] meters
  wheelVel: [number, number, number, number]; // vertical suspension velocity m/s
  suspensionStiffness: number; // tuned from car specs + upgrade level
  damage: number; // 0..100
  trackSampleIndex: number;
  lap: number;
  maxProgressS: number;
  progress: number; // total distance metric for race standings
  lapStartSec: number;
  bestLapSec: number | null;
  topSpeedKmh: number;
  driftAccumMeters: number;
  surface: 'Asfalto' | 'Asfalto Mojado' | 'Piano' | 'Fuera de Pista';
  wrongWay: boolean;
  justShifted: boolean;
  collisionIntensity: number;
  dragShiftHint: 'idle' | 'rev' | 'perfect' | 'late' | 'early';
  eliminated: boolean;
  laneTarget: number;
  aiSkill: number;
  isPlayer: boolean;
}

const GEAR_RATIOS = [0, 3.15, 2.05, 1.48, 1.15, 0.92, 0.76];

export function createVehicleState(
  x: number,
  z: number,
  heading: number,
  options: { isPlayer: boolean; aiSkill?: number; laneTarget?: number; maxRpm?: number },
): VehiclePhysicsState {
  return {
    x,
    y: 0,
    z,
    heading,
    vx: 0,
    vz: 0,
    angularVelocity: 0,
    speedMs: 0,
    speedKmh: 0,
    forwardSpeed: 0,
    lateralSpeed: 0,
    steerAngle: 0,
    wheelSpin: 0,
    rpm: 950,
    maxRpm: options.maxRpm ?? 8000,
    gear: 1,
    shiftCooldown: 0,
    nitro: 100,
    nitroActive: false,
    drifting: false,
    braking: false,
    pitch: 0,
    roll: 0,
    suspBounce: 0,
    wheelCompression: [0, 0, 0, 0],
    wheelVel: [0, 0, 0, 0],
    suspensionStiffness: 1.0,
    damage: 0,
    trackSampleIndex: 0,
    lap: 1,
    maxProgressS: 0,
    progress: 0,
    lapStartSec: 0,
    bestLapSec: null,
    topSpeedKmh: 0,
    driftAccumMeters: 0,
    surface: 'Asfalto',
    wrongWay: false,
    justShifted: false,
    collisionIntensity: 0,
    dragShiftHint: 'idle',
    eliminated: false,
    laneTarget: options.laneTarget ?? 0,
    aiSkill: options.aiSkill ?? 0.7,
    isPlayer: options.isPlayer,
  };
}

function getDrivetrainCharacteristics(dt: Drivetrain) {
  switch (dt) {
    case 'FWD':
      return { launchBonus: 0.94, driftSlip: 0.85, oversteer: 0.88, powerSlide: 0.4 };
    case 'RWD':
      return { launchBonus: 0.98, driftSlip: 1.28, oversteer: 1.18, powerSlide: 1.25 };
    case 'AWD':
    default:
      return { launchBonus: 1.12, driftSlip: 0.96, oversteer: 1.0, powerSlide: 0.7 };
  }
}

export function stepVehiclePhysics(
  state: VehiclePhysicsState,
  car: CarDefinition,
  specs: CarSpecs,
  input: InputState,
  track: BuiltTrack,
  weather: WeatherType,
  gearbox: GearboxMode,
  sensitivity: number,
  coolingBonus: number, // 0..5
  dt: number,
  elapsedSec: number,
  totalLaps: number,
): { finishedLap: boolean; finishedRace: boolean } {
  state.justShifted = false;
  state.collisionIntensity = 0;

  if (state.eliminated) {
    state.vx *= Math.exp(-3 * dt);
    state.vz *= Math.exp(-3 * dt);
    state.speedMs = Math.hypot(state.vx, state.vz);
    state.speedKmh = state.speedMs * 3.6;
    return { finishedLap: false, finishedRace: false };
  }

  // Forward unit vector (0 heading faces -Z)
  const fx = -Math.sin(state.heading);
  const fz = -Math.cos(state.heading);
  // Right unit vector
  const rx = Math.cos(state.heading);
  const rz = -Math.sin(state.heading);

  state.forwardSpeed = state.vx * fx + state.vz * fz;
  state.lateralSpeed = state.vx * rx + state.vz * rz;

  // Surface detection from track spline
  const nearest = track.getNearestSample(state.x, state.z, state.trackSampleIndex);
  state.trackSampleIndex = nearest.index;
  const absLat = Math.abs(nearest.lateralOffset);
  const halfW = track.width * 0.5;
  const weatherGrip = weather === 'lluvia' ? 0.78 : 1.0;

  let surfaceGrip = 1.0;
  if (absLat <= halfW) {
    surfaceGrip = 1.0 * weatherGrip;
    state.surface = weather === 'lluvia' ? 'Asfalto Mojado' : 'Asfalto';
  } else if (absLat <= halfW + 1.55) {
    surfaceGrip = 0.86 * weatherGrip;
    state.surface = 'Piano';
  } else {
    surfaceGrip = 0.62 * weatherGrip;
    state.surface = 'Fuera de Pista';
  }

  const dtChar = getDrivetrainCharacteristics(car.drivetrain);
  const maxSpeedMs = (specs.topSpeedKmh / 3.6) * (state.nitroActive ? 1.16 : 1.0);
  const baseAccelMs2 = (27.8 / Math.max(1.5, specs.accel0to100)) * dtChar.launchBonus;
  const gripFactor = 0.78 + (specs.grip / 100) * 0.55;
  const cornerFactor = 0.8 + (specs.cornering / 100) * 0.45;
  const brakeForce = 18 + (specs.braking / 100) * 19;

  // Manual/auto shift handling
  state.shiftCooldown = Math.max(0, state.shiftCooldown - dt);
  if (gearbox === 'manual' && state.isPlayer) {
    if (input.shiftUp && state.gear < 6 && state.shiftCooldown <= 0) {
      // Drag shift timing bonus!
      if (track.isDrag) {
        if (state.rpm >= state.maxRpm * 0.8 && state.rpm <= state.maxRpm * 0.94) {
          state.dragShiftHint = 'perfect';
          state.vx += fx * 2.1;
          state.vz += fz * 2.1;
        } else if (state.rpm > state.maxRpm * 0.94) {
          state.dragShiftHint = 'late';
        } else {
          state.dragShiftHint = 'early';
        }
      }
      state.gear = state.gear === -1 ? 1 : state.gear + 1;
      state.shiftCooldown = 0.16;
      state.justShifted = true;
    }
    if (input.shiftDown && state.gear > -1 && state.shiftCooldown <= 0) {
      state.gear = state.gear === 1 ? (state.forwardSpeed < 4 ? -1 : 1) : state.gear - 1;
      state.shiftCooldown = 0.16;
      state.justShifted = true;
    }
  } else {
    // Automatic transmission
    if (input.brake > 0.2 && state.forwardSpeed < 1.2) {
      state.gear = -1;
    } else if (state.gear === -1 && input.throttle > 0.2) {
      state.gear = 1;
    } else if (state.gear >= 1) {
      const speedRatio = Math.max(0, state.forwardSpeed) / Math.max(10, specs.topSpeedKmh / 3.6);
      const targetGear = Math.min(6, Math.max(1, Math.floor(speedRatio * 5.6) + 1));
      if (targetGear > state.gear && state.shiftCooldown <= 0) {
        state.gear = targetGear;
        state.shiftCooldown = 0.18;
        state.justShifted = true;
      } else if (targetGear < state.gear && state.shiftCooldown <= 0) {
        state.gear = targetGear;
        state.shiftCooldown = 0.15;
      }
    }
  }

  // Nitro logic
  const nitroDrainRate = 24 - coolingBonus * 1.4;
  const nitroRegenRate = state.drifting ? 16 : 6.2 + coolingBonus * 0.9;
  if (input.nitro && state.nitro > 4 && input.throttle > 0.15 && state.forwardSpeed > 2) {
    state.nitroActive = true;
    state.nitro = Math.max(0, state.nitro - nitroDrainRate * dt);
  } else {
    state.nitroActive = false;
    state.nitro = Math.min(100, state.nitro + nitroRegenRate * dt);
  }

  // Engine force along forward vector
  let accel = 0;
  const gearFactor = state.gear > 0 ? 0.65 + GEAR_RATIOS[state.gear] * 0.22 : 0.72;
  const speedDropOff = 1 - Math.pow(Math.max(0, state.forwardSpeed) / (maxSpeedMs * 1.04), 1.65);

  if (state.gear === -1) {
    if (input.brake > 0.1) {
      accel = -10.5 * input.brake;
    }
  } else {
    accel = input.throttle * baseAccelMs2 * gearFactor * Math.max(0.08, speedDropOff);
    if (state.nitroActive) {
      accel += (7.5 + coolingBonus * 0.75) * (0.85 + specs.horsepower / 2000);
    }
    if (input.brake > 0.05 && state.forwardSpeed > 0.3) {
      accel -= input.brake * brakeForce * surfaceGrip;
    }
  }

  if (input.handbrake) {
    accel -= Math.sign(state.forwardSpeed) * 9.5 * surfaceGrip;
  }

  // Slight off-road drag
  const rollingDrag = state.surface === 'Fuera de Pista' ? 1.45 : 0.14;
  const aeroDrag = (state.forwardSpeed * state.forwardSpeed) * 0.00055;
  state.forwardSpeed += (accel - Math.sign(state.forwardSpeed) * aeroDrag) * dt;
  state.forwardSpeed *= Math.exp(-rollingDrag * (input.throttle < 0.05 ? 1.35 : 0.35) * dt);

  // Clamp top speed & reverse
  state.forwardSpeed = THREE_CLAMP(state.forwardSpeed, -18, maxSpeedMs * 1.06);

  // Steering & Drift Dynamics
  const targetSteer = input.steer * (track.isDrag ? 0.38 : 0.56) * sensitivity;
  state.steerAngle += (targetSteer - state.steerAngle) * Math.min(1, 10 * dt);

  const speedSteerFactor = Math.min(1, Math.abs(state.forwardSpeed) / 7) * (1 - Math.min(0.45, Math.abs(state.forwardSpeed) / 145));
  const reverseFlip = state.forwardSpeed < -0.5 ? -1 : 1;
  const yawRate =
    -state.steerAngle *
    (2.35 * cornerFactor * dtChar.oversteer) *
    (input.handbrake ? 1.48 : 1.0) *
    speedSteerFactor *
    reverseFlip;

  state.heading += yawRate * dt;

  // Lateral grip vs drift slip
  const powerSlideTrigger =
    input.throttle > 0.65 && Math.abs(state.steerAngle) > 0.25 && state.forwardSpeed > 18 ? dtChar.powerSlide : 0;
  const lateralGripStrength =
    (input.handbrake ? 1.9 : Math.max(2.6, 8.2 * gripFactor * surfaceGrip - powerSlideTrigger * 1.8));
  state.lateralSpeed *= Math.exp(-lateralGripStrength * dt);

  // Reconstruct world velocity from rotated forward/lateral components
  const nfx = -Math.sin(state.heading);
  const nfz = -Math.cos(state.heading);
  const nrx = Math.cos(state.heading);
  const nrz = -Math.sin(state.heading);

  state.vx = nfx * state.forwardSpeed + nrx * state.lateralSpeed;
  state.vz = nfz * state.forwardSpeed + nrz * state.lateralSpeed;

  state.x += state.vx * dt;
  state.z += state.vz * dt;

  // Keep car within soft outer guardrail walls
  const maxAllowedLat = halfW + 2.6;
  const after = track.getNearestSample(state.x, state.z, state.trackSampleIndex);
  if (Math.abs(after.lateralOffset) > maxAllowedLat) {
    const sign = Math.sign(after.lateralOffset);
    const excess = Math.abs(after.lateralOffset) - maxAllowedLat;
    state.x -= after.sample.right.x * sign * excess;
    state.z -= after.sample.right.z * sign * excess;

    // Bounce velocity off wall and apply visual damage
    const impactDot = state.vx * after.sample.right.x * sign + state.vz * after.sample.right.z * sign;
    if (impactDot > 2.2) {
      state.vx -= after.sample.right.x * sign * impactDot * 1.35;
      state.vz -= after.sample.right.z * sign * impactDot * 1.35;
      state.vx *= 0.84;
      state.vz *= 0.84;
      state.collisionIntensity = Math.min(1, impactDot / 18);
      state.damage = Math.min(100, state.damage + impactDot * 1.25);
      state.suspBounce = Math.min(0.14, impactDot * 0.01);
    }
  }

  // Update telemetry metrics
  state.speedMs = Math.hypot(state.vx, state.vz);
  state.speedKmh = Math.round(state.speedMs * 3.6);
  if (state.speedKmh > state.topSpeedKmh) state.topSpeedKmh = state.speedKmh;

  state.braking = input.brake > 0.15 && state.forwardSpeed > 1.5;
  state.drifting =
    Math.abs(state.lateralSpeed) > 3.6 && state.speedMs > 9 && state.surface !== 'Fuera de Pista';
  if (state.drifting) {
    state.driftAccumMeters += state.speedMs * dt * 0.65;
  }

  // Wheel rotation
  state.wheelSpin += (state.forwardSpeed / Math.max(0.25, car.dimensions.wheelRadius)) * dt;

  // RPM calculation tied to gear
  const gearTopSpeed =
    state.gear <= 0
      ? 25
      : (specs.topSpeedKmh / 3.6) * (state.gear / 6) * 1.06;
  const normalizedRpm =
    state.gear === 0
      ? input.throttle * 0.85
      : Math.abs(state.forwardSpeed) / Math.max(8, gearTopSpeed);
  const targetRpm = THREE_CLAMP(950 + normalizedRpm * (state.maxRpm - 950), 950, state.maxRpm + 250);
  state.rpm += (targetRpm - state.rpm) * Math.min(1, 14 * dt);

  if (track.isDrag) {
    if (state.rpm >= state.maxRpm * 0.8 && state.rpm <= state.maxRpm * 0.94) {
      state.dragShiftHint = 'perfect';
    } else if (state.rpm > state.maxRpm * 0.94) {
      state.dragShiftHint = 'late';
    } else {
      state.dragShiftHint = 'rev';
    }
  }

  // Independent 4-wheel spring-damper suspension & weight transfer
  const weightFactor = THREE_CLAMP(1400 / Math.max(950, specs.weightKg), 0.72, 1.38);
  const stiffness = 68 * (0.75 + (specs.stability / 100) * 0.65) * state.suspensionStiffness * weightFactor;
  const damping = 11.5 * Math.sqrt(state.suspensionStiffness * weightFactor);

  // Longitudinal load transfer (+ = front squats on brake, rear squats on accel/nitro)
  const longTransfer = THREE_CLAMP((input.brake * 0.048) - (input.throttle * 0.032 + (state.nitroActive ? 0.018 : 0)), -0.055, 0.06);
  // Lateral load transfer (+ = outer corner compresses)
  const latTransfer = THREE_CLAMP((state.lateralSpeed * 0.0068) / (0.75 + (specs.stability / 100) * 0.5), -0.06, 0.06);

  // Procedural subtle road unevenness (stronger on curbs & off-road)
  const roadNoise =
    state.speedMs > 3
      ? Math.sin(state.x * 0.65 + state.z * 0.41) * Math.cos(state.x * 0.29 - state.z * 0.53)
      : 0;
  const bumpAmp =
    state.surface === 'Piano'
      ? 0.032 * Math.min(1, state.speedMs / 18)
      : state.surface === 'Fuera de Pista'
        ? 0.046 * Math.min(1, state.speedMs / 14)
        : 0.006 * Math.min(1, state.speedMs / 30);

  const cornerTargets: [number, number, number, number] = [
    longTransfer - latTransfer + bumpAmp * (Math.sin(elapsedSec * 36) + roadNoise), // FL
    longTransfer + latTransfer + bumpAmp * (Math.sin(elapsedSec * 36 + 1.2) - roadNoise), // FR
    -longTransfer - latTransfer + bumpAmp * (Math.sin(elapsedSec * 32 + 2.4) - roadNoise), // RL
    -longTransfer + latTransfer + bumpAmp * (Math.sin(elapsedSec * 32 + 3.6) + roadNoise), // RR
  ];

  for (let c = 0; c < 4; c++) {
    const force = (cornerTargets[c] - state.wheelCompression[c]) * stiffness - state.wheelVel[c] * damping;
    state.wheelVel[c] += force * dt;
    state.wheelCompression[c] = THREE_CLAMP(state.wheelCompression[c] + state.wheelVel[c] * dt, -0.09, 0.11);
  }

  // Aggregate chassis pitch, roll & average heave from the 4 corners
  const frontAvg = (state.wheelCompression[0] + state.wheelCompression[1]) * 0.5;
  const rearAvg = (state.wheelCompression[2] + state.wheelCompression[3]) * 0.5;
  const leftAvg = (state.wheelCompression[0] + state.wheelCompression[2]) * 0.5;
  const rightAvg = (state.wheelCompression[1] + state.wheelCompression[3]) * 0.5;

  state.pitch = THREE_CLAMP((frontAvg - rearAvg) * 1.15, -0.075, 0.075);
  state.roll = THREE_CLAMP((rightAvg - leftAvg) * 1.35, -0.1, 0.1);
  state.suspBounce *= Math.exp(-9 * dt);
  state.suspBounce += ((frontAvg + rearAvg) * 0.5) * 0.25;
  if (state.collisionIntensity > 0.15) {
    for (let c = 0; c < 4; c++) {
      state.wheelVel[c] += (Math.random() * 0.65 - 0.1) * state.collisionIntensity;
    }
  }

  // Wrong-way detection
  const headingDot = nfx * after.sample.tangent.x + nfz * after.sample.tangent.z;
  state.wrongWay = headingDot < -0.35 && state.speedMs > 6 && !track.isDrag;

  // Lap & progress tracking
  const prevS = state.maxProgressS;
  let finishedLap = false;
  let finishedRace = false;

  if (track.isDrag) {
    state.progress = after.sample.s;
    state.maxProgressS = Math.max(state.maxProgressS, after.sample.s);
    if (after.sample.s >= 800) {
      finishedRace = true;
    }
  } else {
    const s = after.sample.s;
    const prevWrap = prevS % track.totalLength;
    const deltaS = s - prevWrap;

    if (deltaS < -track.totalLength * 0.65 && prevWrap > track.totalLength * 0.75) {
      // Crossed finish line forward
      const lapTime = elapsedSec - state.lapStartSec;
      if (lapTime > 12) {
        if (state.bestLapSec === null || lapTime < state.bestLapSec) state.bestLapSec = lapTime;
        state.lapStartSec = elapsedSec;
        state.lap += 1;
        finishedLap = true;
        if (state.lap > totalLaps) {
          finishedRace = true;
        }
      }
    }
    state.maxProgressS = (state.lap - 1) * track.totalLength + s;
    state.progress = state.maxProgressS;
  }

  return { finishedLap, finishedRace };
}

export function computeAIInput(
  state: VehiclePhysicsState,
  track: BuiltTrack,
  playerProgress: number,
  isBoss: boolean,
  dt: number,
): InputState {
  if (track.isDrag) {
    return {
      throttle: 1,
      brake: 0,
      steer: (state.laneTarget - state.x) * 0.25,
      handbrake: false,
      nitro: state.progress > 260 && state.progress < 620 && state.nitro > 25,
      shiftUp: false,
      shiftDown: false,
    };
  }

  // Look ahead along spline
  const lookAheadMeters = 18 + Math.min(26, state.speedMs * 0.55);
  const currentSample = track.samples[state.trackSampleIndex];
  const targetSample = track.getSampleAtS(currentSample.s + lookAheadMeters);
  const farSample = track.getSampleAtS(currentSample.s + lookAheadMeters * 2.1);

  const tx = targetSample.point.x + targetSample.right.x * state.laneTarget;
  const tz = targetSample.point.z + targetSample.right.z * state.laneTarget;

  const dx = tx - state.x;
  const dz = tz - state.z;
  const desiredHeading = Math.atan2(-dx, -dz);
  let angleDiff = desiredHeading - state.heading;
  while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
  while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

  const steer = THREE_CLAMP(-angleDiff * 2.15, -1, 1);

  // Corner curvature braking
  const upcomingCurve = Math.max(targetSample.curvature, farSample.curvature);
  let throttle = state.aiSkill + (isBoss ? 0.08 : 0);
  let brake = 0;

  if (upcomingCurve > 0.14 && state.speedKmh > 145) {
    throttle = 0.25;
    brake = 0.65;
  } else if (upcomingCurve > 0.08 && state.speedKmh > 195) {
    throttle = 0.55;
    brake = 0.28;
  }

  // Gentle rubber-banding so races stay thrilling & fair
  const gap = state.progress - playerProgress;
  if (gap > 110) {
    throttle *= 0.86;
  } else if (gap < -95) {
    throttle = Math.min(1.06, throttle * 1.14);
  }

  const nitro = gap < -40 && upcomingCurve < 0.06 && state.nitro > 45;
  void dt;

  return {
    throttle: THREE_CLAMP(throttle, 0.2, 1.05),
    brake,
    steer,
    handbrake: false,
    nitro,
    shiftUp: false,
    shiftDown: false,
  };
}

export function resolveVehicleCollisions(vehicles: VehiclePhysicsState[]): { playerImpact: number } {
  let playerImpact = 0;
  const minDist = 2.55;
  for (let i = 0; i < vehicles.length; i++) {
    for (let j = i + 1; j < vehicles.length; j++) {
      const a = vehicles[i];
      const b = vehicles[j];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.01 && dist < minDist) {
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = (minDist - dist) * 0.52;
        a.x -= nx * overlap;
        a.z -= nz * overlap;
        b.x += nx * overlap;
        b.z += nz * overlap;

        const relVx = b.vx - a.vx;
        const relVz = b.vz - a.vz;
        const sepVel = relVx * nx + relVz * nz;
        if (sepVel < 0) {
          const impulse = -sepVel * 0.65;
          a.vx -= nx * impulse;
          a.vz -= nz * impulse;
          b.vx += nx * impulse;
          b.vz += nz * impulse;
          const strength = Math.min(1, Math.abs(sepVel) / 14);
          if (a.isPlayer) {
            a.damage = Math.min(100, a.damage + strength * 7);
            playerImpact = Math.max(playerImpact, strength);
          }
          if (b.isPlayer) {
            b.damage = Math.min(100, b.damage + strength * 7);
            playerImpact = Math.max(playerImpact, strength);
          }
        }
      }
    }
  }
  return { playerImpact };
}

function THREE_CLAMP(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
