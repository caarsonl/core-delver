import { T, TILE, WORLD_COLS, isSolidTile } from './config.js?v=18';

export const EVENT_DEFS = {
  gold_rush: {
    id: 'gold_rush', title: 'GOLD RUSH!', subtitle: 'Bonus nuggets & gems raining down!',
    icon: '★', color: '#f7c348', duration: 11,
  },
  cave_tremor: {
    id: 'cave_tremor', title: 'CAVE TREMOR!', subtitle: 'Dodge or smash falling boulders (+20g)!',
    icon: '⚠', color: '#e85833', duration: 10,
  },
  supply_drop: {
    id: 'supply_drop', title: 'SUPPLY DROP!', subtitle: 'Grab the crate for Heal, Potion & Overdrive!',
    icon: '📦', color: '#73e08f', duration: 18,
  },
  crystal_bloom: {
    id: 'crystal_bloom', title: 'CRYSTAL BLOOM!', subtitle: 'Luminous spores restore HP & Energy!',
    icon: '✨', color: '#5adfff', duration: 12,
  },
  spore_surge: {
    id: 'spore_surge', title: 'SPORE SURGE!', subtitle: 'Floating violet pollen restores stamina & speed!',
    icon: '🍄', color: '#c978ff', duration: 12,
  },
  meteor_shower: {
    id: 'meteor_shower', title: 'MYTHRIL RAIN!', subtitle: 'Rare starlit ore fragments shower the vault!',
    icon: '☄', color: '#62c4ff', duration: 11,
  },
  magma_geyser: {
    id: 'magma_geyser', title: 'MAGMA SURGE!', subtitle: 'Ride warm vents sky-high — dodge red cores!',
    icon: '🌋', color: '#ff8a2b', duration: 11,
  },
  core_pulse: {
    id: 'core_pulse', title: 'CORE PULSE!', subtitle: 'Golden energy boosts speed & dash regen!',
    icon: '☀', color: '#ffe066', duration: 12,
  },
};

export class EventManager {
  constructor() {
    this.active = null;
    this.cooldown = 9;
    this.triggeredBiomes = new Set();
    this.boulders = [];
    this.supplyCrates = [];
    this.geysers = [];
    this.fireflies = [];
    this.pulseRings = [];
    this.lastEventId = null;
  }

  clear() {
    this.active = null;
    this.cooldown = 9;
    this.triggeredBiomes.clear();
    this.boulders.length = 0;
    this.supplyCrates.length = 0;
    this.geysers.length = 0;
    this.fireflies.length = 0;
    this.pulseRings.length = 0;
    this.lastEventId = null;
  }

  onBiomeEntered(biomeId, game) {
    if (this.triggeredBiomes.has(biomeId)) return;
    this.triggeredBiomes.add(biomeId);
    if (biomeId === 'surface') return;
    if (this.active) return;
    const map = {
      caverns: 'gold_rush',
      aquifer: 'supply_drop',
      fungal: 'spore_surge',
      crystal: 'crystal_bloom',
      catacombs: 'meteor_shower',
      mantle: 'magma_geyser',
      outer_core: 'magma_geyser',
      dynamo: 'core_pulse',
      citadel: 'meteor_shower',
      prism: 'crystal_bloom',
      temporal: 'core_pulse',
      core: 'core_pulse',
    };
    const ev = map[biomeId];
    if (ev) this.trigger(ev, game);
  }

  pickRandomForBiome(biomeId) {
    let pool = ['gold_rush', 'supply_drop', 'crystal_bloom'];
    if (biomeId === 'caverns') pool = ['gold_rush', 'cave_tremor', 'supply_drop'];
    else if (biomeId === 'aquifer') pool = ['supply_drop', 'crystal_bloom', 'gold_rush', 'cave_tremor'];
    else if (biomeId === 'fungal') pool = ['spore_surge', 'supply_drop', 'gold_rush', 'crystal_bloom'];
    else if (biomeId === 'crystal') pool = ['crystal_bloom', 'meteor_shower', 'gold_rush', 'cave_tremor'];
    else if (biomeId === 'catacombs') pool = ['meteor_shower', 'cave_tremor', 'supply_drop', 'gold_rush'];
    else if (biomeId === 'mantle') pool = ['magma_geyser', 'cave_tremor', 'meteor_shower', 'supply_drop'];
    else if (biomeId === 'outer_core') pool = ['magma_geyser', 'gold_rush', 'meteor_shower', 'cave_tremor'];
    else if (biomeId === 'dynamo') pool = ['core_pulse', 'crystal_bloom', 'meteor_shower', 'supply_drop'];
    else if (biomeId === 'citadel') pool = ['meteor_shower', 'cave_tremor', 'magma_geyser', 'supply_drop'];
    else if (biomeId === 'prism') pool = ['crystal_bloom', 'core_pulse', 'gold_rush', 'meteor_shower'];
    else if (biomeId === 'temporal') pool = ['core_pulse', 'crystal_bloom', 'spore_surge', 'meteor_shower'];
    else if (biomeId === 'core') pool = ['core_pulse', 'supply_drop', 'magma_geyser', 'meteor_shower'];
    const filtered = pool.filter((id) => id !== this.lastEventId);
    const list = filtered.length ? filtered : pool;
    return list[Math.floor(Math.random() * list.length)];
  }

