import * as THREE from 'three';
import { DecalStyle, VinylStyle } from './types';

function configureColorTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1, maxAniso = 4): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createAsphaltTexture(options: {
  wet?: boolean;
  lanes?: number;
  circuit?: boolean;
  drag?: boolean;
  doubleYellow?: boolean;
  neonReflections?: boolean;
  maxAniso?: number;
}): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; emissiveMap?: THREE.CanvasTexture } {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const rc = document.createElement('canvas');
  rc.width = size;
  rc.height = size;
  const rctx = rc.getContext('2d')!;

  const base = options.wet ? '#141821' : options.doubleYellow ? '#3b3d42' : '#252932';
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  rctx.fillStyle = options.wet ? '#3f3f3f' : '#c8c8c8';
  rctx.fillRect(0, 0, size, size);

  // Fine asphalt grain
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 1 + Math.random() * 2;
    const v = options.wet
      ? 16 + Math.floor(Math.random() * 22)
      : options.doubleYellow
        ? 48 + Math.floor(Math.random() * 32)
        : 30 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    ctx.fillRect(x, y, w, w);
  }

  // Subtle longitudinal tire wear & streak feel
  const lanes = options.lanes ?? 2;
  const laneW = size / lanes;
  for (let l = 0; l < lanes; l++) {
    const lx = l * laneW;
    const g1 = ctx.createLinearGradient(lx, 0, lx + laneW, 0);
    g1.addColorStop(0.12, 'rgba(0,0,0,0)');
    g1.addColorStop(0.28, 'rgba(0,0,0,0.28)');
    g1.addColorStop(0.42, 'rgba(0,0,0,0)');
    g1.addColorStop(0.58, 'rgba(0,0,0,0)');
    g1.addColorStop(0.72, 'rgba(0,0,0,0.28)');
    g1.addColorStop(0.88, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(lx, 0, laneW, size);

    if (options.wet) {
      rctx.fillStyle = 'rgba(18,18,18,0.6)';
      rctx.fillRect(lx + laneW * 0.18, 0, laneW * 0.18, size);
      rctx.fillRect(lx + laneW * 0.64, 0, laneW * 0.18, size);
    }
  }

  // Wet puddles for realistic rain reflections
  if (options.wet) {
    for (let i = 0; i < 24; i++) {
      const px = Math.random() * size;
      const py = Math.random() * size;
      const rx = 20 + Math.random() * 44;
      const ry = 40 + Math.random() * 90;
      const grad = rctx.createRadialGradient(px, py, 2, px, py, ry);
      grad.addColorStop(0, 'rgba(8,8,8,0.95)');
      grad.addColorStop(1, 'rgba(65,65,65,0)');
      rctx.fillStyle = grad;
      rctx.save();
      rctx.translate(px, py);
      rctx.scale(rx / ry, 1);
      rctx.beginPath();
      rctx.arc(0, 0, ry, 0, Math.PI * 2);
      rctx.fill();
      rctx.restore();
    }
  }

  // Outer edge solid lines
  ctx.fillStyle = options.circuit ? '#f1f5f9' : options.doubleYellow ? 'rgba(241,245,249,0.88)' : 'rgba(245, 158, 11, 0.85)';
  ctx.fillRect(12, 0, 10, size);
  ctx.fillRect(size - 22, 0, 10, size);

  // Center lane markings
  if (options.drag) {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(size / 2 - 5, 0, 10, size);
    ctx.fillStyle = 'rgba(8,8,10,0.55)';
    ctx.fillRect(size * 0.19, 0, 26, size);
    ctx.fillRect(size * 0.34, 0, 26, size);
    ctx.fillRect(size * 0.61, 0, 26, size);
    ctx.fillRect(size * 0.76, 0, 26, size);
  } else if (options.doubleYellow) {
    // Double yellow alpine road centerline (image_9cc333fb)
    ctx.fillStyle = '#facc15';
    ctx.fillRect(size / 2 - 11, 0, 7, size);
    ctx.fillRect(size / 2 + 4, 0, 7, size);
  } else {
    ctx.fillStyle = options.circuit ? 'rgba(241,245,249,0.45)' : 'rgba(248,250,252,0.82)';
    for (let y = 16; y < size; y += 128) {
      ctx.fillRect(size / 2 - 4, y, 8, 66);
    }
    if (lanes >= 4) {
      ctx.fillStyle = 'rgba(248,250,252,0.48)';
      for (let y = 32; y < size; y += 128) {
        ctx.fillRect(size * 0.25 - 2, y, 4, 52);
        ctx.fillRect(size * 0.75 - 2, y, 4, 52);
      }
    }
  }

  // Painted specular neon reflection streaks on rainy night streets (image_867bddff)
  let emissiveMap: THREE.CanvasTexture | undefined;
  if (options.neonReflections) {
    const ec = document.createElement('canvas');
    ec.width = size;
    ec.height = size;
    const ectx = ec.getContext('2d')!;
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, size, size);

    const streakColors = [
      'rgba(56,189,248,0.42)',
      'rgba(244,63,94,0.38)',
      'rgba(250,204,21,0.35)',
      'rgba(168,85,247,0.30)',
      'rgba(248,250,252,0.28)',
    ];
    for (let i = 0; i < 36; i++) {
      const side = i % 2 === 0 ? 0.08 + Math.random() * 0.26 : 0.66 + Math.random() * 0.26;
      const sx = side * size;
      const sy = Math.random() * size;
      const sw = 10 + Math.random() * 26;
      const sh = 65 + Math.random() * 160;
      const col = streakColors[i % streakColors.length];
      const grad = ectx.createLinearGradient(sx, sy, sx, sy + sh);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, col);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ectx.fillStyle = grad;
      ectx.fillRect(sx - sw / 2, sy, sw, sh);
    }
    emissiveMap = configureColorTexture(ec, 1, 1, options.maxAniso ?? 4);
  }

  const map = configureColorTexture(c, 1, 1, options.maxAniso ?? 4);
  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = options.maxAniso ?? 4;

  return { map, roughnessMap, emissiveMap };
}

