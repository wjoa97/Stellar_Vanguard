import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Pause,
  Play,
  RefreshCw,
  Shield,
  Sparkles,
  Star as StarIcon,
  Zap,
  Flame,
} from 'lucide-react';
import { SHIP_MAP } from '../data/ships';
import { createNextMission, pickRandomPerks } from '../data/upgrades';
import {
  drawDrones,
  drawEnemy,
  drawFloatingTexts,
  drawOmegaShip,
  drawParticles,
  drawPowerUp,
  drawProjectiles,
  drawShip,
  drawShockwaves,
  Star,
} from '../engine/renderer';
import {
  ControlScheme,
  Enemy,
  EnemyType,
  FloatingText,
  GameState,
  InRunMission,
  Particle,
  PowerUp,
  PowerUpType,
  Projectile,
  RunPerkDef,
  RunPerkId,
  ShipId,
  ShipSpec,
  Shockwave,
  UpgradeLevels,
} from '../types/game';
import { soundEngine } from '../utils/sound';
import { SettingsSwitches } from './SettingsSwitches';
import { ShipPreviewCanvas } from './ShipPreviewCanvas';

export interface LiveRunStats {
  score: number;
  wave: number;
  kills: number;
  creditsEarned: number;
  bossesDefeated: number;
  maxCombo: number;
  transformsUsed: number;
  grazes: number;
  flawlessWavesCompleted: number;
}

interface GameCanvasProps {
  gameState: GameState;
  initialShipId: ShipId;
  upgrades: UpgradeLevels;
  unlockedPerks: RunPerkId[];
  autoFire: boolean;
  muted: boolean;
  musicMuted: boolean;
  volume: number;
  vibrationEnabled: boolean;
  controlScheme: ControlScheme;
  showTutorial: boolean;
  onCompleteTutorial: () => void;
  onToggleMute: () => void;
  onToggleMusicMute: () => void;
  onChangeVolume: (volume: number) => void;
  onToggleVibration: () => void;
  onToggleAutoFire: () => void;
  onToggleControlScheme: () => void;
  onPauseToggle: () => void;
  onLiveProgress: (delta: {
    killsAdded?: number;
    bossesAdded?: number;
    flawlessWavesAdded?: number;
    grazesAdded?: number;
    currentScore: number;
    currentWave: number;
    currentCombo: number;
    transformsUsed: number;
  }) => void;
  onGameOver: (summary: LiveRunStats) => void;
  onExitToMenu: () => void;
}

interface HudSnapshot {
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  score: number;
  wave: number;
  combo: number;
  comboTimerRatio: number;
  frenzyActive: boolean;
  creditsEarned: number;
  weaponLevel: number;
  specialReadyIn: number;
  specialMaxCooldown: number;
  specialActiveRemaining: number;
  transformRemaining: number;
  transformDuration: number;
  homingRemaining: number;
  activeShipId: ShipId;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  waveBanner: string | null;
  threatLevel: number;
  mission: InRunMission;
  perkDraftRemaining: number;
  perkDraftDuration: number;
  activeTacticName: string | null;
}

const TRANSFORM_DURATION = 7.0;
const HOMING_DURATION = 12.0;
const COMBO_DURATION = 3.2;
const TACTIC_DRAFT_DURATION = 10.0;

function getWaveThemeLabel(wave: number): string {
  if (wave % 5 === 0) return 'Jefe de Sector';
  const themes = [
    'Escuadrón Vanguardia',
    'Lluvia de Asteroides',
    'Flota de Asalto',
    'Caza de Élite',
  ];
  return themes[(wave - 1) % themes.length];
}

function getThreatProfile(elapsedTime: number, wave: number) {
  // Smooth automatic progression over elapsed time & waves; challenging without Nightmare spikes
  const timeComponent = Math.min(0.75, elapsedTime / 200) * 0.65;
  const waveComponent = Math.min(0.32, Math.max(0, wave - 1) * 0.036);
  const threatLevel = Number((1.0 + timeComponent + waveComponent).toFixed(2));
  const delta = threatLevel - 1.0;

  return {
    threatLevel,
    hpMult: 0.94 + delta * 0.72,
    speedMult: 1.0 + Math.min(0.32, delta * 0.38),
    fireRateMult: 1.0 + Math.min(0.42, delta * 0.48),
    bulletSpeedMult: 1.0 + Math.min(0.28, delta * 0.34),
    scoreMult: 1.0 + delta * 0.65,
    creditMult: 1.0 + delta * 0.55,
  };
}