  trigger(id, game) {
    const def = EVENT_DEFS[id];
    if (!def) return;
    this.lastEventId = id;
    this.active = {
      ...def,
      timer: def.duration,
      tickTimer: 0.4,
    };
    this.cooldown = 24 + Math.random() * 14;
    if (game.queueBanner) game.queueBanner('event', def);
    else game.showEventBanner(def);

    if (id === 'supply_drop') {
      this.spawnSupplyCrate(game);
    } else if (id === 'crystal_bloom') {
      this.spawnFireflies(game, 34);
      game.sfx.bloomChime();
    } else if (id === 'cave_tremor') {
      game.shake(8);
      game.sfx.rumble();
    } else if (id === 'core_pulse') {
      game.shake(7);
      game.sfx.rumble();
      this.pulseRings.push({ x: game.player.x, y: game.player.y, r: 16, maxR: 620, life: 1.4, maxLife: 1.4 });
    } else if (id === 'magma_geyser') {
      game.shake(6);
      game.sfx.rumble();
      this.spawnGeysers(game, 3);
    } else {
      game.sfx.eventAlert();
    }
  }

  findOpenAirAbove(game, tx, startY, maxUp = 260) {
    let y = startY;
    const minY = Math.max(TILE * 2, startY - maxUp);
    while (y > minY) {
      if (isSolidTile(game.getTileAt(tx, y - 24))) break;
      y -= 24;
    }
    return y + 18;
  }

  findFloorBelow(game, tx, startY, maxDown = 260) {
    let y = startY;
    const maxY = startY + maxDown;
    while (y < maxY) {
      const t = game.getTileAt(tx, y);
      if (isSolidTile(t) || t === T.LAVA || t === T.WOOD_PLAT) {
        return Math.floor(y / TILE) * TILE;
      }
      y += 24;
    }
    return null;
  }

  spawnSupplyCrate(game) {
    const p = game.player;
    const offset = (Math.random() > 0.5 ? 1 : -1) * (95 + Math.random() * 85);
    const x = Math.max(TILE * 5, Math.min(TILE * (WORLD_COLS - 5), p.x + offset));
    const startY = this.findOpenAirAbove(game, x, p.y - 24, 240);
    this.supplyCrates.push({
      x,
      y: startY,
      vy: 68,
      landed: false,
      opened: false,
      life: 24,
      bob: Math.random() * 6,
    });
  }

  spawnFireflies(game, count) {
    const p = game.player;
    for (let i = 0; i < count; i++) {
      this.fireflies.push({
        x: p.x + (Math.random() - 0.5) * 680,
        y: p.y + (Math.random() - 0.5) * 420,
        vx: (Math.random() - 0.5) * 38,
        vy: -12 - Math.random() * 24,
        ph: Math.random() * 6.28,
        color: Math.random() > 0.45 ? '#6eeeff' : '#ffe678',
        size: Math.random() > 0.5 ? 4 : 6,
        life: 10 + Math.random() * 5,
        maxLife: 14,
      });
    }
  }

  spawnGeysers(game, count) {
    const p = game.player;
    for (let i = 0; i < count; i++) {
      const off = (i - 1) * 145 + (Math.random() - 0.5) * 40;
      const gx = Math.max(TILE * 6, Math.min(TILE * (WORLD_COLS - 6), p.x + off));
      const fy = this.findFloorBelow(game, gx, p.y, 260);
      if (fy === null) continue;
      this.geysers.push({
        x: gx,
        floorY: fy,
        height: 170 + Math.random() * 60,
        timer: 3.4,
        warn: 1.0,
        erupting: false,
      });
    }
  }

