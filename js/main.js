import {
  T, TILE, WORLD_COLS, WORLD_ROWS, CORE_ARENA_TRIGGER_ROW, isSolidTile, isBreakableTile,
  getBiomeAtDepth, yToDepthMeters, PHYSICS, WEAPONS, getWeapon,
  UPGRADES, getUpgradeCost, RELICS, SIGILS, ENEMY_STATS, BOSS_STAGES, DIFFICULTIES,
} from './config.js?v=18';
import { sfx } from './audio.js?v=18';
import { music } from './music.js?v=18';
import { loadSprites } from './sprites.js?v=18';
import {
  SLOT_COUNT, getSaveStore, getLatestSave, saveToSlot, deleteSlot,
  createEmptySave, exportSavesJSON, importSavesJSON, loadPrefs, savePrefs, formatTime,
} from './storage.js?v=18';
import { ParticleSystem } from './particles.js?v=18';
import { buildWorld } from './level.js?v=18';
import { InputManager } from './input.js?v=18';
import { GameRenderer } from './renderer.js?v=18';
import { EventManager } from './events.js?v=18';
import { TUTORIAL_STEPS, NPCS, LORE_TABLETS, QUESTS, ACHIEVEMENTS, BESTIARY } from './data2.js?v=18';

const $ = (id) => document.getElementById(id);

class CoreDelverGame {
  constructor() {
    this.canvas = $('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.input = new InputManager();
    this.renderer = new GameRenderer();
    this.particles = new ParticleSystem();
    this.events = new EventManager();
    this.sfx = sfx;
    this.music = music;

    this.prefs = loadPrefs();
    this.sfxEnabled = this.prefs.sfx !== false && !this.prefs.muted;
    this.musicEnabled = this.prefs.music !== false && !this.prefs.muted;
    this.shakeEnabled = this.prefs.shake !== false;
    sfx.muted = !this.sfxEnabled;
    music.setEnabled(this.musicEnabled);
    this.peacefulMode = !!this.prefs.peacefulMode;
    this.difficulty = this.prefs.difficulty && DIFFICULTIES[this.prefs.difficulty] ? this.prefs.difficulty : 'hard';

    this.mode = 'menu'; // menu | playing | paused | anvil | saves | controls | gameover | victory | intro | dialog | warp | codex
    this.prevModalMode = 'menu';
    this.savesMode = 'load'; // load | save
    this.activeSlot = 0;
    this.anvilTab = 'upgrades';
    this.codexTab = 'quests';
    this.showMap = false;
    this.bannerQueue = [];
    this.bannerTimer = 0;
    this.victoryPending = false;
    this.victoryTimer = 0;
    this.levelUpFlash = 0;
    this.dialogCloseCb = null;

    this.world = buildWorld();
    this.time = 0;
    this.hitStop = 0;
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.cam = { x: 0, y: 0, zoom: 1, shake: 0, shakeX: 0, shakeY: 0 };

    this.currentBiomeId = 'surface';
    this.lastSavedDepth = 0;

    this.resetRuntimeState(createEmptySave());
    this.touchEnabled = this.prefs.touchMode !== null ? this.prefs.touchMode : this.input.touchCapable;

    this.bindUI();
    this.input.attach(this.canvas, $('touch-controls'), () => {
      sfx.unlock();
      if (sfx.ctx) music.attachAudioContext(sfx.ctx);
    });
    this.input.gamepad.onConnect = (name) => {
      sfx.unlock();
      this.toast(`🎮 ${name} Connected!`);
      this.syncGamepadUI();
      this.syncTouchUI();
    };
    this.input.gamepad.onDisconnect = (name) => {
      this.toast(`🎮 ${name || 'Controller'} Disconnected`);
      this.syncGamepadUI();
      this.syncTouchUI();
    };
    this.input.gamepad.onMenuBack = () => {
      if (this.mode === 'paused') this.setMode('playing');
      else if (this.mode === 'anvil') { this.autoSave(); this.setMode('playing'); }
      else if (this.mode === 'warp') this.setMode('playing');
      else if (this.mode === 'dialog') $('btn-dialog-ok')?.click();
      else if (this.mode === 'codex' || this.mode === 'saves' || this.mode === 'controls') {
        this.setMode(this.prevModalMode || 'menu');
      }
    };
    this.input.gamepad.onMenuTab = (dir) => {
      if (this.mode === 'anvil') {
        const tabs = ['upgrades', 'supplies'];
        const i = tabs.indexOf(this.anvilTab);
        this.anvilTab = tabs[(i + dir + tabs.length) % tabs.length];
        this.renderAnvil();
      } else if (this.mode === 'codex') {
        const tabs = ['quests', 'bestiary', 'relics', 'lore', 'trophies'];
        const i = tabs.indexOf(this.codexTab);
        this.codexTab = tabs[(i + dir + tabs.length) % tabs.length];
        this.renderCodex();
      }
    };
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 180));

    // Focus camera nicely on the sunlit surface camp for the animated Main Menu!
    this.snapCameraTo(this.world.spawnX, this.world.spawnY - 40);
    this.updateMenuButtons();
    this.syncTouchUI();
    this.syncGamepadUI();
    this.syncPeacefulUI();
    this.syncDiffUI();
    this.syncSettingsUI();
    this.syncMuteIcon();

    loadSprites()
      .then(() => {
        this.renderWeaponBar();
      })
      .catch((err) => {
        console.error('Sprite load error:', err);
        this.toast('Warning: sprites failed to load');
      });

