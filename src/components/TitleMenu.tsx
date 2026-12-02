import React, { useState } from 'react';
import { Award, HelpCircle, Play, Rocket, SlidersHorizontal, Smartphone, Monitor, X } from 'lucide-react';
import { ACHIEVEMENTS } from '../data/achievements';
import { SHIP_MAP, SHIPS } from '../data/ships';
import { PlayerProgress } from '../types/game';
import { PWAInstallButton } from './PWAInstallButton';
import { SettingsSwitches } from './SettingsSwitches';
import { ShipPreviewCanvas } from './ShipPreviewCanvas';

interface TitleMenuProps {
  progress: PlayerProgress;
  onStartGame: () => void;
  onStartTutorial: () => void;
  onOpenHangar: () => void;
  onOpenAchievements: () => void;
  onToggleMute: () => void;
  onToggleMusicMute: () => void;
  onChangeVolume: (volume: number) => void;
  onToggleVibration: () => void;
}

export const TitleMenu: React.FC<TitleMenuProps> = ({
  progress,
  onStartGame,
  onStartTutorial,
  onOpenHangar,
  onOpenAchievements,
  onToggleMute,
  onToggleMusicMute,
  onChangeVolume,
  onToggleVibration,
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const activeShip = SHIP_MAP[progress.selectedShip];

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden bg-[#060913] text-slate-100">
      {/* Subtle Starfield Ambient Backdrop */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 28%, rgba(56, 189, 248, 0.14), transparent 52%), radial-gradient(circle at 20% 85%, rgba(245, 158, 11, 0.09), transparent 46%)',
        }}
      />

      <div className="relative mx-auto flex min-h-[100dvh] max-w-6xl flex-col justify-between px-4 pt-[max(2.75rem,calc(env(safe-area-inset-top,0px)+1rem))] pb-[max(1rem,calc(env(safe-area-inset-bottom,0px)+0.75rem))] sm:px-8 sm:py-7">
        {/* Compact 3-Zone Top Bar */}
        <header className="flex items-center justify-between gap-3 border-b border-white/10 pb-3 sm:pb-4">
          <span className="font-display text-base sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            Vanguardia Estelar
          </span>

          <div className="flex items-center gap-3 text-xs sm:text-sm text-slate-300 font-mono-num">
            <span className="text-amber-300 font-semibold">
              {progress.credits.toLocaleString('es-ES')} CR
            </span>
            <span className="hidden sm:inline text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="hidden sm:inline">
              Récord {progress.highScore.toLocaleString('es-ES')}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onStartTutorial}
              aria-label="Ver tutorial"
              title="Ver tutorial"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
            >
              <HelpCircle className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              aria-label="Ajustes de sonido y vibración"
              title="Ajustes de sonido y vibración"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-slate-900/80 text-slate-200 hover:bg-slate-800 transition-colors"
            >
              <SlidersHorizontal className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Main Lobby: Ship Showcase Front-and-Center on Mobile, 2-Column Command View on Desktop */}
        <main className="my-auto flex flex-1 flex-col justify-between gap-4 py-3 sm:py-6 lg:grid lg:flex-initial lg:grid-cols-12 lg:items-center lg:gap-10">
          {/* Ship Hangar Bay Showcase (Top/Center on Mobile, Right Column on Desktop) */}
          <div className="order-1 lg:order-2 lg:col-span-6 my-auto">
            <div className="rounded-2xl border border-white/10 bg-[#0D1322]/90 p-4 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] sm:text-xs font-medium text-sky-400">
                    Nave lista para despliegue
                  </div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white truncate">
                    {activeShip.name}
                  </h2>
                  <p className="text-xs text-slate-400 truncate">
                    {activeShip.role} · Especial: {activeShip.specialName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenHangar}
                  className="min-h-[44px] rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Cambiar
                </button>
              </div>

              <div
                onClick={onOpenHangar}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenHangar();
                  }
                }}
                aria-label="Abrir hangar para cambiar de nave"
                className="relative my-3.5 sm:my-5 flex cursor-pointer items-center justify-center rounded-xl border border-white/5 bg-[#060913] py-4 sm:py-7 overflow-hidden group"
              >
                <div
                  className="pointer-events-none absolute h-36 w-36 rounded-full opacity-25 blur-2xl transition-transform duration-300 group-hover:scale-110"
                  style={{ backgroundColor: activeShip.primaryColor }}
                />
                <ShipPreviewCanvas shipId={activeShip.id} size={128} scale={1.75} />
              </div>

              <p className="text-xs sm:text-sm leading-relaxed text-slate-300 line-clamp-2 sm:line-clamp-none">
                {activeShip.description}
              </p>

              {/* Desktop Controls Reference (Hidden on Mobile to Keep Lobby Clean) */}
              <div className="hidden lg:grid mt-5 grid-cols-2 gap-3 border-t border-white/10 pt-4">
                <div className="flex items-start gap-2.5">
                  <Monitor className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                  <div className="text-xs text-slate-300 leading-relaxed">
                    <span className="font-semibold text-white block">Controles PC</span>
                    WASD / Flechas · Espacio dispara · Shift activa Especial
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <div className="text-xs text-slate-300 leading-relaxed">
                    <span className="font-semibold text-white block">Controles Móvil</span>
                    Desliza para pilotar · Autodisparo activo · Botón Especial
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Left Column (Desktop) / Bottom Thumb Zone & Stats (Mobile) */}
          <div className="order-2 lg:order-1 lg:col-span-6 flex flex-col gap-3.5 sm:gap-6">
            {/* Desktop Headline & Mission Brief (Hidden on Mobile) */}
            <div className="hidden lg:block space-y-3">
              <p className="text-sm font-medium text-sky-400">
                Combate Espacial Arcade · Amenaza Progresiva
              </p>
              <h1 className="font-display text-5xl xl:text-6xl font-extrabold tracking-tight text-white leading-[1.06] [text-wrap:balance]">
                Domina el sector y desbloquea toda la flota
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-slate-300">
                La amenaza espacial escala automáticamente con el paso del tiempo. Roza disparos para sumar puntos extra, recoge el núcleo ★ para transformarte en la Valkiria Omega y desbloquea las 6 naves.
              </p>
            </div>

            {/* Compact Lifetime Metrics Strip */}
            <div className="order-1 lg:order-3 grid grid-cols-3 gap-3 rounded-xl border border-white/10 bg-[#0D1322]/60 px-3.5 py-2.5 sm:rounded-none sm:border-0 sm:border-t sm:bg-transparent sm:px-0 sm:pt-5 sm:pb-0">
              <div>
                <div className="text-[11px] sm:text-xs text-slate-400">Récord</div>
                <div className="font-mono-num text-base sm:text-2xl font-bold text-white">
                  {progress.highScore.toLocaleString('es-ES')}
                </div>
              </div>
              <div>
                <div className="text-[11px] sm:text-xs text-slate-400">Mejor Oleada</div>
                <div className="font-mono-num text-base sm:text-2xl font-bold text-amber-400">
                  {progress.bestWave}
                </div>
              </div>
              <div>
                <div className="text-[11px] sm:text-xs text-slate-400">Abatidos</div>
                <div className="font-mono-num text-base sm:text-2xl font-bold text-sky-400">
                  {progress.totalKills.toLocaleString('es-ES')}
                </div>
              </div>
            </div>

            {/* Actions: Thumb-Anchored Primary CTA at Bottom on Mobile, Primary First on Desktop */}
            <div className="order-2 lg:order-2 flex flex-col gap-2.5 sm:gap-3">
              <div className="order-2 sm:order-1 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={onStartGame}
                  className="flex min-h-[54px] w-full sm:w-auto items-center justify-center gap-2.5 rounded-2xl sm:rounded-xl bg-amber-500 px-7 py-3.5 text-base font-bold text-slate-950 shadow-lg shadow-amber-500/25 hover:bg-amber-400 active:scale-[0.98] transition-all whitespace-nowrap"
                >
                  <Play className="h-5 w-5 fill-current" />
                  Despegar Ahora
                </button>

                <div className="hidden sm:flex items-center gap-3">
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

                <div className="hidden sm:block">
                  <PWAInstallButton />
                </div>
              </div>

              {/* Mobile Secondary Action Row + Touch Hint */}
              <div className="order-1 sm:hidden flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={onOpenHangar}
                    className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-900/90 px-3 py-2.5 text-xs font-semibold text-white active:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    <Rocket className="h-4 w-4 text-sky-400 shrink-0" />
                    Hangar ({progress.unlockedShips.length}/{SHIPS.length})
                  </button>

                  <button
                    type="button"
                    onClick={onOpenAchievements}
                    className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-slate-900/90 px-3 py-2.5 text-xs font-semibold text-white active:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    <Award className="h-4 w-4 text-emerald-400 shrink-0" />
                    Logros ({progress.unlockedAchievements.length}/{ACHIEVEMENTS.length})
                  </button>
                </div>
                <PWAInstallButton />
                <p className="text-center text-[11px] text-slate-400">
                  Desliza para pilotar · Núcleo ★ Valkiria Omega · Amenaza progresiva
                </p>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Audio & Haptic Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#060913]/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#0D1322] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">
                Sonido y Vibración
              </h2>
              <button
                type="button"
                onClick={() => setShowSettings(false)}
                aria-label="Cerrar ajustes"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-white/10 bg-slate-900 text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <SettingsSwitches
              muted={progress.muted}
              musicMuted={progress.musicMuted}
              volume={progress.volume}
              vibrationEnabled={progress.vibrationEnabled}
              onToggleMute={onToggleMute}
              onToggleMusicMute={onToggleMusicMute}
              onChangeVolume={onChangeVolume}
              onToggleVibration={onToggleVibration}
            />
          </div>
        </div>
      )}
    </div>
  );
};