export function createCurbTexture(colorA = '#dc2626', colorB = '#f8fafc', maxAniso = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 128, 64);
  ctx.fillStyle = colorB;
  ctx.fillRect(0, 64, 128, 64);
  return configureColorTexture(c, 1, 1, maxAniso);
}

export function createCheckerTexture(maxAniso = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const step = 32;
  for (let y = 0; y < 64; y += step) {
    for (let x = 0; x < 256; x += step) {
      ctx.fillStyle = ((x / step) + (y / step)) % 2 === 0 ? '#f8fafc' : '#111827';
      ctx.fillRect(x, y, step, step);
    }
  }
  return configureColorTexture(c, 2, 1, maxAniso);
}

export function createCarbonFiberTexture(maxAniso = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f1218';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const diag = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = diag ? '#1d222c' : '#131720';
      ctx.fillRect(x, y, 6, 4);
      ctx.fillStyle = diag ? '#11151d' : '#252b38';
      ctx.fillRect(x + 2, y + 4, 6, 4);
    }
  }
  return configureColorTexture(c, 6, 6, maxAniso);
}

export function createMeshGrilleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#090b0f';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#333b4a';
  ctx.lineWidth = 2;
  for (let x = -64; x < 192; x += 12) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 64, 64);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 64, 0);
    ctx.lineTo(x, 64);
    ctx.stroke();
  }
  return configureColorTexture(c, 2, 1, 4);
}

export function createIntercoolerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#181c24';
  ctx.fillRect(0, 0, 256, 96);
  // Horizontal aluminum fins
  for (let y = 6; y < 90; y += 8) {
    ctx.fillStyle = '#9ca3af';
    ctx.fillRect(10, y, 236, 4);
    ctx.fillStyle = '#4b5563';
    ctx.fillRect(10, y + 4, 236, 2);
  }
  // End tanks
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 14, 96);
  ctx.fillRect(242, 0, 14, 96);
  return configureColorTexture(c, 1, 1, 4);
}

