export const TILE = 48;
export const WORLD_COLS = 84;
export const WORLD_ROWS = 176; // 176 * 48 = 8448px tall; surface around row 10 -> boss core around row 158
export const SURFACE_ROW = 10;
export const CORE_ROW = 158;
export const MAX_DEPTH_M = 3000;

export function rowToDepthMeters(row) {
  const raw = ((row - SURFACE_ROW) / (CORE_ROW - SURFACE_ROW)) * MAX_DEPTH_M;
  return Math.max(0, Math.min(MAX_DEPTH_M, Math.round(raw)));
}

export function yToDepthMeters(y) {
  return rowToDepthMeters(y / TILE);
}

// Tile types
export const T = {
  AIR: 0,
  DIRT: 1,
  GRASS: 2,
  STONE: 3,
  BRICK: 4,
  BREAK_DIRT: 5,
  BREAK_ROCK: 6,
  WOOD_PLAT: 7,   // one-way platform
  LADDER: 8,      // climbable ladder
  SPIKE: 9,       // hazard
  LAVA: 10,       // molten pool
  CRYSTAL_ROCK: 11,
  BASALT: 12,
  OBSIDIAN: 13,
  CORE_STONE: 14,
  GOLD_ORE: 15,   // breakable ore block drops gold
  GEM_ORE: 16,    // breakable ore block drops gem + gold
  WATER_TOP: 17,  // decorative surface stream / grotto mist water
  TORCH_WALL: 18, // decorative background wall prop (non-solid)
};

export function isSolidTile(t) {
  return (
    t === T.DIRT || t === T.GRASS || t === T.STONE || t === T.BRICK ||
    t === T.BREAK_DIRT || t === T.BREAK_ROCK || t === T.CRYSTAL_ROCK ||
    t === T.BASALT || t === T.OBSIDIAN || t === T.CORE_STONE ||
    t === T.GOLD_ORE || t === T.GEM_ORE
  );
}

export function isBreakableTile(t) {
  return t === T.BREAK_DIRT || t === T.BREAK_ROCK || t === T.GOLD_ORE || t === T.GEM_ORE;
}

export const BIOMES = [
  {
    id: 'surface',
    name: 'SURFACE CAMP',
    subtitle: 'Sunlit cliffs above the old expedition shaft',
    minDepth: 0,
    maxDepth: 349,
    bgTop: '#4c96d4',
    bgBot: '#b6dcf2',
    darkness: 0.0,
    moteColor: 'rgba(255, 248, 200, 0.55)',
    ambientFreq: 110,
  },
  {
    id: 'caverns',
    name: 'UPPER CAVERNS',
    subtitle: 'Timber shafts, tangled roots, and buried fossils',
    minDepth: 350,
    maxDepth: 949,
    bgTop: '#241b16',
    bgBot: '#3a2a1e',
    darkness: 0.42,
    moteColor: 'rgba(235, 198, 130, 0.35)',
    ambientFreq: 82,
  },
  {
    id: 'crystal',
    name: 'CRYSTAL GROTTO',
    subtitle: 'Subterranean vaults glowing with azure quartz',
    minDepth: 950,
    maxDepth: 1649,
    bgTop: '#102433',
    bgBot: '#193b4f',
    darkness: 0.46,
    moteColor: 'rgba(110, 226, 255, 0.45)',
    ambientFreq: 98,
  },
  {
    id: 'mantle',
    name: 'VOLCANIC MANTLE',
    subtitle: 'Cracked basalt over rising rivers of magma',
    minDepth: 1650,
    maxDepth: 2449,
    bgTop: '#2a130e',
    bgBot: '#591e12',
    darkness: 0.36,
    moteColor: 'rgba(255, 150, 62, 0.55)',
    ambientFreq: 65,
  },
  {
    id: 'core',
    name: 'THE MOLTEN CORE',
    subtitle: 'Heart of the Earth — guarded by the Core Golem',
    minDepth: 2450,
    maxDepth: 3000,
    bgTop: '#3a1409',
    bgBot: '#a13812',
    darkness: 0.18,
    moteColor: 'rgba(255, 214, 92, 0.72)',
    ambientFreq: 55,
  },
];

export function getBiomeAtDepth(depthM) {
  for (let i = BIOMES.length - 1; i >= 0; i--) {
    if (depthM >= BIOMES[i].minDepth) return BIOMES[i];
  }
  return BIOMES[0];
}

export const PHYSICS = {
  gravity: 1680,
  maxFall: 860,
  runSpeed: 295,
  accelGround: 2400,
  accelAir: 1600,
  frictionGround: 2200,
  jumpVel: -615,
  doubleJumpVel: -560,
  climbSpeed: 215,
  ladderSlideSpeed: 510,
  ladderBoostSpeed: 470,
  ladderBoostDur: 0.22,
  ladderBoostCost: 14,
  dashSpeed: 640,
  dashDur: 0.18,
  dashCost: 26,
  dashCooldown: 0.42,
  coyoteTime: 0.11,
  jumpBuffer: 0.12,
  playerW: 28,
  playerH: 48,
};

