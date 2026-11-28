import { InRunMission, RunPerkDef, RunPerkId, UpgradeKey } from '../types/game';

export interface HangarUpgradeDef {
  key: UpgradeKey;
  title: string;
  description: string;
  bonusPerLevel: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export const HANGAR_UPGRADES: HangarUpgradeDef[] = [
  {
    key: 'weapon',
    title: 'Núcleo de Armamento',
    description: 'Aumenta permanentemente el daño base de todos tus cañones y misiles.',
    bonusPerLevel: '+9% daño por nivel',
    maxLevel: 5,
    baseCost: 80,
    costStep: 70,
  },
  {
    key: 'engine',
    title: 'Propulsores de Plasma',
    description: 'Mejora la agilidad de giro y acelera la cadencia de disparo de todas tus naves.',
    bonusPerLevel: '+6% velocidad y +4% cadencia',
    maxLevel: 5,
    baseCost: 75,
    costStep: 65,
  },
  {
    key: 'hull',
    title: 'Refuerzo Estructural',
    description: 'Refuerza el casco (+1 Casco en Nv.2 y Nv.5) y alarga la duración de Valkiria Omega.',
    bonusPerLevel: '+12% duración Omega · Casco extra',
    maxLevel: 5,
    baseCost: 90,
    costStep: 80,
  },
  {
    key: 'magnet',
    title: 'Recolector Magnético',
    description: 'Amplía el radio de atracción de ítems y multiplica los créditos obtenidos en combate.',
    bonusPerLevel: '+25% imán y +12% CR',
    maxLevel: 5,
    baseCost: 65,
    costStep: 60,
  },
];

export function getUpgradeCost(def: HangarUpgradeDef, currentLevel: number): number {
  return def.baseCost + currentLevel * def.costStep;
}

export const DEFAULT_UNLOCKED_PERKS: RunPerkId[] = [
  'damage_up',
  'firerate_up',
  'hull_boost',
  'shield_cell',
  'cooldown_cut',
  'magnet_boost',
];

export const RUN_PERKS: RunPerkDef[] = [
  {
    id: 'damage_up',
    title: 'Sobrecarga Balística',
    shortEffect: '+20% Daño',
    description: '+20% de daño en todos tus disparos durante esta partida.',
    accent: 'amber',
  },
  {
    id: 'firerate_up',
    title: 'Refrigeración Activa',
    shortEffect: '+15% Cadencia',
    description: '+15% de cadencia de fuego para disparar ráfagas más densas.',
    accent: 'sky',
  },
  {
    id: 'hull_boost',
    title: 'Placas de Titanio',
    shortEffect: '+1 Casco máx.',
    description: 'Aumenta +1 Casco máximo y repara inmediatamente 2 puntos de casco.',
    accent: 'emerald',
  },
  {
    id: 'shield_cell',
    title: 'Batería de Escudo',
    shortEffect: '+1 Escudo ya',
    description: 'Equipa +1 punto de escudo energético al instante (sin esperar ítem).',
    accent: 'sky',
  },
  {
    id: 'cooldown_cut',
    title: 'Condensador Táctico',
    shortEffect: '-20% Especial',
    description: 'Reduce un 20% el enfriamiento de tu Habilidad Especial.',
    accent: 'amber',
  },
  {
    id: 'magnet_boost',
    title: 'Campo Tractor',
    shortEffect: 'x2 Imán · +25% CR',
    description: 'Duplica el radio de imán de ítems y suma +25% CR durante la partida.',
    accent: 'emerald',
  },
  {
    id: 'orbital_drones',
    title: 'Drones Escolta',
    shortEffect: '+1 Dron láser',
    description: 'Despliega un dron orbital que dispara ráfagas automáticas junto a ti.',
    accent: 'sky',
    unlockCost: 120,
  },
  {
    id: 'crit_matrix',
    title: 'Matriz Crítica',
    shortEffect: '+18% Crítico x2',
    description: '+18% de probabilidad de impacto crítico (x2 daño) al acertar.',
    accent: 'rose',
    unlockCost: 140,
  },
  {
    id: 'pierce_rounds',
    title: 'Núcleo Perforante',
    shortEffect: '+1 Perforación',
    description: 'Todos tus disparos atraviesan 1 enemigo adicional en línea.',
    accent: 'rose',
    unlockCost: 160,
  },
  {
    id: 'vampiric_hull',
    title: 'Nanobots de Asalto',
    shortEffect: 'Repara c/25 bajas',
    description: 'Cada 25 enemigos abatidos repara +1 punto de Casco automáticamente.',
    accent: 'emerald',
    unlockCost: 180,
  },
  {
    id: 'omega_charge',
    title: 'Resonancia Omega',
    shortEffect: 'Valkiria 5s',
    description: 'Activa inmediatamente la forma Valkiria Omega durante 5 segundos.',
    accent: 'amber',
    unlockCost: 220,
  },
];

export function pickRandomPerks(
  count = 3,
  currentDroneCount = 0,
  unlockedPerks: RunPerkId[] = DEFAULT_UNLOCKED_PERKS
): RunPerkDef[] {
  const allowed = new Set(unlockedPerks);
  const pool = RUN_PERKS.filter(
    (p) =>
      allowed.has(p.id) &&
      (p.id === 'orbital_drones' ? currentDroneCount < 2 : true)
  );
  const source = pool.length >= count ? pool : RUN_PERKS.filter((p) => !p.unlockCost);
  const shuffled = [...source].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

const MISSION_TEMPLATES: Array<Omit<InRunMission, 'id' | 'progress'>> = [
  {
    label: 'Caza impecable: 8 bajas sin daño',
    kind: 'no_hit_kills',
    target: 8,
    rewardCredits: 35,
    rewardScore: 450,
  },
  {
    label: 'Maestro del roce: roza 5 balas',
    kind: 'grazes',
    target: 5,
    rewardCredits: 40,
    rewardScore: 500,
  },
  {
    label: 'Cazador de élites: abate 1 Élite',
    kind: 'elites',
    target: 1,
    rewardCredits: 45,
    rewardScore: 600,
  },
  {
    label: 'Ofensiva rápida: abate 14 enemigos',
    kind: 'kills',
    target: 14,
    rewardCredits: 30,
    rewardScore: 400,
  },
];

export function createNextMission(missionIndex: number, wave: number): InRunMission {
  const tpl = MISSION_TEMPLATES[missionIndex % MISSION_TEMPLATES.length];
  const waveScale = wave >= 5 ? 1.4 : 1;
  return {
    id: `m-${missionIndex}-${Date.now()}`,
    label: tpl.label,
    kind: tpl.kind,
    progress: 0,
    target: tpl.kind === 'elites' ? 1 : Math.round(tpl.target * waveScale),
    rewardCredits: Math.round(tpl.rewardCredits * (1 + (wave - 1) * 0.12)),
    rewardScore: Math.round(tpl.rewardScore * (1 + (wave - 1) * 0.15)),
  };
}