export function createLicensePlateTexture(text = 'SL · 707'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 58);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 34);
  return configureColorTexture(c, 1, 1, 4);
}

export function createNeonSignTexture(variant: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  const configs = [
    { bg: '#0b1224', border: '#38bdf8', text: '#e0f2fe', chars: ['レ', 'ー', 'ス', '街', '01'] },
    { bg: '#210a10', border: '#f43f5e', text: '#ffe4e6', chars: ['速', '度', '王', '夜', 'GT'] },
    { bg: '#1f1606', border: '#facc15', text: '#fef9c3', chars: ['タ', 'ー', 'ボ', '屋', 'RS'] },
    { bg: '#091f1d', border: '#2dd4bf', text: '#ccfbf1', chars: ['神', '奈', '川', '港', 'EX'] },
    { bg: '#1c0f24', border: '#c084fc', text: '#f3e8ff', chars: ['湾', '岸', '線', '24', 'H'] },
    { bg: '#18181b', border: '#fb923c', text: '#fff7ed', chars: ['AP', 'EX', '東', '京', 'IX'] },
  ];
  const cfg = configs[variant % configs.length];

  ctx.fillStyle = cfg.bg;
  ctx.fillRect(0, 0, 128, 384);
  ctx.strokeStyle = cfg.border;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 112, 368);

  // Inner glow wash
  const grad = ctx.createLinearGradient(0, 0, 0, 384);
  grad.addColorStop(0, `${cfg.border}44`);
  grad.addColorStop(0.5, `${cfg.border}18`);
  grad.addColorStop(1, `${cfg.border}44`);
  ctx.fillStyle = grad;
  ctx.fillRect(14, 14, 100, 356);

  ctx.fillStyle = cfg.text;
  ctx.shadowColor = cfg.border;
  ctx.shadowBlur = 16;
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  cfg.chars.forEach((ch, idx) => {
    ctx.fillText(ch, 64, 58 + idx * 66);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBuildingFacadeTexture(mode: 'night' | 'sunset' | 'day' | 'industrial'): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture;
} {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const ec = document.createElement('canvas');
  ec.width = 256;
  ec.height = 512;
  const ectx = ec.getContext('2d')!;

  const wallColors = {
    night: '#111622',
    sunset: '#2b2430',
    day: '#3d4654',
    industrial: '#2e333a',
  };
  ctx.fillStyle = wallColors[mode];
  ctx.fillRect(0, 0, 256, 512);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, 256, 512);

  // Horizontal architectural ledges
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  for (let y = 0; y < 512; y += 32) {
    ctx.fillRect(0, y, 256, 3);
  }

  // Glowing ground-floor storefront strip in night mode (image_867bddff)
  if (mode === 'night') {
    const shopCols = ['#f59e0b', '#38bdf8', '#f43f5e', '#fef08a', '#2dd4bf'];
    const shopColor = shopCols[Math.floor(Math.random() * shopCols.length)];
    ctx.fillStyle = shopColor;
    ctx.fillRect(8, 456, 240, 48);
    ectx.fillStyle = shopColor;
    ectx.fillRect(8, 456, 240, 48);
    // Dark awning divider
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 444, 256, 14);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 444, 256, 14);
    // Storefront vertical mullions
    for (let mx = 48; mx < 256; mx += 52) {
      ctx.fillStyle = '#111827';
      ctx.fillRect(mx, 456, 6, 48);
      ectx.fillStyle = '#000000';
      ectx.fillRect(mx, 456, 6, 48);
    }
  }

  const cols = mode === 'industrial' ? 4 : 6;
  const rows = mode === 'industrial' ? 7 : 13;
  const cellW = 256 / cols;
  const cellH = (mode === 'night' ? 440 : 512) / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const litChance = mode === 'night' ? 0.58 : mode === 'sunset' ? 0.35 : 0.08;
      const lit = Math.random() < litChance;
      const wx = col * cellW + 7;
      const wy = r * cellH + 8;
      const ww = cellW - 14;
      const wh = cellH - 14;

      if (lit) {
        const roll = Math.random();
        const winColor =
          roll < 0.45 ? '#fde68a' : roll < 0.72 ? '#7dd3fc' : roll < 0.88 ? '#fbbf24' : '#fda4af';
        ctx.fillStyle = winColor;
        ctx.fillRect(wx, wy, ww, wh);
        ectx.fillStyle = winColor;
        ectx.fillRect(wx, wy, ww, wh);
      } else {
        ctx.fillStyle = mode === 'day' ? '#64748b' : '#0c111b';
        ctx.fillRect(wx, wy, ww, wh);
      }
    }
  }

  const map = configureColorTexture(c, 1, 1, 2);
  const emissiveMap = configureColorTexture(ec, 1, 1, 2);
  return { map, emissiveMap };
}