    this.lastFrameTs = performance.now();
    this.accumulator = 0;
    requestAnimationFrame((ts) => this.loop(ts));
  }

  resetRuntimeState(saveData) {
    this.world = buildWorld();
    this.particles.clear();
    this.events.clear();
    this.projectiles = [];
    this.shockwaves = [];
    this.drops = [];
    this.afterimages = [];
    this.bossBeam = null;
    this.coreShard = { x: this.world.coreShardSpot.x, y: this.world.coreShardSpot.y, collected: false };
    this.activeAnvil = null;

    // Apply saved broken tiles
    this.tileHp = new Map();
    this.dripDrops = [];
    this.bannerQueue = [];
    this.bannerTimer = 0;
    this.victoryPending = false;
    this.victoryTimer = 0;
    this.showMap = false;
    document.body.classList.remove('map-open');
    $('qi-map')?.classList.remove('active');
    this.levelUpFlash = 0;

    this.brokenTilesSet = new Set(saveData.brokenTiles || []);
    for (const key of this.brokenTilesSet) {
      const [c, r] = key.split(',').map(Number);
      if (c >= 0 && c < WORLD_COLS && r >= 0 && r < WORLD_ROWS) {
        this.world.tiles[r * WORLD_COLS + c] = T.AIR;
      }
    }

    // Apply saved broken crates
    const brokenCratesSet = new Set(saveData.brokenCrates || []);
    this.brokenCrates = Array.from(brokenCratesSet);
    if (this.world.crates) {
      for (const cr of this.world.crates) {
        cr.broken = brokenCratesSet.has(cr.id);
      }
    }

    // Apply saved opened chests
    const openedSet = new Set(saveData.openedChests || []);
    for (const ch of this.world.chests) {
      ch.opened = openedSet.has(ch.id);
    }

    // Apply saved checkpoints
    const cpSet = new Set(saveData.activatedCheckpoints || ['surface_camp']);
    for (const cp of this.world.checkpoints) {
      cp.active = cpSet.has(cp.id);
    }

    // Apply saved collected items & relics
    const colSet = new Set(saveData.collectedItems || []);
    const relSet = new Set(saveData.relics || []);
    for (const it of this.world.items) {
      if (colSet.has(it.id) || (it.relicId && relSet.has(it.relicId))) {
        it.collected = true;
      }
    }

    // Persistent progression
    this.gold = saveData.gold || 0;
    this.gems = saveData.gems || 0;
    this.bestDepth = saveData.bestDepth || 0;
    this.playTimeSec = saveData.playTimeSec || 0;
    this.enemiesDefeated = saveData.enemiesDefeated || 0;
    this.deaths = saveData.deaths || 0;
    this.bossDefeated = !!saveData.bossDefeated;
    this.unlockedWeapons = Array.isArray(saveData.unlockedWeapons) && saveData.unlockedWeapons.length
      ? [...saveData.unlockedWeapons]
      : ['pickaxe'];
    this.upgrades = {
      damage: saveData.upgrades?.damage || 0,
      hp: saveData.upgrades?.hp || 0,
      energy: saveData.upgrades?.energy || 0,
      boots: saveData.upgrades?.boots || 0,
      lamp: saveData.upgrades?.lamp || 0,
      armor: saveData.upgrades?.armor || 0,
      magnet: saveData.upgrades?.magnet || 0,
      crit: saveData.upgrades?.crit || 0,
    };
    this.relics = Array.isArray(saveData.relics) ? [...saveData.relics] : [];
    this.sigils = Array.isArray(saveData.sigils) ? [...saveData.sigils] : [];
    this.ascension = saveData.ascension || 0;
    this.openedChests = Array.from(openedSet);
    this.activatedCheckpoints = Array.from(cpSet);
    this.collectedItems = Array.from(colSet);
    this.checkpointId = saveData.checkpointId || 'surface_camp';

    // Core Delver 2.0 / 3.0 Adventure progression
    this.xp = saveData.xp || 0;
    this.level = Math.max(1, saveData.level || 1);
    this.potions = saveData.potions !== undefined ? saveData.potions : 2;
    this.elixirs = saveData.elixirs !== undefined ? saveData.elixirs : 1;
    this.elixirsUsed = saveData.elixirsUsed || 0;
    this.bombs = saveData.bombs !== undefined ? saveData.bombs : 3;
    this.torches = saveData.torches !== undefined ? saveData.torches : 5;
    this.completedQuests = Array.isArray(saveData.completedQuests) ? [...saveData.completedQuests] : [];
    this.achievements = Array.isArray(saveData.achievements) ? [...saveData.achievements] : [];
    this.loreFound = Array.isArray(saveData.loreFound) ? [...saveData.loreFound] : [];
    this.talkedNpcs = Array.isArray(saveData.talkedNpcs) ? [...saveData.talkedNpcs] : [];
    this.blocksMined = saveData.blocksMined || 0;
    this.crits = saveData.crits || 0;
    this.parries = saveData.parries || 0;
    this.maxCombo = saveData.maxCombo || 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.potionsUsed = saveData.potionsUsed || 0;
    this.torchesPlaced = saveData.torchesPlaced || 0;
    this.bombsUsed = saveData.bombsUsed || 0;
    this.visitedBiomes = Array.isArray(saveData.visitedBiomes) ? [...saveData.visitedBiomes] : ['surface'];
    this.placedTorches = Array.isArray(saveData.placedTorches) ? saveData.placedTorches.map((t) => ({ x: t.x, y: t.y })) : [];
    this.discoveredEnemies = Array.isArray(saveData.discoveredEnemies) ? [...saveData.discoveredEnemies] : [];
    this.killsByKind = saveData.killsByKind && typeof saveData.killsByKind === 'object' ? { ...saveData.killsByKind } : {};
    this.milestonesReached = Array.isArray(saveData.milestonesReached) ? [...saveData.milestonesReached] : [];
    this.maxStreak = saveData.maxStreak || 0;
    this.streak = 0;
    this.streakTimer = 0;
    this.cratesBroken = this.brokenCrates.length;
    this.campfireHealTimer = 0;
    this.saveDotTimer = 0;
    this.weaponToastTimer = 0;
    this.secretsFound = Array.isArray(saveData.secretsFound) ? [...saveData.secretsFound] : [];
    this.openedDoors = Array.isArray(saveData.openedDoors) ? [...saveData.openedDoors] : [];
    this.portalsUsed = saveData.portalsUsed || 0;
    this.usedShrines = Array.isArray(saveData.usedShrines) ? [...saveData.usedShrines] : [];
    if (this.world.shrines) {
      for (const sh of this.world.shrines) sh.used = this.usedShrines.includes(sh.id);
    }
    const isPreEndgameClear = !!(saveData.bossDefeated && (saveData.bestDepth || 0) < 9500);
    if (isPreEndgameClear) {
      this.bossDefeated = false;
    }
    this.springHealTimer = 0;
    this.ventSfxTimer = 0;
    this.portalCooldown = 0;
    this.tutorialDone = !!saveData.tutorialDone;
    this.tutorialStep = this.tutorialDone ? TUTORIAL_STEPS.length : 0;
    this.introSeen = !!saveData.introSeen;
    this.hintedRelic = saveData.hintedRelic || null;

    // Determine spawn point from live checkpoint lookup (cp_mantle stays ~5,034m, cp_preboss stays ~5,924m!)
    const cpObj = this.world.checkpoints.find((c) => c.id === this.checkpointId) || this.world.checkpoints[0];
    const startX = cpObj.x;
    const startY = cpObj.y - PHYSICS.playerH / 2 - 2;

    const maxHp = saveData.maxHp || 100;
    const maxEnergy = 100 + (this.upgrades.energy || 0) * 20;

    this.player = {
      x: startX,
      y: startY,
      vx: 0,
      vy: 0,
      w: PHYSICS.playerW,
      h: PHYSICS.playerH,
      facing: 1,
      grounded: false,
      onLadder: false,
      nearLadder: false,
      lastLadderTime: 0,
      wallSliding: false,
      wallDir: 0,
      groundPounding: false,
      coyote: 0,
      jumpsLeft: this.getMaxAirJumps(),
      dropThroughTimer: 0,
      dashTimer: 0,
      dashCd: 0,
      attackCd: 0,
      attackSwingTimer: 0,
      attackSwingDur: 0.22,
      invuln: 0,
      hitFlash: 0,
      burnTimer: 0,
      slowTimer: 0,
      wasInWater: false,
      hp: Math.min(maxHp, Math.max(1, saveData.hp || maxHp)),
      maxHp,
      energy: maxEnergy,
      maxEnergy,
      equippedWeapon: this.unlockedWeapons.includes(saveData.equippedWeapon)
        ? saveData.equippedWeapon
        : this.unlockedWeapons[0],
      animRow: 'idle',
      animFrame: 0,
      animTimer: 0,
      scaleX: 1,
      scaleY: 1,
      tilt: 0,
      bobY: 0,
      dustTimer: 0,
      stepTimer: 0,
      victoryTimer: 0,
      overdriveTimer: 0,
      elixirTimer: 0,
    };

    if (saveData.coreCollected && !isPreEndgameClear) {
      this.coreShard = { x: this.world.coreShardSpot.x, y: this.world.coreShardSpot.y, collected: true };
    }

    this.openSealGateIfReady();
    this.applyDoorStates();
    // Refresh enemies with saved Ascension multiplier
    this.enemies = [];
    for (const sp of this.world.enemies) {
      if ((sp.kind === 'core_golem' || sp.kind === 'core_sovereign') && this.bossDefeated) continue;
      this.enemies.push(this.createEnemy(sp));
    }

    this.currentBiomeId = getBiomeAtDepth(yToDepthMeters(this.player.y)).id;
    this.renderWeaponBar();
    this.updateTutorialUI();
    this.updateQuestHUD();
    this.updateHUD();
    if (isPreEndgameClear) {
      this.toast('🌋 NEW 6,000m–15,000m ENDGAME OPEN! Descend past the Abyss Gate!');
    }
  }

  getMaxAirJumps() {
    const b = this.upgrades?.boots || 0;
    return b >= 4 ? 2 : b > 0 ? 1 : 0;
  }

  getDiffConfig() {
    return DIFFICULTIES[this.difficulty] || DIFFICULTIES.hard;
  }

  createEnemy(sp) {
    const st = ENEMY_STATS[sp.kind];
    const diff = this.getDiffConfig();
    const ascMult = 1 + (this.ascension || 0) * 0.28;
    const scaledHp = Math.round(st.hp * diff.hpMult * ascMult);
    const scaledDmg = Math.round(st.damage * diff.dmgMult * ascMult);
    const scaledSpd = Math.round(st.speed * diff.spdMult);
    return {
      id: sp.id,
      kind: sp.kind,
      spriteKind: st.spriteKind || sp.kind,
      scale: st.scale || 1.12,
      tint: st.tint || null,
      name: st.name,
      boss: !!st.boss,
      miniboss: !!st.miniboss,
      endgameBoss: !!st.endgameBoss,
      armored: !!st.armored,
      sigil: st.sigil || null,
      summoned: !!sp.summoned,
      anchorY: sp.anchorY,
      x: sp.x,
      y: sp.y,
      spawnX: sp.x,
      spawnY: sp.y,
      patrolMin: sp.patrolMin,
      patrolMax: sp.patrolMax,
      vx: 0,
      vy: 0,
      w: st.w,
      h: st.h,
      hp: scaledHp,
      maxHp: scaledHp,
      damage: scaledDmg,
      gold: st.gold,
      speed: scaledSpd,
      fly: st.fly,
      facing: -1,
      state: sp.kind === 'bat' ? 'sleep' : sp.kind === 'spider' ? 'hang' : 'patrol',
      stateTimer: 0,
      telegraphTimer: 0,
      curlTimer: 0,
      attackCd: (0.9 + Math.random() * 0.9) * diff.cdMult,
      summonedP3: false,
      summonedP4: false,
      animFrame: 0,
      animTimer: 0,
      hitFlash: 0,
      slowTimer: 0,
      dead: false,
      deathTimer: 0,
      maxDeathTimer: st.boss ? 1.8 : st.miniboss ? 0.9 : 0.55,
      grounded: false,
      phase: 1,
      stageEntered: 1,
      summonedP2: false,
      orbitAngle: 0,
    };
  }

  getSaveSnapshot() {
    const cpObj = this.world.checkpoints.find((c) => c.id === this.checkpointId) || this.world.checkpoints[0];
    const depth = yToDepthMeters(this.player.y);
    return {
      checkpointId: cpObj.id,
      checkpointX: cpObj.x,
      checkpointY: cpObj.y,
      hp: Math.max(1, Math.round(this.player.hp)),
      maxHp: this.player.maxHp,
      energy: Math.round(this.player.energy),
      maxEnergy: this.player.maxEnergy,
      gold: this.gold,
      gems: this.gems,
      bestDepth: Math.max(this.bestDepth, depth),
      currentDepth: depth,
      biomeName: getBiomeAtDepth(depth).name,
      playTimeSec: Math.round(this.playTimeSec),
      enemiesDefeated: this.enemiesDefeated,
      deaths: this.deaths,
      bossDefeated: this.bossDefeated,
      coreCollected: !!(this.coreShard && this.coreShard.collected),
      unlockedWeapons: [...this.unlockedWeapons],
      equippedWeapon: this.player.equippedWeapon,
      upgrades: { ...this.upgrades },
      relics: [...this.relics],
      sigils: [...this.sigils],
      ascension: this.ascension || 0,
      openedChests: [...this.openedChests],
      activatedCheckpoints: [...this.activatedCheckpoints],
      collectedItems: [...this.collectedItems],
      brokenTiles: Array.from(this.brokenTilesSet),
      xp: this.xp,
      level: this.level,
      potions: this.potions,
      elixirs: this.elixirs,
      elixirsUsed: this.elixirsUsed,
      bombs: this.bombs,
      torches: this.torches,
      completedQuests: [...this.completedQuests],
      achievements: [...this.achievements],
      loreFound: [...this.loreFound],
      talkedNpcs: [...this.talkedNpcs],
      brokenCrates: [...this.brokenCrates],
      blocksMined: this.blocksMined,
      crits: this.crits,
      parries: this.parries,
      maxCombo: this.maxCombo,
      potionsUsed: this.potionsUsed,
      torchesPlaced: this.torchesPlaced,
      bombsUsed: this.bombsUsed,
      visitedBiomes: [...this.visitedBiomes],
      discoveredEnemies: [...this.discoveredEnemies],
      killsByKind: { ...this.killsByKind },
      milestonesReached: [...this.milestonesReached],
      maxStreak: this.maxStreak,
      secretsFound: [...this.secretsFound],
      openedDoors: [...this.openedDoors],
      usedShrines: [...(this.usedShrines || [])],
      portalsUsed: this.portalsUsed || 0,
      tutorialDone: this.tutorialDone,
      introSeen: this.introSeen,
      placedTorches: this.placedTorches.map((t) => ({ x: t.x, y: t.y })),
      hintedRelic: this.hintedRelic,
    };
  }

  autoSave(toastMsg = null) {
    saveToSlot(this.activeSlot, this.getSaveSnapshot());
    const dot = $('save-dot');
    if (dot) {
      dot.classList.remove('hidden');
      this.saveDotTimer = 1.4;
    }
    if (toastMsg) this.toast(toastMsg);
  }

  // ==================== UI BINDING ====================
  bindUI() {
    // Tap canvas while Mini-Map is open to dismiss effortlessly on Phone/iPad!
    this.canvas.addEventListener('pointerdown', () => {
      if (this.showMap && this.mode === 'playing') {
        this.setMapOpen(false);
        sfx.rockClink();
      }
    });
    // Menu
    $('btn-continue').addEventListener('click', () => {
      sfx.unlock();
      const latest = getLatestSave();
      if (latest) {
        this.activeSlot = latest.slot;
        this.startSession(latest.data);
      }
    });
    $('btn-new-game').addEventListener('click', () => {
      sfx.unlock();
      const store = getSaveStore();
      const emptyIdx = store.slots.findIndex((s) => !s);
      if (emptyIdx !== -1) {
        this.activeSlot = emptyIdx;
        const fresh = createEmptySave();
        saveToSlot(emptyIdx, fresh);
        this.startSession(fresh);
      } else {
        this.openSavesModal('new');
      }
    });
    $('btn-load-saves').addEventListener('click', () => {
      sfx.unlock();
      this.openSavesModal('load');
    });
    $('btn-controls').addEventListener('click', () => {
      sfx.unlock();
      this.prevModalMode = this.mode;
      this.setMode('controls');
    });
    $('chk-touch-menu').addEventListener('change', (e) => {
      this.touchEnabled = e.target.checked;
      this.prefs.touchMode = this.touchEnabled;
      savePrefs(this.prefs);
      this.syncTouchUI();
    });
    $('chk-peaceful-menu').addEventListener('change', (e) => {
      this.peacefulMode = e.target.checked;
      this.prefs.peacefulMode = this.peacefulMode;
      savePrefs(this.prefs);
      this.syncPeacefulUI();
      this.openSealGateIfReady();
    });

    // HUD buttons
    $('btn-mute').addEventListener('click', () => {
      sfx.unlock();
      if (sfx.ctx) music.attachAudioContext(sfx.ctx);
      sfx.toggleMute();
      this.sfxEnabled = !sfx.muted;
      this.musicEnabled = !sfx.muted;
      music.setEnabled(this.musicEnabled);
      this.prefs.muted = sfx.muted;
      this.prefs.sfx = this.sfxEnabled;
      this.prefs.music = this.musicEnabled;
      savePrefs(this.prefs);
      this.syncSettingsUI();
      this.syncMuteIcon();
    });
    $('btn-pause').addEventListener('click', () => {
      sfx.unlock();
      if (this.mode === 'playing') this.openPause();
    });
    $('context-prompt').addEventListener('click', () => {
      sfx.unlock();
      this.input.interactQueued = true;
    });

    // Quick-Item Bar (clickable/tappable for Phone & iPad!)
    $('qi-potion')?.addEventListener('click', () => { sfx.unlock(); if (this.mode === 'playing') this.usePotion(); });
    $('qi-elixir')?.addEventListener('click', () => { sfx.unlock(); if (this.mode === 'playing') this.useElixir(); });
    $('qi-bomb')?.addEventListener('click', () => { sfx.unlock(); if (this.mode === 'playing') this.throwTNT(); });
    $('qi-torch')?.addEventListener('click', () => { sfx.unlock(); if (this.mode === 'playing') this.placeTorch(); });
    $('qi-map')?.addEventListener('click', () => {
      sfx.unlock();
      if (this.mode === 'playing') {
        this.setMapOpen(!this.showMap);
        sfx.rockClink();
      }
    });
    $('qi-codex')?.addEventListener('click', () => { sfx.unlock(); if (this.mode === 'playing') this.openCodex(); });
    $('btn-tut-skip')?.addEventListener('click', () => {
      this.tutorialDone = true;
      this.updateTutorialUI();
      this.autoSave();
    });

    // Pause
    $('btn-pause-close').addEventListener('click', () => this.setMode('playing'));
    $('btn-resume').addEventListener('click', () => this.setMode('playing'));
    $('btn-quick-save').addEventListener('click', () => {
      this.autoSave(`✓ Saved to Slot ${this.activeSlot + 1}`);
      sfx.save();
    });
    $('btn-open-saves-pause').addEventListener('click', () => this.openSavesModal('save'));
    $('btn-open-codex-pause')?.addEventListener('click', () => this.openCodex());
    $('btn-toggle-touch-pause').addEventListener('click', () => {
      this.touchEnabled = !this.touchEnabled;
      this.prefs.touchMode = this.touchEnabled;
      savePrefs(this.prefs);
      this.syncTouchUI();
      this.toast(this.touchEnabled ? 'Touch controls ON' : 'Touch controls OFF');
    });
    $('btn-toggle-peaceful-pause').addEventListener('click', () => {
      this.peacefulMode = !this.peacefulMode;
      this.prefs.peacefulMode = this.peacefulMode;
      savePrefs(this.prefs);
      this.syncPeacefulUI();
      this.openSealGateIfReady();
      this.toast(this.peacefulMode ? '🕊 Peaceful Mode ON (no enemy damage & seal open)' : 'Standard Mode ON');
    });
    $('btn-toggle-music-pause')?.addEventListener('click', () => {
      sfx.unlock();
      if (sfx.ctx) music.attachAudioContext(sfx.ctx);
      this.musicEnabled = !this.musicEnabled;
      music.setEnabled(this.musicEnabled);
      this.prefs.music = this.musicEnabled;
      savePrefs(this.prefs);
      this.syncSettingsUI();
    });
    $('btn-toggle-sfx-pause')?.addEventListener('click', () => {
      sfx.unlock();
      this.sfxEnabled = !this.sfxEnabled;
      sfx.muted = !this.sfxEnabled;
      this.prefs.sfx = this.sfxEnabled;
      savePrefs(this.prefs);
      this.syncSettingsUI();
      this.syncMuteIcon();
    });
    $('btn-toggle-shake-pause')?.addEventListener('click', () => {
      this.shakeEnabled = !this.shakeEnabled;
      this.prefs.shake = this.shakeEnabled;
      savePrefs(this.prefs);
      this.syncSettingsUI();
    });
    $('btn-reset-tut-pause')?.addEventListener('click', () => {
      this.tutorialDone = false;
      this.tutorialStep = 0;
      this.updateTutorialUI();
      this.toast('Tutorial reset!');
      this.setMode('playing');
    });
    const onCycleDiff = () => {
      this.cycleDifficulty();
      this.toast(`Difficulty: ${this.getDiffConfig().label}`);
      if (this.mode !== 'menu') {
        const ascMult = 1 + (this.ascension || 0) * 0.28;
        for (const en of this.enemies) {
          if (en.dead) continue;
          const st = ENEMY_STATS[en.kind];
          const diff = this.getDiffConfig();
          const ratio = en.hp / en.maxHp;
          en.maxHp = Math.round(st.hp * diff.hpMult * ascMult);
          en.hp = Math.max(1, Math.round(en.maxHp * ratio));
          en.damage = Math.round(st.damage * diff.dmgMult * ascMult);
          en.speed = Math.round(st.speed * diff.spdMult);
        }
      }
    };
    $('btn-diff-menu')?.addEventListener('click', onCycleDiff);
    $('btn-diff-pause')?.addEventListener('click', onCycleDiff);
    $('btn-return-surface').addEventListener('click', () => {
      this.respawnAtCheckpoint();
      this.setMode('playing');
    });
    $('btn-quit-menu').addEventListener('click', () => {
      this.autoSave();
      this.updateMenuButtons();
      this.setMode('menu');
    });

    // Saves modal
    $('btn-saves-close').addEventListener('click', () => this.setMode(this.prevModalMode));
    $('btn-export-save').addEventListener('click', () => {
      const json = exportSavesJSON();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'core-delver-saves.json';
      a.click();
      URL.revokeObjectURL(url);
      this.toast('Exported saves JSON');
    });
    $('btn-import-save').addEventListener('click', () => $('import-file-input').click());
    $('import-file-input').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (importSavesJSON(String(reader.result))) {
          this.toast('✓ Saves imported!');
          this.renderSlotsList();
          this.updateMenuButtons();
        } else {
          this.toast('Invalid save JSON file');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    // Anvil + Tabs
    document.querySelectorAll('[data-anvil-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.anvilTab = btn.dataset.anvilTab;
        this.renderAnvil();
      });
    });
    $('btn-anvil-close').addEventListener('click', () => {
      this.autoSave();
      this.setMode('playing');
    });

    // Story Intro
    $('btn-intro-start')?.addEventListener('click', () => {
      this.introSeen = true;
      this.autoSave();
      this.setMode('playing');
      this.queueBanner('biome', getBiomeAtDepth(yToDepthMeters(this.player.y)));
    });

    // Dialog / Lore reader
    const closeDialog = () => {
      const cb = this.dialogCloseCb;
      this.dialogCloseCb = null;
      this.setMode('playing');
      if (cb) cb();
    };
    $('btn-dialog-close')?.addEventListener('click', closeDialog);
    $('btn-dialog-ok')?.addEventListener('click', closeDialog);

    // Warp Elevator
    $('btn-warp-close')?.addEventListener('click', () => this.setMode('playing'));

    // Codex + Tabs
    document.querySelectorAll('[data-codex-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.codexTab = btn.dataset.codexTab;
        this.renderCodex();
      });
    });
    $('btn-codex-close')?.addEventListener('click', () => this.setMode(this.prevModalMode));
    $('btn-codex-ok')?.addEventListener('click', () => this.setMode(this.prevModalMode));

    // Controls
    $('btn-controls-close').addEventListener('click', () => this.setMode(this.prevModalMode));
    $('btn-controls-ok').addEventListener('click', () => this.setMode(this.prevModalMode));

    // Game Over / Victory
    $('btn-respawn').addEventListener('click', () => {
      this.respawnAtCheckpoint();
      this.setMode('playing');
    });
    $('btn-gameover-menu').addEventListener('click', () => {
      this.updateMenuButtons();
      this.setMode('menu');
    });
    $('btn-keep-exploring').addEventListener('click', () => {
      this.autoSave();
      this.setMode('playing');
    });
    $('btn-ng-plus')?.addEventListener('click', () => {
      this.startAscension();
    });
    $('btn-victory-menu').addEventListener('click', () => {
      this.autoSave();
      this.updateMenuButtons();
      this.setMode('menu');
    });
  }

  startAscension() {
    const nextAsc = (this.ascension || 0) + 1;
    const carried = {
      ...createEmptySave(),
      ascension: nextAsc,
      gold: this.gold,
      gems: this.gems,
      xp: this.xp,
      level: this.level,
      maxHp: this.player.maxHp,
      hp: this.player.maxHp,
      unlockedWeapons: [...this.unlockedWeapons],
      equippedWeapon: this.player.equippedWeapon,
      upgrades: { ...this.upgrades },
      relics: [...this.relics],
      achievements: [...this.achievements],
      loreFound: [...this.loreFound],
      potions: Math.max(2, this.potions),
      elixirs: Math.max(1, this.elixirs),
      bombs: Math.max(3, this.bombs),
      torches: Math.max(5, this.torches),
      tutorialDone: true,
      introSeen: true,
      playTimeSec: Math.round(this.playTimeSec),
      enemiesDefeated: this.enemiesDefeated,
      deaths: this.deaths,
    };
    saveToSlot(this.activeSlot, carried);
    this.startSession(carried);
    sfx.fanfare();
    this.toast(`👑 ASCENSION NG+${nextAsc}! Foes stronger, all gear kept!`);
  }

  startSession(saveData) {
    this.resetRuntimeState(saveData);
    this.snapCameraTo(this.player.x, this.player.y);
    if (!this.introSeen && $('intro-screen')) {
      this.setMode('intro');
    } else {
      this.setMode('playing');
      this.queueBanner('biome', getBiomeAtDepth(yToDepthMeters(this.player.y)));
    }
  }

  setMode(newMode) {
    if (newMode !== 'playing') {
      this.input.clearAll();
    }
    this.mode = newMode;
    this.input.enabled = newMode === 'playing';
    const show = (id, on) => { const el = $(id); if (el) el.classList.toggle('hidden', !on); };
    show('menu-screen', newMode === 'menu');
    show('hud', newMode !== 'menu' && newMode !== 'intro');
    show('pause-screen', newMode === 'paused');
    show('saves-screen', newMode === 'saves');
    show('anvil-screen', newMode === 'anvil');
    show('controls-screen', newMode === 'controls');
    show('gameover-screen', newMode === 'gameover');
    show('victory-screen', newMode === 'victory');
    show('intro-screen', newMode === 'intro');
    show('dialog-screen', newMode === 'dialog');
    show('warp-screen', newMode === 'warp');
    show('codex-screen', newMode === 'codex');
    if (newMode !== 'playing') {
      this.showMap = false;
      document.body.classList.remove('map-open');
      $('qi-map')?.classList.remove('active');
      $('biome-banner')?.classList.add('hidden');
      $('weapon-toast')?.classList.add('hidden');
    }
    this.syncTouchUI();
    if (newMode === 'menu') {
      sfx.updateAmbient('surface', 110, false);
      music.setBiome('surface', false);
    } else if (newMode !== 'playing') {
      music.setBiome(this.currentBiomeId, false);
    }
  }

  setMapOpen(open) {
    this.showMap = !!open;
    document.body.classList.toggle('map-open', this.showMap);
    $('qi-map')?.classList.toggle('active', this.showMap);
    if (this.showMap) {
      $('biome-banner')?.classList.add('hidden');
      $('weapon-toast')?.classList.add('hidden');
      this.advanceTutorial('map');
    }
    this.updateTutorialUI();
    this.updateQuestHUD();
  }

  syncTouchUI() {
    $('chk-touch-menu').checked = !!this.touchEnabled;
    const gpAutoHide = this.input?.gamepad?.connected && this.prefs.touchMode !== true;
    const active = this.touchEnabled && !gpAutoHide && this.mode === 'playing';
    $('touch-controls').classList.toggle('hidden', !active);
    document.body.classList.toggle('touch-active', active);
    document.body.classList.toggle('touch-mode', !!this.touchEnabled && !gpAutoHide);
    this.updateTutorialUI();
  }

  syncGamepadUI() {
    const gp = this.input?.gamepad;
    const connected = !!(gp && gp.connected);
    document.body.classList.toggle('gamepad-active', connected);
    const badge = $('gp-badge');
    if (badge) {
      if (connected) {
        badge.textContent = `🎮 ${gp.name}`;
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }
    const pauseBadge = $('gp-pause-status');
    if (pauseBadge) {
      pauseBadge.textContent = connected ? `🎮 ${gp.name} Connected` : '🎮 No Controller Connected';
    }
  }

  syncPeacefulUI() {
    const chk = $('chk-peaceful-menu');
    if (chk) chk.checked = !!this.peacefulMode;
    const btn = $('btn-toggle-peaceful-pause');
    if (btn) btn.textContent = `PEACEFUL: ${this.peacefulMode ? 'ON' : 'OFF'}`;
  }

  syncSettingsUI() {
    const mBtn = $('btn-toggle-music-pause');
    if (mBtn) mBtn.textContent = `MUSIC: ${this.musicEnabled ? 'ON' : 'OFF'}`;
    const sBtn = $('btn-toggle-sfx-pause');
    if (sBtn) sBtn.textContent = `SFX: ${this.sfxEnabled ? 'ON' : 'OFF'}`;
    const kBtn = $('btn-toggle-shake-pause');
    if (kBtn) kBtn.textContent = `SHAKE: ${this.shakeEnabled ? 'ON' : 'OFF'}`;
  }

  cycleDifficulty() {
    const order = ['normal', 'hard', 'nightmare'];
    const idx = order.indexOf(this.difficulty);
    this.difficulty = order[(idx + 1) % order.length];
    this.prefs.difficulty = this.difficulty;
    savePrefs(this.prefs);
    this.syncDiffUI();
  }

  syncDiffUI() {
    const label = this.getDiffConfig().label;
    const menuBtn = $('btn-diff-menu');
    if (menuBtn) menuBtn.querySelector('span').textContent = `DIFFICULTY: ${label}`;
    const pauseBtn = $('btn-diff-pause');
    if (pauseBtn) pauseBtn.textContent = `DIFF: ${label}`;
  }

  syncMuteIcon() {
    $('btn-mute').textContent = sfx.muted && !this.musicEnabled ? '🔇' : '🔊';
  }

  updateMenuButtons() {
    const latest = getLatestSave();
    const contBtn = $('btn-continue');
    if (latest) {
      contBtn.classList.remove('hidden');
      const d = latest.data;
      const asc = d.ascension ? ` • NG+${d.ascension}` : '';
      $('continue-meta').textContent = `Slot ${latest.slot + 1}${asc} • ${d.biomeName || 'Surface'} • ${d.bestDepth || 0}m • ${d.sigils?.length || 0}/4 Sigils • ${d.relics?.length || 0}/${RELICS.length} Relics`;
    } else {
      contBtn.classList.add('hidden');
    }
  }

  openPause() {
    this.autoSave();
    this.prevModalMode = 'paused';
    const critPct = Math.round((0.16 + (this.upgrades.crit || 0) * 0.06 + (this.relics.length >= 12 ? 0.10 : 0)) * 100);
    const armorPct = Math.min(42, (this.upgrades.armor || 0) * 7);
    $('pause-stats').innerHTML = this.buildStatBoxes([
      ['Depth', `${yToDepthMeters(this.player.y)}m`],
      ['LV / Sigils', `LV ${this.level} • ${this.sigils.length}/4`],
      ['Secrets', `${this.secretsFound.length}/${this.world.secretRooms?.length || 12}`],
      ['Gold / Gems', `${this.gold} / ${this.gems}`],
      ['Armor / Crit', `-${armorPct}% / ${critPct}%`],
      ['Time', formatTime(this.playTimeSec)],
    ]);
    const rc = $('pause-relic-count');
    if (rc) rc.textContent = `${this.relics.length}/${RELICS.length}`;
    $('pause-relics').innerHTML = RELICS.map((r) => {
      const found = this.relics.includes(r.id);
      return `<div class="relic-dot-chip ${found ? 'found' : ''}" title="${found ? r.name : `Unknown (${r.biome})`}">${found ? r.icon : '·'}</div>`;
    }).join('');
    this.setMode('paused');
  }

  openSavesModal(purpose) {
    this.prevModalMode = this.mode === 'saves' ? 'menu' : this.mode;
    this.savesMode = purpose;
    $('saves-title').textContent = purpose === 'save' ? 'SAVE TO SLOT' : purpose === 'new' ? 'CHOOSE SLOT FOR NEW RUN' : 'LOAD / SAVE SLOTS';
    this.renderSlotsList();
    this.setMode('saves');
  }

  renderSlotsList() {
    const store = getSaveStore();
    const el = $('slots-list');
    el.innerHTML = '';
    for (let i = 0; i < SLOT_COUNT; i++) {
      const s = store.slots[i];
      const card = document.createElement('div');
      card.className = `slot-card ${i === this.activeSlot ? 'active-slot' : ''}`;
      if (s) {
        const dt = new Date(s.updatedAt || Date.now()).toLocaleDateString();
        const asc = s.ascension ? ` • NG+${s.ascension}` : '';
        card.innerHTML = `
          <div class="slot-info">
            <h3>SLOT ${i + 1}${asc} — ${s.biomeName || 'SURFACE CAMP'}</h3>
            <p class="slot-meta">Depth ${s.bestDepth || 0}m • Gold ${s.gold || 0} • Sigils ${s.sigils?.length || 0}/4 • Relics ${s.relics?.length || 0}/${RELICS.length} • ${formatTime(s.playTimeSec)} • ${dt}</p>
          </div>
          <div class="slot-actions"></div>
        `;
        const actions = card.querySelector('.slot-actions');
        if (this.savesMode === 'save') {
          const btn = document.createElement('button');
          btn.className = 'btn btn-primary btn-sm';
          btn.textContent = 'OVERWRITE';
          btn.onclick = () => {
            this.activeSlot = i;
            this.autoSave(`✓ Saved to Slot ${i + 1}`);
            sfx.save();
            this.renderSlotsList();
          };
          actions.appendChild(btn);
        } else if (this.savesMode === 'new') {
          const btn = document.createElement('button');
          btn.className = 'btn btn-primary btn-sm';
          btn.textContent = 'START NEW';
          btn.onclick = () => {
            this.activeSlot = i;
            const fresh = createEmptySave();
            saveToSlot(i, fresh);
            this.startSession(fresh);
          };
          actions.appendChild(btn);
        } else {
          const btn = document.createElement('button');
          btn.className = 'btn btn-primary btn-sm';
          btn.textContent = 'LOAD';
          btn.onclick = () => {
            this.activeSlot = i;
            this.startSession(s);
          };
          actions.appendChild(btn);
        }
        const del = document.createElement('button');
        del.className = 'btn btn-danger btn-sm';
        del.textContent = 'DEL';
        del.onclick = () => {
          deleteSlot(i);
          this.renderSlotsList();
          this.updateMenuButtons();
        };
        actions.appendChild(del);
      } else {
        card.innerHTML = `
          <div class="slot-info">
            <h3>SLOT ${i + 1} — EMPTY</h3>
            <p class="slot-meta">No expedition recorded</p>
          </div>
          <div class="slot-actions"></div>
        `;
        const actions = card.querySelector('.slot-actions');
        const btn = document.createElement('button');
        btn.className = 'btn btn-secondary btn-sm';
        btn.textContent = this.savesMode === 'save' ? 'SAVE HERE' : 'NEW RUN';
        btn.onclick = () => {
          this.activeSlot = i;
          if (this.savesMode === 'save') {
            this.autoSave(`✓ Saved to Slot ${i + 1}`);
            sfx.save();
            this.renderSlotsList();
          } else {
            const fresh = createEmptySave();
            saveToSlot(i, fresh);
            this.startSession(fresh);
          }
        };
        actions.appendChild(btn);
      }
      el.appendChild(card);
    }
  }

  openAnvil(tab = 'upgrades') {
    this.anvilTab = tab;
    this.renderAnvil();
    this.setMode('anvil');
  }

  renderAnvil() {
    $('anvil-gold').textContent = this.gold;
    document.querySelectorAll('[data-anvil-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.anvilTab === this.anvilTab);
    });
    const list = $('upgrade-list');
    list.innerHTML = '';

    if (this.anvilTab === 'supplies') {
      const nextRelic = RELICS.find((r) => !this.relics.includes(r.id));
      const shopItems = [
        {
          icon: '🧪', name: 'HEALING POTION', desc: 'Restores 50% Max HP anytime [H].',
          have: `${this.potions}/6`, cost: 40, can: this.potions < 6 && this.gold >= 40,
          buy: () => { this.gold -= 40; this.potions++; sfx.potion(); this.toast('+1 Healing Potion'); },
        },
        {
          icon: '⚗', name: 'ELIXIR OF SPEED', desc: '+42% run speed & super energy regen for 15s [R].',
          have: `${this.elixirs}/4`, cost: 55, can: this.elixirs < 4 && this.gold >= 55,
          buy: () => { this.gold -= 55; this.elixirs++; sfx.bloomChime(); this.toast('+1 Elixir of Speed'); },
        },
        {
          icon: '🧨', name: 'TNT DYNAMITE', desc: 'Arcing blast that shatters rock walls & foes [G].',
          have: `${this.bombs}/10`, cost: 45, can: this.bombs < 10 && this.gold >= 45,
          buy: () => { this.gold -= 45; this.bombs++; sfx.rockClink(); this.toast('+1 TNT Dynamite'); },
        },
        {
          icon: '🕯', name: 'TORCH BUNDLE ×3', desc: 'Place permanent glowing torches underground [T].',
          have: `${this.torches}/12`, cost: 25, can: this.torches < 12 && this.gold >= 25,
          buy: () => { this.gold -= 25; this.torches = Math.min(12, this.torches + 3); sfx.torch(); this.toast('+3 Torches'); },
        },
        {
          icon: '🧭', name: 'RELIC COMPASS PING',
          desc: nextRelic ? `Locks your edge compass onto ${nextRelic.biome.toUpperCase()} relic (${this.relics.length}/${RELICS.length} found).` : `All ${RELICS.length} Ancient Relics found!`,
          have: this.hintedRelic ? 'ACTIVE' : 'OFF', cost: 55,
          can: !!nextRelic && this.hintedRelic !== nextRelic.id && this.gold >= 55,
          buy: () => {
            this.gold -= 55;
            this.hintedRelic = nextRelic.id;
            sfx.gem();
            this.toast(`Compass locked on ${nextRelic.biome.toUpperCase()} Relic!`);
          },
        },
      ];
      for (const s of shopItems) {
        const card = document.createElement('div');
        card.className = 'upg-card';
        card.innerHTML = `
          <div>
            <div class="upg-title-row">
              <strong>${s.icon} ${s.name}</strong>
              <span class="upg-lvl">${s.have}</span>
            </div>
            <p class="upg-desc">${s.desc}</p>
          </div>
          <button class="btn ${s.can ? 'btn-primary' : 'btn-ghost'} btn-sm" ${s.can ? '' : 'disabled'}>
            BUY • ${s.cost}g
          </button>
        `;
        if (s.can) {
          card.querySelector('button').onclick = () => {
            s.buy();
            this.autoSave();
            this.renderAnvil();
            this.updateHUD();
          };
        }
        list.appendChild(card);
      }
      return;
    }

    for (const u of UPGRADES) {
      const lvl = this.upgrades[u.id] || 0;
      const maxed = lvl >= u.maxLevel;
      const cost = maxed ? 0 : getUpgradeCost(u, lvl);
      const canBuy = !maxed && this.gold >= cost;
      const pips = Array.from({ length: u.maxLevel }, (_, k) =>
        `<span class="upg-pip ${k < lvl ? 'filled' : ''}"></span>`
      ).join('');
      const card = document.createElement('div');
      card.className = 'upg-card';
      card.innerHTML = `
        <div>
          <div class="upg-title-row">
            <strong>${u.icon} ${u.name}</strong>
            <span class="upg-lvl">LV ${lvl}/${u.maxLevel}</span>
          </div>
          <p class="upg-desc">${u.desc}</p>
          <div class="upg-pips">${pips}</div>
        </div>
        <button class="btn ${canBuy ? 'btn-primary' : 'btn-ghost'} btn-sm" ${canBuy ? '' : 'disabled'}>
          ${maxed ? 'MAXED' : `FORGE • ${cost}g`}
        </button>
      `;
      if (canBuy) {
        card.querySelector('button').onclick = () => {
          this.gold -= cost;
          this.upgrades[u.id] = lvl + 1;
          if (u.id === 'hp') {
            this.player.maxHp += 25;
            this.player.hp = this.player.maxHp;
          } else if (u.id === 'energy') {
            this.player.maxEnergy = 100 + this.upgrades.energy * 20;
            this.player.energy = this.player.maxEnergy;
          }
          sfx.fanfare();
          this.toast(`Upgraded ${u.name}!`);
          this.autoSave();
          this.renderAnvil();
          this.updateHUD();
        };
      }
      list.appendChild(card);
    }
  }

  renderWeaponBar() {
    const bar = $('weapon-bar');
    bar.innerHTML = '';
    WEAPONS.forEach((w, idx) => {
      const unlocked = this.unlockedWeapons.includes(w.id);
      const active = this.player.equippedWeapon === w.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `weapon-slot ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}`;
      btn.title = unlocked ? `${w.name}: ${w.desc}` : `${w.name} (Find chest underground)`;
      const keyLbl = idx < 9 ? `${idx + 1}` : idx === 9 ? '0' : '-';
      btn.innerHTML = `<span class="w-key">${keyLbl}</span><span class="w-ico">${w.icon}</span><span class="w-name">${w.name}</span>`;
      if (unlocked) {
        btn.addEventListener('click', () => {
          sfx.unlock();
          this.equipWeapon(w.id);
        });
      }
      bar.appendChild(btn);
    });
    const cur = getWeapon(this.player.equippedWeapon);
    $('t-attack-icon').textContent = cur.icon;
  }

  equipWeapon(id) {
    if (!this.unlockedWeapons.includes(id) || this.player.equippedWeapon === id) return;
    this.player.equippedWeapon = id;
    sfx.weaponSwitch();
    this.renderWeaponBar();
    const w = getWeapon(id);
    const toast = $('weapon-toast');
    if (toast && w) {
      toast.textContent = `${w.icon} ${w.name} • ${w.desc.split('.')[0]}`;
      toast.classList.remove('hidden');
      this.weaponToastTimer = 1.9;
    }
    requestAnimationFrame(() => {
      document.querySelector('.weapon-slot.active')?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    });
  }

  buildStatBoxes(pairs) {
    return pairs.map(([lbl, val]) => `<div class="stat-box"><div class="s-val">${val}</div><div class="s-lbl">${lbl}</div></div>`).join('');
  }

  toast(msg) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    $('toast-container').appendChild(el);
    setTimeout(() => el.remove(), 2900);
  }

  showBiomeBanner(biome) {
    const b = $('biome-banner');
    $('banner-depth').textContent = `${biome.minDepth}m — ${biome.maxDepth}m`;
    $('banner-title').textContent = biome.name;
    $('banner-sub').textContent = biome.subtitle;
    b.classList.remove('hidden');
    // Restart animation
    b.style.animation = 'none';
    void b.offsetWidth;
    b.style.animation = '';
  }

  showEventBanner(def) {
    const b = $('biome-banner');
    $('banner-depth').textContent = `★ SPECIAL EVENT`;
    $('banner-title').textContent = `${def.icon} ${def.title}`;
    $('banner-sub').textContent = def.subtitle;
    b.classList.remove('hidden');
    b.style.animation = 'none';
    void b.offsetWidth;
    b.style.animation = '';
  }

  // ==================== RESPONSIVE VIEWPORT ====================
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.round(window.visualViewport?.width || window.innerWidth);
    this.viewH = Math.round(window.visualViewport?.height || window.innerHeight);
    this.canvas.width = Math.floor(this.viewW * dpr);
    this.canvas.height = Math.floor(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Smart camera zoom: ideal sightlines across desktop, iPad, iPhone portrait & landscape
    const minDim = Math.min(this.viewW, this.viewH);
    if (this.viewW < 460) {
      this.cam.zoom = 0.64; // iPhone portrait: generous horizontal room
    } else if (this.viewW < 560) {
      this.cam.zoom = 0.7; // larger phone portrait
    } else if (minDim < 460) {
      this.cam.zoom = 0.68; // iPhone landscape: crisp vertical & horizontal visibility
    } else if (this.viewW < 1050) {
      this.cam.zoom = 0.94; // iPad / compact laptop
    } else {
      this.cam.zoom = 1.06; // desktop crispness
    }
  }

  snapCameraTo(wx, wy) {
    const visW = this.viewW / this.cam.zoom;
    const visH = this.viewH / this.cam.zoom;
    this.cam.x = Math.max(0, Math.min(WORLD_COLS * TILE - visW, wx - visW / 2));
    this.cam.y = Math.max(0, Math.min(WORLD_ROWS * TILE - visH, wy - visH * 0.52));
  }

  // ==================== MAIN LOOP ====================
  loop(ts) {
    try {
      const rawDt = (ts - this.lastFrameTs) / 1000;
      this.lastFrameTs = ts;
      const dt = Math.min(0.05, Math.max(0, rawDt));
      this.time += dt;
      this.input.pollGamepad(dt, this.mode);

      if (this.hitStop > 0) {
        this.hitStop -= dt;
      } else if (this.mode === 'playing') {
        this.accumulator += dt;
        const step = 1 / 60;
        while (this.accumulator >= step) {
          this.update(step);
          this.accumulator -= step;
        }
      } else if (this.mode === 'menu') {
        // Gentle living surface camera sway
        this.player.animRow = 'idle';
        this.player.animFrame = (this.time * 2.2) % 5;
        const targetX = this.world.spawnX + 190 + Math.sin(this.time * 0.25) * 90;
        const targetY = this.world.spawnY - 40;
        this.snapCameraTo(targetX, targetY);
      }

      this.renderer.render(this.ctx, this.viewW, this.viewH, this.cam, this.world, this, this.time);
    } catch (err) {
      console.error('Game loop error:', err);
    } finally {
      requestAnimationFrame((nts) => this.loop(nts));
    }
  }

  // ==================== SIMULATION ====================
  update(dt) {
    this.playTimeSec += dt;
    this.input.tick(dt);
    this.levelUpFlash = Math.max(0, (this.levelUpFlash || 0) - dt * 1.4);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.streakTimer > 0) {
      this.streakTimer -= dt;
      if (this.streakTimer <= 0) this.streak = 0;
    }
    if (this.saveDotTimer > 0) {
      this.saveDotTimer -= dt;
      if (this.saveDotTimer <= 0) $('save-dot')?.classList.add('hidden');
    }
    if (this.weaponToastTimer > 0) {
      this.weaponToastTimer -= dt;
      if (this.weaponToastTimer <= 0) $('weapon-toast')?.classList.add('hidden');
    }

    if (this.input.consumePause()) {
      if (this.showMap) {
        this.setMapOpen(false);
      } else {
        this.openPause();
      }
      return;
    }
    if (this.input.consumeMap()) {
      this.setMapOpen(!this.showMap);
      sfx.rockClink();
    }
    if (this.input.consumeCodex()) {
      this.openCodex();
      return;
    }
    if (this.input.consumePotion()) this.usePotion();
    if (this.input.consumeElixir()) this.useElixir();
    if (this.input.consumeBomb()) this.throwTNT();
    if (this.input.consumeTorch()) this.placeTorch();

    // Weapon switching
    const wSel = this.input.consumeWeaponSelect();
    if (wSel !== null && WEAPONS[wSel]) {
      this.equipWeapon(WEAPONS[wSel].id);
    }
    const wCyc = this.input.consumeWeaponCycle();
    if (wCyc !== 0 && this.unlockedWeapons.length > 1) {
      const i = this.unlockedWeapons.indexOf(this.player.equippedWeapon);
      const next = (i + wCyc + this.unlockedWeapons.length) % this.unlockedWeapons.length;
      this.equipWeapon(this.unlockedWeapons[next]);
    }

    this.updatePlayer(dt);
    this.updateWorldProps(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateShockwaves(dt);
    this.updateDrops(dt);
    this.updateWorldInteractions(dt);
    this.updateAfterimages(dt);
    this.particles.update(dt);
    this.updateCamera(dt);
    this.processBanners(dt);

    // Biome tracking, depth milestones, campfire heal, special events, music & ambience
    const depthM = yToDepthMeters(this.player.y);
    if (depthM > this.bestDepth) {
      this.bestDepth = depthM;
      this.checkQuests();
    }
    for (const ms of [1500, 3000, 5000, 7500, 10000, 12000, 14000]) {
      if (depthM >= ms && !this.milestonesReached.includes(ms)) {
        this.milestonesReached.push(ms);
        sfx.milestone();
        this.gold += Math.round(ms / 40);
        this.grantXp(45);
        this.toast(`🚩 MILESTONE ${ms.toLocaleString()}m! +${Math.round(ms / 40)}g`);
        if (ms >= 3000) this.unlockAchievement('a_depth3k');
        if (ms >= 5000) this.unlockAchievement('a_depth5k');
        if (ms >= 10000) this.unlockAchievement('a_depth10k');
        if (ms >= 12000) this.unlockAchievement('a_depth12k');
      }
    }
    // Cozy Surface Campfire auto-heal (+10 HP/s within 72px)
    if (this.world.campfires && this.player.hp < this.player.maxHp) {
      let nearFire = false;
      for (const cf of this.world.campfires) {
        if (Math.hypot(this.player.x - cf.x, this.player.y - (cf.y - 16)) < 72) {
          nearFire = true;
          break;
        }
      }
      if (nearFire) {
        this.campfireHealTimer = (this.campfireHealTimer || 0) + dt;
        if (this.campfireHealTimer >= 1.0) {
          this.campfireHealTimer = 0;
          const amt = Math.min(10, this.player.maxHp - this.player.hp);
          this.player.hp += amt;
          sfx.campfire();
          this.particles.text(this.player.x, this.player.y - 34, `+${amt} HP`, '#ffb366', 12, 0.7);
          this.unlockAchievement('a_camp');
        }
      } else {
        this.campfireHealTimer = 0;
      }
    }
    const biome = getBiomeAtDepth(depthM);
    if (biome.id !== this.currentBiomeId) {
      this.currentBiomeId = biome.id;
      this.queueBanner('biome', biome);
      if (!this.visitedBiomes.includes(biome.id)) {
        this.visitedBiomes.push(biome.id);
        this.grantXp(35);
        if (biome.id === 'citadel') this.unlockAchievement('a_core_citadel');
        if (this.visitedBiomes.length >= 13) this.unlockAchievement('a_biomes');
      }
      this.events.onBiomeEntered(biome.id, this);
    }
    this.events.update(dt, this, biome.id);
    sfx.updateAmbient(biome.id, biome.ambientFreq, true);
    music.setBiome(this.bossEngaged ? 'boss_final' : biome.id, this.musicEnabled && !sfx.muted && this.mode === 'playing');

    this.updateHUD(depthM, biome);
  }

  getTileAt(wx, wy) {
    const c = Math.floor(wx / TILE);
    const r = Math.floor(wy / TILE);
    if (c < 0 || c >= WORLD_COLS || r < 0 || r >= WORLD_ROWS) return T.OBSIDIAN;
    return this.world.tiles[r * WORLD_COLS + c];
  }

  damageTile(c, r, minePower) {
    if (c < 0 || c >= WORLD_COLS || r < 0 || r >= WORLD_ROWS) return false;
    const t = this.world.tiles[r * WORLD_COLS + c];
    if (!isBreakableTile(t)) return false;

    const key = `${c},${r}`;
    const maxHp = t === T.BREAK_DIRT ? 2 : t === T.COPPER_ORE ? 2 : t === T.GOLD_ORE ? 3 : t === T.BREAK_ROCK ? 4 : t === T.MYTHRIL_ORE ? 6 : 5;
    let entry = this.tileHp.get(key);
    if (!entry) {
      entry = { hp: maxHp, maxHp };
      this.tileHp.set(key, entry);
    }
    const dmg = Math.max(1, minePower || 1);
    entry.hp -= dmg;

    const cx = (c + 0.5) * TILE;
    const cy = (r + 0.5) * TILE;
    const col = t === T.BREAK_DIRT ? '#8b5c34'
      : t === T.COPPER_ORE ? '#e08b4f'
      : t === T.GOLD_ORE ? '#f4b93b'
      : t === T.GEM_ORE ? '#4ad7f7'
      : t === T.MYTHRIL_ORE ? '#b57cff'
      : '#6c849c';

    if (entry.hp > 0) {
      this.particles.burst(cx, cy, 4, col, 130, 0.28, 3, 420);
      sfx.rockClink();
      this.shake(1.8);
      return false;
    }

    this.tileHp.delete(key);
    this.world.tiles[r * WORLD_COLS + c] = T.AIR;
    this.brokenTilesSet.add(key);
    this.blocksMined++;
    this.particles.burst(cx, cy, 12, col, 210, 0.45, 5, 620);
    sfx.rockBreak();
    this.shake(3.5);
    this.unlockAchievement('a_miner');
    this.checkQuests();

    if (t === T.COPPER_ORE) {
      this.spawnDrop(cx, cy - 8, 'gold', 20);
      this.grantXp(10, cx, cy);
    } else if (t === T.GOLD_ORE) {
      this.spawnDrop(cx, cy - 8, 'gold', 25);
      this.spawnDrop(cx + 8, cy - 4, 'gold', 15);
      this.grantXp(12, cx, cy);
    } else if (t === T.GEM_ORE) {
      this.spawnDrop(cx, cy - 8, 'gem', 45);
      this.spawnDrop(cx - 8, cy - 4, 'gold', 20);
      this.grantXp(18, cx, cy);
    } else if (t === T.MYTHRIL_ORE) {
      this.spawnDrop(cx, cy - 8, 'gem', 85);
      this.spawnDrop(cx + 8, cy - 4, 'gold', 45);
      this.grantXp(35, cx, cy);
    } else {
      this.grantXp(5, cx, cy);
    }
    return true;
  }

  spawnDrop(x, y, kind, val) {
    // Bug fix #3: avoid spawning loot inside a solid neighbor tile
    let sx = x;
    let sy = y;
    if (isSolidTile(this.getTileAt(sx, sy))) sy -= 18;
    this.drops.push({
      x: sx, y: sy,
      vx: (Math.random() - 0.5) * 180,
      vy: -220 - Math.random() * 90,
      kind, val, life: 24,
    });
  }

  updatePlayer(dt) {
    const p = this.player;
    p.attackCd = Math.max(0, p.attackCd - dt);
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.attackSwingTimer = Math.max(0, p.attackSwingTimer - dt);
    p.dropThroughTimer = Math.max(0, p.dropThroughTimer - dt);
    p.overdriveTimer = Math.max(0, (p.overdriveTimer || 0) - dt);
    p.elixirTimer = Math.max(0, (p.elixirTimer || 0) - dt);
    p.slowTimer = Math.max(0, (p.slowTimer || 0) - dt);

    // Smooth energy regen (faster with battery upgrade & Elixir Haste!)
    const regenRate = 16 + (this.upgrades.energy || 0) * 6 + ((p.elixirTimer || 0) > 0 ? 20 : 0);
    p.energy = Math.min(p.maxEnergy, p.energy + regenRate * dt);

    // Squash & stretch recovery
    p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
    p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);

    // Wide forgiving ladder overlap check (head, mid, lower body, boot soles + top-deck peek when pressing Down)
    const sampleYs = [p.y - p.h / 2 + 4, p.y, p.y + p.h / 2 - 4, p.y + p.h / 2 + 2];
    if (this.input.down) sampleYs.push(p.y + p.h / 2 + 8);
    const sampleXs = [p.x, p.x - 14, p.x + 14];
    let foundLadderCol = -1;
    let bodyOnLadder = false;
    for (let yi = 0; yi < sampleYs.length; yi++) {
      for (let xi = 0; xi < sampleXs.length; xi++) {
        if (this.getTileAt(sampleXs[xi], sampleYs[yi]) === T.LADDER) {
          if (foundLadderCol === -1) foundLadderCol = Math.floor(sampleXs[xi] / TILE);
          if (yi < 4) bodyOnLadder = true;
        }
      }
    }
    p.nearLadder = foundLadderCol !== -1;
    const ladderCol = foundLadderCol !== -1 ? foundLadderCol : Math.floor(p.x / TILE);
    document.querySelectorAll('.t-ladder').forEach((el) => el.classList.toggle('near-ladder', p.nearLadder));

    // Check if player is inside a Low-Gravity Rift Zone (Dynamo Rift / Temporal Abyss!)
    let activeLowGrav = null;
    if (this.world.lowGravZones) {
      for (const z of this.world.lowGravZones) {
        if (p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h) {
          activeLowGrav = z;
          break;
        }
      }
    }
    p.inLowGrav = activeLowGrav;
    if (activeLowGrav) this.unlockAchievement('a_lowgrav');

    const moveDir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const overdriveBoost = (p.overdriveTimer || 0) > 0 ? 1.28 : 1.0;
    const elixirBoost = (p.elixirTimer || 0) > 0 ? 1.42 : 1.0;
    const pulseBoost = this.events?.active?.id === 'core_pulse' ? 1.15 : 1.0;
    const webMult = (p.slowTimer || 0) > 0 ? 0.62 : 1.0;
    const relicSpd = this.relics.length >= 20 ? 1.20 : 1.0;
    const speedBonus = (1 + (this.upgrades.boots || 0) * 0.08) * overdriveBoost * elixirBoost * pulseBoost * webMult * relicSpd;
    const maxRun = PHYSICS.runSpeed * speedBonus;

    p.ladderBoostTimer = Math.max(0, (p.ladderBoostTimer || 0) - dt);
    p.ladderRegrabCd = Math.max(0, (p.ladderRegrabCd || 0) - dt);
    p.ladderSliding = false;

    const wantClimbInput = this.input.up || this.input.down;
    // Automatically catch the ladder whenever airborne/stepping over it (no free-fall!),
    // or whenever pressing Up/Down near it.
    const autoCatchLadder = bodyOnLadder && !p.grounded && p.dashTimer <= 0;

    if (moveDir !== 0 && p.grounded) this.advanceTutorial('move');

    if (p.nearLadder && p.ladderRegrabCd <= 0 && (wantClimbInput || autoCatchLadder)) {
      if (!p.onLadder) {
        p.onLadder = true;
        p.groundPounding = false;
        p.vy = 0;
        p.vx = 0;
        p.ladderRungTimer = 0.08;
        this.input.clearJumpBuffer?.();
        sfx.rung();
        this.advanceTutorial('ladder');
      }
      p.lastLadderTime = this.time;
      p.jumpsLeft = this.getMaxAirJumps();
    } else if (!p.nearLadder) {
      // Smooth top-of-ladder mantle hop when climbing straight off the top rung!
      if (p.onLadder && this.input.up && p.vy < 0) {
        p.vy = -220;
        p.scaleX = 0.88;
        p.scaleY = 1.15;
        sfx.jump(false);
      }
      p.onLadder = false;
      p.ladderBoostTimer = 0;
    }

    // Dash input: normal dash OR Ladder Boost / Fast Slide when climbing!
    if (this.input.consumeDash() && p.dashCd <= 0 && p.dashTimer <= 0) {
      this.advanceTutorial('dash');
      if (p.onLadder && (this.input.up || this.input.down)) {
        if (this.input.up && p.energy >= PHYSICS.ladderBoostCost) {
          p.energy -= PHYSICS.ladderBoostCost;
          p.ladderBoostTimer = PHYSICS.ladderBoostDur;
          p.dashCd = 0.32;
          p.scaleX = 0.82;
          p.scaleY = 1.24;
          sfx.ladderBoost();
          this.particles.ring(p.x, p.y + p.h / 2 - 4, '#ffe175', 26, 0.25, 3);
        } else if (this.input.down) {
          p.ladderSliding = true;
          p.dashCd = 0.12;
          sfx.dash();
        }
      } else if (p.energy >= PHYSICS.dashCost) {
        p.energy -= PHYSICS.dashCost;
        p.dashTimer = PHYSICS.dashDur;
        p.dashCd = PHYSICS.dashCooldown;
        p.invuln = Math.max(p.invuln, PHYSICS.dashDur + 0.16);
        p.onLadder = false;
        p.groundPounding = false;
        p.ladderBoostTimer = 0;
        p.ladderRegrabCd = 0.26;
        if (moveDir !== 0) p.facing = moveDir;
        p.vx = p.facing * PHYSICS.dashSpeed;
        p.vy = 0;
        p.scaleX = 1.24;
        p.scaleY = 0.82;
        sfx.dash();
        this.particles.burst(p.x, p.y + 8, 8, '#e8dcc8', 110, 0.28, 4, 80);
      }
    }

    if (p.dashTimer > 0) {
      p.dashTimer -= dt;
      this.afterimages.push({ x: p.x, y: p.y + p.h / 2, row: p.animRow, frame: p.animFrame, flip: p.facing < 0, alpha: 0.7, tilt: p.tilt || 0 });
    } else if (p.onLadder) {
      p.lastLadderTime = this.time;
      const climbDir = (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0);
      const ladderCenterX = (ladderCol + 0.5) * TILE;
      // Fast ladder slide when holding down + dash OR during boost climb
      const slideHeld = this.input.down && (this.input.keys.has('ShiftLeft') || this.input.keys.has('ShiftRight') || this.input.keys.has('KeyK') || this.input.keys.has('KeyX') || this.input.touch.has('dash'));
      if (p.ladderBoostTimer > 0) {
        p.vy = -PHYSICS.ladderBoostSpeed;
        this.afterimages.push({ x: p.x, y: p.y + p.h / 2, row: 'climb', frame: p.animFrame, flip: false, alpha: 0.55, tilt: 0 });
      } else if (slideHeld || p.ladderSliding) {
        p.ladderSliding = true;
        p.vy = PHYSICS.ladderSlideSpeed;
        if (Math.random() < 0.55) {
          this.particles.burst(p.x + (Math.random() - 0.5) * 14, p.y + 4, 1, '#e6b873', 45, 0.24, 3, 180);
        }
        this.afterimages.push({ x: p.x, y: p.y + p.h / 2, row: 'climb', frame: 0, flip: false, alpha: 0.4, tilt: 0 });
      } else {
        p.vy = climbDir * PHYSICS.climbSpeed;
      }

      // Smooth auto-center snap onto ladder rails when climbing vertically (still allows walking off sideways!)
      if (moveDir === 0) {
        p.vx = (ladderCenterX - p.x) * 10;
      } else {
        p.vx = moveDir * maxRun * 0.62;
        p.facing = moveDir;
      }

      // Wooden rung click SFX synced to alternating hand-over-hand steps
      if (Math.abs(p.vy) > 30 && !p.ladderSliding) {
        p.ladderRungTimer = (p.ladderRungTimer || 0) - dt;
        if (p.ladderRungTimer <= 0) {
          p.ladderRungTimer = p.ladderBoostTimer > 0 ? 0.11 : 0.2;
          sfx.rung();
        }
      }

      // Directional jump-off / vault ONLY on explicit Space or Touch JUMP (never W/ArrowUp!)
      if (this.input.consumeExplicitJump()) {
        p.onLadder = false;
        p.ladderBoostTimer = 0;
        p.ladderRegrabCd = 0.22;
        p.vy = PHYSICS.jumpVel * 0.94;
        if (moveDir !== 0) {
          p.vx = moveDir * maxRun * 1.05;
          p.facing = moveDir;
        }
        p.scaleX = 0.82;
        p.scaleY = 1.22;
        sfx.jump(false);
        this.particles.burst(p.x, p.y + p.h / 2 - 4, 5, '#d9cbb3', 90, 0.22, 3, 200);
      }
    } else {
      // Horizontal run
      if (moveDir !== 0) {
        p.facing = moveDir;
        const acc = p.grounded ? PHYSICS.accelGround : PHYSICS.accelAir;
        p.vx += moveDir * acc * dt;
        if (Math.abs(p.vx) > maxRun) p.vx = Math.sign(p.vx) * maxRun;
      } else {
        const fr = p.grounded ? PHYSICS.frictionGround : 450;
        if (Math.abs(p.vx) <= fr * dt) p.vx = 0;
        else p.vx -= Math.sign(p.vx) * fr * dt;
      }

      // Drop through wooden one-way platform
      if (this.input.down && p.grounded) {
        const below = this.getTileAt(p.x, p.y + p.h / 2 + 4);
        if (below === T.WOOD_PLAT) {
          p.dropThroughTimer = 0.24;
          p.y += 4;
          p.grounded = false;
        }
      }

      // Wall-slide check on vertical solid cave walls!
      const wallL = isSolidTile(this.getTileAt(p.x - p.w / 2 - 3, p.y));
      const wallR = isSolidTile(this.getTileAt(p.x + p.w / 2 + 3, p.y));
      p.wallDir = wallL ? -1 : wallR ? 1 : 0;
      p.wallSliding = !p.grounded && !p.groundPounding && p.vy > 40 &&
        ((wallL && this.input.left) || (wallR && this.input.right));

      // Gravity (52% floaty leaping inside Low-Gravity Rift Zones!)
      const gMult = activeLowGrav ? activeLowGrav.gravMult : 1.0;
      const effMaxFall = activeLowGrav ? 480 : PHYSICS.maxFall;
      p.vy += PHYSICS.gravity * gMult * dt;
      if (p.wallSliding && p.vy > 180) p.vy = 180;
      else if (p.vy > effMaxFall && !p.groundPounding) p.vy = effMaxFall;

      // Coyote time
      if (p.grounded) {
        p.coyote = PHYSICS.coyoteTime;
        p.jumpsLeft = this.getMaxAirJumps();
      } else {
        p.coyote = Math.max(0, p.coyote - dt);
      }

      // Jump (ground/coyote, wall-jump, double/triple jump!)
      if (this.input.consumeJump()) {
        if (p.coyote > 0) {
          p.vy = PHYSICS.jumpVel;
          p.grounded = false;
          p.coyote = 0;
          p.jumpsLeft = this.getMaxAirJumps();
          p.scaleX = 0.8;
          p.scaleY = 1.24;
          sfx.jump(false);
          this.advanceTutorial('jump');
          this.particles.burst(p.x, p.y + p.h / 2, 6, '#d9cbb3', 95, 0.25, 3, 200);
        } else if (p.wallSliding && p.wallDir !== 0) {
          p.vy = PHYSICS.jumpVel * 0.96;
          p.vx = -p.wallDir * maxRun * 1.15;
          p.facing = -p.wallDir;
          p.wallSliding = false;
          p.scaleX = 0.8;
          p.scaleY = 1.24;
          sfx.wallJump();
          this.particles.burst(p.x + p.wallDir * (p.w / 2), p.y, 7, '#d9cbb3', 110, 0.25, 3, 180);
        } else if (p.jumpsLeft > 0) {
          p.vy = PHYSICS.doubleJumpVel;
          p.jumpsLeft--;
          p.scaleX = 0.78;
          p.scaleY = 1.26;
          sfx.jump(true);
          this.advanceTutorial('jump');
          this.particles.ring(p.x, p.y + p.h / 2, '#ffd875', 28, 0.24, 3);
        }
      }

      // Variable jump height cut
      if (!this.input.jumpHeld && p.vy < -240) {
        p.vy *= 0.9;
      }
    }

    // Aquifer shallow water buoyancy (gentle drag, splash & zero hard-fall damage!)
    const inWater = this.getTileAt(p.x, p.y + p.h / 2 - 6) === T.WATER_TOP || this.getTileAt(p.x, p.y + 4) === T.WATER_TOP;
    if (inWater !== !!p.wasInWater) {
      p.wasInWater = inWater;
      sfx.bubblePop();
      this.particles.burst(p.x, p.y + p.h / 2 - 4, 8, '#7de6ff', 135, 0.35, 3, 280);
    }
    if (inWater && !p.onLadder) {
      p.vx *= 0.94;
      if (p.vy > 210) p.vy = 210;
      if (Math.abs(p.vx) > 65 && Math.random() < 0.2) {
        this.particles.burst(p.x, p.y + p.h / 2 - 6, 1, '#7de6ff', 75, 0.25, 3, 240);
      }
    }

    // Move & collide horizontally
    const wasGrounded = p.grounded;
    p.x += p.vx * dt;
    this.resolveCollisionsX(p);

    // Move & collide vertically
    p.grounded = false;
    const prevBottom = p.y + p.h / 2;
    p.prevBottom = prevBottom;
    const fallSpeed = p.vy;
    p.y += p.vy * dt;
    this.resolveCollisionsY(p, prevBottom);

    if (p.grounded && !wasGrounded) {
      p.scaleX = p.groundPounding ? 1.38 : 1.2;
      p.scaleY = p.groundPounding ? 0.68 : 0.82;
      if (p.groundPounding) {
        p.groundPounding = false;
        sfx.groundPound();
        this.shake(9);
        this.particles.ring(p.x, p.y + p.h / 2, '#ffcf6b', 96, 0.32, 5);
        this.particles.burst(p.x, p.y + p.h / 2, 16, '#c89b6e', 240, 0.4, 4, 360);
        // Break tiles right beneath player + crates + AoE damage!
        const c = Math.floor(p.x / TILE);
        const r = Math.floor((p.y + p.h / 2 + 6) / TILE);
        this.damageTile(c, r, 3);
        this.damageTile(c - 1, r, 2);
        this.damageTile(c + 1, r, 2);
        if (this.world.crates) {
          for (const cr of this.world.crates) {
            if (!cr.broken && Math.hypot(cr.x - p.x, (cr.y - 16) - (p.y + p.h / 2)) < 96) this.breakCrate(cr);
          }
        }
        const levelBonus = 1 + (this.level - 1) * 0.05;
        const gpDmg = Math.round(36 * (1 + (this.upgrades.damage || 0) * 0.22) * levelBonus);
        for (const en of this.enemies) {
          if (en.dead) continue;
          const ey = en.fly ? en.y : en.y - en.h / 2;
          if (Math.hypot(en.x - p.x, ey - (p.y + p.h / 2)) < 105) {
            this.hitEnemy(en, gpDmg, Math.sign(en.x - p.x || 1) * 320, -240, { ignoreArmor: true });
          }
        }
      } else {
        sfx.land();
        this.particles.burst(p.x, p.y + p.h / 2, 5, '#c9baa2', 70, 0.22, 3, 220);
        // Bug Fix #1: 0.32s grace window after leaving a ladder prevents unfair slide-off fall damage!
        const recentLadder = (this.time - (p.lastLadderTime || -10)) < 0.32;
        const recentVent = (this.time - (p.lastVentTime || -10)) < 0.48;
        if (!this.peacefulMode && !recentLadder && !recentVent && !inWater && !p.inLowGrav && fallSpeed > 750 && (p.overdriveTimer || 0) <= 0) {
          const fDmg = Math.round(((fallSpeed - 700) / 10) * this.getDiffConfig().dmgMult);
          if (fDmg >= 6) {
            this.damagePlayer(fDmg, 0, -180);
            this.particles.text(p.x, p.y - 44, 'HARD FALL!', '#ffb86c', 12, 0.7);
          }
        }
      }
    }

    // Footsteps & sprint dust puffs
    if (p.grounded && Math.abs(p.vx) > 65) {
      p.stepTimer -= dt;
      if (p.stepTimer <= 0) {
        p.stepTimer = 0.24;
        sfx.step();
      }
      p.dustTimer = (p.dustTimer || 0) - dt;
      if (p.dustTimer <= 0 && Math.abs(p.vx) > 150) {
        p.dustTimer = 0.14;
        this.particles.burst(p.x - p.facing * 8, p.y + p.h / 2 - 2, 1, '#c9b89c', 38, 0.28, 3, -20);
      }
    }

    // Burn embers after lava hit
    if ((p.burnTimer || 0) > 0) {
      p.burnTimer -= dt;
      if (Math.random() < 0.35) this.particles.burst(p.x + (Math.random() - 0.5) * 20, p.y, 1, '#ff7d1c', 45, 0.3, 3, -90);
    }

    // Hazard checks (Spikes & Lava)
    const centerT = this.getTileAt(p.x, p.y + 10);
    const feetT = this.getTileAt(p.x, p.y + p.h / 2 - 2);
    const diffMult = this.getDiffConfig().dmgMult;
    if (centerT === T.SPIKE || feetT === T.SPIKE) {
      this.damagePlayer(Math.round(24 * diffMult), -p.facing * 240, -360);
    } else if (centerT === T.LAVA || feetT === T.LAVA) {
      p.burnTimer = 2.0;
      this.damagePlayer(Math.round(30 * diffMult), -p.facing * 160, -580);
      this.particles.burst(p.x, p.y + 12, 14, '#ff7d1c', 200, 0.4, 4, 300);
    }

    // Attack input
    const wantAtk = this.input.consumeAttack() || (this.input.attackHeld && p.equippedWeapon === 'drill') || (this.input.attackHeld && p.attackCd <= 0);
    if (wantAtk && p.attackCd <= 0) {
      this.performAttack();
    }

    // Smooth secondary motion: lean/tilt + breathing/stride bob
    const speedRatio = Math.max(-1, Math.min(1, p.vx / Math.max(1, maxRun)));
    let targetTilt = 0;
    let targetBob = 0;

    // Choose Player Sprite Animation Row (smoother cycle rates + crisp secondary motion!)
    if (p.victoryTimer > 0) {
      p.victoryTimer -= dt;
      p.animRow = 'victory';
      p.animFrame = 1;
      targetBob = -Math.abs(Math.sin(this.time * 7)) * 4;
    } else if (p.hitFlash > 0) {
      p.animRow = 'hurt';
      p.animFrame = p.invuln > 0.6 ? 2 : 0;
      targetTilt = -p.facing * 0.14;
    } else if (p.attackSwingTimer > 0) {
      p.animRow = 'attack';
      if (p.equippedWeapon === 'drill') {
        p.animFrame = 1 + (Math.floor(this.time * 22) % 2);
        targetTilt = p.facing * 0.08;
        targetBob = (Math.floor(this.time * 36) % 2) * 1.2;
      } else {
        const prog = 1 - p.attackSwingTimer / p.attackSwingDur;
        p.animFrame = prog < 0.25 ? 0 : prog < 0.55 ? 3 : 4;
        targetTilt = p.facing * (prog < 0.25 ? -0.1 : 0.12);
      }
    } else if (p.onLadder) {
      p.animRow = 'climb';
      if (p.ladderSliding) {
        p.animFrame = 0;
        targetBob = 1.5;
      } else if (Math.abs(p.vy) > 10) {
        p.animTimer += dt * (p.ladderBoostTimer > 0 ? 16 : 9);
        p.animFrame = p.animTimer % 4;
        targetBob = Math.sin(p.animTimer * Math.PI) * 1.2;
      } else if (Math.abs(p.vx) > 10) {
        p.animTimer += dt * 7;
        p.animFrame = p.animTimer % 4;
      } else {
        p.animFrame = Math.floor(p.animFrame) % 4;
        targetBob = Math.sin(this.time * 3.0) * 0.8;
      }
    } else if (!p.grounded) {
      p.animRow = 'jump';
      p.animFrame = p.vy < -110 ? 1 : p.vy < 110 ? 2 : 3;
      targetTilt = speedRatio * 0.1 + (p.vy < 0 ? -p.facing * 0.04 : p.facing * 0.04);
    } else if (Math.abs(p.vx) > 18) {
      p.animRow = 'run';
      p.animTimer += dt * (8.5 + Math.abs(speedRatio) * 5.0);
      p.animFrame = p.animTimer % 6;
      targetTilt = speedRatio * 0.08;
      targetBob = -Math.abs(Math.sin(p.animTimer * (Math.PI / 3))) * 1.4;
    } else {
      p.animRow = 'idle';
      p.animTimer += dt * 2.8;
      p.animFrame = p.animTimer % 3;
      targetBob = Math.sin(this.time * 3.4) * 1.3;
    }

    p.tilt = (p.tilt || 0) + (targetTilt - (p.tilt || 0)) * Math.min(1, dt * 16);
    p.bobY = (p.bobY || 0) + (targetBob - (p.bobY || 0)) * Math.min(1, dt * 18);
  }

  resolveCollisionsX(ent) {
    const hw = ent.w / 2;
    const hh = ent.h / 2 - 4;
    const r0 = Math.floor((ent.y - hh) / TILE);
    const r1 = Math.floor((ent.y + hh) / TILE);
    if (ent.vx > 0) {
      const c = Math.floor((ent.x + hw) / TILE);
      for (let r = r0; r <= r1; r++) {
        if (isSolidTile(this.world.tiles[r * WORLD_COLS + c])) {
          ent.x = c * TILE - hw - 0.01;
          ent.vx = 0;
          break;
        }
      }
    } else if (ent.vx < 0) {
      const c = Math.floor((ent.x - hw) / TILE);
      for (let r = r0; r <= r1; r++) {
        if (isSolidTile(this.world.tiles[r * WORLD_COLS + c])) {
          ent.x = (c + 1) * TILE + hw + 0.01;
          ent.vx = 0;
          break;
        }
      }
    }
  }

  resolveCollisionsY(ent, prevBottom) {
    const hw = ent.w / 2 - 3;
    const hh = ent.h / 2;
    const c0 = Math.floor((ent.x - hw) / TILE);
    const c1 = Math.floor((ent.x + hw) / TILE);

    if (ent.vy >= 0) {
      const r = Math.floor((ent.y + hh) / TILE);
      for (let c = c0; c <= c1; c++) {
        const t = this.world.tiles[r * WORLD_COLS + c];
        if (isSolidTile(t)) {
          ent.y = r * TILE - hh;
          ent.vy = 0;
          ent.grounded = true;
          return;
        }
        if (t === T.WOOD_PLAT && ent.dropThroughTimer <= 0 && !ent.onLadder && prevBottom <= r * TILE + 8) {
          ent.y = r * TILE - hh;
          ent.vy = 0;
          ent.grounded = true;
          return;
        }
      }
    } else if (ent.vy < 0) {
      const r = Math.floor((ent.y - hh) / TILE);
      for (let c = c0; c <= c1; c++) {
        if (isSolidTile(this.world.tiles[r * WORLD_COLS + c])) {
          ent.y = (r + 1) * TILE + hh;
          ent.vy = 0;
          return;
        }
      }
    }
  }

  performAttack() {
    const p = this.player;
    const w = getWeapon(p.equippedWeapon);

    // Ground Pound! Down + Attack while airborne and not on ladder
    if (!p.grounded && !p.onLadder && this.input.down && !p.groundPounding) {
      p.groundPounding = true;
      p.vy = 780;
      p.vx *= 0.25;
      p.scaleX = 0.8;
      p.scaleY = 1.28;
      p.attackCd = 0.35;
      sfx.dash();
      this.advanceTutorial('attack');
      return;
    }

    if (w.energyCost > 0 && p.energy < w.energyCost) {
      if (w.type === 'ranged' || w.type === 'bomb' || w.type === 'boomerang') {
        this.toast('Low energy!');
        p.attackCd = 0.2;
        return;
      }
    } else {
      p.energy = Math.max(0, p.energy - w.energyCost);
    }

    p.attackCd = w.cooldown;
    p.attackSwingDur = w.id === 'drill' ? 0.16 : 0.24;
    p.attackSwingTimer = p.attackSwingDur;
    this.advanceTutorial('attack');

    const levelBonus = 1 + (this.level - 1) * 0.05;
    const dmgMult = (1 + (this.upgrades.damage || 0) * 0.22) * levelBonus;
    const dmg = Math.round(w.damage * dmgMult);

    if (w.id === 'pickaxe') sfx.pickaxe();
    else if (w.id === 'drill') sfx.drill();
    else if (w.id === 'blaster') sfx.blaster();
    else if (w.id === 'lance') sfx.blade();
    else if (w.id === 'spore') sfx.bloomChime();
    else if (w.id === 'blade') sfx.blade();
    else if (w.id === 'rail') sfx.bossBeam();
    else if (w.id === 'cannon') sfx.cannon();
    else if (w.id === 'arc') sfx.zap();
    else if (w.id === 'scythe') sfx.blade();
    else if (w.id === 'nova') sfx.bloomChime();

    // Melee & mining check in front of player (works for pickaxe, drill, lance, blade!)
    if (w.type === 'melee' || w.type === 'drill' || w.type === 'wave') {
      const hx0 = p.facing > 0 ? p.x : p.x - w.range;
      const hx1 = p.facing > 0 ? p.x + w.range : p.x;
      const hy0 = p.y - 30;
      const hy1 = p.y + 30;

      // Breakable tiles in swing
      const tc0 = Math.floor(hx0 / TILE);
      const tc1 = Math.floor(hx1 / TILE);
      const tr0 = Math.floor(hy0 / TILE);
      const tr1 = Math.floor(hy1 / TILE);
      for (let r = tr0; r <= tr1; r++) {
        for (let c = tc0; c <= tc1; c++) {
          this.damageTile(c, r, w.minePower);
        }
      }

      // Break destructible crates & pots!
      if (this.world.crates) {
        for (const cr of this.world.crates) {
          if (!cr.broken && cr.x >= hx0 - 16 && cr.x <= hx1 + 16 && cr.y - 16 >= hy0 - 16 && cr.y - 16 <= hy1 + 16) {
            this.breakCrate(cr);
          }
        }
      }

      // PARRY / DEFLECT incoming enemy projectiles!
      for (const pr of this.projectiles) {
        if (!pr.fromPlayer && pr.x >= hx0 - 18 && pr.x <= hx1 + 18 && pr.y >= hy0 - 18 && pr.y <= hy1 + 18) {
          pr.fromPlayer = true;
          pr.parried = true;
          pr.vx = p.facing * Math.max(460, Math.abs(pr.vx) * 1.45);
          pr.vy = -pr.vy * 0.5;
          pr.dmg = Math.max(36, Math.round(pr.dmg * 1.8));
          pr.life = 2.0;
          this.parries++;
          this.hitStop = 0.045;
          sfx.parry();
          this.particles.ring(pr.x, pr.y, '#7be8ff', 48, 0.3, 4);
          this.particles.text(pr.x, pr.y - 24, 'PARRY!', '#7be8ff', 17, 0.85);
          this.unlockAchievement('a_parry');
          this.grantXp(18, pr.x, pr.y);
        }
      }

      // Hit enemies
      for (const en of this.enemies) {
        if (en.dead) continue;
        const ex = en.x;
        const ey = en.fly ? en.y : en.y - en.h / 2;
        if (ex + en.w / 2 >= hx0 && ex - en.w / 2 <= hx1 && ey + en.h / 2 >= hy0 && ey - en.h / 2 <= hy1) {
          if (w.id === 'blade') en.slowTimer = Math.max(en.slowTimer || 0, 2.2);
          this.hitEnemy(en, dmg, p.facing * w.knockback, -120);
        }
      }
      // Open chest if attacked
      for (const ch of this.world.chests) {
        if (!ch.opened && Math.abs(ch.x - (p.x + p.facing * 28)) < 48 && Math.abs(ch.y - p.y) < 52) {
          this.openChest(ch);
        }
      }
    }

    // Spawn projectiles for Blaster, Spore Staff, Frost-Crystal Blade, Railgun, Magma Cannon, Arc Coil, Solar Scythe, Star Nova
    if (w.type === 'ranged') {
      const isSpore = w.id === 'spore';
      const isRail = w.id === 'rail';
      const isArc = w.id === 'arc';
      const isNova = w.id === 'nova';
      this.projectiles.push({
        fromPlayer: true,
        kind: isSpore ? 'spore' : isRail ? 'rail' : isArc ? 'arc' : isNova ? 'nova' : 'bolt',
        x: p.x + p.facing * 22,
        y: p.y - 4,
        vx: p.facing * w.projSpeed,
        vy: isSpore ? -190 : 0,
        r: isSpore ? 10 : isNova ? 11 : isRail || isArc ? 9 : 7,
        dmg,
        minePower: w.minePower,
        knockback: w.knockback,
        color: w.projColor,
        life: isSpore ? 1.55 : isNova ? 0.95 : isRail ? 0.68 : 0.78,
        pierce: !!w.pierce,
        chain: w.chain || 0,
        split: !!w.split,
        age: 0,
        hitIds: w.pierce ? new Set() : null,
        bounces: 0,
      });
    } else if (w.type === 'boomerang') {
      this.projectiles.push({
        fromPlayer: true,
        kind: 'scythe',
        x: p.x + p.facing * 24,
        y: p.y - 4,
        vx: p.facing * w.projSpeed,
        vy: 0,
        r: 18,
        dmg,
        minePower: w.minePower,
        knockback: w.knockback,
        color: w.projColor,
        life: 1.55,
        pierce: true,
        returning: false,
        age: 0,
        hitIds: new Set(),
      });
    } else if (w.type === 'wave') {
      this.projectiles.push({
        fromPlayer: true,
        kind: 'wave',
        x: p.x + p.facing * 28,
        y: p.y - 6,
        vx: p.facing * w.projSpeed,
        vy: 0,
        r: 20,
        dmg: Math.round(dmg * 0.8),
        minePower: w.minePower,
        knockback: w.knockback * 0.8,
        color: w.projColor,
        life: 0.65,
        pierce: true,
        hitIds: new Set(),
      });
    } else if (w.type === 'bomb') {
      this.projectiles.push({
        fromPlayer: true,
        kind: 'bomb',
        x: p.x + p.facing * 20,
        y: p.y - 8,
        vx: p.facing * w.projSpeed,
        vy: -240,
        r: 10,
        dmg,
        minePower: w.minePower,
        blastRadius: w.blastRadius,
        knockback: w.knockback,
        life: 1.5,
      });
    }
  }

  hitEnemy(en, dmg, kx, ky, opts = {}) {
    if (en.boss && en.state === 'transform') {
      sfx.shellBlock();
      this.particles.text(en.x, (en.fly ? en.y - en.h / 2 : en.y - en.h) - 10, 'EVOLVING!', '#ffe066', 14, 0.6);
      return;
    }

    this.combo = Math.min(20, (this.combo || 0) + 1);
    this.comboTimer = 3.0;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
    if (this.combo >= 3) this.unlockAchievement('a_combo');

    const critChance = 0.16 + (this.upgrades.crit || 0) * 0.06 + (this.relics.length >= 12 ? 0.10 : 0);
    const isCrit = Math.random() < critChance;
    const comboMult = 1 + Math.min(5, this.combo - 1) * 0.05;
    const relicDmg = this.relics.length >= 16 ? 1.25 : 1.0;

    // Armored Beetle frontal shell blocks melee/light hits unless flanked or pierced!
    let shellBlocked = false;
    let armorMult = 1.0;
    if (en.armored && !opts.ignoreArmor && Math.sign(kx) === -en.facing) {
      shellBlocked = true;
      armorMult = 0.45;
      en.state = 'curl';
      en.curlTimer = 0.45;
    }

    const finalDmg = Math.max(1, Math.round(dmg * comboMult * relicDmg * armorMult * (isCrit ? 1.8 : 1.0)));
    const hpBefore = en.hp;
    en.hp -= finalDmg;

    // Clamp massive burst hits at stage threshold so player never accidentally skips a boss form!
    if (en.kind === 'core_sovereign') {
      const floorThresh =
        en.phase === 1 ? Math.floor(en.maxHp * 0.75) :
        en.phase === 2 ? Math.floor(en.maxHp * 0.50) :
        en.phase === 3 ? Math.floor(en.maxHp * 0.25) : 0;
      if (en.phase < 4 && en.hp < floorThresh) en.hp = floorThresh;
    }

    en.hitFlash = 0.14;
    if (!en.boss && !en.miniboss) {
      en.vx = shellBlocked ? kx * 0.45 : kx;
      if (!en.fly) en.vy = ky;
    }
    const labelY = (en.fly ? en.y : en.y - en.h) - (isCrit ? 18 : 10);
    if (shellBlocked) {
      sfx.shellBlock();
      this.particles.text(en.x, labelY - 6, `SHELL ${finalDmg}`, '#cbd5e1', 13, 0.72);
    } else if (isCrit) {
      this.crits++;
      sfx.crit();
      this.unlockAchievement('a_crit');
      this.particles.text(en.x, labelY, `CRIT ${finalDmg}!`, '#fff275', 19, 0.9);
    } else {
      this.particles.text(en.x, labelY, `${finalDmg}`, '#ffe082', 17, 0.7);
      sfx.enemyHit();
    }
    this.particles.burst(en.x, en.fly ? en.y : en.y - en.h / 2, isCrit ? 12 : 7, shellBlocked ? '#cbd5e1' : isCrit ? '#ffe56b' : en.kind === 'crystal' ? '#63dcff' : '#ffab52', 170, 0.3, 4, 420);
    this.shake(en.boss ? 2.5 : isCrit ? 5.0 : shellBlocked ? 1.8 : 3.2);
    this.hitStop = isCrit ? 0.04 : 0.025;

    if (en.hp <= 0 && !en.dead) {
      en.dead = true;
      en.deathTimer = en.boss ? 1.8 : en.miniboss ? 0.9 : 0.55;
      en.maxDeathTimer = en.deathTimer;
      this.enemiesDefeated++;
      this.killsByKind[en.kind] = (this.killsByKind[en.kind] || 0) + 1;
      if (!this.discoveredEnemies.includes(en.kind)) {
        this.discoveredEnemies.push(en.kind);
        if (this.discoveredEnemies.length >= 6) this.unlockAchievement('a_bestiary');
      }
      if (en.kind === 'beetle') this.unlockAchievement('a_shell');

      // 24/24 Relic Grandmaster Lifesteal (+3 HP per kill!)
      if (this.relics.length >= 24 && this.player.hp < this.player.maxHp) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 3);
        this.particles.text(this.player.x, this.player.y - 36, '+3', '#73e08f', 11, 0.65);
      }

      // Kill Streak tracker (6s window between kills)
      this.streak = (this.streak || 0) + 1;
      this.streakTimer = 6.0;
      if (this.streak > this.maxStreak) this.maxStreak = this.streak;
      if (this.streak === 5 || this.streak === 10) {
        this.toast(`🔥 ${this.streak}x KILL STREAK!`);
        this.gold += this.streak === 10 ? 35 : 15;
      }

      // Overkill bonus!
      const excess = finalDmg - hpBefore;
      if (excess >= 25 && !en.boss) {
        this.gold += 10;
        sfx.overkill();
        this.particles.text(en.x, (en.fly ? en.y : en.y - en.h) - 34, 'OVERKILL! +10g', '#ff9f43', 13, 0.95);
        this.unlockAchievement('a_overkill');
      }

      sfx.enemyDie();
      this.particles.burst(en.x, en.fly ? en.y : en.y - en.h / 2, en.boss || en.miniboss ? 54 : 16, en.boss ? '#ca9eff' : '#ffd170', en.boss ? 380 : 220, 0.85, 5, 360);
      this.particles.ring(en.x, en.fly ? en.y : en.y - en.h / 2, en.boss || en.miniboss ? '#ffdf6b' : '#fff', en.boss ? 210 : en.miniboss ? 110 : 52, 0.65, 5);
      const chunks = en.boss ? 14 : en.miniboss ? 6 : Math.min(3, Math.ceil(en.gold / 10));
      for (let i = 0; i < chunks; i++) {
        this.spawnDrop(en.x + (i - 1) * 10, (en.fly ? en.y : en.y - 20), 'gold', Math.ceil(en.gold / chunks));
      }
      if (Math.random() < 0.14 || en.boss || en.miniboss) {
        this.spawnDrop(en.x, en.fly ? en.y : en.y - 24, 'heart', en.boss ? 100 : en.miniboss ? 50 : 20);
      }
      if (en.miniboss) {
        this.spawnDrop(en.x + 12, en.y - 28, 'potion', 1);
        if (en.kind === 'mole_king') this.unlockAchievement('a_mb1');
        if (en.kind === 'tide_slime') this.unlockAchievement('a_mb2');
        if (en.endgameBoss) this.unlockAchievement('a_end_mb');
        if (en.sigil) this.grantSigil(en.sigil, en.x, en.y - 24);
        this.toast(`⚔ ${en.name} DEFEATED!`);
      } else if (Math.random() < 0.08 && !en.boss) {
        this.spawnDrop(en.x + 8, en.fly ? en.y : en.y - 24, 'bomb_pick', 1);
      }
      this.grantXp(en.boss ? 650 : en.miniboss ? 160 : Math.max(15, Math.round(en.gold * 0.85)), en.x, en.fly ? en.y : en.y - en.h / 2);

      if (en.boss) {
        this.bossDefeated = true;
        this.bossBeam = null;
        this.shockwaves.length = 0;
        this.projectiles = this.projectiles.filter((pr) => pr.fromPlayer);
        this.enemies = this.enemies.filter((e) => !e.summoned);
        this.shake(15);
        sfx.bossTransform();
        sfx.fanfare();
        this.particles.ring(en.x, en.fly ? en.y : en.y - 54, '#ca9eff', 260, 0.85, 6);
        this.unlockAchievement('a_sovereign');
        this.coreShard = { x: this.world.coreShardSpot.x, y: this.world.coreShardSpot.y, collected: false };
        this.toast('🔱 EARTHHEART SOVEREIGN VANQUISHED! Claim the Core Shard!');
        this.autoSave();
      }
      this.checkQuests();
    }
  }

  damagePlayer(amount, kx, ky) {
    const p = this.player;
    if (this.peacefulMode || p.invuln > 0 || (p.overdriveTimer || 0) > 0) return;
    // Mythril Plating armor reduction (up to -42%!)
    const armorMult = Math.max(0.58, 1 - (this.upgrades.armor || 0) * 0.07);
    const finalAmt = Math.max(1, Math.round(amount * armorMult));
    this.combo = 0;
    this.comboTimer = 0;
    p.hp = Math.max(0, p.hp - finalAmt);
    p.invuln = 0.65;
    p.hitFlash = 0.26;
    p.onLadder = false;
    p.groundPounding = false;
    p.vx = kx;
    p.vy = ky;
    sfx.playerHurt();
    this.shake(6);
    this.hitStop = 0.04;
    this.particles.text(p.x, p.y - 28, `-${finalAmt}`, '#ff6b6b', 18, 0.85);
    this.particles.burst(p.x, p.y, 10, '#ff6b52', 160, 0.35, 4, 380);

    if (p.hp <= 0) {
      this.deaths++;
      this.autoSave();
      $('gameover-desc').textContent = `Reached ${yToDepthMeters(p.y)}m in ${getBiomeAtDepth(yToDepthMeters(p.y)).name}.`;
      $('gameover-stats').innerHTML = this.buildStatBoxes([
        ['Depth', `${yToDepthMeters(p.y)}m`],
        ['Sigils', `${this.sigils.length}/4`],
        ['Relics', `${this.relics.length}/${RELICS.length}`],
      ]);
      this.setMode('gameover');
    }
  }

  respawnAtCheckpoint() {
    const cpObj = this.world.checkpoints.find((c) => c.id === this.checkpointId) || this.world.checkpoints[0];
    this.player.x = cpObj.x;
    this.player.y = cpObj.y - this.player.h / 2 - 4;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.hp = this.player.maxHp;
    this.player.energy = this.player.maxEnergy;
    this.player.invuln = 1.2;
    this.player.burnTimer = 0;
    this.player.slowTimer = 0;
    this.player.overdriveTimer = 0;
    this.player.elixirTimer = 0;
    this.player.groundPounding = false;
    this.player.onLadder = false;
    this.streak = 0;
    this.bossBeam = null;
    this.projectiles.length = 0;
    this.shockwaves.length = 0;
    // Clear summoned boss adds on checkpoint retry so they never stack!
    this.enemies = this.enemies.filter((e) => !e.summoned);
    const boss = this.enemies.find((e) => e.boss && !e.dead);
    if (boss) {
      const s1 = BOSS_STAGES[0];
      boss.hp = boss.maxHp;
      boss.phase = 1;
      boss.stageEntered = 1;
      boss.x = boss.spawnX;
      boss.y = boss.spawnY;
      boss.vx = 0;
      boss.vy = 0;
      if (boss.kind === 'core_sovereign') {
        boss.fly = s1.fly;
        boss.w = s1.w;
        boss.h = s1.h;
        boss.name = s1.name;
      }
      boss.summonedP2 = false;
      boss.summonedP3 = false;
      boss.summonedP4 = false;
      boss.state = 'patrol';
      boss.stateTimer = 0;
    }
    this.snapCameraTo(this.player.x, this.player.y);
    sfx.checkpoint();
    this.toast(`Respawned at ${cpObj.label}`);
  }

  // ==================== ENEMIES & BOSS AI ====================
  updateEnemies(dt) {
    const p = this.player;
    let activeBoss = null;

    for (const en of this.enemies) {
      if (en.dead) {
        en.deathTimer -= dt;
        en.animFrame = 4;
        continue;
      }
      en.hitFlash = Math.max(0, en.hitFlash - dt);
      en.attackCd = Math.max(0, en.attackCd - dt);
      en.slowTimer = Math.max(0, (en.slowTimer || 0) - dt);
      en.telegraphTimer = Math.max(0, (en.telegraphTimer || 0) - dt);
      if (en.curlTimer > 0) {
        en.curlTimer -= dt;
        if (en.curlTimer <= 0 && en.state === 'curl') en.state = 'patrol';
      }
      const stepDt = en.slowTimer > 0 ? dt * 0.5 : dt;
      const dx = p.x - en.x;
      const dy = p.y - (en.fly ? en.y : en.y - en.h / 2);
      const dist = Math.hypot(dx, dy);

      // Auto-discover species in Bestiary when spotted nearby!
      if (dist < 460 && !this.discoveredEnemies.includes(en.kind)) {
        this.discoveredEnemies.push(en.kind);
        if (this.discoveredEnemies.length >= 6) this.unlockAchievement('a_bestiary');
      }

      const cdMult = this.getDiffConfig().cdMult;
      if (en.kind === 'bat') {
        if (en.state === 'sleep') {
          en.animFrame = 0;
          if (dist < 380) {
            en.state = 'fly';
            en.animFrame = 1;
            en.stateTimer = 0.2;
          }
        } else {
          en.facing = dx >= 0 ? 1 : -1;
          en.animTimer += stepDt * 11;
          en.animFrame = 2 + (en.animTimer % 2);
          if (dist < 480) {
            const tx = p.x + Math.sin(this.time * 3.0 + en.spawnX) * 44;
            const ty = p.y - 30 + Math.cos(this.time * 3.4 + en.spawnY) * 22;
            en.vx += Math.sign(tx - en.x) * 380 * stepDt;
            en.vy += Math.sign(ty - en.y) * 320 * stepDt;
            const spd = Math.hypot(en.vx, en.vy);
            if (spd > en.speed) {
              en.vx = (en.vx / spd) * en.speed;
              en.vy = (en.vy / spd) * en.speed;
            }
            if (en.attackCd <= 0 && dist < 350 && dist > 75) {
              en.attackCd = 1.75 * cdMult;
              en.telegraphTimer = 0.25;
              en.animFrame = 4;
              const len = Math.max(1, Math.hypot(dx, dy));
              this.projectiles.push({
                fromPlayer: false,
                kind: 'enemy_fire',
                x: en.x, y: en.y + 4,
                vx: (dx / len) * 340,
                vy: (dy / len) * 340,
                r: 6, dmg: en.damage, life: 2.3,
              });
            }
          } else {
            en.vx *= 0.94;
            en.vy = Math.sin(this.time * 3) * 24;
          }
          const nextX = en.x + en.vx * stepDt;
          const nextY = en.y + en.vy * stepDt;
          if (!isSolidTile(this.getTileAt(nextX + Math.sign(en.vx) * 16, en.y))) {
            en.x = nextX;
          } else {
            en.vx *= -0.5;
          }
          if (!isSolidTile(this.getTileAt(en.x, nextY + Math.sign(en.vy) * 14))) {
            en.y = nextY;
          } else {
            en.vy *= -0.5;
          }
        }
      } else if (en.kind === 'mole') {
        if (Math.abs(dx) < 350 && Math.abs(dy) < 110) {
          en.facing = dx >= 0 ? 1 : -1;
          const lunge = Math.abs(dx) < 110 ? 1.45 : 1.18;
          en.vx = en.facing * en.speed * lunge;
          en.animTimer += stepDt * 11;
          en.animFrame = Math.abs(dx) < 85 ? 2 : 1 + (en.animTimer % 2);
        } else {
          if (en.x < en.patrolMin) en.facing = 1;
          if (en.x > en.patrolMax) en.facing = -1;
          en.vx = en.facing * en.speed * 0.72;
          en.animTimer += stepDt * 5.5;
          en.animFrame = (en.animTimer % 2) === 0 ? 0 : 4;
        }
        en.x = Math.max(en.patrolMin - 36, Math.min(en.patrolMax + 36, en.x + en.vx * stepDt));
      } else if (en.kind === 'beetle') {
        if (en.state === 'curl') {
          en.vx *= 0.85;
          en.animFrame = 0;
        } else if (Math.abs(dx) < 300 && Math.abs(dy) < 95) {
          en.facing = dx >= 0 ? 1 : -1;
          en.vx = en.facing * en.speed * 1.18;
          en.animTimer += stepDt * 9;
          en.animFrame = en.animTimer % 2;
        } else {
          if (en.x < en.patrolMin) en.facing = 1;
          if (en.x > en.patrolMax) en.facing = -1;
          en.vx = en.facing * en.speed * 0.65;
          en.animTimer += stepDt * 5;
          en.animFrame = en.animTimer % 2;
        }
        en.x = Math.max(en.patrolMin, Math.min(en.patrolMax, en.x + en.vx * stepDt));
      } else if (en.kind === 'spider') {
        const anchorY = en.anchorY !== undefined ? en.anchorY : en.spawnY - 40;
        en.facing = dx >= 0 ? 1 : -1;
        en.animTimer += stepDt * 8;
        en.animFrame = en.animTimer % 2;
        if (Math.abs(dx) < 280 && dy > -40 && dy < 280) {
          const targetY = Math.min(anchorY + 135, p.y - 24);
          if (en.state !== 'drop' && en.y < targetY - 18) {
            en.state = 'drop';
            sfx.spiderDrop();
          }
          en.y += Math.sign(targetY - en.y) * Math.min(Math.abs(targetY - en.y), 145 * stepDt);
          if (en.attackCd <= 0 && dist < 310) {
            en.attackCd = 2.1 * cdMult;
            en.telegraphTimer = 0.25;
            const len = Math.max(1, Math.hypot(dx, dy));
            this.projectiles.push({
              fromPlayer: false,
              kind: 'web_shot',
              x: en.x, y: en.y + 6,
              vx: (dx / len) * 290,
              vy: (dy / len) * 290,
              r: 7, dmg: Math.round(en.damage * 0.65), life: 2.0,
            });
          }
        } else {
          en.state = 'hang';
          const idleY = anchorY + 18 + Math.sin(this.time * 2.2 + en.spawnX) * 14;
          en.y += (idleY - en.y) * Math.min(1, stepDt * 2.5);
        }
      } else if (en.kind === 'crab') {
        if (Math.abs(dx) < 340 && Math.abs(dy) < 120) {
          en.facing = dx >= 0 ? 1 : -1;
          if (Math.abs(dx) < 115 && en.attackCd <= 0) {
            en.state = 'snap';
            en.stateTimer = 0.32;
            en.telegraphTimer = 0.24;
            en.attackCd = 1.45 * cdMult;
            en.vx = en.facing * en.speed * 1.65;
            sfx.crabSnap();
          } else if (en.state === 'snap') {
            en.stateTimer -= stepDt;
            if (en.stateTimer <= 0) en.state = 'patrol';
          } else {
            en.vx = en.facing * en.speed * 1.05;
          }
          en.animTimer += stepDt * 10;
          en.animFrame = en.animTimer % 2;
        } else {
          en.state = 'patrol';
          if (en.x < en.patrolMin) en.facing = 1;
          if (en.x > en.patrolMax) en.facing = -1;
          en.vx = en.facing * en.speed * 0.62;
          en.animTimer += stepDt * 5.5;
          en.animFrame = en.animTimer % 2;
        }
        en.x = Math.max(en.patrolMin, Math.min(en.patrolMax, en.x + en.vx * stepDt));
      } else if (en.kind === 'jelly') {
        en.facing = dx >= 0 ? 1 : -1;
        en.y = en.spawnY + Math.sin(this.time * 2.4 + en.spawnX) * 28;
        if (dist < 320) {
          en.x += Math.sign(dx) * en.speed * 0.48 * stepDt;
          if (en.state === 'zap') {
            en.stateTimer -= stepDt;
            if (en.stateTimer <= 0) {
              en.state = 'patrol';
              if (dist < 92) this.damagePlayer(en.damage, Math.sign(dx || 1) * 250, -240);
            }
          } else if (en.attackCd <= 0 && dist < 130) {
            en.state = 'zap';
            en.stateTimer = 0.55;
            en.telegraphTimer = 0.55;
            en.attackCd = 2.4 * cdMult;
            sfx.electricZap();
          }
        } else {
          en.state = 'patrol';
          en.x += Math.cos(this.time * 1.1 + en.spawnX) * 18 * stepDt;
        }
        en.x = Math.max(en.patrolMin - 30, Math.min(en.patrolMax + 30, en.x));
      } else if (en.kind === 'shroom') {
        if (en.x < en.patrolMin) en.facing = 1;
        if (en.x > en.patrolMax) en.facing = -1;
        if (Math.abs(dx) < 360 && Math.abs(dy) < 140) {
          en.facing = dx >= 0 ? 1 : -1;
          en.vx = en.facing * en.speed * 0.92;
          if (en.attackCd <= 0 && dist < 290) {
            en.attackCd = 2.2 * cdMult;
            en.telegraphTimer = 0.28;
            for (const vxOff of [-140, 140]) {
              this.projectiles.push({
                fromPlayer: false,
                kind: 'spore_enemy',
                x: en.x, y: en.y - 24,
                vx: vxOff, vy: -220,
                r: 7, dmg: Math.round(en.damage * 0.8), life: 2.0,
              });
            }
          }
        } else {
          en.vx = en.facing * en.speed * 0.58;
        }
        en.x = Math.max(en.patrolMin, Math.min(en.patrolMax, en.x + en.vx * stepDt));
      } else if (en.kind === 'wisp' || en.kind === 'chrono_phantom') {
        const isChrono = en.kind === 'chrono_phantom';
        en.facing = dx >= 0 ? 1 : -1;
        const bobX = Math.cos(this.time * 1.8 + en.spawnX) * (isChrono ? 74 : 48);
        const bobY = Math.sin(this.time * 2.5 + en.spawnY) * 26;
        if (dist < (isChrono ? 540 : 430)) {
          const tx = p.x + (dx > 0 ? -160 : 160);
          const ty = p.y - 58 + bobY;
          en.x += (tx - en.x) * Math.min(1, stepDt * (isChrono ? 1.9 : 1.5));
          en.y += (ty - en.y) * Math.min(1, stepDt * 1.8);
          if (en.attackCd <= 0 && dist < (isChrono ? 480 : 390)) {
            en.attackCd = (isChrono ? 1.7 : 1.95) * cdMult;
            en.telegraphTimer = 0.3;
            const ang0 = Math.atan2(dy, dx);
            if (isChrono) {
              sfx.bossStar();
              for (const off of [-0.28, 0, 0.28]) {
                this.projectiles.push({
                  fromPlayer: false,
                  kind: 'boss_star',
                  x: en.x, y: en.y,
                  vx: Math.cos(ang0 + off) * 390,
                  vy: Math.sin(ang0 + off) * 390,
                  r: 8, dmg: en.damage, life: 2.3,
                });
              }
            } else {
              this.projectiles.push({
                fromPlayer: false,
                kind: 'crystal_shard',
                x: en.x, y: en.y,
                vx: Math.cos(ang0) * 355,
                vy: Math.sin(ang0) * 355,
                r: 7, dmg: en.damage, life: 2.1,
              });
            }
          }
        } else {
          en.x = Math.max(en.patrolMin, Math.min(en.patrolMax, en.spawnX + bobX));
          en.y = en.spawnY + bobY;
        }
      } else if (en.kind === 'skeleton' || en.kind === 'citadel_executioner') {
        const isExec = en.kind === 'citadel_executioner';
        if (en.state === 'windup') {
          en.stateTimer -= stepDt;
          en.vx = 0;
          if (en.stateTimer <= 0) {
            en.state = 'lunge';
            en.stateTimer = 0.34;
            en.vx = en.facing * en.speed * (isExec ? 2.35 : 2.15);
            if (isExec) {
              sfx.bossSlam();
              this.shake(6);
              this.shockwaves.push({ x: en.x + en.facing * 24, y: en.y, vx: en.facing * 390, h: 42, dmg: en.damage, color: '#ff5238', life: 1.2 });
              this.projectiles.push({ fromPlayer: false, kind: 'enemy_fire', x: en.x + en.facing * 24, y: en.y - 34, vx: en.facing * 410, vy: -35, r: 9, dmg: en.damage, life: 2.0 });
            }
          }
        } else if (en.state === 'lunge') {
          en.stateTimer -= stepDt;
          en.x = Math.max(en.patrolMin - 36, Math.min(en.patrolMax + 36, en.x + en.vx * stepDt));
          if (en.stateTimer <= 0) en.state = 'patrol';
        } else {
          if (Math.abs(dx) < (isExec ? 520 : 380) && Math.abs(dy) < 160) {
            en.facing = dx >= 0 ? 1 : -1;
            if (Math.abs(dx) < (isExec ? 240 : 165) && en.attackCd <= 0) {
              en.state = 'windup';
              en.stateTimer = isExec ? 0.34 : 0.38;
              en.telegraphTimer = en.stateTimer;
              en.attackCd = (isExec ? 1.55 : 1.9) * cdMult;
            } else {
              en.vx = en.facing * en.speed * 0.92;
              en.animTimer += stepDt * 7;
              en.animFrame = en.animTimer % 2;
              en.x = Math.max(en.patrolMin, Math.min(en.patrolMax, en.x + en.vx * stepDt));
            }
          } else {
            if (en.x < en.patrolMin) en.facing = 1;
            if (en.x > en.patrolMax) en.facing = -1;
            en.vx = en.facing * en.speed * 0.56;
            en.animTimer += stepDt * 4.5;
            en.animFrame = en.animTimer % 2;
            en.x = Math.max(en.patrolMin, Math.min(en.patrolMax, en.x + en.vx * stepDt));
          }
        }
      } else if (en.kind === 'ember_imp') {
        en.facing = dx >= 0 ? 1 : -1;
        if (dist < 470) {
          const tx = p.x + Math.sin(this.time * 2.6 + en.spawnX) * 95;
          const ty = p.y - 82 + Math.cos(this.time * 3.1 + en.spawnY) * 24;
          en.x += Math.sign(tx - en.x) * Math.min(Math.abs(tx - en.x), en.speed * 0.72 * stepDt);
          en.y += Math.sign(ty - en.y) * Math.min(Math.abs(ty - en.y), en.speed * 0.65 * stepDt);
          if (en.attackCd <= 0 && dist < 390) {
            en.attackCd = 1.85 * cdMult;
            en.telegraphTimer = 0.25;
            this.projectiles.push({
              fromPlayer: false,
              kind: 'enemy_fire',
              x: en.x + en.facing * 12, y: en.y + 4,
              vx: Math.sign(dx || 1) * 280,
              vy: -135,
              r: 7, dmg: en.damage, life: 2.2,
            });
          }
        } else {
          en.x = en.spawnX + Math.sin(this.time * 1.4 + en.spawnX) * 44;
          en.y = en.spawnY + Math.cos(this.time * 2.0 + en.spawnY) * 18;
        }
      } else if (en.kind === 'crystal') {
        if (Math.abs(dx) < 420 && Math.abs(dy) < 150) {
          en.facing = dx >= 0 ? 1 : -1;
          if (en.state === 'slam') {
            en.stateTimer -= stepDt;
            en.animFrame = 2;
            en.vx = 0;
            if (en.stateTimer <= 0) en.state = 'patrol';
          } else if (Math.abs(dx) < 190 && en.attackCd <= 0) {
            en.state = 'slam';
            en.stateTimer = 0.45;
            en.telegraphTimer = 0.3;
            en.attackCd = 1.85 * cdMult;
            this.shake(6);
            sfx.bossSlam();
            this.shockwaves.push({ x: en.x + en.facing * 24, y: en.y, vx: en.facing * 320, h: 38, dmg: en.damage, color: '#55d8ff', life: 1.05 });
            this.shockwaves.push({ x: en.x - en.facing * 24, y: en.y, vx: -en.facing * 320, h: 38, dmg: en.damage, color: '#55d8ff', life: 1.05 });
          } else {
            en.vx = en.facing * en.speed;
            en.animTimer += stepDt * 5;
            en.animFrame = en.hitFlash > 0 ? 3 : Math.floor(en.animTimer) % 2;
          }
        } else {
          if (en.x < en.patrolMin) en.facing = 1;
          if (en.x > en.patrolMax) en.facing = -1;
          en.vx = en.facing * en.speed * 0.58;
          en.animFrame = 0;
        }
        en.x = Math.max(en.patrolMin, Math.min(en.patrolMax, en.x + en.vx * stepDt));
      } else if (en.kind === 'slime') {
        if (en.x < en.patrolMin) en.facing = 1;
        if (en.x > en.patrolMax) en.facing = -1;
        if (Math.abs(dx) < 360 && Math.abs(dy) < 140) en.facing = dx >= 0 ? 1 : -1;
        en.vx = en.facing * en.speed * (Math.abs(dx) < 260 ? 1.25 : 0.72);
        en.x = Math.max(en.patrolMin, Math.min(en.patrolMax, en.x + en.vx * stepDt));
        en.animTimer += stepDt * 7;
        en.animFrame = en.hitFlash > 0 ? 4 : Math.floor(en.animTimer) % 4;
      } else if (en.kind === 'salamander') {
        if (en.state === 'charge') {
          en.stateTimer -= stepDt;
          en.animFrame = 1;
          if (en.stateTimer <= 0) {
            en.state = 'fire';
            en.stateTimer = 0.34;
            en.animFrame = 2;
            for (const vyOff of [-55, 0]) {
              this.projectiles.push({
                fromPlayer: false,
                kind: 'enemy_fire',
                x: en.x + en.facing * 26,
                y: en.y - 16,
                vx: en.facing * 380,
                vy: vyOff,
                r: 8, dmg: en.damage, life: 2.1,
              });
            }
          }
        } else if (en.state === 'fire') {
          en.stateTimer -= stepDt;
          if (en.stateTimer <= 0) en.state = 'patrol';
        } else {
          if (Math.abs(dx) < 430 && Math.abs(dy) < 140) {
            en.facing = dx >= 0 ? 1 : -1;
            if (en.attackCd <= 0 && Math.abs(dx) > 85) {
              en.state = 'charge';
              en.stateTimer = 0.36;
              en.telegraphTimer = 0.36;
              en.attackCd = 1.9 * cdMult;
              en.vx = 0;
            } else {
              en.vx = en.facing * en.speed * 0.85;
              en.animTimer += stepDt * 7;
              en.animFrame = Math.abs(dx) < 85 ? 3 : 0;
            }
          } else {
            if (en.x < en.patrolMin) en.facing = 1;
            if (en.x > en.patrolMax) en.facing = -1;
            en.vx = en.facing * en.speed * 0.58;
            en.animFrame = 0;
          }
          en.x = Math.max(en.patrolMin, Math.min(en.patrolMax, en.x + en.vx * stepDt));
        }
      } else if (en.kind === 'mole_king') {
        if (Math.abs(dx) < 520 && Math.abs(dy) < 160) {
          en.facing = dx >= 0 ? 1 : -1;
          const charging = en.attackCd <= 0 && Math.abs(dx) < 260;
          if (charging) {
            en.attackCd = 1.65 * cdMult;
            this.shake(5);
            this.shockwaves.push({ x: en.x + en.facing * 26, y: en.y, vx: en.facing * 310, h: 32, dmg: en.damage, color: '#f4b93b', life: 0.9 });
          }
          en.vx = en.facing * en.speed * (Math.abs(dx) < 180 ? 1.48 : 1.08);
          en.animTimer += stepDt * 12;
          en.animFrame = 1 + (en.animTimer % 2);
        } else {
          if (en.x < en.patrolMin) en.facing = 1;
          if (en.x > en.patrolMax) en.facing = -1;
          en.vx = en.facing * en.speed * 0.6;
          en.animFrame = 0;
        }
        en.x = Math.max(en.patrolMin, Math.min(en.patrolMax, en.x + en.vx * stepDt));
      } else if (en.kind === 'tide_slime') {
        if (Math.abs(dx) < 540 && Math.abs(dy) < 170) {
          en.facing = dx >= 0 ? 1 : -1;
          en.vx = en.facing * en.speed * 1.1;
          if (en.attackCd <= 0) {
            en.attackCd = 1.75 * cdMult;
            this.shake(6);
            sfx.bossSlam();
            for (const dir of [-1, 1]) {
              this.projectiles.push({ fromPlayer: false, kind: 'enemy_fire', x: en.x, y: en.y - 26, vx: dir * 290, vy: -180, r: 9, dmg: en.damage, life: 2.2 });
            }
          }
        } else {
          if (en.x < en.patrolMin) en.facing = 1;
          if (en.x > en.patrolMax) en.facing = -1;
          en.vx = en.facing * en.speed * 0.6;
        }
        en.animTimer += stepDt * 8;
        en.animFrame = en.hitFlash > 0 ? 4 : Math.floor(en.animTimer) % 4;
        en.x = Math.max(en.patrolMin, Math.min(en.patrolMax, en.x + en.vx * stepDt));
      } else if (en.kind === 'quartz_warden' || en.kind === 'dynamo_colossus') {
        const isDynamo = en.kind === 'dynamo_colossus';
        if (Math.abs(dx) < 580 && Math.abs(dy) < 200) {
          en.facing = dx >= 0 ? 1 : -1;
          if (en.attackCd <= 0) {
            en.attackCd = (isDynamo ? 1.45 : 1.6) * cdMult;
            this.shake(8);
            sfx.bossSlam();
            const swCol = isDynamo ? '#4ce8ff' : '#55d8ff';
            this.shockwaves.push({ x: en.x + 28, y: en.y, vx: 390, h: 48, dmg: en.damage, color: swCol, life: 1.35 });
            this.shockwaves.push({ x: en.x - 28, y: en.y, vx: -390, h: 48, dmg: en.damage, color: swCol, life: 1.35 });
            if (isDynamo) {
              sfx.zap();
              for (const vyOff of [-95, 10]) {
                this.projectiles.push({ fromPlayer: false, kind: 'boss_volt', x: en.x, y: en.y - 46, vx: en.facing * 400, vy: vyOff, r: 9, dmg: en.damage, life: 2.2 });
              }
            } else {
              this.projectiles.push({ fromPlayer: false, kind: 'enemy_fire', x: en.x, y: en.y - 42, vx: en.facing * 360, vy: 0, r: 9, dmg: en.damage, life: 2.0 });
            }
          }
          en.vx = en.facing * en.speed * 0.85;
          en.animTimer += stepDt * 5;
          en.animFrame = en.hitFlash > 0 ? 3 : Math.floor(en.animTimer) % 2;
        } else {
          if (en.x < en.patrolMin) en.facing = 1;
          if (en.x > en.patrolMax) en.facing = -1;
          en.vx = en.facing * en.speed * 0.5;
          en.animFrame = 0;
        }
        en.x = Math.max(en.patrolMin, Math.min(en.patrolMax, en.x + en.vx * stepDt));
      } else if (en.kind === 'magma_drake') {
        if (Math.abs(dx) < 580 && Math.abs(dy) < 190) {
          en.facing = dx >= 0 ? 1 : -1;
          if (en.attackCd <= 0) {
            en.attackCd = 1.55 * cdMult;
            en.animFrame = 2;
            for (const vyOff of [-100, -40, 20]) {
              this.projectiles.push({ fromPlayer: false, kind: 'enemy_fire', x: en.x + en.facing * 30, y: en.y - 22, vx: en.facing * 420, vy: vyOff, r: 9, dmg: en.damage, life: 2.2 });
            }
          }
          en.vx = en.facing * en.speed * 0.92;
          en.animTimer += stepDt * 8;
          en.animFrame = Math.floor(en.animTimer) % 4;
        } else {
          if (en.x < en.patrolMin) en.facing = 1;
          if (en.x > en.patrolMax) en.facing = -1;
          en.vx = en.facing * en.speed * 0.55;
          en.animFrame = 0;
        }
        en.x = Math.max(en.patrolMin, Math.min(en.patrolMax, en.x + en.vx * stepDt));
      } else if (en.kind === 'core_sovereign') {
        if (Math.abs(dx) < 1150 && p.y > CORE_ARENA_TRIGGER_ROW * TILE) {
          activeBoss = en;
          this.updateUltimateBoss(en, dt, dx, dy);
        }
      } else if (en.kind === 'core_golem') {
        if (Math.abs(dx) < 1050 && p.y > CORE_ARENA_TRIGGER_ROW * TILE) {
          activeBoss = en;
          this.updateBoss(en, dt, dx);
        }
      }

      // Player contact damage (skipped in Peaceful Mode & during boss metamorphosis!) + thrilling close-dodge bonus!
      const ey = en.fly ? en.y : en.y - en.h / 2;
      if (en.state !== 'transform' && Math.abs(p.x - en.x) < (p.w + en.w) * 0.36 && Math.abs(p.y - ey) < (p.h + en.h) * 0.38) {
        if (!this.peacefulMode) {
          if (p.dashTimer > 0 && (en.dodgeBonusCd || 0) <= 0) {
            en.dodgeBonusCd = 1.6;
            this.gold += 5;
            sfx.dodge();
            this.particles.text(p.x, p.y - 30, 'DODGE +5g', '#73e08f', 14, 0.75);
          } else if (p.dashTimer <= 0) {
            this.damagePlayer(en.damage, p.x >= en.x ? 300 : -300, -340);
          }
        }
      }
      if (en.dodgeBonusCd > 0) en.dodgeBonusCd -= dt;
    }

    // Boss HUD bar update (dynamically shifts name, stage badge, border & bar theme!)
    const bossHud = $('boss-hud');
    this.bossEngaged = !!(activeBoss && !activeBoss.dead);
    if (this.bossEngaged) {
      bossHud.classList.remove('hidden');
      const hpFill = $('boss-hp-fill');
      hpFill.style.width = `${Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100)}%`;
      if (activeBoss.kind === 'core_sovereign') {
        const stg = BOSS_STAGES[Math.min(BOSS_STAGES.length - 1, Math.max(0, (activeBoss.phase || 1) - 1))];
        $('boss-name').textContent = stg.name;
        $('boss-phase').textContent = stg.badge;
        bossHud.style.borderColor = stg.border;
        hpFill.style.background = stg.barGrad;
      } else {
        $('boss-name').textContent = activeBoss.name || 'CORE GOLEM';
        $('boss-phase').textContent = `PHASE ${activeBoss.phase === 1 ? 'I' : activeBoss.phase === 2 ? 'II' : 'III'}`;
      }
    } else {
      bossHud.classList.add('hidden');
    }
  }

  updateUltimateBoss(b, dt, dx, dy) {
    const p = this.player;
    const ratio = b.hp / b.maxHp;
    const diff = this.getDiffConfig();
    const minX = (this.world.arenaBounds?.minX || 19 * TILE) + TILE * 2;
    const maxX = (this.world.arenaBounds?.maxX || 89 * TILE) - TILE * 2;
    const floorY = b.spawnY;

    // Determine target stage (4 distinct forms at 100%, 75%, 50%, 25% HP!)
    const targetPhase = ratio <= 0.25 ? 4 : ratio <= 0.50 ? 3 : ratio <= 0.75 ? 2 : 1;

    // Stage Metamorphosis Sequence!
    if (targetPhase > b.phase && b.state !== 'transform') {
      const wasFly = !!b.fly;
      b.phase = targetPhase;
      b.stageEntered = targetPhase;
      const stg = BOSS_STAGES[targetPhase - 1];
      b.name = stg.name;
      b.fly = stg.fly;
      b.w = stg.w;
      b.h = stg.h;
      if (!wasFly && stg.fly) b.y = floorY - 120;
      b.vx = 0;
      b.vy = 0;
      b.state = 'transform';
      b.stateTimer = 1.35;
      b.attackCd = 0.85;
      this.bossBeam = null;
      this.projectiles = this.projectiles.filter((pr) => pr.fromPlayer);
      this.shake(13);
      sfx.bossTransform();
      this.toast(stg.toast);
      const cy = b.fly ? b.y : b.y - b.h / 2;
      this.particles.ring(b.x, cy, stg.color, 190, 0.7, 5);
      this.particles.burst(b.x, cy, 42, stg.color, 340, 0.75, 5, 220);
      this.particles.text(b.x, cy - 64, stg.name, stg.color, 18, 1.35);
      // Drop a fair mid-fight recovery heart on every metamorphosis!
      this.spawnDrop(b.x, cy, 'heart', 35);

      if (targetPhase === 2 && !b.summonedP2) {
        b.summonedP2 = true;
        this.enemies.push(this.createEnemy({
          id: 'sov_jelly_1', kind: 'jelly', summoned: true, x: Math.max(minX, b.x - 190), y: floorY - 140, patrolMin: minX, patrolMax: maxX,
        }));
        this.enemies.push(this.createEnemy({
          id: 'sov_jelly_2', kind: 'jelly', summoned: true, x: Math.min(maxX, b.x + 190), y: floorY - 140, patrolMin: minX, patrolMax: maxX,
        }));
      } else if (targetPhase === 3 && !b.summonedP3) {
        b.summonedP3 = true;
        this.enemies.push(this.createEnemy({
          id: 'sov_imp_1', kind: 'ember_imp', summoned: true, x: Math.max(minX, b.x - 210), y: floorY - 210, patrolMin: minX, patrolMax: maxX,
        }));
        this.enemies.push(this.createEnemy({
          id: 'sov_imp_2', kind: 'ember_imp', summoned: true, x: Math.min(maxX, b.x + 210), y: floorY - 210, patrolMin: minX, patrolMax: maxX,
        }));
      } else if (targetPhase === 4 && !b.summonedP4) {
        b.summonedP4 = true;
        this.unlockAchievement('a_sovereign_p4');
      }
      return;
    }

    if (b.state === 'transform') {
      b.stateTimer -= dt;
      if (b.fly) {
        const targetY = b.phase === 3 ? floorY - 185 : floorY - 145;
        b.y += (targetY - b.y) * Math.min(1, dt * 4);
      }
      if (b.stateTimer <= 0) {
        b.state = 'patrol';
      }
      return;
    }

    const wDmg = Math.round(28 * diff.dmgMult);
    b.orbitAngle = (b.orbitAngle || 0) + dt * 2.4;

    // Helper: check active beam hit against player
    const applyBeamDamage = () => {
      if (!this.bossBeam || this.bossBeam.telegraph || this.peacefulMode) return;
      const bm = this.bossBeam;
      const hitX = bm.dual
        ? (p.x >= bm.x - bm.len && p.x <= bm.x + bm.len)
        : (bm.dir > 0 ? (p.x >= bm.x && p.x <= bm.x + bm.len) : (p.x >= bm.x - bm.len && p.x <= bm.x));
      if (hitX && Math.abs(p.y - bm.y) < 34) {
        this.damagePlayer(Math.round(30 * diff.dmgMult), p.x >= bm.x ? 340 : -340, -280);
      }
    };

    // ==================== STAGE I: OBSIDIAN TITAN (Grounded Colossus) ====================
    if (b.phase === 1) {
      b.y = floorY;
      if (b.state === 'windup_slam') {
        b.stateTimer -= dt;
        b.vx = 0;
        if (b.stateTimer <= 0) {
          b.state = 'slam';
          b.stateTimer = 0.45;
          this.shake(12);
          sfx.bossSlam();
          this.shockwaves.push({ x: b.x - 44, y: floorY, vx: -360, h: 54, dmg: wDmg, color: '#ff701c', life: 1.7 });
          this.shockwaves.push({ x: b.x + 44, y: floorY, vx: 360, h: 54, dmg: wDmg, color: '#ff701c', life: 1.7 });
          this.projectiles.push({ fromPlayer: false, kind: 'enemy_fire', x: b.x, y: floorY - 56, vx: -260, vy: -240, r: 9, dmg: wDmg, life: 2.0 });
          this.projectiles.push({ fromPlayer: false, kind: 'enemy_fire', x: b.x, y: floorY - 56, vx: 260, vy: -240, r: 9, dmg: wDmg, life: 2.0 });
          this.particles.burst(b.x, floorY - 8, 28, '#ffae33', 310, 0.55, 6, 480);
        }
      } else if (b.state === 'slam') {
        b.stateTimer -= dt;
        if (b.stateTimer <= 0) {
          b.state = 'patrol';
          b.attackCd = 1.45 * diff.cdMult;
        }
      } else if (b.state === 'windup_charge') {
        b.stateTimer -= dt;
        b.facing = dx >= 0 ? 1 : -1;
        b.vx = 0;
        if (b.stateTimer <= 0) {
          b.state = 'charge';
          b.stateTimer = 0.85;
          b.vx = b.facing * 430;
          sfx.bossSlam();
          this.shake(7);
        }
      } else if (b.state === 'charge') {
        b.stateTimer -= dt;
        b.x = Math.max(minX, Math.min(maxX, b.x + b.vx * dt));
        if (Math.random() < 0.45) this.particles.burst(b.x, floorY - 12, 2, '#ff8a2b', 140, 0.3, 4, 340);
        if (b.stateTimer <= 0 || b.x <= minX + 4 || b.x >= maxX - 4) {
          b.vx = 0;
          b.state = 'patrol';
          b.attackCd = 1.35 * diff.cdMult;
        }
      } else {
        b.facing = dx >= 0 ? 1 : -1;
        if (Math.abs(dx) > 130) {
          b.vx = b.facing * b.speed;
          b.x = Math.max(minX, Math.min(maxX, b.x + b.vx * dt));
        } else {
          b.vx = 0;
        }
        if (b.attackCd <= 0) {
          if (Math.random() < 0.45) {
            b.state = 'windup_charge';
            b.stateTimer = 0.55;
            b.telegraphTimer = 0.45;
          } else {
            b.state = 'windup_slam';
            b.stateTimer = 0.52;
            b.telegraphTimer = 0.42;
          }
        }
      }
      return;
    }

    // ==================== STAGE II: DYNAMO WYRM (Levitating Magnetic Dragon) ====================
    if (b.phase === 2) {
      if (b.state === 'windup_beam') {
        b.stateTimer -= dt;
        b.facing = dx >= 0 ? 1 : -1;
        const aimY = Math.max(floorY - 220, Math.min(floorY - 46, p.y));
        b.y += (aimY - b.y) * Math.min(1, dt * 4);
        this.bossBeam = { active: true, telegraph: true, x: b.x + b.facing * 42, y: b.y, dir: b.facing, len: 820, colorMid: '#4ce8ff' };
        if (b.stateTimer <= 0) {
          b.state = 'beam';
          b.stateTimer = 0.85;
          sfx.bossBeam();
          this.shake(8);
          this.bossBeam = {
            active: true, telegraph: false, x: b.x + b.facing * 42, y: b.y, dir: b.facing, len: 860,
            colorOuter: 'rgba(28, 165, 224, 0.88)', colorMid: '#4ce8ff', colorCore: '#ffffff',
          };
        }
      } else if (b.state === 'beam') {
        b.stateTimer -= dt;
        if (this.bossBeam) {
          this.bossBeam.x = b.x + b.facing * 42;
          this.bossBeam.y = b.y;
          applyBeamDamage();
        }
        if (b.stateTimer <= 0) {
          this.bossBeam = null;
          b.state = 'patrol';
          b.attackCd = 1.3 * diff.cdMult;
        }
      } else if (b.state === 'windup_swoop') {
        b.stateTimer -= dt;
        b.facing = dx >= 0 ? 1 : -1;
        b.y += (floorY - 210 - b.y) * Math.min(1, dt * 5);
        if (b.stateTimer <= 0) {
          b.state = 'swoop';
          b.stateTimer = 0.95;
          b.vx = b.facing * 520;
          sfx.dash();
        }
      } else if (b.state === 'swoop') {
        b.stateTimer -= dt;
        b.x = Math.max(minX, Math.min(maxX, b.x + b.vx * dt));
        const diveY = floorY - 62 - Math.abs(b.stateTimer - 0.48) * 260;
        b.y += (diveY - b.y) * Math.min(1, dt * 8);
        if (Math.random() < 0.4) this.particles.burst(b.x, b.y, 2, '#4ce8ff', 140, 0.28, 3, 0);
        if (b.stateTimer <= 0 || b.x <= minX + 6 || b.x >= maxX - 6) {
          b.vx = 0;
          b.state = 'patrol';
          b.attackCd = 1.2 * diff.cdMult;
        }
      } else {
        b.facing = dx >= 0 ? 1 : -1;
        const desiredX = Math.max(minX + 80, Math.min(maxX - 80, p.x - b.facing * 260));
        const desiredY = floorY - 135 + Math.sin(this.time * 2.8) * 34;
        b.x += (desiredX - b.x) * Math.min(1, dt * 2.2);
        b.y += (desiredY - b.y) * Math.min(1, dt * 3.0);
        if (b.attackCd <= 0) {
          const r = Math.random();
          if (r < 0.38) {
            b.state = 'windup_beam';
            b.stateTimer = 0.65;
            b.telegraphTimer = 0.55;
          } else if (r < 0.7) {
            b.state = 'windup_swoop';
            b.stateTimer = 0.45;
            b.telegraphTimer = 0.4;
          } else {
            // 5-way parryable Volt Orb Fan!
            sfx.zap();
            const baseAng = Math.atan2(p.y - b.y, p.x - b.x);
            for (const off of [-0.36, -0.18, 0, 0.18, 0.36]) {
              const a = baseAng + off;
              this.projectiles.push({
                fromPlayer: false, kind: 'boss_volt', x: b.x + b.facing * 36, y: b.y,
                vx: Math.cos(a) * 370, vy: Math.sin(a) * 370, r: 10, dmg: wDmg, life: 2.6,
              });
            }
            b.attackCd = 1.35 * diff.cdMult;
          }
        }
      }
      return;
    }

    // ==================== STAGE III: CINDER SERAPH (6-Winged Volcanic Phoenix) ====================
    if (b.phase === 3) {
      if (b.state === 'meteor_rain') {
        b.stateTimer -= dt;
        b.y += (floorY - 235 - b.y) * Math.min(1, dt * 4);
        b.meteorTick = (b.meteorTick || 0) - dt;
        if (b.meteorTick <= 0) {
          b.meteorTick = 0.22;
          const mx = Math.max(minX + 40, Math.min(maxX - 40, p.x + (Math.random() - 0.5) * 620));
          const my = floorY - 450;
          this.projectiles.push({
            fromPlayer: false, kind: 'boss_meteor', x: mx, y: my,
            vx: (Math.random() - 0.5) * 60, vy: 220, r: 11, dmg: wDmg, life: 2.8,
          });
          this.particles.burst(mx, my + 24, 5, '#ffe066', 120, 0.3, 3, 120);
        }
        if (b.stateTimer <= 0) {
          b.state = 'patrol';
          b.attackCd = 1.25 * diff.cdMult;
        }
      } else if (b.state === 'windup_beam') {
        b.stateTimer -= dt;
        b.facing = dx >= 0 ? 1 : -1;
        const aimY = Math.max(floorY - 220, Math.min(floorY - 48, p.y));
        b.y += (aimY - b.y) * Math.min(1, dt * 4.5);
        this.bossBeam = { active: true, telegraph: true, x: b.x + b.facing * 24, y: b.y, dir: b.facing, len: 880, colorMid: '#ff5268' };
        if (b.stateTimer <= 0) {
          b.state = 'beam';
          b.stateTimer = 0.85;
          sfx.bossBeam();
          this.shake(9);
          this.bossBeam = {
            active: true, telegraph: false, x: b.x + b.facing * 24, y: b.y, dir: b.facing, len: 920,
            colorOuter: 'rgba(224, 42, 72, 0.90)', colorMid: '#ffae33', colorCore: '#fffce0',
          };
        }
      } else if (b.state === 'beam') {
        b.stateTimer -= dt;
        if (this.bossBeam) {
          this.bossBeam.x = b.x + b.facing * 24;
          this.bossBeam.y = b.y;
          applyBeamDamage();
        }
        if (b.stateTimer <= 0) {
          this.bossBeam = null;
          b.state = 'patrol';
          b.attackCd = 1.2 * diff.cdMult;
        }
      } else {
        b.facing = dx >= 0 ? 1 : -1;
        const perchX = (minX + maxX) / 2 + Math.sin(this.time * 1.15) * ((maxX - minX) * 0.34);
        const perchY = floorY - 190 + Math.cos(this.time * 2.4) * 28;
        b.x += (perchX - b.x) * Math.min(1, dt * 2.6);
        b.y += (perchY - b.y) * Math.min(1, dt * 2.8);
        if (b.attackCd <= 0) {
          const r = Math.random();
          if (r < 0.38) {
            b.state = 'meteor_rain';
            b.stateTimer = 1.5;
            b.meteorTick = 0.05;
            b.telegraphTimer = 0.45;
            sfx.rumble();
            this.shake(6);
          } else if (r < 0.72) {
            b.state = 'windup_beam';
            b.stateTimer = 0.58;
            b.telegraphTimer = 0.48;
          } else {
            // Blazing 6-feather fire fan!
            sfx.fireball();
            const baseAng = Math.atan2(p.y - b.y, p.x - b.x);
            for (const off of [-0.45, -0.27, -0.09, 0.09, 0.27, 0.45]) {
              const a = baseAng + off;
              this.projectiles.push({
                fromPlayer: false, kind: 'enemy_fire', x: b.x, y: b.y,
                vx: Math.cos(a) * 410, vy: Math.sin(a) * 410, r: 9, dmg: wDmg, life: 2.6,
              });
            }
            b.attackCd = 1.2 * diff.cdMult;
          }
        }
      }
      return;
    }

    // ==================== STAGE IV: ASTRAL SINGULARITY (Ultimate Cosmic Finale) ====================
    if (b.state === 'windup_beam') {
      b.stateTimer -= dt;
      const aimY = Math.max(floorY - 220, Math.min(floorY - 46, p.y));
      b.y += (aimY - b.y) * Math.min(1, dt * 4.5);
      this.bossBeam = { active: true, telegraph: true, dual: true, x: b.x, y: b.y, dir: 1, len: 920, colorMid: '#ca9eff' };
      if (b.stateTimer <= 0) {
        b.state = 'beam';
        b.stateTimer = 0.92;
        sfx.bossBeam();
        this.shake(11);
        this.bossBeam = {
          active: true, telegraph: false, dual: true, x: b.x, y: b.y, dir: 1, len: 960,
          colorOuter: 'rgba(142, 66, 255, 0.90)', colorMid: '#ca9eff', colorCore: '#ffffff',
        };
      }
    } else if (b.state === 'beam') {
      b.stateTimer -= dt;
      if (this.bossBeam) {
        this.bossBeam.x = b.x;
        this.bossBeam.y = b.y;
        applyBeamDamage();
      }
      if (b.stateTimer <= 0) {
        this.bossBeam = null;
        b.state = 'patrol';
        b.attackCd = 1.05 * diff.cdMult;
      }
    } else if (b.state === 'star_spiral') {
      b.stateTimer -= dt;
      b.spiralTick = (b.spiralTick || 0) - dt;
      if (b.spiralTick <= 0) {
        b.spiralTick = 0.34;
        b.spiralStep = (b.spiralStep || 0) + 1;
        sfx.zap();
        const rot = b.spiralStep * 0.38;
        for (let i = 0; i < 8; i++) {
          const a = rot + (i * Math.PI * 2) / 8;
          this.projectiles.push({
            fromPlayer: false, kind: 'boss_star', x: b.x, y: b.y,
            vx: Math.cos(a) * 320, vy: Math.sin(a) * 320, r: 9, dmg: wDmg, life: 3.0,
          });
        }
      }
      if (b.stateTimer <= 0) {
        b.state = 'patrol';
        b.attackCd = 1.05 * diff.cdMult;
      }
    } else {
      const targetX = (minX + maxX) / 2 + Math.cos(this.time * 1.4) * ((maxX - minX) * 0.32);
      const targetY = floorY - 165 + Math.sin(this.time * 2.6) * 44;
      b.x += (targetX - b.x) * Math.min(1, dt * 2.5);
      b.y += (targetY - b.y) * Math.min(1, dt * 2.5);
      if (b.attackCd <= 0) {
        const r = Math.random();
        if (r < 0.34) {
          // Cosmic Teleport Blink + Shockwave Nova!
          sfx.bossTeleport();
          this.particles.ring(b.x, b.y, '#ca9eff', 88, 0.35, 4);
          const side = p.x > (minX + maxX) / 2 ? minX + 260 : maxX - 260;
          b.x = side + (Math.random() - 0.5) * 140;
          b.y = floorY - 140 - Math.random() * 80;
          this.particles.ring(b.x, b.y, '#ffe880', 110, 0.4, 5);
          this.shockwaves.push({ x: b.x - 30, y: floorY, vx: -420, h: 58, dmg: wDmg, color: '#ca9eff', life: 1.8 });
          this.shockwaves.push({ x: b.x + 30, y: floorY, vx: 420, h: 58, dmg: wDmg, color: '#ca9eff', life: 1.8 });
          sfx.bossSlam();
          this.shake(9);
          b.attackCd = 1.05 * diff.cdMult;
        } else if (r < 0.68) {
          b.state = 'windup_beam';
          b.stateTimer = 0.64;
          b.telegraphTimer = 0.54;
        } else {
          b.state = 'star_spiral';
          b.stateTimer = 1.15;
          b.spiralTick = 0.05;
          b.telegraphTimer = 0.4;
        }
      }
    }
    void dy;
  }

  updateBoss(b, dt, dx) {
    const ratio = b.hp / b.maxHp;
    const diff = this.getDiffConfig();
    const minAddX = (this.world.arenaBounds?.minX || 19 * TILE) + TILE;
    const maxAddX = (this.world.arenaBounds?.maxX || 89 * TILE) - TILE;
    b.phase = ratio < 0.33 ? 3 : ratio < 0.66 ? 2 : 1;

    if (b.phase >= 2 && !b.summonedP2) {
      b.summonedP2 = true;
      this.toast('CORE GOLEM ENRAGED!');
      this.shake(8);
      this.enemies.push(this.createEnemy({
        id: 'boss_slime_1', kind: 'slime', summoned: true, x: b.x - 160, y: b.y, patrolMin: minAddX, patrolMax: maxAddX,
      }));
      this.enemies.push(this.createEnemy({
        id: 'boss_slime_2', kind: 'slime', summoned: true, x: b.x + 160, y: b.y, patrolMin: minAddX, patrolMax: maxAddX,
      }));
    }
    if (b.phase >= 3 && !b.summonedP3) {
      b.summonedP3 = true;
      this.toast('PHASE III — CORE MELTDOWN!');
      this.shake(10);
      this.enemies.push(this.createEnemy({
        id: 'boss_sal_p3', kind: 'salamander', summoned: true, x: b.x - 120, y: b.y, patrolMin: minAddX, patrolMax: maxAddX,
      }));
    }

    if (b.state === 'windup_slam') {
      b.stateTimer -= dt;
      b.animFrame = 1;
      if (b.stateTimer <= 0) {
        b.state = 'slam';
        b.stateTimer = 0.44;
        b.animFrame = 2;
        this.shake(11);
        sfx.bossSlam();
        const spd = b.phase === 3 ? 440 : 340;
        const wDmg = Math.round(28 * diff.dmgMult);
        this.shockwaves.push({ x: b.x - 40, y: b.y, vx: -spd, h: 52, dmg: wDmg, color: '#ff701c', life: 1.6 });
        this.shockwaves.push({ x: b.x + 40, y: b.y, vx: spd, h: 52, dmg: wDmg, color: '#ff701c', life: 1.6 });
        if (b.phase >= 2) {
          this.projectiles.push({ fromPlayer: false, kind: 'enemy_fire', x: b.x, y: b.y - 46, vx: -280, vy: -220, r: 9, dmg: wDmg, life: 2.0 });
          this.projectiles.push({ fromPlayer: false, kind: 'enemy_fire', x: b.x, y: b.y - 46, vx: 280, vy: -220, r: 9, dmg: wDmg, life: 2.0 });
        }
        this.particles.burst(b.x, b.y - 6, 26, '#ffae33', 300, 0.55, 6, 520);
      }
    } else if (b.state === 'slam') {
      b.stateTimer -= dt;
      if (b.stateTimer <= 0) {
        b.state = 'patrol';
        b.attackCd = (b.phase === 3 ? 1.1 : 1.65) * diff.cdMult;
      }
    } else if (b.state === 'windup_beam') {
      b.stateTimer -= dt;
      b.animFrame = 4;
      b.facing = dx >= 0 ? 1 : -1;
      if (b.stateTimer <= 0) {
        b.state = 'beam';
        b.stateTimer = 0.78;
        b.animFrame = 3;
        sfx.bossBeam();
        this.shake(7);
        this.bossBeam = { active: true, x: b.x + b.facing * 26, y: b.y - 54, dir: b.facing, len: 740 };
      }
    } else if (b.state === 'beam') {
      b.stateTimer -= dt;
      if (this.bossBeam) {
        const p = this.player;
        const x0 = this.bossBeam.dir > 0 ? this.bossBeam.x : this.bossBeam.x - this.bossBeam.len;
        const x1 = x0 + this.bossBeam.len;
        if (!this.peacefulMode && p.x >= x0 && p.x <= x1 && Math.abs(p.y - this.bossBeam.y) < 34) {
          this.damagePlayer(Math.round(30 * diff.dmgMult), this.bossBeam.dir * 340, -280);
        }
      }
      if (b.stateTimer <= 0) {
        this.bossBeam = null;
        b.state = 'patrol';
        b.attackCd = (b.phase === 3 ? 1.05 : 1.6) * diff.cdMult;
      }
    } else {
      b.facing = dx >= 0 ? 1 : -1;
      b.animFrame = b.hitFlash > 0 ? 4 : 0;
      if (Math.abs(dx) > 120) {
        b.x = Math.max(b.patrolMin, Math.min(b.patrolMax, b.x + b.facing * b.speed * (b.phase === 3 ? 1.38 : 1.05) * dt));
      }
      if (b.attackCd <= 0) {
        if (Math.random() < (b.phase >= 2 ? 0.54 : 0.4)) {
          b.state = 'windup_beam';
          b.stateTimer = b.phase === 3 ? 0.48 : 0.64;
        } else {
          b.state = 'windup_slam';
          b.stateTimer = b.phase === 3 ? 0.38 : 0.52;
        }
      }
    }
  }

  // ==================== PROJECTILES, SHOCKWAVES, DROPS ====================
  updateProjectiles(dt) {
    const p = this.player;
    const spawnNovaShards = (pr) => {
      if (pr.hasSplit) return;
      pr.hasSplit = true;
      const baseAng = Math.atan2(pr.vy, pr.vx);
      sfx.bloomChime();
      this.particles.ring(pr.x, pr.y, '#ca9eff', 42, 0.25, 3);
      for (const off of [-0.28, 0, 0.28]) {
        this.projectiles.push({
          fromPlayer: true,
          kind: 'nova_shard',
          x: pr.x,
          y: pr.y,
          vx: Math.cos(baseAng + off) * 700,
          vy: Math.sin(baseAng + off) * 700,
          r: 8,
          dmg: Math.round(pr.dmg * 0.7),
          minePower: pr.minePower || 3,
          knockback: Math.round((pr.knockback || 240) * 0.65),
          color: '#ca9eff',
          life: 0.52,
          pierce: true,
          hitIds: new Set(),
        });
      }
    };

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      pr.age = (pr.age || 0) + dt;
      if (pr.kind === 'bomb' || pr.kind === 'tnt') pr.vy += 680 * dt;
      else if (pr.kind === 'spore' || pr.kind === 'spore_enemy') pr.vy += 520 * dt;
      else if (pr.kind === 'boss_meteor') pr.vy += 320 * dt;
      else if (pr.kind === 'scythe') {
        if (!pr.returning && pr.age >= 0.42) {
          pr.returning = true;
          pr.hitIds = new Set(); // Slice enemies AGAIN on the return path!
        }
        if (pr.returning) {
          const rdx = p.x - pr.x;
          const rdy = p.y - pr.y;
          const rdist = Math.hypot(rdx, rdy);
          if (rdist < 28) {
            this.projectiles.splice(i, 1);
            continue;
          }
          pr.vx = (rdx / rdist) * 720;
          pr.vy = (rdy / rdist) * 720;
        }
      } else if (pr.kind === 'nova' && pr.split && !pr.hasSplit && pr.age >= 0.36) {
        spawnNovaShards(pr);
        this.projectiles.splice(i, 1);
        continue;
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.life <= 0) {
        if (pr.kind === 'bomb' || pr.kind === 'tnt') this.explodeBomb(pr);
        else if (pr.kind === 'nova' && pr.split && !pr.hasSplit) spawnNovaShards(pr);
        this.projectiles.splice(i, 1);
        continue;
      }

      const t = this.getTileAt(pr.x, pr.y);
      if (isSolidTile(t) && !(pr.kind === 'scythe' && pr.returning)) {
        if (pr.kind === 'bomb' || pr.kind === 'tnt') {
          this.explodeBomb(pr);
          this.projectiles.splice(i, 1);
          continue;
        } else if (pr.kind === 'scythe') {
          this.damageTile(Math.floor(pr.x / TILE), Math.floor(pr.y / TILE), pr.minePower || 4);
          pr.returning = true;
          pr.hitIds = new Set();
        } else if (pr.kind === 'nova' && pr.split && !pr.hasSplit) {
          this.damageTile(Math.floor(pr.x / TILE), Math.floor(pr.y / TILE), pr.minePower || 4);
          spawnNovaShards(pr);
          this.projectiles.splice(i, 1);
          continue;
        } else if ((pr.kind === 'spore' || pr.kind === 'spore_enemy') && (pr.bounces || 0) < (pr.kind === 'spore' ? 3 : 2)) {
          pr.bounces = (pr.bounces || 0) + 1;
          pr.vy = -Math.max(200, Math.abs(pr.vy) * 0.72);
          pr.x -= pr.vx * dt;
          this.particles.burst(pr.x, pr.y, 4, pr.kind === 'spore' ? '#c978ff' : '#85ff9f', 95, 0.25, 3, 180);
          continue;
        } else if (pr.kind === 'rail' && pr.fromPlayer) {
          this.damageTile(Math.floor(pr.x / TILE), Math.floor(pr.y / TILE), pr.minePower || 3);
          this.particles.burst(pr.x, pr.y, 4, '#ffe066', 120, 0.2, 3, 160);
          if (!isBreakableTile(t)) {
            this.projectiles.splice(i, 1);
            continue;
          }
        } else {
          if (pr.fromPlayer) {
            this.damageTile(Math.floor(pr.x / TILE), Math.floor(pr.y / TILE), pr.minePower || 1);
          }
          this.particles.burst(pr.x, pr.y, 5, pr.color || '#ff9438', 110, 0.25, 3, 200);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (pr.fromPlayer) {
        let remove = false;
        if (this.world.crates) {
          for (const cr of this.world.crates) {
            if (!cr.broken && Math.hypot(pr.x - cr.x, pr.y - (cr.y - 16)) < pr.r + 18) {
              this.breakCrate(cr);
              if (pr.kind === 'bomb' || pr.kind === 'tnt') { this.explodeBomb(pr); remove = true; break; }
            }
          }
        }
        if (remove) { this.projectiles.splice(i, 1); continue; }
        for (const en of this.enemies) {
          if (en.dead) continue;
          if (pr.pierce && pr.hitIds && pr.hitIds.has(en.id)) continue;
          const ey = en.fly ? en.y : en.y - en.h / 2;
          if (Math.hypot(pr.x - en.x, pr.y - ey) < pr.r + en.w * 0.45) {
            if (pr.kind === 'bomb' || pr.kind === 'tnt') {
              this.explodeBomb(pr);
              remove = true;
              break;
            }
            if (pr.kind === 'wave') en.slowTimer = Math.max(en.slowTimer || 0, 2.2);
            this.hitEnemy(en, pr.dmg, Math.sign(pr.vx) * (pr.knockback || 220), -120, { ignoreArmor: pr.kind === 'rail' || pr.kind === 'arc' || pr.kind === 'scythe' || pr.kind === 'nova_shard' || !!pr.ignoreArmor });
            if (pr.kind === 'arc' && pr.chain > 0) {
              let jumps = 0;
              for (const other of this.enemies) {
                if (other.dead || other.id === en.id) continue;
                const oy = other.fly ? other.y : other.y - other.h / 2;
                if (Math.hypot(other.x - en.x, oy - ey) <= 230) {
                  this.hitEnemy(other, Math.round(pr.dmg * 0.65), Math.sign(other.x - en.x || 1) * 180, -100, { ignoreArmor: true });
                  this.particles.ring(other.x, oy, '#4ce8ff', 44, 0.22, 3);
                  this.particles.burst((en.x + other.x) / 2, (ey + oy) / 2, 5, '#4ce8ff', 140, 0.22, 3, 80);
                  jumps++;
                  if (jumps >= pr.chain) break;
                }
              }
            }
            if (pr.kind === 'nova' && pr.split && !pr.hasSplit) {
              spawnNovaShards(pr);
              remove = true;
              break;
            }
            if (pr.pierce) {
              if (!pr.hitIds) pr.hitIds = new Set();
              pr.hitIds.add(en.id);
            } else {
              remove = true;
              break;
            }
          }
        }
        if (remove) this.projectiles.splice(i, 1);
      } else {
        if (!this.peacefulMode && Math.hypot(pr.x - p.x, pr.y - p.y) < pr.r + 16) {
          if (pr.kind === 'web_shot') {
            p.slowTimer = Math.max(p.slowTimer || 0, 2.0);
            sfx.webHit();
            this.particles.text(p.x, p.y - 36, 'WEBBED!', '#e2e8f0', 12, 0.75);
          }
          this.damagePlayer(pr.dmg, Math.sign(pr.vx) * 260, -240);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  explodeBomb(pr) {
    sfx.explode();
    this.shake(pr.kind === 'tnt' ? 11 : 8);
    const rad = pr.blastRadius || 96;
    this.particles.burst(pr.x, pr.y, pr.kind === 'tnt' ? 32 : 24, '#ff8b28', 290, 0.55, 6, 360);
    this.particles.ring(pr.x, pr.y, '#ffe078', rad, 0.35, 5);
    for (const en of this.enemies) {
      if (en.dead) continue;
      const ey = en.fly ? en.y : en.y - en.h / 2;
      if (Math.hypot(en.x - pr.x, ey - pr.y) <= rad + en.w * 0.35) {
        this.hitEnemy(en, pr.dmg, Math.sign(en.x - pr.x) * pr.knockback, -220, { ignoreArmor: true });
      }
    }
    if (this.world.crates) {
      for (const cr of this.world.crates) {
        if (!cr.broken && Math.hypot(cr.x - pr.x, (cr.y - 16) - pr.y) <= rad) {
          this.breakCrate(cr);
        }
      }
    }
    const c0 = Math.floor((pr.x - rad) / TILE);
    const c1 = Math.floor((pr.x + rad) / TILE);
    const r0 = Math.floor((pr.y - rad) / TILE);
    const r1 = Math.floor((pr.y + rad) / TILE);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        this.damageTile(c, r, pr.minePower || 5);
      }
    }
  }

  updateShockwaves(dt) {
    const p = this.player;
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      sw.x += sw.vx * dt;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      if (!this.peacefulMode && Math.abs(p.x - sw.x) < 22 && p.y + p.h / 2 > sw.y - sw.h + 8 && p.y - p.h / 2 < sw.y) {
        this.damagePlayer(sw.dmg, Math.sign(sw.vx) * 260, -340);
      }
    }
  }

  updateDrops(dt) {
    const p = this.player;
    const pullRad = 115 + (this.upgrades.magnet || 0) * 58;
    const minX = TILE * 3.5;
    const maxX = (WORLD_COLS - 3.5) * TILE;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.drops.splice(i, 1);
        continue;
      }
      d.vy += 880 * dt;
      d.x = Math.max(minX, Math.min(maxX, d.x + d.vx * dt));
      d.y += d.vy * dt;
      if (isSolidTile(this.getTileAt(d.x, d.y))) {
        d.y -= 10;
        d.vx = -d.vx * 0.5;
      }
      if (isSolidTile(this.getTileAt(d.x, d.y + 8))) {
        d.vy = -Math.abs(d.vy) * 0.3;
        d.vx *= 0.65;
        d.y = Math.floor((d.y + 8) / TILE) * TILE - 8;
      }
      const dist = Math.hypot(p.x - d.x, p.y - d.y);
      if (dist < pullRad) {
        d.x += (p.x - d.x) * Math.min(1, dt * 11);
        d.y += (p.y - d.y) * Math.min(1, dt * 11);
      }
      if (dist < 30) {
        this.grantPickup(d.kind, d.val, d.x, d.y);
        this.drops.splice(i, 1);
      }
    }
  }

  grantPickup(kind, val, x, y, relicId = null, sigilId = null) {
    const goldMult = (1 + (this.upgrades.magnet || 0) * 0.15) * (this.relics.length >= 4 ? 1.1 : 1.0);
    if (kind === 'gold') {
      const amt = Math.round(val * goldMult);
      this.gold += amt;
      sfx.gold();
      this.particles.text(x, y - 10, `+${amt}g`, '#ffd866', 14, 0.7);
    } else if (kind === 'gem') {
      const amt = Math.round(val * goldMult);
      this.gems++;
      this.gold += amt;
      this.grantXp(12, x, y);
      sfx.gem();
      this.particles.text(x, y - 10, `◆ +${amt}g`, '#7beaff', 16, 0.85);
      this.particles.burst(x, y, 8, '#66e4ff', 140, 0.35, 4, 150);
    } else if (kind === 'heart') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + val);
      sfx.heal();
      this.particles.text(x, y - 10, `+${val} HP`, '#6ef097', 16, 0.8);
    } else if (kind === 'potion') {
      if (this.potions < 6) {
        this.potions++;
        sfx.potion();
        this.particles.text(x, y - 10, '+1 POTION', '#73e08f', 13, 0.85);
      } else {
        this.gold += 35;
        sfx.gold();
        this.particles.text(x, y - 10, '+35g', '#ffd866', 13, 0.8);
      }
    } else if (kind === 'elixir') {
      if (this.elixirs < 4) {
        this.elixirs++;
        sfx.bloomChime();
        this.particles.text(x, y - 10, '+1 ELIXIR', '#c978ff', 13, 0.85);
      } else {
        this.gold += 45;
        sfx.gold();
      }
    } else if (kind === 'bomb_pick') {
      if (this.bombs < 10) {
        this.bombs++;
        sfx.rockClink();
        this.particles.text(x, y - 10, '+1 TNT', '#ff8b3d', 13, 0.85);
      } else {
        this.gold += 25;
        sfx.gold();
      }
    } else if (kind === 'sigil' && sigilId) {
      this.grantSigil(sigilId, x, y);
    } else if (kind === 'relic' && relicId) {
      if (!this.relics.includes(relicId)) {
        this.relics.push(relicId);
        const rel = RELICS.find((r) => r.id === relicId);
        this.gold += 60;
        this.grantXp(50, x, y);
        if (this.hintedRelic === relicId) this.hintedRelic = null;
        sfx.fanfare();
        this.particles.ring(x, y, '#ffd86b', 64, 0.5, 4);
        this.toast(`Found Relic: ${rel?.icon || '★'} ${rel?.name || relicId} (+60g)`);
        if (this.relics.length === 4) this.toast(`🎁 SET BONUS (4/${RELICS.length}): +10% Gold!`);
        if (this.relics.length === 8) this.toast(`🎁 SET BONUS (8/${RELICS.length}): +15% XP!`);
        if (this.relics.length === 12) this.toast(`🎁 SET BONUS (12/${RELICS.length}): +10% Crit!`);
        if (this.relics.length === 16) this.toast(`🎁 SET BONUS (16/${RELICS.length}): +25% DMG!`);
        if (this.relics.length === 20) this.toast(`🎁 SET BONUS (20/${RELICS.length}): +20% SPD!`);
        if (this.relics.length >= RELICS.length) {
          this.unlockAchievement('a_relics');
          this.toast(`🎁 GRANDMASTER (${RELICS.length}/${RELICS.length}): +3 HP Lifesteal on Kill!`);
        }
        this.checkQuests();
        this.autoSave();
      }
    }
  }

  openChest(ch) {
    if (ch.opened) return;
    ch.opened = true;
    this.openedChests.push(ch.id);
    sfx.fanfare();
    this.particles.burst(ch.x, ch.y - 20, 22, '#ffd85e', 220, 0.65, 5, 340);
    this.particles.ring(ch.x, ch.y - 20, '#ffe89c', 74, 0.45, 4);

    if (ch.rewardType === 'weapon') {
      if (!this.unlockedWeapons.includes(ch.rewardId)) {
        this.unlockedWeapons.push(ch.rewardId);
      }
      this.player.equippedWeapon = ch.rewardId;
      this.renderWeaponBar();
      this.toast(`NEW WEAPON: ${ch.label}!`);
      if (this.unlockedWeapons.length >= WEAPONS.length) this.unlockAchievement('a_weapons');
    } else if (ch.rewardType === 'heart_vessel') {
      this.player.maxHp += ch.rewardId;
      this.player.hp = this.player.maxHp;
      this.toast(`MAX HP +${ch.rewardId}! Full Heal!`);
    } else if (ch.rewardType === 'treasure') {
      const goldAmt = ch.rewardId || 200;
      this.gold += goldAmt;
      if (this.potions < 6) this.potions++;
      if (this.elixirs < 4) this.elixirs++;
      if (this.bombs < 10) this.bombs++;
      this.toast(`💰 ${ch.label}: +${goldAmt}g + Supplies!`);
    }
    this.grantXp(45, ch.x, ch.y - 26);
    this.checkQuests();
    this.autoSave();
  }

  updateWorldInteractions(dt) {
    const p = this.player;
    const promptEl = $('context-prompt');
    let promptText = null;
    let promptAction = null;

    // Collect world items (including Sigils & Relics!)
    for (const it of this.world.items) {
      if (it.collected) continue;
      if (Math.hypot(p.x - it.x, p.y - it.y) < 38) {
        it.collected = true;
        this.collectedItems.push(it.id);
        this.grantPickup(it.kind, it.val, it.x, it.y, it.relicId, it.sigilId);
      }
    }

    // Activate checkpoints on walk-past
    for (const cp of this.world.checkpoints) {
      if (Math.hypot(p.x - cp.x, p.y - (cp.y - 24)) < 54) {
        if (!cp.active || this.checkpointId !== cp.id) {
          const isNew = !cp.active;
          cp.active = true;
          this.checkpointId = cp.id;
          if (!this.activatedCheckpoints.includes(cp.id)) this.activatedCheckpoints.push(cp.id);
          if (isNew) {
            const healAmt = Math.round(p.maxHp * 0.5);
            p.hp = Math.min(p.maxHp, p.hp + healAmt);
            this.grantXp(25, cp.x, cp.y - 40);
          }
          sfx.checkpoint();
          this.particles.ring(cp.x, cp.y - 50, '#ffe694', 56, 0.45, 3);
          this.autoSave(isNew ? `✓ Checkpoint: ${cp.label} (Saved & +50% HP)` : `✓ Checkpoint: ${cp.label} (Saved)`);
        }
      }
    }

    // Auto-open chests on touch (extra friendly for Phone/iPad!)
    for (const ch of this.world.chests) {
      if (!ch.opened && Math.hypot(p.x - ch.x, p.y - (ch.y - 16)) < 44) {
        this.openChest(ch);
      }
    }

    // Interactive Prompts (NPCs, Blessing Shrines, Lore Tablets, Warp Elevators, Paired Rune Portals, Anvil)
    const gpOn = !!this.input?.gamepad?.connected;
    const keyHint = (label) => gpOn ? `[Y] ${label}` : this.touchEnabled ? `TAP: ${label}` : `[F] ${label}`;
    if (this.world.npcs) {
      for (const npc of this.world.npcs) {
        if (Math.hypot(p.x - npc.x, p.y - (npc.y - 20)) < 68) {
          const meta = NPCS[npc.id];
          promptText = `💬 ${keyHint(`TALK TO ${meta.name}`)}`;
          promptAction = () => this.openNpcDialog(npc.id);
          break;
        }
      }
    }
    if (!promptText && this.world.shrines) {
      for (const sh of this.world.shrines) {
        if (!sh.used && Math.hypot(p.x - sh.x, p.y - (sh.y - 28)) < 66) {
          promptText = `⛩ ${keyHint(sh.label || 'BLESSING SHRINE')}`;
          promptAction = () => {
            sh.used = true;
            if (!this.usedShrines) this.usedShrines = [];
            if (!this.usedShrines.includes(sh.id)) this.usedShrines.push(sh.id);
            p.hp = p.maxHp;
            p.energy = p.maxEnergy;
            p.overdriveTimer = Math.max(p.overdriveTimer || 0, 25);
            if (this.potions < 9) this.potions++;
            sfx.shrineBless();
            this.particles.ring(sh.x, sh.y - 36, sh.color || '#ff9ef2', 92, 0.55, 5);
            this.particles.burst(sh.x, sh.y - 36, 26, sh.color || '#ff9ef2', 240, 0.65, 5, 180);
            this.toast(`⛩ ${sh.label || 'SHRINE'}: FULL HEAL, +1 POTION & 25s OVERDRIVE!`);
            this.grantXp(85, sh.x, sh.y - 44);
            this.unlockAchievement('a_shrine');
            this.checkQuests();
            this.autoSave();
          };
          break;
        }
      }
    }
    if (!promptText && this.world.loreTablets) {
      for (const lt of this.world.loreTablets) {
        if (Math.hypot(p.x - lt.x, p.y - (lt.y - 20)) < 64) {
          const info = LORE_TABLETS.find((t) => t.id === lt.id);
          promptText = `📜 ${keyHint(this.touchEnabled && !gpOn ? `READ ${info?.title || 'TABLET'}` : 'READ TABLET')}`;
          promptAction = () => this.openLoreTablet(lt.id);
          break;
        }
      }
    }
    if (!promptText && this.world.elevators) {
      for (const el of this.world.elevators) {
        if (this.activatedCheckpoints.includes(el.id) && Math.hypot(p.x - el.x, p.y - (el.y - 24)) < 62) {
          promptText = `🌀 ${keyHint('WARP ELEVATOR')}`;
          promptAction = () => this.openWarpModal();
          break;
        }
      }
    }
    if (!promptText && this.world.portals && (this.portalCooldown || 0) <= 0) {
      for (const pt of this.world.portals) {
        if (Math.hypot(p.x - pt.x, p.y - (pt.y - 24)) < 62) {
          const dest = this.world.portals.find((o) => o.id === pt.pairId);
          if (dest) {
            promptText = `🌀 ${keyHint(`PORTAL → ${dest.label}`)}`;
            promptAction = () => {
              p.x = dest.x;
              p.y = dest.y - p.h / 2 - 4;
              p.vx = 0;
              p.vy = 0;
              p.invuln = 0.7;
              this.portalCooldown = 0.8;
              this.portalsUsed = (this.portalsUsed || 0) + 1;
              this.snapCameraTo(p.x, p.y);
              sfx.portal();
              this.particles.ring(p.x, p.y, dest.color || '#c978ff', 68, 0.45, 4);
              this.toast(`🌀 Warped to ${dest.label}!`);
              this.unlockAchievement('a_portal');
            };
            break;
          }
        }
      }
    }
    if (!promptText) {
      for (const an of this.world.anvils) {
        if (Math.hypot(p.x - an.x, p.y - (an.y - 18)) < 68) {
          promptText = `⚒ ${keyHint('FORGE & SHOP')}`;
          promptAction = () => this.openAnvil();
          break;
        }
      }
    }
    if (!promptText && this.sigils.length < 4 && !this.peacefulMode && this.world.sealGateTiles?.length) {
      const gateY = this.world.sealGateTiles[0].r * TILE;
      const gateX = (this.world.sealGateLadderCol || 53) * TILE;
      if (Math.abs(p.y - gateY) < 110 && Math.abs(p.x - gateX) < 180) {
        promptText = `🔒 6,000m ABYSSAL SEAL: NEED ${this.sigils.length}/4 SIGILS`;
        promptAction = () => this.openCodex('quests');
      }
    }

    // Earth Core Shard Victory! (Always reachable — 0 kills supported! Guarded against pausing over modal!)
    if (this.coreShard && !this.coreShard.collected) {
      if (Math.hypot(p.x - this.coreShard.x, p.y - this.coreShard.y) < 52) {
        this.coreShard.collected = true;
        this.player.victoryTimer = 2.5;
        this.victoryPending = true;
        this.victoryTimer = 1.15;
        sfx.fanfare();
        this.particles.burst(this.coreShard.x, this.coreShard.y, 48, '#ffe675', 340, 1.0, 6, 200);
        this.unlockAchievement('a_core');
        if (this.enemiesDefeated === 0) this.unlockAchievement('a_pacifist');
        this.checkQuests();
        this.autoSave();
      }
    }

    if (this.victoryPending && this.mode === 'playing') {
      this.victoryTimer -= dt;
      if (this.victoryTimer <= 0) {
        this.victoryPending = false;
        this.showVictoryModal();
      }
    }

    if (promptText && this.input.consumeInteract() && promptAction) {
      promptAction();
    } else if (!promptText) {
      this.input.consumeInteract();
    }

    if (promptText && !this.showMap) {
      promptEl.textContent = promptText;
      promptEl.classList.remove('hidden');
    } else {
      promptEl.classList.add('hidden');
    }
  }

  showVictoryModal() {
    const badge = $('victory-badge');
    if (badge) {
      if (this.enemiesDefeated === 0) {
        badge.textContent = '🕊 PEACEFUL DELVER • 0 KILLS';
        badge.classList.remove('hidden');
      } else if (this.ascension > 0) {
        badge.textContent = `👑 ASCENSION +${this.ascension}`;
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }
    const score = (this.relics.length * 10) + (this.sigils.length * 20) + (this.loreFound.length * 7) +
      (this.achievements.length * 5) + (this.enemiesDefeated === 0 ? 40 : 0) + (this.deaths === 0 ? 30 : 0) - (this.deaths * 10);
    const rank = score >= 210 ? 'S+' : score >= 165 ? 'S' : score >= 115 ? 'A' : score >= 70 ? 'B' : 'C';
    const rankEl = $('victory-rank');
    if (rankEl) rankEl.textContent = `RANK ${rank}`;

    $('victory-stats').innerHTML = this.buildStatBoxes([
      ['Time', formatTime(this.playTimeSec)],
      ['Level', `LV ${this.level}`],
      ['Sigils', `${this.sigils.length}/4`],
      ['Relics', `${this.relics.length}/${RELICS.length}`],
      ['Lore', `${this.loreFound.length}/${LORE_TABLETS.length}`],
      ['Trophies', `${this.achievements.length}/${ACHIEVEMENTS.length}`],
      ['Weapons', `${this.unlockedWeapons.length}/${WEAPONS.length}`],
      ['Blocks', this.blocksMined],
      ['Kills / Deaths', `${this.enemiesDefeated}/${this.deaths}`],
    ]);
    this.setMode('victory');
  }

  updateAfterimages(dt) {
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 4.5;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }
  }

  shake(mag) {
    if (!this.shakeEnabled) return;
    this.cam.shake = Math.max(this.cam.shake, mag);
    if (this.input?.gamepad?.connected && mag >= 2.2) {
      const now = this.time || 0;
      if (now - (this.lastRumbleAt || -1) > 0.09) {
        this.lastRumbleAt = now;
        const weak = Math.min(0.85, mag / 12);
        const strong = Math.min(0.95, Math.max(0, (mag - 2) / 10));
        this.input.gamepad.rumble(Math.min(200, Math.round(60 + mag * 10)), weak, strong);
      }
    }
  }

  updateCamera(dt) {
    const p = this.player;
    const visW = this.viewW / this.cam.zoom;
    const visH = this.viewH / this.cam.zoom;
    const lookX = p.facing * 52;
    const targetX = Math.max(0, Math.min(WORLD_COLS * TILE - visW, p.x + lookX - visW / 2));
    const targetY = Math.max(0, Math.min(WORLD_ROWS * TILE - visH, p.y - visH * 0.48));
    this.cam.x += (targetX - this.cam.x) * Math.min(1, dt * 7.5);
    this.cam.y += (targetY - this.cam.y) * Math.min(1, dt * 7.5);

    if (this.cam.shake > 0.1 && this.shakeEnabled) {
      this.cam.shakeX = (Math.random() - 0.5) * this.cam.shake * 2;
      this.cam.shakeY = (Math.random() - 0.5) * this.cam.shake * 2;
      this.cam.shake *= Math.pow(0.04, dt);
    } else {
      this.cam.shake = 0;
      this.cam.shakeX = 0;
      this.cam.shakeY = 0;
    }
  }

  updateHUD(depthM = yToDepthMeters(this.player.y), biome = getBiomeAtDepth(depthM)) {
    const p = this.player;
    $('hud-hp-fill').style.width = `${Math.max(0, (p.hp / p.maxHp) * 100)}%`;
    $('hud-hp-text').textContent = `${Math.ceil(p.hp)}/${p.maxHp}`;
    $('hud-en-fill').style.width = `${Math.max(0, (p.energy / p.maxEnergy) * 100)}%`;
    const xpNeed = this.level * 110;
    const xpFill = $('hud-xp-fill');
    if (xpFill) xpFill.style.width = `${Math.min(100, (this.xp / xpNeed) * 100)}%`;
    const lvTxt = $('hud-lvl-text');
    if (lvTxt) lvTxt.textContent = `LV ${this.level}`;
    $('hud-depth-num').textContent = depthM;
    $('hud-biome-name').textContent = this.ascension > 0 ? `${biome.name} +${this.ascension}` : biome.name;
    $('hud-gold').textContent = this.gold;
    $('hud-gems').textContent = this.gems;
    $('hud-relics').textContent = `${this.relics.length}/${RELICS.length}`;
    const sigEl = $('hud-sigils');
    if (sigEl) sigEl.textContent = `${this.sigils.length}/4`;

    const pq = $('qi-potion-cnt'); if (pq) pq.textContent = this.potions;
    const eq = $('qi-elixir-cnt'); if (eq) eq.textContent = this.elixirs;
    const bq = $('qi-bomb-cnt'); if (bq) bq.textContent = this.bombs;
    const tq = $('qi-torch-cnt'); if (tq) tq.textContent = this.torches;
    $('qi-potion')?.classList.toggle('empty', this.potions <= 0);
    $('qi-potion')?.classList.toggle('low-hp-pulse', this.potions > 0 && p.hp > 0 && p.hp / p.maxHp < 0.35);
    $('qi-elixir')?.classList.toggle('empty', this.elixirs <= 0);
    $('qi-bomb')?.classList.toggle('empty', this.bombs <= 0);
    $('qi-torch')?.classList.toggle('empty', this.torches <= 0);

    const evHud = $('event-hud');
    if (evHud && this.events?.active) {
      const ev = this.events.active;
      evHud.classList.remove('hidden');
      evHud.style.borderColor = ev.color;
      $('event-icon').textContent = ev.icon;
      $('event-name').textContent = ev.title;
      $('event-bar-fill').style.background = ev.color;
      $('event-bar-fill').style.width = `${Math.max(0, (ev.timer / ev.duration) * 100)}%`;
    } else if (evHud) {
      evHud.classList.add('hidden');
    }

    const buffHud = $('buff-hud');
    if (buffHud) {
      const od = p.overdriveTimer || 0;
      const elx = p.elixirTimer || 0;
      const web = p.slowTimer || 0;
      const parts = [];
      if (p.inLowGrav) parts.push(`🪐 LOW-G`);
      if (od > 0) parts.push(`⚡ OVERDRIVE ${od.toFixed(1)}s`);
      if (elx > 0) parts.push(`🧪 HASTE ${elx.toFixed(1)}s`);
      if (web > 0) parts.push(`🕸 WEBBED ${web.toFixed(1)}s`);
      if (this.combo >= 2 && this.comboTimer > 0) parts.push(`🔥 ${this.combo}x COMBO`);
      if ((this.streak || 0) >= 3 && this.streakTimer > 0) parts.push(`💀 ${this.streak}x STREAK`);
      if (parts.length) {
        buffHud.classList.remove('hidden');
        buffHud.textContent = parts.join(' • ');
      } else {
        buffHud.classList.add('hidden');
      }
    }
  }

  // ==================== CORE DELVER 3.0 ADVENTURE SYSTEMS ====================
  grantSigil(sigilId, x = this.player.x, y = this.player.y) {
    if (!sigilId || this.sigils.includes(sigilId)) return;
    this.sigils.push(sigilId);
    const meta = SIGILS.find((s) => s.id === sigilId);
    sfx.fanfare();
    this.particles.ring(x, y, meta?.color || '#ff78d4', 84, 0.55, 5);
    this.toast(`🔑 SIGIL FOUND: ${meta?.icon || '🔑'} ${meta?.name || sigilId} (${this.sigils.length}/4)!`);
    this.grantXp(75, x, y);
    this.unlockAchievement('a_sigil1');
    if (this.sigils.length >= 4) {
      this.unlockAchievement('a_sigil4');
      this.toast('✨ ALL 4 SIGILS UNITED! 6,000m Abyssal Seal Gate OPENED!');
    }
    this.openSealGateIfReady();
    this.checkQuests();
    this.autoSave();
  }

  openSealGateIfReady() {
    if (!this.world.sealGateTiles) return;
    const ladderCol = this.world.sealGateLadderCol || 53;
    const open = this.sigils.length >= 4 || this.peacefulMode;
    for (const { c, r } of this.world.sealGateTiles) {
      this.world.tiles[r * WORLD_COLS + c] = open ? (c === ladderCol ? T.LADDER : T.AIR) : T.SEAL_GATE;
    }
  }

  applyDoorStates() {
    if (!this.world.doors) return;
    for (const door of this.world.doors) {
      const open = this.openedDoors.includes(door.id);
      door.open = open;
      for (const { c, r } of door.tiles) {
        this.world.tiles[r * WORLD_COLS + c] = open ? T.AIR : T.DOOR_LOCKED;
      }
    }
    if (this.world.plates) {
      for (const pl of this.world.plates) {
        if (this.openedDoors.includes(pl.doorId)) pl.pressed = true;
      }
    }
  }

  useElixir() {
    const p = this.player;
    if (this.elixirs <= 0) {
      this.toast('No Elixirs left! Buy at Forge Anvil [F]');
      return;
    }
    this.elixirs--;
    this.elixirsUsed++;
    p.elixirTimer = 15.0;
    p.energy = p.maxEnergy;
    sfx.bloomChime();
    this.particles.ring(p.x, p.y, '#c978ff', 62, 0.4, 4);
    this.particles.text(p.x, p.y - 32, 'HASTE +42% (15s)!', '#e4baff', 14, 1.0);
    this.unlockAchievement('a_elixir');
    this.updateHUD();
  }

  queueBanner(type, payload) {
    this.bannerQueue.push({ type, payload });
    if (this.bannerTimer <= 0) this.processBanners(0);
  }

  processBanners(dt) {
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      return;
    }
    const next = this.bannerQueue.shift();
    if (!next) return;
    if (next.type === 'biome') this.showBiomeBanner(next.payload);
    else this.showEventBanner(next.payload);
    this.bannerTimer = 3.2;
  }

  grantXp(amount, x = this.player.x, y = this.player.y) {
    const xpMult = this.relics.length >= 8 ? 1.15 : 1.0;
    this.xp += Math.round(amount * xpMult);
    let leveled = false;
    while (this.xp >= this.level * 110) {
      this.xp -= this.level * 110;
      this.level++;
      this.player.maxHp += 15;
      this.player.hp = this.player.maxHp;
      this.levelUpFlash = 0.85;
      leveled = true;
      sfx.levelUp();
      this.particles.ring(x, y, '#ffe56b', 96, 0.55, 5);
      this.particles.text(x, y - 42, `LEVEL UP! LV ${this.level}`, '#ffe56b', 16, 1.3);
      this.toast(`⭐ LEVEL ${this.level}! +15 Max HP, Full Heal & +5% DMG!`);
      if (this.level >= 5) this.unlockAchievement('a_level');
      if (this.level >= 10) this.unlockAchievement('a_level10');
    }
    if (!leveled && amount >= 12) {
      this.particles.text(x, y - 34, `+${Math.round(amount * xpMult)} XP`, '#a6e4ff', 11, 0.75);
    }
  }

  unlockAchievement(id) {
    if (this.achievements.includes(id)) return;
    this.achievements.push(id);
    const meta = ACHIEVEMENTS.find((a) => a.id === id);
    if (meta) {
      sfx.achievement();
      this.toast(`🏆 TROPHY: ${meta.icon} ${meta.name}`);
      this.grantXp(25);
    }
  }

  getQuestProgress(q) {
    if (q.stat === 'blocksMined') return this.blocksMined;
    if (q.stat === 'cratesBroken') return this.cratesBroken || this.brokenCrates.length;
    if (q.stat === 'enemiesDefeated') return this.enemiesDefeated;
    if (q.stat === 'hasDrill') return this.unlockedWeapons.includes('drill') ? 1 : 0;
    if (q.stat === 'bestDepth') return this.bestDepth;
    if (q.stat === 'relicCount') return this.relics.length;
    if (q.stat === 'sigilCount') return this.sigils.length;
    if (q.stat === 'loreCount') return this.loreFound.length;
    if (q.stat === 'secretCount') return this.secretsFound.length;
    if (q.stat === 'doorsOpened') return this.openedDoors.length;
    if (q.stat === 'shrinesUsed') return this.usedShrines?.length || 0;
    if (q.stat === 'weaponCount') return this.unlockedWeapons.length;
    if (q.stat === 'bossDefeated') return this.bossDefeated ? 1 : 0;
    if (q.stat === 'coreCollected') return this.coreShard?.collected ? 1 : 0;
    return 0;
  }

  checkQuests() {
    for (const q of QUESTS) {
      if (this.completedQuests.includes(q.id)) continue;
      if (this.getQuestProgress(q) >= q.target) {
        this.completedQuests.push(q.id);
        this.gold += q.rewardGold;
        this.grantXp(q.rewardXp);
        sfx.questDone();
        this.toast(`📜 QUEST DONE: ${q.name} (+${q.rewardGold}g, +${q.rewardXp} XP)`);
      }
    }
    this.updateQuestHUD();
  }

  updateQuestHUD() {
    const el = $('quest-pill');
    if (!el) return;
    if (this.showMap) {
      el.classList.add('hidden');
      return;
    }
    const active = QUESTS.find((q) => !this.completedQuests.includes(q.id));
    if (!active) {
      el.classList.add('hidden');
      return;
    }
    const cur = Math.min(active.target, this.getQuestProgress(active));
    el.classList.remove('hidden');
    el.textContent = `📜 ${active.name} (${cur}/${active.target})`;
  }

  advanceTutorial(id) {
    if (this.tutorialDone) return;
    const step = TUTORIAL_STEPS[this.tutorialStep];
    if (step && step.id === id) {
      this.tutorialStep++;
      if (this.tutorialStep >= TUTORIAL_STEPS.length) {
        this.tutorialDone = true;
        this.toast('✓ Tutorial Complete! +40g Starter Bonus');
        this.gold += 40;
        sfx.questDone();
      }
      this.updateTutorialUI();
    }
  }

  updateTutorialUI() {
    const pill = $('tutorial-pill');
    if (!pill) return;
    if (this.showMap || this.tutorialDone || this.tutorialStep >= TUTORIAL_STEPS.length) {
      pill.classList.add('hidden');
      return;
    }
    const step = TUTORIAL_STEPS[this.tutorialStep];
    pill.classList.remove('hidden');
    const txt = $('tutorial-text');
    const msg = this.touchEnabled && step.touchText ? step.touchText : step.text;
    if (txt) txt.textContent = `${this.tutorialStep + 1}/${TUTORIAL_STEPS.length} • ${msg}`;
  }

  usePotion() {
    const p = this.player;
    if (this.potions <= 0) {
      this.toast('No Potions left! Buy at Forge Anvil [F]');
      return;
    }
    if (p.hp >= p.maxHp) {
      this.toast('HP is already full!');
      return;
    }
    this.potions--;
    this.potionsUsed++;
    const heal = Math.round(p.maxHp * 0.5);
    p.hp = Math.min(p.maxHp, p.hp + heal);
    sfx.potion();
    this.particles.ring(p.x, p.y, '#73e08f', 54, 0.35, 4);
    this.particles.text(p.x, p.y - 30, `+${heal} HP`, '#73e08f', 16, 0.85);
    this.updateHUD();
  }

  throwTNT() {
    const p = this.player;
    if (this.bombs <= 0) {
      this.toast('No TNT left! Buy at Forge Anvil [F]');
      return;
    }
    this.bombs--;
    this.bombsUsed++;
    this.projectiles.push({
      fromPlayer: true,
      kind: 'tnt',
      x: p.x + p.facing * 20,
      y: p.y - 10,
      vx: p.facing * 320,
      vy: -310,
      r: 10,
      dmg: 85,
      minePower: 5,
      blastRadius: 118,
      knockback: 460,
      ignoreArmor: true,
      life: 1.5,
    });
    sfx.dash();
    this.unlockAchievement('a_demo');
    this.updateHUD();
  }

  placeTorch() {
    const p = this.player;
    if (this.torches <= 0) {
      this.toast('No Torches left! Buy at Forge Anvil [F]');
      return;
    }
    this.torches--;
    this.torchesPlaced++;
    this.placedTorches.push({ x: Math.round(p.x), y: Math.round(p.y + p.h / 2) });
    if (this.placedTorches.length > 60) this.placedTorches.shift();
    sfx.torch();
    this.particles.burst(p.x, p.y, 10, '#ffc94d', 110, 0.35, 3, -60);
    this.unlockAchievement('a_torch');
    this.updateHUD();
  }

  openDialog(title, sub, lines, onClose = null) {
    $('dialog-title').textContent = title;
    $('dialog-sub').textContent = sub;
    $('dialog-body').innerHTML = lines.map((l) => `<p>${l}</p>`).join('');
    this.dialogCloseCb = onClose;
    this.prevModalMode = this.mode === 'dialog' ? 'playing' : this.mode;
    this.setMode('dialog');
  }

  openNpcDialog(npcId) {
    const meta = NPCS[npcId];
    if (!meta) return;
    const first = !this.talkedNpcs.includes(npcId);
    if (first) this.talkedNpcs.push(npcId);
    const lines = [...meta.dialog];
    let cb = null;
    if (first && npcId === 'orin' && this.potions < 6) {
      lines.push('<strong style="color:#73e08f">★ Orin gifted you +1 Healing Potion!</strong>');
      this.potions++;
      sfx.potion();
    } else if (first && npcId === 'barnaby') {
      lines.push('<strong style="color:#f7c348">★ Barnaby tipped you +20g starter funds!</strong>');
      this.gold += 20;
      sfx.gold();
    }
    if (first) {
      cb = () => this.grantXp(20);
      this.autoSave();
    }
    sfx.dialog();
    this.openDialog(meta.name, meta.title, lines, cb);
  }

  openLoreTablet(loreId) {
    const info = LORE_TABLETS.find((t) => t.id === loreId);
    if (!info) return;
    const first = !this.loreFound.includes(loreId);
    if (first) {
      this.loreFound.push(loreId);
      this.grantXp(30);
      this.unlockAchievement('a_lore');
      this.checkQuests();
      this.autoSave();
    }
    sfx.dialog();
    this.openDialog(info.title, info.biome, [info.text]);
  }

  openCodex(tab = this.codexTab) {
    this.codexTab = tab;
    this.prevModalMode = this.mode === 'codex' ? 'playing' : this.mode;
    this.renderCodex();
    this.setMode('codex');
  }

  renderCodex() {
    document.querySelectorAll('[data-codex-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.codexTab === this.codexTab);
    });
    const body = $('codex-body');
    if (!body) return;
    if (this.codexTab === 'quests') {
      body.innerHTML = QUESTS.map((q) => {
        const done = this.completedQuests.includes(q.id);
        const cur = Math.min(q.target, this.getQuestProgress(q));
        return `<div class="codex-row ${done ? 'done' : ''}">
          <div><strong>${done ? '✓' : '○'} ${q.name}</strong><p>${q.desc}</p></div>
          <span class="codex-meta">${done ? 'DONE' : `${cur}/${q.target}`}<br><small>+${q.rewardGold}g • +${q.rewardXp}XP</small></span>
        </div>`;
      }).join('');
    } else if (this.codexTab === 'bestiary') {
      const seenCount = this.discoveredEnemies.length;
      const header = `<div class="set-bonus-strip">DISCOVERED: <strong>${seenCount}/${BESTIARY.length}</strong> • MAX STREAK: <strong>${this.maxStreak}x</strong></div>`;
      body.innerHTML = header + BESTIARY.map((b) => {
        const kills = this.killsByKind?.[b.kind] || 0;
        const found = this.discoveredEnemies.includes(b.kind) || kills > 0;
        const status = found ? `<span class="badge-found">FOUND • ${kills} KO</span>` : `<span class="badge-unseen">UNSEEN</span>`;
        return `<div class="codex-row ${found ? 'done' : ''}">
          <div><strong>${found ? b.name : `??? (${b.biome.split('(')[0].trim()})`}</strong><p>${found ? b.tip : 'Explore underground to spot this creature.'}</p></div>
          <span class="codex-meta">${b.biome}<br>${status}</span>
        </div>`;
      }).join('');
    } else if (this.codexTab === 'relics') {
      const n = this.relics.length;
      const strip = `<div class="set-bonus-strip">
        <span class="${n >= 4 ? 'sb-on' : ''}">4: +10% Gold</span>
        <span class="${n >= 8 ? 'sb-on' : ''}">8: +15% XP</span>
        <span class="${n >= 12 ? 'sb-on' : ''}">12: +10% Crit</span>
        <span class="${n >= 16 ? 'sb-on' : ''}">16: +25% DMG</span>
        <span class="${n >= 20 ? 'sb-on' : ''}">20: +20% SPD</span>
        <span class="${n >= 24 ? 'sb-on' : ''}">24: Lifesteal</span>
      </div>`;
      body.innerHTML = strip + `<div class="relic-dots-grid">${RELICS.map((r) => {
        const found = this.relics.includes(r.id);
        return `<div class="relic-chip ${found ? 'found' : ''}">${found ? r.icon : '？'}<br>${found ? r.name : r.biome.toUpperCase()}</div>`;
      }).join('')}</div>`;
    } else if (this.codexTab === 'lore') {
      body.innerHTML = LORE_TABLETS.map((lt) => {
        const found = this.loreFound.includes(lt.id);
        return `<div class="codex-row ${found ? 'done' : ''}">
          <div><strong>${found ? '📜 ' + lt.title : '🔒 Undiscovered Tablet'}</strong><p>${found ? lt.text : `Search the ${lt.biome}.`}</p></div>
          <span class="codex-meta">${lt.biome}</span>
        </div>`;
      }).join('');
    } else {
      body.innerHTML = `<div class="trophy-grid">${ACHIEVEMENTS.map((a) => {
        const got = this.achievements.includes(a.id);
        return `<div class="trophy-chip ${got ? 'got' : ''}"><span>${got ? a.icon : '🔒'}</span><div><strong>${a.name}</strong><small>${a.desc}</small></div></div>`;
      }).join('')}</div>`;
    }
  }

  openWarpModal() {
    this.prevModalMode = 'playing';
    const list = $('warp-list');
    list.innerHTML = '';
    for (const el of this.world.elevators) {
      const unlocked = this.activatedCheckpoints.includes(el.id);
      const isHere = this.checkpointId === el.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `btn ${unlocked ? (isHere ? 'btn-secondary' : 'btn-primary') : 'btn-ghost'} btn-sm`;
      btn.disabled = !unlocked;
      btn.innerHTML = `<span>${unlocked ? '🌀' : '🔒'} ${el.label}</span><small>${el.depth}m ${isHere ? '• HERE' : unlocked ? '• WARP' : '• LOCKED'}</small>`;
      if (unlocked) {
        btn.onclick = () => {
          this.player.x = el.x;
          this.player.y = el.y - this.player.h / 2 - 4;
          this.player.vx = 0;
          this.player.vy = 0;
          this.player.invuln = 0.8;
          this.checkpointId = el.id;
          this.snapCameraTo(this.player.x, this.player.y);
          sfx.warp();
          this.particles.ring(this.player.x, this.player.y, '#7beaff', 68, 0.45, 4);
          this.toast(`Warped to ${el.label}!`);
          this.autoSave();
          this.setMode('playing');
        };
      }
      list.appendChild(btn);
    }
    this.setMode('warp');
  }

  breakCrate(cr) {
    if (cr.broken) return;
    cr.broken = true;
    this.brokenCrates.push(cr.id);
    this.cratesBroken = Math.max(this.cratesBroken + 1, this.brokenCrates.length);
    sfx.rockBreak();
    this.particles.burst(cr.x, cr.y - 16, 12, cr.kind === 'crate' ? '#b87f47' : '#d97654', 190, 0.4, 4, 420);
    const roll = Math.random();
    if (roll < 0.12) this.spawnDrop(cr.x, cr.y - 16, 'elixir', 1);
    else if (roll < 0.28) this.spawnDrop(cr.x, cr.y - 16, 'potion', 1);
    else if (roll < 0.42) this.spawnDrop(cr.x, cr.y - 16, 'bomb_pick', 1);
    else if (roll < 0.6) this.spawnDrop(cr.x, cr.y - 16, 'heart', 25);
    else if (roll < 0.76) this.spawnDrop(cr.x, cr.y - 16, 'gem', 30);
    else {
      this.spawnDrop(cr.x - 6, cr.y - 16, 'gold', 15);
      this.spawnDrop(cr.x + 6, cr.y - 16, 'gold', 15);
    }
    this.grantXp(8, cr.x, cr.y - 20);
    this.unlockAchievement('a_crate');
    this.checkQuests();
  }

  updateWorldProps(dt) {
    const p = this.player;
    const prevBottom = p.y + p.h / 2;
    // Ambient surface butterflies
    if (this.world.butterflies) {
      for (const bf of this.world.butterflies) {
        bf.x += bf.vx * dt;
        bf.y = bf.baseY + Math.sin(this.time * 2.5 + bf.ph) * 14;
        if (bf.x < 12 * TILE || bf.x > (WORLD_COLS - 10) * TILE) bf.vx *= -1;
      }
    }
    // Ceiling drips
    if (this.world.drips) {
      for (const d of this.world.drips) {
        d.timer -= dt;
        if (d.timer <= 0 && Math.abs(d.x - p.x) < 900 && Math.abs(d.y - p.y) < 700) {
          d.timer = d.period + Math.random() * 1.1;
          this.dripDrops.push({ x: d.x, y: d.y, vy: 120, color: d.color, life: 2.5 });
        }
      }
    }
    for (let i = this.dripDrops.length - 1; i >= 0; i--) {
      const dr = this.dripDrops[i];
      dr.life -= dt;
      dr.vy = Math.min(580, dr.vy + 760 * dt);
      dr.y += dr.vy * dt;
      if (dr.life <= 0 || isSolidTile(this.getTileAt(dr.x, dr.y))) {
        this.particles.burst(dr.x, dr.y, 2, dr.color, 55, 0.2, 2, 160);
        this.dripDrops.splice(i, 1);
      }
    }
    // Bounce mushrooms
    if (this.world.mushrooms) {
      for (const m of this.world.mushrooms) {
        m.squash = Math.max(0, (m.squash || 0) - dt * 4.5);
        if (p.vy >= 0 && Math.abs(p.x - m.x) < 28 && prevBottom >= m.y - 32 && prevBottom <= m.y + 8) {
          p.vy = m.power;
          p.grounded = false;
          p.jumpsLeft = this.getMaxAirJumps();
          p.scaleX = 0.76;
          p.scaleY = 1.28;
          m.squash = 1;
          sfx.boing();
          this.particles.ring(m.x, m.y - 24, m.color || '#ffe078', 42, 0.28, 3);
        }
      }
    }
    // Moving platforms (swept collision prevents fast-fall tunneling!)
    if (this.world.movingPlats) {
      for (const mp of this.world.movingPlats) {
        const oldX = mp.x;
        mp.x += mp.vx * mp.dir * dt;
        if (mp.x <= mp.minX) { mp.x = mp.minX; mp.dir = 1; }
        if (mp.x >= mp.maxX) { mp.x = mp.maxX; mp.dir = -1; }
        const dx = mp.x - oldX;
        const pPrevBot = p.prevBottom !== undefined ? p.prevBottom : prevBottom - p.vy * dt;
        if (p.vy >= 0 && p.dropThroughTimer <= 0 &&
          p.x + p.w * 0.35 >= mp.x && p.x - p.w * 0.35 <= mp.x + mp.w &&
          pPrevBot <= mp.y + 10 && prevBottom >= mp.y - 4) {
          p.y = mp.y - p.h / 2;
          p.x += dx;
          p.vy = 0;
          p.grounded = true;
        }
      }
    }
    // Crumbling bridges (swept top-surface check)
    if (this.world.crumbleBridges) {
      for (const cb of this.world.crumbleBridges) {
        if (cb.state === 'shake') {
          cb.timer -= dt;
          if (Math.random() < 0.28) this.particles.burst(cb.x + Math.random() * cb.w, cb.y + cb.h, 1, '#a67546', 45, 0.25, 2, 220);
          if (cb.timer <= 0) {
            cb.state = 'gone';
            cb.timer = 3.4;
            sfx.crumble();
            this.particles.burst(cb.x + cb.w / 2, cb.y + 6, 8, '#855832', 120, 0.35, 3, 320);
          }
        } else if (cb.state === 'gone') {
          cb.timer -= dt;
          if (cb.timer <= 0) cb.state = 'solid';
        }
        const pPrevBot = p.prevBottom !== undefined ? p.prevBottom : prevBottom - p.vy * dt;
        if (cb.state !== 'gone' && p.vy >= 0 && p.dropThroughTimer <= 0 &&
          p.x + p.w * 0.35 >= cb.x && p.x - p.w * 0.35 <= cb.x + cb.w &&
          pPrevBot <= cb.y + 10 && prevBottom >= cb.y - 4) {
          p.y = cb.y - p.h / 2;
          p.vy = 0;
          p.grounded = true;
          if (cb.state === 'solid') {
            cb.state = 'shake';
            cb.timer = 0.65;
          }
        }
      }
    }

    // ==================== CORE DELVER 6.0 INTERACTIVE WORLD FEATURES ====================
    // 1. Updraft Wind / Bubble / Thermal Vents (lift player & reset air jumps!)
    if (this.world.vents) {
      let inVent = false;
      for (const v of this.world.vents) {
        if (p.x >= v.x - 4 && p.x <= v.x + v.w + 4 && p.y + p.h / 2 >= v.y && p.y - p.h / 2 <= v.y + v.h) {
          inVent = true;
          p.lastVentTime = this.time;
          p.groundPounding = false;
          p.vy = Math.max(-440, p.vy - v.power * dt);
          p.jumpsLeft = this.getMaxAirJumps();
          if (Math.random() < 0.25) {
            this.particles.burst(p.x + (Math.random() - 0.5) * 18, p.y + 12, 1, v.color, 95, 0.28, 3, -180);
          }
          break;
        }
      }
      if (inVent) {
        this.ventSfxTimer = (this.ventSfxTimer || 0) - dt;
        if (this.ventSfxTimer <= 0) {
          this.ventSfxTimer = 0.35;
          sfx.windLift();
        }
      }
    }

    // 2. Animated Conveyor Belts (zip player fast across dungeon corridors!)
    if (this.world.conveyors) {
      for (const cv of this.world.conveyors) {
        const feetY = p.y + p.h / 2;
        if (p.grounded && p.x + p.w * 0.35 >= cv.x && p.x - p.w * 0.35 <= cv.x + cv.w &&
          feetY >= cv.y - 6 && feetY <= cv.y + 14) {
          p.x += cv.dir * cv.speed * dt;
          this.resolveCollisionsX(p);
        }
      }
    }

    // 3. Healing Crystal Springs (restore HP & Energy when standing inside!)
    if (this.world.springs) {
      let inSpring = false;
      for (const sp of this.world.springs) {
        if (p.x >= sp.x - 8 && p.x <= sp.x + sp.w + 8 && Math.abs((p.y + p.h / 2) - (sp.y + 22)) < 26) {
          inSpring = true;
          p.energy = Math.min(p.maxEnergy, p.energy + 42 * dt);
          break;
        }
      }
      if (inSpring && p.hp < p.maxHp) {
        this.springHealTimer = (this.springHealTimer || 0) + dt;
        if (this.springHealTimer >= 0.75) {
          this.springHealTimer = 0;
          const amt = Math.min(18, p.maxHp - p.hp);
          p.hp += amt;
          sfx.springHeal();
          this.particles.text(p.x, p.y - 34, `+${amt} HP`, '#6ef0dc', 13, 0.72);
          this.particles.burst(p.x, p.y + 6, 4, '#6ef0dc', 90, 0.3, 3, -90);
        }
      } else if (!inSpring) {
        this.springHealTimer = 0;
      }
    }

    // 4. Pressure Plates & Locked Dungeon Doors!
    if (this.world.plates && this.world.doors) {
      for (const pl of this.world.plates) {
        if (pl.pressed) continue;
        if (Math.abs(p.x - pl.x) < 28 && Math.abs((p.y + p.h / 2) - pl.y) < 18) {
          pl.pressed = true;
          if (!this.openedDoors.includes(pl.doorId)) this.openedDoors.push(pl.doorId);
          sfx.plateClick();
          sfx.doorOpen();
          this.applyDoorStates();
          const door = this.world.doors.find((d) => d.id === pl.doorId);
          if (door && door.tiles.length) {
            const first = door.tiles[0];
            this.particles.burst((first.c + 0.5) * TILE, (first.r + 2) * TILE, 18, pl.color, 210, 0.55, 4, 240);
          }
          this.shake(7);
          this.grantXp(45, pl.x, pl.y - 24);
          this.unlockAchievement('a_vault');
          this.toast('🚪 RUNE DOOR UNLOCKED!');
          this.checkQuests();
          this.autoSave();
        }
      }
    }

    // 5. Hidden Secret Room Discovery!
    if (this.world.secretRooms) {
      for (const sr of this.world.secretRooms) {
        if (this.secretsFound.includes(sr.id)) continue;
        if (p.x >= sr.x && p.x <= sr.x + sr.w && p.y >= sr.y && p.y <= sr.y + sr.h) {
          this.secretsFound.push(sr.id);
          this.gold += sr.rewardGold || 80;
          this.grantXp(60, p.x, p.y - 30);
          sfx.secretFound();
          this.particles.ring(p.x, p.y, '#73e08f', 78, 0.45, 4);
          this.toast(`🕵 SECRET FOUND: ${sr.name}! (+${sr.rewardGold || 80}g)`);
          this.unlockAchievement('a_secret1');
          if (this.secretsFound.length >= 5) this.unlockAchievement('a_secret5');
          this.checkQuests();
          this.autoSave();
        }
      }
    }

    // ==================== CORE DELVER 8.0 ENDGAME MECHANICS ====================
    // 6. High-Speed Boost Rings (launch player & reset air jumps/dash!)
    if (this.world.boostRings) {
      for (const ring of this.world.boostRings) {
        if (ring.cd > 0) ring.cd = Math.max(0, ring.cd - dt);
        if (ring.cd <= 0 && Math.hypot(p.x - ring.x, p.y - ring.y) < 38) {
          ring.cd = 0.45;
          if (ring.vx !== 0) p.vx = ring.vx;
          p.vy = ring.vy;
          p.grounded = false;
          p.onLadder = false;
          p.groundPounding = false;
          p.jumpsLeft = this.getMaxAirJumps();
          p.dashCd = 0;
          p.lastVentTime = this.time;
          p.scaleX = 0.78;
          p.scaleY = 1.26;
          sfx.boostRing();
          this.particles.ring(ring.x, ring.y, ring.color || '#4ce8ff', 64, 0.35, 4);
          this.particles.burst(ring.x, ring.y, 12, ring.color || '#4ce8ff', 220, 0.38, 4, 60);
          this.unlockAchievement('a_boost_ring');
        }
      }
    }

    // 7. Timed Laser Security Gates (dash-throughable or wait for off-cycle!)
    if (this.world.laserGates && !this.peacefulMode) {
      const diff = this.getDiffConfig();
      for (const lg of this.world.laserGates) {
        const period = lg.period || 3.2;
        const phase = ((this.time + (lg.offset || 0)) % period) / period;
        const active = phase < 0.46;
        if (active && p.dashTimer <= 0 && Math.abs(p.x - lg.x) < 16 &&
          p.y + p.h / 2 > lg.yTop && p.y - p.h / 2 < lg.yBot) {
          const dir = p.x >= lg.x ? 1 : -1;
          this.damagePlayer(Math.round(24 * diff.dmgMult), dir * 290, -240);
        }
      }
    }

    if (this.portalCooldown > 0) this.portalCooldown = Math.max(0, this.portalCooldown - dt);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__CORE_DELVER__ = new CoreDelverGame();
});
