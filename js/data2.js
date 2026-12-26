// Core Delver 2.0 — Adventure Data: NPCs, Lore, Quests, Achievements, Tutorial, Bestiary

export const TUTORIAL_STEPS = [
  { id: 'move', text: 'Move Left / Right with A/D (or ◀ ▶)', key: 'MOVE' },
  { id: 'jump', text: 'Jump onto ledges with Space / W (or JUMP)', key: 'JUMP' },
  { id: 'ladder', text: 'Step onto the mine ladder — auto-grabs! Use S/W to climb', key: 'CLIMB' },
  { id: 'attack', text: 'Swing your Pickaxe with J / Click (or ATK) to mine ore & crates', key: 'MINE' },
  { id: 'dash', text: 'Press Shift / K (or DASH) to dodge through danger — or slide on ladders!', key: 'DASH' },
  { id: 'map', text: 'Press M (or MAP) anytime to inspect your radar & find secrets!', key: 'MAP' },
];

export const NPCS = {
  barnaby: {
    id: 'barnaby',
    name: 'OLD BARNABY',
    title: 'Base Camp Foreman',
    color: '#d99844',
    hatColor: '#f2c14e',
    dialog: [
      "Welcome to the Surface Camp, rookie! Below this wooden headframe lies 3,000 meters of mystery.",
      "Tip: Press [F] at the Forge Anvil to upgrade gear or buy Potions [H] & Dynamite [G]!",
      "Heard rumor of a Steam Drill sealed behind the cracked dirt wall at the bottom of the first shaft.",
      "You don't HAVE to slay every beast — dashing past them or toggling Peaceful Mode lets you reach the Core Shard alive!",
    ],
  },
  vera: {
    id: 'vera',
    name: 'DR. VERA',
    title: 'Lead Geologist',
    color: '#4ea8c9',
    hatColor: '#e8edf2',
    dialog: [
      "Fascinating readings down here! These ancient brick arches predate our expedition by centuries.",
      "Look for glowing bounce mushrooms and crumbling bridges — trust your timing and place Torches [T] in dark caves!",
      "My research tablets are scattered across the strata. Press [B] to open your Expedition Codex!",
    ],
  },
  orin: {
    id: 'orin',
    name: 'ORIN',
    title: 'Crystal Hermit',
    color: '#73d9c8',
    hatColor: '#5ad2f5',
    dialog: [
      "The quartz sings louder the deeper we listen... Careful of the Crystal Golems' shockwaves!",
      "Swinging your weapon right as a fireball strikes will PARRY it back! Here, take courage for the Mantle below.",
      "The Molten Core Altar awaits at 3,000m. The Shard itself is guarded, not locked away!",
    ],
  },
};

export const LORE_TABLETS = [
  {
    id: 'lore_1',
    title: 'Log #1: First Descent',
    biome: 'Surface Camp',
    text: 'Day 1: Our timber shaft struck an unexpectedly hollow cavern beneath the camp. Golden nuggets literally glittered in the lantern beam.',
  },
  {
    id: 'lore_2',
    title: 'Log #2: Ancient Arches',
    biome: 'Upper Caverns',
    text: 'Day 6: Someone built these brick halls long before us. Every tunnel carries carved warnings pointing straight toward the planet heart.',
  },
  {
    id: 'lore_3',
    title: 'Log #3: Singing Quartz',
    biome: 'Crystal Grotto',
    text: 'Day 14: The azure crystals hum in harmony with our headlamps. Dr. Vera believes they channel heat safely out of the deep Mantle.',
  },
  {
    id: 'lore_4',
    title: 'Log #4: Rivers of Fire',
    biome: 'Volcanic Mantle',
    text: 'Day 22: Obsidian bridges wobble beneath our boots over rivers of magma. The thermal geysers can lift a careful explorer sky-high.',
  },
  {
    id: 'lore_5',
    title: 'Log #5: The Core Altar',
    biome: 'The Molten Core',
    text: 'Final Entry: The Golem watches over the Earth Core Shard, yet leaves the central altar open. Swift feet or fierce blades may claim it.',
  },
];

