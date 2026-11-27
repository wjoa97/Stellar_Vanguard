import { useCallback, useEffect, useRef, useState } from 'react';
import { Award, Rocket } from 'lucide-react';
import { AchievementsModal } from './components/AchievementsModal';
import { GameCanvas, LiveRunStats } from './components/GameCanvas';
import { GameOverModal } from './components/GameOverModal';
import { HangarModal } from './components/HangarModal';
import { OfflineIndicator } from './components/PWAInstallButton';
import { TitleMenu } from './components/TitleMenu';
import { ACHIEVEMENTS } from './data/achievements';
import { SHIP_MAP } from './data/ships';
import { Difficulty, GameState, PlayerProgress, RunSummary, ShipId } from './types/game';
import { soundEngine } from './utils/sound';
import { evaluateUnlocks, loadProgress, saveProgress } from './utils/storage';

interface UnlockToast {
  id: string;
  kind: 'ship' | 'achievement';
  title: string;
  subtitle: string;
}

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(() => {
    const loaded = loadProgress();
    soundEngine.setMuted(loaded.muted);
    return loaded;
  });

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [runKey, setRunKey] = useState<number>(1);
  const [showHangar, setShowHangar] = useState<boolean>(false);
  const [showAchievements, setShowAchievements] = useState<boolean>(false);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [toasts, setToasts] = useState<UnlockToast[]>([]);

  // Track unlocks earned during the active run for the Game Over breakdown
  const runUnlocksRef = useRef<{ ships: ShipId[]; achievements: string[] }>({
    ships: [],
    achievements: [],
  });
  const preRunHighScoreRef = useRef<number>(progress.highScore);

  useEffect(() => {
    saveProgress(progress);
    soundEngine.setMuted(progress.muted);
  }, [progress]);

  const pushToasts = useCallback((newShips: ShipId[], newAchievements: string[]) => {
    if (newShips.length === 0 && newAchievements.length === 0) return;

    soundEngine.playAchievement();
    const items: UnlockToast[] = [];

    for (const shipId of newShips) {
      const ship = SHIP_MAP[shipId];
      items.push({
        id: `ship-${shipId}-${Date.now()}`,
        kind: 'ship',
        title: `Nave desbloqueada: ${ship.name}`,
        subtitle: 'Disponible ahora en el Hangar',
      });
    }

    for (const achId of newAchievements) {
      const ach = ACHIEVEMENTS.find((a) => a.id === achId);
      if (ach) {
        items.push({
          id: `ach-${achId}-${Date.now()}`,
          kind: 'achievement',
          title: `Logro: ${ach.title}`,
          subtitle: `+${ach.rewardCredits} Créditos Estelares`,
        });
      }
    }

    setToasts((prev) => [...prev, ...items]);

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => !items.some((it) => it.id === t.id)));
    }, 3800);
  }, []);

  const handleStartGame = useCallback(() => {
    runUnlocksRef.current = { ships: [], achievements: [] };
    preRunHighScoreRef.current = progress.highScore;
    setRunSummary(null);
    setShowHangar(false);
    setShowAchievements(false);
    setRunKey((k) => k + 1);
    setGameState('PLAYING');
  }, [progress.highScore]);

  const handleToggleMute = useCallback(() => {
    setProgress((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const handleToggleAutoFire = useCallback(() => {
    setProgress((prev) => ({ ...prev, autoFire: !prev.autoFire }));
  }, []);

  const handleToggleControlScheme = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      controlScheme: prev.controlScheme === 'DRAG' ? 'JOYSTICK' : 'DRAG',
    }));
  }, []);

  const handleSelectShip = useCallback((shipId: ShipId) => {
    setProgress((prev) => {
      if (!prev.unlockedShips.includes(shipId)) return prev;
      return { ...prev, selectedShip: shipId };
    });
  }, []);

  const handleSelectDifficulty = useCallback((difficulty: Difficulty) => {
    setProgress((prev) => ({ ...prev, difficulty }));
  }, []);

  const handleUnlockWithCredits = useCallback(
    (shipId: ShipId) => {
      const ship = SHIP_MAP[shipId];
      setProgress((prev) => {
        if (prev.unlockedShips.includes(shipId) || prev.credits < ship.unlockCost) {
          return prev;
        }
        const next: PlayerProgress = {
          ...prev,
          credits: prev.credits - ship.unlockCost,
          unlockedShips: [...prev.unlockedShips, shipId],
          selectedShip: shipId,
        };
        const { updated, newShips, newAchievements } = evaluateUnlocks(next);
        setTimeout(() => pushToasts(newShips, newAchievements), 0);
        return updated;
      });
    },
    [pushToasts]
  );

  const handleLiveProgress = useCallback(
    (delta: {
      killsAdded?: number;
      bossesAdded?: number;
      flawlessWavesAdded?: number;
      grazesAdded?: number;
      currentScore: number;
      currentWave: number;
      currentCombo: number;
      transformsUsed: number;
    }) => {
      setProgress((prev) => {
        const next: PlayerProgress = {
          ...prev,
          totalKills: prev.totalKills + (delta.killsAdded ?? 0),
          totalBossesDefeated: prev.totalBossesDefeated + (delta.bossesAdded ?? 0),
          flawlessWaves: prev.flawlessWaves + (delta.flawlessWavesAdded ?? 0),
          totalGrazes: prev.totalGrazes + (delta.grazesAdded ?? 0),
          highScore: Math.max(prev.highScore, delta.currentScore),
          bestWave: Math.max(prev.bestWave, delta.currentWave),
          bestCombo: Math.max(prev.bestCombo, delta.currentCombo),
          maxTransformsInRun: Math.max(prev.maxTransformsInRun, delta.transformsUsed),
        };

        const { updated, newShips, newAchievements } = evaluateUnlocks(next);
        if (newShips.length > 0 || newAchievements.length > 0) {
          runUnlocksRef.current.ships.push(...newShips);
          runUnlocksRef.current.achievements.push(...newAchievements);
          setTimeout(() => pushToasts(newShips, newAchievements), 0);
        }
        return updated;
      });
    },
    [pushToasts]
  );

  const handleGameOver = useCallback(
    (stats: LiveRunStats) => {
      setProgress((prev) => {
        const next: PlayerProgress = {
          ...prev,
          credits: prev.credits + stats.creditsEarned,
          totalRuns: prev.totalRuns + 1,
          highScore: Math.max(prev.highScore, stats.score),
          bestWave: Math.max(prev.bestWave, stats.wave),
          bestCombo: Math.max(prev.bestCombo, stats.maxCombo),
          maxTransformsInRun: Math.max(prev.maxTransformsInRun, stats.transformsUsed),
        };

        const { updated, newShips, newAchievements } = evaluateUnlocks(next);
        const allNewShips = Array.from(
          new Set([...runUnlocksRef.current.ships, ...newShips])
        );
        const allNewAch = Array.from(
          new Set([...runUnlocksRef.current.achievements, ...newAchievements])
        );

        setRunSummary({
          score: stats.score,
          wave: stats.wave,
          kills: stats.kills,
          creditsEarned: stats.creditsEarned,
          bossesDefeated: stats.bossesDefeated,
          maxCombo: stats.maxCombo,
          transformsUsed: stats.transformsUsed,
          grazes: stats.grazes,
          difficulty: prev.difficulty,
          isNewHighScore: stats.score > preRunHighScoreRef.current && stats.score > 0,
          newlyUnlockedShips: allNewShips,
          newlyUnlockedAchievements: allNewAch,
        });

        if (newShips.length > 0 || newAchievements.length > 0) {
          setTimeout(() => pushToasts(newShips, newAchievements), 0);
        }

        return updated;
      });

      setGameState('GAME_OVER');
    },
    [pushToasts]
  );

  const handlePauseToggle = useCallback(() => {
    setGameState((prev) => {
      if (prev === 'PLAYING') return 'PAUSED';
      if (prev === 'PAUSED') return 'PLAYING';
      return prev;
    });
  }, []);

  return (
    <div className="min-h-screen w-full bg-[#060913] text-slate-100">
      {gameState === 'TITLE_MENU' ? (
        <TitleMenu
          progress={progress}
          onStartGame={handleStartGame}
          onOpenHangar={() => setShowHangar(true)}
          onOpenAchievements={() => setShowAchievements(true)}
          onToggleMute={handleToggleMute}
          onSelectDifficulty={handleSelectDifficulty}
        />
      ) : (
        <GameCanvas
          key={runKey}
          gameState={gameState}
          initialShipId={progress.selectedShip}
          difficulty={progress.difficulty}
          autoFire={progress.autoFire}
          muted={progress.muted}
          controlScheme={progress.controlScheme}
          onToggleMute={handleToggleMute}
          onToggleAutoFire={handleToggleAutoFire}
          onToggleControlScheme={handleToggleControlScheme}
          onPauseToggle={handlePauseToggle}
          onLiveProgress={handleLiveProgress}
          onGameOver={handleGameOver}
          onExitToMenu={() => setGameState('TITLE_MENU')}
        />
      )}

      {/* Game Over Modal */}
      {gameState === 'GAME_OVER' && runSummary && (
        <GameOverModal
          summary={runSummary}
          onPlayAgain={handleStartGame}
          onOpenHangar={() => setShowHangar(true)}
          onBackToMenu={() => setGameState('TITLE_MENU')}
        />
      )}

      {/* Hangar Modal */}
      {showHangar && (
        <HangarModal
          progress={progress}
          onSelectShip={handleSelectShip}
          onUnlockWithCredits={handleUnlockWithCredits}
          onClose={() => setShowHangar(false)}
        />
      )}

      {/* Achievements Modal */}
      {showAchievements && (
        <AchievementsModal
          progress={progress}
          onClose={() => setShowAchievements(false)}
        />
      )}

      {/* Non-blocking Live Unlock Toasts */}
      {toasts.length > 0 && (
        <div className="pointer-events-none fixed top-16 right-3 sm:right-5 z-50 flex flex-col gap-2 max-w-xs w-full">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="flex items-center gap-3 rounded-xl border border-amber-400/40 bg-[#0D1322]/95 px-3.5 py-2.5 shadow-xl backdrop-blur-md"
            >
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  toast.kind === 'ship'
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {toast.kind === 'ship' ? (
                  <Rocket className="h-4 w-4" />
                ) : (
                  <Award className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-white">
                  {toast.title}
                </div>
                <div className="truncate text-[11px] text-slate-300">
                  {toast.subtitle}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <OfflineIndicator />
    </div>
  );
}