export function createGarageWallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1b1e26';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle concrete mottling
  for (let i = 0; i < 3500; i++) {
    const v = 22 + Math.floor(Math.random() * 18);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 256, 3, 3);
  }

  // Painted wainscot stripe
  ctx.fillStyle = '#14171f';
  ctx.fillRect(0, 175, 512, 81);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 171, 512, 4);

  // Vertical concrete panel seams
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 3;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  return configureColorTexture(c, 3, 1, 4);
}

export function createPosterTexture(variant: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d')!;
  const themes = [
    { bg: '#7f1d1d', accent: '#f59e0b', title: 'APEX', sub: 'TURBO CLUB' },
    { bg: '#1e293b', accent: '#38bdf8', title: 'DRIFT', sub: 'TOUGE NIGHTS' },
    { bg: '#78350f', accent: '#fde047', title: '911', sub: 'WIDEBODY GT' },
    { bg: '#111827', accent: '#ef4444', title: 'NO.07', sub: 'STREET LEGENDS' },
  ];
  const t = themes[variant % themes.length];
  ctx.fillStyle = t.bg;
  ctx.fillRect(0, 0, 256, 320);

  // Graphic diagonal slash
  ctx.fillStyle = t.accent;
  ctx.beginPath();
  ctx.moveTo(0, 210);
  ctx.lineTo(256, 110);
  ctx.lineTo(256, 150);
  ctx.lineTo(0, 250);
  ctx.closePath();
  ctx.fill();

  // Stylized car silhouette circle
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 150, 62, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(t.title, 128, 86);
  ctx.font = 'bold 20px sans-serif';
  ctx.fillStyle = t.accent;
  ctx.fillText(t.sub, 128, 286);

  // Frame border
  ctx.strokeStyle = '#090b0f';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 310);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGarageFloorTexture(maxAniso = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#181d27';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6500; i++) {
    const v = 22 + Math.floor(Math.random() * 18);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 9})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }

  // Faint oil/scuff marks
  for (let i = 0; i < 12; i++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const g = ctx.createRadialGradient(px, py, 2, px, py, 48);
    g.addColorStop(0, 'rgba(0,0,0,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, 48, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  return configureColorTexture(c, 5, 5, maxAniso);
}

export function createFoliageSpriteTexture(palette: 'maple_red' | 'autumn_gold' | 'pine'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const colors =
    palette === 'maple_red'
      ? ['#991b1b', '#dc2626', '#ef4444', '#f97316']
      : palette === 'autumn_gold'
        ? ['#b45309', '#d97706', '#f59e0b', '#facc15']
        : ['#14301b', '#1e4620', '#2b5e2d', '#163820'];

  for (let i = 0; i < 120; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = Math.pow(Math.random(), 0.72) * 96;
    const x = 128 + Math.cos(ang) * rad;
    const y = 128 + Math.sin(ang) * rad * (palette === 'pine' ? 1.15 : 0.92);
    const rx = palette === 'pine' ? 14 + Math.random() * 14 : 11 + Math.random() * 14;
    const ry = palette === 'pine' ? 6 + Math.random() * 7 : 8 + Math.random() * 10;
    ctx.fillStyle = colors[i % colors.length];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.random() * Math.PI);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 128, 12, 64, 128, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.88)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.48)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.save();
  ctx.scale(1, 2);
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return configureColorTexture(c, 1, 1, 2);
}

