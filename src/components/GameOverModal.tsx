import React from 'react';
import { Award, Play, Rocket, Trophy } from 'lucide-react';
import { ACHIEVEMENTS } from '../data/achievements';
import { SHIP_MAP } from '../data/ships';
import { RunSummary } from '../types/game';
import { ShipPreviewCanvas } from './ShipPreviewCanvas';

interface GameOverModalProps {
  summary: RunSummary;
  onPlayAgain: () => void;
  onOpenHangar: () => void;
  onBackToMenu: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  summary,
  onPlayAgain,
  onOpenHangar,
  onBackToMenu,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060913]/85 p-4 backdrop-blur-md">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#0D1322] p-6 shadow-2xl">
        <div className="text-center">
          <div className="text-xs font-medium text-rose-400">
            {summary.isNewHighScore ? 'Nuevo Récord Galáctico' : 'Misión Finalizada'} ·{' '}
            {summary.difficulty === 'nightmare'
              ? 'Pesadilla'
              : summary.difficulty === 'hard'
              ? 'Difícil'
              : 'Estándar'}
          </div>
          <h2 className="mt-1 font-display text-3xl font-extrabold text-white">
            Fin del Combate
          </h2>
        </div>

        {/* Metrics Grid */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3 text-center">
            <div className="text-[11px] text-slate-400">Puntos</div>
            <div className="mt-0.5 font-mono-num text-lg font-bold text-white">
              {summary.score.toLocaleString('es-ES')}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3 text-center">
            <div className="text-[11px] text-slate-400">Oleada</div>
            <div className="mt-0.5 font-mono-num text-lg font-bold text-amber-400">
              {summary.wave}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3 text-center">
            <div className="text-[11px] text-slate-400">Bajas · Esquivas</div>
            <div className="mt-0.5 font-mono-num text-lg font-bold text-sky-400">
              {summary.kills} · {summary.grazes}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3 text-center">
            <div className="text-[11px] text-slate-400">Créditos</div>
            <div className="mt-0.5 font-mono-num text-lg font-bold text-emerald-400">
              +{summary.creditsEarned}
            </div>
          </div>
        </div>

        {/* Newly Unlocked Ships */}
        {summary.newlyUnlockedShips.length > 0 && (
          <div className="mt-5 rounded-xl border border-amber-400/35 bg-amber-500/10 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-amber-300">
              <Rocket className="h-4 w-4" />
              <span>Naves desbloqueadas en esta misión</span>
            </div>
            <div className="flex flex-wrap gap-3">
              {summary.newlyUnlockedShips.map((id) => {
                const ship = SHIP_MAP[id];
                return (
                  <div key={id} className="flex items-center gap-2.5">
                    <ShipPreviewCanvas shipId={id} size={42} scale={0.65} animated={false} />
                    <div>
                      <div className="text-sm font-semibold text-white">{ship.name}</div>
                      <div className="text-[11px] text-amber-200/80">{ship.role}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Newly Unlocked Achievements */}
        {summary.newlyUnlockedAchievements.length > 0 && (
          <div className="mt-4 rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <Trophy className="h-4 w-4" />
              <span>Logros completados</span>
            </div>
            <ul className="space-y-1.5">
              {summary.newlyUnlockedAchievements.map((achId) => {
                const ach = ACHIEVEMENTS.find((a) => a.id === achId);
                if (!ach) return null;
                return (
                  <li
                    key={achId}
                    className="flex items-center justify-between text-xs text-slate-200"
                  >
                    <span className="flex items-center gap-1.5 font-medium">
                      <Award className="h-3.5 w-3.5 text-emerald-400" />
                      {ach.title}
                    </span>
                    <span className="font-mono-num text-amber-300">+{ach.rewardCredits} CR</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Actions */}
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
          >
            <Play className="h-4 w-4 fill-current" />
            Jugar de Nuevo
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenHangar}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
            >
              <Rocket className="h-4 w-4 text-sky-400" />
              Hangar
            </button>
            <button
              type="button"
              onClick={onBackToMenu}
              className="flex min-h-[44px] items-center justify-center rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 transition-colors"
            >
              Menú Principal
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
