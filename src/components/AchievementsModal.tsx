import React, { useState } from 'react';
import { Award, CheckCircle2, Lock, X } from 'lucide-react';
import { ACHIEVEMENTS } from '../data/achievements';
import { AchievementDef, PlayerProgress } from '../types/game';

interface AchievementsModalProps {
  progress: PlayerProgress;
  onClose: () => void;
}

type CategoryFilter = 'Todos' | AchievementDef['category'];

const CATEGORIES: CategoryFilter[] = ['Todos', 'Combate', 'Supervivencia', 'Flota', 'Maestría'];

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  progress,
  onClose,
}) => {
  const [filter, setFilter] = useState<CategoryFilter>('Todos');

  const unlockedCount = progress.unlockedAchievements.length;
  const filtered =
    filter === 'Todos'
      ? ACHIEVEMENTS
      : ACHIEVEMENTS.filter((a) => a.category === filter);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060913]/85 p-3 sm:p-6 backdrop-blur-md">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0D1322] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              Logros de Campaña
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              <span className="font-mono-num text-emerald-400">{unlockedCount}</span> de{' '}
              <span className="font-mono-num">{ACHIEVEMENTS.length}</span> completados ·
              Cada logro otorga Créditos Estelares para desbloquear naves
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar logros"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-white/10 bg-[#0A0F1C] px-5 py-3 sm:px-6">
          {CATEGORIES.map((cat) => {
            const active = filter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Achievements List */}
        <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-4 sm:grid-cols-2 sm:p-6">
          {filtered.map((ach) => {
            const unlocked = progress.unlockedAchievements.includes(ach.id);
            const current = ach.getProgress(progress);
            const pct = Math.min(100, Math.round((current / ach.target) * 100));

            return (
              <div
                key={ach.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition-colors ${
                  unlocked
                    ? 'border-emerald-500/35 bg-emerald-950/20'
                    : 'border-white/10 bg-slate-900/55'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          unlocked
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {unlocked ? (
                          <CheckCircle2 className="h-5 w-5" />
                        ) : (
                          <Lock className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display text-base font-semibold text-white truncate">
                          {ach.title}
                        </h3>
                        <div className="text-xs text-slate-400">
                          {ach.category} ·{' '}
                          <span className="font-mono-num text-amber-400">
                            +{ach.rewardCredits} CR
                          </span>
                        </div>
                      </div>
                    </div>
                    {unlocked && (
                      <Award className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                    )}
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                    {ach.description}
                  </p>
                </div>

                {/* Progress Bar */}
                <div className="mt-4">
                  <div className="mb-1 flex items-center justify-between text-[11px] font-mono-num">
                    <span className={unlocked ? 'text-emerald-300' : 'text-slate-400'}>
                      {unlocked ? 'Completado' : 'En progreso'}
                    </span>
                    <span className="text-slate-300">
                      {current.toLocaleString('es-ES')} / {ach.target.toLocaleString('es-ES')}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full transition-all duration-300 ${
                        unlocked ? 'bg-emerald-400' : 'bg-sky-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
