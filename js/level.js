import { T, TILE, WORLD_COLS, WORLD_ROWS, SURFACE_ROW, CORE_ROW, STRATA_ROWS } from './config.js?v=15';

export function buildWorld() {
  const tiles = new Uint8Array(WORLD_COLS * WORLD_ROWS);
  const idx = (c, r) => r * WORLD_COLS + c;
  const set = (c, r, t) => {
    if (c >= 0 && c < WORLD_COLS && r >= 0 && r < WORLD_ROWS) tiles[idx(c, r)] = t;
  };
  const get = (c, r) => {
    if (c < 0 || c >= WORLD_COLS || r < 0 || r >= WORLD_ROWS) return T.OBSIDIAN;
    return tiles[idx(c, r)];
  };

  // Fill strata rock defaults across all 8 massive expanded biomes (148 x 560 = 82,880 tiles!)
  for (let r = 0; r < WORLD_ROWS; r++) {
    let base = T.AIR;
    if (r >= SURFACE_ROW && r < 16) base = T.DIRT;
    else if (r >= 16 && r < STRATA_ROWS.caverns) base = T.STONE;
    else if (r >= STRATA_ROWS.caverns && r < STRATA_ROWS.aquifer) base = T.STONE;
    else if (r >= STRATA_ROWS.aquifer && r < STRATA_ROWS.fungal) base = T.LIMESTONE;
    else if (r >= STRATA_ROWS.fungal && r < STRATA_ROWS.crystal) base = T.FUNGAL_ROCK;
    else if (r >= STRATA_ROWS.crystal && r < STRATA_ROWS.catacombs) base = T.CRYSTAL_ROCK;
    else if (r >= STRATA_ROWS.catacombs && r < STRATA_ROWS.mantle) base = T.CATACOMB_BRICK;
    else if (r >= STRATA_ROWS.mantle && r < STRATA_ROWS.core) base = T.BASALT;
    else if (r >= STRATA_ROWS.core) base = T.CORE_STONE;
    for (let c = 0; c < WORLD_COLS; c++) {
      let t = base;
      const wv = ((c * 7 + r * 3) % 3);
      if (r >= 15 && r <= 19 && r <= 15 + wv) t = T.DIRT;
      else if (r >= STRATA_ROWS.aquifer - 2 && r <= STRATA_ROWS.aquifer + 2 && r >= STRATA_ROWS.aquifer - 1 + wv) t = T.LIMESTONE;
      else if (r >= STRATA_ROWS.fungal - 2 && r <= STRATA_ROWS.fungal + 2 && r >= STRATA_ROWS.fungal - 1 + wv) t = T.FUNGAL_ROCK;
      else if (r >= STRATA_ROWS.crystal - 2 && r <= STRATA_ROWS.crystal + 2 && r >= STRATA_ROWS.crystal - 1 + wv) t = T.CRYSTAL_ROCK;
      else if (r >= STRATA_ROWS.catacombs - 2 && r <= STRATA_ROWS.catacombs + 2 && r >= STRATA_ROWS.catacombs - 1 + wv) t = T.CATACOMB_BRICK;
      else if (r >= STRATA_ROWS.mantle - 2 && r <= STRATA_ROWS.mantle + 2 && r >= STRATA_ROWS.mantle - 1 + wv) t = T.BASALT;
      else if (r >= STRATA_ROWS.core - 2 && r <= STRATA_ROWS.core + 2 && r >= STRATA_ROWS.core - 1 + wv) t = T.OBSIDIAN;
      set(c, r, t);
    }
  }

  // Indestructible outer world boundary walls
  for (let r = 0; r < WORLD_ROWS; r++) {
    for (let c = 0; c < 3; c++) set(c, r, T.OBSIDIAN);
    for (let c = WORLD_COLS - 3; c < WORLD_COLS; c++) set(c, r, T.OBSIDIAN);
  }
  for (let c = 0; c < WORLD_COLS; c++) {
    set(c, WORLD_ROWS - 1, T.OBSIDIAN);
    set(c, WORLD_ROWS - 2, T.OBSIDIAN);
  }

  // Center-shift existing core layout by +20 cols to open massive Far-West & Far-East wings!
  const SC = 20;
  const carve = (c0, r0, c1, r1) => {
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) set(c, r, T.AIR);
  };
  const fill = (c0, r0, c1, r1, t) => {
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) set(c, r, t);
  };
  const platform = (c0, c1, r, t = T.WOOD_PLAT) => {
    for (let c = c0; c <= c1; c++) set(c, r, t);
  };

  // Object collections
  const checkpoints = [];
  const anvils = [];
  const chests = [];
  const items = [];
  const enemies = [];
  const props = [];
  const npcs = [];
  const loreTablets = [];
  const crates = [];
  const mushrooms = [];
  const movingPlats = [];
  const crumbleBridges = [];
  const elevators = [];
  const signs = [];
  const drips = [];
  const campfires = [];
  const flowers = [];
  // Core Delver 6.0 New Interactive World Features!
  const vents = [];        // Updraft wind/bubble/thermal vents
  const conveyors = [];    // Animated floor conveyor belts
  const plates = [];       // Pressure plates linked to dungeon rune doors
  const doors = [];        // Locked dungeon doors opened by plates
  const springs = [];      // Healing crystal springs (restore HP + Energy)
  const portals = [];      // Paired Rune Teleporter Portals
  const secretRooms = [];  // Hidden discoverable secret rooms / shortcut vaults

  const shaftLadders = []; // Collected and stamped AFTER all carving!
  const sealGateTiles = []; // Coordinates of the 4-Sigil Core barrier!

  const addShaft = (c0, c1, r0, r1, ladderC) => {
    carve(c0, r0, c1, r1);
    platform(c0, c1, r0, T.WOOD_PLAT);
    for (let r = r0 + 5; r < r1 - 2; r += 6) platform(c0, c1, r, T.WOOD_PLAT);
    shaftLadders.push([ladderC, r0, r1]);
  };
  const addCP = (id, c, r, label, depth) => {
    checkpoints.push({ id, x: (c + 0.5) * TILE, y: (r + 1) * TILE, label, active: id === 'surface_camp' });
    elevators.push({ id, x: (c - 3 + 0.5) * TILE, y: (r + 1) * TILE, label, depth });
  };
  const addAnvil = (id, c, r) => anvils.push({ id, x: (c + 0.5) * TILE, y: (r + 1) * TILE });
  const addChest = (id, c, r, rewardType, rewardId, label) => {
    chests.push({ id, x: (c + 0.5) * TILE, y: (r + 1) * TILE, rewardType, rewardId, label, opened: false });
  };
  const addItem = (id, kind, c, r, val = 1, extraId = null) => {
    items.push({
      id, kind, x: (c + 0.5) * TILE, y: (r + 0.55) * TILE, val,
      relicId: kind === 'relic' ? extraId : null,
      sigilId: kind === 'sigil' ? extraId : null,
      collected: false, bob: Math.random() * 6.28,
    });
  };
  const FLYERS = new Set(['bat', 'spider', 'jelly', 'wisp', 'ember_imp']);
  const addEnemy = (id, kind, c, r, minC, maxC) => {
    const isFly = FLYERS.has(kind);
    enemies.push({
      id, kind,
      x: (c + 0.5) * TILE,
      y: isFly ? (r + 0.5) * TILE : (r + 1) * TILE,
      anchorY: kind === 'spider' ? (r - 1) * TILE : undefined,
      patrolMin: (minC + 0.5) * TILE,
      patrolMax: (maxC + 0.5) * TILE,
    });
  };
  const addProp = (kind, c, r) => props.push({ kind, x: (c + 0.5) * TILE, y: (r + 1) * TILE });
  const addCampfire = (c, r) => campfires.push({ x: (c + 0.5) * TILE, y: (r + 1) * TILE });
  const addNPC = (id, c, r, facing = 1) => npcs.push({ id, x: (c + 0.5) * TILE, y: (r + 1) * TILE, facing, talked: false });
  const addLore = (id, c, r) => loreTablets.push({ id, x: (c + 0.5) * TILE, y: (r + 1) * TILE, read: false });
  const addCrate = (id, c, r, kind = 'crate') => crates.push({ id, kind, x: (c + 0.5) * TILE, y: (r + 1) * TILE, broken: false });
  const addMush = (c, r, power = -840, color = '#e65573') => mushrooms.push({ x: (c + 0.5) * TILE, y: (r + 1) * TILE, power, squash: 0, color });
  const addSign = (c, r, label, sub) => signs.push({ x: (c + 0.5) * TILE, y: (r + 1) * TILE, label, sub });
  const addDrip = (c, r, color, period = 2.4) => drips.push({ x: (c + 0.5) * TILE, y: r * TILE, color, period, timer: Math.random() * period });
  const addGoldTrail = (pairs, val = 12) => pairs.forEach(([c, r], i) => addItem(`gt_${c}_${r}_${i}`, 'gold', c, r, val));
  const addMovePlat = (id, c, r, minC, maxC, vx = 76, w = 96) => {
    movingPlats.push({ id, x: c * TILE, y: r * TILE, w, h: 14, minX: minC * TILE, maxX: maxC * TILE, vx, dir: 1 });
  };
  const addCrumble = (c0, c1, r) => {
    for (let c = c0; c <= c1; c++) {
      crumbleBridges.push({ id: `cb_${c}_${r}`, x: c * TILE, y: r * TILE, w: TILE, h: 14, state: 'solid', timer: 0 });
    }
  };
  const addOreCluster = (c, r, t, count = 2) => {
    for (let i = 0; i < count; i++) set(c + i, r, t);
  };
  // New 6.0 Feature Builders
  const addVent = (c0, c1, rTop, rBot, color = '#9be8ff', power = 1450) => {
    vents.push({ x: c0 * TILE, y: rTop * TILE, w: (c1 - c0 + 1) * TILE, h: (rBot - rTop + 1) * TILE, color, power });
  };
  const addConveyor = (c0, c1, r, dir = 1, speed = 195) => {
    conveyors.push({ x: c0 * TILE, y: r * TILE, w: (c1 - c0 + 1) * TILE, h: 12, dir, speed });
  };
  const addSpring = (c0, c1, r, color = '#45e6d3') => {
    springs.push({ x: c0 * TILE, y: r * TILE + 26, w: (c1 - c0 + 1) * TILE, h: 22, color });
  };
  const addPortalPair = (id, cA, rA, cB, rB, color, labelA, labelB) => {
    const idA = `${id}_a`;
    const idB = `${id}_b`;
    portals.push({ id: idA, pairId: idB, x: (cA + 0.5) * TILE, y: (rA + 1) * TILE, color, label: labelA });
    portals.push({ id: idB, pairId: idA, x: (cB + 0.5) * TILE, y: (rB + 1) * TILE, color, label: labelB });
  };
  const addDoorWithPlate = (doorId, plateC, plateR, doorC, doorR0, doorR1, color = '#f7c348') => {
    const tilesList = [];
    for (let r = doorR0; r <= doorR1; r++) {
      set(doorC, r, T.DOOR_LOCKED);
      tilesList.push({ c: doorC, r });
    }
    doors.push({ id: doorId, tiles: tilesList, open: false, color });
    plates.push({ id: `pl_${doorId}`, doorId, x: (plateC + 0.5) * TILE, y: (plateR + 1) * TILE, pressed: false, color });
  };
  const addSecret = (id, c0, r0, c1, r1, name, rewardGold = 80) => {
    secretRooms.push({
      id, name, rewardGold,
      x: c0 * TILE, y: r0 * TILE, w: (c1 - c0 + 1) * TILE, h: (r1 - r0 + 1) * TILE,
    });
  };

  // ==================== 1. SURFACE CAMP (Rows 0..42, 0m..399m) ====================
  carve(3, 0, WORLD_COLS - 4, SURFACE_ROW - 1);
  for (let c = 3; c < WORLD_COLS - 3; c++) set(c, SURFACE_ROW, T.GRASS);

  // Far-West Lookout Hill & Relic #1: Brass Compass
  fill(8, 7, 26, 9, T.DIRT);
  platform(8, 26, 7, T.GRASS);
  platform(27, 30, 9, T.WOOD_PLAT);
  addItem('rel_compass', 'relic', 16, 6, 1, 'compass');
  addItem('surf_gem_w', 'gem', 21, 6, 25);
  addVent(4, 6, 5, 9, '#d6f7ff', 1350); // Breezy updraft to climb the high western cliff!

  // Far-East Timber Ridge & Relic #2: Miner Token
  fill(96 + SC, 8, 128, 9, T.STONE);
  platform(96 + SC, 128, 8, T.GRASS);
  platform(92 + SC, 95 + SC, 9, T.WOOD_PLAT);
  addItem('rel_pick_charm', 'relic', 104 + SC, 7, 1, 'pick_charm');
  addItem('surf_heart_e', 'heart', 108 + SC, 7, 30);
  addMush(132, 9, -860, '#62d96c');

  // Camp layout centered near col 64 (44 + SC)
  addProp('tent', 31 + SC, 9);
  addCampfire(34 + SC, 9);
  addNPC('barnaby', 36 + SC, 9, 1);
  addAnvil('anvil_surface', 39 + SC, 9);
  addCP('surface_camp', 44 + SC, 9, 'Surface Camp', 0);
  addProp('sign_down', 49 + SC, 9);
  addProp('headframe', 54 + SC, 9);
  addGoldTrail([[46 + SC, 9], [48 + SC, 9], [52 + SC, 9]]);
  for (let fc = 22 + SC; fc <= 70 + SC; fc += 6) {
    if (fc >= 30 + SC && fc <= 57 + SC) continue;
    flowers.push({ x: (fc + 0.5) * TILE, y: 10 * TILE, col: fc % 4 === 0 ? '#ffe066' : fc % 3 === 0 ? '#ff8fb1' : '#fff5f8' });
  }
  flowers.push({ x: 11.5 * TILE, y: 7 * TILE, col: '#ffe066' });
  flowers.push({ x: 19.5 * TILE, y: 7 * TILE, col: '#ff8fb1' });
  flowers.push({ x: 136.5 * TILE, y: 10 * TILE, col: '#ffe066' });

  // SECRET #1: Surface Attic Hideout tucked beneath the Western Cliff!
  carve(8, 12, 18, 16);
  addShaft(20, 23, 7, 16, 21);
  fill(19, 12, 19, 16, T.BREAK_DIRT);
  addChest('ch_surf_secret', 10, 16, 'treasure', 140, 'Smuggler Satchel');
  addOreCluster(13, 16, T.GOLD_ORE, 2);
  addProp('lantern', 12, 15);
  addSecret('sec_surf_attic', 8, 12, 18, 16, 'Surface Attic Stash', 75);

  // Entry Shaft down to First Sub-Level (rows 10..28)
  addShaft(52 + SC, 57 + SC, 10, 28, 54 + SC);
  addProp('lantern', 53 + SC, 14);
  addProp('lantern', 56 + SC, 21);
  addGoldTrail([[53 + SC, 13], [56 + SC, 18], [53 + SC, 24]]);

  // Expanded Surface Sub-Level Hall (rows 21..28, cols 14..134)
  carve(14, 21, 134, 28);
  platform(26 + SC, 38 + SC, 25, T.WOOD_PLAT);
  platform(42 + SC, 50 + SC, 24, T.WOOD_PLAT);
  platform(62 + SC, 76 + SC, 25, T.WOOD_PLAT);
  addConveyor(90, 104, 28, 1, 185);
  addProp('lantern', 32 + SC, 24);
  addProp('lantern', 68 + SC, 24);
  addProp('lantern', 112, 27);
  addProp('lantern', 126, 27);
  addLore('lore_1', 45 + SC, 23);
  addCrate('cr_s1', 48 + SC, 28, 'crate');
  addCrate('cr_s2', 66 + SC, 24, 'pot');
  addCrate('cr_s3', 80 + SC, 28, 'crate');
  addCrate('cr_s4', 50 + SC, 28, 'pot');
  addOreCluster(59 + SC, 28, T.COPPER_ORE, 2);
  addOreCluster(72 + SC, 28, T.GOLD_ORE, 2);
  addOreCluster(122, 28, T.GOLD_ORE, 3);
  // Breakable dirt wall hides Drill weapon chest on West!
  fill(28 + SC, 21, 28 + SC, 28, T.BREAK_DIRT);
  addChest('chest_drill', 23 + SC, 28, 'weapon', 'drill', 'Pneumatic Drill');
  addItem('sub_gem_w', 'gem', 25 + SC, 28, 35);
  addEnemy('e_s_mole1', 'mole', 36 + SC, 28, 30 + SC, 48 + SC);
  addEnemy('e_s_beetle1', 'beetle', 65 + SC, 28, 58 + SC, 76 + SC);
  addEnemy('e_s_bat1', 'bat', 70 + SC, 22, 60 + SC, 82 + SC);
  addDrip(44 + SC, 21, '#78b8d6');
  addDrip(74 + SC, 21, '#78b8d6');

  // SECRET #2: Far-West Smuggler's Express Shaft (skips straight from Surface Sub-Level to Caverns Minecart Floor!)
  addShaft(8, 12, 28, 84, 10);
  fill(13, 21, 13, 28, T.BREAK_DIRT);
  addSign(16, 28, 'SECRET', 'SHORTCUT');
  addGoldTrail([[9, 44], [11, 58], [9, 72]], 15);
  addSecret('sec_smuggler_shaft', 8, 28, 12, 50, "Smuggler's Express Shaft", 100);

  // Far-East ore pocket
  fill(116, 21, 116, 28, T.BREAK_DIRT);
  addItem('sub_gem_e', 'gem', 129, 27, 40);
  addCrate('cr_s5', 125, 28, 'pot');

  // ==================== 2. UPPER CAVERNS (Rows 43..108, 400m..1,199m) ====================
  addShaft(76 + SC, 81 + SC, 28, 51, 78 + SC);
  carve(18, 45, 130, 51);
  fill(32 + SC, 45, 34 + SC, 47, T.BRICK);
  fill(60 + SC, 45, 62 + SC, 47, T.BRICK);
  platform(18 + SC, 30 + SC, 49, T.WOOD_PLAT);
  platform(40 + SC, 56 + SC, 48, T.WOOD_PLAT);
  platform(66 + SC, 84 + SC, 48, T.WOOD_PLAT);
  addCP('cp_caverns', 52 + SC, 51, 'Upper Caverns', 495);
  addNPC('vera', 56 + SC, 51, -1);
  addSign(58 + SC, 51, '400m', 'CAVERNS');
  addProp('lantern', 24 + SC, 48);
  addProp('lantern', 46 + SC, 47);
  addProp('lantern', 70 + SC, 47);
  addProp('lantern', 24, 50);
  addProp('lantern', 122, 50);
  addOreCluster(16 + SC, 51, T.COPPER_ORE, 2);
  addOreCluster(88 + SC, 51, T.GOLD_ORE, 2);
  addCrate('cr_c1', 22 + SC, 51);
  addCrate('cr_c2', 74 + SC, 47, 'pot');
  addMush(36 + SC, 51, -840, '#e65573');
  addEnemy('e_c_mole1', 'mole', 26 + SC, 51, 16 + SC, 40 + SC);
  addEnemy('e_c_beetle1', 'beetle', 44 + SC, 51, 34 + SC, 58 + SC);
  addEnemy('e_c_spider1', 'spider', 66 + SC, 47, 63 + SC, 76 + SC);
  addEnemy('e_c_bat1', 'bat', 48 + SC, 46, 36 + SC, 62 + SC);
  addEnemy('e_c_mole2', 'mole', 68 + SC, 51, 60 + SC, 82 + SC);

  // Twin side descents -> West Fossil Wing & East Blaster Wing (rows 59..66)
  addShaft(20 + SC, 25 + SC, 51, 66, 22 + SC);
  addShaft(82 + SC, 87 + SC, 51, 66, 84 + SC);
  carve(18, 59, 134, 66);
  fill(17 + SC, 59, 17 + SC, 66, T.BREAK_ROCK);
  addItem('rel_ammonite', 'relic', 11 + SC, 65, 1, 'ammonite');
  addChest('ch_hp_cav', 13 + SC, 66, 'heart_vessel', 25, 'Heart Vessel (+25 HP)');
  addLore('lore_2', 36 + SC, 63);
  platform(32 + SC, 44 + SC, 64, T.WOOD_PLAT);
  platform(58 + SC, 72 + SC, 63, T.WOOD_PLAT);
  addCrumble(47 + SC, 53 + SC, 64);
  fill(46 + SC, 66, 54 + SC, 66, T.SPIKE);
  addChest('ch_blaster', 91 + SC, 66, 'weapon', 'blaster', 'Crystal Blaster');
  addAnvil('anvil_cav', 94 + SC, 66);
  addProp('lantern', 40 + SC, 63);
  addProp('lantern', 64 + SC, 62);
  addProp('lantern', 92 + SC, 65);
  addEnemy('e_c_mole3', 'mole', 30 + SC, 66, 24 + SC, 42 + SC);
  addEnemy('e_c_spider2', 'spider', 38 + SC, 60, 30 + SC, 46 + SC);
  addEnemy('e_c_bat2', 'bat', 54 + SC, 60, 44 + SC, 66 + SC);
  addEnemy('e_c_beetle2', 'beetle', 68 + SC, 66, 58 + SC, 82 + SC);
  addOreCluster(62 + SC, 66, T.GOLD_ORE, 2);

  // SECRET #3: Far-East Ancient Lift Corridor (Express Shaft skipping straight to Aquifer row 122!)
  addShaft(136, 140, 66, 122, 138);
  fill(135, 59, 135, 66, T.BREAK_ROCK);
  addVent(136, 137, 94, 121, '#7de6ff', 1500);
  addSign(131, 66, 'SECRET', 'LIFT ↓');
  addSecret('sec_east_lift', 136, 66, 140, 82, 'Ancient Lift Corridor', 120);

  // === NEW EXPANDED DUNGEON FLOOR #1: ABANDONED MINECART TUNNEL (Rows 76..84) ===
  addShaft(62, 67, 66, 84, 64);
  carve(8, 76, 132, 84);
  addConveyor(20, 40, 84, 1, 210);
  addConveyor(46, 60, 84, -1, 195);
  addConveyor(72, 92, 84, 1, 215);
  fill(41, 84, 45, 84, T.SPIKE);
  platform(41, 45, 81, T.WOOD_PLAT);
  addSpring(102, 108, 84, '#45e6d3');
  addCampfire(98, 84);
  // Pressure-plate locked Minecart Vault on far-east!
  addDoorWithPlate('door_cav_vault', 100, 80, 118, 76, 84, '#f7c348');
  platform(95, 105, 80, T.WOOD_PLAT);
  addChest('ch_cav_vault', 126, 84, 'treasure', 220, 'Foreman Gold Vault');
  addOreCluster(122, 84, T.GOLD_ORE, 3);
  addItem('cav_v_gem', 'gem', 128, 83, 60);
  addProp('lantern', 18, 83);
  addProp('lantern', 70, 83);
  addProp('lantern', 114, 83);
  addProp('lantern', 125, 83);
  addCrate('cr_mc1', 50, 84);
  addCrate('cr_mc2', 82, 84, 'pot');
  addEnemy('e_mc_beetle1', 'beetle', 34, 84, 22, 40);
  addEnemy('e_mc_spider1', 'spider', 80, 78, 70, 94);
  addEnemy('e_mc_mole1', 'mole', 110, 84, 96, 116);
  addSign(14, 84, 'DUNGEON', 'MINECART');
  addDrip(52, 76, '#78b8d6');

  // Lower Caverns Boss Hall -> Mini-Boss #1: IRON MOLE KING + 0-kill Amber Sigil Shrine!
  addShaft(46 + SC, 51 + SC, 84, 102, 48 + SC);
  carve(18, 93, 128, 102);
  fill(20 + SC, 93, 20 + SC, 102, T.BREAK_DIRT); // Secret side shrine for peaceful 0-kill Amber Sigil!
  addItem('sig_amber_alt', 'sigil', 14 + SC, 101, 1, 'amber');
  addItem('rel_lantern', 'relic', 12 + SC, 97, 1, 'lantern');
  addSecret('sec_amber_shrine', 18, 93, 39, 102, 'Amber Sigil Shrine', 90);
  platform(11 + SC, 17 + SC, 98, T.WOOD_PLAT);
  platform(30 + SC, 44 + SC, 98, T.WOOD_PLAT);
  platform(60 + SC, 74 + SC, 98, T.WOOD_PLAT);
  addProp('lantern', 38 + SC, 97);
  addProp('lantern', 66 + SC, 97);
  addProp('lantern', 88 + SC, 101);
  addMush(25 + SC, 102, -860, '#f4b93b');
  addMush(84 + SC, 102, -860, '#f4b93b');
  addCrate('cr_c3', 34 + SC, 97, 'pot');
  addEnemy('mb_mole_king', 'mole_king', 68 + SC, 102, 30 + SC, 90 + SC);
  addDrip(42 + SC, 93, '#78b8d6');

  // ==================== 3. SUNKEN AQUIFER (Rows 109..182, 1,200m..2,099m) ====================
  addShaft(78 + SC, 83 + SC, 102, 122, 80 + SC);
  carve(18, 114, 140, 122);
  fill(24 + SC, 122, 42 + SC, 122, T.WATER_TOP);
  fill(58 + SC, 122, 72 + SC, 122, T.WATER_TOP);
  platform(26 + SC, 40 + SC, 119, T.WOOD_PLAT);
  platform(60 + SC, 70 + SC, 119, T.WOOD_PLAT);
  addCP('cp_aquifer', 50 + SC, 122, 'Sunken Aquifer', 1360);
  addNPC('kael', 54 + SC, 122, -1);
  addSign(56 + SC, 122, '1200m', 'AQUIFER');
  addProp('lantern', 18 + SC, 121);
  addProp('crystal_lg', 46 + SC, 122);
  addProp('crystal_lg', 76 + SC, 122);
  addLore('lore_3', 32 + SC, 118);
  addOreCluster(14 + SC, 122, T.COPPER_ORE, 2);
  addOreCluster(88 + SC, 122, T.GOLD_ORE, 2);
  addCrate('cr_a1', 64 + SC, 118, 'pot');
  addEnemy('e_a_slime1', 'slime', 46 + SC, 122, 42 + SC, 58 + SC);
  addEnemy('e_a_crab1', 'crab', 28 + SC, 122, 18 + SC, 42 + SC);
  addEnemy('e_a_jelly1', 'jelly', 68 + SC, 117, 54 + SC, 84 + SC);
  addDrip(30 + SC, 114, '#63e2ff', 1.8);
  addDrip(66 + SC, 114, '#63e2ff', 2.1);

  // Twin Flooded Halls (rows 129..137) -> Coral Lance weapon!
  addShaft(22 + SC, 27 + SC, 122, 137, 24 + SC);
  carve(12, 129, 134, 137);
  fill(32 + SC, 136, 78 + SC, 137, T.WATER_TOP);
  addMovePlat('mp_aq1', 38 + SC, 134, 34 + SC, 52 + SC, 80, 104);
  addMovePlat('mp_aq2', 62 + SC, 133, 56 + SC, 74 + SC, 88, 104);
  platform(12 + SC, 20 + SC, 134, T.WOOD_PLAT);
  platform(82 + SC, 94 + SC, 134, T.WOOD_PLAT);
  addChest('ch_lance', 88 + SC, 134, 'weapon', 'lance', 'Coral Lance');
  addItem('rel_conch', 'relic', 14 + SC, 133, 1, 'conch');
  addItem('rel_pearl', 'relic', 56 + SC, 131, 1, 'pearl');
  addLore('lore_4', 86 + SC, 137);
  addOreCluster(12 + SC, 137, T.GOLD_ORE, 2);
  addOreCluster(93 + SC, 137, T.GEM_ORE, 2);
  addEnemy('e_a_crab2', 'crab', 26 + SC, 137, 12 + SC, 34 + SC);
  addEnemy('e_a_jelly2', 'jelly', 54 + SC, 131, 36 + SC, 76 + SC);

  // === NEW EXPANDED DUNGEON FLOOR #2: SUBMERGED GROTTO MAZE (Rows 146..156) ===
  addShaft(86 + SC, 91 + SC, 137, 156, 88 + SC);
  carve(10, 146, 134, 156);
  fill(38, 155, 96, 156, T.WATER_TOP);
  addVent(46, 48, 146, 155, '#63e2ff', 1500);
  addVent(76, 78, 146, 155, '#63e2ff', 1500);
  platform(52, 68, 150, T.WOOD_PLAT);
  platform(82, 96, 149, T.WOOD_PLAT);
  addSpring(26, 32, 156, '#45e6d3');
  addPortalPair('p_aqua', 16, 156, 126, 150, '#45e6d3', 'WEST GROTTO', 'EAST VAULT');
  platform(120, 132, 151, T.WOOD_PLAT);
  fill(118, 146, 118, 156, T.BREAK_ROCK); // Secret tunnel entrance OR take the Aqua Portal!
  addChest('ch_aq_maze', 129, 150, 'treasure', 280, 'Sunken Diver Cache');
  addSecret('sec_aq_grotto', 119, 146, 134, 156, 'Submerged Portal Vault', 120);
  addProp('crystal_lg', 35, 156);
  addProp('crystal_lg', 60, 149);
  addProp('crystal_lg', 100, 156);
  addEnemy('e_aqm_crab1', 'crab', 60, 149, 52, 68);
  addEnemy('e_aqm_jelly1', 'jelly', 68, 151, 50, 88);
  addEnemy('e_aqm_slime1', 'slime', 104, 156, 98, 116);
  addSign(108, 156, 'DUNGEON', 'GROTTO');
  addDrip(58, 146, '#63e2ff', 1.5);

  // Tidal Basin -> Mini-Boss #2: TIDE LEVIATHAN + Tide Sigil Shrine!
  addShaft(46, 51, 156, 176, 48);
  carve(14, 166, 128, 176);
  fill(18 + SC, 166, 18 + SC, 176, T.BREAK_ROCK);
  addItem('sig_tide_alt', 'sigil', 13 + SC, 175, 1, 'tide');
  addChest('ch_hp_aq', 15 + SC, 176, 'heart_vessel', 25, 'Heart Vessel (+25 HP)');
  addSecret('sec_tide_shrine', 14, 166, 37, 176, 'Tide Sigil Shrine', 110);
  fill(34 + SC, 176, 54 + SC, 176, T.WATER_TOP);
  platform(26 + SC, 36 + SC, 172, T.WOOD_PLAT);
  platform(52 + SC, 66 + SC, 172, T.WOOD_PLAT);
  addProp('crystal_lg', 32 + SC, 176);
  addProp('crystal_lg', 70 + SC, 176);
  addMush(22 + SC, 176, -880, '#45e6d3');
  addEnemy('mb_tide_slime', 'tide_slime', 68 + SC, 176, 26 + SC, 90 + SC);
  addDrip(48 + SC, 166, '#63e2ff', 1.6);

  // ==================== 4. FUNGAL UNDERGROWTH (Rows 183..256, 2,100m..2,999m) ====================
  addShaft(30 + SC, 35 + SC, 176, 198, 32 + SC);
  carve(16, 190, 130, 198);
  platform(20 + SC, 30 + SC, 195, T.WOOD_PLAT);
  platform(42 + SC, 56 + SC, 194, T.WOOD_PLAT);
  platform(68 + SC, 84 + SC, 194, T.WOOD_PLAT);
  addCP('cp_fungal', 48 + SC, 198, 'Fungal Undergrowth', 2280);
  addNPC('pip', 52 + SC, 198, -1);
  addSign(54 + SC, 198, '2100m', 'FUNGAL');
  addMush(18 + SC, 198, -900, '#c978ff');
  addMush(40 + SC, 198, -900, '#57f2b9');
  addMush(64 + SC, 198, -900, '#c978ff');
  addMush(88 + SC, 198, -900, '#57f2b9');
  addProp('lantern', 46 + SC, 193);
  addProp('lantern', 74 + SC, 193);
  addCrate('cr_f1', 24 + SC, 194, 'pot');
  addOreCluster(14 + SC, 198, T.GEM_ORE, 2);
  addEnemy('e_f_shroom1', 'shroom', 60 + SC, 198, 50 + SC, 76 + SC);
  addEnemy('e_f_spider1', 'spider', 76 + SC, 192, 62 + SC, 90 + SC);

  // Mycelium Maze (rows 206..216) -> Spore Staff weapon!
  addShaft(78 + SC, 83 + SC, 198, 216, 80 + SC);
  carve(12, 206, 134, 216);
  platform(12 + SC, 24 + SC, 212, T.WOOD_PLAT);
  addCrumble(26 + SC, 36 + SC, 212);
  platform(38 + SC, 48 + SC, 211, T.WOOD_PLAT);
  addCrumble(50 + SC, 58 + SC, 211);
  platform(60 + SC, 74 + SC, 212, T.WOOD_PLAT);
  addMush(22 + SC, 216, -940, '#c978ff');
  addMush(44 + SC, 216, -940, '#57f2b9');
  addMush(66 + SC, 216, -940, '#c978ff');
  addChest('ch_spore', 16 + SC, 212, 'weapon', 'spore', 'Spore Staff');
  addItem('rel_spore_orb', 'relic', 43 + SC, 210, 1, 'spore_orb');
  addLore('lore_5', 66 + SC, 211);
  addAnvil('anvil_fungal', 90 + SC, 216);
  addProp('lantern', 18 + SC, 211);
  addProp('lantern', 88 + SC, 215);
  addEnemy('e_f_shroom2', 'shroom', 32 + SC, 216, 14 + SC, 48 + SC);
  addEnemy('e_f_spider2', 'spider', 56 + SC, 208, 42 + SC, 74 + SC);

  // === NEW EXPANDED DUNGEON FLOOR #3: CANOPY SPORE TOWERS (Rows 223..236) ===
  addShaft(16 + SC, 21 + SC, 216, 236, 18 + SC);
  carve(8, 223, 138, 236);
  addVent(46, 49, 223, 235, '#c978ff', 1620);
  addVent(88, 91, 223, 235, '#57f2b9', 1620);
  addMush(64, 236, -980, '#c978ff');
  addMush(108, 236, -980, '#57f2b9');
  platform(52, 66, 229, T.WOOD_PLAT);
  platform(72, 86, 227, T.WOOD_PLAT);
  platform(94, 114, 229, T.WOOD_PLAT);
  addConveyor(52, 66, 229, 1, 210);
  addConveyor(94, 114, 229, 1, 210);
  addCampfire(22, 236);
  addSpring(26, 30, 236, '#57f2b9');
  // Secret Canopy Loft behind far-west breakable fungal rock!
  fill(20, 223, 20, 231, T.BREAK_ROCK);
  platform(8, 19, 231, T.WOOD_PLAT);
  addChest('ch_fungal_secret', 12, 230, 'heart_vessel', 25, 'Spore Canopy Heart (+25 HP)');
  addOreCluster(15, 230, T.MYTHRIL_ORE, 2);
  addSecret('sec_fungal_loft', 8, 223, 19, 231, 'Canopy Spore Loft', 140);
  addEnemy('e_ct_shroom1', 'shroom', 78, 226, 72, 86);
  addEnemy('e_ct_spider1', 'spider', 102, 225, 92, 118);
  addEnemy('e_ct_shroom2', 'shroom', 126, 236, 116, 136);
  addProp('lantern', 58, 228);
  addProp('lantern', 102, 228);
  addSign(128, 236, 'TOWERS', 'SPORE');

  // Deep Spore Pit (rows 242..250)
  addShaft(118, 123, 236, 250, 120);
  carve(18, 242, 130, 250);
  platform(26 + SC, 40 + SC, 247, T.WOOD_PLAT);
  platform(56 + SC, 70 + SC, 246, T.WOOD_PLAT);
  addItem('rel_amber_bug', 'relic', 88 + SC, 249, 1, 'amber_bug');
  addChest('ch_hp_fun', 62 + SC, 246, 'heart_vessel', 25, 'Heart Vessel (+25 HP)');
  addOreCluster(46 + SC, 250, T.GEM_ORE, 3);
  addCrate('cr_f2', 32 + SC, 246);
  addCrate('cr_f3', 82 + SC, 250, 'pot');
  addEnemy('e_f_shroom3', 'shroom', 50 + SC, 250, 30 + SC, 70 + SC);
  addEnemy('e_f_sal1', 'salamander', 78 + SC, 250, 62 + SC, 92 + SC);

  // ==================== 5. CRYSTAL GROTTO (Rows 257..334, 3,000m..3,949m) ====================
  addShaft(50 + SC, 55 + SC, 250, 270, 52 + SC);
  carve(16, 262, 132, 270);
  platform(18 + SC, 32 + SC, 267, T.WOOD_PLAT);
  platform(42 + SC, 60 + SC, 266, T.WOOD_PLAT);
  platform(68 + SC, 86 + SC, 267, T.WOOD_PLAT);
  addCP('cp_crystal', 52 + SC, 270, 'Crystal Grotto', 3160);
  addNPC('orin', 56 + SC, 270, -1);
  addSign(58 + SC, 270, '3000m', 'GROTTO');
  addProp('crystal_lg', 22 + SC, 270);
  addProp('crystal_lg', 44 + SC, 270);
  addProp('crystal_lg', 76 + SC, 270);
  addLore('lore_6', 25 + SC, 266);
  addOreCluster(14 + SC, 270, T.GEM_ORE, 3);
  addEnemy('e_cr_g1', 'crystal', 74 + SC, 270, 64 + SC, 90 + SC);
  addEnemy('e_cr_w1', 'wisp', 38 + SC, 264, 20 + SC, 58 + SC);

  // Prism Split Cavern (rows 278..286) -> Frost-Crystal Blade!
  addShaft(20 + SC, 25 + SC, 270, 286, 22 + SC);
  carve(12, 278, 134, 286);
  addMovePlat('mp_cr1', 36 + SC, 283, 30 + SC, 48 + SC, 88, 96);
  addMovePlat('mp_cr2', 62 + SC, 282, 56 + SC, 76 + SC, 96, 96);
  platform(82 + SC, 95 + SC, 282, T.WOOD_PLAT);
  addChest('ch_blade', 88 + SC, 282, 'weapon', 'blade', 'Frost-Crystal Blade');
  addItem('rel_geode', 'relic', 12 + SC, 285, 1, 'geode');
  addItem('rel_prism', 'relic', 52 + SC, 280, 1, 'prism');
  addOreCluster(92 + SC, 286, T.GEM_ORE, 2);
  addCrate('cr_cr1', 28 + SC, 286);
  addEnemy('e_cr_g2', 'crystal', 44 + SC, 286, 28 + SC, 58 + SC);
  addEnemy('e_cr_w2', 'wisp', 66 + SC, 279, 48 + SC, 84 + SC);
  addEnemy('e_cr_g3', 'crystal', 72 + SC, 286, 60 + SC, 86 + SC);

  // === NEW EXPANDED DUNGEON FLOOR #4: PRISM MIRROR DUNGEON (Rows 294..306) ===
  addShaft(80 + SC, 85 + SC, 286, 306, 82 + SC);
  carve(8, 294, 138, 306);
  fill(46, 306, 88, 306, T.SPIKE);
  addMovePlat('mp_pm1', 50, 302, 48, 66, 92, 96);
  addMovePlat('mp_pm2', 72, 300, 70, 86, 98, 96);
  addSpring(112, 118, 306, '#5adfff');
  addPortalPair('p_prism', 94, 306, 26, 306, '#c978ff', 'EAST MIRROR', 'WEST VAULT');
  // Pressure-plate locked Prism Vault on far-west!
  addDoorWithPlate('door_cr_vault', 38, 306, 22, 294, 306, '#5adfff');
  addChest('ch_cr_vault', 13, 306, 'treasure', 340, 'Prism Mirror Treasury');
  addOreCluster(16, 306, T.MYTHRIL_ORE, 2);
  addProp('crystal_lg', 15, 306);
  addProp('crystal_lg', 90, 306);
  addProp('crystal_lg', 124, 306);
  addEnemy('e_pm_wisp1', 'wisp', 64, 297, 46, 88);
  addEnemy('e_pm_golem1', 'crystal', 126, 306, 116, 136);
  addSign(108, 306, 'DUNGEON', 'MIRROR');

  // Warden Sanctum -> Mini-Boss #3: QUARTZ WARDEN + Prism Sigil Shrine!
  addShaft(124, 129, 306, 326, 126);
  carve(16, 316, 134, 326);
  fill(20 + SC, 316, 20 + SC, 326, T.BREAK_ROCK);
  addItem('sig_prism_alt', 'sigil', 14 + SC, 325, 1, 'prism');
  addSecret('sec_prism_shrine', 16, 316, 39, 326, 'Prism Sigil Shrine', 140);
  addMush(26 + SC, 326, -900, '#5adfff');
  addMush(88 + SC, 326, -900, '#5adfff');
  platform(32 + SC, 46 + SC, 321, T.WOOD_PLAT);
  platform(58 + SC, 72 + SC, 321, T.WOOD_PLAT);
  addProp('crystal_lg', 38 + SC, 326);
  addProp('crystal_lg', 68 + SC, 326);
  addEnemy('mb_quartz_warden', 'quartz_warden', 58 + SC, 326, 28 + SC, 90 + SC);

  // ==================== 6. FORGOTTEN CATACOMBS (Rows 335..408, 3,950m..4,849m) ====================
  addShaft(46 + SC, 51 + SC, 326, 348, 48 + SC);
  carve(16, 340, 130, 348);
  platform(22 + SC, 38 + SC, 345, T.WOOD_PLAT);
  platform(62 + SC, 78 + SC, 345, T.WOOD_PLAT);
  addCP('cp_catacombs', 50 + SC, 348, 'Forgotten Catacombs', 4110);
  addNPC('sol', 54 + SC, 348, -1);
  addSign(56 + SC, 348, '3950m', 'CATACOMBS');
  addProp('lantern', 26 + SC, 344);
  addProp('lantern', 52 + SC, 347);
  addProp('lantern', 72 + SC, 344);
  addLore('lore_7', 30 + SC, 344);
  addOreCluster(14 + SC, 348, T.MYTHRIL_ORE, 2);
  addOreCluster(88 + SC, 348, T.MYTHRIL_ORE, 2);
  addCrate('cr_cat1', 66 + SC, 344, 'pot');
  addEnemy('e_cat_sk1', 'skeleton', 74 + SC, 348, 60 + SC, 90 + SC);
  addEnemy('e_cat_sk2', 'skeleton', 32 + SC, 348, 16 + SC, 44 + SC);

  // Trial Gauntlet (rows 356..364) -> Rune Railgun!
  addShaft(18 + SC, 23 + SC, 348, 364, 20 + SC);
  carve(12, 356, 134, 364);
  fill(28 + SC, 364, 76 + SC, 364, T.SPIKE);
  addCrumble(30 + SC, 38 + SC, 361);
  addMovePlat('mp_cat1', 42 + SC, 361, 40 + SC, 56 + SC, 98, 96);
  addCrumble(60 + SC, 68 + SC, 361);
  addMovePlat('mp_cat2', 70 + SC, 360, 69 + SC, 80 + SC, 102, 88);
  platform(82 + SC, 95 + SC, 361, T.WOOD_PLAT);
  addChest('ch_rail', 88 + SC, 361, 'weapon', 'rail', 'Rune Railgun');
  addItem('rel_scarab', 'relic', 48 + SC, 359, 1, 'scarab');
  addItem('rel_tablet_gold', 'relic', 92 + SC, 360, 1, 'tablet_gold');
  addLore('lore_8', 12 + SC, 363);
  addEnemy('e_cat_w1', 'wisp', 46 + SC, 357, 28 + SC, 78 + SC);

  // === NEW EXPANDED DUNGEON FLOOR #5: GILDED PHARAOH'S LABYRINTH (Rows 372..384) ===
  addShaft(86 + SC, 91 + SC, 364, 384, 88 + SC);
  carve(8, 372, 138, 384);
  // Multi-tier gilded raceway with Conveyor belts, Gold Portals & Locked Treasury!
  addConveyor(36, 58, 384, 1, 225);
  addConveyor(64, 86, 384, -1, 225);
  platform(36, 58, 378, T.WOOD_PLAT);
  platform(64, 86, 378, T.WOOD_PLAT);
  addCampfire(96, 384);
  addSpring(100, 104, 384, '#f7c348');
  addPortalPair('p_gold', 90, 384, 14, 377, '#f7c348', 'LABYRINTH', 'HIGH CRYPT');
  platform(10, 22, 378, T.WOOD_PLAT);
  addDoorWithPlate('door_cat_vault', 50, 377, 120, 372, 384, '#f7c348');
  addChest('ch_cat_vault', 130, 384, 'treasure', 450, 'Pharaoh Gold Vault');
  addOreCluster(125, 384, T.MYTHRIL_ORE, 3);
  addItem('cat_v_gem', 'gem', 133, 383, 85);
  addSecret('sec_cat_vault', 121, 372, 138, 384, 'Pharaoh Treasury', 160);
  addProp('lantern', 46, 377);
  addProp('lantern', 76, 377);
  addProp('lantern', 124, 383);
  addEnemy('e_gl_sk1', 'skeleton', 48, 384, 36, 62);
  addEnemy('e_gl_sk2', 'skeleton', 74, 377, 64, 86);
  addEnemy('e_gl_wisp1', 'wisp', 18, 374, 10, 30);
  addSign(114, 384, 'DUNGEON', 'LABYRINTH');

  // Royal Crypt (rows 394..402)
  addShaft(26, 31, 384, 402, 28);
  carve(18, 394, 130, 402);
  addAnvil('anvil_cat', 26 + SC, 402);
  addChest('ch_hp_cat', 18 + SC, 402, 'heart_vessel', 25, 'Heart Vessel (+25 HP)');
  platform(34 + SC, 48 + SC, 398, T.WOOD_PLAT);
  platform(58 + SC, 72 + SC, 398, T.WOOD_PLAT);
  addProp('lantern', 24 + SC, 401);
  addProp('lantern', 50 + SC, 401);
  addProp('lantern', 76 + SC, 401);
  addOreCluster(40 + SC, 402, T.MYTHRIL_ORE, 3);
  addEnemy('e_cat_sk3', 'skeleton', 52 + SC, 402, 32 + SC, 76 + SC);
  addEnemy('e_cat_g2', 'crystal', 70 + SC, 402, 56 + SC, 84 + SC);

  // ==================== 7. VOLCANIC MANTLE (Rows 409..486, 4,850m..5,799m) ====================
  addShaft(46 + SC, 51 + SC, 402, 422, 48 + SC);
  carve(16, 414, 132, 422);
  platform(20 + SC, 36 + SC, 419, T.WOOD_PLAT);
  platform(62 + SC, 80 + SC, 419, T.WOOD_PLAT);
  addCP('cp_mantle', 50 + SC, 422, 'Volcanic Mantle', 5010);
  addSign(54 + SC, 422, '4850m', 'MANTLE');
  addProp('lantern', 50 + SC, 421);
  addLore('lore_9', 26 + SC, 418);
  addOreCluster(14 + SC, 422, T.MYTHRIL_ORE, 2);
  addEnemy('e_m_slime1', 'slime', 66 + SC, 422, 56 + SC, 86 + SC);
  addEnemy('e_m_imp1', 'ember_imp', 32 + SC, 417, 18 + SC, 52 + SC);

  // Great Magma Crossing (rows 430..440) -> Magma Cannon!
  addShaft(78 + SC, 83 + SC, 422, 440, 80 + SC);
  carve(12, 430, 138, 440);
  fill(16 + SC, 440, 84 + SC, 440, T.LAVA);
  fill(18 + SC, 437, 24 + SC, 439, T.OBSIDIAN);
  fill(34 + SC, 436, 41 + SC, 439, T.OBSIDIAN);
  fill(52 + SC, 437, 60 + SC, 439, T.OBSIDIAN);
  fill(70 + SC, 436, 77 + SC, 439, T.OBSIDIAN);
  addCrumble(26 + SC, 32 + SC, 437);
  addMovePlat('mp_man1', 44 + SC, 436, 42 + SC, 50 + SC, 88, 92);
  addCrumble(62 + SC, 68 + SC, 437);
  platform(9 + SC, 15 + SC, 435, T.WOOD_PLAT);
  platform(86 + SC, 95 + SC, 435, T.WOOD_PLAT);
  addChest('ch_cannon', 90 + SC, 435, 'weapon', 'cannon', 'Magma Cannon');
  addItem('rel_crown', 'relic', 11 + SC, 434, 1, 'crown');
  addItem('rel_ember', 'relic', 56 + SC, 435, 1, 'ember');
  addMush(21 + SC, 436, -900, '#ff8a2b');
  addMush(73 + SC, 435, -900, '#ff8a2b');
  addEnemy('e_m_sal2', 'salamander', 37 + SC, 435, 34 + SC, 41 + SC);
  addEnemy('e_m_imp2', 'ember_imp', 56 + SC, 431, 22 + SC, 80 + SC);

  // === NEW EXPANDED DUNGEON FLOOR #6: OBSIDIAN FORGE VAULT (Rows 448..460) ===
  addShaft(16 + SC, 21 + SC, 440, 460, 18 + SC);
  carve(8, 448, 138, 460);
  fill(46, 460, 96, 460, T.LAVA);
  addVent(52, 54, 449, 459, '#ffae42', 1650);
  addVent(82, 84, 449, 459, '#ffae42', 1650);
  platform(56, 78, 454, T.WOOD_PLAT);
  addConveyor(56, 78, 454, 1, 230);
  addDoorWithPlate('door_man_vault', 68, 453, 120, 448, 460, '#ff7b29');
  addChest('ch_man_vault', 130, 460, 'heart_vessel', 25, 'Obsidian Heart (+25 HP)');
  addOreCluster(124, 460, T.MYTHRIL_ORE, 3);
  addSpring(104, 108, 460, '#ffae42');
  addCampfire(112, 460);
  addEnemy('e_of_imp1', 'ember_imp', 66, 450, 48, 92);
  addEnemy('e_of_sal1', 'salamander', 102, 460, 98, 118);
  addSign(115, 460, 'FORGE', 'VAULT');

  // SECRET #9: Far-East Obsidian Express Shaft skipping straight to Inner Core Gate!
  addShaft(132, 136, 460, 496, 134);
  fill(131, 448, 131, 460, T.BREAK_ROCK);
  addSecret('sec_lava_express', 132, 460, 136, 484, 'Magma Express Shaft', 180);

  // Drake Caldera -> Mini-Boss #4: MAGMA DRAKE + Ember Sigil Shrine!
  addShaft(100, 105, 460, 478, 102);
  carve(14, 468, 128, 478);
  fill(84 + SC, 468, 84 + SC, 478, T.BREAK_ROCK);
  addItem('sig_ember_alt', 'sigil', 90 + SC, 477, 1, 'ember');
  addSecret('sec_ember_shrine', 85 + SC, 468, 128, 478, 'Ember Sigil Shrine', 180);
  platform(26 + SC, 40 + SC, 474, T.WOOD_PLAT);
  platform(58 + SC, 72 + SC, 474, T.WOOD_PLAT);
  addMush(20 + SC, 478, -920, '#ff8a2b');
  addMush(78 + SC, 478, -920, '#ff8a2b');
  addProp('lantern', 30 + SC, 477);
  addProp('lantern', 70 + SC, 477);
  addEnemy('mb_magma_drake', 'magma_drake', 56 + SC, 478, 22 + SC, 80 + SC);
  addDrip(44 + SC, 468, '#ff8a2b', 1.7);

  // ==================== 8. THE INNER CORE (Rows 487..559, 5,800m..6,371m) ====================
  addShaft(50 + SC, 55 + SC, 478, 502, 52 + SC);
  carve(14, 492, 134, 502);
  addCP('cp_preboss', 52 + SC, 502, 'Inner Core Gate', 5980);
  addAnvil('anvil_core', 38 + SC, 502);
  addSpring(42 + SC, 46 + SC, 502, '#ffbe3b');
  addSign(58 + SC, 502, '5800m', 'INNER CORE');
  addLore('lore_10', 66 + SC, 502);
  addOreCluster(16 + SC, 502, T.MYTHRIL_ORE, 3);
  addProp('lantern', 36 + SC, 501);
  addProp('lantern', 64 + SC, 501);
  addEnemy('e_core_imp', 'ember_imp', 26 + SC, 496, 18 + SC, 44 + SC);

  // SECRET #10: Pre-Core Hidden Treasury tucked on the far-west edge!
  fill(28, 492, 28, 502, T.BREAK_ROCK);
  addChest('ch_core_secret', 18, 502, 'treasure', 600, 'Royal Core Vault');
  addOreCluster(22, 502, T.MYTHRIL_ORE, 3);
  addSecret('sec_core_vault', 14, 492, 27, 502, 'Core Royal Treasury', 250);

  // Grand Chute down to the Colossal Molten Core Arena (sealed by the 4-Sigil Gate!)
  const sealGateLadderCol = 53 + SC;
  addShaft(50 + SC, 56 + SC, 502, 522, sealGateLadderCol);
  for (let c = 50 + SC; c <= 56 + SC; c++) {
    sealGateTiles.push({ c, r: 506 });
  }

  // Colossal Inner Core Arena (rows 516..536, cols 14+SC..94+SC)
  carve(14 + SC, 516, 94 + SC, CORE_ROW + 2);
  fill(14 + SC, CORE_ROW + 2, 94 + SC, CORE_ROW + 6, T.CORE_STONE);
  fill(14 + SC, CORE_ROW + 2, 18 + SC, CORE_ROW + 2, T.LAVA);
  fill(90 + SC, CORE_ROW + 2, 94 + SC, CORE_ROW + 2, T.LAVA);
  fill(19 + SC, CORE_ROW + 1, 19 + SC, CORE_ROW + 1, T.OBSIDIAN);
  fill(89 + SC, CORE_ROW + 1, 89 + SC, CORE_ROW + 1, T.OBSIDIAN);

  platform(24 + SC, 36 + SC, 528, T.WOOD_PLAT);
  platform(46 + SC, 62 + SC, 526, T.WOOD_PLAT);
  platform(72 + SC, 84 + SC, 528, T.WOOD_PLAT);
  platform(34 + SC, 46 + SC, 522, T.WOOD_PLAT);
  platform(62 + SC, 74 + SC, 522, T.WOOD_PLAT);
  addMovePlat('mp_core', 48 + SC, 521, 38 + SC, 64 + SC, 102, 112);
  addMush(22 + SC, CORE_ROW + 1, -940, '#ffbe3b');
  addMush(86 + SC, CORE_ROW + 1, -940, '#ffbe3b');
  addProp('lantern', 22 + SC, CORE_ROW + 1);
  addProp('lantern', 86 + SC, CORE_ROW + 1);
  addItem('rel_heart', 'relic', 26 + SC, 527, 1, 'heart');
  addItem('rel_nova_ring', 'relic', 82 + SC, 527, 1, 'nova_ring');
  addItem('core_heart_l', 'heart', 32 + SC, 527, 50);
  addItem('core_heart_r', 'heart', 76 + SC, 527, 50);
  addCrate('cr_core1', 28 + SC, CORE_ROW + 1, 'pot');
  addCrate('cr_core2', 80 + SC, CORE_ROW + 1, 'crate');
  addEnemy('boss_core_golem', 'core_golem', 68 + SC, CORE_ROW + 1, 20 + SC, 88 + SC);

  // ==================== RE-STAMP ALL SHAFT LADDERS & SEAL GATE AFTER ALL CARVING ====================
  for (const [c, r0, r1] of shaftLadders) {
    for (let r = r0; r <= r1; r++) {
      const t = get(c, r);
      if (t === T.AIR || t === T.WOOD_PLAT || t === T.GRASS || t === T.WATER_TOP) {
        set(c, r, T.LADDER);
      }
    }
  }
  for (const { c, r } of sealGateTiles) {
    set(c, r, T.SEAL_GATE);
  }

  const butterflies = Array.from({ length: 12 }, (_, i) => ({
    x: (16 + i * 10) * TILE,
    y: (6.0 + (i % 3) * 0.9) * TILE,
    baseY: (6.0 + (i % 3) * 0.9) * TILE,
    vx: (i % 2 === 0 ? 1 : -1) * (18 + (i % 3) * 8),
    ph: i * 1.3,
    color: i % 3 === 0 ? '#ffe875' : i % 3 === 1 ? '#7beaff' : '#ffa1c9',
  }));

  return {
    cols: WORLD_COLS,
    rows: WORLD_ROWS,
    tiles,
    spawnX: (42.5 + SC) * TILE,
    spawnY: 9.8 * TILE,
    checkpoints,
    anvils,
    chests,
    items,
    enemies,
    props,
    npcs,
    loreTablets,
    crates,
    mushrooms,
    movingPlats,
    crumbleBridges,
    elevators,
    signs,
    drips,
    campfires,
    flowers,
    butterflies,
    vents,
    conveyors,
    plates,
    doors,
    springs,
    portals,
    secretRooms,
    sealGateTiles,
    sealGateLadderCol,
    coreShardSpot: { x: (54.5 + SC) * TILE, y: (CORE_ROW + 0.2) * TILE },
    arenaBounds: { minX: (19 + SC) * TILE, maxX: (89 + SC) * TILE, minY: 516 * TILE, maxY: (CORE_ROW + 3) * TILE },
  };
}
