// Core Delver 3.0 — The Abyssal Expedition Data: NPCs, Lore, Quests, Achievements, Tutorial, Bestiary

export const TUTORIAL_STEPS = [
  { id: 'move', text: 'Move with A/D or ◀ ▶', touchText: 'Hold ◀ / ▶ to move', key: 'MOVE' },
  { id: 'jump', text: 'Jump with Space / W', touchText: 'Tap JUMP to leap', key: 'JUMP' },
  { id: 'ladder', text: 'Step on ladder — use S/W to climb', touchText: 'Use ▲ / ▼ on ladders', key: 'CLIMB' },
  { id: 'attack', text: 'Attack / mine with J or Click', touchText: 'Tap ATK to mine & fight', key: 'MINE' },
  { id: 'dash', text: 'Dash with Shift / K to dodge', touchText: 'Tap DASH to dodge', key: 'DASH' },
  { id: 'map', text: 'Open Abyssal Radar with M', touchText: 'Tap 🗺 for the map', key: 'MAP' },
];

export const NPCS = {
  barnaby: {
    id: 'barnaby', name: 'OLD BARNABY', title: 'Base Camp Foreman', color: '#d99844', hatColor: '#f2c14e',
    dialog: [
      "Welcome to the Abyssal Expedition! Beneath us now stretches 6,371 meters — all the way to the Inner Core.",
      "To break the glowing Seal Gate at 5,800m, collect 4 Ancient Sigils: Amber, Tide, Prism & Ember.",
      "Each Sigil is guarded by a biome Mini-Boss — OR hidden inside a secret breakable side shrine for peaceful explorers!",
      "Press [F] at the Forge Anvil to upgrade gear or buy Potions [H], Elixirs & Dynamite [G]!",
    ],
  },
  vera: {
    id: 'vera', name: 'DR. VERA', title: 'Lead Geologist', color: '#4ea8c9', hatColor: '#e8edf2',
    dialog: [
      "Our seismic scans were right — the caves go twice as deep as we ever mapped!",
      "Below these ruins lies the Sunken Aquifer, then bioluminescent Fungal Vaults, Crystal Grotto, and Forgotten Catacombs.",
      "The Iron Mole King prowls the lower hall guarding the Amber Sigil — or search the cracked west wall!",
    ],
  },
  kael: {
    id: 'kael', name: 'KAEL', title: 'Aquifer Diver', color: '#3fb0a8', hatColor: '#7be8ff',
    dialog: [
      "Watch your footing near the flooded basins — water slows you down, though it softens hard falls!",
      "I spotted a gleaming Coral Lance tucked high on the eastern ledge of the Twin Flooded Halls.",
      "The Tide Leviathan rules the deep basin ahead. Swing right as projectiles hit to PARRY them!",
    ],
  },
  pip: {
    id: 'pip', name: 'PIP', title: 'Fungal Mycologist', color: '#b56ce6', hatColor: '#57f2b9',
    dialog: [
      "Isn't the glow down here marvelous?! Use the giant bouncy mushrooms to launch over crumbling spore bridges!",
      "I tucked a Spore Staff in the west Mycelium Maze — its glowing orbs bounce right around cave corners.",
      "Every 4 Ancient Relics you discover awakens a permanent expedition set bonus!",
    ],
  },
  orin: {
    id: 'orin', name: 'ORIN', title: 'Crystal Hermit', color: '#73d9c8', hatColor: '#5ad2f5',
    dialog: [
      "You've passed 3,000 meters! The quartz remembers those who came before us.",
      "Below my vault waits the Quartz Warden — shatter it or slip through the west wall shrine for the Prism Sigil.",
      "Take a Healing Potion for the Catacombs & Mantle ahead. May your headlamp never fade!",
    ],
  },
  sol: {
    id: 'sol', name: 'ARCHIVIST SOL', title: 'Catacomb Keeper', color: '#e6b85c', hatColor: '#fff2b0',
    dialog: [
      "These gilded halls hold the Rune Railgun — a beam forged from fallen stars to pierce Mythril and bosses alike.",
      "Mine the blue Mythril veins down here for immense wealth and XP before braving the Volcanic Mantle.",
      "Once all 4 Sigils shine on your HUD, the Core Gate Seal at 5,800m will open before you!",
    ],
  },
};

