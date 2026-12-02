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
import { getUpgradeCost, HANGAR_UPGRADES, RUN_PERKS } from './data/upgrades';
import { GameState, PlayerProgress, RunPerkId, RunSummary, ShipId, UpgradeKey } from './types/game';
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
    soundEngine.setMusicMuted(loaded.musicMuted);
    soundEngine.setVolume(loaded.volume);
    soundEngine.setVibrationEnabled(loaded.vibrationEnabled);
    return loaded;
  });

  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [runKey, setRunKey] = useState<number>(1);
  const [showHangar, setShowHangar] = useState<boolean>(false);
  const [showAchievements, setShowAchievements] = useState<boolean>(false);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [toastQueue, setToastQueue] = useState<UnlockToast[]>([]);
  const [tutorialActive, setTutorialActive] = useState<boolean>(false);

  // Track unlocks earned during the active run for the Game Over breakdown
  const runUnlocksRef = useRef<{ ships: ShipId[]; achievements: string[] }>({
    ships: [],
    achievements: [],
  });
  const preRunHighScoreRef = useRef<number>(progress.highScore);

  useEffect(() => {
    saveProgress(progress);
    soundEngine.setMuted(progress.muted);
    soundEngine.setMusicMuted(progress.musicMuted);
    soundEngine.setVolume(progress.volume);
    soundEngine.setVibrationEnabled(progress.vibrationEnabled);
  }, [progress]);

  // Auto-pause active run if user switches apps or minimizes browser on mobile
  useEffect(() => {
    const pauseIfPlaying = () => {
      setGameState((prev) => (prev === 'PLAYING' ? 'PAUSED' : prev));
    };
    const onVisibilityChange = () => {
      if (document.hidden) pauseIfPlaying();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', pauseIfPlaying);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', pauseIfPlaying);
    };
  }, []);

  // Show only one compact notification at a time so gameplay is never obscured
  useEffect(() => {
    if (toastQueue.length === 0) return;
    const timer = setTimeout(() => {
      setToastQueue((prev) => prev.slice(1));
    }, 2200);
    return () => clearTimeout(timer);
  }, [toastQueue]);

  const pushToasts = useCallback((newShips: ShipId[], newAchievements: string[]) => {
    if (newShips.length === 0 && newAchievements.length === 0) return;

    soundEngine.playAchievement();
    const items: UnlockToast[] = [];

    for (const shipId of newShips) {
      const ship = SHIP_MAP[shipId];
      items.push({
        id: `ship-${shipId}-${Date.now()}-${Math.random()}`,
        kind: 'ship',
        title: ship.name,
        subtitle: 'Nave desbloqueada',
      });
    }

    for (const achId of newAchievements) {
      const ach = ACHIEVEMENTS.find((a) => a.id === achId);
      if (ach) {
        items.push({
          id: `ach-${achId}-${Date.now()}-${Math.random()}`,
          kind: 'achievement',
          title: ach.title,
          subtitle: `+${ach.rewardCredits} CR`,
        });
      }
    }

    setToastQueue((prev) => [...prev, ...items]);
  }, []);

  const handleStartGame = useCallback(() => {
    runUnlocksRef.current = { ships: [], achievements: [] };
    preRunHighScoreRef.current = progress.highScore;
    setRunSummary(null);
    setShowHangar(false);
    setShowAchievements(false);
    setTutorialActive(!progress.tutorialCompleted);
    setRunKey((k) => k + 1);
    setGameState('PLAYING');
  }, [progress.highScore, progress.tutorialCompleted]);

  const handleStartTutorial = useCallback(() => {
    runUnlocksRef.current = { ships: [], achievements: [] };
    preRunHighScoreRef.current = progress.highScore;
    setRunSummary(null);
    setShowHangar(false);
    setShowAchievements(false);
    setTutorialActive(true);
    setRunKey((k) => k + 1);
    setGameState('PLAYING');
  }, [progress.highScore]);

  const handleCompleteTutorial = useCallback(() => {
    setTutorialActive(false);
    setProgress((prev) => (prev.tutorialCompleted ? prev : { ...prev, tutorialCompleted: true }));
  }, []);

  const handleToggleMute = useCallback(() => {
    setProgress((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const handleToggleMusicMute = useCallback(() => {
    setProgress((prev) => ({ ...prev, musicMuted: !prev.musicMuted }));
  }, []);

  const handleChangeVolume = useCallback((volume: number) => {
    const clamped = Math.min(1, Math.max(0, volume));
    soundEngine.setVolume(clamped);
    setProgress((prev) => ({ ...prev, volume: clamped }));
  }, []);

  const handleToggleVibration = useCallback(() => {
    setProgress((prev) => {
      const nextVib = !prev.vibrationEnabled;
      soundEngine.setVibrationEnabled(nextVib);
      if (nextVib) soundEngine.vibrate(20);
      return { ...prev, vibrationEnabled: nextVib };
    });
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

  const handleBuyUpgrade = useCallback(
    (key: UpgradeKey) => {
      const def = HANGAR_UPGRADES.find((u) => u.key === key);
      if (!def) return;
      setProgress((prev) => {
        const currentLvl = prev.upgrades[key] ?? 0;
        if (currentLvl >= def.maxLevel) return prev;
        const cost = getUpgradeCost(def, currentLvl);
        if (prev.credits < cost) return prev;

        soundEngine.playPowerUp();
        soundEngine.vibrate(15);

        const next: PlayerProgress = {
          ...prev,
          credits: prev.credits - cost,
          upgrades: {
            ...prev.upgrades,
            [key]: currentLvl + 1,
          },
        };
        const { updated, newShips, newAchievements } = evaluateUnlocks(next);
        if (newShips.length > 0 || newAchievements.length > 0) {
          setTimeout(() => pushToasts(newShips, newAchievements), 0);
        }
        return updated;
      });
    },
    [pushToasts]
  );

  const handleBuyPerk = useCallback(
    (perkId: RunPerkId) => {
      const def = RUN_PERKS.find((p) => p.id === perkId);
      const cost = def?.unlockCost ?? 0;
      if (!def || cost <= 0) return;

      setProgress((prev) => {
        if (prev.unlockedPerks.includes(perkId) || prev.credits < cost) return prev;
        soundEngine.playPowerUp();
        soundEngine.vibrate(15);
        const next: PlayerProgress = {
          ...prev,
          credits: prev.credits - cost,
          unlockedPerks: [...prev.unlockedPerks, perkId],
        };
        const { updated, newShips, newAchievements } = evaluateUnlocks(next);
        if (newShips.length > 0 || newAchievements.length > 0) {
          setTimeout(() => pushToasts(newShips, newAchievements), 0);
        }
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
          onStartTutorial={handleStartTutorial}
          onOpenHangar={() => setShowHangar(true)}
          onOpenAchievements={() => setShowAchievements(true)}
          onToggleMute={handleToggleMute}
          onToggleMusicMute={handleToggleMusicMute}
          onChangeVolume={handleChangeVolume}
          onToggleVibration={handleToggleVibration}
        />
      ) : (
        <GameCanvas
          key={runKey}
          gameState={gameState}
          initialShipId={progress.selectedShip}
          upgrades={progress.upgrades}
          unlockedPerks={progress.unlockedPerks}
          autoFire={progress.autoFire}
          muted={progress.muted}
          musicMuted={progress.musicMuted}
          volume={progress.volume}
          vibrationEnabled={progress.vibrationEnabled}
          controlScheme={progress.controlScheme}
          showTutorial={tutorialActive}
          onCompleteTutorial={handleCompleteTutorial}
          onToggleMute={handleToggleMute}
          onToggleMusicMute={handleToggleMusicMute}
          onChangeVolume={handleChangeVolume}
          onToggleVibration={handleToggleVibration}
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
          onBuyUpgrade={handleBuyUpgrade}
          onBuyPerk={handleBuyPerk}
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

      {/* Compact Single-Line Unlock Notification (Queued, Non-Invasive) */}
      {toastQueue.length > 0 && (
        <div className="pointer-events-none fixed top-[98px] sm:top-14 left-1/2 z-40 -translate-x-1/2 max-w-[min(92vw,340px)]">
          <div className="flex items-center gap-2 rounded-lg border border-amber-400/30 bg-[#060913]/80 px-3 py-1.5 shadow-lg backdrop-blur-sm">
            {toastQueue[0].kind === 'ship' ? (
              <Rocket className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            ) : (
              <Award className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            )}
            <span className="truncate text-xs font-semibold text-white">
              {toastQueue[0].title}
            </span>
            <span className="shrink-0 font-mono-num text-[11px] font-medium text-amber-300">
              {toastQueue[0].subtitle}
            </span>
          </div>
        </div>
      )}
      <OfflineIndicator />
    </div>
  );
}