  update(dt, game, biomeId) {
    const p = game.player;

    // Schedule dynamic events while playing
    if (!this.active) {
      this.cooldown -= dt;
      if (this.cooldown <= 0) {
        this.trigger(this.pickRandomForBiome(biomeId), game);
      }
    } else {
      this.active.timer -= dt;
      this.active.tickTimer -= dt;

      if (this.active.id === 'gold_rush' && this.active.tickTimer <= 0) {
        this.active.tickTimer = 0.72;
        const gx = p.x + (Math.random() - 0.5) * 380;
        const gy = this.findOpenAirAbove(game, gx, p.y - 16, 170);
        const isGem = Math.random() < 0.22;
        game.spawnDrop(gx, gy, isGem ? 'gem' : 'gold', isGem ? 35 : 15);
        game.particles.burst(gx, gy, 4, isGem ? '#6eeeff' : '#ffe078', 80, 0.35, 3, 60);
      } else if (this.active.id === 'cave_tremor' && this.active.tickTimer <= 0) {
        this.active.tickTimer = 0.92;
        const dropCount = game.difficulty === 'nightmare' ? 3 : 2;
        for (let k = 0; k < dropCount; k++) {
          const bx = p.x + (Math.random() - 0.5) * 340;
          const by = this.findOpenAirAbove(game, bx, p.y - 20, 210);
          this.boulders.push({
            x: bx,
            y: by,
            warnTimer: 0.68,
            vy: 0,
            r: 15,
            falling: false,
            broken: false,
          });
        }
        game.shake(3.5);
      } else if (this.active.id === 'crystal_bloom' || this.active.id === 'spore_surge') {
        p.hp = Math.min(p.maxHp, p.hp + (this.active.id === 'crystal_bloom' ? 1.5 : 0.8) * dt);
        p.energy = Math.min(p.maxEnergy, p.energy + 22 * dt);
        if (this.active.tickTimer <= 0) {
          this.active.tickTimer = 0.85;
          this.spawnFireflies(game, 6);
        }
      } else if (this.active.id === 'meteor_shower' && this.active.tickTimer <= 0) {
        this.active.tickTimer = 0.82;
        const mx = p.x + (Math.random() - 0.5) * 420;
        const my = this.findOpenAirAbove(game, mx, p.y - 20, 190);
        const isBig = Math.random() < 0.3;
        game.spawnDrop(mx, my, isBig ? 'gem' : 'gold', isBig ? 65 : 28);
        game.particles.burst(mx, my, 5, '#62c4ff', 100, 0.38, 3, 80);
      } else if (this.active.id === 'magma_geyser' && this.active.tickTimer <= 0) {
        this.active.tickTimer = 2.6;
        this.spawnGeysers(game, 3);
      } else if (this.active.id === 'core_pulse') {
        p.energy = Math.min(p.maxEnergy, p.energy + 24 * dt);
        if (this.active.tickTimer <= 0) {
          this.active.tickTimer = 2.4;
          game.shake(5.5);
          this.pulseRings.push({ x: p.x, y: p.y, r: 16, maxR: 540, life: 1.3, maxLife: 1.3 });
        }
      }

      if (this.active.timer <= 0) {
        this.active = null;
      }
    }

    // Update Falling Boulders (can be dodged OR smashed with weapon!)
    for (let i = this.boulders.length - 1; i >= 0; i--) {
      const b = this.boulders[i];
      if (b.warnTimer > 0) {
        b.warnTimer -= dt;
        if (b.warnTimer <= 0) b.falling = true;
        continue;
      }
      b.vy = Math.min(640, b.vy + 940 * dt);
      b.y += b.vy * dt;

      // Player attack smashes falling rock for bonus gold!
      if (p.attackSwingTimer > 0 && Math.hypot(p.x + p.facing * 28 - b.x, p.y - b.y) < 48) {
        game.particles.burst(b.x, b.y, 10, '#c89b6e', 190, 0.4, 4, 420);
        game.spawnDrop(b.x, b.y, 'gold', 20);
        game.sfx.rockBreak();
        this.boulders.splice(i, 1);
        continue;
      }

      // Hit player (ignored in peaceful mode or overdrive!)
      if (!game.peacefulMode && (p.overdriveTimer || 0) <= 0 && Math.hypot(p.x - b.x, p.y - b.y) < 26) {
        const dmg = Math.round(22 * game.getDiffConfig().dmgMult);
        game.damagePlayer(dmg, p.x >= b.x ? 220 : -220, -280);
        game.particles.burst(b.x, b.y, 9, '#a68262', 160, 0.35, 4, 420);
        this.boulders.splice(i, 1);
        continue;
      }

      // Hit solid floor
      if (isSolidTile(game.getTileAt(b.x, b.y + b.r))) {
        game.particles.burst(b.x, b.y + b.r, 10, '#8c745f', 150, 0.38, 4, 380);
        game.shake(2.5);
        game.sfx.rockBreak();
        this.boulders.splice(i, 1);
      }
    }

    // Update Parachute Supply Crates
    for (let i = this.supplyCrates.length - 1; i >= 0; i--) {
      const s = this.supplyCrates[i];
      s.life -= dt;
      if (s.life <= 0 || s.opened) {
        this.supplyCrates.splice(i, 1);
        continue;
      }
      if (!s.landed) {
        s.y += s.vy * dt;
        const t = game.getTileAt(s.x, s.y + 18);
        if (isSolidTile(t) || t === T.WOOD_PLAT) {
          s.y = Math.floor((s.y + 18) / TILE) * TILE - 18;
          s.landed = true;
          game.particles.burst(s.x, s.y + 14, 6, '#e0d2ba', 90, 0.3, 3, 180);
        }
      }
      if (Math.hypot(p.x - s.x, p.y - s.y) < 42) {
        s.opened = true;
        p.hp = Math.min(p.maxHp, p.hp + 25);
        p.overdriveTimer = 4.5;
        game.gold += 35;
        let bonusTxt = '';
        if ((game.potions || 0) < 6) {
          game.potions = (game.potions || 0) + 1;
          bonusTxt = ' +1 🧪';
        } else if ((game.elixirs || 0) < 4) {
          game.elixirs = (game.elixirs || 0) + 1;
          bonusTxt = ' +1 ⚗';
        } else if ((game.bombs || 0) < 10) {
          game.bombs = (game.bombs || 0) + 1;
          bonusTxt = ' +1 🧨';
        }
        game.sfx.supplyOpen();
        game.particles.burst(s.x, s.y, 20, '#73e08f', 210, 0.6, 5, 220);
        game.particles.ring(s.x, s.y, '#ffe675', 62, 0.45, 4);
        game.toast(`📦 SUPPLY DROP: +25 HP, +35g${bonusTxt} & OVERDRIVE!`);
        this.supplyCrates.splice(i, 1);
      }
    }

    // Update Magma/Steam Thermal Geysers
    for (let i = this.geysers.length - 1; i >= 0; i--) {
      const g = this.geysers[i];
      if (g.warn > 0) {
        g.warn -= dt;
        if (g.warn <= 0) g.erupting = true;
        continue;
      }
      g.timer -= dt;
      if (g.timer <= 0) {
        this.geysers.splice(i, 1);
        continue;
      }
      // Upper thermal updraft boosts you sky-high; lower molten core scorches if you linger inside!
      if (Math.abs(p.x - g.x) < 28 && p.y <= g.floorY && p.y >= g.floorY - g.height) {
        if (!game.peacefulMode && p.y > g.floorY - 62) {
          game.damagePlayer(Math.round(16 * game.getDiffConfig().dmgMult), p.x >= g.x ? 180 : -180, -480);
        }
        p.vy = Math.min(p.vy, -460);
        p.onLadder = false;
        p.jumpsLeft = game.getMaxAirJumps ? game.getMaxAirJumps() : (1 + (game.upgrades.boots > 0 ? 1 : 0));
        if (Math.random() < 0.35) {
          game.particles.burst(p.x, p.y + 16, 1, '#ffd05c', 90, 0.25, 3, -120);
        }
      }
    }

    // Update Fireflies
    for (let i = this.fireflies.length - 1; i >= 0; i--) {
      const f = this.fireflies[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.fireflies.splice(i, 1);
        continue;
      }
      f.x += (f.vx + Math.sin(game.time * 2.5 + f.ph) * 20) * dt;
      f.y += (f.vy + Math.cos(game.time * 2 + f.ph) * 12) * dt;
    }

    // Update Core Pulse Rings
    for (let i = this.pulseRings.length - 1; i >= 0; i--) {
      const r = this.pulseRings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.pulseRings.splice(i, 1);
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      r.r = 16 + (r.maxR - 16) * (1 - (1 - t) * (1 - t));
    }
  }
}
