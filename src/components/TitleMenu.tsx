import React from 'react';
import { Award, Play, Rocket, Smartphone, Monitor, Volume2, VolumeX } from 'lucide-react';
import { ACHIEVEMENTS } from '../data/achievements';
import { SHIP_MAP, SHIPS } from '../data/ships';
import { Difficulty, PlayerProgress } from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';
import { ShipPreviewCanvas } from './ShipPreviewCanvas';

interface TitleMenuProps {
  progress: PlayerProgress;
  onStartGame: () => void;
  onOpenHangar: () => void;
  onOpenAchievements: () => void;
  onToggleMute: () => void;
  onSelectDifficulty: (difficulty: Difficulty) => void;
}

const DIFFICULTY_OPTIONS: Array<{
  id: Difficulty;
  label: string;
  mult: string;
}> = [
  { id: 'standard', label: 'Estándar', mult: 'x1.0' },
  { id: 'hard', label: 'Difícil', mult: 'x1.35' },
  { id: 'nightmare', label: 'Pesadilla', mult: 'x1.75' },
];

export const TitleMenu: React.FC<TitleMenuProps> = ({
  progress,
  onStartGame,
  onOpenHangar,
  onOpenAchievements,
  onToggleMute,
  onSelectDifficulty,
}) => {
  const activeShip = SHIP_MAP[progress.selectedShip];

  return (
    <div className="relative min-h-screen w-full overflow-y-auto bg-[#060913] text-slate-100">
      {/* Subtle Starfield Ambient Backdrop */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 70% 25%, rgba(56, 189, 248, 0.12), transparent 50%), radial-gradient(circle at 20% 80%, rgba(245, 158, 11, 0.08), transparent 45%)',
        }}
      />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col justify-between px-4 py-5 sm:px-8 sm:py-8">
        {/* Clean 3-Zone Top Bar */}
        <header className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
          <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            Vanguardia Estelar
          </span>

          <div className="flex items-center gap-4 text-xs sm:text-sm text-slate-300 font-mono-num">
            <span>{progress.credits.toLocaleString('es-ES')} CR</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="hidden sm:inline">
              Récord {progress.highScore.toLocaleString('es-ES')}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={progress.muted ? 'Activar sonido' : 'Silenciar sonido'}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-slate-900/80 text-slate-200 hover:bg-slate-800 transition-colors shrink-0"
          >
            {progress.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
        </header>

        {/* Main Hero Split */}
        <main className="my-auto grid grid-cols-1 items-center gap-8 py-6 lg:grid-cols-12 lg:gap-10">
          {/* Left: Title, Primary CTA & Secondary Navigation */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3">
              <p className="text-xs sm:text-sm font-medium text-sky-400">
                Combate Espacial Arcade · PC y Móvil
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.06] [text-wrap:balance]">
                Domina el sector y desbloquea toda la flota
              </h1>
              <p className="max-w-xl text-sm sm:text-base leading-relaxed text-slate-300">
                Elige tu nave en el hangar antes de despegar, roza disparos enemigos para sumar puntos extra, recoge el núcleo ★ para transformarte en la Valkiria Omega y completa logros para desbloquear toda la flota.
              </p>
            </div>

            {/* Difficulty Selector */}
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-400">Nivel de amenaza</div>
              <div className="inline-flex w-full sm:w-auto items-center gap-1 rounded-xl border border-white/10 bg-[#0D1322] p-1">
                {DIFFICULTY_OPTIONS.map((opt) => {
                  const active = progress.difficulty === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectDifficulty(opt.id)}
                      className={`flex-1 sm:flex-initial min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? opt.id === 'nightmare'
                            ? 'bg-rose-500 text-white font-semibold'
                            : 'bg-amber-500 text-slate-950 font-semibold'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`}
                    >
                      {opt.label} · <span className="font-mono-num">{opt.mult}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary & Secondary Actions */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={onStartGame}
                className="flex min-h-[52px] items-center justify-center gap-2.5 rounded-xl bg-amber-500 px-7 py-3.5 text-base font-bold text-slate-950 shadow-lg shadow-amber-500/20 hover:bg-amber-400 active:scale-[0.99] transition-all whitespace-nowrap"
              >
                <Play className="h-5 w-5 fill-current" />
                Despegar Ahora
              </button>

              <div className="grid grid-cols-2 gap-3 sm:flex">
                <button
                  type="button"
                  onClick={onOpenHangar}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-900/90 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <Rocket className="h-4 w-4 text-sky-400" />
                  Elegir Nave ({progress.unlockedShips.length}/{SHIPS.length})
                </button>

                <button
                  type="button"
                  onClick={onOpenAchievements}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-900/90 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  <Award className="h-4 w-4 text-emerald-400" />
                  Logros ({progress.unlockedAchievements.length}/{ACHIEVEMENTS.length})
                </button>
              </div>
              <PWAInstallButton />
            </div>

            {/* Compact Lifetime Metrics Strip */}
            <div className="grid grid-cols-3 gap-4 border-t border-white/10 pt-5">
              <div>
                <div className="text-xs text-slate-400">Mejor Puntuación</div>
                <div className="font-mono-num text-lg sm:text-2xl font-bold text-white">
                  {progress.highScore.toLocaleString('es-ES')}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Mejor Oleada</div>
                <div className="font-mono-num text-lg sm:text-2xl font-bold text-amber-400">
                  {progress.bestWave}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Enemigos Abatidos</div>
                <div className="font-mono-num text-lg sm:text-2xl font-bold text-sky-400">
                  {progress.totalKills.toLocaleString('es-ES')}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Active Ship Showcase & Controls Guide */}
          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-2xl border border-white/10 bg-[#0D1322] p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-sky-400">
                    Nave lista para combate
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white">
                    {activeShip.name}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {activeShip.role} · Especial: {activeShip.specialName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenHangar}
                  className="min-h-[40px] rounded-lg border border-white/10 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
                >
                  Cambiar
                </button>
              </div>

              <div className="my-5 flex items-center justify-center rounded-xl border border-white/5 bg-[#060913] py-6">
                <ShipPreviewCanvas shipId={activeShip.id} size={136} scale={1.85} />
              </div>

              <p className="text-xs sm:text-sm leading-relaxed text-slate-300">
                {activeShip.description}
              </p>

              {/* Controls Summary for PC & Mobile */}
              <div className="mt-5 grid grid-cols-1 gap-3 border-t border-white/10 pt-4 sm:grid-cols-2">
                <div className="flex items-start gap-2.5">
                  <Monitor className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                  <div className="text-xs text-slate-300 leading-relaxed">
                    <span className="font-semibold text-white block">Controles PC</span>
                    WASD / Flechas para mover · Espacio dispara · Shift activa la habilidad especial
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <div className="text-xs text-slate-300 leading-relaxed">
                    <span className="font-semibold text-white block">Controles Móvil</span>
                    Desliza el dedo para pilotar · Autodisparo activo · Botón inferior para activar tu Especial
                  </div>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};
