import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pause,
  Play,
  RefreshCw,
  Volume2,
  VolumeX,
  Zap,
  Flame,
  Sparkles,
} from 'lucide-react';
import { SHIP_MAP } from '../data/ships';
import {
  drawEnemy,
  drawFloatingTexts,
  drawOmegaShip,
  drawParticles,
  drawPowerUp,
  drawProjectiles,
  drawShip,
  Star,
} from '../engine/renderer';
import {
  ControlScheme,
  Difficulty,
  Enemy,
  EnemyType,
  FloatingText,
  GameState,
  Particle,
  PowerUp,
  PowerUpType,
  Projectile,
  ShipId,
  ShipSpec,
} from '../types/game';
import { soundEngine } from '../utils/sound';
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
  difficulty: Difficulty;
  autoFire: boolean;
  muted: boolean;
  controlScheme: ControlScheme;
  onToggleMute: () => void;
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
  creditsEarned: number;
  weaponLevel: number;
  specialReadyIn: number;
  specialMaxCooldown: number;
  specialActiveRemaining: number;
  transformRemaining: number;
  transformDuration: number;
  activeShipId: ShipId;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  waveBanner: string | null;
}

const TRANSFORM_DURATION = 7.0;

const DIFFICULTY_CFG: Record<
  Difficulty,
  {
    label: string;
    hpMult: number;
    speedMult: number;
    fireRateMult: number;
    bulletSpeedMult: number;
    scoreMult: number;
    creditMult: number;
  }
> = {
  standard: {
    label: 'Estándar',
    hpMult: 0.95,
    speedMult: 1.0,
    fireRateMult: 1.0,
    bulletSpeedMult: 1.0,
    scoreMult: 1.0,
    creditMult: 1.0,
  },
  hard: {
    label: 'Difícil',
    hpMult: 1.3,
    speedMult: 1.24,
    fireRateMult: 1.35,
    bulletSpeedMult: 1.22,
    scoreMult: 1.35,
    creditMult: 1.3,
  },
  nightmare: {
    label: 'Pesadilla',
    hpMult: 1.7,
    speedMult: 1.45,
    fireRateMult: 1.7,
    bulletSpeedMult: 1.42,
    scoreMult: 1.75,
    creditMult: 1.7,
  },
};