export function createLiveryTexture(
  baseColor: string,
  vinyl: VinylStyle,
  vinylColor: string,
  decal: DecalStyle,
): THREE.CanvasTexture | null {
  if (vinyl === 'ninguno' && decal === 'ninguno') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = vinylColor;
  ctx.strokeStyle = vinylColor;

  if (vinyl === 'franjas') {
    ctx.fillRect(0, 198, 512, 34);
    ctx.fillRect(0, 280, 512, 34);
  } else if (vinyl === 'carreras') {
    ctx.beginPath();
    ctx.moveTo(40, 512);
    ctx.lineTo(220, 0);
    ctx.lineTo(310, 0);
    ctx.lineTo(130, 512);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(185, 512);
    ctx.lineTo(365, 0);
    ctx.lineTo(405, 0);
    ctx.lineTo(225, 512);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (vinyl === 'jdm') {
    ctx.fillRect(0, 200, 512, 18);
    ctx.fillRect(0, 232, 512, 56);
    ctx.fillStyle = '#0a0b0e';
    ctx.fillRect(140, 240, 160, 40);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('DRIFT', 175, 269);
  } else if (vinyl === 'apex') {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(280, 0);
    ctx.lineTo(120, 512);
    ctx.lineTo(0, 512);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(280, 0);
    ctx.lineTo(320, 0);
    ctx.lineTo(160, 512);
    ctx.lineTo(120, 512);
    ctx.closePath();
    ctx.fill();
  } else if (vinyl === 'fuego') {
    for (let i = 0; i < 6; i++) {
      const y = 70 + i * 68;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(180, y - 22, 340, y + 12);
      ctx.quadraticCurveTo(190, y + 36, 0, y + 28);
      ctx.closePath();
      ctx.fill();
    }
  }

  if (decal !== 'ninguno') {
    ctx.save();
    ctx.translate(256, 256);
    if (decal === 'numero') {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, 0, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 48px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('07', 0, 4);
    } else if (decal === 'turbo') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-74, -22, 148, 44);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 4;
      ctx.strokeRect(-74, -22, 148, 44);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TURBO', 0, 2);
    } else if (decal === 'circuito') {
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-68, -18, 136, 36);
      ctx.fillStyle = '#0a0b0e';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('APEX GT', 0, 1);
    } else if (decal === 'leyenda') {
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.moveTo(0, -42);
      ctx.lineTo(14, -12);
      ctx.lineTo(48, -10);
      ctx.lineTo(22, 12);
      ctx.lineTo(30, 44);
      ctx.lineTo(0, 26);
      ctx.lineTo(-30, 44);
      ctx.lineTo(-22, 12);
      ctx.lineTo(-48, -10);
      ctx.lineTo(-14, -12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  return configureColorTexture(c, 0.35, 0.35, 4);
}

export function createSmokeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(230,235,245,0.72)');
  grad.addColorStop(0.5, 'rgba(200,210,225,0.34)');
  grad.addColorStop(1, 'rgba(180,190,205,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTerrainTexture(colorA: string, colorB: string, maxAniso = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorB : 'rgba(0,0,0,0.08)';
    const s = 4 + Math.random() * 14;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, s, s);
  }
  return configureColorTexture(c, 28, 28, maxAniso);
}

export function createNeonGlowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 128, 8, 64, 128, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.save();
  ctx.scale(1, 2);
  ctx.beginPath();
  ctx.arc(64, 64, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return configureColorTexture(c, 1, 1, 2);
}

export function createDashClusterCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, texture };
}

