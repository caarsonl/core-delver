export const TILE = 48;
export const WORLD_COLS = 108; // Crisp vertical shaft proportions
export const WORLD_ROWS = 1220; // 1220 * 48 = 58,560px tall — preserves 0-6,000m + 9,000m Endgame Expansion!
export const SURFACE_ROW = 10;
export const CORE_ROW = 1190;
export const CORE_ARENA_TRIGGER_ROW = 1168;
export const MAX_DEPTH_M = 15000; // 15,000m Deep Core Endgame Odyssey!

// Single source of truth for biome row boundaries (0-6,000m preserved 1:1 + 6,000m-15,000m Endgame!)
export const STRATA_ROWS = {
  caverns: 42,     // ~407m
  aquifer: 105,    // ~1,208m
  fungal: 176,     // ~2,110m
  crystal: 246,    // ~3,000m
  catacombs: 321,  // ~3,953m
  mantle: 392,     // ~4,856m
  outer_core: 482, // 6,000m — START OF 9,000m ENDGAME EXPANSION!
  dynamo: 600,     // 7,500m
  citadel: 718,    // 9,000m
  prism: 836,      // 10,500m — NEW PRISM SANCTUM!
  temporal: 954,   // 12,000m
  core: 1072,      // 13,500m -> 15,000m
};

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
  WOOD_PLAT: 7,     // one-way platform
  LADDER: 8,        // climbable ladder
  SPIKE: 9,         // hazard
  LAVA: 10,         // molten pool
  CRYSTAL_ROCK: 11,
  BASALT: 12,
  OBSIDIAN: 13,
  CORE_STONE: 14,
  GOLD_ORE: 15,     // breakable ore block drops gold
  GEM_ORE: 16,      // breakable ore block drops gem + gold
  WATER_TOP: 17,    // Aquifer water surface / swim pool
  TORCH_WALL: 18,   // decorative background wall prop
  LIMESTONE: 19,    // Sunken Aquifer rock
  FUNGAL_ROCK: 20,  // Fungal Undergrowth rock
  CATACOMB_BRICK: 21,// Forgotten Catacombs carved stone
  COPPER_ORE: 22,   // early breakable ore
  MYTHRIL_ORE: 23,  // deep high-value ore
  SEAL_GATE: 24,    // glowing Ancient Seal barrier (opens with 4 Sigils!)
  DOOR_LOCKED: 25,  // dungeon rune door (opens via linked Pressure Plate!)
  IRON_ROCK: 26,    // Outer Core Sea molten iron crust
  DYNAMO_ROCK: 27,  // Dynamo Rift magnetized alloy stone
  CITADEL_BRICK: 28,// Cinder Citadel fortress stone
  TEMPORAL_ROCK: 29,// Temporal Abyss starlight stone
  PRISM_BLOCK: 30,  // Prism Sanctum diamond-amethyst stone
};

export function isSolidTile(t) {
  return (
    t === T.DIRT || t === T.GRASS || t === T.STONE || t === T.BRICK ||
    t === T.BREAK_DIRT || t === T.BREAK_ROCK || t === T.CRYSTAL_ROCK ||
    t === T.BASALT || t === T.OBSIDIAN || t === T.CORE_STONE ||
    t === T.GOLD_ORE || t === T.GEM_ORE || t === T.LIMESTONE ||
    t === T.FUNGAL_ROCK || t === T.CATACOMB_BRICK || t === T.COPPER_ORE ||
    t === T.MYTHRIL_ORE || t === T.SEAL_GATE || t === T.DOOR_LOCKED ||
    t === T.IRON_ROCK || t === T.DYNAMO_ROCK || t === T.CITADEL_BRICK ||
    t === T.TEMPORAL_ROCK || t === T.PRISM_BLOCK
  );
}

export function isBreakableTile(t) {
  return (
    t === T.BREAK_DIRT || t === T.BREAK_ROCK ||
    t === T.COPPER_ORE || t === T.GOLD_ORE || t === T.GEM_ORE || t === T.MYTHRIL_ORE
  );
}