export const LORE_TABLETS = [
  { id: 'lore_1', title: 'Log #1: Abyssal Survey', biome: 'Surface Camp', text: 'Seismic echoes prove the mine shaft drops 6,371m straight into eight ancient subterranean strata.' },
  { id: 'lore_2', title: 'Log #2: The Four Seals', biome: 'Upper Caverns', text: 'Carved reliefs depict four Sigils — Amber, Tide, Prism, and Ember — sealing the gate above the Molten Core.' },
  { id: 'lore_3', title: 'Log #3: Echoing Waters', biome: 'Sunken Aquifer', text: 'Bioluminescent algae illuminates vast limestone lakes untouched by sunlight for a million years.' },
  { id: 'lore_4', title: 'Log #4: Diver Relic', biome: 'Sunken Aquifer', text: 'Ancient divers left behind a Coral Lance forged from abyssal reef minerals harder than iron.' },
  { id: 'lore_5', title: 'Log #5: Singing Spores', biome: 'Fungal Undergrowth', text: 'The towering caps bounce heavier loads skyward, whispering spores tuned to our headlamp batteries.' },
  { id: 'lore_6', title: 'Log #6: Prism Conduit', biome: 'Crystal Grotto', text: 'The Crystal Grotto channels heat upward from the Mantle, keeping the upper strata cool enough to traverse.' },
  { id: 'lore_7', title: 'Log #7: Gilded Kings', biome: 'Forgotten Catacombs', text: 'Long ago, subterranean engineers built the Catacomb trials and sealed Mythril ore within its crypts.' },
  { id: 'lore_8', title: 'Log #8: Star Rail', biome: 'Forgotten Catacombs', text: 'Our expedition recovered schematics for the Rune Railgun, capable of piercing straight through solid stone.' },
  { id: 'lore_9', title: 'Log #9: Magma Crossings', biome: 'Volcanic Mantle', text: 'Obsidian islands hover above molten rivers. Thermal geysers and crumbling bridges test every explorer.' },
  { id: 'lore_10', title: 'Log #10: Heart of Earth', biome: 'The Inner Core', text: 'Beyond the 4-Sigil Gate waits the Core Golem and the radiant Core Shard. Fight bravely — or slip past unseen.' },
];

export const QUESTS = [
  { id: 'q_mine', name: 'Break Ground', desc: 'Mine 4 ore or rock blocks', target: 4, rewardGold: 50, rewardXp: 45, stat: 'blocksMined' },
  { id: 'q_crates', name: 'Spelunker', desc: 'Break 4 supply crates or clay pots', target: 4, rewardGold: 55, rewardXp: 50, stat: 'cratesBroken' },
  { id: 'q_drill', name: 'Power Tool', desc: 'Unlock the Pneumatic Drill chest', target: 1, rewardGold: 65, rewardXp: 60, stat: 'hasDrill' },
  { id: 'q_cavern', name: 'Into the Dark', desc: 'Reach 500m (Upper Caverns)', target: 500, rewardGold: 75, rewardXp: 70, stat: 'bestDepth' },
  { id: 'q_hunter', name: 'Bug Hunter', desc: 'Defeat 5 underground creatures', target: 5, rewardGold: 90, rewardXp: 90, stat: 'enemiesDefeated' },
  { id: 'q_sig1', name: 'Amber Seal', desc: 'Collect 1 Ancient Sigil', target: 1, rewardGold: 110, rewardXp: 110, stat: 'sigilCount' },
  { id: 'q_aqua', name: 'Deep Diver', desc: 'Reach 1,250m (Sunken Aquifer)', target: 1250, rewardGold: 120, rewardXp: 120, stat: 'bestDepth' },
  { id: 'q_fungal', name: 'Spore Walker', desc: 'Reach 2,150m (Fungal Undergrowth)', target: 2150, rewardGold: 150, rewardXp: 140, stat: 'bestDepth' },
  { id: 'q_relics4', name: 'Curator I', desc: 'Discover 4 Ancient Relics (+10% Gold!)', target: 4, rewardGold: 160, rewardXp: 150, stat: 'relicCount' },
  { id: 'q_crystal', name: 'Azure Depths', desc: 'Reach 3,050m (Crystal Grotto)', target: 3050, rewardGold: 190, rewardXp: 175, stat: 'bestDepth' },
  { id: 'q_cata', name: 'Tomb Raider', desc: 'Reach 4,000m (Forgotten Catacombs)', target: 4000, rewardGold: 220, rewardXp: 210, stat: 'bestDepth' },
  { id: 'q_mantle', name: 'Firewalker', desc: 'Reach 4,900m (Volcanic Mantle)', target: 4900, rewardGold: 260, rewardXp: 240, stat: 'bestDepth' },
  { id: 'q_sig4', name: 'Keymaster', desc: 'Gather all 4 Ancient Sigils', target: 4, rewardGold: 350, rewardXp: 350, stat: 'sigilCount' },
  { id: 'q_relics12', name: 'Grand Curator', desc: 'Discover 12 Ancient Relics', target: 12, rewardGold: 380, rewardXp: 380, stat: 'relicCount' },
  { id: 'q_lore', name: 'Chronicler', desc: 'Read 5 Lore Tablets', target: 5, rewardGold: 200, rewardXp: 200, stat: 'loreCount' },
  { id: 'q_secret', name: 'Secret Seeker', desc: 'Discover 3 hidden secret rooms', target: 3, rewardGold: 220, rewardXp: 220, stat: 'secretCount' },
  { id: 'q_vault', name: 'Vault Breaker', desc: 'Unlock a pressure-plate dungeon door', target: 1, rewardGold: 160, rewardXp: 160, stat: 'doorsOpened' },
  { id: 'q_core', name: 'Heart of Earth', desc: 'Claim the Earth Core Shard at 6,371m', target: 1, rewardGold: 500, rewardXp: 500, stat: 'coreCollected' },
];

