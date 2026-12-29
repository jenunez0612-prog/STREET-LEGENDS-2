import React, { useState } from 'react';
import { Award, CheckCircle2, Lock, Play, X } from 'lucide-react';
import {
  BOSSES,
  CAREER_OBJECTIVES,
  formatCash,
  formatTime,
  getTrackById,
  RACE_EVENTS,
} from '../game/data';
import { CareerSave, RaceEvent, RaceMode } from '../game/types';

interface EventsPanelProps {
  save: CareerSave;
  playerPI: number;
  onStartEvent: (event: RaceEvent) => void;
  onClaimObjective: (objectiveId: string) => void;
  onClose: () => void;
}

const MODE_LABELS: Record<RaceMode, string> = {
  circuito: 'Circuito',
  callejera: 'Callejera',
  velocidad: 'Velocidad Máxima',
  drag: 'Drag Race',
  contrarreloj: 'Contrarreloj',
  eliminacion: 'Eliminación',
  lider: 'Líder',
  especial: 'Especial',
};

export const EventsPanel: React.FC<EventsPanelProps> = ({
  save,
  playerPI,
  onStartEvent,
  onClaimObjective,
  onClose,
}) => {
  const [section, setSection] = useState<'carreras' | 'lideres' | 'objetivos'>('carreras');
  const [modeFilter, setModeFilter] = useState<'todos' | RaceMode>('todos');

  const filteredEvents =
    modeFilter === 'todos' ? RACE_EVENTS : RACE_EVENTS.filter((e) => e.mode === modeFilter);

  const getObjectiveProgress = (key: string): number => {
    switch (key) {
      case 'wins': return save.stats.wins;
      case 'races': return save.stats.races;
      case 'upgrades': return save.stats.upgrades;
      case 'cars': return save.ownedCars.length;
      case 'bosses': return save.defeatedBosses.length;
      case 'cleanRaces': return save.stats.cleanRaces;
      case 'topSpeed': return save.stats.topSpeedKmh;
      default: return 0;
    }
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-30 bg-[#080a0f]/88 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-5xl max-h-[88vh] bg-[#10131b] border border-white/15 rounded-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2 overflow-x-auto">
            {([
              { id: 'carreras', label: 'Eventos y modos' },
              { id: 'lideres', label: 'Líderes de la ciudad' },
              { id: 'objetivos', label: 'Objetivos' },
            ] as const).map((t) => (
              <button
                key={t.id}
                onClick={() => setSection(t.id)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition ${
                  section === t.id
                    ? 'bg-amber-500 text-[#0a0b0e]'
                    : 'text-white/65 hover:text-white hover:bg-white/5'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/80 shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto custom-scroll flex-1">
          {section === 'carreras' && (
            <>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-3 mb-3 border-b border-white/10">
                {(['todos', 'callejera', 'circuito', 'drag', 'contrarreloj', 'velocidad', 'eliminacion', 'lider', 'especial'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setModeFilter(m)}
                    className={`min-h-[34px] px-3 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition ${
                      modeFilter === m
                        ? 'bg-white/15 text-white'
                        : 'text-white/55 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {m === 'todos' ? 'Todos' : MODE_LABELS[m]}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredEvents.map((ev) => {
                  const track = getTrackById(ev.trackId);
                  const locked = save.rep < ev.unlockRep;
                  const completed = save.completedEvents.includes(ev.id);
                  const bestTime = save.bestTimes[ev.id];
                  return (
                    <div
                      key={ev.id}
                      className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                        locked
                          ? 'bg-white/[0.02] border-white/8 opacity-70'
                          : ev.mode === 'lider'
                            ? 'bg-amber-500/[0.07] border-amber-500/35'
                            : 'bg-white/[0.04] border-white/10'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between text-[11px] text-white/55 mb-1">
                          <span>{MODE_LABELS[ev.mode]} · {track.district}</span>
                          {completed && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                          {locked && <Lock className="w-3.5 h-3.5 text-white/45" />}
                        </div>
                        <h3 className="font-display text-lg font-bold leading-snug">{ev.title}</h3>
                        <p className="text-xs text-white/60 mt-1">{ev.subtitle}</p>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-white/55 mt-3 tabular-nums">
                          <span>{track.name}</span>
                          <span>·</span>
                          <span>{ev.laps} {ev.laps === 1 ? 'tramo' : 'vueltas'}</span>
                          <span>·</span>
                          <span className={playerPI >= ev.recommendedPI ? 'text-emerald-400' : 'text-amber-400'}>
                            IP rec. {ev.recommendedPI}
                          </span>
                          <span>·</span>
                          <span>{ev.timeOfDay === 'dia' ? 'Día' : ev.timeOfDay === 'atardecer' ? 'Atardecer' : 'Noche'}</span>
                          {ev.weather === 'lluvia' && (
                            <>
                              <span>·</span>
                              <span className="text-sky-300">Lluvia</span>
                            </>
                          )}
                        </div>
                        {bestTime !== undefined && (
                          <div className="text-[11px] text-white/55 mt-1 font-mono tabular-nums">
                            Mejor tiempo: {formatTime(bestTime)}
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                        <div className="text-xs tabular-nums">
                          <span className="font-mono font-bold text-amber-400">{formatCash(ev.rewardCash)}</span>
                          <span className="text-white/50 ml-1.5">+{ev.rewardRep} REP</span>
                        </div>
                        <button
                          onClick={() => !locked && onStartEvent(ev)}
                          disabled={locked}
                          className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition ${
                            locked
                              ? 'bg-white/10 text-white/40 cursor-not-allowed'
                              : 'bg-amber-500 text-[#0a0b0e] hover:bg-amber-400'
                          }`}
                        >
                          {locked ? `${ev.unlockRep} REP` : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-current" />
                              Correr
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {section === 'lideres' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {BOSSES.map((boss) => {
                const defeated = save.defeatedBosses.includes(boss.id);
                const event = RACE_EVENTS.find((e) => e.bossId === boss.id);
                const locked = event ? save.rep < event.unlockRep : false;
                return (
                  <div
                    key={boss.id}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                      defeated
                        ? 'bg-emerald-500/[0.06] border-emerald-500/35'
                        : 'bg-white/[0.04] border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs text-white/55 mb-1">
                        <span>{boss.territory} · {boss.carClass}</span>
                        <span className={defeated ? 'text-emerald-400 font-semibold' : 'text-amber-400'}>
                          {defeated ? 'Derrotado' : 'Activo'}
                        </span>
                      </div>
                      <h3 className="font-display text-xl font-bold">
                        {boss.name} <span className="text-amber-400">"{boss.alias}"</span>
                      </h3>
                      <p className="text-xs text-white/65 italic mt-1.5">«{boss.quote}»</p>
                    </div>
                    <div className="flex items-center justify-between pt-2.5 border-t border-white/10">
                      <div className="text-xs tabular-nums">
                        <span className="font-mono font-bold text-amber-400">{formatCash(boss.rewardCash)}</span>
                        <span className="text-white/55 ml-2">+{boss.rewardRep} REP</span>
                      </div>
                      {event && (
                        <button
                          onClick={() => !locked && onStartEvent(event)}
                          disabled={locked}
                          className={`min-h-[40px] px-4 rounded-lg text-xs font-bold transition ${
                            locked
                              ? 'bg-white/10 text-white/40 cursor-not-allowed'
                              : 'bg-amber-500 text-[#0a0b0e] hover:bg-amber-400'
                          }`}
                        >
                          {locked ? `Requiere ${event.unlockRep} REP` : defeated ? 'Revancha' : 'Desafiar'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {section === 'objetivos' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {CAREER_OBJECTIVES.map((obj) => {
                const current = getObjectiveProgress(obj.progressKey);
                const done = current >= obj.target;
                const claimed = save.claimedObjectives.includes(obj.id);
                const pct = Math.min(100, Math.round((current / obj.target) * 100));
                return (
                  <div
                    key={obj.id}
                    className="rounded-xl border border-white/10 bg-white/[0.04] p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-base font-bold flex items-center gap-2">
                          <Award className={`w-4 h-4 ${done ? 'text-amber-400' : 'text-white/40'}`} />
                          {obj.title}
                        </h3>
                        <span className="text-xs font-mono text-white/60 tabular-nums">
                          {Math.min(current, obj.target)}/{obj.target}
                        </span>
                      </div>
                      <p className="text-xs text-white/60 mt-1">{obj.description}</p>
                      <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden mt-2.5">
                        <div className="h-full bg-amber-400 transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-white/10">
                      <span className="text-xs font-mono text-amber-400 tabular-nums">
                        {formatCash(obj.rewardCash)} · +{obj.rewardRep} REP
                      </span>
                      <button
                        disabled={!done || claimed}
                        onClick={() => onClaimObjective(obj.id)}
                        className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold transition ${
                          claimed
                            ? 'bg-emerald-500/20 text-emerald-300 cursor-default'
                            : done
                              ? 'bg-amber-500 text-[#0a0b0e] hover:bg-amber-400'
                              : 'bg-white/10 text-white/40 cursor-not-allowed'
                        }`}
                      >
                        {claimed ? 'Reclamado' : done ? 'Reclamar' : 'En progreso'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
