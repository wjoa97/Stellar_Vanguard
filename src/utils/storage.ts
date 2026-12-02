import { ACHIEVEMENTS } from '../data/achievements';
import { SHIPS } from '../data/ships';
import { DEFAULT_UNLOCKED_PERKS, RUN_PERKS } from '../data/upgrades';
import { PlayerProgress, RunPerkId, ShipId } from '../types/game';

const STORAGE_KEY = 'vanguardia_estelar_progress_v1';

export const DEFAULT_PROGRESS: PlayerProgress = {
  credits: 0,
  highScore: 0,
  bestWave: 0,
  totalKills: 0,
  totalBossesDefeated: 0,
  totalRuns: 0,
  bestCombo: 0,
  maxTransformsInRun: 0,
  flawlessWaves: 0,
  totalGrazes: 0,
  unlockedShips: ['falcon'],
  selectedShip: 'falcon',
  unlockedAchievements: [],
  unlockedPerks: [...DEFAULT_UNLOCKED_PERKS],
  upgrades: {
    weapon: 0,
    engine: 0,
    hull: 0,
    magnet: 0,
  },
  muted: false,
  musicMuted: false,
  volume: 0.85,
  vibrationEnabled: true,
  autoFire: true,
  controlScheme: 'DRAG',
  tutorialCompleted: false,
};

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const unlockedShips: ShipId[] =
      Array.isArray(parsed.unlockedShips) && parsed.unlockedShips.length > 0
        ? (parsed.unlockedShips.filter((id) => SHIPS.some((s) => s.id === id)) as ShipId[])
        : ['falcon'];
    if (!unlockedShips.includes('falcon')) {
      unlockedShips.unshift('falcon');
    }
    const selectedShip: ShipId =
      parsed.selectedShip && unlockedShips.includes(parsed.selectedShip)
        ? parsed.selectedShip
        : 'falcon';

    const validPerkIds = new Set(RUN_PERKS.map((p) => p.id));
    const parsedPerks = Array.isArray(parsed.unlockedPerks)
      ? (parsed.unlockedPerks.filter((id) => validPerkIds.has(id as RunPerkId)) as RunPerkId[])
      : [];
    const unlockedPerks = Array.from(
      new Set<RunPerkId>([...DEFAULT_UNLOCKED_PERKS, ...parsedPerks])
    );

    const tutorialCompleted =
      typeof parsed.tutorialCompleted === 'boolean'
        ? parsed.tutorialCompleted
        : (parsed.totalRuns ?? 0) > 0;

    const volume =
      typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
        ? Math.min(1, Math.max(0, parsed.volume))
        : DEFAULT_PROGRESS.volume;

    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      volume,
      upgrades: {
        ...DEFAULT_PROGRESS.upgrades,
        ...(parsed.upgrades ?? {}),
      },
      unlockedShips,
      selectedShip,
      unlockedPerks,
      tutorialCompleted,
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors in restricted modes
  }
}

export function evaluateUnlocks(progress: PlayerProgress): {
  updated: PlayerProgress;
  newShips: ShipId[];
  newAchievements: string[];
} {
  let current: PlayerProgress = {
    ...progress,
    unlockedShips: [...progress.unlockedShips],
    unlockedAchievements: [...progress.unlockedAchievements],
  };

  const newShips: ShipId[] = [];
  const newAchievements: string[] = [];

  // Run multi-pass evaluation so unlocking an achievement can trigger ship unlocks (e.g. Sovereign at 8 achievements)
  // and unlocking a ship can trigger Fleet achievements
  let changed = true;
  while (changed) {
    changed = false;

    for (const ship of SHIPS) {
      if (!current.unlockedShips.includes(ship.id) && ship.checkMilestoneUnlock(current)) {
        current.unlockedShips.push(ship.id);
        newShips.push(ship.id);
        changed = true;
      }
    }

    for (const ach of ACHIEVEMENTS) {
      if (
        !current.unlockedAchievements.includes(ach.id) &&
        ach.getProgress(current) >= ach.target
      ) {
        current.unlockedAchievements.push(ach.id);
        current.credits += ach.rewardCredits;
        newAchievements.push(ach.id);
        changed = true;
      }
    }
  }

  return { updated: current, newShips, newAchievements };
}
