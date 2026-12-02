import { SHIP_MAP } from '../data/ships';
import {
  Enemy,
  FloatingText,
  Particle,
  PowerUp,
  Projectile,
  ShipId,
  Shockwave,
} from '../types/game';

export interface Star {
  x: number;
  y: number;
  size: number;
  speed: number;
  alpha: number;
  layer: number;
}

export function drawShip(
  ctx: CanvasRenderingContext2D,
  shipId: ShipId,
  x: number,
  y: number,
  scale: number,
  time: number,
  options?: {
    tilt?: number;
    hitFlash?: number;
    shieldRatio?: number;
    invulnerable?: boolean;
    overdrive?: boolean;
    locked?: boolean;
  }
) {
  const spec = SHIP_MAP[shipId];
  const tilt = options?.tilt ?? 0;
  const hitFlash = options?.hitFlash ?? 0;
  const shieldRatio = options?.shieldRatio ?? 0;
  const invulnerable = options?.invulnerable ?? false;
  const overdrive = options?.overdrive ?? false;
  const locked = options?.locked ?? false;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (invulnerable && Math.floor(time * 16) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }
  if (locked) {
    ctx.filter = 'grayscale(0.95) brightness(0.45)';
  }

  // Subtle horizontal banking illusion
  ctx.scale(1 - Math.min(0.18, Math.abs(tilt) * 0.14), 1);

  const flicker = 0.85 + Math.sin(time * 42) * 0.15;
  const thrustLen = (overdrive ? 26 : 16) * flicker;

  // Thruster flames
  const drawFlame = (fx: number, fy: number, w: number, len: number, color: string) => {
    const grad = ctx.createLinearGradient(fx, fy, fx, fy + len);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.35, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(fx - w, fy);
    ctx.lineTo(fx + w, fy);
    ctx.lineTo(fx, fy + len);
    ctx.closePath();
    ctx.fill();
  };

  if (!locked) {
    if (shipId === 'falcon' || shipId === 'phoenix' || shipId === 'sovereign') {
      drawFlame(-9, 16, 4.2, thrustLen, spec.primaryColor);
      drawFlame(9, 16, 4.2, thrustLen, spec.primaryColor);
    } else if (shipId === 'aegis') {
      drawFlame(-13, 18, 4.8, thrustLen * 0.9, spec.primaryColor);
      drawFlame(0, 20, 5.5, thrustLen * 1.1, '#A7F3D0');
      drawFlame(13, 18, 4.8, thrustLen * 0.9, spec.primaryColor);
    } else {
      drawFlame(0, 17, 5.5, thrustLen * 1.15, spec.primaryColor);
    }
  }

  const primary = hitFlash > 0 ? '#FFFFFF' : spec.primaryColor;
  const secondary = hitFlash > 0 ? '#E2E8F0' : spec.secondaryColor;
  const hullDark = hitFlash > 0 ? '#CBD5E1' : '#1E293B';
  const hullLight = hitFlash > 0 ? '#FFFFFF' : '#334155';

  ctx.lineWidth = 1.4;
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';

  if (shipId === 'falcon') {
    // Swept interceptor wings
    ctx.fillStyle = hullDark;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(8, -6);
    ctx.lineTo(24, 10);
    ctx.lineTo(18, 17);
    ctx.lineTo(7, 13);
    ctx.lineTo(5, 19);
    ctx.lineTo(-5, 19);
    ctx.lineTo(-7, 13);
    ctx.lineTo(-18, 17);
    ctx.lineTo(-24, 10);
    ctx.lineTo(-8, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Accent wing stripes & nose
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(5, -8);
    ctx.lineTo(0, 6);
    ctx.lineTo(-5, -8);
    ctx.closePath();
    ctx.fill();

    // Twin laser pods
    ctx.fillStyle = secondary;
    ctx.fillRect(-16, -2, 3, 12);
    ctx.fillRect(13, -2, 3, 12);
  } else if (shipId === 'wasp') {
    // Razor delta dart
    ctx.fillStyle = hullDark;
    ctx.beginPath();
    ctx.moveTo(0, -27);
    ctx.lineTo(6, -4);
    ctx.lineTo(25, 14);
    ctx.lineTo(11, 12);
    ctx.lineTo(4, 19);
    ctx.lineTo(-4, 19);
    ctx.lineTo(-11, 12);
    ctx.lineTo(-25, 14);
    ctx.lineTo(-6, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(0, -27);
    ctx.lineTo(5, -6);
    ctx.lineTo(17, 11);
    ctx.lineTo(0, 5);
    ctx.lineTo(-17, 11);
    ctx.lineTo(-5, -6);
    ctx.closePath();
    ctx.fill();
  } else if (shipId === 'aegis') {
    // Heavy armored cruiser
    ctx.fillStyle = hullLight;
    ctx.beginPath();
    ctx.moveTo(-7, -22);
    ctx.lineTo(7, -22);
    ctx.lineTo(14, -10);
    ctx.lineTo(24, -4);
    ctx.lineTo(24, 15);
    ctx.lineTo(14, 20);
    ctx.lineTo(-14, 20);
    ctx.lineTo(-24, 15);
    ctx.lineTo(-24, -4);
    ctx.lineTo(-14, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Armored side plates
    ctx.fillStyle = secondary;
    ctx.fillRect(-21, -2, 6, 16);
    ctx.fillRect(15, -2, 6, 16);

    // Core reactor
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(9, 0);
    ctx.lineTo(0, 14);
    ctx.lineTo(-9, 0);
    ctx.closePath();
    ctx.fill();
  } else if (shipId === 'specter') {
    // Stealth crescent split-wing
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(9, -12);
    ctx.lineTo(25, -18);
    ctx.lineTo(20, 8);
    ctx.lineTo(8, 18);
    ctx.lineTo(0, 12);
    ctx.lineTo(-8, 18);
    ctx.lineTo(-20, 8);
    ctx.lineTo(-25, -18);
    ctx.lineTo(-9, -12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = primary;
    ctx.stroke();

    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(6, 4);
    ctx.lineTo(0, 10);
    ctx.lineTo(-6, 4);
    ctx.closePath();
    ctx.fill();
  } else if (shipId === 'phoenix') {
    // Aggressive crimson assault bomber
    ctx.fillStyle = hullDark;
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.lineTo(9, -10);
    ctx.lineTo(26, 2);
    ctx.lineTo(22, 18);
    ctx.lineTo(10, 12);
    ctx.lineTo(7, 20);
    ctx.lineTo(-7, 20);
    ctx.lineTo(-10, 12);
    ctx.lineTo(-22, 18);
    ctx.lineTo(-26, 2);
    ctx.lineTo(-9, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crimson wing blades
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(6, -4);
    ctx.lineTo(22, 6);
    ctx.lineTo(18, 13);
    ctx.lineTo(6, 7);
    ctx.lineTo(-6, 7);
    ctx.lineTo(-18, 13);
    ctx.lineTo(-22, 6);
    ctx.lineTo(-6, -4);
    ctx.closePath();
    ctx.fill();
  } else if (shipId === 'sovereign') {
    // Legendary Astral Flagship
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(8, -12);
    ctx.lineTo(27, 4);
    ctx.lineTo(20, 18);
    ctx.lineTo(10, 14);
    ctx.lineTo(6, 21);
    ctx.lineTo(-6, 21);
    ctx.lineTo(-10, 14);
    ctx.lineTo(-20, 18);
    ctx.lineTo(-27, 4);
    ctx.lineTo(-8, -12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#38BDF8';
    ctx.stroke();

    // Gold/cyan center crest
    ctx.fillStyle = '#0EA5E9';
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 14);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();

    // Orbiting mini-drones
    if (!locked) {
      const orbitAngle = time * 3.2;
      [-1, 1].forEach((dir) => {
        const dx = Math.cos(orbitAngle + (dir > 0 ? 0 : Math.PI)) * 31;
        const dy = Math.sin(orbitAngle + (dir > 0 ? 0 : Math.PI)) * 10 - 2;
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(dx, dy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  // Cockpit canopy
  ctx.fillStyle = hitFlash > 0 ? '#FFFFFF' : '#E0F2FE';
  ctx.beginPath();
  ctx.ellipse(0, -6, 3.2, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Overdrive halo
  if (overdrive && !locked) {
    ctx.strokeStyle = spec.primaryColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 29 + Math.sin(time * 14) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Active energy shield bubble
  if (shieldRatio > 0 && !locked) {
    ctx.save();
    ctx.strokeStyle = `rgba(56, 189, 248, ${0.35 + shieldRatio * 0.4})`;
    ctx.fillStyle = `rgba(56, 189, 248, ${0.06 + shieldRatio * 0.06})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -1, 31, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function drawOmegaShip(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  time: number,
  tilt = 0,
  expiring = false
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.scale(1 - Math.min(0.16, Math.abs(tilt) * 0.12), 1);

  if (expiring && Math.floor(time * 14) % 2 === 0) {
    ctx.globalAlpha = 0.6;
  }

  const flicker = 0.88 + Math.sin(time * 48) * 0.12;
  const thrustLen = 28 * flicker;

  // Triple golden-white plasma afterburners
  [
    { fx: -14, fy: 18, w: 5, len: thrustLen * 0.9 },
    { fx: 0, fy: 22, w: 7, len: thrustLen * 1.2 },
    { fx: 14, fy: 18, w: 5, len: thrustLen * 0.9 },
  ].forEach(({ fx, fy, w, len }) => {
    const grad = ctx.createLinearGradient(fx, fy, fx, fy + len);
    grad.addColorStop(0, '#FFFFFF');
    grad.addColorStop(0.35, '#FACC15');
    grad.addColorStop(0.75, '#F97316');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(fx - w, fy);
    ctx.lineTo(fx + w, fy);
    ctx.lineTo(fx, fy + len);
    ctx.closePath();
    ctx.fill();
  });

  // Outer golden-white aura ring
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
  ctx.fillStyle = 'rgba(250, 204, 21, 0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -2, 36 + Math.sin(time * 10) * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Heavy articulated wings
  ctx.fillStyle = '#FFFBEB';
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -32);
  ctx.lineTo(10, -14);
  ctx.lineTo(32, 0);
  ctx.lineTo(28, 16);
  ctx.lineTo(15, 13);
  ctx.lineTo(11, 22);
  ctx.lineTo(-11, 22);
  ctx.lineTo(-15, 13);
  ctx.lineTo(-28, 16);
  ctx.lineTo(-32, 0);
  ctx.lineTo(-10, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Wing cannon pods
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-25, -6, 5, 18);
  ctx.fillRect(20, -6, 5, 18);
  ctx.fillRect(-13, -16, 4, 14);
  ctx.fillRect(9, -16, 4, 14);

  // Central golden core
  ctx.fillStyle = '#FBBF24';
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(7, 2);
  ctx.lineTo(0, 16);
  ctx.lineTo(-7, 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(0, -7, 3.5, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Orbiting plasma drones
  for (let i = 0; i < 3; i++) {
    const ang = time * 4.5 + (i * Math.PI * 2) / 3;
    const dx = Math.cos(ang) * 35;
    const dy = Math.sin(ang) * 14 - 2;
    ctx.fillStyle = '#FDE047';
    ctx.beginPath();
    ctx.arc(dx, dy, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawEnemy(
  ctx: CanvasRenderingContext2D,
  enemy: Enemy,
  time: number
) {
  ctx.save();
  ctx.translate(enemy.x, enemy.y);

  if (enemy.isElite) {
    ctx.save();
    ctx.rotate(time * 2.5);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(enemy.width, enemy.height) * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const flash = enemy.hitFlash > 0;

  if (enemy.type === 'scout') {
    ctx.fillStyle = flash ? '#FFFFFF' : '#EF4444';
    ctx.strokeStyle = flash ? '#FFFFFF' : '#FCA5A5';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 16);
    ctx.lineTo(15, -8);
    ctx.lineTo(5, -14);
    ctx.lineTo(0, -7);
    ctx.lineTo(-5, -14);
    ctx.lineTo(-15, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (enemy.type === 'interceptor') {
    ctx.fillStyle = flash ? '#FFFFFF' : '#F97316';
    ctx.strokeStyle = '#FDBA74';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 19);
    ctx.lineTo(13, 0);
    ctx.lineTo(17, -15);
    ctx.lineTo(0, -6);
    ctx.lineTo(-17, -15);
    ctx.lineTo(-13, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (enemy.type === 'sentinel') {
    ctx.fillStyle = flash ? '#FFFFFF' : '#6366F1';
    ctx.strokeStyle = '#A5B4FC';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 20);
    ctx.lineTo(20, 4);
    ctx.lineTo(16, -18);
    ctx.lineTo(-16, -18);
    ctx.lineTo(-20, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#FFFFFF' : '#1E1B4B';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.type === 'bomber') {
    ctx.fillStyle = flash ? '#FFFFFF' : '#B91C1C';
    ctx.strokeStyle = '#FCA5A5';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-24, -12);
    ctx.lineTo(24, -12);
    ctx.lineTo(28, 8);
    ctx.lineTo(12, 20);
    ctx.lineTo(-12, 20);
    ctx.lineTo(-28, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = flash ? '#FFFFFF' : '#FBBF24';
    ctx.beginPath();
    ctx.arc(0, 3, 6 + Math.sin(time * 8) * 1.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.type === 'striker') {
    // Laser telegraph sight before dashing
    if (enemy.aimTimer !== undefined && enemy.aimTimer > 0) {
      ctx.save();
      ctx.strokeStyle =
        enemy.aimTimer < 0.25 ? 'rgba(244, 63, 94, 0.85)' : 'rgba(244, 63, 94, 0.35)';
      ctx.lineWidth = enemy.aimTimer < 0.25 ? 2.4 : 1.2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(0, 20);
      ctx.lineTo(0, 720);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = flash ? '#FFFFFF' : '#E11D48';
    ctx.strokeStyle = '#FDA4AF';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 22);
    ctx.lineTo(12, -4);
    ctx.lineTo(18, -18);
    ctx.lineTo(5, -12);
    ctx.lineTo(-5, -12);
    ctx.lineTo(-18, -18);
    ctx.lineTo(-12, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFE4E6';
    ctx.beginPath();
    ctx.arc(0, 4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.type === 'asteroid') {
    ctx.save();
    ctx.rotate(enemy.angle ?? 0);
    const r = enemy.width * 0.48;
    ctx.fillStyle = flash ? '#FFFFFF' : '#475569';
    ctx.strokeStyle = flash ? '#FFFFFF' : '#94A3B8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const pts = 8;
    for (let i = 0; i < pts; i++) {
      const a = (i * Math.PI * 2) / pts;
      const rad = r * (i % 2 === 0 ? 1.05 : 0.78);
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crater detail
    ctx.fillStyle = flash ? '#CBD5E1' : '#334155';
    ctx.beginPath();
    ctx.arc(-r * 0.22, -r * 0.15, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (enemy.type === 'boss') {
    const phase = enemy.bossPhase ?? (enemy.hp < enemy.maxHp * 0.35 ? 3 : enemy.hp < enemy.maxHp * 0.65 ? 2 : 1);
    const enraged = phase >= 3 || enemy.hp < enemy.maxHp * 0.4;
    const armorActive = (enemy.bossArmorTimer ?? 0) > 0;
    // Dreadnought Sector Boss
    ctx.fillStyle = flash ? '#FFFFFF' : enraged ? '#2A0A14' : phase === 2 ? '#23132B' : '#1E293B';
    ctx.strokeStyle = flash ? '#FFFFFF' : armorActive ? '#38BDF8' : enraged ? '#FB7185' : phase === 2 ? '#F59E0B' : '#F43F5E';
    ctx.lineWidth = armorActive ? 3.5 : enraged ? 3 : 2.5;
    ctx.beginPath();
    ctx.moveTo(-64, -22);
    ctx.lineTo(-34, -40);
    ctx.lineTo(34, -40);
    ctx.lineTo(64, -22);
    ctx.lineTo(54, 18);
    ctx.lineTo(26, 36);
    ctx.lineTo(0, 26);
    ctx.lineTo(-26, 36);
    ctx.lineTo(-54, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Armor wings
    ctx.fillStyle = flash ? '#FFFFFF' : enraged ? '#BE123C' : phase === 2 ? '#B45309' : '#9F1239';
    ctx.fillRect(-52, -16, 16, 34);
    ctx.fillRect(36, -16, 16, 34);

    // Pulsing reactor core
    const pulse = (enraged ? 16 : 13) + Math.sin(time * (enraged ? 15 : phase === 2 ? 10 : 7)) * 2.5;
    ctx.fillStyle = flash ? '#FFFFFF' : armorActive ? '#7DD3FC' : enraged ? '#F59E0B' : '#FB7185';
    ctx.beginPath();
    ctx.arc(0, 0, pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFF1F2';
    ctx.beginPath();
    ctx.arc(0, 0, pulse * 0.45, 0, Math.PI * 2);
    ctx.fill();

    // Reactive phase-shift armor ring
    if (armorActive) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -2, 74, 48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  // Mini HP bar for damaged armored enemies (non-boss)
  if (enemy.type !== 'boss' && enemy.hp < enemy.maxHp) {
    const bw = enemy.width * 0.85;
    const ratio = Math.max(0, enemy.hp / enemy.maxHp);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(-bw / 2, -enemy.height / 2 - 9, bw, 4);
    ctx.fillStyle = '#F87171';
    ctx.fillRect(-bw / 2, -enemy.height / 2 - 9, bw * ratio, 4);
  }

  ctx.restore();
}

export function drawPowerUp(ctx: CanvasRenderingContext2D, p: PowerUp, time: number) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const pulseScale = 1 + Math.sin(time * 6 + p.pulse) * 0.09;
  ctx.scale(pulseScale, pulseScale);

  if (p.type === 'transform') {
    // Rotating golden hexagonal core with crisp 5-point vector star
    ctx.save();
    ctx.rotate(time * 2.4);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const r = p.radius + 1;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Vector 5-point star
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? 7.5 : 3.4;
      const sx = Math.cos(a) * rad;
      const sy = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();

    ctx.restore();
    return;
  }

  if (p.type === 'shield') {
    // Glowing aura + distinct shield-shaped icon
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Heraldic energy shield silhouette inside
    ctx.fillStyle = '#38BDF8';
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -7.8);
    ctx.lineTo(6.8, -5.2);
    ctx.quadraticCurveTo(6.8, 3.2, 0, 8.2);
    ctx.quadraticCurveTo(-6.8, 3.2, -6.8, -5.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner bright reflection
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.beginPath();
    ctx.moveTo(-4.2, -4.1);
    ctx.lineTo(0, -5.6);
    ctx.lineTo(0, 5.4);
    ctx.quadraticCurveTo(-4.2, 1.8, -4.2, -4.1);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
    return;
  }

  if (p.type === 'repair') {
    // Health / Life heart icon inside emerald-ringed module
    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crisp vector Heart icon
    ctx.fillStyle = '#34D399';
    ctx.strokeStyle = '#ECFDF5';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 6.8);
    ctx.bezierCurveTo(-9, 1.4, -8.5, -6.5, -3.8, -6.8);
    ctx.bezierCurveTo(-1.4, -6.9, 0, -4.6, 0, -3.6);
    ctx.bezierCurveTo(0, -4.6, 1.4, -6.9, 3.8, -6.8);
    ctx.bezierCurveTo(8.5, -6.5, 9, 1.4, 0, 6.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    return;
  }

  if (p.type === 'weapon') {
    // Weapon upgrade lightning / energy bolt icon inside amber orb
    ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crisp twin-bar power bolt / lightning icon
    ctx.fillStyle = '#FBBF24';
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(1.5, -8);
    ctx.lineTo(-5.2, 0.8);
    ctx.lineTo(-0.4, 0.8);
    ctx.lineTo(-1.8, 8);
    ctx.lineTo(5.4, -1.0);
    ctx.lineTo(0.6, -1.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
    return;
  }

  // credits: gleaming gold diamond-coin icon
  ctx.fillStyle = 'rgba(250, 204, 21, 0.18)';
  ctx.beginPath();
  ctx.arc(0, 0, p.radius + 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#EAB308';
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius - 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner diamond/crystal emblem
  ctx.fillStyle = '#FEF9C3';
  ctx.strokeStyle = '#854D0E';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -6.5);
  ctx.lineTo(5.2, 0);
  ctx.lineTo(0, 6.5);
  ctx.lineTo(-5.2, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function drawProjectiles(ctx: CanvasRenderingContext2D, projectiles: Projectile[]) {
  for (const proj of projectiles) {
    ctx.save();
    ctx.translate(proj.x, proj.y);
    if (proj.isPlayer) {
      const angle = Math.atan2(proj.vy, proj.vx) + Math.PI / 2;
      ctx.rotate(angle);
      ctx.fillStyle = proj.isCrit ? '#FDE047' : proj.color;
      if (proj.isMissile) {
        ctx.beginPath();
        ctx.moveTo(0, -7);
        ctx.lineTo(3.5, 5);
        ctx.lineTo(-3.5, 5);
        ctx.closePath();
        ctx.fill();
      } else {
        const wMult = proj.isCrit ? 1.35 : 1;
        ctx.fillRect(
          -proj.radius * 0.65 * wMult,
          -proj.radius * 2.4,
          proj.radius * 1.3 * wMult,
          proj.radius * 4.6
        );
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-proj.radius * 0.25, -proj.radius * 1.8, proj.radius * 0.5, proj.radius * 3.2);
      }
    } else {
      ctx.fillStyle = proj.color;
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(0, 0, proj.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export function drawDrones(
  ctx: CanvasRenderingContext2D,
  playerX: number,
  playerY: number,
  droneCount: number,
  time: number
) {
  if (droneCount <= 0) return;
  for (let i = 0; i < droneCount; i++) {
    const ang = time * 3.4 + (i * Math.PI * 2) / droneCount;
    const dx = playerX + Math.cos(ang) * 42;
    const dy = playerY + Math.sin(ang) * 18 - 4;
    ctx.save();
    ctx.translate(dx, dy);
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(6, 2);
    ctx.lineTo(0, 6);
    ctx.lineTo(-6, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawShockwaves(ctx: CanvasRenderingContext2D, shockwaves: Shockwave[]) {
  for (const sw of shockwaves) {
    const alpha = Math.max(0, sw.life / sw.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha * 0.75;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 2.5 * alpha + 0.8;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]) {
  for (const pt of particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]) {
  ctx.textAlign = 'center';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  for (const ft of texts) {
    const alpha = Math.max(0, ft.life / ft.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;
}