export const WEAPONS = [
  {
    id: 'pickaxe',
    name: 'PICKAXE',
    icon: '⛏',
    type: 'melee',
    damage: 18,
    range: 64,
    cooldown: 0.30,
    energyCost: 0,
    minePower: 1,
    knockback: 260,
    desc: 'Reliable miner pickaxe. Smashes soft dirt, ores, and crates.',
    color: '#d8e2eb',
  },
  {
    id: 'drill',
    name: 'DRILL',
    icon: '🔩',
    type: 'drill',
    damage: 12,
    range: 68,
    cooldown: 0.12,
    energyCost: 5,
    minePower: 2,
    knockback: 130,
    desc: 'Pneumatic bore. Rapid multi-hit strikes and fast rock breaking.',
    color: '#f4c158',
  },
  {
    id: 'blaster',
    name: 'BLASTER',
    icon: '🔫',
    type: 'ranged',
    damage: 20,
    range: 460,
    cooldown: 0.28,
    energyCost: 12,
    minePower: 1,
    knockback: 190,
    projSpeed: 690,
    projColor: '#7be8ff',
    desc: 'Fires crisp quartz bolts. Great against swooping bats.',
    color: '#63d7f2',
  },
  {
    id: 'blade',
    name: 'BLADE',
    icon: '⚔',
    type: 'wave',
    damage: 34,
    range: 84,
    cooldown: 0.38,
    energyCost: 18,
    minePower: 2,
    knockback: 320,
    projSpeed: 540,
    projColor: '#8ef5ff',
    desc: 'Heavy crystal cleave releasing a piercing frost-wave.',
    color: '#46c6ff',
  },
  {
    id: 'cannon',
    name: 'MAGMA',
    icon: '💣',
    type: 'bomb',
    damage: 58,
    range: 340,
    cooldown: 0.56,
    energyCost: 30,
    minePower: 3,
    knockback: 420,
    projSpeed: 460,
    blastRadius: 96,
    projColor: '#ff7b29',
    desc: 'Lobs explosive magma orbs that smash rock walls & bosses.',
    color: '#ff6f28',
  },
];

export function getWeapon(id) {
  return WEAPONS.find((w) => w.id === id) || WEAPONS[0];
}

export const UPGRADES = [
  {
    id: 'damage',
    name: 'TEMPERED EDGE',
    desc: '+22% damage for every weapon.',
    maxLevel: 5,
    baseCost: 60,
    costStep: 75,
    icon: '⚔',
  },
  {
    id: 'hp',
    name: 'REINFORCED SUIT',
    desc: '+25 Max HP & restores full health.',
    maxLevel: 5,
    baseCost: 65,
    costStep: 80,
    icon: '❤',
  },
  {
    id: 'energy',
    name: 'CORE BATTERY',
    desc: '+20% Energy capacity & faster regen.',
    maxLevel: 4,
    baseCost: 60,
    costStep: 70,
    icon: '⚡',
  },
  {
    id: 'boots',
    name: 'THRUST BOOTS',
    desc: 'Unlocks Double Jump & boosts run speed.',
    maxLevel: 3,
    baseCost: 75,
    costStep: 110,
    icon: '👢',
  },
  {
    id: 'lamp',
    name: 'HALOGEN LAMP',
    desc: 'Widens underground headlamp glow radius.',
    maxLevel: 3,
    baseCost: 55,
    costStep: 65,
    icon: '💡',
  },
];

export function getUpgradeCost(upg, currentLevel) {
  return upg.baseCost + currentLevel * upg.costStep;
}

export const RELICS = [
  { id: 'compass', name: 'Brass Compass', icon: '🧭', biome: 'surface' },
  { id: 'ammonite', name: 'Ammonite Fossil', icon: '🐚', biome: 'caverns' },
  { id: 'lantern', name: 'Old Oil Lamp', icon: '🏮', biome: 'caverns' },
  { id: 'geode', name: 'Star Geode', icon: '💠', biome: 'crystal' },
  { id: 'prism', name: 'Azure Prism', icon: '🔷', biome: 'crystal' },
  { id: 'crown', name: 'Obsidian Idol', icon: '🗿', biome: 'mantle' },
  { id: 'ember', name: 'Phoenix Ember', icon: '🔥', biome: 'mantle' },
  { id: 'heart', name: 'Core Medallion', icon: '☀', biome: 'core' },
];

export const DIFFICULTIES = {
  normal: { id: 'normal', label: 'NORMAL', hpMult: 1.0, dmgMult: 1.0, spdMult: 1.0, cdMult: 1.0 },
  hard: { id: 'hard', label: 'HARD', hpMult: 1.35, dmgMult: 1.4, spdMult: 1.18, cdMult: 0.78 },
  nightmare: { id: 'nightmare', label: 'NIGHTMARE', hpMult: 1.75, dmgMult: 1.85, spdMult: 1.32, cdMult: 0.62 },
};

export const ENEMY_STATS = {
  bat: { name: 'Cave Bat', hp: 48, damage: 15, gold: 12, speed: 210, w: 38, h: 30, fly: true },
  mole: { name: 'Burrowing Mole', hp: 78, damage: 18, gold: 16, speed: 192, w: 44, h: 28, fly: false },
  crystal: { name: 'Crystal Golem', hp: 195, damage: 28, gold: 34, speed: 108, w: 50, h: 64, fly: false },
  slime: { name: 'Magma Slime', hp: 120, damage: 25, gold: 26, speed: 152, w: 42, h: 30, fly: false },
  salamander: { name: 'Lava Salamander', hp: 165, damage: 28, gold: 36, speed: 148, w: 56, h: 30, fly: false },
  core_golem: { name: 'CORE GOLEM', hp: 1450, damage: 34, gold: 320, speed: 124, w: 96, h: 112, fly: false, boss: true },
};