function isEnemyTargetable(en: Enemy): boolean {
  if (en.type === 'boss') {
    return en.y >= 146;
  }
  return en.y >= Math.max(16, en.height * 0.45);
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  gameState,
  initialShipId,
  upgrades,
  unlockedPerks,
  autoFire,
  muted,
  musicMuted,
  volume,
  vibrationEnabled,
  controlScheme,
  showTutorial,
  onCompleteTutorial,
  onToggleMute,
  onToggleMusicMute,
  onChangeVolume,
  onToggleVibration,
  onToggleAutoFire,
  onToggleControlScheme,
  onPauseToggle,
  onLiveProgress,
  onGameOver,
  onExitToMenu,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameStateRef = useRef<GameState>(gameState);
  const autoFireRef = useRef<boolean>(autoFire);
  const controlSchemeRef = useRef<ControlScheme>(controlScheme);
  const showTutorialRef = useRef<boolean>(showTutorial);
  const upgradesRef = useRef<UpgradeLevels>(upgrades);
  const unlockedPerksRef = useRef<RunPerkId[]>(unlockedPerks);
  const [tutorialStep, setTutorialStep] = useState<number>(0);
  const [pendingPerks, setPendingPerks] = useState<RunPerkDef[] | null>(null);
  const pendingPerksRef = useRef<RunPerkDef[] | null>(null);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    autoFireRef.current = autoFire;
  }, [autoFire]);

  useEffect(() => {
    controlSchemeRef.current = controlScheme;
  }, [controlScheme]);

  useEffect(() => {
    upgradesRef.current = upgrades;
  }, [upgrades]);

  useEffect(() => {
    unlockedPerksRef.current = unlockedPerks;
  }, [unlockedPerks]);

  useEffect(() => {
    showTutorialRef.current = showTutorial;
    if (showTutorial) setTutorialStep(0);
  }, [showTutorial]);

  useEffect(() => {
    if (gameState === 'PLAYING' && !showTutorial) {
      const sim = simRef.current;
      soundEngine.startMusic(
        sim.bossActive ? 'boss' : sim.combo >= 8 ? 'frenzy' : 'normal'
      );
    } else {
      soundEngine.stopMusic();
    }
  }, [gameState, showTutorial]);

  useEffect(() => {
    return () => {
      soundEngine.stopMusic();
    };
  }, []);

  const initialSpec = SHIP_MAP[initialShipId];
  const bonusHull = (upgrades.hull >= 2 ? 1 : 0) + (upgrades.hull >= 5 ? 1 : 0);
  const startingMaxHp = initialSpec.maxHp + bonusHull;
  const omegaDuration = TRANSFORM_DURATION * (1 + (upgrades.hull ?? 0) * 0.12);
  const initialMission = createNextMission(0, 1);

  const [hud, setHud] = useState<HudSnapshot>({
    hp: startingMaxHp,
    maxHp: startingMaxHp,
    shield: 0,
    maxShield: initialSpec.maxShield,
    score: 0,
    wave: 1,
    combo: 1,
    comboTimerRatio: 0,
    frenzyActive: false,
    creditsEarned: 0,
    weaponLevel: 1,
    specialReadyIn: 0,
    specialMaxCooldown: initialSpec.specialCooldown,
    specialActiveRemaining: 0,
    transformRemaining: 0,
    transformDuration: omegaDuration,
    homingRemaining: 0,
    activeShipId: initialShipId,
    bossName: null,
    bossHp: 0,
    bossMaxHp: 1,
    waveBanner: 'Oleada 1 · Escuadrón Vanguardia',
    threatLevel: 1.0,
    mission: initialMission,
    perkDraftRemaining: 0,
    perkDraftDuration: TACTIC_DRAFT_DURATION,
    activeTacticName: null,
  });

  // Mutable simulation state stored in ref for 60fps zero-re-render loop
  const simRef = useRef({
    width: typeof window !== 'undefined' ? window.innerWidth : 800,
    height: typeof window !== 'undefined' ? window.innerHeight : 600,
    time: 0,
    player: {
      x: 400,
      y: 500,
      vx: 0,
      vy: 0,
      tilt: 0,
      shipId: initialShipId as ShipId,
      hp: startingMaxHp,
      maxHp: startingMaxHp,
      shield: 0,
      maxShield: initialSpec.maxShield,
      shieldRegenTimer: 0,
      hitFlash: 0,
      invulnTimer: 1.5,
      fireTimer: 0,
      weaponLevel: 1,
      specialCooldownTimer: 0,
      specialActiveTimer: 0,
      beamActiveTimer: 0,
      transformTimer: 0,
      homingTimer: 0,
    },
    perks: {
      damageMult: 1,
      fireRateMult: 1,
      critChance: 0,
      droneCount: 0,
      cooldownMult: 1,
      magnetMult: 1,
      creditBonusMult: 1,
      pierceBonus: 0,
      vampiricStacks: 0,
    },
    vampiricKillCounter: 0,
    perkDraftTimer: 0,
    activeTacticName: null as string | null,
    droneFireTimer: 0,
    mission: initialMission,
    missionIndex: 0,
    score: 0,
    wave: 1,
    waveKills: 0,
    waveQuota: 28,
    waveSpawned: 0,
    bossActive: false,
    bossEscortTimer: 5.5,
    waveClearDelay: 0,
    waveDamageTaken: false,
    waveBannerTimer: 2.0,
    waveBannerText: 'Oleada 1 · Escuadrón Vanguardia',
    spawnTimer: 0.35,
    kills: 0,
    killsSinceTransformDrop: 0,
    creditsEarned: 0,
    bossesDefeated: 0,
    combo: 1,
    comboTimer: 0,
    maxCombo: 1,
    transformsUsed: 0,
    grazes: 0,
    flawlessWavesCompleted: 0,
    screenShake: 0,
    nextId: 1,
    stars: [] as Star[],
    enemies: [] as Enemy[],
    projectiles: [] as Projectile[],
    powerUps: [] as PowerUp[],
    particles: [] as Particle[],
    shockwaves: [] as Shockwave[],
    floatingTexts: [] as FloatingText[],
    keys: new Set<string>(),
    pointer: {
      active: false,
      pointerId: -1,
      lastX: 0,
      lastY: 0,
      joyOriginX: 0,
      joyOriginY: 0,
      joyCurrentX: 0,
      joyCurrentY: 0,
    },
    ended: false,
  });

  const spawnExplosion = useCallback(
    (x: number, y: number, color: string, count: number, speed = 170) => {
      const sim = simRef.current;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const mag = (0.25 + Math.random() * 0.75) * speed;
        sim.particles.push({
          x,
          y,
          vx: Math.cos(angle) * mag,
          vy: Math.sin(angle) * mag,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
          size: 1.8 + Math.random() * 3.2,
          color,
        });
      }
    },
    []
  );

  const spawnShockwave = useCallback(
    (x: number, y: number, maxRadius: number, color: string, life = 0.34) => {
      simRef.current.shockwaves.push({
        x,
        y,
        radius: 6,
        maxRadius,
        color,
        life,
        maxLife: life,
      });
    },
    []
  );

  const addFloatingText = useCallback((x: number, y: number, text: string, color: string) => {
    simRef.current.floatingTexts.push({
      x,
      y,
      vy: -38,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
    });
  }, []);

  const handleSelectPerk = useCallback(
    (perk: RunPerkDef) => {
      const sim = simRef.current;
      const p = sim.player;
      soundEngine.playPowerUp();
      soundEngine.vibrate(18);

      if (perk.id === 'damage_up') {
        sim.perks.damageMult *= 1.2;
      } else if (perk.id === 'firerate_up') {
        sim.perks.fireRateMult *= 0.85;
      } else if (perk.id === 'orbital_drones') {
        sim.perks.droneCount = Math.min(2, sim.perks.droneCount + 1);
      } else if (perk.id === 'crit_matrix') {
        sim.perks.critChance = Math.min(0.72, sim.perks.critChance + 0.18);
      } else if (perk.id === 'hull_boost') {
        p.maxHp += 1;
        p.hp = Math.min(p.maxHp, p.hp + 2);
      } else if (perk.id === 'shield_cell') {
        p.shield = Math.min(p.maxShield, p.shield + 1);
        p.shieldRegenTimer = 9.5;
      } else if (perk.id === 'cooldown_cut') {
        sim.perks.cooldownMult *= 0.8;
        p.specialCooldownTimer *= 0.8;
      } else if (perk.id === 'magnet_boost') {
        sim.perks.magnetMult *= 2.0;
        sim.perks.creditBonusMult += 0.25;
      } else if (perk.id === 'pierce_rounds') {
        sim.perks.pierceBonus += 1;
      } else if (perk.id === 'vampiric_hull') {
        sim.perks.vampiricStacks += 1;
      } else if (perk.id === 'omega_charge') {
        const dur = 5.0 * (1 + (upgradesRef.current.hull ?? 0) * 0.12);
        p.transformTimer = Math.max(p.transformTimer, dur);
        sim.transformsUsed += 1;
        spawnShockwave(p.x, p.y, 140, '#FACC15', 0.38);
      } else if (perk.id === 'homing_burst') {
        p.homingTimer = Math.max(p.homingTimer, HOMING_DURATION);
        spawnShockwave(p.x, p.y, 120, '#38BDF8', 0.34);
      }

      sim.activeTacticName = perk.title;
      sim.perkDraftTimer = 0;
      sim.waveClearDelay = Math.min(sim.waveClearDelay, 0.85);
      addFloatingText(p.x, p.y - 36, `+ ${perk.title}`, '#FDE047');
      pendingPerksRef.current = null;
      setPendingPerks(null);
    },
    [addFloatingText, spawnShockwave]
  );

  const activateSpecial = useCallback(() => {
    const sim = simRef.current;
    if (gameStateRef.current !== 'PLAYING' || showTutorialRef.current || sim.ended) {
      return;
    }
    const p = sim.player;
    if (p.specialCooldownTimer > 0) return;

    const spec: ShipSpec = SHIP_MAP[p.shipId];
    p.specialCooldownTimer = spec.specialCooldown * sim.perks.cooldownMult;
    soundEngine.playSpecial();
    soundEngine.vibrate(25);
    sim.screenShake = Math.max(sim.screenShake, 7);
    spawnShockwave(p.x, p.y, 180, spec.primaryColor, 0.38);
    addFloatingText(p.x, p.y - 40, spec.specialName, spec.primaryColor);

    if (p.shipId === 'falcon') {
      p.specialActiveTimer = 4.0;
    } else if (p.shipId === 'wasp') {
      // Launch 12 homing micromissiles
      for (let i = 0; i < 12; i++) {
        const spreadAngle = -Math.PI / 2 + ((i - 5.5) / 5.5) * 1.1;
        sim.projectiles.push({
          id: sim.nextId++,
          x: p.x,
          y: p.y - 14,
          vx: Math.cos(spreadAngle) * 440,
          vy: Math.sin(spreadAngle) * 440,
          radius: 4.5,
          damage: 24,
          isPlayer: true,
          color: '#FBBF24',
          homing: true,
          isMissile: true,
        });
      }
    } else if (p.shipId === 'aegis') {
      // EMP Pulse: destroy enemy projectiles & damage all enemies
      sim.projectiles = sim.projectiles.filter((pr) => {
        if (!pr.isPlayer) {
          spawnExplosion(pr.x, pr.y, '#10B981', 4, 80);
          return false;
        }
        return true;
      });
      for (const en of sim.enemies) {
        if (!isEnemyTargetable(en)) continue;
        en.hp -= 45;
        en.hitFlash = 0.18;
      }
      spawnExplosion(p.x, p.y, '#10B981', 36, 320);
    } else if (p.shipId === 'specter') {
      // Phase shift: invulnerability + shield restore
      p.invulnTimer = 3.5;
      p.specialActiveTimer = 3.5;
      p.shield = p.maxShield;
      spawnExplosion(p.x, p.y, '#818CF8', 28, 220);
    } else if (p.shipId === 'phoenix') {
      // Solar beam for 2.5s
      p.beamActiveTimer = 2.5;
      p.specialActiveTimer = 2.5;
    } else if (p.shipId === 'sovereign') {
      // Singularity blast + overdrive
      p.specialActiveTimer = 4.0;
      p.shield = Math.min(p.maxShield, p.shield + 2);
      sim.projectiles = sim.projectiles.filter((pr) => pr.isPlayer);
      for (const en of sim.enemies) {
        if (!isEnemyTargetable(en)) continue;
        en.hp -= 60;
        en.hitFlash = 0.2;
      }
      spawnExplosion(p.x, p.y, '#38BDF8', 42, 340);
    }
  }, [addFloatingText, spawnExplosion]);

  // Initialize stars and canvas sizing
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const initStars = (w: number, h: number) => {
      const count = Math.min(130, Math.max(60, Math.floor((w * h) / 9000)));
      const stars: Star[] = [];
      for (let i = 0; i < count; i++) {
        const layer = (i % 3) + 1;
        stars.push({
          x: Math.random() * w,
          y: Math.random() * h,
          size: layer === 1 ? 1 : layer === 2 ? 1.6 : 2.2,
          speed: layer === 1 ? 26 : layer === 2 ? 58 : 110,
          alpha: layer === 1 ? 0.35 : layer === 2 ? 0.6 : 0.9,
          layer,
        });
      }
      simRef.current.stars = stars;
    };

    const handleResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      simRef.current.width = w;
      simRef.current.height = h;
      simRef.current.player.x = Math.min(Math.max(36, simRef.current.player.x), w - 36);
      simRef.current.player.y = Math.min(Math.max(80, simRef.current.player.y), h - 95);
      if (simRef.current.stars.length === 0) {
        initStars(w, h);
      }
    };

    handleResize();
    simRef.current.player.x = window.innerWidth / 2;
    simRef.current.player.y = window.innerHeight - 135;

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      simRef.current.keys.add(key);

      if (key === ' ' || key.startsWith('arrow')) {
        if (gameStateRef.current === 'PLAYING') {
          e.preventDefault();
        }
      }

      if (key === 'escape' || key === 'p') {
        if (gameStateRef.current === 'PLAYING' || gameStateRef.current === 'PAUSED') {
          onPauseToggle();
        }
        return;
      }

      if (gameStateRef.current !== 'PLAYING' || showTutorialRef.current) {
        return;
      }

      if (pendingPerksRef.current && (key === '1' || key === '2' || key === '3')) {
        const idx = Number(key) - 1;
        const chosen = pendingPerksRef.current[idx];
        if (chosen) handleSelectPerk(chosen);
        return;
      }

      if (key === 'shift' || key === 'e' || key === 'x') {
        activateSpecial();
      } else if (key === 'f') {
        onToggleAutoFire();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      simRef.current.keys.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activateSpecial, handleSelectPerk, onPauseToggle, onToggleAutoFire]);

  // Main 60fps simulation & render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAcc = 0;

    const spawnEnemy = (
      type: EnemyType,
      xPos?: number,
      opts?: { yOffset?: number; vxOverride?: number; isElite?: boolean }
    ) => {
      const sim = simRef.current;
      const w = sim.width;
      const dCfg = getThreatProfile(sim.time, sim.wave);
      const isElite = Boolean(opts?.isElite);
      const eliteHpMult = isElite ? 2.15 : 1;
      const eliteScoreMult = isElite ? 2.5 : 1;
      const eliteCreditMult = isElite ? 3 : 1;
      const waveScale = (1 + (sim.wave - 1) * 0.22) * dCfg.hpMult * eliteHpMult;

      if (type === 'boss') {
        const bossTier = Math.max(1, Math.floor(sim.wave / 5));
        const hp = Math.round(2200 * (1 + (bossTier - 1) * 0.85) * dCfg.hpMult);
        sim.enemies.push({
          id: sim.nextId++,
          type: 'boss',
          x: w / 2,
          y: -70,
          vx: 158 * dCfg.speedMult,
          vy: 108,
          width: 124,
          height: 82,
          hp,
          maxHp: hp,
          shootTimer: 0.72,
          phaseTimer: 0,
          hitFlash: 0,
          scoreValue: Math.round((2400 + sim.wave * 320) * dCfg.scoreMult),
          creditValue: Math.round((140 + sim.wave * 20) * dCfg.creditMult),
          bossPattern: 0,
          bossPhase: 1,
          bossArmorTimer: 0,
        });
        soundEngine.playBossWarning();
        return;
      }

      const margin = 38;
      const x = xPos ?? margin + Math.random() * Math.max(40, w - margin * 2);
      const yOff = opts?.yOffset ?? 0;

      if (type === 'scout') {
        const hp = Math.round(22 * waveScale);
        sim.enemies.push({
          id: sim.nextId++,
          type,
          x,
          y: -26 + yOff,
          vx: opts?.vxOverride ?? (Math.random() - 0.5) * 95 * dCfg.speedMult,
          vy: (185 + Math.random() * 55) * dCfg.speedMult,
          width: 30,
          height: 30,
          hp,
          maxHp: hp,
          shootTimer: ((0.75 + Math.random() * 0.9) / dCfg.fireRateMult) * (isElite ? 0.72 : 1),
          phaseTimer: Math.random() * 6,
          hitFlash: 0,
          scoreValue: Math.round(95 * dCfg.scoreMult * eliteScoreMult),
          creditValue: Math.round(6 * dCfg.creditMult * eliteCreditMult),
          isElite,
        });
      } else if (type === 'interceptor') {
        const hp = Math.round(32 * waveScale);
        sim.enemies.push({
          id: sim.nextId++,
          type,
          x,
          y: -30 + yOff,
          vx: opts?.vxOverride ?? 0,
          vy: (205 + Math.random() * 45) * dCfg.speedMult,
          width: 34,
          height: 34,
          hp,
          maxHp: hp,
          shootTimer: ((0.72 + Math.random() * 0.7) / dCfg.fireRateMult) * (isElite ? 0.72 : 1),
          phaseTimer: Math.random() * 6,
          hitFlash: 0,
          scoreValue: Math.round(135 * dCfg.scoreMult * eliteScoreMult),
          creditValue: Math.round(9 * dCfg.creditMult * eliteCreditMult),
          isElite,
        });
      } else if (type === 'striker') {
        // Kamikaze dasher with laser sight telegraph
        const hp = Math.round(36 * waveScale);
        sim.enemies.push({
          id: sim.nextId++,
          type,
          x,
          y: -32 + yOff,
          vx: 0,
          vy: 160 * dCfg.speedMult,
          width: 34,
          height: 38,
          hp,
          maxHp: hp,
          shootTimer: 99,
          phaseTimer: 0,
          aimTimer: 0.68,
          aimLocked: false,
          hitFlash: 0,
          scoreValue: Math.round(170 * dCfg.scoreMult * eliteScoreMult),
          creditValue: Math.round(11 * dCfg.creditMult * eliteCreditMult),
          isElite,
        });
      } else if (type === 'asteroid') {
        const hp = Math.round(68 * waveScale);
        const sz = 40 + Math.random() * 16;
        sim.enemies.push({
          id: sim.nextId++,
          type,
          x,
          y: -44 + yOff,
          vx: opts?.vxOverride ?? (Math.random() - 0.5) * 110 * dCfg.speedMult,
          vy: (130 + Math.random() * 50) * dCfg.speedMult,
          width: sz,
          height: sz,
          hp,
          maxHp: hp,
          shootTimer: 999,
          phaseTimer: 0,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 4.0,
          hitFlash: 0,
          scoreValue: Math.round(105 * dCfg.scoreMult),
          creditValue: Math.round(8 * dCfg.creditMult),
        });
      } else if (type === 'sentinel') {
        const hp = Math.round(64 * waveScale);
        sim.enemies.push({
          id: sim.nextId++,
          type,
          x,
          y: -36 + yOff,
          vx: opts?.vxOverride ?? (Math.random() > 0.5 ? 1 : -1) * 90 * dCfg.speedMult,
          vy: 108 * dCfg.speedMult,
          width: 40,
          height: 38,
          hp,
          maxHp: hp,
          shootTimer: ((0.88 + Math.random() * 0.5) / dCfg.fireRateMult) * (isElite ? 0.7 : 1),
          phaseTimer: 0,
          hitFlash: 0,
          scoreValue: Math.round(190 * dCfg.scoreMult * eliteScoreMult),
          creditValue: Math.round(13 * dCfg.creditMult * eliteCreditMult),
          isElite,
        });
      } else if (type === 'bomber') {
        const hp = Math.round(104 * waveScale);
        sim.enemies.push({
          id: sim.nextId++,
          type,
          x,
          y: -40 + yOff,
          vx: opts?.vxOverride ?? 0,
          vy: 82 * dCfg.speedMult,
          width: 54,
          height: 40,
          hp,
          maxHp: hp,
          shootTimer: (1.0 / dCfg.fireRateMult) * (isElite ? 0.7 : 1),
          phaseTimer: 0,
          hitFlash: 0,
          scoreValue: Math.round(280 * dCfg.scoreMult * eliteScoreMult),
          creditValue: Math.round(20 * dCfg.creditMult * eliteCreditMult),
          isElite,
        });
      }
    };

    const spawnFormation = (wave: number): number => {
      const sim = simRef.current;
      const w = sim.width;
      const center = Math.max(90, Math.min(w - 90, 90 + Math.random() * Math.max(40, w - 180)));
      const themeIndex = (wave - 1) % 4;
      const roll = Math.random();

      if (themeIndex === 1 && roll < 0.6) {
        // Asteroid storm cluster
        spawnEnemy('asteroid', Math.max(48, center - 54), { yOffset: 0, vxOverride: -25 });
        spawnEnemy('asteroid', center, { yOffset: -36, vxOverride: 15 });
        spawnEnemy('asteroid', Math.min(w - 48, center + 54), { yOffset: -18, vxOverride: 30 });
        return 3;
      }

      if (wave >= 2 && (themeIndex === 3 || roll > 0.74)) {
        // Elite Commander + 2 wingmen
        const eliteType: EnemyType = wave >= 4 ? 'bomber' : wave >= 3 ? 'sentinel' : 'interceptor';
        spawnEnemy(eliteType, center, { isElite: true });
        spawnEnemy('scout', Math.max(38, center - 52), { yOffset: -26, vxOverride: 0 });
        spawnEnemy('scout', Math.min(w - 38, center + 52), { yOffset: -26, vxOverride: 0 });
        soundEngine.playEliteAlert();
        addFloatingText(center, 58, '¡Objetivo Élite!', '#FDE047');
        return 3;
      }

      if (roll < 0.52) {
        // V-Wedge squadron
        const leadType: EnemyType = wave >= 2 && Math.random() > 0.45 ? 'interceptor' : 'scout';
        spawnEnemy(leadType, center, { yOffset: 0, vxOverride: 0 });
        spawnEnemy('scout', Math.max(38, center - 48), { yOffset: -32, vxOverride: 0 });
        spawnEnemy('scout', Math.min(w - 38, center + 48), { yOffset: -32, vxOverride: 0 });
        return 3;
      }

      // Flanking Pincers from left and right
      const flankType: EnemyType = wave >= 2 && Math.random() > 0.4 ? 'striker' : 'interceptor';
      spawnEnemy(flankType, Math.max(42, w * 0.2), { yOffset: 0 });
      spawnEnemy(flankType, Math.min(w - 42, w * 0.8), { yOffset: -16 });
      return 2;
    };

    const spawnPlayerProjectiles = () => {
      const sim = simRef.current;
      const p = sim.player;
      const spec = SHIP_MAP[p.shipId];
      const lvl = p.weaponLevel;
      const weaponUpgradeMult = 1 + (upgradesRef.current.weapon ?? 0) * 0.09;
      const baseDmg =
        spec.bulletDamage *
        (1 + (lvl - 1) * 0.18) *
        weaponUpgradeMult *
        sim.perks.damageMult;
      const color = spec.primaryColor;

      const tempHomingActive =
        p.homingTimer > 0 ||
        (p.specialActiveTimer > 0 && (p.shipId === 'specter' || p.shipId === 'sovereign'));

      const pushShot = (
        ox: number,
        oy: number,
        vx: number,
        vy: number,
        radius = 3.5,
        extra?: Partial<Projectile>
      ) => {
        const isCrit = Math.random() < sim.perks.critChance;
        const pierceTotal = (extra?.pierce ?? 1) + sim.perks.pierceBonus;
        sim.projectiles.push({
          id: sim.nextId++,
          x: p.x + ox,
          y: p.y + oy,
          vx,
          vy,
          radius,
          damage: baseDmg * (isCrit ? 2 : 1),
          isPlayer: true,
          color,
          isCrit,
          ...extra,
          homing: extra?.homing ?? tempHomingActive,
          pierce: pierceTotal > 1 ? pierceTotal : extra?.pierce,
        });
      };

      // Valkiria Omega Special Transformation Weaponry
      if (p.transformTimer > 0) {
        const omegaDmg = 24 * weaponUpgradeMult * sim.perks.damageMult;
        const pushOmega = (
          ox: number,
          oy: number,
          vx: number,
          vy: number,
          radius = 4.6,
          extra?: Partial<Projectile>
        ) => {
          const isCrit = Math.random() < sim.perks.critChance;
          const pierceTotal = (extra?.pierce ?? 1) + sim.perks.pierceBonus;
          sim.projectiles.push({
            id: sim.nextId++,
            x: p.x + ox,
            y: p.y + oy,
            vx,
            vy,
            radius,
            damage: omegaDmg * (isCrit ? 2 : 1),
            isPlayer: true,
            color: '#FACC15',
            isCrit,
            ...extra,
            pierce: pierceTotal > 1 ? pierceTotal : extra?.pierce,
          });
        };
        pushOmega(0, -28, 0, -780, 5.5);
        pushOmega(-12, -20, -45, -760, 4.4);
        pushOmega(12, -20, 45, -760, 4.4);
        pushOmega(-24, -10, -140, -730, 4.2, { homing: true, isMissile: true });
        pushOmega(24, -10, 140, -730, 4.2, { homing: true, isMissile: true });
        soundEngine.playShot(820);
        return;
      }

      if (spec.weaponType === 'twin_laser') {
        pushShot(-11, -14, 0, -680);
        pushShot(11, -14, 0, -680);
        if (lvl >= 2) pushShot(0, -22, 0, -700);
        if (lvl >= 3) {
          pushShot(-18, -8, -110, -660);
          pushShot(18, -8, 110, -660);
        }
        soundEngine.playShot(620);
      } else if (spec.weaponType === 'triple_fan') {
        pushShot(0, -22, 0, -700);
        pushShot(-10, -14, -125, -670);
        pushShot(10, -14, 125, -670);
        if (lvl >= 2) {
          pushShot(-15, -10, -220, -640);
          pushShot(15, -10, 220, -640);
        }
        if (lvl >= 3) {
          pushShot(-6, -18, 0, -720);
          pushShot(6, -18, 0, -720);
        }
        soundEngine.playShot(700);
      } else if (spec.weaponType === 'heavy_plasma') {
        pushShot(0, -20, 0, -600, 6.2, { pierce: lvl >= 2 ? 3 : 2 });
        if (lvl >= 2) {
          pushShot(-16, -8, 0, -590, 4.2);
          pushShot(16, -8, 0, -590, 4.2);
        }
        if (lvl >= 3) {
          pushShot(0, -24, 0, -630, 7.2, { pierce: 4 });
        }
        soundEngine.playShot(380);
      } else if (spec.weaponType === 'homing_twin') {
        pushShot(-12, -14, -22, -640, 3.8);
        pushShot(12, -14, 22, -640, 3.8);
        if (lvl >= 2) pushShot(0, -20, 0, -670, 4.0);
        if (lvl >= 3) {
          pushShot(-20, -6, -95, -620, 3.5);
          pushShot(20, -6, 95, -620, 3.5);
        }
        soundEngine.playShot(660);
      } else if (spec.weaponType === 'quad_thermal') {
        pushShot(-18, -10, -25, -690, 3.8);
        pushShot(-7, -18, 0, -710, 4.0);
        pushShot(7, -18, 0, -710, 4.0);
        pushShot(18, -10, 25, -690, 3.8);
        if (lvl >= 2) {
          pushShot(-24, -4, -135, -660, 3.6);
          pushShot(24, -4, 135, -660, 3.6);
        }
        if (lvl >= 3) {
          pushShot(0, -24, 0, -730, 5.2);
        }
        soundEngine.playShot(500);
      } else if (spec.weaponType === 'quint_astral') {
        pushShot(0, -24, 0, -740, 4.2);
        pushShot(-11, -18, -45, -720, 3.8);
        pushShot(11, -18, 45, -720, 3.8);
        pushShot(-21, -10, -130, -690, 3.5);
        pushShot(21, -10, 130, -690, 3.5);
        if (lvl >= 3) {
          pushShot(-15, -14, -220, -660, 3.5);
          pushShot(15, -14, 220, -660, 3.5);
        }
        soundEngine.playShot(760);
      }
    };

    const damagePlayer = () => {
      const sim = simRef.current;
      const p = sim.player;
      if (p.invulnTimer > 0 || p.transformTimer > 0 || sim.ended) return;

      sim.waveDamageTaken = true;
      if (sim.mission.kind === 'no_hit_kills') {
        sim.mission.progress = 0;
      }
      p.hitFlash = 0.22;
      p.invulnTimer = 1.25;
      p.shieldRegenTimer = 6.0;
      sim.combo = 1;
      sim.screenShake = Math.max(sim.screenShake, 10);
      soundEngine.playHit();
      soundEngine.vibrate([40, 25, 50]);
      spawnShockwave(p.x, p.y, 95, p.shield > 0 ? '#38BDF8' : '#F43F5E', 0.32);

      if (p.shield > 0) {
        p.shield -= 1;
        spawnExplosion(p.x, p.y, '#38BDF8', 16, 170);
        addFloatingText(p.x, p.y - 28, 'Escudo impactado', '#38BDF8');
      } else {
        p.hp -= 1;
        p.weaponLevel = Math.max(1, p.weaponLevel - 1);
        spawnExplosion(p.x, p.y, '#F43F5E', 22, 200);
        addFloatingText(p.x, p.y - 28, '-1 Casco', '#F87171');
      }

      if (p.hp <= 0) {
        p.hp = 0;
        sim.ended = true;
        soundEngine.stopMusic();
        soundEngine.playExplosion(true);
        soundEngine.vibrate([80, 40, 120]);
        spawnExplosion(p.x, p.y, '#F59E0B', 48, 280);
        spawnShockwave(p.x, p.y, 190, '#F59E0B', 0.45);
        onGameOver({
          score: sim.score,
          wave: sim.wave,
          kills: sim.kills,
          creditsEarned: sim.creditsEarned,
          bossesDefeated: sim.bossesDefeated,
          maxCombo: sim.maxCombo,
          transformsUsed: sim.transformsUsed,
          grazes: sim.grazes,
          flawlessWavesCompleted: sim.flawlessWavesCompleted,
        });
      }
    };

    const maybeDropPowerUp = (x: number, y: number, guaranteed = false) => {
      const sim = simRef.current;
      sim.killsSinceTransformDrop += 1;

      // Guaranteed periodic drop of the Transformation Core (much rarer so it feels special)
      if (sim.killsSinceTransformDrop >= 52 && sim.player.transformTimer <= 0) {
        sim.killsSinceTransformDrop = 0;
        sim.powerUps.push({
          id: sim.nextId++,
          x,
          y,
          vy: 96,
          type: 'transform',
          radius: 15,
          pulse: Math.random() * Math.PI * 2,
        });
        return;
      }

      const needsShield = sim.player.shield === 0;
      const dropChance = needsShield ? 0.21 : 0.16;
      if (!guaranteed && Math.random() > dropChance) return;
      const roll = Math.random();
      let type: PowerUpType = 'credits';
      if (roll < 0.035 && sim.killsSinceTransformDrop >= 26 && sim.player.transformTimer <= 0) {
        type = 'transform';
        sim.killsSinceTransformDrop = 0;
      } else if (roll < (needsShield ? 0.3 : 0.34)) type = 'weapon';
      else if (roll < (needsShield ? 0.65 : 0.58)) type = 'shield';
      else if (roll < 0.8) type = 'repair';
      else type = 'credits';

      sim.powerUps.push({
        id: sim.nextId++,
        x,
        y,
        vy: 100,
        type,
        radius: type === 'transform' ? 15 : 13,
        pulse: Math.random() * Math.PI * 2,
      });
    };

    const stepSimulation = (rawDt: number) => {
      const sim = simRef.current;
      const w = sim.width;
      const h = sim.height;
      const p = sim.player;
      const spec = SHIP_MAP[p.shipId];
      const isDrafting = pendingPerksRef.current !== null;
      const dt = isDrafting ? rawDt * 0.28 : rawDt;

      sim.time += dt;
      if (sim.screenShake > 0) sim.screenShake = Math.max(0, sim.screenShake - dt * 28);
      if (sim.waveBannerTimer > 0) sim.waveBannerTimer = Math.max(0, sim.waveBannerTimer - rawDt);

      // Parallax stars (accelerate during Frenzy or Valkiria Omega)
      const warpMult = p.transformTimer > 0 ? 1.85 : sim.combo >= 8 ? 1.5 : 1.0;
      for (const s of sim.stars) {
        s.y += s.speed * warpMult * dt;
        if (s.y > h + 4) {
          s.y = -4;
          s.x = Math.random() * w;
        }
      }

      if (sim.ended) return;

      // Player timers
      if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.specialCooldownTimer > 0) p.specialCooldownTimer = Math.max(0, p.specialCooldownTimer - dt);
      if (p.specialActiveTimer > 0) p.specialActiveTimer = Math.max(0, p.specialActiveTimer - dt);
      if (p.beamActiveTimer > 0) p.beamActiveTimer = Math.max(0, p.beamActiveTimer - dt);
      if (p.homingTimer > 0) p.homingTimer = Math.max(0, p.homingTimer - dt);

      if (p.transformTimer > 0) {
        p.transformTimer = Math.max(0, p.transformTimer - dt);
        if (p.transformTimer === 0) {
          p.invulnTimer = Math.max(p.invulnTimer, 0.9);
          spawnExplosion(p.x, p.y, spec.primaryColor, 18, 160);
          addFloatingText(p.x, p.y - 30, spec.name, spec.primaryColor);
        }
      }

      // Shield passive recharge only applies once a shield has been acquired via item
      if (p.shield > 0 && p.shield < p.maxShield) {
        p.shieldRegenTimer -= dt;
        if (p.shieldRegenTimer <= 0) {
          p.shield += 1;
          p.shieldRegenTimer = 9.5;
          addFloatingText(p.x, p.y - 26, '+1 Escudo', '#38BDF8');
        }
      }

      // Combo decay
      if (sim.combo > 1) {
        sim.comboTimer -= dt;
        if (sim.comboTimer <= 0) {
          sim.combo = 1;
        }
      }

      // Keyboard movement
      let moveX = 0;
      let moveY = 0;
      if (sim.keys.has('arrowleft') || sim.keys.has('a')) moveX -= 1;
      if (sim.keys.has('arrowright') || sim.keys.has('d')) moveX += 1;
      if (sim.keys.has('arrowup') || sim.keys.has('w')) moveY -= 1;
      if (sim.keys.has('arrowdown') || sim.keys.has('s')) moveY += 1;

      if (moveX !== 0 && moveY !== 0) {
        const inv = 1 / Math.SQRT2;
        moveX *= inv;
        moveY *= inv;
      }

      // Virtual joystick movement
      if (sim.pointer.active && controlSchemeRef.current === 'JOYSTICK') {
        const dx = sim.pointer.joyCurrentX - sim.pointer.joyOriginX;
        const dy = sim.pointer.joyCurrentY - sim.pointer.joyOriginY;
        const dist = Math.hypot(dx, dy);
        if (dist > 6) {
          const clamped = Math.min(1, dist / 46);
          moveX = (dx / dist) * clamped;
          moveY = (dy / dist) * clamped;
        }
      }

      const engineMoveMult = 1 + (upgradesRef.current.engine ?? 0) * 0.06;
      const baseActiveSpeed =
        p.transformTimer > 0 ? Math.max(460, spec.moveSpeed * 1.2) : spec.moveSpeed;
      const activeSpeed = baseActiveSpeed * engineMoveMult;
      p.x += moveX * activeSpeed * dt;
      p.y += moveY * activeSpeed * dt;
      p.tilt = moveX;

      // Clamp player within safe HUD bounds
      const minTopY = w < 640 ? 106 : 78;
      p.x = Math.min(Math.max(28, p.x), w - 28);
      p.y = Math.min(Math.max(minTopY, p.y), h - 96);

      // Firing
      const wantsFire =
        autoFireRef.current ||
        sim.keys.has(' ') ||
        sim.keys.has('z') ||
        sim.pointer.active;

      const isOverdrive =
        p.specialActiveTimer > 0 && (p.shipId === 'falcon' || p.shipId === 'sovereign');
      const frenzyMult = sim.combo >= 12 ? 0.78 : sim.combo >= 6 ? 0.88 : 1.0;
      const engineFireMult = Math.max(0.65, 1 - (upgradesRef.current.engine ?? 0) * 0.04);
      const baseInterval =
        (p.transformTimer > 0
          ? 0.1
          : isOverdrive
          ? spec.fireInterval * 0.42
          : spec.fireInterval * frenzyMult) *
        engineFireMult *
        sim.perks.fireRateMult;

      p.fireTimer -= dt;
      if (wantsFire && p.fireTimer <= 0) {
        p.fireTimer = baseInterval;
        spawnPlayerProjectiles();
      }

      // Orbital Escort Drones auto-fire
      if (sim.perks.droneCount > 0) {
        sim.droneFireTimer -= dt;
        if (sim.droneFireTimer <= 0) {
          sim.droneFireTimer = 0.62;
          const weaponUpgradeMult = 1 + (upgradesRef.current.weapon ?? 0) * 0.09;
          const droneDmg = 14 * weaponUpgradeMult * sim.perks.damageMult;
          for (let i = 0; i < sim.perks.droneCount; i++) {
            const ang = sim.time * 3.4 + (i * Math.PI * 2) / sim.perks.droneCount;
            const dx = p.x + Math.cos(ang) * 42;
            const dy = p.y + Math.sin(ang) * 18 - 4;
            sim.projectiles.push({
              id: sim.nextId++,
              x: dx,
              y: dy - 6,
              vx: 0,
              vy: -640,
              radius: 3.4,
              damage: droneDmg,
              isPlayer: true,
              color: '#38BDF8',
              homing: true,
            });
          }
        }
      }

      // Sync dynamic synthwave music intensity
      soundEngine.setMusicIntensity(
        sim.bossActive ? 'boss' : sim.combo >= 8 ? 'frenzy' : 'normal'
      );

      // Phoenix Solar Beam continuous damage (only hits enemies visibly in arena)
      if (p.beamActiveTimer > 0) {
        for (const en of sim.enemies) {
          if (!isEnemyTargetable(en)) continue;
          if (Math.abs(en.x - p.x) < en.width / 2 + 24 && en.y < p.y) {
            const armorMult = en.type === 'boss' && (en.bossArmorTimer ?? 0) > 0 ? 0.3 : 1;
            en.hp -= 190 * armorMult * dt;
            en.hitFlash = 0.06;
          }
        }
      }

      // Wave director & automatic time-based threat scaling
      const dCfg = getThreatProfile(sim.time, sim.wave);
      if (sim.waveClearDelay > 0) {
        sim.waveClearDelay -= rawDt;
        if (isDrafting && sim.waveClearDelay < 0.35) {
          sim.waveClearDelay = 0.35;
        }
        if (sim.waveClearDelay <= 0) {
          sim.wave += 1;
          sim.waveKills = 0;
          sim.waveSpawned = 0;
          sim.waveDamageTaken = false;
          sim.waveQuota = 26 + sim.wave * 9;
          sim.bossActive = sim.wave % 5 === 0;
          sim.bossEscortTimer = 5.0;
          const nextThreat = getThreatProfile(sim.time, sim.wave).threatLevel;
          const themeLabel = getWaveThemeLabel(sim.wave);
          sim.waveBannerText = sim.bossActive
            ? `Oleada ${sim.wave} · ${themeLabel}`
            : `Oleada ${sim.wave} · ${themeLabel} · x${nextThreat.toFixed(1)}`;
          sim.waveBannerTimer = 2.3;

          if (sim.bossActive) {
            spawnEnemy('boss');
          }
        }
      } else if (!sim.bossActive) {
        sim.spawnTimer -= dt;
        const maxOnScreen = Math.min(24, 11 + Math.floor(sim.wave * 1.4));
        if (
          sim.spawnTimer <= 0 &&
          sim.waveSpawned < sim.waveQuota &&
          sim.enemies.length < maxOnScreen
        ) {
          const baseIntervalSpawn = Math.max(0.28, (0.76 - sim.wave * 0.03) / dCfg.speedMult);
          const remainingQuota = sim.waveQuota - sim.waveSpawned;

          if (remainingQuota >= 3 && Math.random() < 0.42) {
            const count = spawnFormation(sim.wave);
            sim.waveSpawned += count;
            sim.spawnTimer = baseIntervalSpawn * 1.55;
          } else {
            sim.spawnTimer = baseIntervalSpawn;
            sim.waveSpawned += 1;

            const themeIndex = (sim.wave - 1) % 4;
            const r = Math.random();
            let type: EnemyType = 'scout';
            if (themeIndex === 1 && r < 0.36) type = 'asteroid';
            else if (sim.wave >= 4 && r > 0.8) type = 'bomber';
            else if (sim.wave >= 3 && r > 0.62) type = 'sentinel';
            else if (sim.wave >= 2 && r > 0.42) type = 'striker';
            else if (r > 0.22) type = 'interceptor';
            else if (r < 0.14) type = 'asteroid';
            spawnEnemy(type);
          }
        }
      }

      // Update projectiles
      let grazesThisFrame = 0;
      const nextProjectiles: Projectile[] = [];
      for (const proj of sim.projectiles) {
        if (proj.isPlayer && proj.homing && sim.enemies.length > 0) {
          // Mild steering toward nearest visible enemy
          let nearest: Enemy | null = null;
          let bestDist = Infinity;
          for (const en of sim.enemies) {
            if (!isEnemyTargetable(en)) continue;
            const d = Math.hypot(en.x - proj.x, en.y - proj.y);
            if (d < bestDist) {
              bestDist = d;
              nearest = en;
            }
          }
          if (nearest && bestDist < 420) {
            const speed = Math.hypot(proj.vx, proj.vy);
            const desiredAngle = Math.atan2(nearest.y - proj.y, nearest.x - proj.x);
            const curAngle = Math.atan2(proj.vy, proj.vx);
            let diff = desiredAngle - curAngle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const turn = Math.max(-5.2 * dt, Math.min(5.2 * dt, diff));
            const newAngle = curAngle + turn;
            proj.vx = Math.cos(newAngle) * speed;
            proj.vy = Math.sin(newAngle) * speed;
          }
        }

        proj.x += proj.vx * dt;
        proj.y += proj.vy * dt;

        // Player shots expire right at the visible top edge so off-screen enemies/bosses are never hit
        if (proj.isPlayer) {
          if (proj.x < -12 || proj.x > w + 12 || proj.y < 2 || proj.y > h + 20) {
            continue;
          }
        } else if (proj.x < -40 || proj.x > w + 40 || proj.y < -40 || proj.y > h + 50) {
          continue;
        }

        let consumed = false;
        if (proj.isPlayer) {
          for (const en of sim.enemies) {
            if (!isEnemyTargetable(en)) continue;
            if (proj.hitIds && proj.hitIds.includes(en.id)) continue;
            if (
              Math.abs(proj.x - en.x) < en.width * 0.52 + proj.radius &&
              Math.abs(proj.y - en.y) < en.height * 0.52 + proj.radius
            ) {
              const armorMult = en.type === 'boss' && (en.bossArmorTimer ?? 0) > 0 ? 0.3 : 1;
              en.hp -= proj.damage * armorMult;
              en.hitFlash = 0.08;
              spawnExplosion(
                proj.x,
                proj.y,
                armorMult < 1 ? '#38BDF8' : proj.isCrit ? '#FDE047' : proj.color,
                proj.isCrit ? 6 : 3,
                85
              );
              if (proj.isCrit && sim.floatingTexts.length < 18) {
                addFloatingText(proj.x, proj.y - 8, '¡CRÍTICO!', '#FDE047');
              }
              if (proj.pierce && proj.pierce > 1) {
                proj.pierce -= 1;
                if (!proj.hitIds) proj.hitIds = [en.id];
                else proj.hitIds.push(en.id);
              } else {
                consumed = true;
              }
              break;
            }
          }
        } else {
          const dist = Math.hypot(proj.x - p.x, proj.y - p.y);
          if (dist < 17 + proj.radius) {
            consumed = true;
            damagePlayer();
          } else if (!proj.grazed && dist < 38 + proj.radius && p.transformTimer <= 0) {
            proj.grazed = true;
            grazesThisFrame += 1;
            sim.grazes += 1;
            if (sim.mission.kind === 'grazes') {
              sim.mission.progress += 1;
            }
            const grazePts = sim.combo >= 8 ? 50 : 25;
            sim.score += grazePts;
            if (sim.combo > 1) {
              sim.comboTimer = Math.min(COMBO_DURATION, sim.comboTimer + 0.65);
            }
            spawnExplosion(proj.x, proj.y, '#38BDF8', 3, 60);
            addFloatingText(p.x, p.y - 30, `Roce +${grazePts}`, '#7DD3FC');
          }
        }

        if (!consumed) nextProjectiles.push(proj);
      }
      sim.projectiles = nextProjectiles;

      // Update enemies
      const remainingEnemies: Enemy[] = [];
      let killsThisFrame = 0;
      let bossesThisFrame = 0;
      const creditUpgradeMult =
        (1 + (upgradesRef.current.magnet ?? 0) * 0.12) * sim.perks.creditBonusMult;

      for (const en of sim.enemies) {
        if (en.hp <= 0) {
          killsThisFrame += 1;
          sim.kills += 1;
          sim.waveKills += 1;
          if (sim.mission.kind === 'kills' || sim.mission.kind === 'no_hit_kills') {
            sim.mission.progress += 1;
          } else if (sim.mission.kind === 'elites' && en.isElite) {
            sim.mission.progress += 1;
          }

          if (sim.perks.vampiricStacks > 0) {
            sim.vampiricKillCounter += 1;
            const threshold = Math.max(10, 25 - (sim.perks.vampiricStacks - 1) * 7);
            if (sim.vampiricKillCounter >= threshold) {
              sim.vampiricKillCounter = 0;
              if (p.hp < p.maxHp) {
                p.hp = Math.min(p.maxHp, p.hp + 1);
                addFloatingText(p.x, p.y - 34, '+1 Casco (Nanobots)', '#10B981');
                soundEngine.playPowerUp();
              }
            }
          }

          const prevCombo = sim.combo;
          sim.combo = Math.min(15, sim.combo + 1);
          sim.comboTimer = COMBO_DURATION;
          sim.maxCombo = Math.max(sim.maxCombo, sim.combo);

          if (prevCombo < 8 && sim.combo >= 8) {
            soundEngine.playFrenzy();
            soundEngine.vibrate([18, 20, 28]);
            spawnShockwave(p.x, p.y, 110, '#FACC15', 0.35);
            addFloatingText(p.x, p.y - 44, '¡FRENESÍ x8!', '#FACC15');
          }

          const gainedScore = Math.round(en.scoreValue * (1 + (sim.combo - 1) * 0.15));
          sim.score += gainedScore;
          sim.creditsEarned += Math.round(en.creditValue * creditUpgradeMult);

          const isBoss = en.type === 'boss';
          if (isBoss) {
            bossesThisFrame += 1;
            sim.bossesDefeated += 1;
            sim.bossActive = false;
            sim.waveKills = sim.waveQuota;
            sim.screenShake = 14;
            soundEngine.vibrate([50, 30, 70]);
            spawnShockwave(en.x, en.y, 175, '#F43F5E', 0.45);
            maybeDropPowerUp(en.x - 24, en.y, true);
            maybeDropPowerUp(en.x + 24, en.y, true);
          } else {
            if (en.isElite) {
              soundEngine.vibrate(18);
              spawnShockwave(en.x, en.y, 82, '#FACC15', 0.32);
            } else {
              spawnShockwave(en.x, en.y, 44, '#F59E0B', 0.22);
            }
            maybeDropPowerUp(en.x, en.y, Boolean(en.isElite));
          }

          soundEngine.playExplosion(isBoss || Boolean(en.isElite));
          spawnExplosion(
            en.x,
            en.y,
            isBoss ? '#F43F5E' : en.isElite ? '#FACC15' : en.type === 'asteroid' ? '#94A3B8' : '#F59E0B',
            isBoss ? 48 : en.isElite ? 24 : 14,
            isBoss ? 260 : 165
          );
          addFloatingText(en.x, en.y, `+${gainedScore}`, '#FDE68A');
          continue;
        }

        if (en.hitFlash > 0) en.hitFlash = Math.max(0, en.hitFlash - dt);
        en.phaseTimer += dt;

        if (en.type === 'boss') {
          if ((en.bossArmorTimer ?? 0) > 0) {
            en.bossArmorTimer = Math.max(0, (en.bossArmorTimer ?? 0) - dt);
          }

          const currentPhase = en.bossPhase ?? 1;
          if (currentPhase === 1 && en.hp <= en.maxHp * 0.65) {
            en.bossPhase = 2;
            en.bossArmorTimer = 1.6;
            sim.bossEscortTimer = 0.6;
            sim.screenShake = Math.max(sim.screenShake, 7);
            spawnShockwave(en.x, en.y, 140, '#38BDF8', 0.42);
            addFloatingText(en.x, en.y + 42, '¡Fase 2: Escolta armada!', '#7DD3FC');
            soundEngine.vibrate([25, 25, 25]);
          } else if (currentPhase <= 2 && en.hp <= en.maxHp * 0.35) {
            en.bossPhase = 3;
            en.bossArmorTimer = 1.8;
            sim.bossEscortTimer = 0.5;
            sim.screenShake = Math.max(sim.screenShake, 10);
            spawnShockwave(en.x, en.y, 165, '#F43F5E', 0.46);
            addFloatingText(en.x, en.y + 42, '¡MODO FURIA!', '#FB7185');
            soundEngine.playBossWarning();
            soundEngine.vibrate([40, 25, 45]);
          }

          const phase = en.bossPhase ?? 1;
          const enraged = phase >= 3;
          const bossSpeedMult = phase === 3 ? 1.55 : phase === 2 ? 1.24 : 1.0;
          const bossMinY = w < 640 ? 196 : 168;
          const bossHoverY = Math.min(Math.max(bossMinY, h * 0.25), 220);

          if (en.y < bossHoverY) {
            en.y += en.vy * dt;
          } else {
            const strafeSurge = 1 + 0.22 * Math.sin(en.phaseTimer * 1.5);
            en.x += en.vx * bossSpeedMult * strafeSurge * dt;
            en.y = bossHoverY + Math.sin(en.phaseTimer * 1.65) * 14;
            if (en.x < 78) {
              en.x = 78;
              en.vx = Math.abs(en.vx);
            } else if (en.x > w - 78) {
              en.x = w - 78;
              en.vx = -Math.abs(en.vx);
            }
          }

          if (phase >= 2) {
            sim.bossEscortTimer -= dt;
            if (sim.bossEscortTimer <= 0 && sim.enemies.length < (enraged ? 5 : 4)) {
              sim.bossEscortTimer = enraged ? 4.3 : 5.4;
              spawnEnemy('interceptor', Math.max(40, en.x - 75));
              spawnEnemy(enraged && sim.wave >= 10 ? 'sentinel' : 'striker', Math.min(w - 40, en.x + 75));
            }
          }

          if (en.y >= 146) {
            en.shootTimer -= dt;
          }
          if (en.shootTimer <= 0 && en.y >= 146) {
            const baseRate = enraged ? 0.52 : phase === 2 ? 0.66 : 0.78;
            en.shootTimer = baseRate / dCfg.fireRateMult;
            en.bossPattern = ((en.bossPattern ?? 0) + 1) % 4;
            const bSpd = dCfg.bulletSpeedMult * 1.12;

            if (en.bossPattern === 0) {
              // Wide 7-way (Phase 1) or 9-way fan (Phase 2/3)
              const half = phase >= 2 ? 4 : 3;
              for (let i = -half; i <= half; i++) {
                const ang = Math.PI / 2 + i * (phase >= 2 ? 0.17 : 0.2);
                sim.projectiles.push({
                  id: sim.nextId++,
                  x: en.x,
                  y: en.y + 30,
                  vx: Math.cos(ang) * 265 * bSpd,
                  vy: Math.sin(ang) * 265 * bSpd,
                  radius: 5.5,
                  damage: 1,
                  isPlayer: false,
                  color: '#FB7185',
                });
              }
            } else if (en.bossPattern === 1) {
              // Aimed 3-way (Phase 1) or 5-way spread (Phase 2/3)
              const ang = Math.atan2(p.y - en.y, p.x - en.x);
              const angles = phase >= 2 ? [-0.22, -0.11, 0, 0.11, 0.22] : [-0.12, 0, 0.12];
              angles.forEach((off) => {
                sim.projectiles.push({
                  id: sim.nextId++,
                  x: en.x + off * 90,
                  y: en.y + 26,
                  vx: Math.cos(ang + off) * 330 * bSpd,
                  vy: Math.sin(ang + off) * 330 * bSpd,
                  radius: 5,
                  damage: 1,
                  isPlayer: false,
                  color: '#F43F5E',
                });
              });
            } else if (en.bossPattern === 2) {
              // Rotating bullet ring (10 -> 14 bullets; Phase 3 adds inner reverse ring)
              const count = phase >= 2 ? 14 : 10;
              const offset = en.phaseTimer * 1.6;
              for (let i = 0; i < count; i++) {
                const ang = offset + (i * Math.PI * 2) / count;
                sim.projectiles.push({
                  id: sim.nextId++,
                  x: en.x,
                  y: en.y + 10,
                  vx: Math.cos(ang) * 235 * bSpd,
                  vy: Math.sin(ang) * 235 * bSpd,
                  radius: 5,
                  damage: 1,
                  isPlayer: false,
                  color: '#FBBF24',
                });
              }
              if (enraged) {
                for (let i = 0; i < 6; i++) {
                  const ang = -offset + (i * Math.PI * 2) / 6;
                  sim.projectiles.push({
                    id: sim.nextId++,
                    x: en.x,
                    y: en.y + 10,
                    vx: Math.cos(ang) * 185 * bSpd,
                    vy: Math.sin(ang) * 185 * bSpd,
                    radius: 4.8,
                    damage: 1,
                    isPlayer: false,
                    color: '#F97316',
                  });
                }
              }
            } else {
              // Heavy wing barrage + aimed center double-tap
              [-50, -24, 24, 50].forEach((ox) => {
                sim.projectiles.push({
                  id: sim.nextId++,
                  x: en.x + ox,
                  y: en.y + 24,
                  vx: ox * 1.05,
                  vy: 295 * bSpd,
                  radius: 5.5,
                  damage: 1,
                  isPlayer: false,
                  color: '#FB7185',
                });
              });
              const centerAng = Math.atan2(p.y - en.y, p.x - en.x);
              [-10, 10].forEach((ox) => {
                sim.projectiles.push({
                  id: sim.nextId++,
                  x: en.x + ox,
                  y: en.y + 30,
                  vx: Math.cos(centerAng) * 320 * bSpd,
                  vy: Math.sin(centerAng) * 320 * bSpd,
                  radius: 5,
                  damage: 1,
                  isPlayer: false,
                  color: '#FDE047',
                });
              });
            }
          }
        } else if (en.type === 'striker') {
          if (!en.aimLocked) {
            // Track player horizontally for brief moment before locking
            en.y += en.vy * 0.55 * dt;
            const dx = p.x - en.x;
            en.x += Math.sign(dx) * Math.min(Math.abs(dx), 140 * dt);
            en.aimTimer = (en.aimTimer ?? 0.75) - dt;
            if (en.aimTimer <= 0 || en.y > h * 0.35) {
              en.aimLocked = true;
              en.aimTimer = 0;
              en.vy = 540 * dCfg.speedMult;
              en.vx = 0;
            }
          } else {
            en.y += en.vy * dt;
          }
          en.x = Math.min(Math.max(24, en.x), w - 24);
        } else if (en.type === 'asteroid') {
          en.x += en.vx * dt;
          en.y += en.vy * dt;
          en.angle = (en.angle ?? 0) + (en.spin ?? 2) * dt;
          if (en.x < 24 || en.x > w - 24) en.vx *= -1;
        } else {
          if (en.type === 'interceptor') {
            en.vx = Math.sin(en.phaseTimer * 4.8) * 165 * dCfg.speedMult;
          } else if (en.type === 'sentinel') {
            if (en.x < 36 || en.x > w - 36) en.vx *= -1;
          }

          en.x += en.vx * dt;
          en.y += en.vy * dt;
          en.x = Math.min(Math.max(24, en.x), w - 24);

          en.shootTimer -= dt;
          const bSpd = dCfg.bulletSpeedMult * 1.12;
          if (en.shootTimer <= 0 && en.y > 40 && en.y < h * 0.72) {
            if (en.type === 'scout') {
              en.shootTimer = (1.35 + Math.random() * 0.75) / dCfg.fireRateMult;
              sim.projectiles.push({
                id: sim.nextId++,
                x: en.x,
                y: en.y + 16,
                vx: en.isElite ? (p.x - en.x) * 0.35 : 0,
                vy: (275 + sim.wave * 11) * bSpd,
                radius: 4.3,
                damage: 1,
                isPlayer: false,
                color: '#F87171',
              });
            } else if (en.type === 'interceptor') {
              en.shootTimer = (1.2 + Math.random() * 0.55) / dCfg.fireRateMult;
              if (sim.wave >= 2 || en.isElite) {
                const ang = Math.atan2(p.y - en.y, p.x - en.x);
                [-0.18, 0.18].forEach((off) => {
                  sim.projectiles.push({
                    id: sim.nextId++,
                    x: en.x,
                    y: en.y + 16,
                    vx: Math.cos(ang + off) * (265 + sim.wave * 9) * bSpd,
                    vy: Math.sin(ang + off) * (265 + sim.wave * 9) * bSpd,
                    radius: 4.2,
                    damage: 1,
                    isPlayer: false,
                    color: '#FB923C',
                  });
                });
              } else {
                [-72, 72].forEach((vxOff) => {
                  sim.projectiles.push({
                    id: sim.nextId++,
                    x: en.x,
                    y: en.y + 16,
                    vx: vxOff,
                    vy: (265 + sim.wave * 9) * bSpd,
                    radius: 4.2,
                    damage: 1,
                    isPlayer: false,
                    color: '#FB923C',
                  });
                });
              }
            } else if (en.type === 'sentinel') {
              en.shootTimer = 1.28 / dCfg.fireRateMult;
              const ang = Math.atan2(p.y - en.y, p.x - en.x);
              const offsets = en.isElite ? [-0.22, 0, 0.22] : sim.wave >= 3 ? [-0.14, 0.14] : [0];
              offsets.forEach((off) => {
                sim.projectiles.push({
                  id: sim.nextId++,
                  x: en.x,
                  y: en.y + 18,
                  vx: Math.cos(ang + off) * 295 * bSpd,
                  vy: Math.sin(ang + off) * 295 * bSpd,
                  radius: 4.8,
                  damage: 1,
                  isPlayer: false,
                  color: '#A5B4FC',
                });
              });
            } else if (en.type === 'bomber') {
              en.shootTimer = 1.5 / dCfg.fireRateMult;
              const spreadCount = en.isElite || sim.wave >= 4 ? 2 : 1;
              for (let i = -spreadCount; i <= spreadCount; i++) {
                const ang = Math.PI / 2 + i * 0.24;
                sim.projectiles.push({
                  id: sim.nextId++,
                  x: en.x,
                  y: en.y + 20,
                  vx: Math.cos(ang) * 255 * bSpd,
                  vy: Math.sin(ang) * 255 * bSpd,
                  radius: 5,
                  damage: 1,
                  isPlayer: false,
                  color: '#FBBF24',
                });
              }
            }
          }
        }

        // Collision with player ship
        if (
          Math.abs(en.x - p.x) < en.width * 0.44 + 17 &&
          Math.abs(en.y - p.y) < en.height * 0.44 + 17
        ) {
          damagePlayer();
          if (en.type !== 'boss') {
            en.hp -= 50;
          }
        }

        if (en.y > h + 50) {
          if (!sim.bossActive) {
            sim.waveKills += 1;
          }
          continue;
        }

        remainingEnemies.push(en);
      }
      sim.enemies = remainingEnemies;

      // Check in-run mission completion
      if (sim.mission.progress >= sim.mission.target) {
        const cr = sim.mission.rewardCredits;
        sim.creditsEarned += cr;
        sim.score += sim.mission.rewardScore;
        spawnShockwave(p.x, p.y, 120, '#10B981', 0.36);
        addFloatingText(p.x, p.y - 48, `Misión +${cr} CR`, '#34D399');
        soundEngine.playAchievement();
        soundEngine.vibrate([20, 30, 35]);
        sim.missionIndex += 1;
        sim.mission = createNextMission(sim.missionIndex, sim.wave);
      }

      // Live non-blocking tactic countdown between waves (real-time seconds during slow-motion)
      if (pendingPerksRef.current !== null) {
        sim.perkDraftTimer -= rawDt;
        if (sim.perkDraftTimer <= 0) {
          sim.perkDraftTimer = 0;
          pendingPerksRef.current = null;
          setPendingPerks(null);
          sim.waveClearDelay = Math.min(sim.waveClearDelay, 0.25);
          addFloatingText(
            p.x,
            p.y - 34,
            sim.activeTacticName ? `Mantiene: ${sim.activeTacticName}` : 'Sin cambio de táctica',
            '#94A3B8'
          );
        }
      }

      // Check wave clear -> empty-space breather + floating non-blocking tactic selector
      let flawlessAdded = 0;
      if (
        !sim.bossActive &&
        sim.waveClearDelay <= 0 &&
        sim.waveKills >= sim.waveQuota &&
        sim.enemies.length === 0 &&
        !pendingPerksRef.current
      ) {
        if (!sim.waveDamageTaken) {
          sim.flawlessWavesCompleted += 1;
          flawlessAdded = 1;
          const flawlessCr = Math.round(50 * creditUpgradeMult);
          addFloatingText(p.x, p.y - 46, `Oleada perfecta +${flawlessCr} CR`, '#10B981');
          sim.creditsEarned += flawlessCr;
        }
        soundEngine.vibrate(20);
        const choices = pickRandomPerks(
          3,
          sim.perks.droneCount,
          unlockedPerksRef.current
        );
        pendingPerksRef.current = choices;
        setPendingPerks(choices);
        sim.perkDraftTimer = TACTIC_DRAFT_DURATION;
        sim.waveClearDelay = TACTIC_DRAFT_DURATION + 0.35;
      }

      if (killsThisFrame > 0 || bossesThisFrame > 0 || flawlessAdded > 0 || grazesThisFrame > 0) {
        onLiveProgress({
          killsAdded: killsThisFrame,
          bossesAdded: bossesThisFrame,
          flawlessWavesAdded: flawlessAdded,
          grazesAdded: grazesThisFrame,
          currentScore: sim.score,
          currentWave: sim.wave,
          currentCombo: sim.combo,
          transformsUsed: sim.transformsUsed,
        });
      }

      // Power-ups update (with magnetic pull when close)
      const magnetRadius =
        135 * (1 + (upgradesRef.current.magnet ?? 0) * 0.25) * sim.perks.magnetMult;
      const nextPowerUps: PowerUp[] = [];
      for (const pu of sim.powerUps) {
        pu.y += pu.vy * dt;
        const dx = p.x - pu.x;
        const dy = p.y - pu.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 1 && dist < magnetRadius) {
          const pull = (1 - dist / magnetRadius) * 380 + 120;
          pu.x += (dx / dist) * pull * dt;
          pu.y += (dy / dist) * pull * dt;
        }
        if (dist < pu.radius + 26) {
          if (pu.type === 'transform') {
            soundEngine.playSpecial();
            soundEngine.vibrate(25);
            const omegaDur = TRANSFORM_DURATION * (1 + (upgradesRef.current.hull ?? 0) * 0.12);
            p.transformTimer = omegaDur;
            sim.transformsUsed += 1;
            sim.screenShake = Math.max(sim.screenShake, 8);
            spawnShockwave(p.x, p.y, 140, '#FACC15', 0.38);
            spawnExplosion(p.x, p.y, '#FACC15', 32, 240);
            addFloatingText(p.x, p.y - 36, '¡Valkiria Omega!', '#FDE047');
            onLiveProgress({
              currentScore: sim.score,
              currentWave: sim.wave,
              currentCombo: sim.combo,
              transformsUsed: sim.transformsUsed,
            });
          } else {
            soundEngine.playPowerUp();
            soundEngine.vibrate(15);
            if (pu.type === 'shield') {
              const wasZero = p.shield === 0;
              p.shield = Math.min(p.maxShield, p.shield + 1);
              p.shieldRegenTimer = 9.5;
              addFloatingText(
                p.x,
                p.y - 26,
                wasZero ? '¡Escudo activado!' : '+1 Escudo',
                '#38BDF8'
              );
            } else if (pu.type === 'weapon') {
              p.weaponLevel = Math.min(3, p.weaponLevel + 1);
              sim.score += 100;
              addFloatingText(p.x, p.y - 26, `Arma Nv.${p.weaponLevel}`, '#F59E0B');
            } else if (pu.type === 'repair') {
              p.hp = Math.min(p.maxHp, p.hp + 1);
              addFloatingText(p.x, p.y - 26, '+1 Casco', '#10B981');
            } else if (pu.type === 'credits') {
              const crAmt = Math.round(25 * creditUpgradeMult);
              sim.creditsEarned += crAmt;
              addFloatingText(p.x, p.y - 26, `+${crAmt} CR`, '#FACC15');
            }
          }
          continue;
        }
        if (pu.y < h + 30) nextPowerUps.push(pu);
      }
      sim.powerUps = nextPowerUps;

      // Shockwaves, Particles & Floating text
      sim.shockwaves = sim.shockwaves.filter((sw) => {
        sw.life -= dt;
        sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 10);
        return sw.life > 0;
      });

      sim.particles = sim.particles.filter((pt) => {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        return pt.life > 0;
      });

      sim.floatingTexts = sim.floatingTexts.filter((ft) => {
        ft.y += ft.vy * dt;
        ft.life -= dt;
        return ft.life > 0;
      });
    };

    const renderScene = () => {
      const sim = simRef.current;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = sim.width;
      const h = sim.height;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Deep space background
      ctx.fillStyle = '#060913';
      ctx.fillRect(0, 0, w, h);

      // Subtle atmospheric nebula glow
      const neb = ctx.createRadialGradient(w * 0.5, h * 0.35, 30, w * 0.5, h * 0.35, Math.max(w, h) * 0.65);
      neb.addColorStop(0, 'rgba(30, 58, 138, 0.14)');
      neb.addColorStop(0.55, 'rgba(15, 23, 42, 0.08)');
      neb.addColorStop(1, 'rgba(6, 9, 19, 0)');
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      if (sim.screenShake > 0.2) {
        const sx = (Math.random() - 0.5) * sim.screenShake;
        const sy = (Math.random() - 0.5) * sim.screenShake;
        ctx.translate(sx, sy);
      }

      // Stars
      for (const s of sim.stars) {
        ctx.fillStyle = `rgba(226, 232, 240, ${s.alpha})`;
        ctx.fillRect(s.x, s.y, s.size, s.size);
      }

      // Phoenix Solar Beam
      const p = sim.player;
      if (p.beamActiveTimer > 0 && !sim.ended) {
        const beamGrad = ctx.createLinearGradient(p.x - 24, 0, p.x + 24, 0);
        beamGrad.addColorStop(0, 'rgba(244, 63, 94, 0)');
        beamGrad.addColorStop(0.25, 'rgba(244, 63, 94, 0.65)');
        beamGrad.addColorStop(0.5, 'rgba(255, 241, 242, 0.95)');
        beamGrad.addColorStop(0.75, 'rgba(244, 63, 94, 0.65)');
        beamGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
        ctx.fillStyle = beamGrad;
        ctx.fillRect(p.x - 26, 0, 52, p.y - 16);
      }

      // Power-ups
      for (const pu of sim.powerUps) {
        drawPowerUp(ctx, pu, sim.time);
      }

      // Projectiles
      drawProjectiles(ctx, sim.projectiles);

      // Enemies
      for (const en of sim.enemies) {
        drawEnemy(ctx, en, sim.time);
      }

      // Player ship (or Valkiria Omega transformation) & orbital drones
      if (!sim.ended) {
        if (p.transformTimer > 0) {
          drawOmegaShip(
            ctx,
            p.x,
            p.y,
            1.15,
            sim.time,
            p.tilt,
            p.transformTimer < 1.8
          );
        } else {
          drawShip(ctx, p.shipId, p.x, p.y, 1.05, sim.time, {
            tilt: p.tilt,
            hitFlash: p.hitFlash,
            shieldRatio: p.shield / Math.max(1, p.maxShield),
            invulnerable: p.invulnTimer > 0,
            overdrive: p.specialActiveTimer > 0,
          });
        }
        drawDrones(ctx, p.x, p.y, sim.perks.droneCount, sim.time);
      }

      // Shockwaves, Particles & floating texts
      drawShockwaves(ctx, sim.shockwaves);
      drawParticles(ctx, sim.particles);
      drawFloatingTexts(ctx, sim.floatingTexts);

      // Virtual Joystick overlay when active
      if (sim.pointer.active && controlSchemeRef.current === 'JOYSTICK') {
        ctx.save();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sim.pointer.joyOriginX, sim.pointer.joyOriginY, 46, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const dx = sim.pointer.joyCurrentX - sim.pointer.joyOriginX;
        const dy = sim.pointer.joyCurrentY - sim.pointer.joyOriginY;
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(46, dist);
        const ang = Math.atan2(dy, dx);
        const kx = sim.pointer.joyOriginX + Math.cos(ang) * clamped;
        const ky = sim.pointer.joyOriginY + Math.sin(ang) * clamped;

        ctx.fillStyle = 'rgba(56, 189, 248, 0.7)';
        ctx.beginPath();
        ctx.arc(kx, ky, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      if (gameStateRef.current === 'PLAYING') {
        if (showTutorialRef.current) {
          const sim = simRef.current;
          sim.time += dt;
          for (const s of sim.stars) {
            s.y += s.speed * 0.45 * dt;
            if (s.y > sim.height + 4) {
              s.y = -4;
              s.x = Math.random() * sim.width;
            }
          }
        } else {
          stepSimulation(dt);
        }
      }
      renderScene();

      hudSyncAcc += dt;
      if (hudSyncAcc >= 0.08) {
        hudSyncAcc = 0;
        const sim = simRef.current;
        const p = sim.player;
        const spec = SHIP_MAP[p.shipId];
        const boss = sim.enemies.find((e) => e.type === 'boss') ?? null;
        const omegaDur = TRANSFORM_DURATION * (1 + (upgradesRef.current.hull ?? 0) * 0.12);

        setHud({
          hp: p.hp,
          maxHp: p.maxHp,
          shield: p.shield,
          maxShield: p.maxShield,
          score: sim.score,
          wave: sim.wave,
          combo: sim.combo,
          comboTimerRatio: sim.combo > 1 ? Math.max(0, sim.comboTimer / COMBO_DURATION) : 0,
          frenzyActive: sim.combo >= 8,
          creditsEarned: sim.creditsEarned,
          weaponLevel: p.weaponLevel,
          specialReadyIn: p.specialCooldownTimer,
          specialMaxCooldown: spec.specialCooldown * sim.perks.cooldownMult,
          specialActiveRemaining: p.specialActiveTimer,
          transformRemaining: p.transformTimer,
          transformDuration: omegaDur,
          homingRemaining: p.homingTimer,
          activeShipId: p.shipId,
          bossName: boss ? `Acorazado Sector ${sim.wave}` : null,
          bossHp: boss ? Math.max(0, boss.hp) : 0,
          bossMaxHp: boss ? boss.maxHp : 1,
          waveBanner: sim.waveBannerTimer > 0 ? sim.waveBannerText : null,
          threatLevel: getThreatProfile(sim.time, sim.wave).threatLevel,
          mission: { ...sim.mission },
          perkDraftRemaining: Math.max(0, sim.perkDraftTimer),
          perkDraftDuration: TACTIC_DRAFT_DURATION,
          activeTacticName: sim.activeTacticName,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [addFloatingText, onGameOver, onLiveProgress, spawnExplosion, spawnShockwave]);

  // Pointer / Touch handlers on canvas
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameStateRef.current !== 'PLAYING' || showTutorialRef.current) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = simRef.current.pointer;
    pt.active = true;
    pt.pointerId = e.pointerId;
    pt.lastX = e.clientX;
    pt.lastY = e.clientY;
    pt.joyOriginX = e.clientX;
    pt.joyOriginY = e.clientY;
    pt.joyCurrentX = e.clientX;
    pt.joyCurrentY = e.clientY;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameStateRef.current !== 'PLAYING') return;
    const sim = simRef.current;
    const pt = sim.pointer;
    if (!pt.active || pt.pointerId !== e.pointerId) return;

    if (controlSchemeRef.current === 'DRAG') {
      const dx = e.clientX - pt.lastX;
      const dy = e.clientY - pt.lastY;
      const minTopY = sim.width < 640 ? 106 : 78;
      sim.player.x = Math.min(Math.max(28, sim.player.x + dx), sim.width - 28);
      sim.player.y = Math.min(Math.max(minTopY, sim.player.y + dy), sim.height - 96);
      sim.player.tilt = Math.max(-1, Math.min(1, dx * 0.08));
    } else {
      pt.joyCurrentX = e.clientX;
      pt.joyCurrentY = e.clientY;
    }

    pt.lastX = e.clientX;
    pt.lastY = e.clientY;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = simRef.current.pointer;
    if (pt.pointerId === e.pointerId) {
      pt.active = false;
      pt.pointerId = -1;
      simRef.current.player.tilt = 0;
    }
  };

  const activeSpec = SHIP_MAP[hud.activeShipId];
  const specialReady = hud.specialReadyIn <= 0.05;
  const isTransformed = hud.transformRemaining > 0.05;

  return (
    <div className="fixed inset-0 select-none overflow-hidden bg-[#060913]">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="block h-full w-full touch-none cursor-crosshair"
      />

      {/* Compact Top HUD (safe-area cleared below mobile front camera/notch) */}
      <header className="pointer-events-none fixed top-0 left-0 right-0 z-20 flex items-center justify-between gap-3 px-3 pb-2.5 pt-[max(2.6rem,calc(env(safe-area-inset-top,0px)+0.75rem))] sm:px-5 sm:py-2.5 bg-gradient-to-b from-[#060913]/95 via-[#060913]/75 to-transparent">
        {/* Hull & Shield */}
        <div className="pointer-events-auto flex items-center gap-3">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-200 tabular-nums">
              <span>Casco {hud.hp}/{hud.maxHp}</span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span className={hud.shield > 0 ? 'text-sky-300' : 'text-slate-400'}>
                Escudo {hud.shield}/{hud.maxShield}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="h-1.5 w-20 sm:w-28 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-emerald-400 transition-all duration-150"
                  style={{ width: `${(hud.hp / Math.max(1, hud.maxHp)) * 100}%` }}
                />
              </div>
              <div className="h-1.5 w-14 sm:w-20 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-sky-400 transition-all duration-150"
                  style={{ width: `${(hud.shield / Math.max(1, hud.maxShield)) * 100}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Score, Wave & Combo */}
        <div className="flex items-center gap-3 sm:gap-5 text-center">
          <div>
            <div className="text-[11px] text-slate-400 leading-none">Puntos</div>
            <div className="font-mono-num text-base sm:text-xl font-bold text-white leading-tight">
              {hud.score.toLocaleString('es-ES')}
            </div>
          </div>
          <div className="h-6 w-px bg-white/10" aria-hidden="true" />
          <div>
            <div className="text-[11px] text-slate-400 leading-none">Oleada</div>
            <div className="font-mono-num text-base sm:text-xl font-bold text-amber-400 leading-tight">
              {hud.wave}
            </div>
          </div>
          <div className="hidden sm:block h-6 w-px bg-white/10" aria-hidden="true" />
          <div className="hidden sm:block">
            <div className="text-[11px] text-slate-400 leading-none">Amenaza</div>
            <div className="font-mono-num text-base sm:text-xl font-bold text-slate-200 leading-tight">
              x{hud.threatLevel.toFixed(1)}
            </div>
          </div>
          {hud.combo > 1 && (
            <>
              <div className="h-6 w-px bg-white/10" aria-hidden="true" />
              <div className="min-w-[54px]">
                <div
                  className={`text-[10px] leading-none font-semibold ${
                    hud.frenzyActive ? 'text-amber-300' : 'text-sky-300'
                  }`}
                >
                  {hud.frenzyActive ? 'FRENESÍ' : 'Combo'}
                </div>
                <div
                  className={`font-mono-num text-sm sm:text-lg font-bold leading-tight ${
                    hud.frenzyActive ? 'text-amber-400' : 'text-sky-400'
                  }`}
                >
                  x{hud.combo}
                </div>
                <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full transition-all duration-75 ${
                      hud.frenzyActive ? 'bg-amber-400' : 'bg-sky-400'
                    }`}
                    style={{ width: `${hud.comboTimerRatio * 100}%` }}
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Credits + Pause */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <div className="hidden md:flex items-center gap-1.5 pr-2 text-xs font-medium text-amber-300 font-mono-num">
            <span>+{hud.creditsEarned} CR</span>
          </div>
          <button
            type="button"
            onClick={onPauseToggle}
            aria-label={gameState === 'PAUSED' ? 'Reanudar partida' : 'Pausar partida'}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-slate-900/75 text-slate-200 hover:bg-slate-800 transition-colors"
          >
            {gameState === 'PAUSED' ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Compact Live In-Run Mission Progress */}
      {gameState === 'PLAYING' && !hud.bossName && !showTutorial && !pendingPerks && (
        <div className="pointer-events-none fixed top-[98px] sm:top-14 left-3 z-10 sm:left-5 max-w-[235px] rounded-xl border border-white/10 bg-slate-950/65 px-2.5 py-1.5 backdrop-blur-sm">
          <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-200">
            <span className="leading-tight">{hud.mission.label}</span>
            <span className="shrink-0 font-mono-num text-emerald-300">
              {hud.mission.progress}/{hud.mission.target}
            </span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-emerald-400 transition-all duration-150"
                style={{
                  width: `${Math.min(100, (hud.mission.progress / Math.max(1, hud.mission.target)) * 100)}%`,
                }}
              />
            </div>
            <span className="font-mono-num text-[10px] text-amber-300">
              +{hud.mission.rewardCredits} CR
            </span>
          </div>
        </div>
      )}

      {/* Compact Boss HP Bar (sits directly under Top HUD, clear of boss arena position) */}
      {hud.bossName && (
        <div className="pointer-events-none fixed top-[102px] sm:top-[62px] left-1/2 z-20 w-[min(92vw,420px)] -translate-x-1/2 rounded-xl border border-rose-500/35 bg-[#0D1322]/90 px-3 py-1.5 backdrop-blur-md">
          <div className="flex items-center justify-between text-[11px] font-semibold text-rose-200 mb-1">
            <span>{hud.bossName}</span>
            <span className="font-mono-num">{Math.ceil(hud.bossHp)} HP</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-rose-500 transition-all duration-100"
              style={{ width: `${(hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Wave Announcement Banner */}
      {hud.waveBanner && gameState === 'PLAYING' && !pendingPerks && !hud.bossName && (
        <div className="pointer-events-none fixed top-32 sm:top-24 left-1/2 z-10 -translate-x-1/2 text-center">
          <div className="rounded-xl border border-white/10 bg-slate-950/80 px-5 py-2 backdrop-blur-md">
            <p className="font-display text-lg sm:text-xl font-bold text-white tracking-tight">
              {hud.waveBanner}
            </p>
          </div>
        </div>
      )}

      {/* Breathing Dark Screen Vignette + Compact Non-Blocking Wave Tactic Selector */}
      {pendingPerks && gameState === 'PLAYING' && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-10 animate-tactic-breath-overlay"
            style={{
              background:
                'radial-gradient(circle at 50% 48%, rgba(3, 6, 15, 0.52) 0%, rgba(2, 4, 10, 0.90) 82%)',
            }}
          />

          <div className="pointer-events-none fixed top-[94px] sm:top-16 left-1/2 z-20 w-[min(92vw,580px)] -translate-x-1/2">
            <div className="pointer-events-auto animate-tactic-breath-glow rounded-2xl border border-amber-400/45 bg-[#0D1322]/95 px-2.5 py-2 sm:p-3.5 backdrop-blur-md">
              <div className="flex items-center justify-between gap-2 px-0.5">
                <div className="min-w-0">
                  <div className="text-[11px] sm:text-sm font-bold text-white truncate">
                    Oleada {hud.wave} despejada · Elige poder
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-slate-300 truncate">
                    {hud.activeTacticName
                      ? `Cámara lenta · Mantienes: ${hud.activeTacticName}`
                      : 'Cámara lenta · Toca una opción'}
                  </div>
                </div>
                <span className="shrink-0 font-mono-num text-xs sm:text-sm font-bold text-amber-400">
                  {hud.perkDraftRemaining.toFixed(1)}s
                </span>
              </div>

              {/* Shrinking Countdown Bar */}
              <div className="my-1.5 sm:my-2 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-amber-400 transition-all duration-75"
                  style={{
                    width: `${Math.min(
                      100,
                      (hud.perkDraftRemaining / Math.max(0.1, hud.perkDraftDuration)) * 100
                    )}%`,
                  }}
                />
              </div>

              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3 sm:gap-2">
                {pendingPerks.map((perk, idx) => {
                  const accentBorder =
                    perk.accent === 'amber'
                      ? 'border-amber-400/45 hover:border-amber-400/85'
                      : perk.accent === 'sky'
                      ? 'border-sky-400/45 hover:border-sky-400/85'
                      : perk.accent === 'emerald'
                      ? 'border-emerald-400/45 hover:border-emerald-400/85'
                      : 'border-rose-400/45 hover:border-rose-400/85';

                  const accentText =
                    perk.accent === 'amber'
                      ? 'text-amber-300'
                      : perk.accent === 'sky'
                      ? 'text-sky-300'
                      : perk.accent === 'emerald'
                      ? 'text-emerald-300'
                      : 'text-rose-300';

                  return (
                    <button
                      key={perk.id}
                      type="button"
                      onClick={() => handleSelectPerk(perk)}
                      className={`flex flex-col justify-between rounded-xl border bg-slate-900/90 px-2.5 py-1.5 sm:p-2.5 text-left hover:bg-slate-800 active:scale-[0.98] transition-all ${accentBorder}`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-display text-[11px] sm:text-xs font-bold leading-tight text-white">
                          {perk.title}
                        </span>
                        <span className={`shrink-0 text-[10px] sm:text-[11px] font-semibold leading-tight ${accentText}`}>
                          {perk.shortEffect}
                        </span>
                        <span className="hidden sm:inline font-mono-num text-[10px] text-slate-400 shrink-0">
                          [{idx + 1}]
                        </span>
                      </div>
                      <p className="mt-0.5 sm:mt-1.5 text-[10px] sm:text-[11px] leading-snug text-slate-300">
                        {perk.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Bottom Ergonomic Thumb Controls: Active Transformation / Ship Status (left) + Special (right) */}
      {gameState === 'PLAYING' && (
        <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-20 flex items-end justify-between gap-3 px-3 pb-[max(0.85rem,env(safe-area-inset-bottom,0px))] sm:px-5 sm:pb-4">
          {/* Bottom-Left Status: Valkiria Omega Transformation Countdown OR Selected Ship Status */}
          {isTransformed ? (
            <div className="pointer-events-none rounded-2xl border border-amber-400/50 bg-slate-950/85 px-3.5 py-2.5 backdrop-blur-md">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                <Sparkles className="h-4 w-4 text-amber-400" />
                <span>Valkiria Omega</span>
                <span className="font-mono-num text-white">
                  {hud.transformRemaining.toFixed(1)}s
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-36 sm:w-44 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-amber-400 transition-all duration-100"
                  style={{
                    width: `${(hud.transformRemaining / hud.transformDuration) * 100}%`,
                  }}
                />
              </div>
            </div>
          ) : hud.homingRemaining > 0.05 ? (
            <div className="pointer-events-none rounded-2xl border border-sky-400/50 bg-slate-950/85 px-3.5 py-2.5 backdrop-blur-md">
              <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
                <Zap className="h-4 w-4 text-sky-400" />
                <span>Teledirigidas</span>
                <span className="font-mono-num text-white">
                  {hud.homingRemaining.toFixed(1)}s
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-36 sm:w-44 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full bg-sky-400 transition-all duration-100"
                  style={{
                    width: `${(hud.homingRemaining / HOMING_DURATION) * 100}%`,
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="pointer-events-none rounded-xl border border-white/10 bg-slate-950/75 px-3 py-2 backdrop-blur-md max-w-[180px] sm:max-w-none">
              <div className="text-xs font-semibold text-white truncate">{activeSpec.name}</div>
              <div className="text-[11px] text-slate-400 font-mono-num truncate">
                Arma Nv.{hud.weaponLevel} · {hud.activeTacticName ?? activeSpec.role}
              </div>
            </div>
          )}

          {/* Right Thumb Zone: Special Ability */}
          <div className="pointer-events-auto flex items-end gap-2">
            <button
              type="button"
              onClick={activateSpecial}
              disabled={!specialReady}
              className={`flex min-h-[52px] min-w-[116px] sm:min-w-[144px] items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold transition-all whitespace-nowrap ${
                specialReady
                  ? 'border-amber-400/60 bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/25 hover:bg-amber-400 active:scale-95'
                  : 'border-white/10 bg-slate-950/85 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Zap className="h-4 w-4 shrink-0" />
              {specialReady ? (
                <span>Especial</span>
              ) : (
                <span className="font-mono-num">{hud.specialReadyIn.toFixed(1)}s</span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {gameState === 'PAUSED' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060913]/80 p-4 backdrop-blur-md">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl border border-white/10 bg-[#0D1322] p-5 sm:p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">Partida en Pausa</h2>
                <p className="text-sm text-slate-400 font-mono-num">
                  {activeSpec.name} · Oleada {hud.wave} · Amenaza x{hud.threatLevel.toFixed(2)}
                </p>
              </div>
              <ShipPreviewCanvas shipId={hud.activeShipId} size={60} scale={0.9} />
            </div>

            <div className="mb-3">
              <SettingsSwitches
                muted={muted}
                musicMuted={musicMuted}
                volume={volume}
                vibrationEnabled={vibrationEnabled}
                onToggleMute={onToggleMute}
                onToggleMusicMute={onToggleMusicMute}
                onChangeVolume={onChangeVolume}
                onToggleVibration={onToggleVibration}
              />
            </div>

            {/* Gameplay Options: Touch Control Mode + Auto-Fire */}
            <div className="mb-5 space-y-2.5">
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/60 px-4 py-3">
                <div>
                  <div className="text-sm font-medium text-slate-200">Control táctil</div>
                  <div className="text-xs text-slate-400">
                    {controlScheme === 'DRAG'
                      ? 'Arrastre directo en pantalla'
                      : 'Joystick virtual flotante'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleControlScheme}
                  className="min-h-[40px] rounded-lg border border-white/15 bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-700 transition-colors"
                >
                  <span className="flex items-center gap-1.5">
                    <RefreshCw className="h-3.5 w-3.5" />
                    Cambiar
                  </span>
                </button>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={autoFire}
                onClick={onToggleAutoFire}
                className="flex w-full min-h-[52px] items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-900/65 px-3.5 py-2.5 text-left hover:bg-slate-900 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-sky-400">
                    <Flame className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">Autodisparo</div>
                    <div className="text-xs text-slate-400 truncate">Dispara automáticamente al pilotar</div>
                  </div>
                </div>
                <div
                  aria-hidden="true"
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                    autoFire ? 'bg-amber-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      autoFire ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </div>
              </button>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onPauseToggle}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 transition-colors"
              >
                <Play className="h-4 w-4" />
                Reanudar Misión
              </button>
              <button
                type="button"
                onClick={onExitToMenu}
                className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-white/10 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors"
              >
                Volver al Hangar Principal
              </button>
            </div>
          </div>
        </div>
      )}
      {/* First-Run Interactive Tutorial Overlay (Skippable) */}
      {showTutorial && gameState === 'PLAYING' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060913]/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0D1322] p-5 sm:p-6 shadow-2xl">
            {/* Header & Skip */}
            <div className="flex items-center justify-between gap-3">
              <div className="text-xs font-medium text-sky-400 font-mono-num">
                Tutorial · Paso {tutorialStep + 1} de 3
              </div>
              <button
                type="button"
                onClick={onCompleteTutorial}
                className="min-h-[40px] rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
              >
                Omitir
              </button>
            </div>

            {/* Segmented Step Progress */}
            <div className="mt-3 grid grid-cols-3 gap-1.5">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className={`h-1 rounded-sm transition-colors ${
                    idx <= tutorialStep ? 'bg-amber-400' : 'bg-slate-800'
                  }`}
                />
              ))}
            </div>

            {/* Step Content */}
            <div className="mt-5 min-h-[178px]">
              {tutorialStep === 0 && (
                <div className="space-y-3">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                    Pilotaje y Disparo
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-300">
                    En móvil, desliza el dedo en cualquier parte de la pantalla para mover tu nave; el autodisparo viene activado por defecto.
                  </p>
                  <p className="text-xs leading-relaxed text-slate-400">
                    En PC, usa WASD o Flechas para pilotar, Espacio para disparar y Shift para activar tu habilidad especial.
                  </p>
                </div>
              )}

              {tutorialStep === 1 && (
                <div className="space-y-3">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                    Escudo e Ítems de Combate
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-300">
                    Tu nave despega <span className="font-semibold text-white">sin escudo de serie</span>. Destruye enemigos y recoge módulos para equiparlo y potenciarte:
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                    <div className="flex items-center gap-2 rounded-lg border border-sky-400/25 bg-slate-900/70 px-2.5 py-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-sky-400 bg-slate-950 text-sky-400">
                        <Shield className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-slate-200">Activa Escudo</span>
                    </div>
                    <div className="flex items-center gap-2 rounded-lg border border-amber-400/25 bg-slate-900/70 px-2.5 py-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-amber-400 bg-slate-950 text-amber-400">
                        <Zap className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-slate-200">Mejora Arma</span>
                    </div>
                    <div className="flex items-center gap-2 rounded-lg border border-emerald-400/25 bg-slate-900/70 px-2.5 py-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-emerald-400 bg-slate-950 text-emerald-400">
                        <Heart className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-slate-200">Repara Vida</span>
                    </div>
                    <div className="flex items-center gap-2 rounded-lg border border-yellow-400/25 bg-slate-900/70 px-2.5 py-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-yellow-400 bg-amber-500/20 text-yellow-400">
                        <StarIcon className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-slate-200">Valkiria Omega</span>
                    </div>
                  </div>
                </div>
              )}

              {tutorialStep === 2 && (
                <div className="space-y-3">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                    Roce, Especial y Amenaza
                  </h2>
                  <div className="space-y-2.5 text-sm leading-relaxed text-slate-300">
                    <div className="flex items-start gap-2.5">
                      <Shield className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                      <span>
                        <strong className="text-white">Roce (+25 pts):</strong> Pasa cerca de los disparos enemigos sin tocarlos para ganar puntos extra.
                      </span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Zap className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                      <span>
                        <strong className="text-white">Especial y Amenaza:</strong> Usa el botón Especial en apuros. La amenaza escala automáticamente con el tiempo.
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Controls */}
            <div className="mt-6 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
              {tutorialStep > 0 ? (
                <button
                  type="button"
                  onClick={() => setTutorialStep((s) => Math.max(0, s - 1))}
                  className="flex min-h-[46px] items-center justify-center gap-1 rounded-xl border border-white/15 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Anterior
                </button>
              ) : (
                <div />
              )}

              {tutorialStep < 2 ? (
                <button
                  type="button"
                  onClick={() => setTutorialStep((s) => Math.min(2, s + 1))}
                  className="flex min-h-[46px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
                >
                  Siguiente
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onCompleteTutorial}
                  className="flex min-h-[46px] flex-1 sm:flex-initial items-center justify-center gap-2 rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 transition-colors"
                >
                  <Play className="h-4 w-4 fill-current" />
                  ¡A volar!
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