export const GameCanvas: React.FC<GameCanvasProps> = ({
  gameState,
  initialShipId,
  difficulty,
  autoFire,
  muted,
  controlScheme,
  onToggleMute,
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
  const difficultyRef = useRef<Difficulty>(difficulty);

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
    difficultyRef.current = difficulty;
  }, [difficulty]);

  const initialSpec = SHIP_MAP[initialShipId];
  const [hud, setHud] = useState<HudSnapshot>({
    hp: initialSpec.maxHp,
    maxHp: initialSpec.maxHp,
    shield: initialSpec.maxShield,
    maxShield: initialSpec.maxShield,
    score: 0,
    wave: 1,
    combo: 1,
    creditsEarned: 0,
    weaponLevel: 1,
    specialReadyIn: 0,
    specialMaxCooldown: initialSpec.specialCooldown,
    specialActiveRemaining: 0,
    transformRemaining: 0,
    transformDuration: TRANSFORM_DURATION,
    activeShipId: initialShipId,
    bossName: null,
    bossHp: 0,
    bossMaxHp: 1,
    waveBanner: 'Oleada 1',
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
      hp: initialSpec.maxHp,
      maxHp: initialSpec.maxHp,
      shield: initialSpec.maxShield,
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
    },
    score: 0,
    wave: 1,
    waveKills: 0,
    waveQuota: 11,
    waveSpawned: 0,
    bossActive: false,
    waveClearDelay: 0,
    waveDamageTaken: false,
    waveBannerTimer: 2.0,
    waveBannerText: 'Oleada 1',
    spawnTimer: 0.45,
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

  const activateSpecial = useCallback(() => {
    const sim = simRef.current;
    if (gameStateRef.current !== 'PLAYING' || sim.ended) return;
    const p = sim.player;
    if (p.specialCooldownTimer > 0) return;

    const spec: ShipSpec = SHIP_MAP[p.shipId];
    p.specialCooldownTimer = spec.specialCooldown;
    soundEngine.playSpecial();
    sim.screenShake = Math.max(sim.screenShake, 7);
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

      if (gameStateRef.current !== 'PLAYING') return;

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
  }, [activateSpecial, onPauseToggle, onToggleAutoFire]);

  // Main 60fps simulation & render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAcc = 0;

    const spawnEnemy = (type: EnemyType, xPos?: number) => {
      const sim = simRef.current;
      const w = sim.width;
      const dCfg = DIFFICULTY_CFG[difficultyRef.current];
      const waveScale = (1 + (sim.wave - 1) * 0.22) * dCfg.hpMult;

      if (type === 'boss') {
        const hp = Math.round(640 * (1 + Math.floor(sim.wave / 5 - 1) * 0.65) * dCfg.hpMult);
        sim.enemies.push({
          id: sim.nextId++,
          type: 'boss',
          x: w / 2,
          y: -70,
          vx: 135 * dCfg.speedMult,
          vy: 62,
          width: 124,
          height: 82,
          hp,
          maxHp: hp,
          shootTimer: 0.9,
          phaseTimer: 0,
          hitFlash: 0,
          scoreValue: Math.round((1500 + sim.wave * 200) * dCfg.scoreMult),
          creditValue: Math.round((95 + sim.wave * 15) * dCfg.creditMult),
          bossPattern: 0,
        });
        soundEngine.playBossWarning();
        return;
      }

      const margin = 38;
      const x = xPos ?? margin + Math.random() * Math.max(40, w - margin * 2);

      if (type === 'scout') {
        const hp = Math.round(20 * waveScale);
        sim.enemies.push({
          id: sim.nextId++,
          type,
          x,
          y: -26,
          vx: (Math.random() - 0.5) * 85 * dCfg.speedMult,
          vy: (165 + Math.random() * 55) * dCfg.speedMult,
          width: 30,
          height: 30,
          hp,
          maxHp: hp,
          shootTimer: (0.9 + Math.random() * 1.1) / dCfg.fireRateMult,
          phaseTimer: Math.random() * 6,
          hitFlash: 0,
          scoreValue: Math.round(90 * dCfg.scoreMult),
          creditValue: Math.round(6 * dCfg.creditMult),
        });
      } else if (type === 'interceptor') {
        const hp = Math.round(30 * waveScale);
        sim.enemies.push({
          id: sim.nextId++,
          type,
          x,
          y: -30,
          vx: 0,
          vy: (190 + Math.random() * 45) * dCfg.speedMult,
          width: 34,
          height: 34,
          hp,
          maxHp: hp,
          shootTimer: (0.85 + Math.random() * 0.8) / dCfg.fireRateMult,
          phaseTimer: Math.random() * 6,
          hitFlash: 0,
          scoreValue: Math.round(125 * dCfg.scoreMult),
          creditValue: Math.round(8 * dCfg.creditMult),
        });
      } else if (type === 'striker') {
        // Kamikaze dasher with laser sight telegraph
        const hp = Math.round(34 * waveScale);
        sim.enemies.push({
          id: sim.nextId++,
          type,
          x,
          y: -32,
          vx: 0,
          vy: 145 * dCfg.speedMult,
          width: 34,
          height: 38,
          hp,
          maxHp: hp,
          shootTimer: 99,
          phaseTimer: 0,
          aimTimer: 0.75,
          aimLocked: false,
          hitFlash: 0,
          scoreValue: Math.round(160 * dCfg.scoreMult),
          creditValue: Math.round(10 * dCfg.creditMult),
        });
      } else if (type === 'asteroid') {
        const hp = Math.round(70 * waveScale);
        const sz = 40 + Math.random() * 16;
        sim.enemies.push({
          id: sim.nextId++,
          type,
          x,
          y: -44,
          vx: (Math.random() - 0.5) * 95 * dCfg.speedMult,
          vy: (115 + Math.random() * 45) * dCfg.speedMult,
          width: sz,
          height: sz,
          hp,
          maxHp: hp,
          shootTimer: 999,
          phaseTimer: 0,
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 3.5,
          hitFlash: 0,
          scoreValue: Math.round(100 * dCfg.scoreMult),
          creditValue: Math.round(8 * dCfg.creditMult),
        });
      } else if (type === 'sentinel') {
        const hp = Math.round(60 * waveScale);
        sim.enemies.push({
          id: sim.nextId++,
          type,
          x,
          y: -36,
          vx: (Math.random() > 0.5 ? 1 : -1) * 75 * dCfg.speedMult,
          vy: 96 * dCfg.speedMult,
          width: 40,
          height: 38,
          hp,
          maxHp: hp,
          shootTimer: (1.0 + Math.random() * 0.6) / dCfg.fireRateMult,
          phaseTimer: 0,
          hitFlash: 0,
          scoreValue: Math.round(180 * dCfg.scoreMult),
          creditValue: Math.round(12 * dCfg.creditMult),
        });
      } else if (type === 'bomber') {
        const hp = Math.round(98 * waveScale);
        sim.enemies.push({
          id: sim.nextId++,
          type,
          x,
          y: -40,
          vx: 0,
          vy: 74 * dCfg.speedMult,
          width: 54,
          height: 40,
          hp,
          maxHp: hp,
          shootTimer: 1.15 / dCfg.fireRateMult,
          phaseTimer: 0,
          hitFlash: 0,
          scoreValue: Math.round(260 * dCfg.scoreMult),
          creditValue: Math.round(18 * dCfg.creditMult),
        });
      }
    };

    const spawnPlayerProjectiles = () => {
      const sim = simRef.current;
      const p = sim.player;
      const spec = SHIP_MAP[p.shipId];
      const lvl = p.weaponLevel;
      const dmg = spec.bulletDamage * (1 + (lvl - 1) * 0.18);
      const color = spec.primaryColor;

      const pushShot = (
        ox: number,
        oy: number,
        vx: number,
        vy: number,
        radius = 3.5,
        extra?: Partial<Projectile>
      ) => {
        sim.projectiles.push({
          id: sim.nextId++,
          x: p.x + ox,
          y: p.y + oy,
          vx,
          vy,
          radius,
          damage: dmg,
          isPlayer: true,
          color,
          ...extra,
        });
      };

      // Valkiria Omega Special Transformation Weaponry
      if (p.transformTimer > 0) {
        const omegaDmg = 24;
        const pushOmega = (
          ox: number,
          oy: number,
          vx: number,
          vy: number,
          radius = 4.6,
          extra?: Partial<Projectile>
        ) => {
          sim.projectiles.push({
            id: sim.nextId++,
            x: p.x + ox,
            y: p.y + oy,
            vx,
            vy,
            radius,
            damage: omegaDmg,
            isPlayer: true,
            color: '#FACC15',
            ...extra,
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
        pushShot(-12, -14, -50, -600, 3.8, { homing: true });
        pushShot(12, -14, 50, -600, 3.8, { homing: true });
        if (lvl >= 2) pushShot(0, -20, 0, -640, 4.0, { homing: true });
        if (lvl >= 3) {
          pushShot(-20, -6, -140, -580, 3.5, { homing: true });
          pushShot(20, -6, 140, -580, 3.5, { homing: true });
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
        pushShot(-21, -10, -130, -690, 3.5, { homing: lvl >= 2 });
        pushShot(21, -10, 130, -690, 3.5, { homing: lvl >= 2 });
        if (lvl >= 3) {
          pushShot(-15, -14, -220, -660, 3.5, { homing: true });
          pushShot(15, -14, 220, -660, 3.5, { homing: true });
        }
        soundEngine.playShot(760);
      }
    };

    const damagePlayer = () => {
      const sim = simRef.current;
      const p = sim.player;
      if (p.invulnTimer > 0 || p.transformTimer > 0 || sim.ended) return;

      sim.waveDamageTaken = true;
      p.hitFlash = 0.22;
      p.invulnTimer = 1.25;
      p.shieldRegenTimer = 6.0;
      sim.combo = 1;
      sim.screenShake = Math.max(sim.screenShake, 10);
      soundEngine.playHit();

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
        soundEngine.playExplosion(true);
        spawnExplosion(p.x, p.y, '#F59E0B', 48, 280);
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

      // Guaranteed periodic drop of the Transformation Core
      if (sim.killsSinceTransformDrop >= 16 && sim.player.transformTimer <= 0) {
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

      if (!guaranteed && Math.random() > 0.16) return;
      const roll = Math.random();
      let type: PowerUpType = 'credits';
      if (roll < 0.12 && sim.player.transformTimer <= 0) {
        type = 'transform';
        sim.killsSinceTransformDrop = 0;
      } else if (roll < 0.34) type = 'weapon';
      else if (roll < 0.58) type = 'shield';
      else if (roll < 0.76) type = 'repair';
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

    const stepSimulation = (dt: number) => {
      const sim = simRef.current;
      const w = sim.width;
      const h = sim.height;
      const p = sim.player;
      const spec = SHIP_MAP[p.shipId];

      sim.time += dt;
      if (sim.screenShake > 0) sim.screenShake = Math.max(0, sim.screenShake - dt * 28);
      if (sim.waveBannerTimer > 0) sim.waveBannerTimer = Math.max(0, sim.waveBannerTimer - dt);

      // Parallax stars
      for (const s of sim.stars) {
        s.y += s.speed * dt;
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

      if (p.transformTimer > 0) {
        p.transformTimer = Math.max(0, p.transformTimer - dt);
        if (p.transformTimer === 0) {
          p.invulnTimer = Math.max(p.invulnTimer, 0.9);
          spawnExplosion(p.x, p.y, spec.primaryColor, 18, 160);
          addFloatingText(p.x, p.y - 30, spec.name, spec.primaryColor);
        }
      }

      // Shield passive regen (longer cooldown for tighter survival)
      if (p.shield < p.maxShield) {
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

      const activeSpeed = p.transformTimer > 0 ? Math.max(460, spec.moveSpeed * 1.2) : spec.moveSpeed;
      p.x += moveX * activeSpeed * dt;
      p.y += moveY * activeSpeed * dt;
      p.tilt = moveX;

      // Clamp player within safe HUD bounds
      p.x = Math.min(Math.max(28, p.x), w - 28);
      p.y = Math.min(Math.max(78, p.y), h - 92);

      // Firing
      const wantsFire =
        autoFireRef.current ||
        sim.keys.has(' ') ||
        sim.keys.has('z') ||
        sim.pointer.active;

      const isOverdrive =
        p.specialActiveTimer > 0 && (p.shipId === 'falcon' || p.shipId === 'sovereign');
      const interval =
        p.transformTimer > 0
          ? 0.11
          : isOverdrive
          ? spec.fireInterval * 0.42
          : spec.fireInterval;

      p.fireTimer -= dt;
      if (wantsFire && p.fireTimer <= 0) {
        p.fireTimer = interval;
        spawnPlayerProjectiles();
      }

      // Phoenix Solar Beam continuous damage
      if (p.beamActiveTimer > 0) {
        for (const en of sim.enemies) {
          if (Math.abs(en.x - p.x) < en.width / 2 + 24 && en.y < p.y) {
            en.hp -= 190 * dt;
            en.hitFlash = 0.06;
          }
        }
      }

      // Wave director & spawning
      const dCfg = DIFFICULTY_CFG[difficultyRef.current];
      if (sim.waveClearDelay > 0) {
        sim.waveClearDelay -= dt;
        if (sim.waveClearDelay <= 0) {
          sim.wave += 1;
          sim.waveKills = 0;
          sim.waveSpawned = 0;
          sim.waveDamageTaken = false;
          sim.waveQuota = 10 + sim.wave * 4;
          sim.bossActive = sim.wave % 5 === 0;
          sim.waveBannerText = sim.bossActive
            ? `Oleada ${sim.wave} · Jefe de Sector`
            : `Oleada ${sim.wave}`;
          sim.waveBannerTimer = 2.2;

          if (sim.bossActive) {
            spawnEnemy('boss');
          }
        }
      } else if (!sim.bossActive) {
        sim.spawnTimer -= dt;
        const maxOnScreen = Math.min(18, 7 + Math.floor(sim.wave * 1.35));
        if (
          sim.spawnTimer <= 0 &&
          sim.waveSpawned < sim.waveQuota &&
          sim.enemies.length < maxOnScreen
        ) {
          const baseInterval = Math.max(0.24, (0.92 - sim.wave * 0.055) / dCfg.speedMult);
          sim.spawnTimer = baseInterval;
          sim.waveSpawned += 1;

          const r = Math.random();
          let type: EnemyType = 'scout';
          if (sim.wave >= 4 && r > 0.82) type = 'bomber';
          else if (sim.wave >= 3 && r > 0.64) type = 'sentinel';
          else if (sim.wave >= 2 && r > 0.46) type = 'striker';
          else if (r > 0.24) type = 'interceptor';
          else if (r < 0.14) type = 'asteroid';
          spawnEnemy(type);
        }
      }

      // Update projectiles
      let grazesThisFrame = 0;
      const nextProjectiles: Projectile[] = [];
      for (const proj of sim.projectiles) {
        if (proj.isPlayer && proj.homing && sim.enemies.length > 0) {
          // Mild steering toward nearest enemy
          let nearest: Enemy | null = null;
          let bestDist = Infinity;
          for (const en of sim.enemies) {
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

        if (proj.x < -40 || proj.x > w + 40 || proj.y < -50 || proj.y > h + 50) {
          continue;
        }

        let consumed = false;
        if (proj.isPlayer) {
          for (const en of sim.enemies) {
            if (
              Math.abs(proj.x - en.x) < en.width * 0.52 + proj.radius &&
              Math.abs(proj.y - en.y) < en.height * 0.52 + proj.radius
            ) {
              en.hp -= proj.damage;
              en.hitFlash = 0.08;
              spawnExplosion(proj.x, proj.y, proj.color, 3, 70);
              if (proj.pierce && proj.pierce > 1) {
                proj.pierce -= 1;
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
            sim.score += 25;
            spawnExplosion(proj.x, proj.y, '#38BDF8', 3, 60);
            addFloatingText(p.x, p.y - 30, 'Roce +25', '#7DD3FC');
          }
        }

        if (!consumed) nextProjectiles.push(proj);
      }
      sim.projectiles = nextProjectiles;

      // Update enemies
      const remainingEnemies: Enemy[] = [];
      let killsThisFrame = 0;
      let bossesThisFrame = 0;

      for (const en of sim.enemies) {
        if (en.hp <= 0) {
          killsThisFrame += 1;
          sim.kills += 1;
          sim.waveKills += 1;
          sim.combo = Math.min(15, sim.combo + 1);
          sim.comboTimer = 3.0;
          sim.maxCombo = Math.max(sim.maxCombo, sim.combo);

          const gainedScore = Math.round(en.scoreValue * (1 + (sim.combo - 1) * 0.15));
          sim.score += gainedScore;
          sim.creditsEarned += en.creditValue;

          const isBoss = en.type === 'boss';
          if (isBoss) {
            bossesThisFrame += 1;
            sim.bossesDefeated += 1;
            sim.bossActive = false;
            sim.waveKills = sim.waveQuota;
            sim.screenShake = 14;
            maybeDropPowerUp(en.x - 24, en.y, true);
            maybeDropPowerUp(en.x + 24, en.y, true);
          } else {
            maybeDropPowerUp(en.x, en.y, false);
          }

          soundEngine.playExplosion(isBoss);
          spawnExplosion(
            en.x,
            en.y,
            isBoss ? '#F43F5E' : en.type === 'asteroid' ? '#94A3B8' : '#F59E0B',
            isBoss ? 48 : 14,
            isBoss ? 260 : 150
          );
          addFloatingText(en.x, en.y, `+${gainedScore}`, '#FDE68A');
          continue;
        }

        if (en.hitFlash > 0) en.hitFlash = Math.max(0, en.hitFlash - dt);
        en.phaseTimer += dt;

        if (en.type === 'boss') {
          const enraged = en.hp < en.maxHp * 0.5;
          const bossSpeedMult = enraged ? 1.38 : 1.0;

          if (en.y < 118) {
            en.y += en.vy * dt;
          } else {
            en.x += en.vx * bossSpeedMult * dt;
            if (en.x < 78) {
              en.x = 78;
              en.vx = Math.abs(en.vx);
            } else if (en.x > w - 78) {
              en.x = w - 78;
              en.vx = -Math.abs(en.vx);
            }
          }

          en.shootTimer -= dt;
          if (en.shootTimer <= 0 && en.y >= 90) {
            en.shootTimer = (enraged ? 0.62 : 0.85) / dCfg.fireRateMult;
            en.bossPattern = ((en.bossPattern ?? 0) + 1) % 4;
            const bSpd = dCfg.bulletSpeedMult;

            if (en.bossPattern === 0) {
              // 7-way fan
              for (let i = -3; i <= 3; i++) {
                const ang = Math.PI / 2 + i * 0.2;
                sim.projectiles.push({
                  id: sim.nextId++,
                  x: en.x,
                  y: en.y + 30,
                  vx: Math.cos(ang) * 255 * bSpd,
                  vy: Math.sin(ang) * 255 * bSpd,
                  radius: 5.5,
                  damage: 1,
                  isPlayer: false,
                  color: '#FB7185',
                });
              }
            } else if (en.bossPattern === 1) {
              // Aimed 3-way burst from wing turrets
              const ang = Math.atan2(p.y - en.y, p.x - en.x);
              [-32, 0, 32].forEach((ox) => {
                sim.projectiles.push({
                  id: sim.nextId++,
                  x: en.x + ox,
                  y: en.y + 26,
                  vx: Math.cos(ang) * 315 * bSpd,
                  vy: Math.sin(ang) * 315 * bSpd,
                  radius: 5,
                  damage: 1,
                  isPlayer: false,
                  color: '#F43F5E',
                });
              });
            } else if (en.bossPattern === 2) {
              // Rotating 10-bullet ring
              const offset = en.phaseTimer * 1.4;
              for (let i = 0; i < 10; i++) {
                const ang = offset + (i * Math.PI * 2) / 10;
                sim.projectiles.push({
                  id: sim.nextId++,
                  x: en.x,
                  y: en.y + 10,
                  vx: Math.cos(ang) * 225 * bSpd,
                  vy: Math.sin(ang) * 225 * bSpd,
                  radius: 5,
                  damage: 1,
                  isPlayer: false,
                  color: '#FBBF24',
                });
              }
            } else {
              // Twin heavy barrage + angled wing shots
              [-48, -22, 22, 48].forEach((ox) => {
                sim.projectiles.push({
                  id: sim.nextId++,
                  x: en.x + ox,
                  y: en.y + 24,
                  vx: ox * 0.9,
                  vy: 285 * bSpd,
                  radius: 5.5,
                  damage: 1,
                  isPlayer: false,
                  color: '#FB7185',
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
          const bSpd = dCfg.bulletSpeedMult;
          if (en.shootTimer <= 0 && en.y > 40 && en.y < h * 0.72) {
            if (en.type === 'scout') {
              en.shootTimer = (1.55 + Math.random() * 0.8) / dCfg.fireRateMult;
              sim.projectiles.push({
                id: sim.nextId++,
                x: en.x,
                y: en.y + 16,
                vx: 0,
                vy: (260 + sim.wave * 10) * bSpd,
                radius: 4.3,
                damage: 1,
                isPlayer: false,
                color: '#F87171',
              });
            } else if (en.type === 'interceptor') {
              en.shootTimer = (1.4 + Math.random() * 0.6) / dCfg.fireRateMult;
              [-65, 65].forEach((vxOff) => {
                sim.projectiles.push({
                  id: sim.nextId++,
                  x: en.x,
                  y: en.y + 16,
                  vx: vxOff,
                  vy: (260 + sim.wave * 9) * bSpd,
                  radius: 4.2,
                  damage: 1,
                  isPlayer: false,
                  color: '#FB923C',
                });
              });
            } else if (en.type === 'sentinel') {
              en.shootTimer = 1.45 / dCfg.fireRateMult;
              const ang = Math.atan2(p.y - en.y, p.x - en.x);
              const offsets = sim.wave >= 4 ? [-0.14, 0.14] : [0];
              offsets.forEach((off) => {
                sim.projectiles.push({
                  id: sim.nextId++,
                  x: en.x,
                  y: en.y + 18,
                  vx: Math.cos(ang + off) * 285 * bSpd,
                  vy: Math.sin(ang + off) * 285 * bSpd,
                  radius: 4.8,
                  damage: 1,
                  isPlayer: false,
                  color: '#A5B4FC',
                });
              });
            } else if (en.type === 'bomber') {
              en.shootTimer = 1.7 / dCfg.fireRateMult;
              const spreadCount = sim.wave >= 5 ? 2 : 1;
              for (let i = -spreadCount; i <= spreadCount; i++) {
                const ang = Math.PI / 2 + i * 0.25;
                sim.projectiles.push({
                  id: sim.nextId++,
                  x: en.x,
                  y: en.y + 20,
                  vx: Math.cos(ang) * 245 * bSpd,
                  vy: Math.sin(ang) * 245 * bSpd,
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

      // Check wave clear
      let flawlessAdded = 0;
      if (
        !sim.bossActive &&
        sim.waveClearDelay <= 0 &&
        sim.waveKills >= sim.waveQuota &&
        sim.enemies.length === 0
      ) {
        sim.waveClearDelay = 1.45;
        if (!sim.waveDamageTaken) {
          sim.flawlessWavesCompleted += 1;
          flawlessAdded = 1;
          addFloatingText(p.x, p.y - 46, 'Oleada perfecta +50 CR', '#10B981');
          sim.creditsEarned += 50;
        }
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

      // Power-ups update
      const nextPowerUps: PowerUp[] = [];
      for (const pu of sim.powerUps) {
        pu.y += pu.vy * dt;
        const dist = Math.hypot(pu.x - p.x, pu.y - p.y);
        if (dist < pu.radius + 26) {
          if (pu.type === 'transform') {
            soundEngine.playSpecial();
            p.transformTimer = TRANSFORM_DURATION;
            sim.transformsUsed += 1;
            sim.screenShake = Math.max(sim.screenShake, 8);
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
            if (pu.type === 'shield') {
              p.shield = Math.min(p.maxShield, p.shield + 1);
              addFloatingText(p.x, p.y - 26, '+1 Escudo', '#38BDF8');
            } else if (pu.type === 'weapon') {
              p.weaponLevel = Math.min(3, p.weaponLevel + 1);
              sim.score += 100;
              addFloatingText(p.x, p.y - 26, `Arma Nv.${p.weaponLevel}`, '#F59E0B');
            } else if (pu.type === 'repair') {
              p.hp = Math.min(p.maxHp, p.hp + 1);
              addFloatingText(p.x, p.y - 26, '+1 Casco', '#10B981');
            } else if (pu.type === 'credits') {
              sim.creditsEarned += 25;
              addFloatingText(p.x, p.y - 26, '+25 CR', '#FACC15');
            }
          }
          continue;
        }
        if (pu.y < h + 30) nextPowerUps.push(pu);
      }
      sim.powerUps = nextPowerUps;

      // Particles & Floating text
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

      // Player ship (or Valkiria Omega transformation)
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
      }

      // Particles & floating texts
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
        stepSimulation(dt);
      }
      renderScene();

      hudSyncAcc += dt;
      if (hudSyncAcc >= 0.08) {
        hudSyncAcc = 0;
        const sim = simRef.current;
        const p = sim.player;
        const spec = SHIP_MAP[p.shipId];
        const boss = sim.enemies.find((e) => e.type === 'boss') ?? null;

        setHud({
          hp: p.hp,
          maxHp: p.maxHp,
          shield: p.shield,
          maxShield: p.maxShield,
          score: sim.score,
          wave: sim.wave,
          combo: sim.combo,
          creditsEarned: sim.creditsEarned,
          weaponLevel: p.weaponLevel,
          specialReadyIn: p.specialCooldownTimer,
          specialMaxCooldown: spec.specialCooldown,
          specialActiveRemaining: p.specialActiveTimer,
          transformRemaining: p.transformTimer,
          transformDuration: TRANSFORM_DURATION,
          activeShipId: p.shipId,
          bossName: boss ? `Acorazado Sector ${sim.wave}` : null,
          bossHp: boss ? Math.max(0, boss.hp) : 0,
          bossMaxHp: boss ? boss.maxHp : 1,
          waveBanner: sim.waveBannerTimer > 0 ? sim.waveBannerText : null,
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [addFloatingText, onGameOver, onLiveProgress, spawnExplosion]);

  // Pointer / Touch handlers on canvas
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (gameStateRef.current !== 'PLAYING') return;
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
      sim.player.x = Math.min(Math.max(28, sim.player.x + dx), sim.width - 28);
      sim.player.y = Math.min(Math.max(78, sim.player.y + dy), sim.height - 92);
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

      {/* Compact Top HUD (<=12% mobile height, never hue-only) */}
      <header className="pointer-events-none fixed top-0 left-0 right-0 z-20 flex items-center justify-between gap-3 px-3 py-2.5 sm:px-5 bg-gradient-to-b from-[#060913]/90 via-[#060913]/60 to-transparent">
        {/* Hull & Shield */}
        <div className="pointer-events-auto flex items-center gap-3">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-200 tabular-nums">
              <span>Casco {hud.hp}/{hud.maxHp}</span>
              <span className="text-slate-500" aria-hidden="true">·</span>
              <span className="text-sky-300">Escudo {hud.shield}/{hud.maxShield}</span>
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
          {hud.combo > 1 && (
            <>
              <div className="hidden sm:block h-6 w-px bg-white/10" aria-hidden="true" />
              <div className="hidden sm:block">
                <div className="text-[11px] text-slate-400 leading-none">Combo</div>
                <div className="font-mono-num text-base sm:text-xl font-bold text-sky-400 leading-tight">
                  x{hud.combo}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Credits + Audio + Pause */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <div className="hidden md:flex items-center gap-1.5 pr-2 text-xs font-medium text-amber-300 font-mono-num">
            <span>+{hud.creditsEarned} CR</span>
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-slate-900/75 text-slate-200 hover:bg-slate-800 transition-colors"
          >
            {muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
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

      {/* Boss HP Bar */}
      {hud.bossName && (
        <div className="pointer-events-none fixed top-16 left-1/2 z-20 w-[min(90vw,440px)] -translate-x-1/2 rounded-xl border border-rose-500/30 bg-slate-950/85 px-4 py-2 backdrop-blur-sm">
          <div className="flex items-center justify-between text-xs font-semibold text-rose-200 mb-1">
            <span>{hud.bossName}</span>
            <span className="font-mono-num">{Math.ceil(hud.bossHp)} HP</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full bg-rose-500 transition-all duration-100"
              style={{ width: `${(hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Wave Announcement Banner */}
      {hud.waveBanner && gameState === 'PLAYING' && (
        <div className="pointer-events-none fixed top-24 left-1/2 z-10 -translate-x-1/2 text-center">
          <div className="rounded-xl border border-white/10 bg-slate-950/80 px-5 py-2 backdrop-blur-md">
            <p className="font-display text-lg sm:text-xl font-bold text-white tracking-tight">
              {hud.waveBanner}
            </p>
          </div>
        </div>
      )}

      {/* Bottom Ergonomic Thumb Controls: Active Transformation / Ship Status (left) + Special & AutoFire (right) */}
      {gameState === 'PLAYING' && (
        <div className="pointer-events-none fixed bottom-0 left-0 right-0 z-20 flex items-end justify-between gap-3 px-3 pb-3 sm:px-5 sm:pb-4">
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
          ) : (
            <div className="pointer-events-none rounded-xl border border-white/10 bg-slate-950/75 px-3 py-2 backdrop-blur-md">
              <div className="text-xs font-semibold text-white">{activeSpec.name}</div>
              <div className="text-[11px] text-slate-400 font-mono-num">
                Arma Nv.{hud.weaponLevel} · {activeSpec.role}
              </div>
            </div>
          )}

          {/* Right Thumb Zone: Auto-Fire + Special Ability */}
          <div className="pointer-events-auto flex items-end gap-2">
            <button
              type="button"
              onClick={onToggleAutoFire}
              className={`flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                autoFire
                  ? 'border-sky-400/40 bg-sky-500/20 text-sky-200'
                  : 'border-white/10 bg-slate-950/80 text-slate-400'
              }`}
            >
              <Flame className="h-4 w-4" />
              <span className="hidden sm:inline">Autodisparo</span>
              <span className="sm:hidden">Auto</span>
            </button>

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
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#0D1322] p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">Partida en Pausa</h2>
                <p className="text-sm text-slate-400">
                  {activeSpec.name} · Oleada {hud.wave}
                </p>
              </div>
              <ShipPreviewCanvas shipId={hud.activeShipId} size={60} scale={0.9} />
            </div>

            {/* Touch Control Mode Toggle */}
            <div className="mb-6 flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/60 px-4 py-3">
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
    </div>
  );
};
