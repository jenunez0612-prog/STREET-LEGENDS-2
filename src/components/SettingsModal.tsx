import React from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { CameraMode, ControlMode, GameSettings, GearboxMode, GraphicsQuality, TimeOfDay, WeatherType } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onResetCareer: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onResetCareer,
  onClose,
}) => {
  return (
    <div className="pointer-events-auto fixed inset-0 z-40 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#12151d] border border-white/15 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <h2 className="font-display text-xl font-bold">Ajustes</h2>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/80"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm max-h-[75vh] overflow-y-auto custom-scroll">
          <div>
            <div className="text-xs text-white/60 mb-1.5">Tipo de dirección móvil</div>
            <div className="grid grid-cols-2 gap-2">
              {([
                { id: 'botones', label: 'Botones táctiles' },
                { id: 'volante', label: 'Volante virtual' },
              ] as Array<{ id: ControlMode; label: string }>).map((m) => (
                <button
                  key={m.id}
                  onClick={() => onChange({ controlMode: m.id })}
                  className={`min-h-[42px] rounded-lg border text-xs font-semibold transition ${
                    settings.controlMode === m.id
                      ? 'bg-amber-500 border-amber-400 text-[#0a0b0e]'
                      : 'bg-white/5 border-white/10 text-white/80 hover:bg-white/10'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs text-white/60 mb-1.5">
              <span>Sensibilidad de dirección</span>
              <span className="font-mono text-white tabular-nums">{settings.steeringSensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.5}
              step={0.1}
              value={settings.steeringSensitivity}
              onChange={(e) => onChange({ steeringSensitivity: Number(e.target.value) })}
              className="w-full accent-amber-500"
            />
          </div>

          <div>
            <div className="text-xs text-white/60 mb-1.5">Transmisión</div>
            <div className="grid grid-cols-2 gap-2">
              {([
                { id: 'auto', label: 'Automática' },
                { id: 'manual', label: 'Manual (Q/E o botones)' },
              ] as Array<{ id: GearboxMode; label: string }>).map((g) => (
                <button
                  key={g.id}
                  onClick={() => onChange({ gearbox: g.id })}
                  className={`min-h-[42px] rounded-lg border text-xs font-semibold transition ${
                    settings.gearbox === g.id
                      ? 'bg-amber-500 border-amber-400 text-[#0a0b0e]'
                      : 'bg-white/5 border-white/10 text-white/80 hover:bg-white/10'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs text-white/60 mb-1.5">Cámara predeterminada</div>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'chase', label: '3.ª Persona' },
                { id: 'hood', label: 'Capó' },
                { id: 'cockpit', label: 'Cabina' },
              ] as Array<{ id: CameraMode; label: string }>).map((c) => (
                <button
                  key={c.id}
                  onClick={() => onChange({ cameraMode: c.id })}
                  className={`min-h-[40px] rounded-lg border text-xs font-semibold transition ${
                    settings.cameraMode === c.id
                      ? 'bg-amber-500 border-amber-400 text-[#0a0b0e]'
                      : 'bg-white/5 border-white/10 text-white/80 hover:bg-white/10'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs text-white/60 mb-1.5">Calidad gráfica</div>
            <div className="grid grid-cols-3 gap-2">
              {(['baja', 'media', 'alta'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  onClick={() => onChange({ graphicsQuality: q })}
                  className={`min-h-[40px] rounded-lg border text-xs font-semibold capitalize transition ${
                    settings.graphicsQuality === q
                      ? 'bg-amber-500 border-amber-400 text-[#0a0b0e]'
                      : 'bg-white/5 border-white/10 text-white/80 hover:bg-white/10'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onChange({ motionBlur: !settings.motionBlur })}
              className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold transition ${
                settings.motionBlur
                  ? 'bg-amber-500/20 border-amber-400/70 text-amber-300'
                  : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'
              }`}
            >
              Desenfoque: {settings.motionBlur ? 'Sí' : 'No'}
            </button>
            <button
              onClick={() => onChange({ volumetricFog: !settings.volumetricFog })}
              className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold transition ${
                settings.volumetricFog
                  ? 'bg-amber-500/20 border-amber-400/70 text-amber-300'
                  : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'
              }`}
            >
              Niebla volumétrica: {settings.volumetricFog ? 'Sí' : 'No'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-xs text-white/60 mb-1.5">Ciclo día / noche</div>
              <select
                value={settings.timeOverride}
                onChange={(e) => onChange({ timeOverride: e.target.value as TimeOfDay | 'auto' })}
                className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#1a1f2b] border border-white/15 text-xs text-white"
              >
                <option value="auto">Según evento</option>
                <option value="dia">Día</option>
                <option value="atardecer">Atardecer</option>
                <option value="noche">Noche</option>
              </select>
            </div>
            <div>
              <div className="text-xs text-white/60 mb-1.5">Clima</div>
              <select
                value={settings.weatherOverride}
                onChange={(e) => onChange({ weatherOverride: e.target.value as WeatherType | 'auto' })}
                className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#1a1f2b] border border-white/15 text-xs text-white"
              >
                <option value="auto">Según evento</option>
                <option value="despejado">Despejado</option>
                <option value="lluvia">Lluvia</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-2 border-t border-white/10">
            <button
              onClick={() => onChange({ soundEnabled: !settings.soundEnabled })}
              className="min-h-[40px] px-3 rounded-lg bg-white/5 border border-white/10 text-xs font-medium flex items-center gap-2 hover:bg-white/10"
            >
              {settings.soundEnabled ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4 text-white/45" />}
              {settings.soundEnabled ? 'Sonido activado' : 'Silenciado'}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.engineVolume}
              onChange={(e) => onChange({ engineVolume: Number(e.target.value) })}
              className="flex-1 accent-amber-500"
              aria-label="Volumen"
            />
          </div>

          <PWAInstallButton />

          <div className="pt-3 border-t border-white/10 flex items-center justify-between">
            <span className="text-xs text-white/50">Guardado automático en este dispositivo</span>
            <button
              onClick={onResetCareer}
              className="min-h-[38px] px-3 rounded-lg border border-red-500/40 text-xs font-semibold text-red-400 hover:bg-red-500/15 transition"
            >
              Reiniciar progreso
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
