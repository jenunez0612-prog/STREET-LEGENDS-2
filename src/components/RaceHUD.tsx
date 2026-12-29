import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Flame,
  Pause,
  Play,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import { formatCash, formatTime } from '../game/data';
import { CameraMode, GameSettings, InputState, RaceHUDSnapshot } from '../game/types';

interface RaceHUDProps {
  hud: RaceHUDSnapshot;
  settings: GameSettings;
  eventTitle: string;
  targetTimeSec?: number;
  targetSpeedKmh?: number;
  onTouchInput: (partial: Partial<InputState>) => void;
  onCycleCamera: () => CameraMode;
  onTogglePause: () => void;
  onRestart: () => void;
  onExit: () => void;
}

const CAMERA_LABEL: Record<CameraMode, string> = {
  chase: '3.ª Persona',
  hood: 'Capó',
  cockpit: 'Cabina',
};

function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startDeg));
  const y1 = cy + r * Math.sin(rad(startDeg));
  const x2 = cx + r * Math.cos(rad(endDeg));
  const y2 = cy + r * Math.sin(rad(endDeg));
  const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export const RaceHUD: React.FC<RaceHUDProps> = ({
  hud,
  settings,
  eventTitle,
  targetTimeSec,
  targetSpeedKmh,
  onTouchInput,
  onCycleCamera,
  onTogglePause,
  onRestart,
  onExit,
}) => {
  const wheelRef = useRef<HTMLDivElement>(null);
  const wheelDragging = useRef(false);
  const [wheelAngle, setWheelAngle] = useState(0);

  // Circular minimap coordinates
  const minimapBounds = useMemo(() => {
    const pts = hud.minimapPoints;
    if (!pts.length) return { path: '', mapX: null as null | ((x: number) => number), mapZ: null as null | ((z: number) => number) };
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    const cxWorld = (minX + maxX) * 0.5;
    const czWorld = (minZ + maxZ) * 0.5;
    const span = Math.max(maxX - minX, maxZ - minZ, 1) * 1.24;
    const mapX = (x: number) => 50 + ((x - cxWorld) / span) * 76;
    const mapZ = (z: number) => 50 + ((z - czWorld) / span) * 76;
    const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${mapX(p.x).toFixed(1)} ${mapZ(p.z).toFixed(1)}`).join(' ');
    return { path, mapX, mapZ };
  }, [hud.minimapPoints]);

  // Tachometer geometry (Forza-style 240° sweep from 140° to 380°/20°)
  const rpmRatio = Math.min(1, Math.max(0, hud.rpm / Math.max(1000, hud.maxRpm)));
  const maxDialK = Math.max(8, Math.ceil(hud.maxRpm / 1000));
  const startDeg = 135;
  const sweepDeg = 250;
  const needleDeg = startDeg + rpmRatio * sweepDeg;
  const redlineStartDeg = startDeg + 0.82 * sweepDeg;
  const endDeg = startDeg + sweepDeg;

  const tickElements = useMemo(() => {
    const items: Array<{ key: string; x1: number; y1: number; x2: number; y2: number; major: boolean; red: boolean; tx?: number; ty?: number; label?: string }> = [];
    const totalTicks = maxDialK * 2;
    for (let i = 0; i <= totalTicks; i++) {
      const frac = i / totalTicks;
      const deg = startDeg + frac * sweepDeg;
      const rad = (deg * Math.PI) / 180;
      const major = i % 2 === 0;
      const red = frac >= 0.82;
      const outerR = 45;
      const innerR = major ? 38.5 : 41.5;
      const item: (typeof items)[number] = {
        key: `t_${i}`,
        x1: 50 + innerR * Math.cos(rad),
        y1: 50 + innerR * Math.sin(rad),
        x2: 50 + outerR * Math.cos(rad),
        y2: 50 + outerR * Math.sin(rad),
        major,
        red,
      };
      if (major) {
        item.tx = 50 + 31.5 * Math.cos(rad);
        item.ty = 50 + 31.5 * Math.sin(rad);
        item.label = String(i / 2);
      }
      items.push(item);
    }
    return items;
  }, [maxDialK]);

  const nitroArcEnd = 135 + Math.max(0.01, hud.nitro / 100) * 65;

  const playerArrowDeg = -(hud.playerHeading * 180) / Math.PI;
  const gearLabel = hud.gear === -1 ? 'R' : hud.gear === 0 ? 'N' : String(hud.gear);
  const gearRingColor = rpmRatio > 0.88 ? '#ef4444' : rpmRatio > 0.68 ? '#22c55e' : '#f59e0b';

  const updateWheelFromPointer = (clientX: number, clientY: number) => {
    const el = wheelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    let angle = Math.atan2(dx, -dy);
    angle = Math.max(-1.3, Math.min(1.3, angle));
    setWheelAngle(angle);
    onTouchInput({ steer: Math.max(-1, Math.min(1, angle / 1.05)) });
  };

  const resetWheel = () => {
    wheelDragging.current = false;
    setWheelAngle(0);
    onTouchInput({ steer: 0 });
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between px-safe pt-safe pb-safe">
      {/* Top Bar: Position, Lap, Timer, Quick Actions */}
      <div className="flex items-start justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-4 bg-[#0a0c12]/85 border border-white/10 rounded-lg px-3.5 py-2">
          <div>
            <div className="text-[11px] text-white/55 font-medium">Posición</div>
            <div className="font-display text-2xl font-bold leading-none tabular-nums">
              {hud.position}
              <span className="text-sm font-normal text-white/45">/{hud.totalRacers}</span>
            </div>
          </div>
          <div className="h-8 w-px bg-white/10" />
          <div>
            <div className="text-[11px] text-white/55 font-medium">Vuelta</div>
            <div className="font-display text-xl font-semibold leading-none tabular-nums">
              {hud.lap}
              <span className="text-sm font-normal text-white/45">/{hud.totalLaps}</span>
            </div>
          </div>
          <div className="h-8 w-px bg-white/10 hidden sm:block" />
          <div className="hidden sm:block">
            <div className="text-[11px] text-white/55 font-medium">Tiempo</div>
            <div className="font-mono text-lg font-semibold leading-none tabular-nums">
              {formatTime(hud.elapsedSec)}
            </div>
          </div>
          {hud.eliminationTimer !== null && (
            <>
              <div className="h-8 w-px bg-white/10" />
              <div>
                <div className="text-[11px] text-red-400 font-medium">Eliminación</div>
                <div className="font-mono text-lg font-bold leading-none text-red-400 tabular-nums">
                  {hud.eliminationTimer.toFixed(1)}s
                </div>
              </div>
            </>
          )}
        </div>

        {/* Camera & Pause buttons */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={() => onCycleCamera()}
            className="min-h-[44px] px-3 flex items-center gap-1.5 rounded-lg bg-[#0a0c12]/85 border border-white/10 text-xs font-medium text-white hover:bg-white/10 active:scale-95 transition whitespace-nowrap"
            title="Cambiar cámara (C)"
          >
            <Camera className="w-4 h-4 text-amber-400" />
            <span className="hidden sm:inline">{CAMERA_LABEL[settings.cameraMode]}</span>
          </button>
          <button
            onClick={onTogglePause}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg bg-[#0a0c12]/85 border border-white/10 text-white hover:bg-white/10 active:scale-95 transition"
            title="Pausa (P)"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Center subtle cues (Countdown / Wrong Way / Drift / Drag Hint) */}
      <div className="flex flex-col items-center justify-center gap-2">
        {hud.phase === 'countdown' && (
          <div className="font-display text-7xl sm:text-8xl font-bold text-amber-400 tracking-tight drop-shadow-lg tabular-nums">
            {hud.countdownValue > 0 ? hud.countdownValue : '¡YA!'}
          </div>
        )}

        {hud.phase === 'racing' && hud.wrongWay && (
          <div className="bg-red-600/90 text-white font-display text-xl font-bold px-5 py-1.5 rounded-lg">
            Dirección contraria
          </div>
        )}

        {hud.phase === 'racing' && hud.drifting && (
          <div className="text-amber-400 font-display text-lg font-bold tracking-wide">
            Derrape · Recargando nitro
          </div>
        )}

        {hud.phase === 'racing' && (targetTimeSec || targetSpeedKmh) && (
          <div className="bg-[#0a0c12]/80 border border-white/10 rounded-lg px-3.5 py-1 text-xs text-white/80 tabular-nums">
            {targetTimeSec
              ? `Objetivo: ${formatTime(targetTimeSec)}`
              : `Meta de velocidad: ${targetSpeedKmh} km/h · Récord ${hud.topSpeedRecord}`}
          </div>
        )}

        {hud.phase === 'racing' && hud.dragShiftHint !== 'idle' && eventTitle.toLowerCase().includes('drag') && (
          <div className="bg-[#0a0c12]/85 border border-white/10 rounded-lg px-4 py-1.5 text-xs font-medium tabular-nums">
            {hud.dragDistanceMeters}m / {hud.dragTotalMeters}m
            {hud.dragShiftHint === 'perfect' && <span className="ml-3 text-emerald-400 font-bold">Cambio óptimo</span>}
            {hud.dragShiftHint === 'late' && <span className="ml-3 text-red-400 font-bold">Cambia ahora</span>}
          </div>
        )}
      </div>

      {/* Bottom Area: Circular Minimap + Steering (left) | Circular Analog Tachometer + Pedals (right) */}
      <div className="flex items-end justify-between gap-2 sm:gap-4">
        {/* Left Cluster: Circular Minimap + Steering Controls */}
        <div className="flex flex-col md:flex-row items-start md:items-end gap-2.5">
          {hud.minimapPoints.length > 0 && minimapBounds.mapX && (
            <div className="relative w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 rounded-full bg-[#0a0c12]/86 border border-white/20 shadow-lg flex items-center justify-center shrink-0">
              <span className="absolute -top-1 left-1/2 -translate-x-1/2 bg-[#0a0c12] px-1 text-[9px] font-mono font-bold text-white/75 rounded">
                N
              </span>
              <svg viewBox="0 0 100 100" className="w-full h-full">
                <defs>
                  <clipPath id="minimap-clip">
                    <circle cx="50" cy="50" r="46" />
                  </clipPath>
                </defs>
                <g clipPath="url(#minimap-clip)">
                  {/* Subtle radar rings */}
                  <circle cx="50" cy="50" r="24" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="0.8" />
                  <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="0.8" />
                  {/* Route path */}
                  <path
                    d={minimapBounds.path}
                    fill="none"
                    stroke="rgba(56,189,248,0.45)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={minimapBounds.path}
                    fill="none"
                    stroke="rgba(241,245,249,0.8)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Rivals */}
                  {hud.rivals.map((r) =>
                    r.id === 'player' ? null : (
                      <circle
                        key={r.id}
                        cx={minimapBounds.mapX!(r.x)}
                        cy={minimapBounds.mapZ!(r.z)}
                        r={r.isBoss ? 4.4 : 3.2}
                        fill={r.isBoss ? '#ef4444' : '#e2e8f0'}
                        stroke="#0a0c12"
                        strokeWidth="1.2"
                      />
                    ),
                  )}
                  {/* Rotating player arrow */}
                  <g
                    transform={`translate(${minimapBounds.mapX!(hud.playerX).toFixed(1)}, ${minimapBounds.mapZ!(hud.playerZ).toFixed(1)}) rotate(${playerArrowDeg.toFixed(1)})`}
                  >
                    <polygon
                      points="0,-5.8 4.4,4.4 0,2.2 -4.4,4.4"
                      fill="#f59e0b"
                      stroke="#0a0c12"
                      strokeWidth="1.2"
                    />
                  </g>
                </g>
              </svg>
            </div>
          )}

          {/* Touch Steering Controls */}
          <div className="pointer-events-auto flex items-end gap-2">
            {settings.controlMode === 'volante' ? (
              <div
                ref={wheelRef}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  wheelDragging.current = true;
                  updateWheelFromPointer(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (wheelDragging.current) updateWheelFromPointer(e.clientX, e.clientY);
                }}
                onPointerUp={resetWheel}
                onPointerCancel={resetWheel}
                className="w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#0a0c12]/78 border-2 border-white/25 flex items-center justify-center touch-none cursor-grab active:cursor-grabbing"
                style={{ transform: `rotate(${wheelAngle}rad)` }}
              >
                <div className="w-20 h-20 rounded-full border-4 border-white/30 flex items-center justify-center relative">
                  <div className="absolute top-0 w-3 h-3 bg-amber-400 rounded-sm -translate-y-1.5" />
                  <div className="w-full h-1.5 bg-white/30" />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    onTouchInput({ steer: -1 });
                  }}
                  onPointerUp={() => onTouchInput({ steer: 0 })}
                  onPointerCancel={() => onTouchInput({ steer: 0 })}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-[#0a0c12]/80 border border-white/15 flex items-center justify-center text-white active:bg-amber-500 active:text-black transition touch-none"
                  aria-label="Girar izquierda"
                >
                  <ChevronLeft className="w-8 h-8" />
                </button>
                <button
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    onTouchInput({ steer: 1 });
                  }}
                  onPointerUp={() => onTouchInput({ steer: 0 })}
                  onPointerCancel={() => onTouchInput({ steer: 0 })}
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-[#0a0c12]/80 border border-white/15 flex items-center justify-center text-white active:bg-amber-500 active:text-black transition touch-none"
                  aria-label="Girar derecha"
                >
                  <ChevronRight className="w-8 h-8" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Cluster: Circular Analog Tachometer/Speedometer + Pedals */}
        <div className="flex flex-col md:flex-row items-end gap-2.5 sm:gap-3">
          {/* Forza-Style Circular Analog Tachometer & Speedometer */}
          <div className="flex flex-col items-center">
            <div className="relative w-32 h-32 sm:w-40 sm:h-40 md:w-44 md:h-44 rounded-full bg-[#0a0c12]/88 border border-white/15 shadow-xl flex items-center justify-center shrink-0">
              <svg viewBox="0 0 100 100" className="w-full h-full">
                {/* Base RPM track */}
                <path
                  d={describeArc(50, 50, 44.5, startDeg, endDeg)}
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
                {/* Redline track */}
                <path
                  d={describeArc(50, 50, 44.5, redlineStartDeg, endDeg)}
                  fill="none"
                  stroke="rgba(239,68,68,0.8)"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                {/* Active RPM progress sweep */}
                {rpmRatio > 0.02 && (
                  <path
                    d={describeArc(50, 50, 44.5, startDeg, needleDeg)}
                    fill="none"
                    stroke={rpmRatio > 0.82 ? '#ef4444' : '#f59e0b'}
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                )}
                {/* Outer curved Nitro arc (bottom-left flank) */}
                <path
                  d={describeArc(50, 50, 48.2, 135, 200)}
                  fill="none"
                  stroke="rgba(56,189,248,0.18)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                {hud.nitro > 1 && (
                  <path
                    d={describeArc(50, 50, 48.2, 135, nitroArcEnd)}
                    fill="none"
                    stroke={hud.nitroActive ? '#7dd3fc' : '#38bdf8'}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                )}
                {/* Radial ticks & numbers */}
                {tickElements.map((t) => (
                  <g key={t.key}>
                    <line
                      x1={t.x1.toFixed(2)}
                      y1={t.y1.toFixed(2)}
                      x2={t.x2.toFixed(2)}
                      y2={t.y2.toFixed(2)}
                      stroke={t.red ? '#ef4444' : t.major ? '#f8fafc' : 'rgba(255,255,255,0.45)'}
                      strokeWidth={t.major ? 1.5 : 0.9}
                    />
                    {t.major && t.tx !== undefined && t.ty !== undefined && (
                      <text
                        x={t.tx.toFixed(2)}
                        y={(t.ty + 0.5).toFixed(2)}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill={t.red ? '#f87171' : 'rgba(248,250,252,0.85)'}
                        fontSize="6.4"
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight="700"
                      >
                        {t.label}
                      </text>
                    )}
                  </g>
                ))}
                {/* Analog Needle */}
                <g transform={`rotate(${(needleDeg + 90).toFixed(1)} 50 50)`}>
                  <polygon points="48.8,52 51.2,52 50,9.5" fill="#f8fafc" />
                  <circle cx="50" cy="50" r="3.4" fill="#ef4444" stroke="#0a0c12" strokeWidth="1" />
                </g>
              </svg>

              {/* Digital speed & circular gear badge inside dial */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-end pb-3.5 sm:pb-4">
                <div
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#0a0c12] flex items-center justify-center font-display text-sm sm:text-base font-bold leading-none mb-0.5 tabular-nums"
                  style={{ border: `2px solid ${gearRingColor}`, color: gearRingColor }}
                >
                  {gearLabel}
                </div>
                <div className="font-display text-2xl sm:text-3xl font-bold leading-none text-white tabular-nums">
                  {hud.speedKmh}
                </div>
                <div className="text-[8px] sm:text-[9px] font-mono tracking-wider text-white/55">KM/H</div>
              </div>
            </div>
            <div className="mt-1 px-2 py-0.5 rounded bg-[#0a0c12]/80 border border-white/10 text-[10px] font-mono text-white/65 tabular-nums">
              {hud.surfaceLabel} · Daño {hud.damage}%
            </div>
          </div>

          {/* Touch Action Pedals */}
          <div className="pointer-events-auto flex items-end gap-2">
            <div className="flex flex-col gap-2">
              {settings.gearbox === 'manual' && (
                <div className="flex flex-col gap-1.5">
                  <button
                    onPointerDown={() => onTouchInput({ shiftUp: true })}
                    className="min-h-[44px] min-w-[48px] px-2 rounded-lg bg-[#0a0c12]/85 border border-white/15 flex items-center justify-center text-white active:bg-amber-500 active:text-black"
                    aria-label="Subir marcha"
                  >
                    <ChevronUp className="w-5 h-5" />
                  </button>
                  <button
                    onPointerDown={() => onTouchInput({ shiftDown: true })}
                    className="min-h-[44px] min-w-[48px] px-2 rounded-lg bg-[#0a0c12]/85 border border-white/15 flex items-center justify-center text-white active:bg-amber-500 active:text-black"
                    aria-label="Bajar marcha"
                  >
                    <ChevronDown className="w-5 h-5" />
                  </button>
                </div>
              )}
              <button
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  onTouchInput({ nitro: true });
                }}
                onPointerUp={() => onTouchInput({ nitro: false })}
                onPointerCancel={() => onTouchInput({ nitro: false })}
                className={`min-h-[48px] min-w-[54px] px-2 rounded-xl border flex flex-col items-center justify-center text-[11px] font-bold touch-none transition ${
                  hud.nitroActive
                    ? 'bg-sky-400 border-sky-300 text-black'
                    : 'bg-[#0a0c12]/85 border-sky-400/50 text-sky-300 active:bg-sky-400 active:text-black'
                }`}
              >
                <Flame className="w-4 h-4" />
                <span>NOS</span>
              </button>
              <button
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  onTouchInput({ handbrake: true });
                }}
                onPointerUp={() => onTouchInput({ handbrake: false })}
                onPointerCancel={() => onTouchInput({ handbrake: false })}
                className="min-h-[44px] min-w-[54px] px-2 rounded-xl bg-[#0a0c12]/85 border border-white/20 text-[10px] font-bold text-white active:bg-red-500 active:text-white touch-none"
              >
                F. Mano
              </button>
            </div>

            <button
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                onTouchInput({ brake: 1 });
              }}
              onPointerUp={() => onTouchInput({ brake: 0 })}
              onPointerCancel={() => onTouchInput({ brake: 0 })}
              className="w-14 h-20 sm:w-16 sm:h-24 rounded-xl bg-[#0a0c12]/85 border border-red-500/45 text-red-400 font-display text-xs font-bold flex items-center justify-center active:bg-red-600 active:text-white touch-none transition"
            >
              Freno
            </button>

            <button
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                onTouchInput({ throttle: 1 });
              }}
              onPointerUp={() => onTouchInput({ throttle: 0 })}
              onPointerCancel={() => onTouchInput({ throttle: 0 })}
              className="w-16 h-24 sm:w-20 sm:h-28 rounded-xl bg-amber-500/90 border border-amber-300 text-[#0a0b0e] font-display text-sm font-bold flex items-center justify-center active:bg-amber-400 touch-none transition"
            >
              Gas
            </button>
          </div>
        </div>
      </div>

      {/* Pause Overlay */}
      {hud.phase === 'paused' && (
        <div className="pointer-events-auto fixed inset-0 z-30 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#12151d] border border-white/15 rounded-xl p-6 text-center">
            <h2 className="font-display text-2xl font-bold mb-1">Carrera en Pausa</h2>
            <p className="text-sm text-white/60 mb-6">{eventTitle}</p>
            <div className="flex flex-col gap-2.5">
              <button
                onClick={onTogglePause}
                className="min-h-[48px] w-full rounded-lg bg-amber-500 text-[#0a0b0e] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-amber-400 transition"
              >
                <Play className="w-4 h-4" />
                Reanudar
              </button>
              <button
                onClick={onRestart}
                className="min-h-[48px] w-full rounded-lg bg-white/10 text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-white/15 transition"
              >
                <RotateCcw className="w-4 h-4" />
                Reiniciar carrera
              </button>
              <button
                onClick={onExit}
                className="min-h-[48px] w-full rounded-lg border border-white/15 text-white/80 font-medium text-sm hover:bg-white/10 transition"
              >
                Volver al garaje
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Results Overlay */}
      {hud.phase === 'finished' && hud.result && (
        <div className="pointer-events-auto fixed inset-0 z-30 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#12151d] border border-white/15 rounded-xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                  hud.result.won ? 'bg-amber-500 text-[#0a0b0e]' : 'bg-white/10 text-white/75'
                }`}
              >
                <Trophy className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold leading-tight">
                  {hud.result.eliminated
                    ? 'Eliminado'
                    : hud.result.won
                      ? 'Victoria'
                      : `Finalizaste ${hud.result.position}.º`}
                </h2>
                <p className="text-xs text-white/60">
                  {hud.result.eventTitle} · {formatTime(hud.result.elapsedSec)} · Máx. {hud.result.topSpeedKmh} km/h
                </p>
              </div>
            </div>

            {hud.result.bossDefeatedName && (
              <div className="mb-3 rounded-lg bg-amber-500/15 border border-amber-500/35 px-3.5 py-2 text-sm text-amber-300 font-medium">
                Líder derrotado: {hud.result.bossDefeatedName}
              </div>
            )}
            {hud.result.unlockedCarName && (
              <div className="mb-3 rounded-lg bg-emerald-500/15 border border-emerald-500/35 px-3.5 py-2 text-sm text-emerald-300 font-medium">
                Nuevo vehículo desbloqueado: {hud.result.unlockedCarName}
              </div>
            )}

            <div className="space-y-1.5 text-sm border-t border-b border-white/10 py-3.5 my-4">
              <div className="flex justify-between">
                <span className="text-white/65">Premio por posición ({hud.result.position}.º)</span>
                <span className="font-mono tabular-nums">{formatCash(hud.result.positionCash)}</span>
              </div>
              {hud.result.winBonusCash > 0 && (
                <div className="flex justify-between">
                  <span className="text-white/65">Bonificación de victoria</span>
                  <span className="font-mono tabular-nums text-amber-400">+{formatCash(hud.result.winBonusCash)}</span>
                </div>
              )}
              {hud.result.cleanBonusCash > 0 && (
                <div className="flex justify-between">
                  <span className="text-white/65">Conducción limpia</span>
                  <span className="font-mono tabular-nums text-emerald-400">+{formatCash(hud.result.cleanBonusCash)}</span>
                </div>
              )}
              {hud.result.driftBonusCash > 0 && (
                <div className="flex justify-between">
                  <span className="text-white/65">Bonificación por derrape</span>
                  <span className="font-mono tabular-nums text-emerald-400">+{formatCash(hud.result.driftBonusCash)}</span>
                </div>
              )}
              {hud.result.bossBonusCash > 0 && (
                <div className="flex justify-between">
                  <span className="text-white/65">Recompensa de líder</span>
                  <span className="font-mono tabular-nums text-amber-400">+{formatCash(hud.result.bossBonusCash)}</span>
                </div>
              )}
              {hud.result.championshipBonusCash > 0 && (
                <div className="flex justify-between">
                  <span className="text-white/65">Premio de campeonato</span>
                  <span className="font-mono tabular-nums text-amber-400">+{formatCash(hud.result.championshipBonusCash)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-white/10 font-semibold text-base">
                <span>Total ganado</span>
                <span className="font-mono text-amber-400 tabular-nums">{formatCash(hud.result.totalCash)}</span>
              </div>
              <div className="flex justify-between text-xs text-white/65">
                <span>Reputación obtenida</span>
                <span className="font-mono tabular-nums">
                  +{hud.result.repEarned} REP{hud.result.leveledUp ? ` · ¡Nivel ${hud.result.newLevel}!` : ''}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={onRestart}
                className="min-h-[48px] rounded-lg bg-white/10 text-white font-semibold text-sm hover:bg-white/15 transition"
              >
                Repetir
              </button>
              <button
                onClick={onExit}
                className="min-h-[48px] rounded-lg bg-amber-500 text-[#0a0b0e] font-semibold text-sm hover:bg-amber-400 transition"
              >
                Continuar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
