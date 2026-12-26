import {
  T, TILE, WORLD_COLS, WORLD_ROWS, isSolidTile, isBreakableTile,
  getBiomeAtDepth, yToDepthMeters, PHYSICS, WEAPONS, getWeapon,
  UPGRADES, getUpgradeCost, RELICS, ENEMY_STATS, DIFFICULTIES,
} from './config.js?v=7';
import { sfx } from './audio.js?v=7';
import { loadSprites } from './sprites.js?v=7';
import {
  SLOT_COUNT, getSaveStore, getLatestSave, saveToSlot, deleteSlot,
  createEmptySave, exportSavesJSON, importSavesJSON, loadPrefs, savePrefs, formatTime,
} from './storage.js?v=7';
import { ParticleSystem } from './particles.js?v=7';
import { buildWorld } from './level.js?v=7';
import { InputManager } from './input.js?v=7';
import { GameRenderer } from './renderer.js?v=7';
import { EventManager } from './events.js?v=7';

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

    this.prefs = loadPrefs();
    sfx.muted = !!this.prefs.muted;
    this.peacefulMode = !!this.prefs.peacefulMode;
    this.difficulty = this.prefs.difficulty && DIFFICULTIES[this.prefs.difficulty] ? this.prefs.difficulty : 'hard';

    this.mode = 'menu'; // menu | playing | paused | anvil | saves | controls | gameover | victory
    this.prevModalMode = 'menu';
    this.savesMode = 'load'; // load | save
    this.activeSlot = 0;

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
    this.input.attach(this.canvas, $('touch-controls'), () => sfx.unlock());
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 180));

    // Focus camera nicely on the sunlit surface camp for the animated Main Menu!
    this.snapCameraTo(this.world.spawnX, this.world.spawnY - 40);
    this.updateMenuButtons();
    this.syncTouchUI();
    this.syncPeacefulUI();
    this.syncDiffUI();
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
    this.brokenTilesSet = new Set(saveData.brokenTiles || []);
    for (const key of this.brokenTilesSet) {
      const [c, r] = key.split(',').map(Number);
      if (c >= 0 && c < WORLD_COLS && r >= 0 && r < WORLD_ROWS) {
        this.world.tiles[r * WORLD_COLS + c] = T.AIR;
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

    // Spawn enemies (skip boss if already defeated!)
    this.enemies = [];
    for (const sp of this.world.enemies) {
      if (sp.kind === 'core_golem' && saveData.bossDefeated) continue;
      this.enemies.push(this.createEnemy(sp));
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
    };
    this.relics = Array.isArray(saveData.relics) ? [...saveData.relics] : [];
    this.openedChests = Array.from(openedSet);
    this.activatedCheckpoints = Array.from(cpSet);
    this.collectedItems = Array.from(colSet);
    this.checkpointId = saveData.checkpointId || 'surface_camp';

    // Determine spawn point from checkpoint
    const cpObj = this.world.checkpoints.find((c) => c.id === this.checkpointId) || this.world.checkpoints[0];
    const startX = saveData.checkpointX || cpObj.x;
    const startY = (saveData.checkpointY || cpObj.y) - PHYSICS.playerH / 2 - 2;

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
      coyote: 0,
      jumpsLeft: 1 + (this.upgrades.boots > 0 ? 1 : 0),
      dropThroughTimer: 0,
      dashTimer: 0,
      dashCd: 0,
      attackCd: 0,
      attackSwingTimer: 0,
      attackSwingDur: 0.22,
      invuln: 0,
      hitFlash: 0,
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
    };

    if (this.bossDefeated && saveData.coreCollected) {
      this.coreShard = { x: this.world.coreShardSpot.x, y: this.world.coreShardSpot.y, collected: true };
    }

    this.currentBiomeId = getBiomeAtDepth(yToDepthMeters(this.player.y)).id;
    this.renderWeaponBar();
    this.updateHUD();
  }

  getDiffConfig() {
    return DIFFICULTIES[this.difficulty] || DIFFICULTIES.hard;
  }

  createEnemy(sp) {
    const st = ENEMY_STATS[sp.kind];
    const diff = this.getDiffConfig();
    const scaledHp = Math.round(st.hp * diff.hpMult);
    const scaledDmg = Math.round(st.damage * diff.dmgMult);
    const scaledSpd = Math.round(st.speed * diff.spdMult);
    return {
      id: sp.id,
      kind: sp.kind,
      name: st.name,
      boss: !!st.boss,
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
      state: sp.kind === 'bat' ? 'sleep' : 'patrol',
      stateTimer: 0,
      attackCd: (0.9 + Math.random() * 0.9) * diff.cdMult,
      summonedP3: false,
      animFrame: 0,
      animTimer: 0,
      hitFlash: 0,
      dead: false,
      deathTimer: 0,
      grounded: false,
      phase: 1,
      summonedP2: false,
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
      openedChests: [...this.openedChests],
      activatedCheckpoints: [...this.activatedCheckpoints],
      collectedItems: [...this.collectedItems],
      brokenTiles: Array.from(this.brokenTilesSet),
    };
  }

  autoSave(toastMsg = null) {
    saveToSlot(this.activeSlot, this.getSaveSnapshot());
    if (toastMsg) this.toast(toastMsg);
  }

  // ==================== UI BINDING ====================
  bindUI() {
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
    });

    // HUD buttons
    $('btn-mute').addEventListener('click', () => {
      sfx.unlock();
      sfx.toggleMute();
      this.prefs.muted = sfx.muted;
      savePrefs(this.prefs);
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

    // Pause
    $('btn-pause-close').addEventListener('click', () => this.setMode('playing'));
    $('btn-resume').addEventListener('click', () => this.setMode('playing'));
    $('btn-quick-save').addEventListener('click', () => {
      this.autoSave(`✓ Saved to Slot ${this.activeSlot + 1}`);
      sfx.save();
    });
    $('btn-open-saves-pause').addEventListener('click', () => this.openSavesModal('save'));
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
      this.toast(this.peacefulMode ? '🕊 Peaceful Mode ON (no enemy damage)' : 'Standard Mode ON');
    });
    const onCycleDiff = () => {
      this.cycleDifficulty();
      this.toast(`Difficulty: ${this.getDiffConfig().label}`);
      if (this.mode !== 'menu') {
        // Rescale alive enemies immediately when switching mid-run!
        for (const en of this.enemies) {
          if (en.dead) continue;
          const st = ENEMY_STATS[en.kind];
          const diff = this.getDiffConfig();
          const ratio = en.hp / en.maxHp;
          en.maxHp = Math.round(st.hp * diff.hpMult);
          en.hp = Math.max(1, Math.round(en.maxHp * ratio));
          en.damage = Math.round(st.damage * diff.dmgMult);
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

    // Anvil
    $('btn-anvil-close').addEventListener('click', () => {
      this.autoSave();
      this.setMode('playing');
    });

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
    $('btn-victory-menu').addEventListener('click', () => {
      this.autoSave();
      this.updateMenuButtons();
      this.setMode('menu');
    });
  }

  startSession(saveData) {
    this.resetRuntimeState(saveData);
    this.snapCameraTo(this.player.x, this.player.y);
    this.setMode('playing');
    this.showBiomeBanner(getBiomeAtDepth(yToDepthMeters(this.player.y)));
  }

  setMode(newMode) {
    if (newMode !== 'playing') {
      this.input.clearAll();
    }
    this.mode = newMode;
    this.input.enabled = newMode === 'playing';
    const show = (id, on) => $(id).classList.toggle('hidden', !on);
    show('menu-screen', newMode === 'menu');
    show('hud', newMode !== 'menu');
    show('pause-screen', newMode === 'paused');
    show('saves-screen', newMode === 'saves');
    show('anvil-screen', newMode === 'anvil');
    show('controls-screen', newMode === 'controls');
    show('gameover-screen', newMode === 'gameover');
    show('victory-screen', newMode === 'victory');
    this.syncTouchUI();
    if (newMode === 'menu') {
      sfx.updateAmbient('surface', 110, false);
    }
  }

  syncTouchUI() {
    $('chk-touch-menu').checked = !!this.touchEnabled;
    const active = this.touchEnabled && this.mode === 'playing';
    $('touch-controls').classList.toggle('hidden', !active);
    document.body.classList.toggle('touch-active', active);
  }

  syncPeacefulUI() {
    const chk = $('chk-peaceful-menu');
    if (chk) chk.checked = !!this.peacefulMode;
    const btn = $('btn-toggle-peaceful-pause');
    if (btn) btn.textContent = `PEACEFUL: ${this.peacefulMode ? 'ON' : 'OFF'}`;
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
    $('btn-mute').textContent = sfx.muted ? '🔇' : '🔊';
  }

  updateMenuButtons() {
    const latest = getLatestSave();
    const contBtn = $('btn-continue');
    if (latest) {
      contBtn.classList.remove('hidden');
      const d = latest.data;
      $('continue-meta').textContent = `Slot ${latest.slot + 1} • ${d.biomeName || 'Surface'} • ${d.bestDepth || 0}m • ${d.relics?.length || 0}/8 Relics`;
    } else {
      contBtn.classList.add('hidden');
    }
  }

  openPause() {
    this.autoSave();
    this.prevModalMode = 'paused';
    $('pause-stats').innerHTML = this.buildStatBoxes([
      ['Depth', `${yToDepthMeters(this.player.y)}m`],
      ['Best', `${this.bestDepth}m`],
      ['Gold', this.gold],
      ['Gems', this.gems],
      ['Defeated', this.enemiesDefeated],
      ['Time', formatTime(this.playTimeSec)],
    ]);
    $('pause-relics').innerHTML = RELICS.map((r) => {
      const found = this.relics.includes(r.id);
      return `<div class="relic-chip ${found ? 'found' : ''}">${found ? r.icon : '？'} ${found ? r.name : 'Unknown'}</div>`;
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
        card.innerHTML = `
          <div class="slot-info">
            <h3>SLOT ${i + 1} — ${s.biomeName || 'SURFACE CAMP'}</h3>
            <p class="slot-meta">Depth ${s.bestDepth || 0}m • Gold ${s.gold || 0} • Relics ${s.relics?.length || 0}/8 • ${formatTime(s.playTimeSec)} • ${dt}</p>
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

  openAnvil() {
    this.renderAnvil();
    this.setMode('anvil');
  }

  renderAnvil() {
    $('anvil-gold').textContent = this.gold;
    const list = $('upgrade-list');
    list.innerHTML = '';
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
      btn.innerHTML = `<span class="w-key">${idx + 1}</span><span class="w-ico">${w.icon}</span><span class="w-name">${w.name}</span>`;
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
    sfx.rockClink();
    this.renderWeaponBar();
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

    // Smart camera zoom: ideal sightlines across desktop, iPad, phone landscape & portrait
    const minDim = Math.min(this.viewW, this.viewH);
    if (this.viewW < 520) {
      this.cam.zoom = 0.72; // phone portrait shows comfortable room horizontally
    } else if (minDim < 500) {
      this.cam.zoom = 0.8; // phone landscape
    } else if (this.viewW < 1050) {
      this.cam.zoom = 0.96; // iPad / compact laptop
    } else {
      this.cam.zoom = 1.08; // desktop crispness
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

    if (this.input.consumePause()) {
      this.openPause();
      return;
    }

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
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateShockwaves(dt);
    this.updateDrops(dt);
    this.updateWorldInteractions(dt);
    this.updateAfterimages(dt);
    this.particles.update(dt);
    this.updateCamera(dt);

    // Biome tracking, special events & ambience
    const depthM = yToDepthMeters(this.player.y);
    if (depthM > this.bestDepth) this.bestDepth = depthM;
    const biome = getBiomeAtDepth(depthM);
    if (biome.id !== this.currentBiomeId) {
      this.currentBiomeId = biome.id;
      this.showBiomeBanner(biome);
      this.events.onBiomeEntered(biome.id, this);
    }
    this.events.update(dt, this, biome.id);
    sfx.updateAmbient(biome.id, biome.ambientFreq, true);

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
    const hard = t === T.BREAK_ROCK || t === T.GEM_ORE;
    if (hard && minePower < 1) return false;

    this.world.tiles[r * WORLD_COLS + c] = T.AIR;
    this.brokenTilesSet.add(`${c},${r}`);
    const cx = (c + 0.5) * TILE;
    const cy = (r + 0.5) * TILE;
    const col = t === T.BREAK_DIRT ? '#8b5c34' : t === T.GOLD_ORE ? '#f4b93b' : t === T.GEM_ORE ? '#4ad7f7' : '#6c849c';
    this.particles.burst(cx, cy, 12, col, 210, 0.45, 5, 620);
    sfx.rockBreak();
    this.shake(3.5);

    if (t === T.GOLD_ORE) {
      this.spawnDrop(cx, cy - 8, 'gold', 25);
      this.spawnDrop(cx + 8, cy - 4, 'gold', 15);
    } else if (t === T.GEM_ORE) {
      this.spawnDrop(cx, cy - 8, 'gem', 45);
      this.spawnDrop(cx - 8, cy - 4, 'gold', 20);
    }
    return true;
  }

  spawnDrop(x, y, kind, val) {
    this.drops.push({
      x, y,
      vx: (Math.random() - 0.5) * 180,
      vy: -220 - Math.random() * 90,
      kind, val, life: 22,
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

    // Smooth energy regen (faster with battery upgrade!)
    const regenRate = 16 + (this.upgrades.energy || 0) * 6;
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

    const moveDir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const overdriveBoost = (p.overdriveTimer || 0) > 0 ? 1.28 : 1.0;
    const pulseBoost = this.events?.active?.id === 'core_pulse' ? 1.15 : 1.0;
    const speedBonus = (1 + (this.upgrades.boots || 0) * 0.08) * overdriveBoost * pulseBoost;
    const maxRun = PHYSICS.runSpeed * speedBonus;

    p.ladderBoostTimer = Math.max(0, (p.ladderBoostTimer || 0) - dt);
    p.ladderRegrabCd = Math.max(0, (p.ladderRegrabCd || 0) - dt);
    p.ladderSliding = false;

    const wantClimbInput = this.input.up || this.input.down;
    // Automatically catch the ladder whenever airborne/stepping over it (no free-fall!),
    // or whenever pressing Up/Down near it.
    const autoCatchLadder = bodyOnLadder && !p.grounded && p.dashTimer <= 0;

    if (p.nearLadder && p.ladderRegrabCd <= 0 && (wantClimbInput || autoCatchLadder)) {
      if (!p.onLadder) {
        p.onLadder = true;
        p.vy = 0;
        p.vx = 0;
        p.ladderRungTimer = 0.08;
        this.input.clearJumpBuffer?.();
        sfx.rung();
      }
      p.jumpsLeft = 1 + (this.upgrades.boots > 0 ? 1 : 0);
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
          // Fast slide start burst!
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

      // Gravity
      p.vy += PHYSICS.gravity * dt;
      if (p.vy > PHYSICS.maxFall) p.vy = PHYSICS.maxFall;

      // Coyote time
      if (p.grounded) {
        p.coyote = PHYSICS.coyoteTime;
        p.jumpsLeft = 1 + (this.upgrades.boots > 0 ? 1 : 0);
      } else {
        p.coyote = Math.max(0, p.coyote - dt);
      }

      // Jump (ground/coyote or double jump!)
      if (this.input.consumeJump()) {
        if (p.coyote > 0) {
          p.vy = PHYSICS.jumpVel;
          p.grounded = false;
          p.coyote = 0;
          p.jumpsLeft = this.upgrades.boots > 0 ? 1 : 0;
          p.scaleX = 0.8;
          p.scaleY = 1.24;
          sfx.jump(false);
          this.particles.burst(p.x, p.y + p.h / 2, 6, '#d9cbb3', 95, 0.25, 3, 200);
        } else if (p.jumpsLeft > 0) {
          p.vy = PHYSICS.doubleJumpVel;
          p.jumpsLeft--;
          p.scaleX = 0.78;
          p.scaleY = 1.26;
          sfx.jump(true);
          this.particles.ring(p.x, p.y + p.h / 2, '#ffd875', 28, 0.24, 3);
        }
      }

      // Variable jump height cut
      if (!this.input.jumpHeld && p.vy < -240) {
        p.vy *= 0.9;
      }
    }

    // Move & collide horizontally
    const wasGrounded = p.grounded;
    p.x += p.vx * dt;
    this.resolveCollisionsX(p);

    // Move & collide vertically
    p.grounded = false;
    const prevBottom = p.y + p.h / 2;
    const fallSpeed = p.vy;
    p.y += p.vy * dt;
    this.resolveCollisionsY(p, prevBottom);

    if (p.grounded && !wasGrounded) {
      p.scaleX = 1.2;
      p.scaleY = 0.82;
      sfx.land();
      this.particles.burst(p.x, p.y + p.h / 2, 5, '#c9baa2', 70, 0.22, 3, 220);
      // Hard-landing fall damage on huge reckless drops (skipped in Peaceful Mode or Overdrive!)
      if (!this.peacefulMode && fallSpeed > 750 && (p.overdriveTimer || 0) <= 0) {
        const fDmg = Math.round(((fallSpeed - 700) / 10) * this.getDiffConfig().dmgMult);
        if (fDmg >= 6) {
          this.damagePlayer(fDmg, 0, -180);
          this.particles.text(p.x, p.y - 44, 'HARD FALL!', '#ffb86c', 12, 0.7);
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

    // Hazard checks (Spikes & Lava)
    const centerT = this.getTileAt(p.x, p.y + 10);
    const feetT = this.getTileAt(p.x, p.y + p.h / 2 - 2);
    const diffMult = this.getDiffConfig().dmgMult;
    if (centerT === T.SPIKE || feetT === T.SPIKE) {
      this.damagePlayer(Math.round(24 * diffMult), -p.facing * 240, -360);
    } else if (centerT === T.LAVA || feetT === T.LAVA) {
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
    if (w.energyCost > 0 && p.energy < w.energyCost) {
      // Friendly fallback: zero-energy swing if out of juice
      if (w.id === 'blaster' || w.id === 'cannon') {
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

    const dmgMult = 1 + (this.upgrades.damage || 0) * 0.22;
    const dmg = Math.round(w.damage * dmgMult);

    if (w.id === 'pickaxe') sfx.pickaxe();
    else if (w.id === 'drill') sfx.drill();
    else if (w.id === 'blaster') sfx.blaster();
    else if (w.id === 'blade') sfx.blade();
    else if (w.id === 'cannon') sfx.cannon();

    // Melee & mining check in front of player (works for pickaxe, drill, blade!)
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

      // Hit enemies
      for (const en of this.enemies) {
        if (en.dead) continue;
        const ex = en.x;
        const ey = en.fly ? en.y : en.y - en.h / 2;
        if (ex + en.w / 2 >= hx0 && ex - en.w / 2 <= hx1 && ey + en.h / 2 >= hy0 && ey - en.h / 2 <= hy1) {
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

    // Spawn projectiles for Blaster, Frost-Crystal Blade, Magma Cannon
    if (w.type === 'ranged') {
      this.projectiles.push({
        fromPlayer: true,
        kind: 'bolt',
        x: p.x + p.facing * 22,
        y: p.y - 4,
        vx: p.facing * w.projSpeed,
        vy: 0,
        r: 7,
        dmg,
        minePower: w.minePower,
        knockback: w.knockback,
        color: w.projColor,
        life: 0.75,
        pierce: false,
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

  hitEnemy(en, dmg, kx, ky) {
    en.hp -= dmg;
    en.hitFlash = 0.14;
    if (!en.boss) {
      en.vx = kx;
      if (!en.fly) en.vy = ky;
    }
    this.particles.text(en.x, (en.fly ? en.y : en.y - en.h) - 10, `${dmg}`, '#ffe082', 17, 0.7);
    this.particles.burst(en.x, en.fly ? en.y : en.y - en.h / 2, 7, en.kind === 'crystal' ? '#63dcff' : '#ffab52', 160, 0.3, 4, 420);
    sfx.enemyHit();
    this.shake(en.boss ? 2.5 : 3.2);
    this.hitStop = 0.025;

    if (en.hp <= 0 && !en.dead) {
      en.dead = true;
      en.deathTimer = en.boss ? 1.4 : 0.55;
      this.enemiesDefeated++;
      sfx.enemyDie();
      this.particles.burst(en.x, en.fly ? en.y : en.y - en.h / 2, en.boss ? 42 : 16, en.boss ? '#ff8b28' : '#ffd170', en.boss ? 340 : 210, en.boss ? 0.9 : 0.5, 5, 380);
      this.particles.ring(en.x, en.fly ? en.y : en.y - en.h / 2, en.boss ? '#ffdf6b' : '#fff', en.boss ? 160 : 52, en.boss ? 0.7 : 0.3, 4);
      // Drop gold & occasional heart
      const chunks = en.boss ? 8 : Math.min(3, Math.ceil(en.gold / 10));
      for (let i = 0; i < chunks; i++) {
        this.spawnDrop(en.x + (i - 1) * 10, (en.fly ? en.y : en.y - 20), 'gold', Math.ceil(en.gold / chunks));
      }
      if (Math.random() < 0.12 || en.boss) {
        this.spawnDrop(en.x, en.fly ? en.y : en.y - 24, 'heart', en.boss ? 80 : 20);
      }

      if (en.boss) {
        this.bossDefeated = true;
        this.bossBeam = null;
        this.shockwaves.length = 0;
        this.shake(12);
        sfx.fanfare();
        this.coreShard = { x: this.world.coreShardSpot.x, y: this.world.coreShardSpot.y, collected: false };
        this.toast('CORE GOLEM DEFEATED! Grab the Core Shard!');
        this.autoSave();
      }
    }
  }

  damagePlayer(amount, kx, ky) {
    const p = this.player;
    if (p.invuln > 0 || (p.overdriveTimer || 0) > 0) return;
    p.hp = Math.max(0, p.hp - amount);
    p.invuln = 0.65;
    p.hitFlash = 0.26;
    p.onLadder = false;
    p.vx = kx;
    p.vy = ky;
    sfx.playerHurt();
    this.shake(6);
    this.hitStop = 0.04;
    this.particles.text(p.x, p.y - 28, `-${amount}`, '#ff6b6b', 18, 0.85);
    this.particles.burst(p.x, p.y, 10, '#ff6b52', 160, 0.35, 4, 380);

    if (p.hp <= 0) {
      this.deaths++;
      this.autoSave();
      $('gameover-desc').textContent = `Reached ${yToDepthMeters(p.y)}m in ${getBiomeAtDepth(yToDepthMeters(p.y)).name}.`;
      $('gameover-stats').innerHTML = this.buildStatBoxes([
        ['Depth', `${yToDepthMeters(p.y)}m`],
        ['Gold', this.gold],
        ['Relics', `${this.relics.length}/8`],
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
    this.bossBeam = null;
    this.projectiles.length = 0;
    this.shockwaves.length = 0;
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
      const dx = p.x - en.x;
      const dy = p.y - (en.fly ? en.y : en.y - en.h / 2);
      const dist = Math.hypot(dx, dy);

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
          en.animTimer += dt * 11;
          en.animFrame = 2 + (en.animTimer % 2);
          if (dist < 480) {
            const tx = p.x + Math.sin(this.time * 3.0 + en.spawnX) * 44;
            const ty = p.y - 30 + Math.cos(this.time * 3.4 + en.spawnY) * 22;
            en.vx += Math.sign(tx - en.x) * 380 * dt;
            en.vy += Math.sign(ty - en.y) * 320 * dt;
            const spd = Math.hypot(en.vx, en.vy);
            if (spd > en.speed) {
              en.vx = (en.vx / spd) * en.speed;
              en.vy = (en.vy / spd) * en.speed;
            }
            if (en.attackCd <= 0 && dist < 350 && dist > 75) {
              en.attackCd = 1.75 * cdMult;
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
          en.x += en.vx * dt;
          en.y += en.vy * dt;
        }
      } else if (en.kind === 'mole') {
        if (Math.abs(dx) < 350 && Math.abs(dy) < 110) {
          en.facing = dx >= 0 ? 1 : -1;
          const lunge = Math.abs(dx) < 110 ? 1.45 : 1.18;
          en.vx = en.facing * en.speed * lunge;
          en.animTimer += dt * 11;
          en.animFrame = Math.abs(dx) < 85 ? 2 : 1 + (en.animTimer % 2);
        } else {
          if (en.x < en.patrolMin) en.facing = 1;
          if (en.x > en.patrolMax) en.facing = -1;
          en.vx = en.facing * en.speed * 0.72;
          en.animTimer += dt * 5.5;
          en.animFrame = (en.animTimer % 2) === 0 ? 0 : 4;
        }
        en.x = Math.max(en.patrolMin - 36, Math.min(en.patrolMax + 36, en.x + en.vx * dt));
      } else if (en.kind === 'crystal') {
        if (Math.abs(dx) < 420 && Math.abs(dy) < 150) {
          en.facing = dx >= 0 ? 1 : -1;
          if (en.state === 'slam') {
            en.stateTimer -= dt;
            en.animFrame = 2;
            en.vx = 0;
            if (en.stateTimer <= 0) en.state = 'patrol';
          } else if (Math.abs(dx) < 190 && en.attackCd <= 0) {
            en.state = 'slam';
            en.stateTimer = 0.45;
            en.attackCd = 1.85 * cdMult;
            this.shake(6);
            sfx.bossSlam();
            this.shockwaves.push({ x: en.x + en.facing * 24, y: en.y, vx: en.facing * 320, h: 38, dmg: en.damage, color: '#55d8ff', life: 1.05 });
            this.shockwaves.push({ x: en.x - en.facing * 24, y: en.y, vx: -en.facing * 320, h: 38, dmg: en.damage, color: '#55d8ff', life: 1.05 });
          } else {
            en.vx = en.facing * en.speed;
            en.animTimer += dt * 5;
            en.animFrame = en.hitFlash > 0 ? 3 : Math.floor(en.animTimer) % 2;
          }
        } else {
          if (en.x < en.patrolMin) en.facing = 1;
          if (en.x > en.patrolMax) en.facing = -1;
          en.vx = en.facing * en.speed * 0.58;
          en.animFrame = 0;
        }
        en.x = Math.max(en.patrolMin, Math.min(en.patrolMax, en.x + en.vx * dt));
      } else if (en.kind === 'slime') {
        if (en.x < en.patrolMin) en.facing = 1;
        if (en.x > en.patrolMax) en.facing = -1;
        if (Math.abs(dx) < 360 && Math.abs(dy) < 140) en.facing = dx >= 0 ? 1 : -1;
        en.vx = en.facing * en.speed * (Math.abs(dx) < 260 ? 1.25 : 0.72);
        en.x = Math.max(en.patrolMin, Math.min(en.patrolMax, en.x + en.vx * dt));
        en.animTimer += dt * 7;
        en.animFrame = en.hitFlash > 0 ? 4 : Math.floor(en.animTimer) % 4;
      } else if (en.kind === 'salamander') {
        if (en.state === 'charge') {
          en.stateTimer -= dt;
          en.animFrame = 1;
          if (en.stateTimer <= 0) {
            en.state = 'fire';
            en.stateTimer = 0.34;
            en.animFrame = 2;
            // Double-spread fireball attack!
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
          en.stateTimer -= dt;
          if (en.stateTimer <= 0) en.state = 'patrol';
        } else {
          if (Math.abs(dx) < 430 && Math.abs(dy) < 140) {
            en.facing = dx >= 0 ? 1 : -1;
            if (en.attackCd <= 0 && Math.abs(dx) > 85) {
              en.state = 'charge';
              en.stateTimer = 0.36;
              en.attackCd = 1.9 * cdMult;
              en.vx = 0;
            } else {
              en.vx = en.facing * en.speed * 0.85;
              en.animTimer += dt * 7;
              en.animFrame = Math.abs(dx) < 85 ? 3 : 0;
            }
          } else {
            if (en.x < en.patrolMin) en.facing = 1;
            if (en.x > en.patrolMax) en.facing = -1;
            en.vx = en.facing * en.speed * 0.58;
            en.animFrame = 0;
          }
          en.x = Math.max(en.patrolMin, Math.min(en.patrolMax, en.x + en.vx * dt));
        }
      } else if (en.kind === 'core_golem') {
        if (Math.abs(dx) < 900 && p.y > 143 * TILE) {
          activeBoss = en;
          this.updateBoss(en, dt, dx);
        }
      }

      // Player contact damage (skipped in Peaceful Mode!) + thrilling close-dodge bonus!
      const ey = en.fly ? en.y : en.y - en.h / 2;
      if (Math.abs(p.x - en.x) < (p.w + en.w) * 0.36 && Math.abs(p.y - ey) < (p.h + en.h) * 0.38) {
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

    // Boss HUD bar update
    const bossHud = $('boss-hud');
    if (activeBoss && !activeBoss.dead) {
      bossHud.classList.remove('hidden');
      $('boss-hp-fill').style.width = `${Math.max(0, (activeBoss.hp / activeBoss.maxHp) * 100)}%`;
      $('boss-phase').textContent = `PHASE ${activeBoss.phase === 1 ? 'I' : activeBoss.phase === 2 ? 'II' : 'III'}`;
    } else {
      bossHud.classList.add('hidden');
    }
  }

  updateBoss(b, dt, dx) {
    const ratio = b.hp / b.maxHp;
    const diff = this.getDiffConfig();
    b.phase = ratio < 0.33 ? 3 : ratio < 0.66 ? 2 : 1;

    if (b.phase >= 2 && !b.summonedP2) {
      b.summonedP2 = true;
      this.toast('CORE GOLEM ENRAGED!');
      this.shake(8);
      this.enemies.push(this.createEnemy({
        id: 'boss_slime_1', kind: 'slime', x: b.x - 160, y: b.y, patrolMin: 20 * TILE, patrolMax: 64 * TILE,
      }));
      this.enemies.push(this.createEnemy({
        id: 'boss_slime_2', kind: 'slime', x: b.x + 160, y: b.y, patrolMin: 20 * TILE, patrolMax: 64 * TILE,
      }));
    }
    if (b.phase >= 3 && !b.summonedP3) {
      b.summonedP3 = true;
      this.toast('PHASE III — CORE MELTDOWN!');
      this.shake(10);
      this.enemies.push(this.createEnemy({
        id: 'boss_sal_p3', kind: 'salamander', x: b.x - 120, y: b.y, patrolMin: 20 * TILE, patrolMax: 64 * TILE,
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
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.kind === 'bomb') pr.vy += 680 * dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.life <= 0) {
        if (pr.kind === 'bomb') this.explodeBomb(pr);
        this.projectiles.splice(i, 1);
        continue;
      }

      // Tile hit
      const t = this.getTileAt(pr.x, pr.y);
      if (isSolidTile(t)) {
        if (pr.kind === 'bomb') {
          this.explodeBomb(pr);
        } else {
          if (pr.fromPlayer) {
            this.damageTile(Math.floor(pr.x / TILE), Math.floor(pr.y / TILE), pr.minePower || 1);
          }
          this.particles.burst(pr.x, pr.y, 5, pr.color || '#ff9438', 110, 0.25, 3, 200);
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.fromPlayer) {
        let remove = false;
        for (const en of this.enemies) {
          if (en.dead) continue;
          if (pr.pierce && pr.hitIds.has(en.id)) continue;
          const ey = en.fly ? en.y : en.y - en.h / 2;
          if (Math.hypot(pr.x - en.x, pr.y - ey) < pr.r + en.w * 0.45) {
            if (pr.kind === 'bomb') {
              this.explodeBomb(pr);
              remove = true;
              break;
            }
            this.hitEnemy(en, pr.dmg, Math.sign(pr.vx) * pr.knockback, -120);
            if (pr.pierce) pr.hitIds.add(en.id);
            else {
              remove = true;
              break;
            }
          }
        }
        if (remove) this.projectiles.splice(i, 1);
      } else {
        const p = this.player;
        if (!this.peacefulMode && Math.hypot(pr.x - p.x, pr.y - p.y) < pr.r + 16) {
          this.damagePlayer(pr.dmg, Math.sign(pr.vx) * 260, -240);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  explodeBomb(pr) {
    sfx.explode();
    this.shake(8);
    const rad = pr.blastRadius || 96;
    this.particles.burst(pr.x, pr.y, 24, '#ff8b28', 290, 0.55, 6, 360);
    this.particles.ring(pr.x, pr.y, '#ffe078', rad, 0.35, 5);
    // Damage enemies in AoE
    for (const en of this.enemies) {
      if (en.dead) continue;
      const ey = en.fly ? en.y : en.y - en.h / 2;
      if (Math.hypot(en.x - pr.x, ey - pr.y) <= rad + en.w * 0.35) {
        this.hitEnemy(en, pr.dmg, Math.sign(en.x - pr.x) * pr.knockback, -220);
      }
    }
    // Break tiles in radius
    const c0 = Math.floor((pr.x - rad) / TILE);
    const c1 = Math.floor((pr.x + rad) / TILE);
    const r0 = Math.floor((pr.y - rad) / TILE);
    const r1 = Math.floor((pr.y + rad) / TILE);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        this.damageTile(c, r, 3);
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
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.drops.splice(i, 1);
        continue;
      }
      d.vy += 880 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (isSolidTile(this.getTileAt(d.x, d.y + 8))) {
        d.vy = -Math.abs(d.vy) * 0.3;
        d.vx *= 0.65;
        d.y = Math.floor((d.y + 8) / TILE) * TILE - 8;
      }
      // Magnetic pull toward player
      const dist = Math.hypot(p.x - d.x, p.y - d.y);
      if (dist < 110) {
        d.x += (p.x - d.x) * Math.min(1, dt * 10);
        d.y += (p.y - d.y) * Math.min(1, dt * 10);
      }
      if (dist < 30) {
        this.grantPickup(d.kind, d.val, d.x, d.y);
        this.drops.splice(i, 1);
      }
    }
  }

  grantPickup(kind, val, x, y, relicId = null) {
    if (kind === 'gold') {
      this.gold += val;
      sfx.gold();
      this.particles.text(x, y - 10, `+${val}g`, '#ffd866', 14, 0.7);
    } else if (kind === 'gem') {
      this.gems++;
      this.gold += val;
      sfx.gem();
      this.particles.text(x, y - 10, `◆ +${val}g`, '#7beaff', 16, 0.85);
      this.particles.burst(x, y, 8, '#66e4ff', 140, 0.35, 4, 150);
    } else if (kind === 'heart') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + val);
      sfx.heal();
      this.particles.text(x, y - 10, `+${val} HP`, '#6ef097', 16, 0.8);
    } else if (kind === 'relic' && relicId) {
      if (!this.relics.includes(relicId)) {
        this.relics.push(relicId);
        const rel = RELICS.find((r) => r.id === relicId);
        this.gold += 50;
        sfx.fanfare();
        this.particles.ring(x, y, '#ffd86b', 64, 0.5, 4);
        this.toast(`Found Relic: ${rel?.icon || '★'} ${rel?.name || relicId} (+50g)`);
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
    } else if (ch.rewardType === 'heart_vessel') {
      this.player.maxHp += ch.rewardId;
      this.player.hp = this.player.maxHp;
      this.toast(`MAX HP +${ch.rewardId}! Full Heal!`);
    }
    this.autoSave();
  }

  updateWorldInteractions(dt) {
    const p = this.player;
    const promptEl = $('context-prompt');
    let promptText = null;
    let promptAction = null;

    // Collect world items
    for (const it of this.world.items) {
      if (it.collected) continue;
      if (Math.hypot(p.x - it.x, p.y - it.y) < 34) {
        it.collected = true;
        this.collectedItems.push(it.id);
        this.grantPickup(it.kind, it.val, it.x, it.y, it.relicId);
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

    // Anvil prompt
    for (const an of this.world.anvils) {
      if (Math.hypot(p.x - an.x, p.y - (an.y - 18)) < 68) {
        promptText = this.touchEnabled ? '⚒ TAP: OPEN UPGRADE ANVIL' : '⚒ [F] OPEN UPGRADE ANVIL';
        promptAction = () => this.openAnvil();
        break;
      }
    }

    // Earth Core Shard Victory! (Always reachable — 0 kills supported!)
    if (this.coreShard && !this.coreShard.collected) {
      if (Math.hypot(p.x - this.coreShard.x, p.y - this.coreShard.y) < 52) {
        this.coreShard.collected = true;
        this.player.victoryTimer = 2.5;
        sfx.fanfare();
        this.particles.burst(this.coreShard.x, this.coreShard.y, 48, '#ffe675', 340, 1.0, 6, 200);
        this.autoSave();
        setTimeout(() => {
          const badge = $('victory-badge');
          if (badge) {
            if (this.enemiesDefeated === 0) {
              badge.textContent = '🕊 PEACEFUL DELVER • 0 KILLS';
              badge.classList.remove('hidden');
            } else {
              badge.classList.add('hidden');
            }
          }
          $('victory-stats').innerHTML = this.buildStatBoxes([
            ['Time', formatTime(this.playTimeSec)],
            ['Gold', this.gold],
            ['Gems', this.gems],
            ['Relics', `${this.relics.length}/8`],
            ['Kills', this.enemiesDefeated],
            ['Deaths', this.deaths],
          ]);
          this.setMode('victory');
        }, 1200);
      }
    }

    if (promptText && this.input.consumeInteract() && promptAction) {
      promptAction();
    } else if (!promptText) {
      this.input.consumeInteract();
    }

    if (promptText) {
      promptEl.textContent = promptText;
      promptEl.classList.remove('hidden');
    } else {
      promptEl.classList.add('hidden');
    }
    void dt;
  }

  updateAfterimages(dt) {
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].alpha -= dt * 4.5;
      if (this.afterimages[i].alpha <= 0) this.afterimages.splice(i, 1);
    }
  }

  shake(mag) {
    this.cam.shake = Math.max(this.cam.shake, mag);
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

    if (this.cam.shake > 0.1) {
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
    $('hud-depth-num').textContent = depthM;
    $('hud-biome-name').textContent = biome.name;
    $('hud-gold').textContent = this.gold;
    $('hud-gems').textContent = this.gems;
    $('hud-relics').textContent = `${this.relics.length}/8`;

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
      if (od > 0) {
        buffHud.classList.remove('hidden');
        buffHud.textContent = `⚡ OVERDRIVE ${od.toFixed(1)}s`;
      } else {
        buffHud.classList.add('hidden');
      }
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__CORE_DELVER__ = new CoreDelverGame();
});