export const BIOMES = [
  {
    id: 'surface',
    name: 'SURFACE CAMP',
    subtitle: 'Sunlit cliffs above the 15,000m abyssal shaft',
    minDepth: 0,
    maxDepth: 399,
    bgTop: '#4c96d4',
    bgBot: '#b6dcf2',
    darkness: 0.0,
    moteColor: 'rgba(255, 248, 200, 0.55)',
    ambientFreq: 110,
  },
  {
    id: 'caverns',
    name: 'UPPER CAVERNS',
    subtitle: 'Timber shafts, tangled roots, and the Mole King lair',
    minDepth: 400,
    maxDepth: 1199,
    bgTop: '#241b16',
    bgBot: '#3a2a1e',
    darkness: 0.42,
    moteColor: 'rgba(235, 198, 130, 0.35)',
    ambientFreq: 82,
  },
  {
    id: 'aquifer',
    name: 'SUNKEN AQUIFER',
    subtitle: 'Echoing limestone caverns and luminous underground pools',
    minDepth: 1200,
    maxDepth: 2099,
    bgTop: '#0d2633',
    bgBot: '#154454',
    darkness: 0.44,
    moteColor: 'rgba(110, 232, 232, 0.45)',
    ambientFreq: 92,
  },
  {
    id: 'fungal',
    name: 'FUNGAL UNDERGROWTH',
    subtitle: 'Giant bioluminescent mushroom vaults pulsing with spores',
    minDepth: 2100,
    maxDepth: 2999,
    bgTop: '#1d122e',
    bgBot: '#311d4a',
    darkness: 0.46,
    moteColor: 'rgba(195, 130, 255, 0.48)',
    ambientFreq: 104,
  },
  {
    id: 'crystal',
    name: 'CRYSTAL GROTTO',
    subtitle: 'Towering azure quartz vaults humming in the deep',
    minDepth: 3000,
    maxDepth: 3949,
    bgTop: '#102433',
    bgBot: '#193b4f',
    darkness: 0.46,
    moteColor: 'rgba(110, 226, 255, 0.48)',
    ambientFreq: 98,
  },
  {
    id: 'catacombs',
    name: 'FORGOTTEN CATACOMBS',
    subtitle: 'Ancient gilded brick trials guarding forgotten relics',
    minDepth: 3950,
    maxDepth: 4849,
    bgTop: '#241c14',
    bgBot: '#3d2f20',
    darkness: 0.48,
    moteColor: 'rgba(245, 204, 120, 0.4)',
    ambientFreq: 74,
  },
  {
    id: 'mantle',
    name: 'VOLCANIC MANTLE',
    subtitle: 'Cracked basalt over roaring rivers of magma',
    minDepth: 4850,
    maxDepth: 5999,
    bgTop: '#2a130e',
    bgBot: '#591e12',
    darkness: 0.38,
    moteColor: 'rgba(255, 150, 62, 0.58)',
    ambientFreq: 65,
  },
  {
    id: 'outer_core',
    name: 'OUTER CORE SEA',
    subtitle: '6,000m Endgame — Molten iron oceans & Arc Coil foundry',
    minDepth: 6000,
    maxDepth: 7499,
    bgTop: '#331208',
    bgBot: '#6e280e',
    darkness: 0.32,
    moteColor: 'rgba(255, 178, 72, 0.62)',
    ambientFreq: 62,
  },
  {
    id: 'dynamo',
    name: 'DYNAMO RIFT',
    subtitle: '7,500m — Low-gravity Boost Rings & Dynamo Colossus',
    minDepth: 7500,
    maxDepth: 8999,
    bgTop: '#0b1d2e',
    bgBot: '#133d4f',
    darkness: 0.28,
    moteColor: 'rgba(110, 245, 255, 0.65)',
    ambientFreq: 86,
  },
  {
    id: 'citadel',
    name: 'CINDER CITADEL',
    subtitle: '9,000m — Laser Security Gates, Solar Scythe & Executioner',
    minDepth: 9000,
    maxDepth: 10499,
    bgTop: '#261412',
    bgBot: '#47211c',
    darkness: 0.34,
    moteColor: 'rgba(255, 196, 110, 0.52)',
    ambientFreq: 68,
  },
  {
    id: 'prism',
    name: 'PRISM SANCTUM',
    subtitle: '10,500m — Diamond mirror labyrinths, shrines & Boost Rings',
    minDepth: 10500,
    maxDepth: 11999,
    bgTop: '#161133',
    bgBot: '#29215e',
    darkness: 0.26,
    moteColor: 'rgba(255, 158, 242, 0.65)',
    ambientFreq: 106,
  },
  {
    id: 'temporal',
    name: 'TEMPORAL ABYSS',
    subtitle: '12,000m — Low-G Starlit Chasm, Star Nova & Chrono Phantom',
    minDepth: 12000,
    maxDepth: 13499,
    bgTop: '#140c29',
    bgBot: '#2d1654',
    darkness: 0.24,
    moteColor: 'rgba(202, 162, 255, 0.72)',
    ambientFreq: 96,
  },
  {
    id: 'core',
    name: 'THE INNER CORE',
    subtitle: '13,500m–15,000m — Heart of Earth & the 4-Stage Sovereign',
    minDepth: 13500,
    maxDepth: 15000,
    bgTop: '#3a1409',
    bgBot: '#a13812',
    darkness: 0.16,
    moteColor: 'rgba(255, 214, 92, 0.78)',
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
  climbSpeed: 225,
  ladderSlideSpeed: 540,
  ladderBoostSpeed: 495,
  ladderBoostDur: 0.24,
  ladderBoostCost: 13,
  dashSpeed: 640,
  dashDur: 0.18,
  dashCost: 24,
  dashCooldown: 0.40,
  coyoteTime: 0.11,
  jumpBuffer: 0.12,
  playerW: 28,
  playerH: 48,
};

export const WEAPONS = [
  {
    id: 'pickaxe', name: 'PICK', icon: '⛏', type: 'melee',
    damage: 18, range: 64, cooldown: 0.30, energyCost: 0, minePower: 1, knockback: 260,
    desc: 'Starter miner pickaxe. Smashes soft dirt, ores & crates.', color: '#d8e2eb',
  },
  {
    id: 'drill', name: 'DRILL', icon: '🔩', type: 'drill',
    damage: 13, range: 68, cooldown: 0.11, energyCost: 4, minePower: 2, knockback: 130,
    desc: 'Pneumatic bore. Rapid multi-hit strikes & fast rock breaking.', color: '#f4c158',
  },
  {
    id: 'blaster', name: 'BLAST', icon: '🔫', type: 'ranged',
    damage: 21, range: 480, cooldown: 0.26, energyCost: 10, minePower: 1, knockback: 190,
    projSpeed: 700, projColor: '#7be8ff',
    desc: 'Fires crisp quartz bolts. Ideal against swooping bats.', color: '#63d7f2',
  },
  {
    id: 'lance', name: 'LANCE', icon: '🔱', type: 'melee',
    damage: 29, range: 96, cooldown: 0.28, energyCost: 8, minePower: 2, knockback: 310,
    desc: 'Long-reach Coral Lance from the Sunken Aquifer.', color: '#45e6d3',
  },
  {
    id: 'spore', name: 'SPORE', icon: '🍄', type: 'ranged',
    damage: 26, range: 420, cooldown: 0.34, energyCost: 13, minePower: 1, knockback: 220,
    projSpeed: 480, projColor: '#c978ff', bounce: true,
    desc: 'Fungal Staff firing bouncing toxic spores across rooms.', color: '#c978ff',
  },
  {
    id: 'blade', name: 'BLADE', icon: '⚔', type: 'wave',
    damage: 38, range: 86, cooldown: 0.36, energyCost: 16, minePower: 2, knockback: 330,
    projSpeed: 560, projColor: '#8ef5ff',
    desc: 'Frost-Crystal cleave releasing a piercing chilling wave.', color: '#46c6ff',
  },
  {
    id: 'rail', name: 'RAIL', icon: '⚡', type: 'ranged',
    damage: 48, range: 640, cooldown: 0.42, energyCost: 22, minePower: 3, knockback: 350,
    projSpeed: 980, projColor: '#ffe066', pierce: true,
    desc: 'Ancient Catacomb Railgun piercing through rock & armored foes.', color: '#ffe066',
  },
  {
    id: 'cannon', name: 'MAGMA', icon: '💣', type: 'bomb',
    damage: 66, range: 360, cooldown: 0.54, energyCost: 28, minePower: 4, knockback: 440,
    projSpeed: 470, blastRadius: 108, projColor: '#ff7b29',
    desc: 'Lobs explosive magma orbs that shatter walls & bosses.', color: '#ff6f28',
  },
  // Core Delver 8.0 — 3 Brand-New Endgame Weapons (6,000m -> 15,000m)!
  {
    id: 'arc', name: 'ARC', icon: '🌩', type: 'ranged',
    damage: 54, range: 540, cooldown: 0.34, energyCost: 18, minePower: 3, knockback: 260,
    projSpeed: 820, projColor: '#4ce8ff', chain: 2,
    desc: 'Outer Core Arc Coil firing chain-lightning bolts that jump to nearby foes!', color: '#4ce8ff',
  },
  {
    id: 'scythe', name: 'SCYTHE', icon: '🌙', type: 'boomerang',
    damage: 62, range: 460, cooldown: 0.44, energyCost: 20, minePower: 4, knockback: 320,
    projSpeed: 640, projColor: '#ffae33', pierce: true,
    desc: 'Cinder Citadel Solar Scythe — slices through enemies & boomerangs back!', color: '#ffae33',
  },
  {
    id: 'nova', name: 'NOVA', icon: '✦', type: 'ranged',
    damage: 58, range: 620, cooldown: 0.38, energyCost: 22, minePower: 4, knockback: 280,
    projSpeed: 760, projColor: '#ca9eff', split: true,
    desc: 'Temporal Star Nova — cosmic orbs that split into 3 piercing star shards!', color: '#ca9eff',
  },
];

export function getWeapon(id) {
  return WEAPONS.find((w) => w.id === id) || WEAPONS[0];
}

export const UPGRADES = [
  { id: 'damage', name: 'TEMPERED EDGE', desc: '+20% damage for every weapon.', maxLevel: 10, baseCost: 60, costStep: 80, icon: '⚔' },
  { id: 'hp', name: 'REINFORCED SUIT', desc: '+25 Max HP & restores full health.', maxLevel: 10, baseCost: 65, costStep: 85, icon: '❤' },
  { id: 'energy', name: 'CORE BATTERY', desc: '+20% Energy capacity & faster regen.', maxLevel: 7, baseCost: 60, costStep: 75, icon: '⚡' },
  { id: 'boots', name: 'THRUST BOOTS', desc: 'Unlocks Double Jump (LV1) & Triple Jump (LV4)!', maxLevel: 5, baseCost: 75, costStep: 115, icon: '👢' },
  { id: 'lamp', name: 'HALOGEN LAMP', desc: 'Widens underground headlamp glow radius.', maxLevel: 5, baseCost: 55, costStep: 70, icon: '💡' },
  { id: 'armor', name: 'MYTHRIL PLATING', desc: 'Reduces all incoming damage by 7% per level.', maxLevel: 6, baseCost: 90, costStep: 110, icon: '🛡' },
  { id: 'magnet', name: 'ORE MAGNET', desc: 'Wider loot pull & +15% Gold per nugget.', maxLevel: 4, baseCost: 80, costStep: 105, icon: '🧲' },
  { id: 'crit', name: 'KEEN LENS', desc: '+6% Critical Hit chance per level.', maxLevel: 5, baseCost: 95, costStep: 120, icon: '🎯' },
];

export function getUpgradeCost(upg, currentLevel) {
  return upg.baseCost + currentLevel * upg.costStep;
}

export const SIGILS = [
  { id: 'amber', name: 'Amber Sigil', icon: '🟠', biome: 'caverns', color: '#f4b93b' },
  { id: 'tide', name: 'Tide Sigil', icon: '🔵', biome: 'aquifer', color: '#45e6d3' },
  { id: 'prism', name: 'Prism Sigil', icon: '🔷', biome: 'crystal', color: '#5adfff' },
  { id: 'ember', name: 'Ember Sigil', icon: '🔴', biome: 'mantle', color: '#ff6f28' },
];

export const RELICS = [
  { id: 'compass', name: 'Brass Compass', icon: '🧭', biome: 'surface' },
  { id: 'pick_charm', name: 'Miner Token', icon: '🏅', biome: 'surface' },
  { id: 'ammonite', name: 'Ammonite Fossil', icon: '🐚', biome: 'caverns' },
  { id: 'lantern', name: 'Old Oil Lamp', icon: '🏮', biome: 'caverns' },
  { id: 'conch', name: 'Siren Conch', icon: '🪺', biome: 'aquifer' },
  { id: 'pearl', name: 'Abyss Pearl', icon: '🫧', biome: 'aquifer' },
  { id: 'spore_orb', name: 'Lumen Spore', icon: '🍄', biome: 'fungal' },
  { id: 'amber_bug', name: 'Glow Beetle', icon: '🪲', biome: 'fungal' },
  { id: 'geode', name: 'Star Geode', icon: '💠', biome: 'crystal' },
  { id: 'prism', name: 'Azure Prism', icon: '🔷', biome: 'crystal' },
  { id: 'scarab', name: 'Gold Scarab', icon: '🐞', biome: 'catacombs' },
  { id: 'tablet_gold', name: 'Royal Seal', icon: '📜', biome: 'catacombs' },
  { id: 'crown', name: 'Obsidian Idol', icon: '🗿', biome: 'mantle' },
  { id: 'ember', name: 'Phoenix Ember', icon: '🔥', biome: 'mantle' },
  { id: 'iron_gyro', name: 'Molten Gyro', icon: '⚙', biome: 'outer_core' },
  { id: 'dynamo_coil', name: 'Dynamo Coil', icon: '🧲', biome: 'dynamo' },
  { id: 'citadel_crest', name: 'Citadel Crest', icon: '🛡', biome: 'citadel' },
  { id: 'prism_crown', name: 'Prism Diadem', icon: '👑', biome: 'prism' },
  { id: 'star_compass', name: 'Mirror Astrolabe', icon: '🔮', biome: 'prism' },
  { id: 'chrono_shard', name: 'Chrono Shard', icon: '⏳', biome: 'temporal' },
  { id: 'void_lantern', name: 'Void Lantern', icon: '🌌', biome: 'temporal' },
  { id: 'aether_core', name: 'Aether Catalyst', icon: '✨', biome: 'outer_core' },
  { id: 'heart', name: 'Core Medallion', icon: '☀', biome: 'core' },
  { id: 'nova_ring', name: 'Solar Signet', icon: '💍', biome: 'core' },
];

export const DIFFICULTIES = {
  normal: { id: 'normal', label: 'NORMAL', hpMult: 1.0, dmgMult: 1.0, spdMult: 1.0, cdMult: 1.0 },
  hard: { id: 'hard', label: 'HARD', hpMult: 1.35, dmgMult: 1.4, spdMult: 1.18, cdMult: 0.78 },
  nightmare: { id: 'nightmare', label: 'NIGHTMARE', hpMult: 1.75, dmgMult: 1.85, spdMult: 1.32, cdMult: 0.62 },
};

export const ENEMY_STATS = {
  bat: { name: 'Cave Bat', spriteKind: 'bat', hp: 52, damage: 15, gold: 14, speed: 210, w: 38, h: 30, fly: true, scale: 1.02 },
  mole: { name: 'Burrowing Mole', spriteKind: 'mole', hp: 84, damage: 18, gold: 18, speed: 194, w: 44, h: 28, fly: false, scale: 1.08 },
  crystal: { name: 'Crystal Golem', spriteKind: 'crystal', hp: 220, damage: 28, gold: 38, speed: 112, w: 50, h: 64, fly: false, scale: 1.44 },
  slime: { name: 'Magma Slime', spriteKind: 'slime', hp: 135, damage: 24, gold: 28, speed: 154, w: 42, h: 30, fly: false, scale: 1.12 },
  salamander: { name: 'Lava Salamander', spriteKind: 'salamander', hp: 180, damage: 29, gold: 40, speed: 152, w: 56, h: 30, fly: false, scale: 1.12 },
  // 8 New Core Delver 5.0 Animated Enemies!
  beetle: { name: 'Armored Beetle', spriteKind: 'beetle', hp: 96, damage: 16, gold: 24, speed: 122, w: 42, h: 28, fly: false, armored: true, scale: 1.0 },
  spider: { name: 'Cave Spider', spriteKind: 'spider', hp: 74, damage: 17, gold: 22, speed: 155, w: 38, h: 28, fly: true, scale: 1.0 },
  crab: { name: 'Coral Crab', spriteKind: 'crab', hp: 128, damage: 21, gold: 30, speed: 176, w: 44, h: 30, fly: false, scale: 1.0 },
  jelly: { name: 'Volt Jellyfish', spriteKind: 'jelly', hp: 98, damage: 20, gold: 28, speed: 98, w: 36, h: 42, fly: true, scale: 1.0 },
  shroom: { name: 'Spore Hopper', spriteKind: 'shroom', hp: 138, damage: 22, gold: 32, speed: 146, w: 38, h: 34, fly: false, scale: 1.0 },
  wisp: { name: 'Grotto Wisp', spriteKind: 'wisp', hp: 145, damage: 24, gold: 36, speed: 136, w: 38, h: 38, fly: true, scale: 1.0 },
  skeleton: { name: 'Gilded Sentinel', spriteKind: 'skeleton', hp: 235, damage: 29, gold: 46, speed: 148, w: 36, h: 52, fly: false, scale: 1.0 },
  ember_imp: { name: 'Cinder Imp', spriteKind: 'ember_imp', hp: 175, damage: 27, gold: 44, speed: 196, w: 40, h: 36, fly: true, scale: 1.0 },
  // 4 Biome Mini-Bosses guarding Ancient Sigils!
  mole_king: {
    name: 'IRON MOLE KING', spriteKind: 'mole', hp: 480, damage: 26, gold: 130, speed: 188,
    w: 72, h: 48, fly: false, miniboss: true, sigil: 'amber', scale: 1.72, tint: 'sepia(0.55) hue-rotate(-10deg) saturate(1.8)',
  },
  tide_slime: {
    name: 'TIDE LEVIATHAN', spriteKind: 'slime', hp: 620, damage: 28, gold: 165, speed: 166,
    w: 76, h: 54, fly: false, miniboss: true, sigil: 'tide', scale: 1.9, tint: 'hue-rotate(155deg) saturate(1.6)',
  },
  quartz_warden: {
    name: 'QUARTZ WARDEN', spriteKind: 'crystal', hp: 820, damage: 32, gold: 210, speed: 126,
    w: 74, h: 92, fly: false, miniboss: true, sigil: 'prism', scale: 2.05, tint: 'hue-rotate(25deg) brightness(1.15)',
  },
  magma_drake: {
    name: 'MAGMA DRAKE', spriteKind: 'salamander', hp: 1050, damage: 36, gold: 260, speed: 170,
    w: 88, h: 52, fly: false, miniboss: true, sigil: 'ember', scale: 1.88, tint: 'saturate(1.7) contrast(1.12)',
  },
  // 3 NEW Endgame Mini-Bosses (6,000m -> 15,000m)!
  dynamo_colossus: {
    name: 'DYNAMO COLOSSUS', spriteKind: 'crystal', hp: 1350, damage: 36, gold: 340, speed: 144,
    w: 78, h: 96, fly: false, miniboss: true, endgameBoss: true, scale: 2.15, tint: 'hue-rotate(185deg) saturate(1.9) brightness(1.2)',
  },
  citadel_executioner: {
    name: 'CITADEL EXECUTIONER', spriteKind: 'skeleton', hp: 1580, damage: 40, gold: 400, speed: 168,
    w: 56, h: 78, fly: false, miniboss: true, endgameBoss: true, scale: 1.45,
  },
  chrono_phantom: {
    name: 'CHRONO PHANTOM', spriteKind: 'wisp', hp: 1720, damage: 42, gold: 460, speed: 162,
    w: 62, h: 62, fly: true, miniboss: true, endgameBoss: true, scale: 1.55,
  },
  // Legacy Final Boss stats (kept for save safety)
  core_golem: {
    name: 'CORE GOLEM', spriteKind: 'core_golem', hp: 2200, damage: 38, gold: 500, speed: 132,
    w: 96, h: 112, fly: false, boss: true, scale: 2.34,
  },
  // Ultimate 4-Stage Final Boss at 15,000m!
  core_sovereign: {
    name: 'OBSIDIAN TITAN', spriteKind: 'core_sovereign', hp: 3800, damage: 38, gold: 1200, speed: 148,
    w: 104, h: 118, fly: false, boss: true, scale: 1.0,
  },
};

export const BOSS_STAGES = [
  {
    phase: 1,
    name: 'OBSIDIAN TITAN',
    badge: 'STAGE I/IV',
    toast: 'STAGE I — OBSIDIAN TITAN AWAKENS!',
    fly: false,
    w: 104,
    h: 118,
    color: '#ff8a2b',
    border: '#ff7b29',
    barGrad: 'repeating-linear-gradient(to bottom, #ffbf47 0px, #ffbf47 4px, #d9461a 4px, #d9461a 14px)',
  },
  {
    phase: 2,
    name: 'DYNAMO WYRM',
    badge: 'STAGE II/IV',
    toast: '⚡ STAGE II — DYNAMO WYRM EMERGES!',
    fly: true,
    w: 118,
    h: 82,
    color: '#4ce8ff',
    border: '#4ce8ff',
    barGrad: 'repeating-linear-gradient(to bottom, #8ef5ff 0px, #8ef5ff 4px, #1b8cc2 4px, #1b8cc2 14px)',
  },
  {
    phase: 3,
    name: 'CINDER SERAPH',
    badge: 'STAGE III/IV',
    toast: '🔥 STAGE III — CINDER SERAPH ASCENDS!',
    fly: true,
    w: 122,
    h: 108,
    color: '#ff5268',
    border: '#ff4d6d',
    barGrad: 'repeating-linear-gradient(to bottom, #ffe066 0px, #ffe066 4px, #e02f4b 4px, #e02f4b 14px)',
  },
  {
    phase: 4,
    name: 'ASTRAL SINGULARITY',
    badge: 'STAGE IV/IV',
    toast: '🌌 FINAL STAGE IV — ASTRAL SINGULARITY!',
    fly: true,
    w: 112,
    h: 112,
    color: '#ca9eff',
    border: '#ca9eff',
    barGrad: 'repeating-linear-gradient(to bottom, #fff2a6 0px, #fff2a6 4px, #8d42ff 4px, #8d42ff 14px)',
  },
];
