import { T, TILE, WORLD_COLS, WORLD_ROWS, SURFACE_ROW, CORE_ROW, STRATA_ROWS } from './config.js?v=17';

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

  // Fill strata rock defaults across all 12 deep-core biomes (108 x 920 = 99,360 tiles, 15,000m deep!)
  for (let r = 0; r < WORLD_ROWS; r++) {
    let base = T.AIR;
    if (r >= SURFACE_ROW && r < 16) base = T.DIRT;
    else if (r >= 16 && r < STRATA_ROWS.aquifer) base = T.STONE;
    else if (r >= STRATA_ROWS.aquifer && r < STRATA_ROWS.fungal) base = T.LIMESTONE;
    else if (r >= STRATA_ROWS.fungal && r < STRATA_ROWS.crystal) base = T.FUNGAL_ROCK;
    else if (r >= STRATA_ROWS.crystal && r < STRATA_ROWS.catacombs) base = T.CRYSTAL_ROCK;
    else if (r >= STRATA_ROWS.catacombs && r < STRATA_ROWS.mantle) base = T.CATACOMB_BRICK;
    else if (r >= STRATA_ROWS.mantle && r < STRATA_ROWS.outer_core) base = T.BASALT;
    else if (r >= STRATA_ROWS.outer_core && r < STRATA_ROWS.dynamo) base = T.IRON_ROCK;
    else if (r >= STRATA_ROWS.dynamo && r < STRATA_ROWS.citadel) base = T.DYNAMO_ROCK;
    else if (r >= STRATA_ROWS.citadel && r < STRATA_ROWS.temporal) base = T.CITADEL_BRICK;
    else if (r >= STRATA_ROWS.temporal && r < STRATA_ROWS.core) base = T.TEMPORAL_ROCK;
    else if (r >= STRATA_ROWS.core) base = T.CORE_STONE;

    for (let c = 0; c < WORLD_COLS; c++) {
      let t = base;
      const wv = (c * 7 + r * 3) % 3;
      if (r >= 15 && r <= 19 && r <= 15 + wv) t = T.DIRT;
      else if (r >= STRATA_ROWS.aquifer - 2 && r <= STRATA_ROWS.aquifer + 2 && r >= STRATA_ROWS.aquifer - 1 + wv) t = T.LIMESTONE;
      else if (r >= STRATA_ROWS.fungal - 2 && r <= STRATA_ROWS.fungal + 2 && r >= STRATA_ROWS.fungal - 1 + wv) t = T.FUNGAL_ROCK;
      else if (r >= STRATA_ROWS.crystal - 2 && r <= STRATA_ROWS.crystal + 2 && r >= STRATA_ROWS.crystal - 1 + wv) t = T.CRYSTAL_ROCK;
      else if (r >= STRATA_ROWS.catacombs - 2 && r <= STRATA_ROWS.catacombs + 2 && r >= STRATA_ROWS.catacombs - 1 + wv) t = T.CATACOMB_BRICK;
      else if (r >= STRATA_ROWS.mantle - 2 && r <= STRATA_ROWS.mantle + 2 && r >= STRATA_ROWS.mantle - 1 + wv) t = T.BASALT;
      else if (r >= STRATA_ROWS.outer_core - 2 && r <= STRATA_ROWS.outer_core + 2 && r >= STRATA_ROWS.outer_core - 1 + wv) t = T.IRON_ROCK;
      else if (r >= STRATA_ROWS.dynamo - 2 && r <= STRATA_ROWS.dynamo + 2 && r >= STRATA_ROWS.dynamo - 1 + wv) t = T.DYNAMO_ROCK;
      else if (r >= STRATA_ROWS.citadel - 2 && r <= STRATA_ROWS.citadel + 2 && r >= STRATA_ROWS.citadel - 1 + wv) t = T.CITADEL_BRICK;
      else if (r >= STRATA_ROWS.temporal - 2 && r <= STRATA_ROWS.temporal + 2 && r >= STRATA_ROWS.temporal - 1 + wv) t = T.TEMPORAL_ROCK;
      else if (r >= STRATA_ROWS.core - 2 && r <= STRATA_ROWS.core + 2 && r >= STRATA_ROWS.core - 1 + wv) t = T.OBSIDIAN;
      set(c, r, t);
    }
  }

  // Indestructible outer world boundary walls (3 tiles thick)
  for (let r = 0; r < WORLD_ROWS; r++) {
    for (let c = 0; c < 3; c++) set(c, r, T.OBSIDIAN);
    for (let c = WORLD_COLS - 3; c < WORLD_COLS; c++) set(c, r, T.OBSIDIAN);
  }
  for (let c = 0; c < WORLD_COLS; c++) {
    set(c, WORLD_ROWS - 1, T.OBSIDIAN);
    set(c, WORLD_ROWS - 2, T.OBSIDIAN);
  }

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
  // Interactive World Features
  const vents = [];
  const conveyors = [];
  const plates = [];
  const doors = [];
  const springs = [];
  const portals = [];
  const secretRooms = [];
  // Core Delver 7.0 New Feature: Low-Gravity Rift Zones!
  const lowGravZones = [];

  const shaftLadders = [];
  const sealGateTiles = [];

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
  const addLowGrav = (id, c0, r0, c1, r1, label, color = '#6ef5ff') => {
    lowGravZones.push({
      id, label, color,
      x: c0 * TILE, y: r0 * TILE, w: (c1 - c0 + 1) * TILE, h: (r1 - r0 + 1) * TILE,
      gravMult: 0.52,
    });
  };

  // ==================== 1. SURFACE CAMP (Rows 0..47, 0m..649m) ====================
  carve(3, 0, WORLD_COLS - 4, SURFACE_ROW - 1);
  for (let c = 3; c < WORLD_COLS - 3; c++) set(c, SURFACE_ROW, T.GRASS);

  // West Lookout Hill & Relic #1: Brass Compass
  fill(7, 7, 22, 9, T.DIRT);
  platform(7, 22, 7, T.GRASS);
  platform(23, 26, 9, T.WOOD_PLAT);
  addItem('rel_compass', 'relic', 14, 6, 1, 'compass');
  addItem('surf_gem_w', 'gem', 19, 6, 25);
  addVent(4, 6, 5, 9, '#d6f7ff', 1350);

  // East Timber Ridge & Relic #2: Miner Token
  fill(76, 8, 96, 9, T.STONE);
  platform(76, 96, 8, T.GRASS);
  platform(72, 75, 9, T.WOOD_PLAT);
  addItem('rel_pick_charm', 'relic', 84, 7, 1, 'pick_charm');
  addItem('surf_heart_e', 'heart', 90, 7, 30);
  addMush(98, 9, -860, '#62d96c');

  // Camp layout (headframe aligned with god-rays at col 54!)
  addProp('tent', 31, 9);
  addCampfire(34, 9);
  addNPC('barnaby', 36, 9, 1);
  addAnvil('anvil_surface', 39, 9);
  addCP('surface_camp', 44, 9, 'Surface Camp', 0);
  addProp('sign_down', 49, 9);
  addProp('headframe', 54, 9);
  addGoldTrail([[46, 9], [48, 9], [52, 9]]);
  for (let fc = 24; fc <= 70; fc += 6) {
    if (fc >= 30 && fc <= 57) continue;
    flowers.push({ x: (fc + 0.5) * TILE, y: 10 * TILE, col: fc % 4 === 0 ? '#ffe066' : fc % 3 === 0 ? '#ff8fb1' : '#fff5f8' });
  }
  flowers.push({ x: 10.5 * TILE, y: 7 * TILE, col: '#ffe066' });
  flowers.push({ x: 17.5 * TILE, y: 7 * TILE, col: '#ff8fb1' });
  flowers.push({ x: 101.5 * TILE, y: 10 * TILE, col: '#ffe066' });

  // SECRET #1: Surface Attic Hideout under Western Hill
  carve(7, 12, 16, 16);
  addShaft(18, 21, 7, 16, 19);
  fill(17, 12, 17, 16, T.BREAK_DIRT);
  addChest('ch_surf_secret', 9, 16, 'treasure', 140, 'Smuggler Satchel');
  addOreCluster(12, 16, T.GOLD_ORE, 2);
  addProp('lantern', 11, 15);
  addSecret('sec_surf_attic', 7, 12, 16, 16, 'Surface Attic Stash', 75);

  // Entry Shaft down to Surface Sub-Level (rows 10..28)
  addShaft(52, 57, 10, 28, 54);
  addProp('lantern', 53, 14);
  addProp('lantern', 56, 21);
  addGoldTrail([[53, 13], [56, 18], [53, 24]]);

  // Surface Sub-Level Hall (rows 21..28, cols 14..96)
  carve(14, 21, 96, 28);
  platform(26, 38, 25, T.WOOD_PLAT);
  platform(42, 50, 24, T.WOOD_PLAT);
  platform(62, 74, 25, T.WOOD_PLAT);
  addConveyor(76, 86, 28, 1, 185);
  addProp('lantern', 32, 24);
  addProp('lantern', 68, 24);
  addProp('lantern', 90, 27);
  addLore('lore_1', 45, 23);
  addCrate('cr_s1', 48, 28, 'crate');
  addCrate('cr_s2', 66, 24, 'pot');
  addCrate('cr_s3', 88, 28, 'crate');
  addCrate('cr_s4', 50, 28, 'pot');
  addOreCluster(59, 28, T.COPPER_ORE, 2);
  addOreCluster(70, 28, T.GOLD_ORE, 2);
  addOreCluster(91, 28, T.GOLD_ORE, 2);
  fill(28, 21, 28, 28, T.BREAK_DIRT);
  addChest('chest_drill', 22, 28, 'weapon', 'drill', 'Pneumatic Drill');
  addItem('sub_gem_w', 'gem', 25, 28, 35);
  addEnemy('e_s_mole1', 'mole', 36, 28, 30, 48);
  addEnemy('e_s_beetle1', 'beetle', 65, 28, 58, 74);
  addEnemy('e_s_bat1', 'bat', 70, 22, 60, 82);
  addDrip(44, 21, '#78b8d6');
  addDrip(74, 21, '#78b8d6');

  // SECRET #2: Far-West Smuggler's Express Shaft (Surface Sub-Level → Minecart Dungeon!)
  addShaft(8, 12, 28, 90, 10);
  fill(13, 21, 13, 28, T.BREAK_DIRT);
  addSign(16, 28, 'SECRET', 'SHORTCUT');
  addGoldTrail([[9, 44], [11, 60], [9, 76]], 15);
  addSecret('sec_smuggler_shaft', 8, 28, 12, 56, "Smuggler's Express Shaft", 100);

  // ==================== 2. UPPER CAVERNS (Rows 48..121, 650m..1,899m) ====================
  addShaft(76, 81, 28, 56, 78);
  carve(14, 50, 94, 56);
  fill(32, 50, 34, 52, T.BRICK);
  fill(60, 50, 62, 52, T.BRICK);
  platform(18, 30, 54, T.WOOD_PLAT);
  platform(40, 56, 53, T.WOOD_PLAT);
  platform(66, 82, 53, T.WOOD_PLAT);
  addCP('cp_caverns', 52, 56, 'Upper Caverns', 784);
  addNPC('vera', 56, 56, -1);
  addSign(58, 56, '650m', 'CAVERNS');
  addProp('lantern', 24, 53);
  addProp('lantern', 46, 52);
  addProp('lantern', 70, 52);
  addOreCluster(16, 56, T.COPPER_ORE, 2);
  addOreCluster(86, 56, T.GOLD_ORE, 2);
  addCrate('cr_c1', 22, 56);
  addCrate('cr_c2', 74, 52, 'pot');
  addMush(36, 56, -840, '#e65573');
  addEnemy('e_c_mole1', 'mole', 26, 56, 16, 40);
  addEnemy('e_c_beetle1', 'beetle', 44, 56, 34, 58);
  addEnemy('e_c_spider1', 'spider', 68, 52, 64, 76);
  addEnemy('e_c_bat1', 'bat', 48, 51, 36, 62);
  addEnemy('e_c_mole2', 'mole', 68, 56, 60, 82);

  // Twin side descents -> West Fossil Wing & East Blaster Wing (rows 64..72)
  addShaft(20, 25, 56, 72, 22);
  addShaft(82, 87, 56, 72, 84);
  carve(8, 64, 94, 72);
  fill(17, 64, 17, 72, T.BREAK_ROCK);
  addItem('rel_ammonite', 'relic', 10, 71, 1, 'ammonite');
  addChest('ch_hp_cav', 13, 72, 'heart_vessel', 25, 'Heart Vessel (+25 HP)');
  addLore('lore_2', 36, 69);
  platform(32, 44, 70, T.WOOD_PLAT);
  platform(58, 72, 69, T.WOOD_PLAT);
  addCrumble(47, 53, 70);
  fill(46, 72, 54, 72, T.SPIKE);
  addChest('ch_blaster', 89, 72, 'weapon', 'blaster', 'Crystal Blaster');
  addAnvil('anvil_cav', 92, 72);
  addProp('lantern', 40, 69);
  addProp('lantern', 64, 68);
  addProp('lantern', 90, 71);
  addEnemy('e_c_mole3', 'mole', 30, 72, 24, 42);
  addEnemy('e_c_spider2', 'spider', 38, 66, 30, 46);
  addEnemy('e_c_bat2', 'bat', 54, 66, 44, 66);
  addEnemy('e_c_beetle2', 'beetle', 68, 72, 58, 80);
  addOreCluster(62, 72, T.GOLD_ORE, 2);

  // SECRET #3: Far-East Ancient Lift Corridor (Express Shaft → Aquifer Landing!)
  addShaft(96, 100, 72, 137, 98);
  fill(95, 64, 95, 72, T.BREAK_ROCK);
  addVent(96, 97, 106, 136, '#7de6ff', 1500);
  addSign(93, 72, 'SECRET', 'LIFT ↓');
  addSecret('sec_east_lift', 96, 72, 100, 92, 'Ancient Lift Corridor', 120);

  // DUNGEON #1: ABANDONED MINECART TUNNEL (Rows 82..90)
  addShaft(62, 67, 72, 90, 64);
  carve(8, 82, 92, 90);
  addConveyor(18, 34, 90, 1, 210);
  addConveyor(40, 54, 90, -1, 195);
  addConveyor(66, 78, 90, 1, 210);
  fill(35, 90, 39, 90, T.SPIKE);
  platform(35, 39, 87, T.WOOD_PLAT);
  addSpring(58, 61, 90, '#45e6d3');
  addCampfire(55, 90);
  addDoorWithPlate('door_cav_vault', 56, 86, 81, 82, 90, '#f7c348');
  platform(52, 60, 86, T.WOOD_PLAT);
  addChest('ch_cav_vault', 88, 90, 'treasure', 220, 'Foreman Gold Vault');
  addOreCluster(84, 90, T.GOLD_ORE, 3);
  addItem('cav_v_gem', 'gem', 90, 89, 60);
  addProp('lantern', 20, 89);
  addProp('lantern', 68, 89);
  addProp('lantern', 86, 89);
  addCrate('cr_mc1', 46, 90);
  addCrate('cr_mc2', 72, 90, 'pot');
  addEnemy('e_mc_beetle1', 'beetle', 28, 90, 18, 34);
  addEnemy('e_mc_spider1', 'spider', 70, 84, 62, 80);
  addSign(14, 90, 'DUNGEON', 'MINECART');
  addDrip(48, 82, '#78b8d6');

  // Lower Caverns Boss Hall -> Mini-Boss #1: IRON MOLE KING + 0-kill Amber Sigil Shrine!
  addShaft(46, 51, 90, 110, 48);
  carve(8, 100, 92, 110);
  fill(20, 100, 20, 110, T.BREAK_DIRT);
  addItem('sig_amber_alt', 'sigil', 13, 109, 1, 'amber');
  addItem('rel_lantern', 'relic', 11, 105, 1, 'lantern');
  addSecret('sec_amber_shrine', 8, 100, 19, 110, 'Amber Sigil Shrine', 90);
  platform(10, 17, 106, T.WOOD_PLAT);
  platform(30, 44, 106, T.WOOD_PLAT);
  platform(60, 74, 106, T.WOOD_PLAT);
  addProp('lantern', 38, 105);
  addProp('lantern', 66, 105);
  addProp('lantern', 86, 109);
  addMush(25, 110, -860, '#f4b93b');
  addMush(84, 110, -860, '#f4b93b');
  addCrate('cr_c3', 34, 105, 'pot');
  addEnemy('mb_mole_king', 'mole_king', 68, 110, 26, 86);
  addDrip(42, 100, '#78b8d6');

  // ==================== 3. SUNKEN AQUIFER (Rows 122..197, 1,900m..3,199m) ====================
  addShaft(78, 83, 110, 137, 80);
  carve(10, 129, 100, 137);
  fill(24, 137, 40, 137, T.WATER_TOP);
  fill(58, 137, 72, 137, T.WATER_TOP);
  platform(26, 38, 134, T.WOOD_PLAT);
  platform(60, 70, 134, T.WOOD_PLAT);
  addCP('cp_aquifer', 50, 137, 'Sunken Aquifer', 2165);
  addNPC('kael', 54, 137, -1);
  addSign(56, 137, '1900m', 'AQUIFER');
  addProp('lantern', 18, 136);
  addProp('crystal_lg', 46, 137);
  addProp('crystal_lg', 76, 137);
  addLore('lore_3', 32, 133);
  addOreCluster(13, 137, T.COPPER_ORE, 2);
  addOreCluster(88, 137, T.GOLD_ORE, 2);
  addCrate('cr_a1', 64, 133, 'pot');
  addEnemy('e_a_slime1', 'slime', 46, 137, 42, 56);
  addEnemy('e_a_crab1', 'crab', 28, 137, 18, 40);
  addEnemy('e_a_jelly1', 'jelly', 68, 132, 54, 84);
  addDrip(30, 129, '#63e2ff', 1.8);
  addDrip(66, 129, '#63e2ff', 2.1);

  // Twin Flooded Halls (rows 146..154) -> Coral Lance!
  addShaft(22, 27, 137, 154, 24);
  carve(8, 146, 96, 154);
  fill(32, 153, 76, 154, T.WATER_TOP);
  addMovePlat('mp_aq1', 38, 151, 34, 52, 80, 104);
  addMovePlat('mp_aq2', 62, 150, 56, 72, 88, 104);
  platform(10, 20, 151, T.WOOD_PLAT);
  platform(80, 94, 151, T.WOOD_PLAT);
  addChest('ch_lance', 88, 151, 'weapon', 'lance', 'Coral Lance');
  addItem('rel_conch', 'relic', 13, 150, 1, 'conch');
  addItem('rel_pearl', 'relic', 55, 148, 1, 'pearl');
  addLore('lore_4', 86, 154);
  addOreCluster(10, 154, T.GOLD_ORE, 2);
  addOreCluster(92, 154, T.GEM_ORE, 2);
  addEnemy('e_a_crab2', 'crab', 24, 154, 12, 31);
  addEnemy('e_a_jelly2', 'jelly', 54, 148, 36, 74);

  // DUNGEON #2: SUBMERGED GROTTO MAZE (Rows 162..172)
  addShaft(86, 91, 154, 172, 88);
  carve(8, 162, 98, 172);
  fill(28, 171, 70, 172, T.WATER_TOP);
  addVent(34, 36, 162, 171, '#63e2ff', 1500);
  addVent(58, 60, 162, 171, '#63e2ff', 1500);
  platform(40, 54, 166, T.WOOD_PLAT);
  platform(62, 74, 165, T.WOOD_PLAT);
  addSpring(20, 24, 172, '#45e6d3');
  addPortalPair('p_aqua', 14, 172, 90, 166, '#45e6d3', 'WEST GROTTO', 'EAST VAULT');
  platform(84, 96, 167, T.WOOD_PLAT);
  fill(82, 162, 82, 172, T.BREAK_ROCK);
  addChest('ch_aq_maze', 94, 166, 'treasure', 280, 'Sunken Diver Cache');
  addSecret('sec_aq_grotto', 83, 162, 98, 172, 'Submerged Portal Vault', 120);
  addProp('crystal_lg', 26, 172);
  addProp('crystal_lg', 48, 165);
  addProp('crystal_lg', 76, 172);
  addEnemy('e_aqm_crab1', 'crab', 46, 165, 40, 54);
  addEnemy('e_aqm_jelly1', 'jelly', 54, 168, 38, 68);
  addEnemy('e_aqm_slime1', 'slime', 74, 172, 71, 80);
  addSign(78, 172, 'DUNGEON', 'GROTTO');
  addDrip(46, 162, '#63e2ff', 1.5);

  // Tidal Basin -> Mini-Boss #2: TIDE LEVIATHAN + Tide Sigil Shrine!
  addShaft(46, 51, 172, 190, 48);
  carve(8, 180, 92, 190);
  fill(18, 180, 18, 190, T.BREAK_ROCK);
  addItem('sig_tide_alt', 'sigil', 12, 189, 1, 'tide');
  addChest('ch_hp_aq', 15, 190, 'heart_vessel', 25, 'Heart Vessel (+25 HP)');
  addSecret('sec_tide_shrine', 8, 180, 17, 190, 'Tide Sigil Shrine', 110);
  fill(34, 190, 54, 190, T.WATER_TOP);
  platform(26, 36, 186, T.WOOD_PLAT);
  platform(52, 66, 186, T.WOOD_PLAT);
  addProp('crystal_lg', 32, 190);
  addProp('crystal_lg', 70, 190);
  addMush(22, 190, -880, '#45e6d3');
  addEnemy('mb_tide_slime', 'tide_slime', 68, 190, 26, 86);
  addDrip(48, 180, '#63e2ff', 1.6);

  // ==================== 4. FUNGAL UNDERGROWTH (Rows 198..273, 3,200m..4,499m) ====================
  addShaft(30, 35, 190, 212, 32);
  carve(10, 204, 96, 212);
  platform(18, 30, 209, T.WOOD_PLAT);
  platform(42, 56, 208, T.WOOD_PLAT);
  platform(68, 84, 208, T.WOOD_PLAT);
  addCP('cp_fungal', 48, 212, 'Fungal Undergrowth', 3443);
  addNPC('pip', 52, 212, -1);
  addSign(54, 212, '3200m', 'FUNGAL');
  addMush(16, 212, -900, '#c978ff');
  addMush(40, 212, -900, '#57f2b9');
  addMush(64, 212, -900, '#c978ff');
  addMush(88, 212, -900, '#57f2b9');
  addProp('lantern', 46, 207);
  addProp('lantern', 74, 207);
  addCrate('cr_f1', 24, 208, 'pot');
  addOreCluster(12, 212, T.GEM_ORE, 2);
  addEnemy('e_f_shroom1', 'shroom', 60, 212, 48, 76);
  addEnemy('e_f_spider1', 'spider', 76, 206, 62, 90);

  // Mycelium Maze (rows 220..230) -> Spore Staff!
  addShaft(78, 83, 212, 230, 80);
  carve(8, 220, 96, 230);
  platform(10, 24, 226, T.WOOD_PLAT);
  addCrumble(26, 36, 226);
  platform(38, 48, 225, T.WOOD_PLAT);
  addCrumble(50, 58, 225);
  platform(60, 74, 226, T.WOOD_PLAT);
  addMush(22, 230, -940, '#c978ff');
  addMush(44, 230, -940, '#57f2b9');
  addMush(66, 230, -940, '#c978ff');
  addChest('ch_spore', 15, 226, 'weapon', 'spore', 'Spore Staff');
  addItem('rel_spore_orb', 'relic', 43, 224, 1, 'spore_orb');
  addLore('lore_5', 66, 225);
  addAnvil('anvil_fungal', 90, 230);
  addProp('lantern', 18, 225);
  addProp('lantern', 88, 229);
  addEnemy('e_f_shroom2', 'shroom', 32, 230, 12, 48);
  addEnemy('e_f_spider2', 'spider', 56, 222, 42, 74);

  // DUNGEON #3: CANOPY SPORE TOWERS (Rows 238..250)
  addShaft(16, 21, 230, 250, 18);
  carve(8, 238, 98, 250);
  addVent(36, 39, 238, 249, '#c978ff', 1620);
  addVent(66, 69, 238, 249, '#57f2b9', 1620);
  addMush(50, 250, -980, '#c978ff');
  addMush(80, 250, -980, '#57f2b9');
  platform(42, 54, 243, T.WOOD_PLAT);
  platform(58, 65, 241, T.WOOD_PLAT);
  platform(72, 86, 243, T.WOOD_PLAT);
  addConveyor(42, 54, 243, 1, 210);
  addConveyor(72, 86, 243, 1, 210);
  addCampfire(24, 250);
  addSpring(28, 32, 250, '#57f2b9');
  fill(20, 238, 20, 245, T.BREAK_ROCK);
  platform(8, 19, 245, T.WOOD_PLAT);
  addChest('ch_fungal_secret', 12, 244, 'heart_vessel', 25, 'Spore Canopy Heart (+25 HP)');
  addOreCluster(15, 244, T.MYTHRIL_ORE, 2);
  addSecret('sec_fungal_loft', 8, 238, 19, 245, 'Canopy Spore Loft', 140);
  addEnemy('e_ct_shroom1', 'shroom', 61, 240, 58, 65);
  addEnemy('e_ct_spider1', 'spider', 78, 239, 70, 92);
  addEnemy('e_ct_shroom2', 'shroom', 90, 250, 82, 96);
  addProp('lantern', 46, 242);
  addProp('lantern', 78, 242);
  addSign(94, 250, 'TOWERS', 'SPORE');

  // Deep Spore Pit (rows 258..266)
  addShaft(86, 91, 250, 266, 88);
  carve(12, 258, 94, 266);
  platform(26, 40, 263, T.WOOD_PLAT);
  platform(56, 70, 262, T.WOOD_PLAT);
  addItem('rel_amber_bug', 'relic', 82, 265, 1, 'amber_bug');
  addChest('ch_hp_fun', 62, 262, 'heart_vessel', 25, 'Heart Vessel (+25 HP)');
  addOreCluster(46, 266, T.GEM_ORE, 3);
  addCrate('cr_f2', 32, 262);
  addCrate('cr_f3', 78, 266, 'pot');
  addEnemy('e_f_shroom3', 'shroom', 38, 266, 28, 68);
  addEnemy('e_f_sal1', 'salamander', 74, 266, 62, 86);

  // ==================== 5. CRYSTAL GROTTO (Rows 274..349, 4,500m..5,799m) ====================
  addShaft(50, 55, 266, 288, 52);
  carve(10, 280, 96, 288);
  platform(18, 32, 285, T.WOOD_PLAT);
  platform(42, 60, 284, T.WOOD_PLAT);
  platform(68, 86, 285, T.WOOD_PLAT);
  addCP('cp_crystal', 52, 288, 'Crystal Grotto', 4739);
  addNPC('orin', 56, 288, -1);
  addSign(58, 288, '4500m', 'GROTTO');
  addProp('crystal_lg', 22, 288);
  addProp('crystal_lg', 44, 288);
  addProp('crystal_lg', 76, 288);
  addLore('lore_6', 25, 284);
  addOreCluster(13, 288, T.GEM_ORE, 3);
  addEnemy('e_cr_g1', 'crystal', 74, 288, 64, 90);
  addEnemy('e_cr_w1', 'wisp', 38, 282, 20, 58);

  // Prism Split Cavern (rows 296..304) -> Frost-Crystal Blade!
  addShaft(20, 25, 288, 304, 22);
  carve(8, 296, 96, 304);
  addMovePlat('mp_cr1', 36, 301, 30, 48, 88, 96);
  addMovePlat('mp_cr2', 62, 300, 56, 74, 96, 96);
  platform(80, 94, 300, T.WOOD_PLAT);
  addChest('ch_blade', 88, 300, 'weapon', 'blade', 'Frost-Crystal Blade');
  addItem('rel_geode', 'relic', 11, 303, 1, 'geode');
  addItem('rel_prism', 'relic', 52, 298, 1, 'prism');
  addOreCluster(91, 304, T.GEM_ORE, 2);
  addCrate('cr_cr1', 28, 304);
  addEnemy('e_cr_g2', 'crystal', 44, 304, 28, 58);
  addEnemy('e_cr_w2', 'wisp', 66, 297, 48, 82);
  addEnemy('e_cr_g3', 'crystal', 72, 304, 60, 86);

  // DUNGEON #4: PRISM MIRROR DUNGEON (Rows 312..324)
  addShaft(80, 85, 304, 324, 82);
  carve(8, 312, 98, 324);
  fill(38, 324, 66, 324, T.SPIKE);
  addMovePlat('mp_pm1', 42, 320, 39, 52, 92, 96);
  addMovePlat('mp_pm2', 56, 318, 53, 65, 98, 96);
  addSpring(86, 90, 324, '#5adfff');
  addPortalPair('p_prism', 74, 324, 26, 324, '#c978ff', 'EAST MIRROR', 'WEST VAULT');
  addDoorWithPlate('door_cr_vault', 33, 324, 21, 312, 324, '#5adfff');
  addChest('ch_cr_vault', 13, 324, 'treasure', 340, 'Prism Mirror Treasury');
  addOreCluster(16, 324, T.MYTHRIL_ORE, 2);
  addProp('crystal_lg', 15, 324);
  addProp('crystal_lg', 70, 324);
  addProp('crystal_lg', 94, 324);
  addEnemy('e_pm_wisp1', 'wisp', 52, 315, 38, 68);
  addEnemy('e_pm_golem1', 'crystal', 92, 324, 86, 96);
  addSign(79, 324, 'DUNGEON', 'MIRROR');

  // Warden Sanctum -> Mini-Boss #3: QUARTZ WARDEN + Prism Sigil Shrine!
  addShaft(88, 93, 324, 342, 90);
  carve(8, 332, 96, 342);
  fill(20, 332, 20, 342, T.BREAK_ROCK);
  addItem('sig_prism_alt', 'sigil', 13, 341, 1, 'prism');
  addSecret('sec_prism_shrine', 8, 332, 19, 342, 'Prism Sigil Shrine', 140);
  addMush(26, 342, -900, '#5adfff');
  addMush(82, 342, -900, '#5adfff');
  platform(32, 46, 337, T.WOOD_PLAT);
  platform(58, 72, 337, T.WOOD_PLAT);
  addProp('crystal_lg', 38, 342);
  addProp('crystal_lg', 68, 342);
  addEnemy('mb_quartz_warden', 'quartz_warden', 58, 342, 26, 86);

  // ==================== 6. FORGOTTEN CATACOMBS (Rows 350..426, 5,800m..7,099m) ====================
  addShaft(46, 51, 342, 364, 48);
  carve(10, 356, 96, 364);
  platform(22, 38, 361, T.WOOD_PLAT);
  platform(62, 78, 361, T.WOOD_PLAT);
  addCP('cp_catacombs', 50, 364, 'Forgotten Catacombs', 6034);
  addNPC('sol', 54, 364, -1);
  addSign(56, 364, '5800m', 'CATACOMBS');
  addProp('lantern', 26, 360);
  addProp('lantern', 52, 363);
  addProp('lantern', 72, 360);
  addLore('lore_7', 30, 360);
  addOreCluster(13, 364, T.MYTHRIL_ORE, 2);
  addOreCluster(88, 364, T.MYTHRIL_ORE, 2);
  addCrate('cr_cat1', 66, 360, 'pot');
  addEnemy('e_cat_sk1', 'skeleton', 74, 364, 60, 90);
  addEnemy('e_cat_sk2', 'skeleton', 32, 364, 16, 44);

  // Trial Gauntlet (rows 372..380) -> Rune Railgun!
  addShaft(18, 23, 364, 380, 20);
  carve(8, 372, 96, 380);
  fill(28, 380, 74, 380, T.SPIKE);
  addCrumble(30, 38, 377);
  addMovePlat('mp_cat1', 42, 377, 40, 56, 98, 96);
  addCrumble(60, 66, 377);
  addMovePlat('mp_cat2', 68, 376, 67, 77, 102, 88);
  platform(79, 94, 377, T.WOOD_PLAT);
  addChest('ch_rail', 88, 377, 'weapon', 'rail', 'Rune Railgun');
  addItem('rel_scarab', 'relic', 48, 375, 1, 'scarab');
  addItem('rel_tablet_gold', 'relic', 92, 376, 1, 'tablet_gold');
  addLore('lore_8', 11, 379);
  addEnemy('e_cat_w1', 'wisp', 46, 373, 28, 76);

  // DUNGEON #5: GILDED LABYRINTH (Rows 388..400)
  addShaft(86, 91, 380, 400, 88);
  carve(8, 388, 98, 400);
  addConveyor(28, 46, 400, 1, 225);
  addConveyor(52, 68, 400, -1, 225);
  platform(28, 46, 394, T.WOOD_PLAT);
  platform(52, 68, 394, T.WOOD_PLAT);
  addCampfire(72, 400);
  addSpring(76, 80, 400, '#f7c348');
  addPortalPair('p_gold', 69, 400, 14, 393, '#f7c348', 'LABYRINTH', 'HIGH CRYPT');
  platform(9, 22, 394, T.WOOD_PLAT);
  addDoorWithPlate('door_cat_vault', 38, 393, 84, 388, 400, '#f7c348');
  addChest('ch_cat_vault', 92, 400, 'treasure', 450, 'Pharaoh Gold Vault');
  addOreCluster(88, 400, T.MYTHRIL_ORE, 3);
  addItem('cat_v_gem', 'gem', 95, 399, 85);
  addSecret('sec_cat_vault', 85, 388, 98, 400, 'Pharaoh Treasury', 160);
  addProp('lantern', 36, 393);
  addProp('lantern', 60, 393);
  addProp('lantern', 88, 399);
  addEnemy('e_gl_sk1', 'skeleton', 38, 400, 28, 48);
  addEnemy('e_gl_sk2', 'skeleton', 60, 393, 52, 68);
  addEnemy('e_gl_wisp1', 'wisp', 18, 390, 10, 26);
  addSign(81, 400, 'DUNGEON', 'LABYRINTH');

  // Royal Crypt (rows 408..416)
  addShaft(24, 29, 400, 416, 26);
  carve(12, 408, 94, 416);
  addAnvil('anvil_cat', 20, 416);
  addChest('ch_hp_cat', 15, 416, 'heart_vessel', 25, 'Heart Vessel (+25 HP)');
  platform(34, 48, 412, T.WOOD_PLAT);
  platform(58, 72, 412, T.WOOD_PLAT);
  addProp('lantern', 24, 415);
  addProp('lantern', 50, 415);
  addProp('lantern', 76, 415);
  addOreCluster(40, 416, T.MYTHRIL_ORE, 3);
  addEnemy('e_cat_sk3', 'skeleton', 52, 416, 32, 74);
  addEnemy('e_cat_g2', 'crystal', 70, 416, 56, 84);

  // ==================== 7. VOLCANIC MANTLE (Rows 427..502, 7,100m..8,399m) ====================
  addShaft(46, 51, 416, 441, 48);
  carve(10, 433, 96, 441);
  platform(20, 36, 438, T.WOOD_PLAT);
  platform(62, 80, 438, T.WOOD_PLAT);
  addCP('cp_mantle', 50, 441, 'Volcanic Mantle', 7347);
  addSign(54, 441, '7100m', 'MANTLE');
  addProp('lantern', 50, 440);
  addLore('lore_9', 26, 437);
  addOreCluster(13, 441, T.MYTHRIL_ORE, 2);
  addEnemy('e_m_slime1', 'slime', 66, 441, 56, 86);
  addEnemy('e_m_imp1', 'ember_imp', 32, 436, 18, 52);

  // Great Magma Crossing (rows 449..459) -> Magma Cannon!
  addShaft(78, 83, 441, 459, 80);
  carve(8, 449, 98, 459);
  fill(16, 459, 84, 459, T.LAVA);
  fill(18, 456, 24, 458, T.OBSIDIAN);
  fill(34, 455, 41, 458, T.OBSIDIAN);
  fill(52, 456, 60, 458, T.OBSIDIAN);
  fill(70, 455, 77, 458, T.OBSIDIAN);
  addCrumble(26, 32, 456);
  addMovePlat('mp_man1', 44, 455, 42, 50, 88, 92);
  addCrumble(62, 68, 456);
  platform(8, 15, 454, T.WOOD_PLAT);
  platform(85, 96, 454, T.WOOD_PLAT);
  addChest('ch_cannon', 90, 454, 'weapon', 'cannon', 'Magma Cannon');
  addItem('rel_crown', 'relic', 11, 453, 1, 'crown');
  addItem('rel_ember', 'relic', 56, 454, 1, 'ember');
  addMush(21, 455, -900, '#ff8a2b');
  addMush(73, 454, -900, '#ff8a2b');
  addEnemy('e_m_sal2', 'salamander', 37, 454, 34, 41);
  addEnemy('e_m_imp2', 'ember_imp', 56, 450, 22, 80);

  // DUNGEON #6: OBSIDIAN FORGE VAULT (Rows 466..478)
  addShaft(16, 21, 459, 478, 18);
  carve(8, 466, 98, 478);
  fill(32, 478, 70, 478, T.LAVA);
  addVent(36, 38, 467, 477, '#ffae42', 1650);
  addVent(60, 62, 467, 477, '#ffae42', 1650);
  platform(41, 57, 472, T.WOOD_PLAT);
  addConveyor(41, 57, 472, 1, 230);
  addDoorWithPlate('door_man_vault', 49, 471, 84, 466, 478, '#ff7b29');
  addChest('ch_man_vault', 91, 478, 'heart_vessel', 25, 'Obsidian Heart (+25 HP)');
  addOreCluster(87, 478, T.MYTHRIL_ORE, 3);
  addSpring(72, 76, 478, '#ffae42');
  addCampfire(79, 478);
  addEnemy('e_of_imp1', 'ember_imp', 48, 468, 34, 68);
  addEnemy('e_of_sal1', 'salamander', 74, 478, 71, 83);
  addSign(81, 478, 'FORGE', 'VAULT');

  // SECRET #9: Far-East Magma Express Shaft → Outer Core Sea!
  addShaft(96, 100, 478, 518, 98);
  fill(95, 466, 95, 478, T.BREAK_ROCK);
  addSecret('sec_lava_express', 96, 478, 100, 500, 'Magma Express Shaft', 180);

  // Drake Caldera -> Mini-Boss #4: MAGMA DRAKE + Ember Sigil Shrine!
  addShaft(74, 79, 478, 496, 76);
  carve(10, 486, 96, 496);
  fill(80, 486, 80, 496, T.BREAK_ROCK);
  addItem('sig_ember_alt', 'sigil', 88, 495, 1, 'ember');
  addSecret('sec_ember_shrine', 81, 486, 96, 496, 'Ember Sigil Shrine', 180);
  platform(26, 40, 492, T.WOOD_PLAT);
  platform(58, 72, 492, T.WOOD_PLAT);
  addMush(20, 496, -920, '#ff8a2b');
  addMush(74, 496, -920, '#ff8a2b');
  addProp('lantern', 30, 495);
  addProp('lantern', 68, 495);
  addEnemy('mb_magma_drake', 'magma_drake', 56, 496, 22, 76);
  addDrip(44, 486, '#ff8a2b', 1.7);

  // ==================== 8. OUTER CORE SEA (Rows 503..579, 8,400m..9,699m) — NEW! ====================
  addShaft(50, 55, 496, 518, 52);
  carve(8, 510, 100, 518);
  addCP('cp_outer_core', 52, 518, 'Outer Core Sea', 8659);
  addCampfire(56, 518);
  addSpring(60, 64, 518, '#ffae42');
  addSign(58, 518, '8400m', 'OUTER CORE');
  addLore('lore_11', 38, 518);
  platform(18, 34, 515, T.WOOD_PLAT);
  platform(68, 86, 515, T.WOOD_PLAT);
  addOreCluster(12, 518, T.MYTHRIL_ORE, 3);
  addOreCluster(90, 518, T.MYTHRIL_ORE, 2);
  addProp('lantern', 26, 514);
  addProp('lantern', 76, 514);
  addEnemy('e_oc_sal1', 'salamander', 28, 518, 16, 44);
  addEnemy('e_oc_imp1', 'ember_imp', 74, 512, 62, 92);

  // Molten Iron Ocean Crossing (rows 528..540)
  addShaft(16, 21, 518, 540, 18);
  carve(8, 528, 98, 540);
  fill(24, 540, 86, 540, T.LAVA);
  addVent(29, 31, 529, 539, '#ff9d26', 1680);
  addVent(52, 54, 529, 539, '#ff9d26', 1680);
  addVent(75, 77, 529, 539, '#ff9d26', 1680);
  fill(36, 535, 44, 538, T.IRON_ROCK);
  fill(60, 534, 68, 538, T.IRON_ROCK);
  addMovePlat('mp_oc1', 46, 534, 44, 58, 98, 96);
  platform(88, 98, 535, T.WOOD_PLAT);
  addItem('rel_iron_gyro', 'relic', 64, 533, 1, 'iron_gyro');
  addOreCluster(92, 534, T.MYTHRIL_ORE, 2);
  addEnemy('e_oc_imp2', 'ember_imp', 40, 530, 26, 62);
  addEnemy('e_oc_sal2', 'salamander', 64, 533, 60, 68);
  addEnemy('e_oc_slime1', 'slime', 40, 534, 36, 44);
  addDrip(48, 528, '#ff7b29', 1.6);

  // Foundry Lock Vault (rows 550..562)
  addShaft(88, 93, 535, 562, 90);
  carve(8, 550, 98, 562);
  addConveyor(36, 56, 562, -1, 235);
  addConveyor(60, 82, 562, 1, 235);
  platform(40, 54, 556, T.WOOD_PLAT);
  platform(62, 78, 556, T.WOOD_PLAT);
  addDoorWithPlate('door_oc_vault', 47, 555, 22, 550, 562, '#ff9d26');
  addChest('ch_oc_vault', 13, 562, 'treasure', 520, 'Iron Sea Treasury');
  addOreCluster(16, 562, T.MYTHRIL_ORE, 3);
  addSecret('sec_iron_vault', 8, 550, 21, 562, 'Iron Sea Vault', 200);
  addProp('lantern', 46, 555);
  addProp('lantern', 70, 555);
  addProp('lantern', 14, 561);
  addCrate('cr_oc1', 50, 562);
  addCrate('cr_oc2', 74, 556, 'pot');
  addEnemy('e_oc_sk1', 'skeleton', 48, 562, 34, 62);
  addEnemy('e_oc_imp3', 'ember_imp', 70, 552, 58, 86);
  addSign(84, 562, 'FOUNDRY', 'VAULT');

  // Superheated Trench (rows 568..576)
  addShaft(28, 33, 562, 576, 30);
  carve(12, 568, 94, 576);
  platform(38, 54, 572, T.WOOD_PLAT);
  platform(64, 80, 572, T.WOOD_PLAT);
  addChest('ch_hp_oc', 46, 572, 'heart_vessel', 25, 'Iron Heart (+25 HP)');
  addOreCluster(70, 576, T.MYTHRIL_ORE, 3);
  addMush(22, 576, -920, '#ff8a2b');
  addEnemy('e_oc_sal3', 'salamander', 58, 576, 36, 78);
  addEnemy('e_oc_imp4', 'ember_imp', 80, 570, 62, 92);

  // ==================== 9. DYNAMO RIFT (Rows 580..655, 9,700m..10,999m) — LOW-GRAVITY! ====================
  addLowGrav('lg_dynamo', 3, 580, 104, 655, 'DYNAMO LOW-G', '#6ef5ff');

  addShaft(50, 55, 576, 594, 52);
  carve(8, 586, 98, 594);
  addCP('cp_dynamo', 52, 594, 'Dynamo Rift', 9955);
  addNPC('nyx', 56, 594, -1);
  addAnvil('anvil_dynamo', 42, 594);
  addLore('lore_12', 32, 594);
  addSign(58, 594, '9700m', 'LOW-G RIFT');
  addProp('crystal_lg', 22, 594);
  addProp('crystal_lg', 76, 594);
  addOreCluster(12, 594, T.MYTHRIL_ORE, 3);
  addEnemy('e_dy_j1', 'jelly', 72, 589, 58, 92);
  addEnemy('e_dy_w1', 'wisp', 24, 589, 12, 40);

  // Floating Magnetic Coil Islands (rows 604..618) — soar with 52% gravity!
  addShaft(82, 87, 594, 618, 84);
  carve(8, 604, 98, 618);
  platform(12, 24, 614, T.WOOD_PLAT);
  platform(30, 42, 609, T.WOOD_PLAT);
  platform(48, 60, 612, T.WOOD_PLAT);
  platform(66, 78, 608, T.WOOD_PLAT);
  addMush(20, 618, -760, '#5adfff');
  addMush(54, 618, -760, '#ffe066');
  addItem('rel_dynamo_coil', 'relic', 54, 611, 1, 'dynamo_coil');
  addItem('dy_gem_1', 'gem', 36, 608, 75);
  addItem('dy_gem_2', 'gem', 72, 607, 75);
  addProp('crystal_lg', 16, 618);
  addProp('crystal_lg', 72, 618);
  addEnemy('e_dy_j2', 'jelly', 36, 606, 20, 56);
  addEnemy('e_dy_w2', 'wisp', 64, 606, 46, 82);
  addEnemy('e_dy_j3', 'jelly', 84, 611, 66, 94);

  // Polarity Portal Maze (rows 626..638)
  addShaft(16, 21, 618, 638, 18);
  carve(8, 626, 98, 638);
  platform(26, 40, 632, T.WOOD_PLAT);
  platform(46, 60, 629, T.WOOD_PLAT);
  platform(66, 80, 633, T.WOOD_PLAT);
  addPortalPair('p_dynamo', 24, 638, 92, 631, '#6ef5ff', 'RIM PORTAL', 'LOFT VAULT');
  platform(84, 96, 632, T.WOOD_PLAT);
  fill(82, 626, 82, 638, T.BREAK_ROCK);
  addChest('ch_dynamo_vault', 94, 631, 'treasure', 580, 'Dynamo Coil Treasury');
  addOreCluster(86, 631, T.MYTHRIL_ORE, 3);
  addSecret('sec_dynamo_loft', 83, 626, 98, 638, 'Dynamo High Loft', 220);
  addSpring(50, 55, 638, '#6ef5ff');
  addEnemy('e_dy_w3', 'wisp', 50, 628, 30, 72);
  addEnemy('e_dy_j4', 'jelly', 72, 630, 58, 80);
  addSign(74, 638, 'DYNAMO', 'PORTALS');

  // Arc Conduit Drop (rows 644..652)
  addShaft(74, 79, 638, 652, 76);
  carve(12, 644, 94, 652);
  addConveyor(28, 48, 652, 1, 240);
  addConveyor(52, 70, 652, -1, 240);
  addCampfire(22, 652);
  addOreCluster(82, 652, T.MYTHRIL_ORE, 3);
  addCrate('cr_dy1', 42, 652, 'pot');
  addEnemy('e_dy_g1', 'crystal', 58, 652, 40, 72);

  // ==================== 10. CINDER CITADEL (Rows 656..732, 11,000m..12,299m) — NEW! ====================
  addShaft(46, 51, 652, 670, 48);
  carve(8, 662, 98, 670);
  addCP('cp_citadel', 50, 670, 'Cinder Citadel', 11250);
  addNPC('korr', 54, 670, -1);
  addCampfire(42, 670);
  addLore('lore_13', 62, 670);
  addSign(58, 670, '11000m', 'CITADEL');
  platform(16, 32, 667, T.WOOD_PLAT);
  platform(68, 86, 667, T.WOOD_PLAT);
  addProp('lantern', 24, 666);
  addProp('lantern', 76, 666);
  addOreCluster(12, 670, T.MYTHRIL_ORE, 3);
  addEnemy('e_ci_sk1', 'skeleton', 26, 670, 14, 40);
  addEnemy('e_ci_imp1', 'ember_imp', 78, 664, 64, 94);

  // Twin-Gate Fortress Armory (rows 680..692) — 2 Pressure-Plate Rune Doors!
  addShaft(16, 21, 670, 692, 18);
  carve(8, 680, 98, 692);
  addConveyor(28, 48, 692, 1, 225);
  platform(28, 46, 686, T.WOOD_PLAT);
  platform(56, 72, 686, T.WOOD_PLAT);
  addDoorWithPlate('door_cit_1', 36, 685, 52, 680, 692, '#ff7b29');
  addDoorWithPlate('door_cit_2', 64, 685, 80, 680, 692, '#f7c348');
  addItem('rel_citadel_crest', 'relic', 64, 691, 1, 'citadel_crest');
  addChest('ch_cit_armory', 89, 692, 'treasure', 640, 'Citadel War Vault');
  addOreCluster(84, 692, T.MYTHRIL_ORE, 3);
  addProp('lantern', 34, 685);
  addProp('lantern', 64, 685);
  addProp('lantern', 88, 691);
  addEnemy('e_ci_sk2', 'skeleton', 40, 692, 26, 50);
  addEnemy('e_ci_sk3', 'skeleton', 66, 692, 54, 78);
  addEnemy('e_ci_imp2', 'ember_imp', 66, 682, 54, 78);
  addSign(14, 692, 'TWIN', 'GATES');

  // Rampart Gauntlet (rows 702..714)
  addShaft(88, 93, 692, 714, 90);
  carve(8, 702, 98, 714);
  fill(28, 714, 76, 714, T.LAVA);
  fill(36, 709, 44, 713, T.CITADEL_BRICK);
  fill(60, 709, 68, 713, T.CITADEL_BRICK);
  addMovePlat('mp_ci1', 46, 709, 45, 58, 102, 96);
  addCrumble(29, 34, 710);
  addCrumble(70, 75, 710);
  fill(20, 702, 20, 714, T.BREAK_ROCK);
  addChest('ch_hp_cit', 13, 714, 'heart_vessel', 25, 'Citadel Heart (+25 HP)');
  addOreCluster(15, 714, T.MYTHRIL_ORE, 2);
  addSecret('sec_cit_vault', 8, 702, 19, 714, 'Cinder Citadel Secret Keep', 240);
  addEnemy('e_ci_sk4', 'skeleton', 40, 708, 36, 44);
  addEnemy('e_ci_sal1', 'salamander', 64, 708, 60, 68);
  addEnemy('e_ci_imp3', 'ember_imp', 52, 704, 30, 74);

  // Bastion Descent (rows 720..728)
  addShaft(24, 29, 714, 728, 26);
  carve(12, 720, 94, 728);
  addSpring(72, 78, 728, '#ff7b29');
  addOreCluster(48, 728, T.MYTHRIL_ORE, 3);
  addCrate('cr_ci1', 38, 728);
  addEnemy('e_ci_sk5', 'skeleton', 60, 728, 36, 70);

  // ==================== 11. TEMPORAL ABYSS (Rows 733..808, 12,300m..13,599m) — LOW-GRAVITY! ====================
  addLowGrav('lg_temporal', 3, 733, 104, 808, 'CHRONO LOW-G', '#ca9eff');

  addShaft(50, 55, 728, 747, 52);
  carve(8, 739, 98, 747);
  addCP('cp_temporal', 52, 747, 'Temporal Abyss', 12563);
  addSpring(42, 46, 747, '#ca9eff');
  addLore('lore_14', 60, 747);
  addSign(56, 747, '12300m', 'TEMPORAL');
  addProp('crystal_lg', 22, 747);
  addProp('crystal_lg', 76, 747);
  addOreCluster(12, 747, T.MYTHRIL_ORE, 3);
  addEnemy('e_te_w1', 'wisp', 72, 741, 56, 92);
  addEnemy('e_te_g1', 'crystal', 28, 747, 14, 40);

  // Starlight Drift Chasm (rows 756..770) — surreal low-G bounce chains!
  addShaft(80, 85, 747, 770, 82);
  carve(8, 756, 98, 770);
  addCrumble(20, 28, 764);
  addCrumble(36, 44, 761);
  addCrumble(52, 60, 763);
  addCrumble(68, 76, 760);
  addMush(16, 770, -820, '#ca9eff');
  addMush(32, 770, -820, '#6ef5ff');
  addMush(48, 770, -820, '#ca9eff');
  addMush(64, 770, -820, '#6ef5ff');
  addItem('rel_chrono_shard', 'relic', 48, 760, 1, 'chrono_shard');
  addItem('te_gem_1', 'gem', 24, 762, 95);
  addItem('te_gem_2', 'gem', 72, 758, 95);
  addEnemy('e_te_w2', 'wisp', 36, 758, 18, 56);
  addEnemy('e_te_w3', 'wisp', 64, 758, 46, 86);
  addEnemy('e_te_g2', 'crystal', 54, 770, 38, 72);

  // Echo Portal Vault (rows 778..792)
  addShaft(14, 19, 770, 792, 16);
  carve(8, 778, 98, 792);
  platform(26, 42, 785, T.WOOD_PLAT);
  platform(48, 66, 782, T.WOOD_PLAT);
  addPortalPair('p_echo', 32, 792, 90, 785, '#ca9eff', 'ECHO IN', 'CHRONO VAULT');
  platform(82, 96, 786, T.WOOD_PLAT);
  fill(80, 778, 80, 792, T.BREAK_ROCK);
  addChest('ch_chrono_vault', 92, 785, 'treasure', 700, 'Chrono Star Vault');
  addOreCluster(84, 785, T.MYTHRIL_ORE, 3);
  addSecret('sec_chrono_vault', 81, 778, 98, 792, 'Chrono Star Vault', 260);
  addEnemy('e_te_j1', 'jelly', 54, 780, 34, 74);
  addEnemy('e_te_g3', 'crystal', 66, 792, 48, 78);
  addSign(72, 792, 'ECHO', 'PORTAL');

  // Event Horizon Well (rows 796..804)
  addShaft(72, 77, 792, 804, 74);
  carve(14, 796, 94, 804);
  addCampfire(48, 804);
  addOreCluster(24, 804, T.MYTHRIL_ORE, 4);
  addOreCluster(62, 804, T.MYTHRIL_ORE, 3);
  addCrate('cr_te1', 36, 804, 'pot');
  addEnemy('e_te_w4', 'wisp', 32, 799, 18, 56);

  // ==================== 12. THE INNER CORE (Rows 809..919, 13,600m..15,000m) ====================
  addShaft(50, 55, 804, 826, 52);
  carve(10, 816, 98, 826);
  addCP('cp_preboss', 52, 826, 'Inner Core Gate', 13909);
  addAnvil('anvil_core', 38, 826);
  addSpring(42, 46, 826, '#ffbe3b');
  addSign(58, 826, '13600m', 'INNER CORE');
  addLore('lore_10', 66, 826);
  addOreCluster(78, 826, T.MYTHRIL_ORE, 3);
  addProp('lantern', 36, 825);
  addProp('lantern', 64, 825);
  addEnemy('e_core_imp', 'ember_imp', 74, 820, 62, 92);

  // SECRET #10: Pre-Core Royal Treasury on West Edge
  fill(28, 816, 28, 826, T.BREAK_ROCK);
  addChest('ch_core_secret', 16, 826, 'treasure', 800, 'Royal Core Vault');
  addOreCluster(21, 826, T.MYTHRIL_ORE, 3);
  addSecret('sec_core_vault', 10, 816, 27, 826, 'Core Royal Treasury', 300);

  // Grand Chute down to the Colossal Molten Core Arena (sealed by the 4-Sigil Gate!)
  const sealGateLadderCol = 53;
  addShaft(50, 56, 826, 876, sealGateLadderCol);
  for (let c = 50; c <= 56; c++) {
    sealGateTiles.push({ c, r: 832 });
  }

  // Colossal Inner Core Arena (rows 868..892, cols 14..94, CORE_ROW = 890 = 15,000m!)
  carve(14, 868, 94, CORE_ROW + 2);
  fill(14, CORE_ROW + 2, 94, CORE_ROW + 6, T.CORE_STONE);
  fill(14, CORE_ROW + 2, 18, CORE_ROW + 2, T.LAVA);
  fill(90, CORE_ROW + 2, 94, CORE_ROW + 2, T.LAVA);
  fill(19, CORE_ROW + 1, 19, CORE_ROW + 1, T.OBSIDIAN);
  fill(89, CORE_ROW + 1, 89, CORE_ROW + 1, T.OBSIDIAN);

  platform(24, 36, 884, T.WOOD_PLAT);
  platform(46, 62, 882, T.WOOD_PLAT);
  platform(72, 84, 884, T.WOOD_PLAT);
  platform(34, 46, 878, T.WOOD_PLAT);
  platform(62, 74, 878, T.WOOD_PLAT);
  addMovePlat('mp_core', 48, 877, 38, 64, 102, 112);
  addMush(22, CORE_ROW + 1, -940, '#ffbe3b');
  addMush(86, CORE_ROW + 1, -940, '#ffbe3b');
  addProp('lantern', 22, CORE_ROW + 1);
  addProp('lantern', 86, CORE_ROW + 1);
  addItem('rel_heart', 'relic', 26, 883, 1, 'heart');
  addItem('rel_nova_ring', 'relic', 82, 883, 1, 'nova_ring');
  addItem('core_heart_l', 'heart', 32, 883, 50);
  addItem('core_heart_r', 'heart', 76, 883, 50);
  addCrate('cr_core1', 28, CORE_ROW + 1, 'pot');
  addCrate('cr_core2', 80, CORE_ROW + 1, 'crate');
  addEnemy('boss_sovereign', 'core_sovereign', 68, CORE_ROW + 1, 20, 88);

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

  const butterflies = Array.from({ length: 10 }, (_, i) => ({
    x: (12 + i * 9) * TILE,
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
    spawnX: 42.5 * TILE,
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
    lowGravZones,
    sealGateTiles,
    sealGateLadderCol,
    coreShardSpot: { x: 54.5 * TILE, y: (CORE_ROW + 0.2) * TILE },
    arenaBounds: { minX: 19 * TILE, maxX: 89 * TILE, minY: 868 * TILE, maxY: (CORE_ROW + 3) * TILE },
  };
}
