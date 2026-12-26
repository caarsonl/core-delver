import { T, TILE, WORLD_COLS, WORLD_ROWS, SURFACE_ROW, CORE_ROW } from './config.js?v=9';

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

  // Fill strata rock defaults
  for (let r = 0; r < WORLD_ROWS; r++) {
    let base = T.AIR;
    if (r >= SURFACE_ROW && r < 14) base = T.DIRT;
    else if (r >= 14 && r < 62) base = T.STONE;
    else if (r >= 62 && r < 98) base = T.CRYSTAL_ROCK;
    else if (r >= 98 && r < 136) base = T.BASALT;
    else if (r >= 136) base = T.CORE_STONE;
    for (let c = 0; c < WORLD_COLS; c++) {
      // Smooth organic transition from topsoil into stone
      let t = base;
      if (r >= 14 && r <= 18) {
        const wave = ((c * 7) % 3) + 14;
        if (r <= wave) t = T.DIRT;
      }
      if (r >= 60 && r <= 65) {
        const wave = ((c * 5) % 3) + 61;
        if (r >= wave) t = T.CRYSTAL_ROCK;
      }
      if (r >= 96 && r <= 101) {
        const wave = ((c * 5) % 3) + 97;
        if (r >= wave) t = T.BASALT;
      }
      if (r >= 134 && r <= 139) {
        const wave = ((c * 3) % 3) + 135;
        if (r >= wave) t = T.OBSIDIAN;
      }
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
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) set(c, r, T.AIR);
    }
  };
  const fill = (c0, r0, c1, r1, t) => {
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) set(c, r, t);
    }
  };
  const platform = (c0, c1, r, t = T.WOOD_PLAT) => {
    for (let c = c0; c <= c1; c++) set(c, r, t);
  };
  const ladder = (c, r0, r1) => {
    for (let r = r0; r <= r1; r++) {
      if (get(c, r) === T.AIR || get(c, r) === T.WOOD_PLAT || get(c, r) === T.GRASS) {
        set(c, r, T.LADDER);
      }
    }
  };

  // Interactive object arrays
  const checkpoints = [];
  const anvils = [];
  const chests = [];
  const items = [];
  const enemies = [];
  const props = []; // decorative tents, timbers, lanterns, crystals, signs

  const addCheckpoint = (id, c, r, label) => {
    checkpoints.push({ id, x: (c + 0.5) * TILE, y: (r + 1) * TILE, label, active: id === 'surface_camp' });
  };
  const addAnvil = (id, c, r) => {
    anvils.push({ id, x: (c + 0.5) * TILE, y: (r + 1) * TILE });
  };
  const addChest = (id, c, r, rewardType, rewardId, label) => {
    chests.push({ id, x: (c + 0.5) * TILE, y: (r + 1) * TILE, rewardType, rewardId, label, opened: false });
  };
  const addItem = (id, kind, c, r, val = 1, relicId = null) => {
    items.push({ id, kind, x: (c + 0.5) * TILE, y: (r + 0.55) * TILE, val, relicId, collected: false, bob: Math.random() * 6.28 });
  };
  const addEnemy = (id, kind, c, r, minC, maxC) => {
    enemies.push({
      id,
      kind,
      x: (c + 0.5) * TILE,
      y: kind === 'bat' ? (r + 0.5) * TILE : (r + 1) * TILE,
      patrolMin: (minC + 0.5) * TILE,
      patrolMax: (maxC + 0.5) * TILE,
    });
  };
  const addProp = (kind, c, r) => {
    props.push({ kind, x: (c + 0.5) * TILE, y: (r + 1) * TILE });
  };
  const addGoldTrail = (pairs) => {
    pairs.forEach(([c, r], i) => addItem(`gold_tr_${c}_${r}_${i}`, 'gold', c, r, 10));
  };

  // ==================== 1. SURFACE CAMP (Rows 0..27) ====================
  carve(3, 0, WORLD_COLS - 4, SURFACE_ROW - 1);
  // Grass cap along surface
  for (let c = 3; c < WORLD_COLS - 3; c++) {
    set(c, SURFACE_ROW, T.GRASS);
  }
  // Scenic western cliff hill with Relic #1: Brass Compass
  fill(4, 7, 13, 9, T.DIRT);
  platform(4, 13, 7, T.GRASS);
  platform(14, 16, 9, T.WOOD_PLAT);
  addItem('relic_compass', 'relic', 8, 6, 1, 'compass');
  addItem('surf_gem_w', 'gem', 6, 6, 25);

  // Scenic eastern boulders
  fill(56, 8, 64, 9, T.STONE);
  platform(56, 64, 8, T.GRASS);
  addItem('surf_gold_e1', 'gold', 58, 7, 15);
  addItem('surf_gold_e2', 'gold', 61, 7, 15);
  addItem('surf_heart_e', 'heart', 63, 7, 30);

  // Camp props
  addProp('tent', 20, 9);
  addProp('headframe', 41, 9);
  addProp('sign_down', 36, 9);
  addAnvil('anvil_surface', 26, 9);
  addCheckpoint('surface_camp', 31, 9, 'Surface Camp');
  addGoldTrail([[33, 9], [35, 9], [39, 9]]);

  // Entry mine shaft down (col 39..44, rows 10..20)
  carve(39, 10, 44, 21);
  platform(39, 44, 10, T.WOOD_PLAT);
  platform(39, 44, 15, T.WOOD_PLAT);
  ladder(42, 10, 24);
  addProp('lantern', 40, 12);
  addProp('lantern', 43, 17);
  addGoldTrail([[40, 13], [43, 14], [40, 18], [43, 19]]);

  // First cavern hall (Surface Sub-level: rows 19..24)
  carve(19, 19, 63, 24);
  platform(29, 36, 22, T.WOOD_PLAT);
  platform(48, 56, 22, T.WOOD_PLAT);
  addProp('lantern', 27, 21);
  addProp('lantern', 49, 21);
  addProp('lantern', 60, 23);

  // Breakable dirt barrier hiding DRILL weapon chest on west side!
  fill(27, 19, 27, 24, T.BREAK_DIRT);
  addChest('chest_drill', 22, 24, 'weapon', 'drill', 'Pneumatic Drill');
  addItem('sub_gem_w', 'gem', 24, 24, 30);
  addItem('sub_gold_1', 'gold', 31, 21, 15);
  addItem('sub_gold_2', 'gold', 33, 21, 15);
  // Gold ore block right along path so player immediately sees breakable glowing ore!
  set(47, 24, T.GOLD_ORE);
  set(48, 24, T.GOLD_ORE);
  set(58, 24, T.GEM_ORE);

  // First enemies (friendly intro pace)
  addEnemy('e_surf_mole1', 'mole', 34, 24, 29, 41);
  addEnemy('e_surf_bat1', 'bat', 54, 20, 47, 60);

  // Shaft down into Upper Caverns (col 52..57, rows 24..34)
  carve(52, 24, 57, 34);
  platform(52, 57, 25, T.WOOD_PLAT);
  platform(52, 57, 29, T.WOOD_PLAT);
  ladder(55, 24, 36);
  addGoldTrail([[53, 27], [56, 28], [53, 31], [56, 32]]);

  // ==================== 2. UPPER CAVERNS (Rows 29..62) ====================
  // Great Roots Hall (rows 32..38, col 14..68)
  carve(14, 32, 68, 38);
  // Natural brick arch pillars decorative openings + wood bridges
  fill(28, 32, 30, 34, T.BRICK);
  fill(46, 32, 48, 34, T.BRICK);
  platform(18, 26, 36, T.WOOD_PLAT);
  platform(32, 44, 35, T.WOOD_PLAT);
  platform(50, 62, 35, T.WOOD_PLAT);
  addProp('lantern', 21, 35);
  addProp('lantern', 41, 37);
  addProp('lantern', 60, 34);
  addCheckpoint('cp_caverns', 40, 38, 'Upper Caverns');
  addItem('cav_gold_1', 'gold', 20, 35, 15);
  addItem('cav_gold_2', 'gold', 22, 35, 15);
  addItem('cav_gem_1', 'gem', 37, 34, 35);
  addItem('cav_heart_1', 'heart', 64, 38, 35);
  set(16, 37, T.GOLD_ORE);
  set(16, 38, T.GEM_ORE);
  set(66, 38, T.GOLD_ORE);
  addEnemy('e_cav_mole1', 'mole', 24, 38, 16, 34);
  addEnemy('e_cav_bat1', 'bat', 38, 33, 30, 50);
  addEnemy('e_cav_mole2', 'mole', 58, 38, 49, 65);

  // Two side descents from Great Roots Hall
  // West shaft -> Relic #2 Ammonite Fossil & Heart Vessel
  carve(17, 38, 21, 47);
  platform(17, 21, 39, T.WOOD_PLAT);
  ladder(19, 38, 47);
  carve(8, 43, 31, 49);
  fill(14, 44, 14, 49, T.BREAK_ROCK);
  addProp('lantern', 24, 45);
  addItem('relic_ammonite', 'relic', 10, 48, 1, 'ammonite');
  addChest('chest_hp_cav', 11, 48, 'heart_vessel', 20, 'Heart Vessel (+20 HP)');
  addEnemy('e_cav_mole_w', 'mole', 26, 49, 17, 30);
  addItem('cav_gem_w', 'gem', 28, 49, 40);

  // East shaft -> Crystal Blaster weapon & Anvil!
  carve(59, 38, 63, 47);
  platform(59, 63, 39, T.WOOD_PLAT);
  ladder(61, 38, 48);
  carve(46, 43, 74, 49);
  platform(48, 56, 47, T.WOOD_PLAT);
  addProp('lantern', 51, 46);
  addProp('lantern', 69, 48);
  addAnvil('anvil_caverns', 68, 49);
  addChest('chest_blaster', 51, 46, 'weapon', 'blaster', 'Crystal Blaster');
  addEnemy('e_cav_bat_e', 'bat', 54, 44, 47, 66);
  set(72, 48, T.GOLD_ORE);
  set(72, 49, T.GOLD_ORE);
  // Connecting corridor between west and east at row 46..48
  carve(31, 45, 46, 49);
  set(38, 49, T.SPIKE);
  set(39, 49, T.SPIKE);
  platform(36, 41, 46, T.WOOD_PLAT);
  addItem('cav_mid_gem', 'gem', 38, 45, 35);

  // Twin Shafts Chamber (rows 49..62)
  carve(27, 49, 31, 59);
  platform(27, 31, 50, T.WOOD_PLAT);
  ladder(29, 49, 58);

  carve(18, 54, 64, 60);
  platform(20, 26, 58, T.WOOD_PLAT);
  platform(34, 46, 57, T.WOOD_PLAT);
  platform(52, 60, 57, T.WOOD_PLAT);
  fill(22, 54, 22, 60, T.BREAK_DIRT);
  addItem('relic_lantern', 'relic', 19, 59, 1, 'lantern');
  addProp('lantern', 39, 56);
  addProp('lantern', 56, 56);
  set(38, 60, T.SPIKE);
  set(39, 60, T.SPIKE);
  set(40, 60, T.SPIKE);
  addItem('cav_bot_gold1', 'gold', 36, 56, 20);
  addItem('cav_bot_gold2', 'gold', 44, 56, 20);
  addEnemy('e_cav_bat2', 'bat', 36, 55, 28, 52);
  addEnemy('e_cav_mole3', 'mole', 56, 60, 44, 62);

  // Shaft down into Crystal Grotto (col 46..51, rows 60..69)
  carve(46, 60, 51, 69);
  platform(46, 51, 61, T.WOOD_PLAT);
  platform(46, 51, 65, T.WOOD_PLAT);
  ladder(49, 60, 70);
  addGoldTrail([[47, 63], [50, 64], [47, 67], [50, 68]]);

  // ==================== 3. CRYSTAL GROTTO (Rows 63..98) ====================
  // Azure Entry Vault (rows 66..72)
  carve(18, 66, 66, 72);
  platform(22, 30, 70, T.WOOD_PLAT);
  platform(36, 48, 69, T.WOOD_PLAT);
  platform(54, 62, 70, T.WOOD_PLAT);
  addProp('crystal_lg', 21, 72);
  addProp('crystal_lg', 35, 72);
  addProp('crystal_lg', 58, 72);
  addProp('lantern', 42, 68);
  addCheckpoint('cp_crystal', 42, 72, 'Crystal Grotto');
  addItem('cry_gem_1', 'gem', 26, 69, 45);
  addItem('cry_gem_2', 'gem', 58, 69, 45);
  set(20, 71, T.GEM_ORE);
  set(20, 72, T.GEM_ORE);
  set(64, 72, T.GEM_ORE);
  addEnemy('e_cry_bat1', 'bat', 30, 67, 20, 44);
  addEnemy('e_cry_golem1', 'crystal', 54, 72, 46, 64);

  // Descend to Split Crystal Cavern (rows 72..83)
  carve(23, 72, 27, 81);
  platform(23, 27, 73, T.WOOD_PLAT);
  ladder(25, 72, 82);
  carve(58, 72, 62, 81);
  platform(58, 62, 73, T.WOOD_PLAT);
  ladder(60, 72, 82);

  carve(6, 77, 76, 83);
  // Crystal barrier dividing west relic alcove
  fill(17, 77, 17, 83, T.BREAK_ROCK);
  addProp('crystal_lg', 10, 83);
  addProp('crystal_lg', 40, 83);
  addProp('crystal_lg', 72, 83);
  platform(29, 37, 80, T.WOOD_PLAT);
  platform(41, 49, 79, T.WOOD_PLAT);
  platform(65, 73, 80, T.WOOD_PLAT);
  addItem('relic_geode', 'relic', 11, 82, 1, 'geode');
  addItem('cry_gem_w', 'gem', 13, 82, 50);
  addChest('chest_blade', 69, 79, 'weapon', 'blade', 'Frost-Crystal Blade');
  addChest('chest_hp_cry', 33, 79, 'heart_vessel', 20, 'Heart Vessel (+20 HP)');
  addItem('cry_gold_m1', 'gold', 43, 78, 25);
  addItem('cry_gold_m2', 'gold', 47, 78, 25);
  addEnemy('e_cry_golem2', 'crystal', 34, 83, 22, 42);
  addEnemy('e_cry_golem3', 'crystal', 50, 83, 42, 60);
  addEnemy('e_cry_bat2', 'bat', 46, 78, 30, 56);

  // Deep Quartz Descent (rows 83..95)
  carve(38, 83, 43, 92);
  platform(38, 43, 84, T.WOOD_PLAT);
  ladder(41, 83, 94);
  carve(16, 88, 68, 95);
  platform(20, 30, 93, T.WOOD_PLAT);
  platform(35, 47, 92, T.WOOD_PLAT);
  platform(53, 64, 92, T.WOOD_PLAT);
  addProp('crystal_lg', 29, 95);
  addProp('crystal_lg', 52, 95);
  addProp('lantern', 24, 92);
  addAnvil('anvil_crystal', 24, 95);
  addItem('relic_prism', 'relic', 61, 91, 1, 'prism');
  addItem('cry_heart_2', 'heart', 41, 91, 40);
  set(18, 94, T.GEM_ORE);
  set(18, 95, T.GOLD_ORE);
  set(66, 94, T.GEM_ORE);
  set(66, 95, T.GEM_ORE);
  set(49, 95, T.SPIKE);
  set(50, 95, T.SPIKE);
  addEnemy('e_cry_bat3', 'bat', 30, 89, 18, 42);
  addEnemy('e_cry_golem4', 'crystal', 56, 95, 51, 66);

  // Chute down into Volcanic Mantle (col 31..36, rows 95..106)
  carve(31, 95, 36, 106);
  platform(31, 36, 96, T.WOOD_PLAT);
  platform(31, 36, 100, T.WOOD_PLAT);
  ladder(34, 95, 106);
  addGoldTrail([[32, 98], [35, 99], [32, 102], [35, 103]]);

  // ==================== 4. VOLCANIC MANTLE (Rows 99..136) ====================
  // Basalt Overlook (rows 102..108)
  carve(18, 102, 66, 108);
  platform(22, 32, 106, T.WOOD_PLAT);
  platform(42, 54, 106, T.WOOD_PLAT);
  addProp('lantern', 36, 107);
  addCheckpoint('cp_mantle', 36, 108, 'Volcanic Mantle');
  addItem('man_gold_1', 'gold', 25, 105, 30);
  addItem('man_gem_1', 'gem', 48, 105, 55);
  addEnemy('e_man_slime1', 'slime', 46, 108, 40, 58);
  addEnemy('e_man_sal1', 'salamander', 58, 108, 48, 64);

  // Descend to Magma Crossing (rows 108..120)
  carve(56, 108, 61, 117);
  platform(56, 61, 109, T.WOOD_PLAT);
  ladder(59, 108, 116);

  carve(8, 111, 74, 119);
  // Bubbling lava river across floor!
  fill(16, 119, 64, 119, T.LAVA);
  // Solid basalt/obsidian stepping islands above lava
  fill(18, 117, 23, 118, T.OBSIDIAN);
  fill(29, 116, 35, 118, T.OBSIDIAN);
  fill(41, 117, 46, 118, T.OBSIDIAN);
  fill(51, 116, 56, 118, T.OBSIDIAN);
  // High west relic shelf & east weapon shrine
  platform(9, 15, 114, T.WOOD_PLAT);
  platform(65, 72, 114, T.WOOD_PLAT);
  platform(23, 29, 114, T.WOOD_PLAT);
  platform(36, 41, 114, T.WOOD_PLAT);
  addItem('relic_crown', 'relic', 11, 113, 1, 'crown');
  addChest('chest_cannon', 69, 113, 'weapon', 'cannon', 'Magma Cannon');
  addProp('lantern', 68, 113);
  addProp('lantern', 12, 113);
  addItem('man_gem_m1', 'gem', 32, 115, 60);
  addItem('man_heart_m1', 'heart', 44, 116, 45);
  addEnemy('e_man_bat1', 'bat', 28, 112, 16, 46);
  addEnemy('e_man_slime2', 'slime', 32, 115, 29, 35);
  addEnemy('e_man_sal2', 'salamander', 53, 115, 51, 56);

  // Drop shaft to Obsidian Foundry (col 10..15, rows 119..132)
  carve(10, 119, 15, 132);
  platform(10, 15, 120, T.WOOD_PLAT);
  platform(10, 15, 125, T.WOOD_PLAT);
  ladder(13, 119, 132);

  // Obsidian Foundry (rows 124..133, col 15..66)
  carve(15, 125, 66, 133);
  platform(22, 32, 130, T.WOOD_PLAT);
  platform(36, 44, 129, T.WOOD_PLAT);
  platform(46, 54, 127, T.WOOD_PLAT);
  platform(55, 62, 129, T.WOOD_PLAT);
  addProp('lantern', 26, 132);
  addProp('lantern', 40, 132);
  addProp('lantern', 59, 128);
  addAnvil('anvil_mantle', 26, 133);
  addCheckpoint('cp_preboss', 40, 133, 'Core Gate');
  addItem('relic_ember', 'relic', 50, 126, 1, 'ember');
  addChest('chest_hp_man', 59, 128, 'heart_vessel', 20, 'Heart Vessel (+20 HP)');
  set(63, 132, T.GEM_ORE);
  set(63, 133, T.GEM_ORE);
  addEnemy('e_man_slime3', 'slime', 48, 133, 44, 58);
  addEnemy('e_man_sal3', 'salamander', 32, 133, 28, 39);

  // Grand Chute down to the Molten Core Arena! (col 39..45, rows 133..149)
  carve(39, 133, 45, 148);
  platform(39, 45, 134, T.WOOD_PLAT);
  platform(39, 45, 140, T.WOOD_PLAT);
  ladder(42, 133, 148);
  addGoldTrail([[40, 137], [44, 138], [40, 142], [44, 143]]);

  // ==================== 5. THE MOLTEN CORE ARENA (Rows 146..165) ====================
  carve(14, 146, 70, CORE_ROW + 2);
  // Solid core-stone floor across the boss arena
  fill(14, CORE_ROW + 2, 70, CORE_ROW + 6, T.CORE_STONE);
  // Decorative side lava moats with safe raised edges
  fill(14, CORE_ROW + 2, 16, CORE_ROW + 2, T.LAVA);
  fill(68, CORE_ROW + 2, 70, CORE_ROW + 2, T.LAVA);
  fill(17, CORE_ROW + 1, 17, CORE_ROW + 1, T.OBSIDIAN);
  fill(67, CORE_ROW + 1, 67, CORE_ROW + 1, T.OBSIDIAN);

  // Strategic arena combat platforms (for dodging shockwaves & firebeams!)
  platform(21, 29, 155, T.WOOD_PLAT);
  platform(37, 47, 153, T.WOOD_PLAT);
  platform(55, 63, 155, T.WOOD_PLAT);
  platform(28, 36, 150, T.WOOD_PLAT);
  platform(48, 56, 150, T.WOOD_PLAT);

  addProp('lantern', 20, CORE_ROW + 1);
  addProp('lantern', 64, CORE_ROW + 1);
  addItem('relic_heart', 'relic', 22, 154, 1, 'heart');
  addItem('core_heart_l', 'heart', 25, 154, 50);
  addItem('core_heart_r', 'heart', 59, 154, 50);
  addItem('core_gem_top', 'gem', 42, 152, 100);

  // BOSS: CORE GOLEM!
  addEnemy('boss_core_golem', 'core_golem', 56, CORE_ROW + 1, 19, 65);

  // ==================== FIX: RE-STAMP ALL 13 SHAFT LADDERS TO CHAMBER FLOORS ====================
  // Earlier carve() calls for lower chambers overwrote the lower half of shaft ladders with AIR.
  // Re-applying them AFTER all carving ensures every ladder runs unbroken down to the floor!
  const allLadders = [
    [42, 10, 24],  // Surface -> First Hall
    [55, 24, 38],  // First Hall -> Great Roots Hall
    [19, 38, 49],  // Great Roots -> West Alcove
    [61, 38, 49],  // Great Roots -> East Blaster/Anvil
    [29, 49, 60],  // West Corridor -> Twin Shafts
    [49, 60, 72],  // Twin Shafts -> Crystal Entry Vault
    [25, 72, 83],  // Crystal Vault -> Split Cavern West
    [60, 72, 83],  // Crystal Vault -> Split Cavern East
    [41, 83, 95],  // Split Cavern -> Deep Quartz Descent
    [34, 95, 108], // Quartz Descent -> Basalt Overlook
    [59, 108, 118],// Basalt Overlook -> Magma Crossing (island safe edge)
    [13, 119, 133],// Magma Crossing -> Obsidian Foundry
    [42, 133, CORE_ROW + 1], // Core Gate -> Molten Core Arena floor
  ];
  for (const [c, r0, r1] of allLadders) {
    for (let r = r0; r <= r1; r++) {
      if (get(c, r) === T.AIR || get(c, r) === T.WOOD_PLAT || get(c, r) === T.GRASS) {
        set(c, r, T.LADDER);
      }
    }
  }

  // ==================== 6. ADVENTURE 2.0 WORLD OBJECTS ====================
  const npcs = [
    { id: 'barnaby', x: 24.5 * TILE, y: 10 * TILE, facing: 1, talked: false },
    { id: 'vera', x: 44.5 * TILE, y: 39 * TILE, facing: -1, talked: false },
    { id: 'orin', x: 46.5 * TILE, y: 73 * TILE, facing: -1, talked: false },
  ];

  const loreTablets = [
    { id: 'lore_1', x: 35.5 * TILE, y: 22 * TILE, read: false },
    { id: 'lore_2', x: 55.5 * TILE, y: 35 * TILE, read: false },
    { id: 'lore_3', x: 25.5 * TILE, y: 70 * TILE, read: false },
    { id: 'lore_4', x: 24.5 * TILE, y: 106 * TILE, read: false },
    { id: 'lore_5', x: 49.5 * TILE, y: 127 * TILE, read: false },
  ];

  const crates = [
    { id: 'cr_1', c: 38, r: 24, kind: 'crate' },
    { id: 'cr_2', c: 50, r: 21, kind: 'pot' },
    { id: 'cr_3', c: 59, r: 24, kind: 'crate' },
    { id: 'cr_4', c: 21, r: 38, kind: 'crate' },
    { id: 'cr_5', c: 52, r: 34, kind: 'pot' },
    { id: 'cr_6', c: 66, r: 49, kind: 'crate' },
    { id: 'cr_7', c: 25, r: 60, kind: 'pot' },
    { id: 'cr_8', c: 28, r: 72, kind: 'crate' },
    { id: 'cr_9', c: 66, r: 83, kind: 'pot' },
    { id: 'cr_10', c: 30, r: 95, kind: 'crate' },
    { id: 'cr_11', c: 26, r: 108, kind: 'pot' },
    { id: 'cr_12', c: 21, r: 133, kind: 'crate' },
    { id: 'cr_13', c: 22, r: CORE_ROW + 1, kind: 'pot' },
    { id: 'cr_14', c: 62, r: CORE_ROW + 1, kind: 'crate' },
  ].map((cr) => ({
    id: cr.id,
    kind: cr.kind,
    x: (cr.c + 0.5) * TILE,
    y: (cr.r + 1) * TILE,
    broken: false,
  }));

  const mushrooms = [
    { x: 29.5 * TILE, y: 39 * TILE, power: -820, squash: 0, color: '#e65573' },
    { x: 63.5 * TILE, y: 39 * TILE, power: -820, squash: 0, color: '#e65573' },
    { x: 28.5 * TILE, y: 84 * TILE, power: -880, squash: 0, color: '#4ed2f5' },
    { x: 54.5 * TILE, y: 84 * TILE, power: -860, squash: 0, color: '#4ed2f5' },
    { x: 20.5 * TILE, y: 117 * TILE, power: -840, squash: 0, color: '#ff8a2b' },
    { x: 54.5 * TILE, y: 116 * TILE, power: -840, squash: 0, color: '#ff8a2b' },
    { x: 19.5 * TILE, y: (CORE_ROW + 2) * TILE, power: -900, squash: 0, color: '#ffbe3b' },
    { x: 65.5 * TILE, y: (CORE_ROW + 2) * TILE, power: -900, squash: 0, color: '#ffbe3b' },
  ];

  const movingPlats = [
    { id: 'mp_cav', x: 35 * TILE, y: 55.5 * TILE, w: 96, h: 14, minX: 30 * TILE, maxX: 46 * TILE, minY: 55.5 * TILE, maxY: 55.5 * TILE, vx: 68, vy: 0, dir: 1 },
    { id: 'mp_cry', x: 51 * TILE, y: 80.5 * TILE, w: 96, h: 14, minX: 48 * TILE, maxX: 61 * TILE, minY: 80.5 * TILE, maxY: 80.5 * TILE, vx: 82, vy: 0, dir: 1 },
    { id: 'mp_man', x: 58 * TILE, y: 117 * TILE, w: 96, h: 14, minX: 56 * TILE, maxX: 63 * TILE, minY: 117 * TILE, maxY: 117 * TILE, vx: 72, vy: 0, dir: 1 },
    { id: 'mp_core', x: 40 * TILE, y: 148 * TILE, w: 110, h: 14, minX: 30 * TILE, maxX: 51 * TILE, minY: 148 * TILE, maxY: 148 * TILE, vx: 94, vy: 0, dir: 1 },
  ];

  const crumbleBridges = [
    // Over spikes in Twin Shafts
    { c: 38, r: 58 }, { c: 39, r: 58 }, { c: 40, r: 58 },
    // Over lava river gaps in Magma Crossing
    { c: 25, r: 117 }, { c: 26, r: 117 }, { c: 27, r: 117 },
    { c: 37, r: 117 }, { c: 38, r: 117 }, { c: 39, r: 117 },
    { c: 48, r: 117 }, { c: 49, r: 117 },
  ].map((b, idx) => ({
    id: `cb_${idx}`,
    x: b.c * TILE,
    y: b.r * TILE,
    w: TILE,
    h: 14,
    state: 'solid', // solid | shake | gone
    timer: 0,
  }));

  const elevators = [
    { id: 'surface_camp', x: 34.5 * TILE, y: 10 * TILE, label: 'Surface Camp', depth: 0 },
    { id: 'cp_caverns', x: 37.5 * TILE, y: 39 * TILE, label: 'Upper Caverns', depth: 420 },
    { id: 'cp_crystal', x: 39.5 * TILE, y: 73 * TILE, label: 'Crystal Grotto', depth: 1180 },
    { id: 'cp_mantle', x: 33.5 * TILE, y: 109 * TILE, label: 'Volcanic Mantle', depth: 1960 },
    { id: 'cp_preboss', x: 37.5 * TILE, y: 134 * TILE, label: 'Core Gate', depth: 2480 },
  ];

  const signs = [
    { x: 42.5 * TILE, y: 39 * TILE, label: '350m', sub: 'CAVERNS' },
    { x: 44.5 * TILE, y: 73 * TILE, label: '950m', sub: 'GROTTO' },
    { x: 39.5 * TILE, y: 109 * TILE, label: '1650m', sub: 'MANTLE' },
    { x: 43.5 * TILE, y: 134 * TILE, label: '2450m', sub: 'CORE' },
  ];

  const drips = [
    { x: 33 * TILE, y: 19 * TILE, color: '#78b8d6', period: 2.2, timer: 0.4 },
    { x: 47 * TILE, y: 19 * TILE, color: '#78b8d6', period: 2.8, timer: 1.1 },
    { x: 26 * TILE, y: 32 * TILE, color: '#78b8d6', period: 2.4, timer: 0.8 },
    { x: 52 * TILE, y: 32 * TILE, color: '#78b8d6', period: 3.0, timer: 1.6 },
    { x: 32 * TILE, y: 66 * TILE, color: '#63e2ff', period: 1.9, timer: 0.5 },
    { x: 54 * TILE, y: 66 * TILE, color: '#63e2ff', period: 2.5, timer: 1.3 },
    { x: 28 * TILE, y: 111 * TILE, color: '#ff8a2b', period: 1.8, timer: 0.3 },
    { x: 48 * TILE, y: 111 * TILE, color: '#ff8a2b', period: 2.2, timer: 1.2 },
    { x: 30 * TILE, y: 146 * TILE, color: '#ffaa3b', period: 2.0, timer: 0.7 },
    { x: 56 * TILE, y: 146 * TILE, color: '#ffaa3b', period: 2.4, timer: 1.4 },
  ];

  const butterflies = Array.from({ length: 7 }, (_, i) => ({
    x: (16 + i * 6.5) * TILE,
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
    spawnX: 29.5 * TILE,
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
    butterflies,
    coreShardSpot: { x: 42.5 * TILE, y: (CORE_ROW + 0.2) * TILE },
    arenaBounds: { minX: 18 * TILE, maxX: 66 * TILE, minY: 146 * TILE, maxY: (CORE_ROW + 3) * TILE },
  };
}
