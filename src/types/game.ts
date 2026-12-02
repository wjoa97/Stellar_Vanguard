export type ShipId =
  | 'falcon'
  | 'wasp'
  | 'aegis'
  | 'specter'
  | 'phoenix'
  | 'sovereign';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type ControlScheme = 'DRAG' | 'JOYSTICK';

export interface ShipStats {
  speed: number; // 1 - 10 visual rating & movement multiplier
  fireRate: number; // 1 - 10
  power: number; // 1 - 10
  armor: number; // 1 - 10
}

export interface ShipSpec {
  id: ShipId;
  name: string;
  role: string;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  maxHp: number;
  maxShield: number;
  moveSpeed: number; // px/sec on reference 800px arena
  fireInterval: number; // seconds between shots
  bulletDamage: number;
  weaponType: 'twin_laser' | 'triple_fan' | 'heavy_plasma' | 'homing_twin' | 'quad_thermal' | 'quint_astral';
  specialName: string;
  specialDescription: string;
  specialCooldown: number; // seconds
  stats: ShipStats;
  unlockCost: number; // credits cost to unlock early or directly
  unlockConditionText: string;
  checkMilestoneUnlock: (progress: PlayerProgress) => boolean;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  category: 'Combate' | 'Supervivencia' | 'Flota' | 'Maestría';
  rewardCredits: number;
  target: number;
  getProgress: (progress: PlayerProgress) => number;
}

export interface UpgradeLevels {
  weapon: number;
  engine: number;
  hull: number;
  magnet: number;
}

export type UpgradeKey = keyof UpgradeLevels;

export type RunPerkId =
  | 'damage_up'
  | 'firerate_up'
  | 'orbital_drones'
  | 'crit_matrix'
  | 'hull_boost'
  | 'shield_cell'
  | 'cooldown_cut'
  | 'magnet_boost'
  | 'pierce_rounds'
  | 'vampiric_hull'
  | 'omega_charge'
  | 'homing_burst';

export interface RunPerkDef {
  id: RunPerkId;
  title: string;
  shortEffect: string;
  description: string;
  accent: 'amber' | 'sky' | 'emerald' | 'rose';
  unlockCost?: number;
}

export interface InRunMission {
  id: string;
  label: string;
  kind: 'kills' | 'no_hit_kills' | 'grazes' | 'elites';
  progress: number;
  target: number;
  rewardCredits: number;
  rewardScore: number;
}

export interface PlayerProgress {
  credits: number;
  highScore: number;
  bestWave: number;
  totalKills: number;
  totalBossesDefeated: number;
  totalRuns: number;
  bestCombo: number;
  maxTransformsInRun: number;
  flawlessWaves: number;
  totalGrazes: number;
  unlockedShips: ShipId[];
  selectedShip: ShipId;
  unlockedAchievements: string[];
  unlockedPerks: RunPerkId[];
  upgrades: UpgradeLevels;
  muted: boolean;
  musicMuted: boolean;
  volume: number;
  vibrationEnabled: boolean;
  autoFire: boolean;
  controlScheme: ControlScheme;
  tutorialCompleted: boolean;
}

export interface RunSummary {
  score: number;
  wave: number;
  kills: number;
  creditsEarned: number;
  bossesDefeated: number;
  maxCombo: number;
  transformsUsed: number;
  grazes: number;
  isNewHighScore: boolean;
  newlyUnlockedShips: ShipId[];
  newlyUnlockedAchievements: string[];
}

export type EnemyType =
  | 'scout'
  | 'sentinel'
  | 'bomber'
  | 'interceptor'
  | 'striker'
  | 'asteroid'
  | 'boss';

export interface Enemy {
  id: number;
  type: EnemyType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  shootTimer: number;
  phaseTimer: number;
  hitFlash: number;
  scoreValue: number;
  creditValue: number;
  bossPattern?: number;
  bossPhase?: number;
  bossArmorTimer?: number;
  aimTimer?: number;
  aimLocked?: boolean;
  angle?: number;
  spin?: number;
  isElite?: boolean;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  isPlayer: boolean;
  color: string;
  pierce?: number;
  hitIds?: number[];
  homing?: boolean;
  isMissile?: boolean;
  grazed?: boolean;
  isCrit?: boolean;
}

export type PowerUpType = 'shield' | 'weapon' | 'repair' | 'credits' | 'transform';

export interface PowerUp {
  id: number;
  x: number;
  y: number;
  vy: number;
  type: PowerUpType;
  radius: number;
  pulse: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}
