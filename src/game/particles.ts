import * as THREE from 'three';

export interface ParticlePoolConfig {
  maxSmoke: number;
  maxSparks: number;
  maxDust: number;
  maxSpray: number;
  maxExhaust: number;
  maxNitro: number;
  maxDebris: number;
}

interface SpriteParticle {
  mesh: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  gravity: number;
  drag: number;
  startOpacity: number;
}

interface DebrisParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  life: number;
  maxLife: number;
}

function makeSoftCircleTexture(inner: string, mid: string, outer: string, size = 64): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.45, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSparkTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 8, 64, 8);
  g.addColorStop(0, 'rgba(255,140,40,0)');
  g.addColorStop(0.55, 'rgba(255,210,120,0.95)');
  g.addColorStop(1, 'rgba(255,250,230,1)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 4, 64, 8);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Zero-GC preallocated particle system supporting 7 distinct effect pools:
 * 1. Tire drift smoke
 * 2. Collision sparks
 * 3. Off-road dust
 * 4. Rain wheel spray
 * 5. Exhaust backfire flames
 * 6. Nitro boost embers
 * 7. Impact debris fragments
 */
export class RaceParticleSystem {
  public readonly group = new THREE.Group();

  private smokePool: SpriteParticle[] = [];
  private sparkPool: SpriteParticle[] = [];
  private dustPool: SpriteParticle[] = [];
  private sprayPool: SpriteParticle[] = [];
  private exhaustPool: SpriteParticle[] = [];
  private nitroPool: SpriteParticle[] = [];
  private debrisPool: DebrisParticle[] = [];

  private smokeIdx = 0;
  private sparkIdx = 0;
  private dustIdx = 0;
  private sprayIdx = 0;
  private exhaustIdx = 0;
  private nitroIdx = 0;
  private debrisIdx = 0;

  private textures: THREE.CanvasTexture[] = [];
  private debrisGeo: THREE.BoxGeometry;

  constructor(config: ParticlePoolConfig, existingSmokeTex?: THREE.CanvasTexture) {
    const smokeTex = existingSmokeTex ?? makeSoftCircleTexture('rgba(235,240,248,0.85)', 'rgba(200,210,224,0.38)', 'rgba(180,190,205,0)');
    const dustTex = makeSoftCircleTexture('rgba(168,140,104,0.75)', 'rgba(140,115,85,0.34)', 'rgba(110,90,65,0)');
    const sprayTex = makeSoftCircleTexture('rgba(215,235,252,0.72)', 'rgba(180,212,240,0.32)', 'rgba(150,190,225,0)');
    const flameTex = makeSoftCircleTexture('rgba(255,242,190,0.95)', 'rgba(249,115,22,0.65)', 'rgba(185,28,28,0)');
    const nitroTex = makeSoftCircleTexture('rgba(224,242,254,0.95)', 'rgba(56,189,248,0.62)', 'rgba(14,116,144,0)');
    const sparkTex = makeSparkTexture();

    if (!existingSmokeTex) this.textures.push(smokeTex);
    this.textures.push(dustTex, sprayTex, flameTex, nitroTex, sparkTex);

    this.debrisGeo = new THREE.BoxGeometry(0.11, 0.045, 0.14);

    this.smokePool = this.createSpritePool(config.maxSmoke, smokeTex, '#d4dae6', false);
    this.sparkPool = this.createSpritePool(config.maxSparks, sparkTex, '#fde68a', true);
    this.dustPool = this.createSpritePool(config.maxDust, dustTex, '#b89b72', false);
    this.sprayPool = this.createSpritePool(config.maxSpray, sprayTex, '#cce4f7', false);
    this.exhaustPool = this.createSpritePool(config.maxExhaust, flameTex, '#fb923c', true);
    this.nitroPool = this.createSpritePool(config.maxNitro, nitroTex, '#38bdf8', true);
    this.debrisPool = this.createDebrisPool(config.maxDebris);
  }

  private createSpritePool(count: number, map: THREE.CanvasTexture, color: string, additive: boolean): SpriteParticle[] {
    const pool: SpriteParticle[] = [];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map,
        color,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      const mesh = new THREE.Sprite(mat);
      mesh.visible = false;
      this.group.add(mesh);
      pool.push({
        mesh,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        startScale: 0.5,
        endScale: 1.5,
        gravity: 0,
        drag: 1,
        startOpacity: 0.5,
      });
    }
    return pool;
  }

  private createDebrisPool(count: number): DebrisParticle[] {
    const pool: DebrisParticle[] = [];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#27272a',
        roughness: 0.65,
        metalness: 0.35,
      });
      const mesh = new THREE.Mesh(this.debrisGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      pool.push({
        mesh,
        mat,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        life: 0,
        maxLife: 1.0,
      });
    }
    return pool;
  }

  private spawnSprite(
    pool: SpriteParticle[],
    idx: number,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    startScale: number,
    endScale: number,
    opacity: number,
    gravity: number,
    drag: number,
    colorHex?: string,
  ): number {
    if (pool.length === 0) return 0;
    const p = pool[idx];
    p.mesh.position.set(x, y, z);
    p.mesh.scale.set(startScale, startScale, 1);
    p.mesh.visible = true;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = life;
    p.maxLife = life;
    p.startScale = startScale;
    p.endScale = endScale;
    p.startOpacity = opacity;
    p.gravity = gravity;
    p.drag = drag;
    p.mat.opacity = opacity;
    if (colorHex) p.mat.color.set(colorHex);
    return (idx + 1) % pool.length;
  }

  public emitSmoke(x: number, y: number, z: number, vx = 0, vz = 0): void {
    this.smokeIdx = this.spawnSprite(
      this.smokePool,
      this.smokeIdx,
      x,
      y,
      z,
      vx * 0.25 + (Math.random() - 0.5) * 1.4,
      0.8 + Math.random() * 0.7,
      vz * 0.25 + (Math.random() - 0.5) * 1.4,
      0.62 + Math.random() * 0.25,
      0.7,
      2.6,
      0.42,
      -0.3,
      1.6,
    );
  }

  public emitDust(x: number, y: number, z: number, vx: number, vz: number): void {
    this.dustIdx = this.spawnSprite(
      this.dustPool,
      this.dustIdx,
      x,
      y,
      z,
      vx * 0.15 + (Math.random() - 0.5) * 1.8,
      1.1 + Math.random() * 0.9,
      vz * 0.15 + (Math.random() - 0.5) * 1.8,
      0.58 + Math.random() * 0.22,
      0.65,
      2.4,
      0.38,
      0.4,
      2.0,
    );
  }

  public emitWaterSpray(x: number, y: number, z: number, vx: number, vz: number): void {
    this.sprayIdx = this.spawnSprite(
      this.sprayPool,
      this.sprayIdx,
      x,
      y,
      z,
      vx * 0.1 + (Math.random() - 0.5) * 1.1,
      0.65 + Math.random() * 0.85,
      vz * 0.1 + (Math.random() - 0.5) * 1.1,
      0.4 + Math.random() * 0.18,
      0.55,
      1.95,
      0.3,
      2.4,
      1.5,
    );
  }

  public emitExhaustBackfire(x: number, y: number, z: number, bx: number, bz: number): void {
    this.exhaustIdx = this.spawnSprite(
      this.exhaustPool,
      this.exhaustIdx,
      x,
      y,
      z,
      bx * 4.5 + (Math.random() - 0.5) * 0.8,
      0.2 + Math.random() * 0.35,
      bz * 4.5 + (Math.random() - 0.5) * 0.8,
      0.16 + Math.random() * 0.08,
      0.42,
      0.95,
      0.88,
      0,
      3.5,
    );
  }

  public emitNitroTrail(x: number, y: number, z: number, bx: number, bz: number): void {
    this.nitroIdx = this.spawnSprite(
      this.nitroPool,
      this.nitroIdx,
      x,
      y,
      z,
      bx * 6.5 + (Math.random() - 0.5) * 0.9,
      (Math.random() - 0.5) * 0.4,
      bz * 6.5 + (Math.random() - 0.5) * 0.9,
      0.22 + Math.random() * 0.1,
      0.36,
      0.1,
      0.8,
      0,
      2.8,
    );
  }

  public emitCollisionBurst(x: number, y: number, z: number, intensity: number, carColor: string): void {
    const sparkCount = Math.min(10, Math.max(3, Math.round(intensity * 9)));
    for (let i = 0; i < sparkCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 4 + Math.random() * 9 * (0.4 + intensity);
      this.sparkIdx = this.spawnSprite(
        this.sparkPool,
        this.sparkIdx,
        x,
        y + 0.1,
        z,
        Math.cos(ang) * spd,
        2.5 + Math.random() * 4.5,
        Math.sin(ang) * spd,
        0.26 + Math.random() * 0.2,
        0.34,
        0.12,
        0.95,
        12.5,
        0.6,
      );
    }

    const debrisCount = Math.min(6, Math.max(2, Math.round(intensity * 5)));
    for (let i = 0; i < debrisCount && this.debrisPool.length > 0; i++) {
      const d = this.debrisPool[this.debrisIdx];
      this.debrisIdx = (this.debrisIdx + 1) % this.debrisPool.length;
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.8 + Math.random() * 5.8;
      d.mesh.position.set(x, y + 0.22, z);
      d.mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      const sc = 0.65 + Math.random() * 0.9;
      d.mesh.scale.set(sc, sc, sc);
      d.mat.color.set(i % 2 === 0 ? carColor : '#1f2937');
      d.mesh.visible = true;
      d.vx = Math.cos(ang) * spd;
      d.vy = 2.8 + Math.random() * 4.2;
      d.vz = Math.sin(ang) * spd;
      d.rx = (Math.random() - 0.5) * 14;
      d.ry = (Math.random() - 0.5) * 14;
      d.rz = (Math.random() - 0.5) * 14;
      d.life = 0.75 + Math.random() * 0.45;
      d.maxLife = d.life;
    }
  }

  private updateSpritePool(pool: SpriteParticle[], dt: number): void {
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vz *= damp;
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.08, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;

      const t = 1 - p.life / p.maxLife;
      const sc = p.startScale + (p.endScale - p.startScale) * t;
      p.mesh.scale.set(sc, sc, 1);
      p.mat.opacity = p.startOpacity * (1 - t);
    }
  }

  public update(dt: number): void {
    this.updateSpritePool(this.smokePool, dt);
    this.updateSpritePool(this.sparkPool, dt);
    this.updateSpritePool(this.dustPool, dt);
    this.updateSpritePool(this.sprayPool, dt);
    this.updateSpritePool(this.exhaustPool, dt);
    this.updateSpritePool(this.nitroPool, dt);

    for (let i = 0; i < this.debrisPool.length; i++) {
      const d = this.debrisPool[i];
      if (d.life <= 0) continue;
      d.life -= dt;
      if (d.life <= 0) {
        d.mesh.visible = false;
        continue;
      }
      d.vy -= 14.5 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      if (d.mesh.position.y < 0.04) {
        d.mesh.position.y = 0.04;
        d.vy = Math.abs(d.vy) * 0.35;
        d.vx *= 0.65;
        d.vz *= 0.65;
      }
      d.mesh.rotation.x += d.rx * dt;
      d.mesh.rotation.y += d.ry * dt;
      d.mesh.rotation.z += d.rz * dt;
    }
  }

  public dispose(): void {
    const disposePool = (pool: SpriteParticle[]) => {
      for (const p of pool) {
        p.mat.dispose();
        this.group.remove(p.mesh);
      }
      pool.length = 0;
    };
    disposePool(this.smokePool);
    disposePool(this.sparkPool);
    disposePool(this.dustPool);
    disposePool(this.sprayPool);
    disposePool(this.exhaustPool);
    disposePool(this.nitroPool);

    for (const d of this.debrisPool) {
      d.mat.dispose();
      this.group.remove(d.mesh);
    }
    this.debrisPool.length = 0;
    this.debrisGeo.dispose();
    this.textures.forEach((t) => t.dispose());
    this.textures.length = 0;
  }
}