export const QUESTS = [
  { id: 'q_mine', name: 'Break Ground', desc: 'Mine 3 ore or rock blocks', target: 3, rewardGold: 45, rewardXp: 40, stat: 'blocksMined' },
  { id: 'q_drill', name: 'Power Tool', desc: 'Unlock the Pneumatic Drill chest', target: 1, rewardGold: 60, rewardXp: 55, stat: 'hasDrill' },
  { id: 'q_cavern', name: 'Into the Dark', desc: 'Reach 400m depth (Upper Caverns)', target: 400, rewardGold: 75, rewardXp: 70, stat: 'bestDepth' },
  { id: 'q_relics', name: 'Curator', desc: 'Discover 3 Ancient Relics', target: 3, rewardGold: 110, rewardXp: 100, stat: 'relicCount' },
  { id: 'q_crystal', name: 'Azure Depths', desc: 'Reach 1,000m (Crystal Grotto)', target: 1000, rewardGold: 130, rewardXp: 120, stat: 'bestDepth' },
  { id: 'q_core', name: 'Heart of Earth', desc: 'Claim the Earth Core Shard', target: 1, rewardGold: 250, rewardXp: 250, stat: 'coreCollected' },
];

export const ACHIEVEMENTS = [
  { id: 'a_miner', icon: '⛏', name: 'First Strike', desc: 'Break your first block' },
  { id: 'a_crate', icon: '🏺', name: 'Smash & Grab', desc: 'Break a treasure crate or pot' },
  { id: 'a_combo', icon: '🔥', name: 'Combo Spark', desc: 'Reach a 3x combo streak' },
  { id: 'a_crit', icon: '⚡', name: 'Critical Eye', desc: 'Land a Critical Hit' },
  { id: 'a_parry', icon: '🛡', name: 'Deflector', desc: 'Parry an enemy projectile' },
  { id: 'a_demo', icon: '🧨', name: 'Demolitionist', desc: 'Throw TNT Dynamite' },
  { id: 'a_torch', icon: '🕯', name: 'Lightbringer', desc: 'Place a Torch underground' },
  { id: 'a_lore', icon: '📜', name: 'Scholar', desc: 'Read an Expedition Lore Tablet' },
  { id: 'a_level', icon: '⭐', name: 'Seasoned Delver', desc: 'Reach Explorer Level 3' },
  { id: 'a_relics', icon: '🧭', name: 'Relic Master', desc: 'Find all 8 Ancient Relics' },
  { id: 'a_pacifist', icon: '🕊', name: 'Pacifist Path', desc: 'Reach the Core with 0 kills' },
  { id: 'a_core', icon: '☀', name: 'Core Conqueror', desc: 'Recover the Earth Core Shard' },
];

export const BESTIARY = [
  { kind: 'bat', name: 'Cave Bat', biome: 'Caverns / Grotto', tip: 'Wakes & swoops; fires aimed embers. Dash or blaster!' },
  { kind: 'mole', name: 'Burrowing Mole', biome: 'Upper Caverns', tip: 'Lunges fast when near. Jump over or drill stun.' },
  { kind: 'crystal', name: 'Crystal Golem', biome: 'Crystal Grotto', tip: 'Slams twin ice shockwaves. Jump high to dodge!' },
  { kind: 'slime', name: 'Magma Slime', biome: 'Volcanic Mantle', tip: 'Relentless jumper. Keep moving or knock back.' },
  { kind: 'salamander', name: 'Lava Salamander', biome: 'Volcanic Mantle', tip: 'Fires twin spread fireballs. Swing to PARRY!' },
  { kind: 'core_golem', name: 'CORE GOLEM', biome: 'The Molten Core', tip: '3-Phase guardian! Use side platforms — or slip past!' },
];