export const ACHIEVEMENTS = [
  { id: 'a_miner', icon: '⛏', name: 'First Strike', desc: 'Break your first block' },
  { id: 'a_crate', icon: '🏺', name: 'Smash & Grab', desc: 'Break a crate or pot' },
  { id: 'a_combo', icon: '🔥', name: 'Combo Spark', desc: 'Reach a 3x combo streak' },
  { id: 'a_crit', icon: '⚡', name: 'Critical Eye', desc: 'Land a Critical Hit' },
  { id: 'a_overkill', icon: '💥', name: 'Overkill!', desc: 'Finish a foe with massive excess DMG' },
  { id: 'a_parry', icon: '🛡', name: 'Deflector', desc: 'Parry an enemy projectile' },
  { id: 'a_demo', icon: '🧨', name: 'Demolitionist', desc: 'Throw TNT Dynamite' },
  { id: 'a_torch', icon: '🕯', name: 'Lightbringer', desc: 'Place a Torch underground' },
  { id: 'a_camp', icon: '🔥', name: 'Warm Campfire', desc: 'Heal beside a Sanctuary Campfire' },
  { id: 'a_secret1', icon: '🕵', name: 'Hidden Path', desc: 'Discover a secret room or shortcut' },
  { id: 'a_secret5', icon: '💎', name: 'Treasure Hunter', desc: 'Discover 5 secret rooms' },
  { id: 'a_portal', icon: '🌀', name: 'Portal Hopper', desc: 'Travel through a linked Rune Portal' },
  { id: 'a_vault', icon: '🚪', name: 'Dungeon Delver', desc: 'Unlock a pressure-plate Dungeon Door' },
  { id: 'a_lore', icon: '📜', name: 'Scholar', desc: 'Read an Expedition Lore Tablet' },
  { id: 'a_elixir', icon: '🧪', name: 'Speed Freak', desc: 'Drink an Elixir of Speed' },
  { id: 'a_level', icon: '⭐', name: 'Seasoned Delver', desc: 'Reach Explorer Level 5' },
  { id: 'a_level10', icon: '🌟', name: 'Abyssal Veteran', desc: 'Reach Explorer Level 10' },
  { id: 'a_depth3k', icon: '💠', name: 'Deep Diver', desc: 'Descend past 3,000 meters' },
  { id: 'a_depth5k', icon: '🌋', name: 'Mantle Walker', desc: 'Descend past 5,000 meters' },
  { id: 'a_biomes', icon: '🗺', name: 'Cartographer', desc: 'Visit all 8 underground biomes' },
  { id: 'a_bestiary', icon: '🪲', name: 'Naturalist', desc: 'Discover 6 different enemy species' },
  { id: 'a_shell', icon: '🛡️', name: 'Shell Breaker', desc: 'Defeat an Armored Beetle' },
  { id: 'a_sigil1', icon: '🔑', name: 'Seal Breaker', desc: 'Claim your first Ancient Sigil' },
  { id: 'a_sigil4', icon: '👑', name: 'Gatekeeper', desc: 'Unite all 4 Ancient Sigils' },
  { id: 'a_weapons', icon: '⚔', name: 'Arsenal', desc: 'Unlock all 8 weapons' },
  { id: 'a_mb1', icon: '🐹', name: 'Mole Crusher', desc: 'Defeat the Iron Mole King' },
  { id: 'a_mb2', icon: '🌊', name: 'Tide Breaker', desc: 'Defeat the Tide Leviathan' },
  { id: 'a_relics', icon: '🧭', name: 'Relic Master', desc: 'Find all 16 Ancient Relics' },
  { id: 'a_pacifist', icon: '🕊', name: 'Pacifist Path', desc: 'Reach the Core with 0 kills' },
  { id: 'a_core', icon: '☀', name: 'Core Conqueror', desc: 'Recover the Earth Core Shard' },
];

