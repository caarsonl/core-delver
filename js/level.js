import { T, TILE, WORLD_COLS, WORLD_ROWS, SURFACE_ROW, CORE_ROW, STRATA_ROWS } from './config.js?v=18';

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

  // Fill strata rock defaults across all 13 realms (108 x 1220 = 131,760 tiles!)
  // Preserves original 0-6,000m scale + adds 9,000m (738 rows!) of Endgame Expansion after 6,000m!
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
    else if (r >= STRATA_ROWS.citadel && r < STRATA_ROWS.prism) base = T.CITADEL_BRICK;
    else if (r >= STRATA_ROWS.prism && r < STRATA_ROWS.temporal) base = T.PRISM_BLOCK;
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
      else if (r >= STRATA_ROWS.prism - 2 && r <= STRATA_ROWS.prism + 2 && r >= STRATA_ROWS.prism - 1 + wv) t = T.PRISM_BLOCK;
      else if (r >= STRATA_ROWS.temporal - 2 && r <= STRATA_ROWS.temporal + 2 && r >= STRATA_ROWS.temporal - 1 + wv) t = T.TEMPORAL_ROCK;
      else if (r >= STRATA_ROWS.core - 2 && r <= STRATA_ROWS.core + 2 && r >= STRATA_ROWS.core - 1 + wv) t = T.OBSIDIAN;
      set(c, r, t);
    }
  }

  // Indestructible outer boundary walls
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
  const vents = [];
  const conveyors = [];
  const plates = [];
  const doors = [];
  const springs = [];
  const portals = [];
  const secretRooms = [];
  const lowGravZones = [];
  // Core Delver 8.0 New Endgame Interactive Features!
  const boostRings = [];  // Glowing aerial slingshot boost hoops
  const laserGates = [];  // Rhythmic pulsing security laser beams
  const shrines = [];     // Ancient Endgame Blessing Shrines ([F] Full Heal + Overdrive + Potion!)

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
  const FLYERS = new Set(['bat', 'spider', 'jelly', 'wisp', 'ember_imp', 'chrono_phantom']);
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
  // New 8.0 Endgame Mechanics Builders!
  const addBoostRing = (c, r, vx = 520, vy = -560, color = '#6ef5ff') => {
    boostRings.push({ x: (c + 0.5) * TILE, y: (r + 0.5) * TILE, vx, vy, color, cd: 0 });
  };
  const addLaserGate = (c, rTop, rBot, period = 3.2, offset = 0, color = '#ff4d6d') => {
    laserGates.push({
      x: (c + 0.5) * TILE, yTop: rTop * TILE, yBot: (rBot + 1) * TILE,
      period, offset, color,
    });
  };
  const addShrine = (id, c, r, label, color = '#ff9ef2') => {
    shrines.push({ id, x: (c + 0.5) * TILE, y: (r + 1) * TILE, label, color, used: false });
  };

  // ==================== 1. SURFACE CAMP (Rows 0..41, 0m..399m) ====================
  carve(3, 0, WORLD_COLS - 4, SURFACE_ROW - 1);
  for (let c = 3; c < WORLD_COLS - 3; c++) set(c, SURFACE_ROW, T.GRASS);

  fill(7, 7, 22, 9, T.DIRT);
  platform(7, 22, 7, T.GRASS);
  platform(23, 26, 9, T.WOOD_PLAT);
  addItem('rel_compass', 'relic', 14, 6, 1, 'compass');
  addItem('surf_gem_w', 'gem', 19, 6, 25);
  addVent(4, 6, 5, 9, '#d6f7ff', 1350);

  fill(76, 8, 96, 9, T.STONE);
  platform(76, 96, 8, T.GRASS);
  platform(72, 75, 9, T.WOOD_PLAT);
  addItem('rel_pick_charm', 'relic', 84, 7, 1, 'pick_charm');
  addItem('surf_heart_e', 'heart', 90, 7, 30);
  addMush(98, 9, -860, '#62d96c');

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

  carve(7, 12, 16, 16);
  addShaft(18, 21, 7, 16, 19);
  fill(17, 12, 17, 16, T.BREAK_DIRT);
  addChest('ch_surf_secret', 9, 16, 'treasure', 140, 'Smuggler Satchel');
  addOreCluster(12, 16, T.GOLD_ORE, 2);
  addProp('lantern', 11, 15);
  addSecret('sec_surf_attic', 7, 12, 16, 16, 'Surface Attic Stash', 75);

  addShaft(52, 57, 10, 28, 54);
  addProp('lantern', 53, 14);
  addProp('lantern', 56, 21);
  addGoldTrail([[53, 13], [56, 18], [53, 24]]);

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

  addShaft(8, 12, 28, 82, 10);
  fill(13, 21, 13, 28, T.BREAK_DIRT);
  addSign(16, 28, 'SECRET', 'SHORTCUT');
  addGoldTrail([[9, 44], [11, 58], [9, 72]], 15);
  addSecret('sec_smuggler_shaft', 8, 28, 12, 54, "Smuggler's Express Shaft", 100);

  // ==================== 2. UPPER CAVERNS (Rows 42..104, 400m..1,199m) ====================
  addShaft(76, 81, 28, 50, 78);
  carve(14, 44, 94, 50);
  fill(32, 44, 34, 46, T.BRICK);
  fill(60, 44, 62, 46, T.BRICK);
  platform(18, 30, 48, T.WOOD_PLAT);
  platform(40, 56, 47, T.WOOD_PLAT);
  platform(66, 82, 47, T.WOOD_PLAT);
  addCP('cp_caverns', 52, 50, 'Upper Caverns', 508);
  addNPC('vera', 56, 50, -1);
  addSign(58, 50, '400m', 'CAVERNS');
  addProp('lantern', 24, 47);
  addProp('lantern', 46, 46);
  addProp('lantern', 70, 46);
  addOreCluster(16, 50, T.COPPER_ORE, 2);
  addOreCluster(86, 50, T.GOLD_ORE, 2);
  addCrate('cr_c1', 22, 50);
  addCrate('cr_c2', 74, 46, 'pot');
  addMush(36, 50, -840, '#e65573');
  addEnemy('e_c_mole1', 'mole', 26, 50, 16, 40);
  addEnemy('e_c_beetle1', 'beetle', 44, 50, 34, 58);
  addEnemy('e_c_spider1', 'spider', 68, 46, 64, 76);
  addEnemy('e_c_bat1', 'bat', 48, 45, 36, 62);
  addEnemy('e_c_mole2', 'mole', 68, 50, 60, 82);

  addShaft(20, 25, 50, 65, 22);
  addShaft(82, 87, 50, 65, 84);
  carve(8, 57, 94, 65);
  fill(17, 57, 17, 65, T.BREAK_ROCK);
  addItem('rel_ammonite', 'relic', 10, 64, 1, 'ammonite');
  addChest('ch_hp_cav', 13, 65, 'heart_vessel', 25, 'Heart Vessel (+25 HP)');
  addLore('lore_2', 36, 62);
  platform(32, 44, 63, T.WOOD_PLAT);
  platform(58, 72, 62, T.WOOD_PLAT);
  addCrumble(47, 53, 63);
  fill(46, 65, 54, 65, T.SPIKE);
  addChest('ch_blaster', 89, 65, 'weapon', 'blaster', 'Crystal Blaster');
  addAnvil('anvil_cav', 92, 65);
  addProp('lantern', 40, 62);
  addProp('lantern', 64, 61);
  addProp('lantern', 90, 64);
  addEnemy('e_c_mole3', 'mole', 30, 65, 24, 42);
  addEnemy('e_c_spider2', 'spider', 38, 59, 30, 46);
  addEnemy('e_c_bat2', 'bat', 54, 59, 44, 66);
  addEnemy('e_c_beetle2', 'beetle', 68, 65, 58, 80);
  addOreCluster(62, 65, T.GOLD_ORE, 2);

  addShaft(96, 100, 65, 118, 98);
  fill(95, 57, 95, 65, T.BREAK_ROCK);
  addVent(96, 97, 90, 117, '#7de6ff', 1500);
  addSign(93, 65, 'SECRET', 'LIFT ↓');
  addSecret('sec_east_lift', 96, 65, 100, 84, 'Ancient Lift Corridor', 120);

  // DUNGEON #1: ABANDONED MINECART TUNNEL (Rows 74..82)
  addShaft(62, 67, 65, 82, 64);
  carve(8, 74, 92, 82);
  addConveyor(18, 34, 82, 1, 210);
  addConveyor(40, 54, 82, -1, 195);
  addConveyor(66, 78, 82, 1, 210);
  fill(35, 82, 39, 82, T.SPIKE);
  platform(35, 39, 79, T.WOOD_PLAT);
  addSpring(58, 61, 82, '#45e6d3');
  addCampfire(55, 82);
  addDoorWithPlate('door_cav_vault', 56, 78, 81, 74, 82, '#f7c348');
  platform(52, 60, 78, T.WOOD_PLAT);
  addChest('ch_cav_vault', 88, 82, 'treasure', 220, 'Foreman Gold Vault');
  addOreCluster(84, 82, T.GOLD_ORE, 3);
  addItem('cav_v_gem', 'gem', 90, 81, 60);
  addProp('lantern', 20, 81);
  addProp('lantern', 68, 81);
  addProp('lantern', 86, 81);
  addCrate('cr_mc1', 46, 82);
  addCrate('cr_mc2', 72, 82, 'pot');
  addEnemy('e_mc_beetle1', 'beetle', 28, 82, 18, 34);
  addEnemy('e_mc_spider1', 'spider', 70, 76, 62, 80);
  addSign(14, 82, 'DUNGEON', 'MINECART');
  addDrip(48, 74, '#78b8d6');

  // Mini-Boss #1: IRON MOLE KING + Amber Sigil Shrine (rows 90..99)
  addShaft(46, 51, 82, 99, 48);
  carve(8, 90, 92, 99);
  fill(20, 90, 20, 99, T.BREAK_DIRT);
  addItem('sig_amber_alt', 'sigil', 13, 98, 1, 'amber');
  addItem('rel_lantern', 'relic', 11, 94, 1, 'lantern');
  addSecret('sec_amber_shrine', 8, 90, 19, 99, 'Amber Sigil Shrine', 90);
  platform(10, 17, 95, T.WOOD_PLAT);
  platform(30, 44, 95, T.WOOD_PLAT);
  platform(60, 74, 95, T.WOOD_PLAT);
  addProp('lantern', 38, 94);
  addProp('lantern', 66, 94);
  addProp('lantern', 86, 98);
  addMush(25, 99, -860, '#f4b93b');
  addMush(84, 99, -860, '#f4b93b');
  addCrate('cr_c3', 34, 94, 'pot');
  addEnemy('mb_mole_king', 'mole_king', 68, 99, 26, 86);
  addDrip(42, 90, '#78b8d6');

  // ==================== 3. SUNKEN AQUIFER (Rows 105..175, 1,200m..2,099m) ====================
  addShaft(78, 83, 99, 118, 80);
  carve(10, 110, 100, 118);
  fill(24, 118, 40, 118, T.WATER_TOP);
  fill(58, 118, 72, 118, T.WATER_TOP);
  platform(26, 38, 115, T.WOOD_PLAT);
  platform(60, 70, 115, T.WOOD_PLAT);
  addCP('cp_aquifer', 50, 118, 'Sunken Aquifer', 1373);
  addNPC('kael', 54, 118, -1);
  addSign(56, 118, '1200m', 'AQUIFER');
  addProp('lantern', 18, 117);
  addProp('crystal_lg', 46, 118);
  addProp('crystal_lg', 76, 118);
  addLore('lore_3', 32, 114);
  addOreCluster(13, 118, T.COPPER_ORE, 2);
  addOreCluster(88, 118, T.GOLD_ORE, 2);
  addCrate('cr_a1', 64, 114, 'pot');
  addEnemy('e_a_slime1', 'slime', 46, 118, 42, 56);
  addEnemy('e_a_crab1', 'crab', 28, 118, 18, 40);
  addEnemy('e_a_jelly1', 'jelly', 68, 113, 54, 84);
  addDrip(30, 110, '#63e2ff', 1.8);
  addDrip(66, 110, '#63e2ff', 2.1);

  addShaft(22, 27, 118, 134, 24);
  carve(8, 126, 96, 134);
  fill(32, 133, 76, 134, T.WATER_TOP);
  addMovePlat('mp_aq1', 38, 131, 34, 52, 80, 104);
  addMovePlat('mp_aq2', 62, 130, 56, 72, 88, 104);
  platform(10, 20, 131, T.WOOD_PLAT);
  platform(80, 94, 131, T.WOOD_PLAT);
  addChest('ch_lance', 88, 131, 'weapon', 'lance', 'Coral Lance');
  addItem('rel_conch', 'relic', 13, 130, 1, 'conch');
  addItem('rel_pearl', 'relic', 55, 128, 1, 'pearl');
  addLore('lore_4', 86, 134);
  addOreCluster(10, 134, T.GOLD_ORE, 2);
  addOreCluster(92, 134, T.GEM_ORE, 2);
  addEnemy('e_a_crab2', 'crab', 24, 134, 12, 31);
  addEnemy('e_a_jelly2', 'jelly', 54, 128, 36, 74);

  // DUNGEON #2: SUBMERGED GROTTO MAZE (Rows 142..152)
  addShaft(86, 91, 134, 152, 88);
  carve(8, 142, 98, 152);
  fill(28, 151, 70, 152, T.WATER_TOP);
  addVent(34, 36, 142, 151, '#63e2ff', 1500);
  addVent(58, 60, 142, 151, '#63e2ff', 1500);
  platform(40, 54, 146, T.WOOD_PLAT);
  platform(62, 74, 145, T.WOOD_PLAT);
  addSpring(20, 24, 152, '#45e6d3');
  addPortalPair('p_aqua', 14, 152, 90, 146, '#45e6d3', 'WEST GROTTO', 'EAST VAULT');
  platform(84, 96, 147, T.WOOD_PLAT);
  fill(82, 142, 82, 152, T.BREAK_ROCK);
  addChest('ch_aq_maze', 94, 146, 'treasure', 280, 'Sunken Diver Cache');
  addSecret('sec_aq_grotto', 83, 142, 98, 152, 'Submerged Portal Vault', 120);
  addProp('crystal_lg', 26, 152);
  addProp('crystal_lg', 48, 145);
  addProp('crystal_lg', 76, 152);
  addEnemy('e_aqm_crab1', 'crab', 46, 145, 40, 54);
  addEnemy('e_aqm_jelly1', 'jelly', 54, 148, 38, 68);
  addEnemy('e_aqm_slime1', 'slime', 74, 152, 71, 80);
  addSign(78, 152, 'DUNGEON', 'GROTTO');
  addDrip(46, 142, '#63e2ff', 1.5);

  // Mini-Boss #2: TIDE LEVIATHAN + Tide Sigil Shrine (rows 160..170)
  addShaft(46, 51, 152, 170, 48);
  carve(8, 160, 92, 170);
  fill(18, 160, 18, 170, T.BREAK_ROCK);
  addItem('sig_tide_alt', 'sigil', 12, 169, 1, 'tide');
  addChest('ch_hp_aq', 15, 170, 'heart_vessel', 25, 'Heart Vessel (+25 HP)');
  addSecret('sec_tide_shrine', 8, 160, 17, 170, 'Tide Sigil Shrine', 110);
  fill(34, 170, 54, 170, T.WATER_TOP);
  platform(26, 36, 166, T.WOOD_PLAT);
  platform(52, 66, 166, T.WOOD_PLAT);
  addProp('crystal_lg', 32, 170);
  addProp('crystal_lg', 70, 170);
  addMush(22, 170, -880, '#45e6d3');
  addEnemy('mb_tide_slime', 'tide_slime', 68, 170, 26, 86);
  addDrip(48, 160, '#63e2ff', 1.6);

  // ==================== 4. FUNGAL UNDERGROWTH (Rows 176..245, 2,100m..2,999m) ====================
  addShaft(30, 35, 170, 189, 32);
  carve(10, 181, 96, 189);
  platform(18, 30, 186, T.WOOD_PLAT);
  platform(42, 56, 185, T.WOOD_PLAT);
  platform(68, 84, 185, T.WOOD_PLAT);
  addCP('cp_fungal', 48, 189, 'Fungal Undergrowth', 2275);
  addNPC('pip', 52, 189, -1);
  addSign(54, 189, '2100m', 'FUNGAL');
  addMush(16, 189, -900, '#c978ff');
  addMush(40, 189, -900, '#57f2b9');
  addMush(64, 189, -900, '#c978ff');
  addMush(88, 189, -900, '#57f2b9');
  addProp('lantern', 46, 184);
  addProp('lantern', 74, 184);
  addCrate('cr_f1', 24, 185, 'pot');
  addOreCluster(12, 189, T.GEM_ORE, 2);
  addEnemy('e_f_shroom1', 'shroom', 60, 189, 48, 76);
  addEnemy('e_f_spider1', 'spider', 76, 183, 62, 90);

  addShaft(78, 83, 189, 206, 80);
  carve(8, 196, 96, 206);
  platform(10, 24, 202, T.WOOD_PLAT);
  addCrumble(26, 36, 202);
  platform(38, 48, 201, T.WOOD_PLAT);
  addCrumble(50, 58, 201);
  platform(60, 74, 202, T.WOOD_PLAT);
  addMush(22, 206, -940, '#c978ff');
  addMush(44, 206, -940, '#57f2b9');
  addMush(66, 206, -940, '#c978ff');
  addChest('ch_spore', 15, 202, 'weapon', 'spore', 'Spore Staff');
  addItem('rel_spore_orb', 'relic', 43, 200, 1, 'spore_orb');
  addLore('lore_5', 66, 201);
  addAnvil('anvil_fungal', 90, 206);
  addProp('lantern', 18, 201);
  addProp('lantern', 88, 205);
  addEnemy('e_f_shroom2', 'shroom', 32, 206, 12, 48);
  addEnemy('e_f_spider2', 'spider', 56, 198, 42, 74);

  // DUNGEON #3: CANOPY SPORE TOWERS (Rows 214..225)
  addShaft(16, 21, 206, 225, 18);
  carve(8, 214, 98, 225);
  addVent(36, 39, 214, 224, '#c978ff', 1620);
  addVent(66, 69, 214, 224, '#57f2b9', 1620);
  addMush(50, 225, -980, '#c978ff');
  addMush(80, 225, -980, '#57f2b9');
  platform(42, 54, 219, T.WOOD_PLAT);
  platform(58, 65, 217, T.WOOD_PLAT);
  platform(72, 86, 219, T.WOOD_PLAT);
  addConveyor(42, 54, 219, 1, 210);
  addConveyor(72, 86, 219, 1, 210);
  addCampfire(24, 225);
  addSpring(28, 32, 225, '#57f2b9');
  fill(20, 214, 20, 221, T.BREAK_ROCK);
  platform(8, 19, 221, T.WOOD_PLAT);
  addChest('ch_fungal_secret', 12, 220, 'heart_vessel', 25, 'Spore Canopy Heart (+25 HP)');
  addOreCluster(15, 220, T.MYTHRIL_ORE, 2);
  addSecret('sec_fungal_loft', 8, 214, 19, 221, 'Canopy Spore Loft', 140);
  addEnemy('e_ct_shroom1', 'shroom', 61, 216, 58, 65);
  addEnemy('e_ct_spider1', 'spider', 78, 215, 70, 92);
  addEnemy('e_ct_shroom2', 'shroom', 90, 225, 82, 96);
  addProp('lantern', 46, 218);
  addProp('lantern', 78, 218);
  addSign(94, 225, 'TOWERS', 'SPORE');

  addShaft(86, 91, 225, 240, 88);
  carve(12, 232, 94, 240);
  platform(26, 40, 237, T.WOOD_PLAT);
  platform(56, 70, 236, T.WOOD_PLAT);
  addItem('rel_amber_bug', 'relic', 82, 239, 1, 'amber_bug');
  addChest('ch_hp_fun', 62, 236, 'heart_vessel', 25, 'Heart Vessel (+25 HP)');
  addOreCluster(46, 240, T.GEM_ORE, 3);
  addCrate('cr_f2', 32, 236);
  addCrate('cr_f3', 78, 240, 'pot');
  addEnemy('e_f_shroom3', 'shroom', 38, 240, 28, 68);
  addEnemy('e_f_sal1', 'salamander', 74, 240, 62, 86);

  // ==================== 5. CRYSTAL GROTTO (Rows 246..320, 3,000m..3,949m) ====================
  addShaft(50, 55, 240, 259, 52);
  carve(10, 251, 96, 259);
  platform(18, 32, 256, T.WOOD_PLAT);
  platform(42, 60, 255, T.WOOD_PLAT);
  platform(68, 86, 256, T.WOOD_PLAT);
  addCP('cp_crystal', 52, 259, 'Crystal Grotto', 3165);
  addNPC('orin', 56, 259, -1);
  addSign(58, 259, '3000m', 'GROTTO');
  addProp('crystal_lg', 22, 259);
  addProp('crystal_lg', 44, 259);
  addProp('crystal_lg', 76, 259);
  addLore('lore_6', 25, 255);
  addOreCluster(13, 259, T.GEM_ORE, 3);
  addEnemy('e_cr_g1', 'crystal', 74, 259, 64, 90);
  addEnemy('e_cr_w1', 'wisp', 38, 253, 20, 58);

  addShaft(20, 25, 259, 276, 22);
  carve(8, 268, 96, 276);
  addMovePlat('mp_cr1', 36, 273, 30, 48, 88, 96);
  addMovePlat('mp_cr2', 62, 272, 56, 74, 96, 96);
  platform(80, 94, 272, T.WOOD_PLAT);
  addChest('ch_blade', 88, 272, 'weapon', 'blade', 'Frost-Crystal Blade');
  addItem('rel_geode', 'relic', 11, 275, 1, 'geode');
  addItem('rel_prism', 'relic', 52, 270, 1, 'prism');
  addOreCluster(91, 276, T.GEM_ORE, 2);
  addCrate('cr_cr1', 28, 276);
  addEnemy('e_cr_g2', 'crystal', 44, 276, 28, 58);
  addEnemy('e_cr_w2', 'wisp', 66, 269, 48, 82);
  addEnemy('e_cr_g3', 'crystal', 72, 276, 60, 86);

  // DUNGEON #4: PRISM MIRROR DUNGEON (Rows 284..295)
  addShaft(80, 85, 276, 295, 82);
  carve(8, 284, 98, 295);
  fill(38, 295, 66, 295, T.SPIKE);
  addMovePlat('mp_pm1', 42, 291, 39, 52, 92, 96);
  addMovePlat('mp_pm2', 56, 289, 53, 65, 98, 96);
  addSpring(86, 90, 295, '#5adfff');
  addPortalPair('p_prism', 74, 295, 26, 295, '#c978ff', 'EAST MIRROR', 'WEST VAULT');
  addDoorWithPlate('door_cr_vault', 33, 295, 21, 284, 295, '#5adfff');
  addChest('ch_cr_vault', 13, 295, 'treasure', 340, 'Prism Mirror Treasury');
  addOreCluster(16, 295, T.MYTHRIL_ORE, 2);
  addProp('crystal_lg', 15, 295);
  addProp('crystal_lg', 70, 295);
  addProp('crystal_lg', 94, 295);
  addEnemy('e_pm_wisp1', 'wisp', 52, 287, 38, 68);
  addEnemy('e_pm_golem1', 'crystal', 92, 295, 86, 96);
  addSign(79, 295, 'DUNGEON', 'MIRROR');

  // Mini-Boss #3: QUARTZ WARDEN + Prism Sigil Shrine (rows 303..313)
  addShaft(88, 93, 295, 313, 90);
  carve(8, 303, 96, 313);
  fill(20, 303, 20, 313, T.BREAK_ROCK);
  addItem('sig_prism_alt', 'sigil', 13, 312, 1, 'prism');
  addSecret('sec_prism_shrine', 8, 303, 19, 313, 'Prism Sigil Shrine', 140);
  addMush(26, 313, -900, '#5adfff');
  addMush(82, 313, -900, '#5adfff');
  platform(32, 46, 308, T.WOOD_PLAT);
  platform(58, 72, 308, T.WOOD_PLAT);
  addProp('crystal_lg', 38, 313);
  addProp('crystal_lg', 68, 313);
  addEnemy('mb_quartz_warden', 'quartz_warden', 58, 313, 26, 86);

  // ==================== 6. FORGOTTEN CATACOMBS (Rows 321..391, 3,950m..4,849m) ====================
  addShaft(46, 51, 313, 334, 48);
  carve(10, 326, 96, 334);
  platform(22, 38, 331, T.WOOD_PLAT);
  platform(62, 78, 331, T.WOOD_PLAT);
  addCP('cp_catacombs', 50, 334, 'Forgotten Catacombs', 4119);
  addNPC('sol', 54, 334, -1);
  addSign(56, 334, '3950m', 'CATACOMBS');
  addProp('lantern', 26, 330);
  addProp('lantern', 52, 333);
  addProp('lantern', 72, 330);
  addLore('lore_7', 30, 330);
  addOreCluster(13, 334, T.MYTHRIL_ORE, 2);
  addOreCluster(88, 334, T.MYTHRIL_ORE, 2);
  addCrate('cr_cat1', 66, 330, 'pot');
  addEnemy('e_cat_sk1', 'skeleton', 74, 334, 60, 90);
  addEnemy('e_cat_sk2', 'skeleton', 32, 334, 16, 44);

  addShaft(18, 23, 334, 350, 20);
  carve(8, 342, 96, 350);
  fill(28, 350, 74, 350, T.SPIKE);
  addCrumble(30, 38, 347);
  addMovePlat('mp_cat1', 42, 347, 40, 56, 98, 96);
  addCrumble(60, 66, 347);
  addMovePlat('mp_cat2', 68, 346, 67, 77, 102, 88);
  platform(79, 94, 347, T.WOOD_PLAT);
  addChest('ch_rail', 88, 347, 'weapon', 'rail', 'Rune Railgun');
  addItem('rel_scarab', 'relic', 48, 345, 1, 'scarab');
  addItem('rel_tablet_gold', 'relic', 92, 346, 1, 'tablet_gold');
  addLore('lore_8', 11, 349);
  addEnemy('e_cat_w1', 'wisp', 46, 343, 28, 76);

  // DUNGEON #5: GILDED LABYRINTH (Rows 358..369)
  addShaft(86, 91, 350, 369, 88);
  carve(8, 358, 98, 369);
  addConveyor(28, 46, 369, 1, 225);
  addConveyor(52, 68, 369, -1, 225);
  platform(28, 46, 363, T.WOOD_PLAT);
  platform(52, 68, 363, T.WOOD_PLAT);
  addCampfire(72, 369);
  addSpring(76, 80, 369, '#f7c348');
  addPortalPair('p_gold', 69, 369, 14, 362, '#f7c348', 'LABYRINTH', 'HIGH CRYPT');
  platform(9, 22, 363, T.WOOD_PLAT);
  addDoorWithPlate('door_cat_vault', 38, 362, 84, 358, 369, '#f7c348');
  addChest('ch_cat_vault', 92, 369, 'treasure', 450, 'Pharaoh Gold Vault');
  addOreCluster(88, 369, T.MYTHRIL_ORE, 3);
  addItem('cat_v_gem', 'gem', 95, 368, 85);
  addSecret('sec_cat_vault', 85, 358, 98, 369, 'Pharaoh Treasury', 160);
  addProp('lantern', 36, 362);
  addProp('lantern', 60, 362);
  addProp('lantern', 88, 368);
  addEnemy('e_gl_sk1', 'skeleton', 38, 369, 28, 48);
  addEnemy('e_gl_sk2', 'skeleton', 60, 362, 52, 68);
  addEnemy('e_gl_wisp1', 'wisp', 18, 360, 10, 26);
  addSign(81, 369, 'DUNGEON', 'LABYRINTH');

  addShaft(24, 29, 369, 385, 26);
  carve(12, 377, 94, 385);
  addAnvil('anvil_cat', 20, 385);
  addChest('ch_hp_cat', 15, 385, 'heart_vessel', 25, 'Heart Vessel (+25 HP)');
  platform(34, 48, 381, T.WOOD_PLAT);
  platform(58, 72, 381, T.WOOD_PLAT);
  addProp('lantern', 24, 384);
  addProp('lantern', 50, 384);
  addProp('lantern', 76, 384);
  addOreCluster(40, 385, T.MYTHRIL_ORE, 3);
  addEnemy('e_cat_sk3', 'skeleton', 52, 385, 32, 74);
  addEnemy('e_cat_g2', 'crystal', 70, 385, 56, 84);

  // ==================== 7. VOLCANIC MANTLE (Rows 392..481, 4,850m..5,999m) ====================
  // Preserves ~5,000m Mantle AND ~5,950m Abyssal Seal Gate (cp_preboss) for ALL existing saves!
  addShaft(46, 51, 385, 406, 48);
  carve(10, 398, 96, 406);
  platform(20, 36, 403, T.WOOD_PLAT);
  platform(62, 80, 403, T.WOOD_PLAT);
  addCP('cp_mantle', 50, 406, 'Volcanic Mantle', 5034);
  addSign(54, 406, '4850m', 'MANTLE');
  addProp('lantern', 50, 405);
  addLore('lore_9', 26, 402);
  addOreCluster(13, 406, T.MYTHRIL_ORE, 2);
  addEnemy('e_m_slime1', 'slime', 66, 406, 56, 86);
  addEnemy('e_m_imp1', 'ember_imp', 32, 401, 18, 52);

  addShaft(78, 83, 406, 424, 80);
  carve(8, 414, 98, 424);
  fill(16, 424, 84, 424, T.LAVA);
  fill(18, 421, 24, 423, T.OBSIDIAN);
  fill(34, 420, 41, 423, T.OBSIDIAN);
  fill(52, 421, 60, 423, T.OBSIDIAN);
  fill(70, 420, 77, 423, T.OBSIDIAN);
  addCrumble(26, 32, 421);
  addMovePlat('mp_man1', 44, 420, 42, 50, 88, 92);
  addCrumble(62, 68, 421);
  platform(8, 15, 419, T.WOOD_PLAT);
  platform(85, 96, 419, T.WOOD_PLAT);
  addChest('ch_cannon', 90, 419, 'weapon', 'cannon', 'Magma Cannon');
  addItem('rel_crown', 'relic', 11, 418, 1, 'crown');
  addItem('rel_ember', 'relic', 56, 419, 1, 'ember');
  addMush(21, 420, -900, '#ff8a2b');
  addMush(73, 419, -900, '#ff8a2b');
  addEnemy('e_m_sal2', 'salamander', 37, 419, 34, 41);
  addEnemy('e_m_imp2', 'ember_imp', 56, 415, 22, 80);

  // DUNGEON #6: OBSIDIAN FORGE VAULT (Rows 432..443)
  addShaft(16, 21, 424, 443, 18);
  carve(8, 432, 98, 443);
  fill(32, 443, 70, 443, T.LAVA);
  addVent(36, 38, 433, 442, '#ffae42', 1650);
  addVent(60, 62, 433, 442, '#ffae42', 1650);
  platform(41, 57, 437, T.WOOD_PLAT);
  addConveyor(41, 57, 437, 1, 230);
  addDoorWithPlate('door_man_vault', 49, 436, 84, 432, 443, '#ff7b29');
  addChest('ch_man_vault', 91, 443, 'heart_vessel', 25, 'Obsidian Heart (+25 HP)');
  addOreCluster(87, 443, T.MYTHRIL_ORE, 3);
  addSpring(72, 76, 443, '#ffae42');
  addCampfire(79, 443);
  addEnemy('e_of_imp1', 'ember_imp', 48, 434, 34, 68);
  addEnemy('e_of_sal1', 'salamander', 74, 443, 71, 83);
  addSign(81, 443, 'FORGE', 'VAULT');

  // Mini-Boss #4: MAGMA DRAKE + Ember Sigil Shrine (rows 451..461)
  addShaft(74, 79, 443, 461, 76);
  carve(10, 451, 96, 461);
  fill(80, 451, 80, 461, T.BREAK_ROCK);
  addItem('sig_ember_alt', 'sigil', 88, 460, 1, 'ember');
  addSecret('sec_ember_shrine', 81, 451, 96, 461, 'Ember Sigil Shrine', 180);
  platform(26, 40, 457, T.WOOD_PLAT);
  platform(58, 72, 457, T.WOOD_PLAT);
  addMush(20, 461, -920, '#ff8a2b');
  addMush(74, 461, -920, '#ff8a2b');
  addProp('lantern', 30, 460);
  addProp('lantern', 68, 460);
  addEnemy('mb_magma_drake', 'magma_drake', 56, 461, 22, 76);
  addDrip(44, 451, '#ff8a2b', 1.7);

  // ==================== ABYSSAL 4-SIGIL GATE (Row 476 = ~5,924m!) ====================
  // Existing pre-expansion saves at cp_preboss wake up RIGHT HERE — facing 9,000m of brand-new Endgame!
  addShaft(50, 55, 461, 476, 52);
  carve(14, 468, 94, 476);
  addCP('cp_preboss', 52, 476, 'Abyssal Seal Gate', 5924);
  addAnvil('anvil_gate', 38, 476);
  addSpring(42, 46, 476, '#ffbe3b');
  addSign(58, 476, '6000m', 'ENDGAME ↓');
  addProp('lantern', 36, 475);
  addProp('lantern', 64, 475);
  addOreCluster(20, 476, T.MYTHRIL_ORE, 3);
  addCrate('cr_gate1', 74, 476, 'pot');

  // 4-Sigil Seal Gate guards the grand drop into the 6,000m -> 15,000m Endgame Expansion!
  const sealGateLadderCol = 53;
  addShaft(50, 56, 476, 502, sealGateLadderCol);
  for (let c = 50; c <= 56; c++) {
    sealGateTiles.push({ c, r: 482 });
  }

  // =========================================================================================
  // ===  9,000m ENDGAME EXPANSION (6,000m -> 15,000m, Rows 482..1219, 6 REALMS!)          ===
  // =========================================================================================

  // ==================== 8. OUTER CORE SEA (Rows 482..599, 6,000m..7,499m) ====================
  carve(8, 494, 98, 502);
  addCP('cp_outer_core', 52, 502, 'Outer Core Sea', 6254);
  addCampfire(56, 502);
  addShrine('sh_outer', 62, 502, 'SHRINE OF EMBER', '#ff9d26');
  addSign(58, 502, '6000m', 'OUTER CORE');
  addLore('lore_11', 38, 502);
  platform(18, 34, 499, T.WOOD_PLAT);
  platform(68, 86, 499, T.WOOD_PLAT);
  addOreCluster(12, 502, T.MYTHRIL_ORE, 3);
  addProp('lantern', 26, 498);
  addProp('lantern', 76, 498);
  addEnemy('e_oc_sal1', 'salamander', 28, 502, 16, 44);
  addEnemy('e_oc_imp1', 'ember_imp', 74, 496, 62, 92);

  // Molten Iron Ocean Crossing (rows 514..528)
  addShaft(16, 21, 502, 528, 18);
  carve(8, 514, 98, 528);
  fill(24, 528, 86, 528, T.LAVA);
  addVent(29, 31, 515, 527, '#ff9d26', 1680);
  addVent(52, 54, 515, 527, '#ff9d26', 1680);
  addVent(75, 77, 515, 527, '#ff9d26', 1680);
  fill(36, 523, 44, 526, T.IRON_ROCK);
  fill(60, 522, 68, 526, T.IRON_ROCK);
  addMovePlat('mp_oc1', 46, 522, 44, 58, 98, 96);
  platform(88, 98, 523, T.WOOD_PLAT);
  addItem('rel_iron_gyro', 'relic', 64, 521, 1, 'iron_gyro');
  addOreCluster(92, 522, T.MYTHRIL_ORE, 2);
  addEnemy('e_oc_imp2', 'ember_imp', 40, 518, 26, 62);
  addEnemy('e_oc_sal2', 'salamander', 64, 521, 60, 68);
  addEnemy('e_oc_slime1', 'slime', 40, 522, 36, 44);
  addDrip(48, 514, '#ff7b29', 1.6);

  // Foundry Arc Vault (rows 542..556) -> NEW WEAPON #9: ARC COIL!
  addShaft(88, 93, 523, 556, 90);
  carve(8, 542, 98, 556);
  addConveyor(36, 56, 556, -1, 235);
  addConveyor(60, 82, 556, 1, 235);
  platform(40, 54, 550, T.WOOD_PLAT);
  platform(62, 78, 550, T.WOOD_PLAT);
  addLaserGate(60, 542, 555, 3.2, 0, '#ff6a33');
  addDoorWithPlate('door_oc_vault', 47, 549, 22, 542, 556, '#4ce8ff');
  addChest('ch_arc', 13, 556, 'weapon', 'arc', 'Arc Coil (Chain Lightning)');
  addItem('rel_aether_core', 'relic', 17, 555, 1, 'aether_core');
  addSecret('sec_iron_vault', 8, 542, 21, 556, 'Arc Foundry Vault', 220);
  addProp('lantern', 46, 549);
  addProp('lantern', 70, 549);
  addProp('lantern', 14, 555);
  addCrate('cr_oc1', 50, 556);
  addCrate('cr_oc2', 74, 550, 'pot');
  addEnemy('e_oc_sk1', 'skeleton', 48, 556, 34, 58);
  addEnemy('e_oc_imp3', 'ember_imp', 70, 545, 58, 86);
  addSign(84, 556, 'ARC', 'FOUNDRY');

  // Superheated Trench (rows 572..584)
  addShaft(28, 33, 556, 584, 30);
  carve(12, 572, 94, 584);
  platform(38, 54, 579, T.WOOD_PLAT);
  platform(64, 80, 579, T.WOOD_PLAT);
  addBoostRing(58, 577, 460, -480, '#ffae42');
  addChest('ch_hp_oc', 46, 579, 'heart_vessel', 25, 'Iron Heart (+25 HP)');
  addOreCluster(70, 584, T.MYTHRIL_ORE, 3);
  addMush(22, 584, -920, '#ff8a2b');
  addEnemy('e_oc_sal3', 'salamander', 58, 584, 36, 78);
  addEnemy('e_oc_imp4', 'ember_imp', 80, 576, 62, 92);

  // ==================== 9. DYNAMO RIFT (Rows 600..717, 7,500m..8,999m — LOW-G + BOOST RINGS!) ====================
  addLowGrav('lg_dynamo', 3, 600, 104, 717, 'DYNAMO LOW-G', '#6ef5ff');

  addShaft(50, 55, 584, 616, 52);
  carve(8, 608, 98, 616);
  addCP('cp_dynamo', 52, 616, 'Dynamo Rift', 7703);
  addNPC('nyx', 56, 616, -1);
  addAnvil('anvil_dynamo', 42, 616);
  addLore('lore_12', 32, 616);
  addSign(58, 616, '7500m', 'LOW-G RIFT');
  addProp('crystal_lg', 22, 616);
  addProp('crystal_lg', 76, 616);
  addOreCluster(12, 616, T.MYTHRIL_ORE, 3);
  addEnemy('e_dy_j1', 'jelly', 72, 611, 58, 92);
  addEnemy('e_dy_w1', 'wisp', 24, 611, 12, 40);

  // Boost Ring Magnetic Skyway (rows 630..648)
  addShaft(82, 87, 616, 648, 84);
  carve(8, 630, 98, 648);
  platform(12, 22, 644, T.WOOD_PLAT);
  platform(34, 44, 639, T.WOOD_PLAT);
  platform(56, 66, 642, T.WOOD_PLAT);
  platform(76, 86, 638, T.WOOD_PLAT);
  addBoostRing(27, 640, 520, -420, '#4ce8ff');
  addBoostRing(49, 636, 520, -420, '#ffe066');
  addBoostRing(71, 639, -520, -460, '#4ce8ff');
  addMush(18, 648, -760, '#5adfff');
  addMush(60, 648, -760, '#ffe066');
  addItem('rel_dynamo_coil', 'relic', 60, 641, 1, 'dynamo_coil');
  addItem('dy_gem_1', 'gem', 39, 638, 80);
  addItem('dy_gem_2', 'gem', 80, 637, 80);
  addProp('crystal_lg', 16, 648);
  addProp('crystal_lg', 72, 648);
  addEnemy('e_dy_j2', 'jelly', 38, 635, 22, 56);
  addEnemy('e_dy_w2', 'wisp', 64, 635, 48, 82);
  addEnemy('e_dy_j3', 'jelly', 84, 642, 68, 94);

  // Polarity Portal Maze (rows 662..676)
  addShaft(16, 21, 648, 676, 18);
  carve(8, 662, 98, 676);
  platform(26, 40, 670, T.WOOD_PLAT);
  platform(46, 60, 667, T.WOOD_PLAT);
  platform(66, 80, 671, T.WOOD_PLAT);
  addPortalPair('p_dynamo', 24, 676, 92, 669, '#6ef5ff', 'RIM PORTAL', 'LOFT VAULT');
  platform(84, 96, 670, T.WOOD_PLAT);
  fill(82, 662, 82, 676, T.BREAK_ROCK);
  addChest('ch_dynamo_vault', 94, 669, 'treasure', 580, 'Dynamo Coil Treasury');
  addOreCluster(86, 669, T.MYTHRIL_ORE, 3);
  addSecret('sec_dynamo_loft', 83, 662, 98, 676, 'Dynamo High Loft', 220);
  addSpring(50, 55, 676, '#6ef5ff');
  addEnemy('e_dy_w3', 'wisp', 50, 665, 30, 72);
  addEnemy('e_dy_j4', 'jelly', 72, 668, 58, 80);
  addSign(74, 676, 'DYNAMO', 'PORTALS');

  // Endgame Mini-Boss #5: DYNAMO COLOSSUS Sanctum (rows 692..708)
  addShaft(74, 79, 676, 708, 76);
  carve(10, 692, 96, 708);
  platform(22, 36, 702, T.WOOD_PLAT);
  platform(64, 78, 702, T.WOOD_PLAT);
  addBoostRing(50, 698, 0, -520, '#4ce8ff');
  addCampfire(16, 708);
  addChest('ch_hp_dyn', 12, 708, 'heart_vessel', 25, 'Dynamo Heart (+25 HP)');
  addOreCluster(84, 708, T.MYTHRIL_ORE, 3);
  addEnemy('mb_dynamo_colossus', 'dynamo_colossus', 48, 708, 22, 80);

  // ==================== 10. CINDER CITADEL (Rows 718..835, 9,000m..10,499m — LASERS + SCYTHE!) ====================
  addShaft(46, 51, 708, 734, 48);
  carve(8, 726, 98, 734);
  addCP('cp_citadel', 50, 734, 'Cinder Citadel', 9203);
  addNPC('korr', 54, 734, -1);
  addCampfire(42, 734);
  addShrine('sh_citadel', 64, 734, 'CITADEL SHRINE', '#ff7b29');
  addLore('lore_13', 60, 734);
  addSign(58, 734, '9000m', 'CITADEL');
  platform(16, 32, 731, T.WOOD_PLAT);
  platform(68, 86, 731, T.WOOD_PLAT);
  addProp('lantern', 24, 730);
  addProp('lantern', 76, 730);
  addOreCluster(12, 734, T.MYTHRIL_ORE, 3);
  addEnemy('e_ci_sk1', 'skeleton', 26, 734, 14, 40);
  addEnemy('e_ci_imp1', 'ember_imp', 78, 728, 64, 94);

  // Twin-Gate Laser Armory (rows 748..762) -> NEW WEAPON #10: SOLAR SCYTHE!
  addShaft(16, 21, 734, 762, 18);
  carve(8, 748, 98, 762);
  addConveyor(28, 48, 762, 1, 225);
  platform(28, 46, 756, T.WOOD_PLAT);
  platform(56, 72, 756, T.WOOD_PLAT);
  addLaserGate(38, 748, 761, 3.0, 0.0, '#ff4d6d');
  addLaserGate(68, 748, 761, 3.0, 1.5, '#ff4d6d');
  addDoorWithPlate('door_cit_1', 33, 755, 52, 748, 762, '#ff7b29');
  addDoorWithPlate('door_cit_2', 62, 755, 80, 748, 762, '#f7c348');
  addItem('rel_citadel_crest', 'relic', 64, 761, 1, 'citadel_crest');
  addChest('ch_scythe', 89, 762, 'weapon', 'scythe', 'Solar Scythe (Boomerang)');
  addOreCluster(84, 762, T.MYTHRIL_ORE, 3);
  addProp('lantern', 34, 755);
  addProp('lantern', 64, 755);
  addProp('lantern', 88, 761);
  addEnemy('e_ci_sk2', 'skeleton', 42, 762, 26, 50);
  addEnemy('e_ci_sk3', 'skeleton', 66, 762, 54, 78);
  addEnemy('e_ci_imp2', 'ember_imp', 66, 751, 54, 78);
  addSign(14, 762, 'LASER', 'ARMORY');

  // Rampart Magma Gauntlet (rows 776..790)
  addShaft(88, 93, 762, 790, 90);
  carve(8, 776, 98, 790);
  fill(28, 790, 76, 790, T.LAVA);
  fill(36, 785, 44, 789, T.CITADEL_BRICK);
  fill(60, 785, 68, 789, T.CITADEL_BRICK);
  addMovePlat('mp_ci1', 46, 785, 45, 58, 102, 96);
  addCrumble(29, 34, 786);
  addCrumble(70, 75, 786);
  fill(20, 776, 20, 790, T.BREAK_ROCK);
  addChest('ch_hp_cit', 13, 790, 'heart_vessel', 25, 'Citadel Heart (+25 HP)');
  addOreCluster(15, 790, T.MYTHRIL_ORE, 2);
  addSecret('sec_cit_vault', 8, 776, 19, 790, 'Cinder Citadel Secret Keep', 240);
  addEnemy('e_ci_sk4', 'skeleton', 40, 784, 36, 44);
  addEnemy('e_ci_sal1', 'salamander', 64, 784, 60, 68);
  addEnemy('e_ci_imp3', 'ember_imp', 52, 779, 30, 74);

  // Endgame Mini-Boss #6: CITADEL EXECUTIONER Courtyard (rows 808..824)
  addShaft(24, 29, 790, 824, 26);
  carve(10, 808, 96, 824);
  platform(30, 44, 818, T.WOOD_PLAT);
  platform(62, 76, 818, T.WOOD_PLAT);
  addSpring(84, 88, 824, '#ff7b29');
  addOreCluster(48, 824, T.MYTHRIL_ORE, 3);
  addCrate('cr_ci1', 36, 818);
  addEnemy('mb_citadel_exec', 'citadel_executioner', 64, 824, 30, 84);

  // ==================== 11. PRISM SANCTUM (Rows 836..953, 10,500m..11,999m — NEW BIOME!) ====================
  addShaft(50, 55, 824, 852, 52);
  carve(8, 844, 98, 852);
  addCP('cp_prism', 52, 852, 'Prism Sanctum', 10703);
  addNPC('lyra', 56, 852, -1);
  addAnvil('anvil_prism', 42, 852);
  addShrine('sh_prism', 64, 852, 'PRISM SHRINE', '#ff9ef2');
  addLore('lore_15', 32, 852);
  addSign(58, 852, '10500m', 'PRISM');
  addProp('crystal_lg', 20, 852);
  addProp('crystal_lg', 78, 852);
  addOreCluster(12, 852, T.MYTHRIL_ORE, 3);
  addEnemy('e_pr_w1', 'wisp', 74, 847, 60, 92);
  addEnemy('e_pr_g1', 'crystal', 26, 852, 14, 38);

  // Diamond Mirror Boost-Ring Sky-Run (rows 868..886)
  addShaft(82, 87, 852, 886, 84);
  carve(8, 868, 98, 886);
  fill(22, 886, 78, 886, T.SPIKE);
  platform(10, 20, 882, T.WOOD_PLAT);
  platform(36, 46, 877, T.WOOD_PLAT);
  platform(58, 68, 877, T.WOOD_PLAT);
  platform(80, 96, 882, T.WOOD_PLAT);
  addBoostRing(27, 879, 540, -520, '#ff9ef2');
  addBoostRing(52, 874, 540, -480, '#6ef5ff');
  addBoostRing(74, 878, -540, -520, '#ff9ef2');
  addBoostRing(52, 881, -540, -480, '#ffe066');
  addItem('rel_prism_crown', 'relic', 52, 871, 1, 'prism_crown');
  addItem('pr_gem_1', 'gem', 41, 876, 95);
  addItem('pr_gem_2', 'gem', 63, 876, 95);
  addEnemy('e_pr_w2', 'wisp', 42, 872, 24, 62);
  addEnemy('e_pr_w3', 'wisp', 66, 872, 48, 84);
  addSign(90, 882, 'SKY', 'RINGS');

  // Refraction Laser & Portal Labyrinth (rows 900..916)
  addShaft(14, 19, 886, 916, 16);
  carve(8, 900, 98, 916);
  platform(26, 42, 910, T.WOOD_PLAT);
  platform(50, 68, 908, T.WOOD_PLAT);
  addLaserGate(45, 900, 915, 2.8, 0.0, '#ff9ef2');
  addLaserGate(72, 900, 915, 2.8, 1.4, '#6ef5ff');
  addPortalPair('p_mirror', 24, 916, 90, 908, '#ff9ef2', 'PRISM GATE', 'DIAMOND VAULT');
  platform(84, 96, 909, T.WOOD_PLAT);
  addDoorWithPlate('door_prism_vault', 58, 907, 81, 900, 916, '#ff9ef2');
  addChest('ch_prism_vault', 93, 916, 'treasure', 720, 'Diamond Mirror Treasury');
  addItem('rel_star_compass', 'relic', 88, 908, 1, 'star_compass');
  addOreCluster(84, 916, T.MYTHRIL_ORE, 3);
  addSecret('sec_prism_vault', 82, 900, 98, 916, 'Diamond Mirror Vault', 260);
  addEnemy('e_pr_g2', 'crystal', 58, 916, 48, 70);
  addEnemy('e_pr_j1', 'jelly', 36, 904, 22, 50);

  // Crystal Resonance Hall (rows 930..944)
  addShaft(74, 79, 916, 944, 76);
  carve(12, 930, 94, 944);
  addSpring(24, 30, 944, '#ff9ef2');
  addChest('ch_hp_prism', 18, 944, 'heart_vessel', 25, 'Prism Heart (+25 HP)');
  addOreCluster(46, 944, T.MYTHRIL_ORE, 4);
  addCrate('cr_pr1', 60, 944, 'pot');
  addEnemy('e_pr_g3', 'crystal', 54, 944, 34, 72);

  // ==================== 12. TEMPORAL ABYSS (Rows 954..1071, 12,000m..13,499m — LOW-G + NOVA!) ====================
  addLowGrav('lg_temporal', 3, 954, 104, 1071, 'CHRONO LOW-G', '#ca9eff');

  addShaft(50, 55, 944, 970, 52);
  carve(8, 962, 98, 970);
  addCP('cp_temporal', 52, 970, 'Temporal Abyss', 12203);
  addSpring(42, 46, 970, '#ca9eff');
  addShrine('sh_temporal', 64, 970, 'CHRONO SHRINE', '#ca9eff');
  addLore('lore_14', 60, 970);
  addSign(56, 970, '12000m', 'TEMPORAL');
  addProp('crystal_lg', 22, 970);
  addProp('crystal_lg', 76, 970);
  addOreCluster(12, 970, T.MYTHRIL_ORE, 3);
  addEnemy('e_te_w1', 'wisp', 72, 964, 56, 92);
  addEnemy('e_te_g1', 'crystal', 28, 970, 14, 40);

  // Starlight Drift Highway (rows 986..1004) -> NEW WEAPON #11: STAR NOVA!
  addShaft(80, 85, 970, 1004, 82);
  carve(8, 986, 98, 1004);
  addCrumble(20, 28, 997);
  addCrumble(36, 44, 994);
  addCrumble(52, 60, 996);
  addCrumble(68, 76, 993);
  addBoostRing(31, 993, 480, -480, '#ca9eff');
  addBoostRing(63, 992, -480, -480, '#6ef5ff');
  addMush(16, 1004, -820, '#ca9eff');
  addMush(32, 1004, -820, '#6ef5ff');
  addMush(48, 1004, -820, '#ca9eff');
  addMush(64, 1004, -820, '#6ef5ff');
  platform(8, 18, 995, T.WOOD_PLAT);
  addChest('ch_nova', 12, 995, 'weapon', 'nova', 'Star Nova (Split Starburst)');
  addLore('lore_16', 16, 995);
  addItem('rel_chrono_shard', 'relic', 48, 992, 1, 'chrono_shard');
  addItem('te_gem_1', 'gem', 24, 995, 110);
  addItem('te_gem_2', 'gem', 72, 991, 110);
  addEnemy('e_te_w2', 'wisp', 36, 990, 18, 56);
  addEnemy('e_te_w3', 'wisp', 64, 990, 46, 86);
  addEnemy('e_te_g2', 'crystal', 54, 1004, 38, 72);

  // Echo Portal Vault (rows 1018..1034)
  addShaft(14, 19, 1004, 1034, 16);
  carve(8, 1018, 98, 1034);
  platform(26, 42, 1027, T.WOOD_PLAT);
  platform(48, 66, 1024, T.WOOD_PLAT);
  addPortalPair('p_echo', 32, 1034, 90, 1027, '#ca9eff', 'ECHO IN', 'CHRONO VAULT');
  platform(82, 96, 1028, T.WOOD_PLAT);
  fill(80, 1018, 80, 1034, T.BREAK_ROCK);
  addChest('ch_chrono_vault', 92, 1027, 'treasure', 800, 'Chrono Star Vault');
  addItem('rel_void_lantern', 'relic', 85, 1027, 1, 'void_lantern');
  addOreCluster(84, 1034, T.MYTHRIL_ORE, 3);
  addSecret('sec_chrono_vault', 81, 1018, 98, 1034, 'Chrono Star Vault', 280);
  addEnemy('e_te_j1', 'jelly', 54, 1022, 34, 74);
  addEnemy('e_te_g3', 'crystal', 66, 1034, 48, 78);
  addSign(72, 1034, 'ECHO', 'PORTAL');

  // Endgame Mini-Boss #7: CHRONO PHANTOM Horizon Well (rows 1048..1064)
  addShaft(72, 77, 1034, 1064, 74);
  carve(10, 1048, 96, 1064);
  platform(22, 36, 1058, T.WOOD_PLAT);
  platform(62, 76, 1058, T.WOOD_PLAT);
  addBoostRing(48, 1055, 0, -520, '#ca9eff');
  addCampfire(16, 1064);
  addOreCluster(24, 1064, T.MYTHRIL_ORE, 4);
  addOreCluster(82, 1064, T.MYTHRIL_ORE, 3);
  addCrate('cr_te1', 36, 1064, 'pot');
  addEnemy('mb_chrono_phantom', 'chrono_phantom', 48, 1054, 20, 82);

  // ==================== 13. THE INNER CORE (Rows 1072..1219, 13,500m..15,000m) ====================
  // Brand-new Sovereign Gate Sanctum (cp_sovereign at ~14,000m!)
  addShaft(50, 55, 1064, 1112, 52);
  carve(10, 1100, 98, 1112);
  addCP('cp_sovereign', 52, 1112, 'Sovereign Sanctum', 14008);
  addAnvil('anvil_core', 38, 1112);
  addSpring(42, 46, 1112, '#ffbe3b');
  addShrine('sh_sovereign', 62, 1112, 'HEART SHRINE', '#ffe066');
  addSign(58, 1112, '14000m', 'SOVEREIGN');
  addLore('lore_10', 68, 1112);
  addOreCluster(78, 1112, T.MYTHRIL_ORE, 3);
  addProp('lantern', 36, 1111);
  addProp('lantern', 64, 1111);
  addEnemy('e_core_imp', 'ember_imp', 78, 1105, 66, 94);

  // SECRET: Pre-Core Royal Treasury on West Edge
  fill(28, 1100, 28, 1112, T.BREAK_ROCK);
  addChest('ch_core_secret', 16, 1112, 'treasure', 1000, 'Royal Core Vault');
  addOreCluster(21, 1112, T.MYTHRIL_ORE, 3);
  addSecret('sec_core_vault', 10, 1100, 27, 1112, 'Core Royal Treasury', 350);

  // Grand Chute down to the 15,000m Colossal Inner Core Arena!
  addShaft(50, 56, 1112, 1176, 53);

  // Colossal Inner Core Arena (rows 1168..1192, cols 14..94, CORE_ROW = 1190 = 15,000m!)
  carve(14, 1168, 94, CORE_ROW + 2);
  fill(14, CORE_ROW + 2, 94, CORE_ROW + 6, T.CORE_STONE);
  fill(14, CORE_ROW + 2, 18, CORE_ROW + 2, T.LAVA);
  fill(90, CORE_ROW + 2, 94, CORE_ROW + 2, T.LAVA);
  fill(19, CORE_ROW + 1, 19, CORE_ROW + 1, T.OBSIDIAN);
  fill(89, CORE_ROW + 1, 89, CORE_ROW + 1, T.OBSIDIAN);

  platform(24, 36, 1184, T.WOOD_PLAT);
  platform(46, 62, 1182, T.WOOD_PLAT);
  platform(72, 84, 1184, T.WOOD_PLAT);
  platform(34, 46, 1178, T.WOOD_PLAT);
  platform(62, 74, 1178, T.WOOD_PLAT);
  addMovePlat('mp_core', 48, 1177, 38, 64, 102, 112);
  addBoostRing(30, 1175, 420, -420, '#ffae33');
  addBoostRing(78, 1175, -420, -420, '#ffae33');
  addMush(22, CORE_ROW + 1, -940, '#ffbe3b');
  addMush(86, CORE_ROW + 1, -940, '#ffbe3b');
  addProp('lantern', 22, CORE_ROW + 1);
  addProp('lantern', 86, CORE_ROW + 1);
  addItem('rel_heart', 'relic', 26, 1183, 1, 'heart');
  addItem('rel_nova_ring', 'relic', 82, 1183, 1, 'nova_ring');
  addItem('core_heart_l', 'heart', 32, 1183, 50);
  addItem('core_heart_r', 'heart', 76, 1183, 50);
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
    boostRings,
    laserGates,
    shrines,
    sealGateTiles,
    sealGateLadderCol,
    coreShardSpot: { x: 54.5 * TILE, y: (CORE_ROW + 0.2) * TILE },
    arenaBounds: { minX: 19 * TILE, maxX: 89 * TILE, minY: 1168 * TILE, maxY: (CORE_ROW + 3) * TILE },
  };
}