export function drawDashCluster(
  ctx: CanvasRenderingContext2D,
  texture: THREE.CanvasTexture,
  speedKmh: number,
  rpm: number,
  maxRpm: number,
  gear: number,
  nitro: number,
): void {
  const w = 512;
  const h = 192;
  ctx.fillStyle = '#070a10';
  ctx.fillRect(0, 0, w, h);

  // Subtle curved tach arc
  const cx = 256;
  const cy = 128;
  const r = 84;
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 0.85, Math.PI * 2.15);
  ctx.stroke();

  const ratio = Math.min(1, Math.max(0, rpm / Math.max(4000, maxRpm)));
  const endAngle = Math.PI * 0.85 + ratio * (Math.PI * 1.3);
  ctx.strokeStyle = ratio > 0.86 ? '#ef4444' : '#f59e0b';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 0.85, endAngle);
  ctx.stroke();

  // Digital speed
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 54px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.round(speedKmh)), cx, 98);

  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('KM/H', cx, 134);

  // Gear pill
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(gear === -1 ? 'R' : gear === 0 ? 'N' : String(gear), cx, 168);

  // Left side RPM readout
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('RPM', 28, 66);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(String(Math.round(rpm)), 28, 96);

  // Right side NOS bar
  ctx.textAlign = 'right';
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('NITRO', 484, 66);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(392, 82, 92, 12);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(392, 82, 92 * (nitro / 100), 12);

  texture.needsUpdate = true;
}

function hash2D(ix: number, iy: number, seed = 17): number {
  const n = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x: number, y: number, seed = 17): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm2D(x: number, y: number, octaves = 4, seed = 17): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise2D(x * freq, y * freq, seed + i * 19);
    freq *= 2.02;
    amp *= 0.5;
  }
  return value;
}

/**
 * Procedural metallic paint flake + micro-variation roughness map for MeshPhysicalMaterial clearcoat.
 */
export function createPaintFlakeRoughnessTexture(seed = 42): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const macro = fbm2D(x * 0.045, y * 0.045, 3, seed);
      const flake = hash2D(x * 3.1, y * 3.7, seed + 7);
      const v = Math.floor(Math.max(0, Math.min(255, (0.72 + macro * 0.16 + flake * 0.12) * 255)));
      const idx = (y * size + x) * 4;
      img.data[idx] = v;
      img.data[idx + 1] = v;
      img.data[idx + 2] = v;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

/**
 * Procedural rubber tire tread & sidewall grain texture (avoids flat cartoon black tires).
 */
export function createTireTreadTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#17191e';
  ctx.fillRect(0, 0, 256, 128);

  // Subtle rubber noise grain
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 256; x += 2) {
      const n = fbm2D(x * 0.08, y * 0.08, 3, 91);
      const v = 16 + Math.floor(n * 18);
      ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
      ctx.fillRect(x, y, 2, 2);
    }
  }

  // Longitudinal water-evacuation grooves + angled tread blocks
  ctx.fillStyle = '#090a0d';
  [28, 52, 76, 100].forEach((gy) => ctx.fillRect(0, gy, 256, 5));
  ctx.strokeStyle = '#0a0b0e';
  ctx.lineWidth = 3;
  for (let x = -32; x < 288; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 8);
    ctx.lineTo(x + 14, 58);
    ctx.moveTo(x + 14, 70);
    ctx.lineTo(x, 120);
    ctx.stroke();
  }

  return configureColorTexture(c, 3, 1, 4);
}

/**
 * Soft procedural fBm volumetric fog/haze billboard sprite texture.
 */
export function createVolumetricFogTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x / size - 0.5) * 2;
      const dy = (y / size - 0.5) * 2;
      const radial = Math.max(0, 1 - (dx * dx + dy * dy));
      const n = fbm2D(x * 0.025, y * 0.025, 4, 211);
      const alpha = Math.pow(radial, 1.8) * Math.max(0, n - 0.15) * 1.15;
      const idx = (y * size + x) * 4;
      img.data[idx] = 255;
      img.data[idx + 1] = 255;
      img.data[idx + 2] = 255;
      img.data[idx + 3] = Math.floor(Math.min(1, alpha) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