export const BESTIARY = [
  { kind: 'bat', name: 'Cave Bat', biome: 'All Mid-Strata', tip: 'Sleeps overhead, swoops & fires embers. Dash or blaster!' },
  { kind: 'mole', name: 'Burrowing Mole', biome: 'Upper Caverns', tip: 'Lunges fast. Jump over or drill stun.' },
  { kind: 'beetle', name: 'Armored Beetle', biome: 'Upper Caverns', tip: 'Metallic shell blocks frontal hits! Flank or jump-smash.' },
  { kind: 'spider', name: 'Cave Spider', biome: 'Caverns / Fungal', tip: 'Drops on silk and shoots slowing webs.' },
  { kind: 'crab', name: 'Coral Crab', biome: 'Sunken Aquifer', tip: 'Snapping pincers! Fast sidestep charger.' },
  { kind: 'jelly', name: 'Volt Jellyfish', biome: 'Sunken Aquifer', tip: 'Pulsing electric bell — watch for yellow zap ring!' },
  { kind: 'slime', name: 'Magma / Tide Slime', biome: 'Aquifer / Mantle', tip: 'Bouncing charger. Knock back or lance.' },
  { kind: 'shroom', name: 'Spore Hopper', biome: 'Fungal Undergrowth', tip: 'Hopping mushroom that puffs spore bursts!' },
  { kind: 'crystal', name: 'Crystal Golem', biome: 'Crystal / Catacombs', tip: 'Twin shockwave slammer. Jump high!' },
  { kind: 'wisp', name: 'Grotto Wisp', biome: 'Crystal Grotto', tip: 'Orbiting shards shield a glowing core; fires quartz bolts!' },
  { kind: 'skeleton', name: 'Gilded Sentinel', biome: 'Forgotten Catacombs', tip: 'Armored warrior with telegraphed spear lunges.' },
  { kind: 'salamander', name: 'Lava Salamander', biome: 'Catacombs / Mantle', tip: 'Twin spread fireballs. Swing to PARRY!' },
  { kind: 'ember_imp', name: 'Cinder Imp', biome: 'Mantle / Inner Core', tip: 'Agile flame flyer lobbing arcing embers.' },
  { kind: 'mole_king', name: 'IRON MOLE KING', biome: 'Upper Caverns (Mini-Boss)', tip: 'Fast charges! Drops Amber Sigil.' },
  { kind: 'tide_slime', name: 'TIDE LEVIATHAN', biome: 'Sunken Aquifer (Mini-Boss)', tip: 'Giant leap slams & water orbs! Drops Tide Sigil.' },
  { kind: 'quartz_warden', name: 'QUARTZ WARDEN', biome: 'Crystal Grotto (Mini-Boss)', tip: 'Triple shockwaves! Drops Prism Sigil.' },
  { kind: 'magma_drake', name: 'MAGMA DRAKE', biome: 'Volcanic Mantle (Mini-Boss)', tip: 'Triple fireball volleys! Drops Ember Sigil.' },
  { kind: 'core_golem', name: 'CORE GOLEM', biome: 'The Inner Core (Final Boss)', tip: 'Colossal 3-Phase guardian at 6,371m!' },
];
