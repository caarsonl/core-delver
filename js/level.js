import { T, TILE, WORLD_COLS, WORLD_ROWS, SURFACE_ROW, CORE_ROW } from './config.js?v=13';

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

  // Fill strata rock defaults across all 8 massive biomes (420 rows = 6,371m!)
  for (let r = 0; r < WORLD_ROWS; r++) {
    let base = T.AIR;
    if (r >= SURFACE_ROW && r < 16) base = T.DIRT;
    else if (r >= 16 && r < 83) base = T.STONE;
    else if (r >= 83 && r < 137) base = T.LIMESTONE;
    else if (r >= 137 && r < 191) base = T.FUNGAL_ROCK;
    else if (r >= 191 && r < 249) base = T.CRYSTAL_ROCK;
    else if (r >= 249 && r < 303) base = T.CATACOMB_BRICK;
    else if (r >= 303 && r < 359) base = T.BASALT;
    else if (r >= 359) base = T.CORE_STONE;
    for (let c = 0; c < WORLD_COLS; c++) {
      let t = base;
      const wv = ((c * 7 + r * 3) % 3);
      if (r >= 15 && r <= 19 && r <= 15 + wv) t = T.DIRT;
      else if (r >= 81 && r <= 85 && r >= 82 + wv) t = T.LIMESTONE;
      else if (r >= 135 && r <= 139 && r >= 136 + wv) t = T.FUNGAL_ROCK;
      else if (r >= 189 && r <= 193 && r >= 190 + wv) t = T.CRYSTAL_ROCK;
      else if (r >= 247 && r <= 251 && r >= 248 + wv) t = T.CATACOMB_BRICK;
      else if (r >= 301 && r <= 305 && r >= 302 + wv) t = T.BASALT;
      else if (r >= 357 && r <= 361 && r >= 358 + wv) t = T.OBSIDIAN;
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

  // ==================== 1. SURFACE CAMP (Rows 0..34, 0m..399m) ====================
  carve(3, 0, WORLD_COLS - 4, SURFACE_ROW - 1);
  for (let c = 3; c < WORLD_COLS - 3; c++) set(c, SURFACE_ROW, T.GRASS);

  // Western cliff hill -> Relic #1: Brass Compass
  fill(4, 7, 16, 9, T.DIRT);
  platform(4, 16, 7, T.GRASS);
  platform(17, 20, 9, T.WOOD_PLAT);
  addItem('rel_compass', 'relic', 8, 6, 1, 'compass');
  addItem('surf_gem_w', 'gem', 12, 6, 25);

  // Eastern ridge -> Relic #2: Miner Token
  fill(76, 8, 92, 9, T.STONE);
  platform(76, 92, 8, T.GRASS);
  platform(72, 75, 9, T.WOOD_PLAT);
  addItem('rel_pick_charm', 'relic', 84, 7, 1, 'pick_charm');
  addItem('surf_heart_e', 'heart', 88, 7, 30);

  // Camp layout centered near col 44
  addProp('tent', 31, 9);
  addCampfire(34, 9);
  addNPC('barnaby', 36, 9, 1);
  addAnvil('anvil_surface', 39, 9);
  addCP('surface_camp', 44, 9, 'Surface Camp', 0);
  addProp('sign_down', 49, 9);
  addProp('headframe', 54, 9);
  addGoldTrail([[46, 9], [48, 9], [52, 9]]);
  for (let fc = 22; fc <= 70; fc += 6) {
    if (fc >= 30 && fc <= 57) continue;
    flowers.push({ x: (fc + 0.5) * TILE, y: 10 * TILE, col: fc % 4 === 0 ? '#ffe066' : fc % 3 === 0 ? '#ff8fb1' : '#fff5f8' });
  }

  // Entry Shaft down to First Sub-Level (rows 10..26)
  addShaft(52, 57, 10, 26, 54);
  addProp('lantern', 53, 14);
  addProp('lantern', 56, 20);
  addGoldTrail([[53, 13], [56, 17], [53, 22]]);

  // Surface Sub-Level Hall (rows 20..26, col 20..88)
  carve(20, 20, 88, 26);
  platform(26, 38, 24, T.WOOD_PLAT);
  platform(42, 50, 23, T.WOOD_PLAT);
  platform(62, 76, 24, T.WOOD_PLAT);
  addProp('lantern', 32, 23);
  addProp('lantern', 68, 23);
  addProp('lantern', 82, 25);
  addLore('lore_1', 45, 22);
  addCrate('cr_s1', 48, 26, 'crate');
  addCrate('cr_s2', 66, 23, 'pot');
  addCrate('cr_s3', 80, 26, 'crate');
  addCrate('cr_s4', 50, 26, 'pot');
  addOreCluster(59, 26, T.COPPER_ORE, 2);
  addOreCluster(72, 26, T.GOLD_ORE, 2);
  addOreCluster(84, 26, T.COPPER_ORE, 2);
  // Breakable dirt wall hides Drill weapon chest on West!
  fill(28, 20, 28, 26, T.BREAK_DIRT);
  addChest('chest_drill', 23, 26, 'weapon', 'drill', 'Pneumatic Drill');
  addItem('sub_gem_w', 'gem', 25, 26, 35);
  addEnemy('e_s_mole1', 'mole', 36, 26, 30, 48);
  addEnemy('e_s_beetle1', 'beetle', 65, 26, 58, 76);
  addEnemy('e_s_bat1', 'bat', 70, 21, 60, 82);
  addDrip(44, 20, '#78b8d6');
  addDrip(74, 20, '#78b8d6');

  // ==================== 2. UPPER CAVERNS (Rows 35..82, 400m..1,199m) ====================
  addShaft(76, 81, 26, 44, 78);
  // Great Roots Hall (rows 38..44, col 14..94)
  carve(14, 38, 94, 44);
  fill(32, 38, 34, 40, T.BRICK);
  fill(60, 38, 62, 40, T.BRICK);
  platform(18, 30, 42, T.WOOD_PLAT);
  platform(40, 56, 41, T.WOOD_PLAT);
  platform(66, 84, 41, T.WOOD_PLAT);
  addCP('cp_caverns', 52, 44, 'Upper Caverns', 490);
  addNPC('vera', 56, 44, -1);
  addSign(58, 44, '400m', 'CAVERNS');
  addProp('lantern', 24, 41);
  addProp('lantern', 46, 40);
  addProp('lantern', 70, 40);
  addOreCluster(16, 44, T.COPPER_ORE, 2);
  addOreCluster(88, 44, T.GOLD_ORE, 2);
  addCrate('cr_c1', 22, 44);
  addCrate('cr_c2', 74, 40, 'pot');
  addMush(36, 44, -840, '#e65573');
  addEnemy('e_c_mole1', 'mole', 26, 44, 16, 40);
  addEnemy('e_c_beetle1', 'beetle', 44, 44, 34, 58);
  addEnemy('e_c_spider1', 'spider', 66, 40, 63, 76);
  addEnemy('e_c_bat1', 'bat', 48, 39, 36, 62);
  addEnemy('e_c_mole2', 'mole', 68, 44, 60, 82);

  // Twin side descents -> West Fossil Wing & East Blaster Wing (rows 52..58)
  addShaft(20, 25, 44, 58, 22);
  addShaft(82, 87, 44, 58, 84);
  carve(8, 52, 98, 58);
  fill(17, 52, 17, 58, T.BREAK_ROCK);
  addItem('rel_ammonite', 'relic', 11, 57, 1, 'ammonite');
  addChest('ch_hp_cav', 13, 58, 'heart_vessel', 25, 'Heart Vessel (+25 HP)');
  addLore('lore_2', 36, 55);
  platform(32, 44, 56, T.WOOD_PLAT);
  platform(58, 72, 55, T.WOOD_PLAT);
  addCrumble(47, 53, 56);
  fill(46, 58, 54, 58, T.SPIKE);
  addChest('ch_blaster', 91, 58, 'weapon', 'blaster', 'Crystal Blaster');
  addAnvil('anvil_cav', 94, 58);
  addProp('lantern', 40, 55);
  addProp('lantern', 64, 54);
  addProp('lantern', 92, 57);
  addEnemy('e_c_mole3', 'mole', 30, 58, 24, 42);
  addEnemy('e_c_spider2', 'spider', 38, 53, 30, 46);
  addEnemy('e_c_bat2', 'bat', 54, 53, 44, 66);
  addEnemy('e_c_beetle2', 'beetle', 68, 58, 58, 82);
  addOreCluster(62, 58, T.GOLD_ORE, 2);

  // Lower Caverns Boss Hall -> Mini-Boss #1: IRON MOLE KING + optional 0-kill Amber Sigil Shrine!
  addShaft(46, 51, 58, 76, 48);
  carve(10, 68, 96, 76);
  fill(20, 68, 20, 76, T.BREAK_DIRT); // Secret side shrine for peaceful 0-kill Amber Sigil!
  addItem('sig_amber_alt', 'sigil', 14, 75, 1, 'amber');
  addItem('rel_lantern', 'relic', 12, 71, 1, 'lantern');
  platform(11, 17, 72, T.WOOD_PLAT);
  platform(30, 44, 72, T.WOOD_PLAT);
  platform(60, 74, 72, T.WOOD_PLAT);
  addProp('lantern', 38, 71);
  addProp('lantern', 66, 71);
  addProp('lantern', 88, 75);
  addMush(25, 76, -860, '#f4b93b');
  addMush(84, 76, -860, '#f4b93b');
  addCrate('cr_c3', 34, 71, 'pot');
  addEnemy('mb_mole_king', 'mole_king', 68, 76, 30, 90);
  addDrip(42, 68, '#78b8d6');

  // ==================== 3. SUNKEN AQUIFER (Rows 83..136, 1,200m..2,099m) ====================
  addShaft(78, 83, 76, 96, 80);
  carve(12, 88, 96, 96);
  fill(24, 96, 42, 96, T.WATER_TOP);
  fill(58, 96, 72, 96, T.WATER_TOP);
  platform(26, 40, 93, T.WOOD_PLAT);
  platform(60, 70, 93, T.WOOD_PLAT);
  addCP('cp_aquifer', 50, 96, 'Sunken Aquifer', 1350);
  addNPC('kael', 54, 96, -1);
  addSign(56, 96, '1200m', 'AQUIFER');
  addProp('lantern', 18, 95);
  addProp('crystal_lg', 46, 96);
  addProp('crystal_lg', 76, 96);
  addLore('lore_3', 32, 92);
  addOreCluster(14, 96, T.COPPER_ORE, 2);
  addOreCluster(88, 96, T.GOLD_ORE, 2);
  addCrate('cr_a1', 64, 92, 'pot');
  addEnemy('e_a_slime1', 'slime', 46, 96, 42, 58);
  addEnemy('e_a_crab1', 'crab', 28, 96, 18, 42);
  addEnemy('e_a_jelly1', 'jelly', 68, 91, 54, 84);
  addDrip(30, 88, '#63e2ff', 1.8);
  addDrip(66, 88, '#63e2ff', 2.1);

  // Twin Flooded Halls (rows 106..114) -> Coral Lance weapon!
  addShaft(22, 27, 96, 114, 24);
  carve(8, 106, 98, 114);
  fill(32, 113, 78, 114, T.WATER_TOP);
  addMovePlat('mp_aq1', 38, 111, 34, 52, 80, 104);
  addMovePlat('mp_aq2', 62, 110, 56, 74, 88, 104);
  platform(12, 20, 111, T.WOOD_PLAT);
  platform(82, 94, 111, T.WOOD_PLAT);
  addChest('ch_lance', 88, 111, 'weapon', 'lance', 'Coral Lance');
  addItem('rel_conch', 'relic', 14, 110, 1, 'conch');
  addItem('rel_pearl', 'relic', 56, 108, 1, 'pearl');
  addLore('lore_4', 86, 114);
  addOreCluster(12, 114, T.GOLD_ORE, 2);
  addOreCluster(93, 114, T.GEM_ORE, 2);
  addEnemy('e_a_crab2', 'crab', 26, 114, 12, 34);
  addEnemy('e_a_jelly2', 'jelly', 54, 108, 36, 76);

  // Tidal Basin -> Mini-Boss #2: TIDE LEVIATHAN + Tide Sigil Shrine!
  addShaft(86, 91, 114, 132, 88);
  carve(10, 124, 96, 132);
  fill(18, 124, 18, 132, T.BREAK_ROCK);
  addItem('sig_tide_alt', 'sigil', 13, 131, 1, 'tide');
  addChest('ch_hp_aq', 15, 132, 'heart_vessel', 25, 'Heart Vessel (+25 HP)');
  fill(34, 132, 54, 132, T.WATER_TOP);
  platform(26, 36, 128, T.WOOD_PLAT);
  platform(52, 66, 128, T.WOOD_PLAT);
  addProp('crystal_lg', 32, 132);
  addProp('crystal_lg', 70, 132);
  addMush(22, 132, -880, '#45e6d3');
  addEnemy('mb_tide_slime', 'tide_slime', 68, 132, 26, 90);
  addDrip(48, 124, '#63e2ff', 1.6);

  // ==================== 4. FUNGAL UNDERGROWTH (Rows 137..190, 2,100m..2,999m) ====================
  addShaft(30, 35, 132, 150, 32);
  carve(12, 142, 96, 150);
  platform(20, 30, 147, T.WOOD_PLAT);
  platform(42, 56, 146, T.WOOD_PLAT);
  platform(68, 84, 146, T.WOOD_PLAT);
  addCP('cp_fungal', 48, 150, 'Fungal Undergrowth', 2250);
  addNPC('pip', 52, 150, -1);
  addSign(54, 150, '2100m', 'FUNGAL');
  addMush(18, 150, -900, '#c978ff');
  addMush(40, 150, -900, '#57f2b9');
  addMush(64, 150, -900, '#c978ff');
  addMush(88, 150, -900, '#57f2b9');
  addProp('lantern', 46, 145);
  addProp('lantern', 74, 145);
  addCrate('cr_f1', 24, 146, 'pot');
  addOreCluster(14, 150, T.GEM_ORE, 2);
  addEnemy('e_f_shroom1', 'shroom', 60, 150, 50, 76);
  addEnemy('e_f_spider1', 'spider', 76, 144, 62, 90);

  // Mycelium Maze (rows 158..168) -> Spore Staff weapon!
  addShaft(78, 83, 150, 168, 80);
  carve(8, 158, 98, 168);
  platform(12, 24, 164, T.WOOD_PLAT);
  addCrumble(26, 36, 164);
  platform(38, 48, 163, T.WOOD_PLAT);
  addCrumble(50, 58, 163);
  platform(60, 74, 164, T.WOOD_PLAT);
  addMush(22, 168, -940, '#c978ff');
  addMush(44, 168, -940, '#57f2b9');
  addMush(66, 168, -940, '#c978ff');
  addChest('ch_spore', 16, 164, 'weapon', 'spore', 'Spore Staff');
  addItem('rel_spore_orb', 'relic', 43, 162, 1, 'spore_orb');
  addLore('lore_5', 66, 163);
  addAnvil('anvil_fungal', 90, 168);
  addProp('lantern', 18, 163);
  addProp('lantern', 88, 167);
  addEnemy('e_f_shroom2', 'shroom', 32, 168, 14, 48);
  addEnemy('e_f_spider2', 'spider', 56, 160, 42, 74);

  // Deep Spore Pit (rows 176..184)
  addShaft(16, 21, 168, 184, 18);
  carve(10, 176, 94, 184);
  platform(26, 40, 181, T.WOOD_PLAT);
  platform(56, 70, 180, T.WOOD_PLAT);
  addItem('rel_amber_bug', 'relic', 88, 183, 1, 'amber_bug');
  addChest('ch_hp_fun', 62, 180, 'heart_vessel', 25, 'Heart Vessel (+25 HP)');
  addOreCluster(46, 184, T.GEM_ORE, 3);
  addCrate('cr_f2', 32, 180);
  addCrate('cr_f3', 82, 184, 'pot');
  addEnemy('e_f_shroom3', 'shroom', 50, 184, 30, 70);
  addEnemy('e_f_sal1', 'salamander', 78, 184, 62, 92);

  // ==================== 5. CRYSTAL GROTTO (Rows 191..248, 3,000m..3,949m) ====================
  addShaft(50, 55, 184, 204, 52);
  carve(12, 196, 96, 204);
  platform(18, 32, 201, T.WOOD_PLAT);
  platform(42, 60, 200, T.WOOD_PLAT);
  platform(68, 86, 201, T.WOOD_PLAT);
  addCP('cp_crystal', 52, 204, 'Crystal Grotto', 3120);
  addNPC('orin', 56, 204, -1);
  addSign(58, 204, '3000m', 'GROTTO');
  addProp('crystal_lg', 22, 204);
  addProp('crystal_lg', 44, 204);
  addProp('crystal_lg', 76, 204);
  addLore('lore_6', 25, 200);
  addOreCluster(14, 204, T.GEM_ORE, 3);
  addEnemy('e_cr_g1', 'crystal', 74, 204, 64, 90);
  addEnemy('e_cr_w1', 'wisp', 38, 198, 20, 58);

  // Prism Split Cavern (rows 214..222) -> Frost-Crystal Blade!
  addShaft(20, 25, 204, 222, 22);
  carve(8, 214, 98, 222);
  addMovePlat('mp_cr1', 36, 219, 30, 48, 88, 96);
  addMovePlat('mp_cr2', 62, 218, 56, 76, 96, 96);
  platform(82, 95, 218, T.WOOD_PLAT);
  addChest('ch_blade', 88, 218, 'weapon', 'blade', 'Frost-Crystal Blade');
  addItem('rel_geode', 'relic', 12, 221, 1, 'geode');
  addItem('rel_prism', 'relic', 52, 216, 1, 'prism');
  addOreCluster(92, 222, T.GEM_ORE, 2);
  addCrate('cr_cr1', 28, 222);
  addEnemy('e_cr_g2', 'crystal', 44, 222, 28, 58);
  addEnemy('e_cr_w2', 'wisp', 66, 215, 48, 84);
  addEnemy('e_cr_g3', 'crystal', 72, 222, 60, 86);

  // Warden Sanctum -> Mini-Boss #3: QUARTZ WARDEN + Prism Sigil Shrine!
  addShaft(80, 85, 222, 242, 82);
  carve(10, 232, 96, 242);
  fill(20, 232, 20, 242, T.BREAK_ROCK);
  addItem('sig_prism_alt', 'sigil', 14, 241, 1, 'prism');
  addMush(26, 242, -900, '#5adfff');
  addMush(88, 242, -900, '#5adfff');
  platform(32, 46, 237, T.WOOD_PLAT);
  platform(58, 72, 237, T.WOOD_PLAT);
  addProp('crystal_lg', 38, 242);
  addProp('crystal_lg', 68, 242);
  addEnemy('mb_quartz_warden', 'quartz_warden', 58, 242, 28, 90);

  // ==================== 6. FORGOTTEN CATACOMBS (Rows 249..302, 3,950m..4,849m) ====================
  addShaft(46, 51, 242, 262, 48);
  carve(12, 254, 96, 262);
  platform(22, 38, 259, T.WOOD_PLAT);
  platform(62, 78, 259, T.WOOD_PLAT);
  addCP('cp_catacombs', 50, 262, 'Forgotten Catacombs', 4020);
  addNPC('sol', 54, 262, -1);
  addSign(56, 262, '3950m', 'CATACOMBS');
  addProp('lantern', 26, 258);
  addProp('lantern', 52, 261);
  addProp('lantern', 72, 258);
  addLore('lore_7', 30, 258);
  addOreCluster(14, 262, T.MYTHRIL_ORE, 2);
  addOreCluster(88, 262, T.MYTHRIL_ORE, 2);
  addCrate('cr_cat1', 66, 258, 'pot');
  addEnemy('e_cat_sk1', 'skeleton', 74, 262, 60, 90);
  addEnemy('e_cat_sk2', 'skeleton', 32, 262, 16, 44);

  // Trial Gauntlet (rows 270..278) -> Rune Railgun!
  addShaft(18, 23, 262, 278, 20);
  carve(8, 270, 98, 278);
  fill(28, 278, 76, 278, T.SPIKE);
  addCrumble(30, 38, 275);
  addMovePlat('mp_cat1', 42, 275, 40, 56, 98, 96);
  addCrumble(60, 68, 275);
  addMovePlat('mp_cat2', 70, 274, 69, 80, 102, 88);
  platform(82, 95, 275, T.WOOD_PLAT);
  addChest('ch_rail', 88, 275, 'weapon', 'rail', 'Rune Railgun');
  addItem('rel_scarab', 'relic', 48, 273, 1, 'scarab');
  addItem('rel_tablet_gold', 'relic', 92, 274, 1, 'tablet_gold');
  addLore('lore_8', 12, 277);
  addEnemy('e_cat_w1', 'wisp', 46, 271, 28, 78);

  // Royal Crypt (rows 288..296)
  addShaft(86, 91, 278, 296, 88);
  carve(12, 288, 96, 296);
  addAnvil('anvil_cat', 26, 296);
  addChest('ch_hp_cat', 18, 296, 'heart_vessel', 25, 'Heart Vessel (+25 HP)');
  platform(34, 48, 292, T.WOOD_PLAT);
  platform(58, 72, 292, T.WOOD_PLAT);
  addProp('lantern', 24, 295);
  addProp('lantern', 50, 295);
  addProp('lantern', 76, 295);
  addOreCluster(40, 296, T.MYTHRIL_ORE, 3);
  addEnemy('e_cat_sk3', 'skeleton', 52, 296, 32, 76);
  addEnemy('e_cat_g2', 'crystal', 70, 296, 56, 84);

  // ==================== 7. VOLCANIC MANTLE (Rows 303..358, 4,850m..5,799m) ====================
  addShaft(46, 51, 296, 316, 48);
  carve(12, 308, 96, 316);
  platform(20, 36, 313, T.WOOD_PLAT);
  platform(62, 80, 313, T.WOOD_PLAT);
  addCP('cp_mantle', 50, 316, 'Volcanic Mantle', 4940);
  addSign(54, 316, '4850m', 'MANTLE');
  addProp('lantern', 50, 315);
  addLore('lore_9', 26, 312);
  addOreCluster(14, 316, T.MYTHRIL_ORE, 2);
  addEnemy('e_m_slime1', 'slime', 66, 316, 56, 86);
  addEnemy('e_m_imp1', 'ember_imp', 32, 311, 18, 52);

  // Great Magma Crossing (rows 324..334) -> Magma Cannon!
  addShaft(78, 83, 316, 334, 80);
  carve(8, 324, 98, 334);
  fill(16, 334, 84, 334, T.LAVA);
  fill(18, 331, 24, 333, T.OBSIDIAN);
  fill(34, 330, 41, 333, T.OBSIDIAN);
  fill(52, 331, 60, 333, T.OBSIDIAN);
  fill(70, 330, 77, 333, T.OBSIDIAN);
  addCrumble(26, 32, 331);
  addMovePlat('mp_man1', 44, 330, 42, 50, 88, 92);
  addCrumble(62, 68, 331);
  platform(9, 15, 329, T.WOOD_PLAT);
  platform(86, 95, 329, T.WOOD_PLAT);
  addChest('ch_cannon', 90, 329, 'weapon', 'cannon', 'Magma Cannon');
  addItem('rel_crown', 'relic', 11, 328, 1, 'crown');
  addItem('rel_ember', 'relic', 56, 329, 1, 'ember');
  addMush(21, 330, -900, '#ff8a2b');
  addMush(73, 329, -900, '#ff8a2b');
  addEnemy('e_m_sal2', 'salamander', 37, 329, 34, 41);
  addEnemy('e_m_imp2', 'ember_imp', 56, 325, 22, 80);

  // Drake Caldera -> Mini-Boss #4: MAGMA DRAKE + Ember Sigil Shrine!
  addShaft(10, 15, 334, 352, 12);
  carve(8, 342, 96, 352);
  fill(84, 342, 84, 352, T.BREAK_ROCK);
  addItem('sig_ember_alt', 'sigil', 90, 351, 1, 'ember');
  platform(26, 40, 348, T.WOOD_PLAT);
  platform(58, 72, 348, T.WOOD_PLAT);
  addMush(20, 352, -920, '#ff8a2b');
  addMush(78, 352, -920, '#ff8a2b');
  addProp('lantern', 30, 351);
  addProp('lantern', 70, 351);
  addEnemy('mb_magma_drake', 'magma_drake', 56, 352, 22, 80);
  addDrip(44, 342, '#ff8a2b', 1.7);

  // ==================== 8. THE INNER CORE (Rows 359..420, 5,800m..6,371m) ====================
  addShaft(50, 55, 352, 372, 52);
  carve(14, 364, 92, 372);
  addCP('cp_preboss', 52, 372, 'Inner Core Gate', 5880);
  addAnvil('anvil_core', 38, 372);
  addSign(58, 372, '5800m', 'INNER CORE');
  addLore('lore_10', 66, 372);
  addOreCluster(16, 372, T.MYTHRIL_ORE, 3);
  addProp('lantern', 36, 371);
  addProp('lantern', 64, 371);
  addEnemy('e_core_imp', 'ember_imp', 26, 366, 18, 44);

  // Grand Chute down to the Colossal Molten Core Arena (sealed by the 4-Sigil Gate!)
  addShaft(50, 56, 372, 386, 53);
  for (let c = 50; c <= 56; c++) {
    sealGateTiles.push({ c, r: 375 });
  }

  // Colossal Inner Core Arena (rows 382..398, col 14..94)
  carve(14, 382, 94, CORE_ROW + 2);
  fill(14, CORE_ROW + 2, 94, CORE_ROW + 6, T.CORE_STONE);
  fill(14, CORE_ROW + 2, 18, CORE_ROW + 2, T.LAVA);
  fill(90, CORE_ROW + 2, 94, CORE_ROW + 2, T.LAVA);
  fill(19, CORE_ROW + 1, 19, CORE_ROW + 1, T.OBSIDIAN);
  fill(89, CORE_ROW + 1, 89, CORE_ROW + 1, T.OBSIDIAN);

  platform(24, 36, 392, T.WOOD_PLAT);
  platform(46, 62, 390, T.WOOD_PLAT);
  platform(72, 84, 392, T.WOOD_PLAT);
  platform(34, 46, 386, T.WOOD_PLAT);
  platform(62, 74, 386, T.WOOD_PLAT);
  addMovePlat('mp_core', 48, 385, 38, 64, 102, 112);
  addMush(22, CORE_ROW + 1, -940, '#ffbe3b');
  addMush(86, CORE_ROW + 1, -940, '#ffbe3b');
  addProp('lantern', 22, CORE_ROW + 1);
  addProp('lantern', 86, CORE_ROW + 1);
  addItem('rel_heart', 'relic', 26, 391, 1, 'heart');
  addItem('rel_nova_ring', 'relic', 82, 391, 1, 'nova_ring');
  addItem('core_heart_l', 'heart', 32, 391, 50);
  addItem('core_heart_r', 'heart', 76, 391, 50);
  addCrate('cr_core1', 28, CORE_ROW + 1, 'pot');
  addCrate('cr_core2', 80, CORE_ROW + 1, 'crate');
  addEnemy('boss_core_golem', 'core_golem', 68, CORE_ROW + 1, 20, 88);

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

  const butterflies = Array.from({ length: 8 }, (_, i) => ({
    x: (22 + i * 7) * TILE,
    y: (6.2 + (i % 3) * 0.9) * TILE,
    baseY: (6.2 + (i % 3) * 0.9) * TILE,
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
    sealGateTiles,
    coreShardSpot: { x: 54.5 * TILE, y: (CORE_ROW + 0.2) * TILE },
    arenaBounds: { minX: 19 * TILE, maxX: 89 * TILE, minY: 382 * TILE, maxY: (CORE_ROW + 3) * TILE },
  };
}
