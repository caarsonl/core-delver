import { T, TILE, WORLD_COLS, WORLD_ROWS, SURFACE_ROW, CORE_ROW, CORE_ARENA_TRIGGER_ROW, MAX_DEPTH_M, STRATA_ROWS, isSolidTile, isBreakableTile, getBiomeAtDepth, yToDepthMeters } from './config.js?v=18';
import { drawPlayerFrame, drawEnemyFrame } from './sprites.js?v=18';
import { buildTileAtlas } from './tileatlas.js?v=18';
import { NPCS } from './data2.js?v=18';
import { hasCustomEnemyArt, drawCustomEnemy } from './enemies_art.js?v=18';
import { drawUltimateBoss } from './boss_art.js?v=18';

export class GameRenderer {
  constructor() {
    this.atlas = buildTileAtlas();
    this.motes = [];
    for (let i = 0; i < 44; i++) {
      this.motes.push({
        x: Math.random(),
        y: Math.random(),
        s: Math.random() > 0.5 ? 2 : 4,
        sp: 0.015 + Math.random() * 0.032,
        ph: Math.random() * 6.28,
      });
    }
    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d');
    this.lightCtx.imageSmoothingEnabled = false;
    this.tintCanvas = document.createElement('canvas');
    this.tintCtx = this.tintCanvas.getContext('2d');
    this.tintCtx.imageSmoothingEnabled = false;
    this.mapCache = null;
  }

  render(ctx, viewW, viewH, cam, world, game, time) {
    ctx.imageSmoothingEnabled = false;
    const depthM = yToDepthMeters(cam.y + viewH * 0.4);
    const biome = getBiomeAtDepth(depthM);

    // 1. Stepped Pixel-Art Sky & Parallax Background
    this.drawBackground(ctx, viewW, viewH, cam, biome, depthM, time);

    // 2. World Transform (pixel-snapped camera)
    ctx.save();
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(
      -Math.round(cam.x + cam.shakeX),
      -Math.round(cam.y + cam.shakeY)
    );

    const visW = viewW / cam.zoom;
    const visH = viewH / cam.zoom;
    const c0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
    const c1 = Math.min(WORLD_COLS - 1, Math.ceil((cam.x + visW) / TILE) + 1);
    const r0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
    const r1 = Math.min(WORLD_ROWS - 1, Math.ceil((cam.y + visH) / TILE) + 1);

    // Recessed subterranean cavern brick/rock detail pattern behind open carved rooms
    this.drawCavernBackwallPattern(ctx, c0, c1, r0, r1, biome, time);

    // Surface golden god-rays pouring down the mine shaft entrance!
    if (r0 <= 18 && r1 >= 6) {
      this.drawSurfaceGodRays(ctx, time);
    }

    // Core Arena giant pixel-art pulsing sun core sphere
    if (r1 >= CORE_ARENA_TRIGGER_ROW) {
      const cx = Math.round(world.coreShardSpot.x);
      const cy = Math.round((CORE_ROW - 6) * TILE);
      const pulse = Math.round(Math.sin(time * 2.4) * 14);
      const rings = [
        [360 + pulse, 'rgba(130, 32, 10, 0.25)'],
        [270 + pulse, 'rgba(196, 62, 14, 0.36)'],
        [185 + pulse, 'rgba(245, 132, 28, 0.52)'],
        [115 + pulse, 'rgba(255, 200, 68, 0.72)'],
        [62 + Math.round(pulse * 0.5), 'rgba(255, 246, 178, 0.92)'],
      ];
      for (const [rad, col] of rings) {
        ctx.fillStyle = col;
        this.fillPixelCircle(ctx, cx, cy, rad, 8);
      }
    }

    // Back-wall props
    for (let i = 0; i < world.props.length; i++) {
      const p = world.props[i];
      if (p.x < cam.x - 160 || p.x > cam.x + visW + 160 || p.y < cam.y - 220 || p.y > cam.y + visH + 120) continue;
      this.drawProp(ctx, p, time);
    }

    // Depth signposts
    if (world.signs) {
      for (const sg of world.signs) {
        if (sg.y < cam.y - 100 || sg.y > cam.y + visH + 100) continue;
        this.drawDepthSign(ctx, sg);
      }
    }

    // Detailed 16-bit Pixel Tilemap + ambient occlusion + auto-tile lips + crack overlays!
    this.drawTiles(ctx, world, game, c0, c1, r0, r1, time);

    // Moving Platforms
    if (world.movingPlats) {
      for (const mp of world.movingPlats) {
        if (mp.y < cam.y - 80 || mp.y > cam.y + visH + 80) continue;
        this.drawMovingPlatform(ctx, mp, time);
      }
    }

    // Crumbling Bridges
    if (world.crumbleBridges) {
      for (const cb of world.crumbleBridges) {
        if (cb.y < cam.y - 80 || cb.y > cam.y + visH + 80) continue;
        this.drawCrumbleBridge(ctx, cb, time);
      }
    }

    // Placed Torches
    if (game.placedTorches) {
      for (const tr of game.placedTorches) {
        if (tr.x < cam.x - 80 || tr.x > cam.x + visW + 80 || tr.y < cam.y - 80 || tr.y > cam.y + visH + 80) continue;
        this.drawPlacedTorch(ctx, tr, time);
      }
    }

    // Warp Elevators (Fast Travel Shrines)
    if (world.elevators) {
      for (const el of world.elevators) {
        if (el.y < cam.y - 120 || el.y > cam.y + visH + 120) continue;
        const unlocked = game.activatedCheckpoints?.includes(el.id);
        this.drawElevator(ctx, el, unlocked, time);
      }
    }

    // Checkpoints
    for (const cp of world.checkpoints) {
      if (cp.y < cam.y - 120 || cp.y > cam.y + visH + 120) continue;
      this.drawCheckpoint(ctx, cp, time);
    }

    // Anvils
    for (const an of world.anvils) {
      if (an.y < cam.y - 100 || an.y > cam.y + visH + 100) continue;
      this.drawAnvil(ctx, an, time);
    }

    // Lore Tablets
    if (world.loreTablets) {
      for (const lt of world.loreTablets) {
        if (lt.y < cam.y - 100 || lt.y > cam.y + visH + 100) continue;
        this.drawLoreTablet(ctx, lt, game.loreFound?.includes(lt.id), time);
      }
    }

    // Surface Flowers
    if (world.flowers && r0 <= 12) {
      for (const fl of world.flowers) {
        if (fl.x < cam.x - 20 || fl.x > cam.x + visW + 20) continue;
        const sway = Math.round(Math.sin(time * 2.5 + fl.x * 0.1) * 1.5);
        ctx.fillStyle = '#3b8c3d';
        ctx.fillRect(Math.round(fl.x) - 1, Math.round(fl.y) - 8, 2, 8);
        ctx.fillStyle = fl.col;
        ctx.fillRect(Math.round(fl.x) - 3 + sway, Math.round(fl.y) - 12, 6, 5);
        ctx.fillStyle = '#fff9d6';
        ctx.fillRect(Math.round(fl.x) - 1 + sway, Math.round(fl.y) - 11, 2, 2);
      }
    }

    // Surface Campfires
    if (world.campfires) {
      for (const cf of world.campfires) {
        if (cf.x < cam.x - 80 || cf.x > cam.x + visW + 80 || cf.y < cam.y - 80 || cf.y > cam.y + visH + 80) continue;
        this.drawCampfire(ctx, cf, time);
      }
    }

    // NPCs
    if (world.npcs) {
      for (const npc of world.npcs) {
        if (npc.x < cam.x - 100 || npc.x > cam.x + visW + 100 || npc.y < cam.y - 100 || npc.y > cam.y + visH + 100) continue;
        this.drawNPC(ctx, npc, game.talkedNpcs?.includes(npc.id), time);
      }
    }

    // Low-Gravity Rift Zones (Dynamo Rift & Temporal Abyss shimmer motes!)
    if (world.lowGravZones) {
      for (const z of world.lowGravZones) {
        if (z.x + z.w < cam.x || z.x > cam.x + visW || z.y + z.h < cam.y || z.y > cam.y + visH) continue;
        ctx.save();
        const x0 = Math.max(z.x, cam.x);
        const x1 = Math.min(z.x + z.w, cam.x + visW);
        const y0 = Math.max(z.y, cam.y);
        const y1 = Math.min(z.y + z.h, cam.y + visH);
        const spanW = Math.max(1, x1 - x0);
        const spanH = Math.max(1, y1 - y0);
        ctx.fillStyle = z.color || '#6ef5ff';
        for (let i = 0; i < 14; i++) {
          const sx = x0 + ((i * 197 + 41) % spanW);
          const sy = y0 + (((i * 131 - time * (32 + (i % 4) * 10)) % spanH + spanH) % spanH);
          ctx.globalAlpha = 0.25 + 0.2 * Math.sin(time * 3.5 + i);
          ctx.fillRect(Math.round(sx), Math.round(sy), 3, i % 3 === 0 ? 12 : 5);
        }
        ctx.restore();
      }
    }

    // Updraft Wind Vents
    if (world.vents) {
      for (const v of world.vents) {
        if (v.x + v.w < cam.x - 40 || v.x > cam.x + visW + 40 || v.y + v.h < cam.y - 40 || v.y > cam.y + visH + 40) continue;
        this.drawVent(ctx, v, time);
      }
    }

    // Conveyor Belts
    if (world.conveyors) {
      for (const cv of world.conveyors) {
        if (cv.x + cv.w < cam.x - 40 || cv.x > cam.x + visW + 40 || cv.y < cam.y - 60 || cv.y > cam.y + visH + 60) continue;
        this.drawConveyor(ctx, cv, time);
      }
    }

    // Healing Crystal Springs
    if (world.springs) {
      for (const sp of world.springs) {
        if (sp.x + sp.w < cam.x - 40 || sp.x > cam.x + visW + 40 || sp.y < cam.y - 60 || sp.y > cam.y + visH + 60) continue;
        this.drawSpring(ctx, sp, time);
      }
    }

    // Pressure Plates
    if (world.plates) {
      for (const pl of world.plates) {
        if (pl.x < cam.x - 60 || pl.x > cam.x + visW + 60 || pl.y < cam.y - 60 || pl.y > cam.y + visH + 60) continue;
        this.drawPlate(ctx, pl, time);
      }
    }

    // Paired Rune Portals
    if (world.portals) {
      for (const pt of world.portals) {
        if (pt.x < cam.x - 80 || pt.x > cam.x + visW + 80 || pt.y < cam.y - 90 || pt.y > cam.y + visH + 90) continue;
        this.drawPortal(ctx, pt, time);
      }
    }

    // Endgame 8.0 Boost Rings
    if (world.boostRings) {
      for (const ring of world.boostRings) {
        if (ring.x < cam.x - 90 || ring.x > cam.x + visW + 90 || ring.y < cam.y - 90 || ring.y > cam.y + visH + 90) continue;
        this.drawBoostRing(ctx, ring, time);
      }
    }

    // Endgame 8.0 Timed Laser Security Gates
    if (world.laserGates) {
      for (const lg of world.laserGates) {
        if (lg.x < cam.x - 60 || lg.x > cam.x + visW + 60 || lg.yBot < cam.y - 60 || lg.yTop > cam.y + visH + 60) continue;
        this.drawLaserGate(ctx, lg, time);
      }
    }

    // Endgame 8.0 Blessing Shrines
    if (world.shrines) {
      for (const sh of world.shrines) {
        if (sh.x < cam.x - 80 || sh.x > cam.x + visW + 80 || sh.y < cam.y - 100 || sh.y > cam.y + visH + 100) continue;
        this.drawShrine(ctx, sh, time);
      }
    }

    // Bounce Mushrooms
    if (world.mushrooms) {
      for (const m of world.mushrooms) {
        if (m.x < cam.x - 80 || m.x > cam.x + visW + 80 || m.y < cam.y - 80 || m.y > cam.y + visH + 80) continue;
        this.drawMushroom(ctx, m, time);
      }
    }

    // Destructible Crates & Pots
    if (world.crates) {
      for (const cr of world.crates) {
        if (cr.broken) continue;
        if (cr.x < cam.x - 60 || cr.x > cam.x + visW + 60 || cr.y < cam.y - 60 || cr.y > cam.y + visH + 60) continue;
        this.drawCrate(ctx, cr);
      }
    }

    // Chests
    for (const ch of world.chests) {
      if (ch.y < cam.y - 100 || ch.y > cam.y + visH + 100) continue;
      this.drawChest(ctx, ch, time);
    }

    // Collectibles
    for (const it of world.items) {
      if (it.collected) continue;
      if (it.x < cam.x - 40 || it.x > cam.x + visW + 40 || it.y < cam.y - 40 || it.y > cam.y + visH + 40) continue;
      this.drawItem(ctx, it, time);
    }

    // Ornate Core Altar pedestal + Core Shard
    if (r1 >= CORE_ARENA_TRIGGER_ROW + 6) {
      this.drawCoreAltar(ctx, world.coreShardSpot.x, world.coreShardSpot.y, time, !(game.coreShard?.collected));
    }
    if (game.coreShard && !game.coreShard.collected) {
      this.drawCoreShard(ctx, game.coreShard, time);
    }

    // Dynamic loot drops
    for (const d of game.drops) {
      this.drawDrop(ctx, d, time);
    }

    // Active Special Events
    if (game.events) {
      this.drawEvents(ctx, game.events, time);
    }

    // Ambient Butterflies on sunlit surface!
    if (world.butterflies && r0 <= 12) {
      for (const bf of world.butterflies) {
        this.drawButterfly(ctx, bf, time);
      }
    }

    // Ceiling drip droplets
    if (game.dripDrops) {
      for (const dr of game.dripDrops) {
        ctx.fillStyle = dr.color;
        ctx.fillRect(Math.round(dr.x) - 2, Math.round(dr.y) - 4, 4, 8);
      }
    }

    // Enemies with smooth procedural secondary motion & frost tint
    for (const en of game.enemies) {
      if (en.dead && en.deathTimer <= 0) continue;
      if (en.x < cam.x - 180 || en.x > cam.x + visW + 180 || en.y < cam.y - 180 || en.y > cam.y + visH + 180) continue;
      this.drawEnemy(ctx, en, time, game.player);
    }

    // Active Player Attack FX
    if (game.player.attackSwingTimer > 0) {
      this.drawAttackEffect(ctx, game.player, time);
    }

    // Boss Firebeam
    if (game.bossBeam && game.bossBeam.active) {
      this.drawBossBeam(ctx, game.bossBeam, time);
    }

    // Player dash afterimages
    for (const g of game.afterimages) {
      drawPlayerFrame(ctx, g.row, g.frame, g.x, g.y, 1.56, g.flip, g.alpha * 0.42, false, 1, 1, g.tilt || 0, 0);
    }

    // Player
    const pl = game.player;
    const blink = pl.invuln > 0 && Math.floor(time * 22) % 2 === 0;
    const lungeX = pl.attackSwingTimer > 0 ? pl.facing * Math.sin((pl.attackSwingTimer / pl.attackSwingDur) * Math.PI) * 5 : 0;
    const isClimbing = pl.animRow === 'climb';
    if ((pl.overdriveTimer || 0) > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(115, 224, 143, ${0.22 + Math.sin(time * 12) * 0.08})`;
      this.fillPixelCircle(ctx, Math.round(pl.x), Math.round(pl.y), 34, 4);
      ctx.restore();
    }
    if ((pl.elixirTimer || 0) > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(201, 120, 255, ${0.2 + Math.sin(time * 14) * 0.07})`;
      this.fillPixelCircle(ctx, Math.round(pl.x), Math.round(pl.y), 30, 4);
      ctx.restore();
    }
    if ((pl.slowTimer || 0) > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(230, 235, 255, 0.36)';
      ctx.fillRect(Math.round(pl.x - 16), Math.round(pl.y - 4), 32, 4);
      ctx.fillRect(Math.round(pl.x - 12), Math.round(pl.y + 8), 24, 4);
      ctx.restore();
    }
    if (pl.groundPounding) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 200, 90, 0.45)';
      ctx.fillRect(Math.round(pl.x - 16), Math.round(pl.y - 54), 4, 28);
      ctx.fillRect(Math.round(pl.x + 12), Math.round(pl.y - 54), 4, 28);
      ctx.fillRect(Math.round(pl.x - 2), Math.round(pl.y - 68), 4, 34);
      ctx.restore();
    }
    if (isClimbing) {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 232, 130, 0.18)';
      ctx.beginPath();
      ctx.moveTo(pl.x - 6, pl.y - 18);
      ctx.lineTo(pl.x - 28, pl.y - 72);
      ctx.lineTo(pl.x + 28, pl.y - 72);
      ctx.lineTo(pl.x + 6, pl.y - 18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    drawPlayerFrame(
      ctx,
      pl.animRow,
      pl.animFrame,
      pl.x + lungeX,
      pl.y + pl.h / 2,
      1.56,
      isClimbing ? false : pl.facing < 0,
      blink ? 0.45 : 1.0,
      pl.hitFlash > 0,
      pl.scaleX,
      pl.scaleY,
      pl.tilt || 0,
      pl.bobY || 0
    );

    // Wall-slide dust cue
    if (pl.wallSliding) {
      ctx.fillStyle = 'rgba(235, 224, 204, 0.7)';
      const wx = pl.x + pl.wallDir * (pl.w / 2);
      ctx.fillRect(Math.round(wx - 2), Math.round(pl.y + 8), 4, 4);
    }

    // Projectiles
    for (const pr of game.projectiles) {
      this.drawProjectile(ctx, pr, time);
    }

    // Shockwaves
    for (const sw of game.shockwaves) {
      this.drawShockwave(ctx, sw, time);
    }

    // Crisp pixel particles & floating text
    game.particles.draw(ctx);

    ctx.restore();

    // 3. Upgraded w/4 colored pixel-art lighting & headlamp glow
    if (biome.darkness > 0.01) {
      this.drawLighting(ctx, viewW, viewH, cam, world, game, biome, time);
    }

    // 4. Square pixel atmospheric motes
    this.drawMotes(ctx, viewW, viewH, biome, time);

    // 5. Screen-space dramatic feedback (Low-HP vignette, level-up golden flash)
    if (game.mode === 'playing') {
      const hpRatio = game.player.hp / Math.max(1, game.player.maxHp);
      if (hpRatio < 0.3 && !game.peacefulMode) {
        const pulse = 0.22 + Math.sin(time * 7) * 0.1;
        ctx.save();
        ctx.strokeStyle = `rgba(225, 42, 42, ${pulse})`;
        ctx.lineWidth = 28;
        ctx.strokeRect(0, 0, viewW, viewH);
        ctx.restore();
      }
      if ((game.levelUpFlash || 0) > 0) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 225, 110, ${Math.min(0.35, game.levelUpFlash * 0.5)})`;
        ctx.fillRect(0, 0, viewW, viewH);
        ctx.restore();
      }
      // 6. Classic pixel depth gauge
      this.drawDepthGauge(ctx, viewW, viewH, depthM);
      // 7. Waypoint Compass Arrow pointing to next relic/hint/Core Shard!
      this.drawCompassArrow(ctx, viewW, viewH, cam, world, game, time);
      // 8. Full-Area Mini-Map / Radar overlay when toggled
      if (game.showMap) {
        this.drawMiniMap(ctx, viewW, viewH, world, game, time);
      }
    }
  }

  fillPixelCircle(ctx, cx, cy, r, step = 6) {
    const rr = r * r;
    for (let y = -r; y <= r; y += step) {
      const half = Math.floor(Math.sqrt(Math.max(0, rr - y * y)) / step) * step;
      if (half > 0) ctx.fillRect(cx - half, cy + y, half * 2, step);
    }
  }

  drawSurfaceGodRays(ctx, time) {
    const sx = 52 * TILE;
    const sway = Math.sin(time * 0.9) * 10;
    ctx.save();
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = `rgba(255, 242, 175, ${0.06 + (i === 1 ? 0.04 : 0)})`;
      ctx.beginPath();
      ctx.moveTo(sx + i * 82 + sway, 4 * TILE);
      ctx.lineTo(sx + i * 82 + 48 + sway, 4 * TILE);
      ctx.lineTo(sx + i * 82 + 128 + sway, 16 * TILE);
      ctx.lineTo(sx + i * 82 + 44 + sway, 16 * TILE);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawBackground(ctx, w, h, cam, biome, depthM, time) {
    const surfaceBottomScreen = (SURFACE_ROW * TILE - cam.y) * cam.zoom;

    if (surfaceBottomScreen > -60) {
      const skyBands = ['#2e6eb5', '#3e84c9', '#529cdb', '#76b9e8', '#a3d6f5', '#ccebff'];
      const skyH = Math.max(200, Math.min(h, surfaceBottomScreen + 24));
      const bh = Math.ceil(skyH / skyBands.length);
      for (let i = 0; i < skyBands.length; i++) {
        ctx.fillStyle = skyBands[i];
        const y0 = i * bh;
        ctx.fillRect(0, y0, w, bh + 1);
        if (i < skyBands.length - 1) {
          ctx.fillStyle = skyBands[i + 1];
          for (let x = 0; x < w; x += 8) ctx.fillRect(x, y0 + bh - 4, 4, 4);
        }
      }

      const sunX = Math.round(w * 0.78 - cam.x * 0.04);
      const sunY = Math.round(Math.min(surfaceBottomScreen - 135, h * 0.22));
      ctx.fillStyle = 'rgba(255, 232, 140, 0.22)';
      this.fillPixelCircle(ctx, sunX, sunY, 84, 6);
      ctx.fillStyle = 'rgba(255, 238, 155, 0.42)';
      this.fillPixelCircle(ctx, sunX, sunY, 54, 6);
      ctx.fillStyle = '#fff5b8';
      this.fillPixelCircle(ctx, sunX, sunY, 32, 4);
      ctx.fillStyle = '#ffffff';
      this.fillPixelCircle(ctx, sunX - 4, sunY - 4, 16, 4);

      for (let i = 0; i < 6; i++) {
        const cx = Math.round(((i * 290 + time * (10 + (i % 3) * 4) - cam.x * 0.08) % (w + 260)) - 130);
        const cy = 62 + (i % 3) * 48;
        ctx.fillStyle = '#cbe2f2';
        ctx.fillRect(cx - 48, cy + 4, 96, 16);
        ctx.fillStyle = '#f2f9ff';
        ctx.fillRect(cx - 44, cy - 4, 88, 18);
        ctx.fillRect(cx - 24, cy - 18, 48, 16);
        ctx.fillRect(cx + 12, cy - 12, 24, 10);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(cx - 20, cy - 18, 36, 6);
        ctx.fillRect(cx - 40, cy - 4, 72, 4);
      }

      // Drifting sunlit sky birds
      ctx.fillStyle = '#2d4b6e';
      for (let i = 0; i < 4; i++) {
        const bx = Math.round(((i * 340 + time * (26 + i * 5) - cam.x * 0.12) % (w + 180)) - 90);
        const by = 48 + (i % 2) * 32 + Math.round(Math.sin(time * 3 + i) * 6);
        const wing = Math.floor(time * 7 + i) % 2 === 0 ? -3 : 2;
        ctx.fillRect(bx - 5, by + wing, 4, 2);
        ctx.fillRect(bx - 1, by, 3, 2);
        ctx.fillRect(bx + 2, by + wing, 4, 2);
      }

      for (let x = 0; x <= w + 24; x += 24) {
        const wx = x + Math.floor(cam.x * 0.14);
        const mh = Math.round((86 + Math.sin(wx * 0.0045) * 46 + Math.cos(wx * 0.011) * 20) / 8) * 8;
        const my = Math.round(surfaceBottomScreen - mh + 18);
        ctx.fillStyle = '#4e7894';
        ctx.fillRect(x, my, 24, Math.max(0, surfaceBottomScreen + 24 - my));
        if (mh > 120) {
          ctx.fillStyle = '#cfe4f2';
          ctx.fillRect(x, my, 24, 12);
          ctx.fillStyle = '#edf7ff';
          ctx.fillRect(x + 4, my, 16, 4);
        }
      }

      for (let x = 0; x <= w + 16; x += 16) {
        const wx = x + Math.floor(cam.x * 0.25);
        const hh = Math.round((36 + Math.sin(wx * 0.009 + 1.4) * 22) / 8) * 8;
        const hy = Math.round(surfaceBottomScreen - hh + 16);
        ctx.fillStyle = '#3c7344';
        ctx.fillRect(x, hy, 16, Math.max(0, surfaceBottomScreen + 24 - hy));
        ctx.fillStyle = '#539453';
        ctx.fillRect(x, hy, 16, 6);
        if ((Math.floor(wx / 16) % 7) === 0 && hh > 30) {
          ctx.fillStyle = '#2d5734';
          ctx.fillRect(x + 2, hy - 14, 12, 14);
          ctx.fillRect(x + 4, hy - 22, 8, 8);
          ctx.fillRect(x + 6, hy - 26, 4, 4);
        }
      }

      const ugY = Math.max(0, Math.round(surfaceBottomScreen + 4));
      const ugBands = ['#2e1f15', '#261911', '#1f140d', '#19100a'];
      const ubh = Math.ceil((h - ugY + 24) / ugBands.length);
      for (let i = 0; i < ugBands.length; i++) {
        ctx.fillStyle = ugBands[i];
        ctx.fillRect(0, ugY + i * ubh, w, ubh + 2);
      }
    } else {
      const colors =
        biome.id === 'aquifer'    ? ['#081d26', '#0e2d3b', '#143e4f', '#1a4f63'] :
        biome.id === 'fungal'     ? ['#160c24', '#221338', '#2e1a4a', '#3b215c'] :
        biome.id === 'crystal'    ? ['#0d1c29', '#112536', '#163147', '#1a3b54'] :
        biome.id === 'catacombs'  ? ['#1f1710', '#2b2016', '#382a1c', '#453422'] :
        biome.id === 'mantle'     ? ['#210e0a', '#2e120d', '#3e170f', '#521d11'] :
        biome.id === 'outer_core' ? ['#290e06', '#3e170a', '#59210d', '#752c10'] :
        biome.id === 'dynamo'     ? ['#071624', '#0b2236', '#10314a', '#154261'] :
        biome.id === 'citadel'    ? ['#1d0e0d', '#2b1614', '#3b1e1b', '#4d2621'] :
        biome.id === 'prism'      ? ['#130e2e', '#1c1545', '#271e5e', '#342878'] :
        biome.id === 'temporal'   ? ['#0e071f', '#180d33', '#23144a', '#311c66'] :
        biome.id === 'core'       ? ['#2e0e06', '#4a180a', '#6e240c', '#8f310f'] :
                                    ['#1d1510', '#241a13', '#2d2017', '#35261b'];
      const bh = Math.ceil(h / colors.length);
      for (let i = 0; i < colors.length; i++) {
        ctx.fillStyle = colors[i];
        ctx.fillRect(0, i * bh, w, bh + 1);
        if (i < colors.length - 1) {
          ctx.fillStyle = colors[i + 1];
          for (let x = 0; x < w; x += 8) ctx.fillRect(x, i * bh + bh - 4, 4, 4);
        }
      }
      if (biome.id === 'dynamo') {
        // Magnetic aurora streaks drifting upward!
        ctx.fillStyle = 'rgba(110, 245, 255, 0.12)';
        for (let i = 0; i < 6; i++) {
          const ax = ((i * 190 - cam.x * 0.15) % (w + 180) + (w + 180)) % (w + 180) - 90;
          const ay = Math.round(((time * -36 + i * 110) % h + h) % h);
          ctx.fillRect(ax, ay, 4, 52);
          ctx.fillStyle = i % 2 === 0 ? 'rgba(247, 212, 94, 0.10)' : 'rgba(110, 245, 255, 0.12)';
        }
      } else if (biome.id === 'prism') {
        // Prismatic diamond reflections shimmering in the Sanctum!
        for (let i = 0; i < 24; i++) {
          const sx = ((i * 151 + 37 - cam.x * 0.12) % w + w) % w;
          const sy = ((i * 103 + 23 + Math.sin(time * 2 + i) * 14) % h + h) % h;
          const alpha = 0.25 + 0.35 * Math.abs(Math.sin(time * 2.8 + i * 1.1));
          ctx.fillStyle = i % 3 === 0 ? `rgba(255, 158, 242, ${alpha})` : i % 3 === 1 ? `rgba(110, 245, 255, ${alpha})` : `rgba(255, 232, 138, ${alpha})`;
          ctx.fillRect(Math.round(sx) - 3, Math.round(sy) - 1, 6, 2);
          ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 3, 2, 6);
        }
      } else if (biome.id === 'temporal') {
        // Floating starfield inside the Temporal Abyss!
        for (let i = 0; i < 36; i++) {
          const sx = ((i * 137 + 29 - cam.x * 0.08) % w + w) % w;
          const sy = ((i * 89 + 41 - time * (6 + (i % 4) * 3)) % h + h) % h;
          ctx.fillStyle = i % 3 === 0 ? 'rgba(202, 162, 255, 0.65)' : i % 3 === 1 ? 'rgba(142, 245, 255, 0.55)' : 'rgba(255, 242, 178, 0.5)';
          ctx.fillRect(Math.round(sx), Math.round(sy), i % 5 === 0 ? 4 : 2, i % 5 === 0 ? 4 : 2);
        }
      }
      ctx.fillStyle = biome.id === 'crystal' || biome.id === 'aquifer' ? 'rgba(56, 175, 194, 0.14)' :
                      biome.id === 'dynamo' ? 'rgba(76, 232, 255, 0.12)' :
                      biome.id === 'fungal' ? 'rgba(185, 107, 255, 0.12)' :
                      biome.id === 'prism' ? 'rgba(255, 158, 242, 0.13)' :
                      biome.id === 'temporal' ? 'rgba(180, 128, 255, 0.11)' :
                      biome.id === 'catacombs' ? 'rgba(218, 178, 92, 0.10)' :
                      biome.id === 'citadel' ? 'rgba(165, 68, 48, 0.15)' :
                      biome.id === 'mantle' || biome.id === 'outer_core' || biome.id === 'core' ? 'rgba(170, 56, 20, 0.16)' :
                      'rgba(10, 7, 5, 0.25)';
      for (let x = -32; x < w + 64; x += 96) {
        const sx = Math.round(x - ((cam.x * 0.2) % 96));
        ctx.fillRect(sx, 0, 28, h);
        ctx.fillRect(sx - 6, 40, 40, 24);
      }
    }
    void depthM;
  }

  drawCavernBackwallPattern(ctx, c0, c1, r0, r1, biome, time) {
    for (let r = Math.max(SURFACE_ROW + 1, r0); r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        if ((c * 3 + r * 5) % 4 !== 0) continue;
        const x = c * TILE;
        const y = r * TILE;
        if (biome.id === 'crystal' || biome.id === 'aquifer') {
          ctx.fillStyle = 'rgba(42, 118, 148, 0.18)';
          ctx.fillRect(x + 4, y + 8, 16, 10);
          ctx.fillRect(x + 28, y + 28, 12, 8);
        } else if (biome.id === 'dynamo') {
          ctx.fillStyle = 'rgba(44, 130, 168, 0.18)';
          ctx.fillRect(x + 6, y + 6, 22, 6);
          ctx.fillStyle = `rgba(110, 245, 255, ${0.10 + Math.sin(time * 3 + c + r) * 0.05})`;
          ctx.fillRect(x + 14, y + 24, 14, 4);
        } else if (biome.id === 'fungal') {
          ctx.fillStyle = 'rgba(130, 72, 185, 0.16)';
          ctx.fillRect(x + 6, y + 8, 14, 10);
          ctx.fillStyle = `rgba(87, 242, 185, ${0.08 + Math.sin(time * 2 + c + r) * 0.04})`;
          ctx.fillRect(x + 28, y + 26, 6, 6);
        } else if (biome.id === 'prism') {
          ctx.fillStyle = 'rgba(138, 92, 224, 0.18)';
          ctx.fillRect(x + 6, y + 8, 16, 12);
          ctx.fillStyle = `rgba(255, 168, 245, ${0.12 + Math.sin(time * 3 + c + r) * 0.06})`;
          ctx.fillRect(x + 24, y + 24, 8, 8);
        } else if (biome.id === 'temporal') {
          ctx.fillStyle = 'rgba(110, 68, 185, 0.15)';
          ctx.fillRect(x + 8, y + 8, 12, 8);
          ctx.fillStyle = `rgba(218, 188, 255, ${0.12 + Math.sin(time * 2.5 + c * 2 + r) * 0.06})`;
          ctx.fillRect(x + 28, y + 22, 4, 4);
        } else if (biome.id === 'catacombs') {
          ctx.fillStyle = 'rgba(145, 115, 62, 0.16)';
          ctx.fillRect(x + 4, y + 6, 20, 10);
          ctx.fillRect(x + 24, y + 28, 16, 8);
        } else if (biome.id === 'citadel') {
          ctx.fillStyle = 'rgba(120, 48, 42, 0.22)';
          ctx.fillRect(x + 4, y + 6, 20, 12);
          ctx.fillStyle = `rgba(255, 146, 56, ${0.09 + Math.sin(time * 3 + c + r) * 0.04})`;
          ctx.fillRect(x + 28, y + 28, 6, 6);
        } else if (biome.id === 'mantle' || biome.id === 'outer_core' || biome.id === 'core') {
          ctx.fillStyle = 'rgba(92, 32, 18, 0.22)';
          ctx.fillRect(x + 2, y + 6, 18, 10);
          ctx.fillStyle = `rgba(255, 110, 32, ${0.09 + Math.sin(time * 2 + c + r) * 0.04})`;
          ctx.fillRect(x + 12, y + 26, 20, 4);
        } else {
          ctx.fillStyle = 'rgba(84, 58, 38, 0.18)';
          ctx.fillRect(x + 4, y + 8, 16, 8);
          ctx.fillRect(x + 26, y + 28, 14, 8);
        }
      }
    }
  }

  drawTiles(ctx, world, game, c0, c1, r0, r1, time) {
    const { tiles, cols, rows } = world;
    const animFrame = Math.floor(time * 3) % 2;

    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const t = tiles[r * cols + c];
        const x = c * TILE;
        const y = r * TILE;

        if (t === T.AIR) {
          if (r > 0 && isSolidTile(tiles[(r - 1) * cols + c])) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
            ctx.fillRect(x, y, TILE, 6);
            const h = (c * 31 + r * 17) & 15;
            if (r > SURFACE_ROW + 2 && h === 0) {
              if (r >= STRATA_ROWS.temporal && r < STRATA_ROWS.core) {
                ctx.fillStyle = '#ca9eff';
                ctx.fillRect(x + 18, y, 8, 12);
                ctx.fillStyle = '#8ef5ff';
                ctx.fillRect(x + 20, y + 12, 4, 8);
              } else if (r >= STRATA_ROWS.prism && r < STRATA_ROWS.temporal) {
                ctx.fillStyle = '#ff9ef2';
                ctx.fillRect(x + 18, y, 10, 12);
                ctx.fillStyle = '#6ef5ff';
                ctx.fillRect(x + 20, y + 12, 6, 8);
              } else if (r >= STRATA_ROWS.dynamo && r < STRATA_ROWS.citadel) {
                ctx.fillStyle = '#4ce8ff';
                ctx.fillRect(x + 18, y, 10, 10);
                ctx.fillStyle = '#ffe066';
                ctx.fillRect(x + 20, y + 10, 6, 8);
              } else if (r >= STRATA_ROWS.crystal && r < STRATA_ROWS.catacombs) {
                ctx.fillStyle = '#3dcaf2';
                ctx.fillRect(x + 18, y, 12, 10);
                ctx.fillRect(x + 20, y + 10, 8, 8);
                ctx.fillRect(x + 22, y + 18, 4, 6);
              } else if (r >= STRATA_ROWS.fungal && r < STRATA_ROWS.crystal) {
                ctx.fillStyle = '#b96bff';
                ctx.fillRect(x + 18, y, 6, 14);
                ctx.fillStyle = '#57f2b9';
                ctx.fillRect(x + 20, y + 14, 4, 6);
              } else if (r >= STRATA_ROWS.aquifer && r < STRATA_ROWS.fungal) {
                ctx.fillStyle = '#5aaab8';
                ctx.fillRect(x + 18, y, 10, 12);
                ctx.fillRect(x + 20, y + 12, 6, 8);
              } else if (r < STRATA_ROWS.aquifer) {
                ctx.fillStyle = '#5c4128';
                ctx.fillRect(x + 16, y, 4, 16);
                ctx.fillRect(x + 18, y + 16, 4, 10);
                ctx.fillStyle = '#3d2a19';
                ctx.fillRect(x + 28, y, 4, 10);
              } else {
                ctx.fillStyle = '#2e2224';
                ctx.fillRect(x + 18, y, 12, 10);
                ctx.fillRect(x + 20, y + 10, 8, 8);
                ctx.fillStyle = '#ff7b1c';
                ctx.fillRect(x + 22, y + 18, 4, 4);
              }
            }
          }
          if (c > 0 && isSolidTile(tiles[r * cols + (c - 1)])) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
            ctx.fillRect(x, y, 4, TILE);
          }
          if (c < cols - 1 && isSolidTile(tiles[r * cols + (c + 1)])) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
            ctx.fillRect(x + TILE - 4, y, 4, TILE);
          }
          continue;
        }

        const variants = this.atlas[t];
        if (variants) {
          const img = (t === T.LAVA || t === T.WATER_TOP || t === T.SEAL_GATE || t === T.DOOR_LOCKED)
            ? variants[animFrame]
            : variants[(c * 13 + r * 7) % variants.length];
          ctx.drawImage(img, x, y, TILE, TILE);
        }

        // Auto-tiled beveled edges where solid rock meets air!
        if (isSolidTile(t)) {
          if (t !== T.GRASS && r > 0 && tiles[(r - 1) * cols + c] === T.AIR) {
            ctx.fillStyle = t === T.STONE && (c + r) % 2 === 0 ? 'rgba(95, 163, 82, 0.55)' : 'rgba(255, 255, 255, 0.18)';
            ctx.fillRect(x, y, TILE, 3);
          }
          if (r < rows - 1 && tiles[(r + 1) * cols + c] === T.AIR) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
            ctx.fillRect(x, y + TILE - 4, TILE, 4);
          }
          if (c > 0 && tiles[r * cols + (c - 1)] === T.AIR) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
            ctx.fillRect(x, y, 3, TILE);
          }
          if (c < cols - 1 && tiles[r * cols + (c + 1)] === T.AIR) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
            ctx.fillRect(x + TILE - 3, y, 3, TILE);
          }
        }

        if (t === T.GRASS && ((c * 19 + r * 7) % 3 === 0)) {
          ctx.fillStyle = '#6ec953';
          ctx.fillRect(x + 8, y - 6, 4, 6);
          ctx.fillRect(x + 14, y - 10, 4, 10);
          ctx.fillStyle = '#a9eb73';
          ctx.fillRect(x + 14, y - 10, 4, 4);
        }
        if ((t === T.GOLD_ORE || t === T.GEM_ORE || t === T.COPPER_ORE || t === T.MYTHRIL_ORE) && Math.sin(time * 4.5 + c * 2.1 + r * 1.7) > 0.85) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(x + 12 + ((c * 7) % 20), y + 10 + ((r * 5) % 20), 4, 4);
        }
        if (t === T.WATER_TOP && ((c * 11 + r * 3) % 4 === 0)) {
          const byOff = Math.round(((time * 18 + c * 9) % 16));
          ctx.fillStyle = 'rgba(200, 250, 255, 0.72)';
          ctx.fillRect(x + 10 + ((c * 13) % 26), y + 14 - byOff, 4, 4);
        } else if (t === T.LAVA && ((c * 7 + r * 5) % 3 === 0)) {
          const lyOff = Math.round(((time * 24 + c * 11) % 22));
          ctx.fillStyle = lyOff > 12 ? '#ffe066' : '#ff8a2b';
          ctx.fillRect(x + 8 + ((c * 17) % 30), y + 4 - lyOff, 4, 4);
        }
        if (isBreakableTile(t) && game.tileHp) {
          const entry = game.tileHp.get(`${c},${r}`);
          if (entry && entry.hp < entry.maxHp && this.atlas.cracks) {
            const dmgFrac = 1 - entry.hp / entry.maxHp;
            const stage = dmgFrac > 0.65 ? 2 : dmgFrac > 0.32 ? 1 : 0;
            ctx.drawImage(this.atlas.cracks[stage], x, y, TILE, TILE);
          }
        }
      }
    }
  }

  drawProp(ctx, p, time) {
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    ctx.save();
    if (p.kind === 'tent') {
      ctx.fillStyle = '#5c3416';
      ctx.fillRect(x - 4, y - 78, 6, 78);
      const wave = Math.round(Math.sin(time * 5) * 2);
      ctx.fillStyle = '#e85833';
      ctx.fillRect(x + 2, y - 78, 16, 8);
      ctx.fillRect(x + 18, y - 76 + wave, 10, 6);
      for (let i = 0; i < 16; i++) {
        const w = (i + 1) * 7;
        ctx.fillStyle = i % 3 === 0 ? '#bd9159' : '#e0c089';
        ctx.fillRect(x - Math.floor(w / 2), y - 64 + i * 4, w, 4);
      }
      for (let i = 0; i < 10; i++) {
        const w = (i + 1) * 3;
        ctx.fillStyle = '#3b200d';
        ctx.fillRect(x - Math.floor(w / 2), y - 40 + i * 4, w, 4);
      }
      ctx.fillStyle = '#472a14';
      ctx.fillRect(x - 60, y - 8, 4, 8);
      ctx.fillRect(x + 56, y - 8, 4, 8);
    } else if (p.kind === 'headframe') {
      ctx.fillStyle = '#4a2b14';
      ctx.fillRect(x - 42, y - 24, 10, 24);
      ctx.fillRect(x - 36, y - 54, 10, 34);
      ctx.fillRect(x - 30, y - 84, 10, 34);
      ctx.fillRect(x - 24, y - 110, 10, 30);
      ctx.fillRect(x + 32, y - 24, 10, 24);
      ctx.fillRect(x + 26, y - 54, 10, 34);
      ctx.fillRect(x + 20, y - 84, 10, 34);
      ctx.fillRect(x + 14, y - 110, 10, 30);
      ctx.fillStyle = '#7d4f28';
      ctx.fillRect(x - 28, y - 112, 56, 8);
      ctx.fillRect(x - 34, y - 62, 68, 8);
      ctx.fillStyle = '#d1b27e';
      ctx.fillRect(x - 2, y - 92, 4, 100);
      ctx.fillStyle = '#2d313d';
      ctx.fillRect(x - 14, y - 104, 28, 28);
      ctx.fillStyle = '#70788f';
      ctx.fillRect(x - 10, y - 100, 20, 20);
      ctx.fillStyle = '#f2b244';
      ctx.fillRect(x - 4, y - 94, 8, 8);
    } else if (p.kind === 'sign_down') {
      ctx.fillStyle = '#5c3518';
      ctx.fillRect(x - 4, y - 46, 8, 46);
      ctx.fillStyle = '#c48d4f';
      ctx.fillRect(x - 28, y - 48, 56, 22);
      ctx.strokeStyle = '#3b210d';
      ctx.lineWidth = 3;
      ctx.strokeRect(x - 28, y - 48, 56, 22);
      ctx.fillStyle = '#291507';
      ctx.font = '8px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('MINE', x, y - 34);
    } else if (p.kind === 'lantern') {
      const sway = Math.round(Math.sin(time * 2.2 + p.x * 0.05) * 2);
      const gx = x + sway;
      const gy = y - 26;
      ctx.fillStyle = 'rgba(255, 205, 85, 0.16)';
      this.fillPixelCircle(ctx, gx, gy, 54, 6);
      ctx.fillStyle = 'rgba(255, 220, 115, 0.28)';
      this.fillPixelCircle(ctx, gx, gy, 30, 6);
      ctx.fillStyle = '#303440';
      ctx.fillRect(gx - 2, y - 44, 4, 14);
      ctx.fillRect(gx - 8, gy - 8, 16, 4);
      ctx.fillRect(gx - 8, gy + 8, 16, 4);
      ctx.fillStyle = '#ffc94d';
      ctx.fillRect(gx - 6, gy - 4, 12, 12);
      ctx.fillStyle = '#fff5b8';
      ctx.fillRect(gx - 4, gy - 2, 6, 8);
    } else if (p.kind === 'crystal_lg') {
      const pulse = Math.round(Math.sin(time * 2.6 + p.x) * 4);
      ctx.fillStyle = 'rgba(78, 214, 255, 0.16)';
      this.fillPixelCircle(ctx, x, y - 24, 52 + pulse, 6);
      ctx.fillStyle = '#1b8cc2';
      ctx.fillRect(x - 16, y - 26, 12, 26);
      ctx.fillStyle = '#4ad7f7';
      ctx.fillRect(x - 14, y - 42, 8, 42);
      ctx.fillRect(x + 2, y - 34, 12, 34);
      ctx.fillStyle = '#ccfaff';
      ctx.fillRect(x - 12, y - 42, 4, 16);
      ctx.fillRect(x + 4, y - 34, 4, 12);
    }
    ctx.restore();
  }

  drawDepthSign(ctx, sg) {
    const x = Math.round(sg.x);
    const y = Math.round(sg.y);
    ctx.save();
    ctx.fillStyle = '#4d2b12';
    ctx.fillRect(x - 3, y - 44, 6, 44);
    ctx.fillStyle = '#241509';
    ctx.fillRect(x - 32, y - 48, 64, 26);
    ctx.fillStyle = '#8f5d32';
    ctx.fillRect(x - 30, y - 46, 60, 22);
    ctx.font = '7px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff5c8';
    ctx.fillText(sg.label, x, y - 36);
    ctx.fillStyle = '#ffd06b';
    ctx.font = '5px "Press Start 2P", monospace';
    ctx.fillText(sg.sub, x, y - 28);
    ctx.restore();
  }

  drawCampfire(ctx, cf, time) {
    const x = Math.round(cf.x);
    const y = Math.round(cf.y);
    const fl = Math.floor(time * 10) % 3;
    ctx.save();
    // Warm flickering fire glow
    ctx.fillStyle = `rgba(255, 168, 52, ${0.18 + fl * 0.04})`;
    this.fillPixelCircle(ctx, x, y - 16, 56 + fl * 4, 6);
    // Logs & stones
    ctx.fillStyle = '#474c5c';
    ctx.fillRect(x - 16, y - 6, 8, 6);
    ctx.fillRect(x + 8, y - 6, 8, 6);
    ctx.fillStyle = '#633819';
    ctx.fillRect(x - 12, y - 8, 24, 6);
    // Animated flame tongues
    ctx.fillStyle = '#ff6a1a';
    ctx.fillRect(x - 9, y - 22 - fl * 2, 18, 16 + fl * 2);
    ctx.fillStyle = '#ffc94d';
    ctx.fillRect(x - 6, y - 18 - fl, 12, 12 + fl);
    ctx.fillStyle = '#fff9c4';
    ctx.fillRect(x - 3, y - 14, 6, 6);
    // Rising embers
    for (let i = 0; i < 3; i++) {
      const ey = ((time * 28 + i * 16) % 36);
      const ex = Math.round(Math.sin(time * 5 + i * 2) * 8);
      ctx.fillStyle = i % 2 === 0 ? '#ffe066' : '#ff8a2b';
      ctx.fillRect(x + ex - 1, y - 20 - Math.round(ey), 3, 3);
    }
    ctx.restore();
  }

  drawNPC(ctx, npc, talked, time) {
    const meta = NPCS[npc.id];
    if (!meta) return;
    const x = Math.round(npc.x);
    const y = Math.round(npc.y);
    const bob = Math.round(Math.sin(time * 3.2 + x * 0.05) * 1.6);
    ctx.save();
    // Boots
    ctx.fillStyle = '#26180f';
    ctx.fillRect(x - 10, y - 8, 8, 8);
    ctx.fillRect(x + 2, y - 8, 8, 8);
    // Tunic / torso
    ctx.fillStyle = '#151720';
    ctx.fillRect(x - 13, y - 30 + bob, 26, 22);
    ctx.fillStyle = meta.color;
    ctx.fillRect(x - 11, y - 28 + bob, 22, 18);
    // Belt
    ctx.fillStyle = '#3b2410';
    ctx.fillRect(x - 11, y - 16 + bob, 22, 4);
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(x - 3, y - 16 + bob, 6, 4);
    // Head
    ctx.fillStyle = '#151720';
    ctx.fillRect(x - 11, y - 48 + bob, 22, 18);
    ctx.fillStyle = '#f0c49a';
    ctx.fillRect(x - 9, y - 46 + bob, 18, 14);
    // Eyes
    ctx.fillStyle = '#1a1a22';
    const ex = npc.facing > 0 ? 2 : -4;
    ctx.fillRect(x + ex, y - 41 + bob, 3, 4);
    ctx.fillRect(x + ex + 5, y - 41 + bob, 3, 4);
    // Distinct NPC Accessories!
    if (npc.id === 'barnaby') {
      // Fluffy gray foreman beard
      ctx.fillStyle = '#d4d8de';
      ctx.fillRect(x - 7, y - 34 + bob, 14, 7);
      ctx.fillRect(x - 5, y - 28 + bob, 10, 4);
    } else if (npc.id === 'vera') {
      // Brass geologist goggles
      ctx.fillStyle = '#7beaff';
      ctx.fillRect(x - 8, y - 49 + bob, 6, 4);
      ctx.fillRect(x + 2, y - 49 + bob, 6, 4);
    } else if (npc.id === 'kael') {
      // Diving cyan visor
      ctx.fillStyle = '#7beaff';
      ctx.fillRect(x - 6, y - 42 + bob, 14, 5);
    } else if (npc.id === 'orin') {
      // Glowing crystal hermit staff
      ctx.fillStyle = '#5c3618';
      ctx.fillRect(x + npc.facing * 14, y - 50, 3, 50);
      ctx.fillStyle = '#5adfff';
      ctx.fillRect(x + npc.facing * 14 - 3, y - 56 + bob, 9, 9);
    } else if (npc.id === 'sol') {
      // Golden scroll in hand
      ctx.fillStyle = '#ffe58f';
      ctx.fillRect(x + npc.facing * 12 - 3, y - 26 + bob, 8, 12);
    } else if (npc.id === 'nyx') {
      // Electric cyan magnetic halo & glowing visor
      ctx.fillStyle = '#6ef5ff';
      ctx.fillRect(x - 7, y - 42 + bob, 14, 4);
      ctx.fillStyle = `rgba(110, 245, 255, ${0.42 + Math.sin(time * 5) * 0.16})`;
      ctx.fillRect(x - 16, y - 59 + bob, 32, 3);
    } else if (npc.id === 'korr') {
      // Crimson citadel cape & horned helm crests
      ctx.fillStyle = '#8f251b';
      ctx.fillRect(x - npc.facing * 13 - 2, y - 28 + bob, 6, 20);
      ctx.fillStyle = '#f7c348';
      ctx.fillRect(x - 15, y - 59 + bob, 4, 8);
      ctx.fillRect(x + 11, y - 59 + bob, 4, 8);
    } else if (npc.id === 'lyra') {
      // Iridescent prism crown & orbiting crystal diamond
      ctx.fillStyle = '#ff9ef2';
      ctx.fillRect(x - 12, y - 61 + bob, 4, 6);
      ctx.fillRect(x - 2, y - 64 + bob, 4, 9);
      ctx.fillRect(x + 8, y - 61 + bob, 4, 6);
      const ox = x + Math.round(Math.cos(time * 3.6) * 18);
      const oy = y - 40 + Math.round(Math.sin(time * 3.6) * 6);
      ctx.fillStyle = '#6ef5ff';
      ctx.fillRect(ox - 4, oy - 4, 8, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox - 2, oy - 2, 4, 4);
    }
    // Hat / Helmet (Pip gets spotted mushroom cap!)
    if (npc.id === 'pip') {
      ctx.fillStyle = '#b25cff';
      ctx.fillRect(x - 16, y - 56 + bob, 32, 10);
      ctx.fillRect(x - 11, y - 61 + bob, 22, 6);
      ctx.fillStyle = '#57f2b9';
      ctx.fillRect(x - 9, y - 55 + bob, 5, 4);
      ctx.fillRect(x + 5, y - 57 + bob, 5, 4);
    } else {
      ctx.fillStyle = meta.hatColor;
      ctx.fillRect(x - 12, y - 54 + bob, 24, 9);
      ctx.fillRect(x - 8, y - 58 + bob, 16, 4);
      ctx.fillStyle = '#fff5b8';
      ctx.fillRect(x + (npc.facing > 0 ? 6 : -10), y - 51 + bob, 4, 4);
    }
    // Speech prompt icon
    const iy = y - 68 + Math.round(Math.sin(time * 5) * 3);
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    if (!talked) {
      ctx.fillStyle = '#0a0b0f';
      ctx.fillRect(x - 10, iy - 12, 20, 16);
      ctx.fillStyle = '#f7c348';
      ctx.fillRect(x - 8, iy - 10, 16, 12);
      ctx.fillStyle = '#1a1104';
      ctx.fillText('!', x, iy - 1);
    } else {
      ctx.fillStyle = '#000';
      ctx.fillText('...', x + 1, iy + 1);
      ctx.fillStyle = '#e8edf2';
      ctx.fillText('...', x, iy);
    }
    ctx.font = '6px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    const npcTag = meta.name;
    const tagW = npcTag.length * 6.4 + 10;
    ctx.fillStyle = 'rgba(10, 12, 18, 0.85)';
    ctx.fillRect(Math.round(x - tagW / 2), y + 2, tagW, 12);
    ctx.fillStyle = '#fff4d6';
    ctx.fillText(npcTag, x, y + 11);
    ctx.restore();
  }

  drawLoreTablet(ctx, lt, read, time) {
    const x = Math.round(lt.x);
    const y = Math.round(lt.y);
    ctx.save();
    if (!read) {
      ctx.fillStyle = `rgba(88, 224, 255, ${0.18 + Math.sin(time * 4) * 0.08})`;
      this.fillPixelCircle(ctx, x, y - 24, 34, 6);
    }
    ctx.fillStyle = '#141721';
    ctx.fillRect(x - 16, y - 40, 32, 40);
    ctx.fillStyle = '#475063';
    ctx.fillRect(x - 14, y - 38, 28, 36);
    ctx.fillStyle = '#6c7791';
    ctx.fillRect(x - 12, y - 38, 24, 4);
    // Glowing rune inscriptions
    const rCol = read ? '#7d8a9e' : (Math.floor(time * 3) % 2 === 0 ? '#5adfff' : '#a8f2ff');
    ctx.fillStyle = rCol;
    ctx.fillRect(x - 8, y - 28, 16, 2);
    ctx.fillRect(x - 8, y - 22, 12, 2);
    ctx.fillRect(x - 8, y - 16, 16, 2);
    ctx.fillRect(x - 8, y - 10, 10, 2);
    ctx.font = '6px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = read ? '#98a6b8' : '#7beaff';
    ctx.fillText('LORE', x, y - 46 + Math.round(Math.sin(time * 3.5) * 2));
    ctx.restore();
  }

  drawCrate(ctx, cr) {
    const x = Math.round(cr.x);
    const y = Math.round(cr.y);
    ctx.save();
    if (cr.kind === 'crate') {
      ctx.fillStyle = '#241409';
      ctx.fillRect(x - 16, y - 32, 32, 32);
      ctx.fillStyle = '#996030';
      ctx.fillRect(x - 14, y - 30, 28, 28);
      ctx.fillStyle = '#c48347';
      ctx.fillRect(x - 14, y - 30, 28, 4);
      // Cross brace
      ctx.fillStyle = '#5c3618';
      ctx.fillRect(x - 12, y - 18, 24, 4);
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(x - 10 + i * 4, y - 26 + i * 4, 4, 4);
      }
      ctx.fillStyle = '#f2b244';
      ctx.fillRect(x - 12, y - 28, 3, 3);
      ctx.fillRect(x + 9, y - 28, 3, 3);
    } else {
      // Terracotta clay pot
      ctx.fillStyle = '#2b120b';
      ctx.fillRect(x - 12, y - 26, 24, 26);
      ctx.fillStyle = '#b55638';
      ctx.fillRect(x - 10, y - 20, 20, 18);
      ctx.fillStyle = '#d97654';
      ctx.fillRect(x - 8, y - 18, 8, 12);
      ctx.fillStyle = '#8f3f26';
      ctx.fillRect(x - 8, y - 28, 16, 6);
      ctx.fillStyle = '#e08968';
      ctx.fillRect(x - 6, y - 28, 12, 2);
    }
    ctx.restore();
  }

  drawMushroom(ctx, m, time) {
    const x = Math.round(m.x);
    const y = Math.round(m.y);
    const sq = Math.max(0, m.squash || 0);
    const capY = Math.round(y - 26 + sq * 12);
    const capW = Math.round(44 + sq * 14);
    ctx.save();
    // Stem
    ctx.fillStyle = '#e8dfc8';
    ctx.fillRect(x - 7, capY + 6, 14, Math.max(8, y - capY - 6));
    ctx.fillStyle = '#bfb49a';
    ctx.fillRect(x + 1, capY + 6, 6, Math.max(8, y - capY - 6));
    // Glowing bouncy cap
    ctx.fillStyle = `rgba(255, 255, 255, ${0.14 + Math.sin(time * 4 + x) * 0.06})`;
    this.fillPixelCircle(ctx, x, capY, 26, 6);
    ctx.fillStyle = '#18141c';
    ctx.fillRect(x - capW / 2 - 2, capY - 12, capW + 4, 20);
    ctx.fillStyle = m.color || '#e65573';
    ctx.fillRect(x - capW / 2, capY - 10, capW, 16);
    ctx.fillStyle = '#fff5e0';
    ctx.fillRect(x - 14, capY - 6, 8, 6);
    ctx.fillRect(x + 6, capY - 8, 6, 6);
    ctx.fillRect(x - 2, capY - 2, 6, 4);
    ctx.restore();
  }

  drawMovingPlatform(ctx, mp, time) {
    const x = Math.round(mp.x);
    const y = Math.round(mp.y);
    ctx.save();
    // Faint guide track line
    ctx.fillStyle = 'rgba(247, 195, 72, 0.25)';
    ctx.fillRect(Math.round(mp.minX), y + 6, Math.round(mp.maxX - mp.minX + mp.w), 2);
    // Steel frame & amber bumper lights
    ctx.fillStyle = '#101218';
    ctx.fillRect(x - 2, y - 2, mp.w + 4, mp.h + 4);
    ctx.fillStyle = '#535a70';
    ctx.fillRect(x, y, mp.w, mp.h);
    ctx.fillStyle = '#9aa3bd';
    ctx.fillRect(x, y, mp.w, 4);
    const pulse = Math.floor(time * 6) % 2 === 0 ? '#ffe066' : '#ff8c24';
    ctx.fillStyle = pulse;
    ctx.fillRect(x + 6, y + 6, 8, 4);
    ctx.fillRect(x + mp.w - 14, y + 6, 8, 4);
    ctx.restore();
  }

  drawCrumbleBridge(ctx, cb, time) {
    const jx = cb.state === 'shake' ? Math.round(Math.sin(time * 55) * 3) : 0;
    const x = Math.round(cb.x) + jx;
    const y = Math.round(cb.y);
    ctx.save();
    if (cb.state === 'gone') {
      ctx.strokeStyle = 'rgba(255, 224, 130, 0.25)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 2, cb.w - 4, cb.h - 4);
    } else {
      ctx.fillStyle = '#241509';
      ctx.fillRect(x, y, cb.w, cb.h);
      ctx.fillStyle = cb.state === 'shake' ? '#d96934' : '#855832';
      ctx.fillRect(x + 2, y + 2, cb.w - 4, cb.h - 4);
      ctx.fillStyle = cb.state === 'shake' ? '#ffcf85' : '#b88352';
      ctx.fillRect(x + 2, y + 2, cb.w - 4, 3);
      // Cracks
      ctx.fillStyle = '#1f1006';
      ctx.fillRect(x + 14, y + 2, 2, 10);
      ctx.fillRect(x + 30, y + 4, 2, 8);
    }
    ctx.restore();
  }

  drawElevator(ctx, el, unlocked, time) {
    const x = Math.round(el.x);
    const y = Math.round(el.y);
    ctx.save();
    // Stone rune archway
    ctx.fillStyle = '#161822';
    ctx.fillRect(x - 24, y - 62, 48, 62);
    ctx.fillStyle = '#4f5569';
    ctx.fillRect(x - 22, y - 60, 8, 60);
    ctx.fillRect(x + 14, y - 60, 8, 60);
    ctx.fillRect(x - 24, y - 64, 48, 10);
    if (unlocked) {
      const flick = Math.sin(time * 6) * 0.14;
      ctx.fillStyle = `rgba(78, 210, 245, ${0.42 + flick})`;
      ctx.fillRect(x - 14, y - 54, 28, 54);
      ctx.fillStyle = '#d6fbff';
      const scanY = y - 50 + Math.round(((time * 48) % 44));
      ctx.fillRect(x - 12, scanY, 24, 4);
      ctx.font = '6px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10, 12, 18, 0.82)';
      ctx.fillRect(x - 19, y - 79, 38, 12);
      ctx.fillStyle = '#7beaff';
      ctx.fillText('WARP', x, y - 70);
    } else {
      ctx.fillStyle = '#1d202b';
      ctx.fillRect(x - 14, y - 54, 28, 54);
    }
    ctx.restore();
  }

  drawPlacedTorch(ctx, tr, time) {
    const x = Math.round(tr.x);
    const y = Math.round(tr.y);
    const fl = Math.floor(time * 12 + x) % 3;
    ctx.save();
    ctx.fillStyle = `rgba(255, 198, 72, ${0.18 + fl * 0.04})`;
    this.fillPixelCircle(ctx, x, y - 24, 48 + fl * 4, 6);
    ctx.fillStyle = '#5c3618';
    ctx.fillRect(x - 3, y - 20, 6, 20);
    ctx.fillStyle = '#ff7b1c';
    ctx.fillRect(x - 6, y - 28 - fl, 12, 10);
    ctx.fillStyle = '#ffe56b';
    ctx.fillRect(x - 4, y - 26 - fl, 8, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 2, y - 23, 4, 3);
    ctx.restore();
  }

  drawButterfly(ctx, bf, time) {
    const x = Math.round(bf.x);
    const y = Math.round(bf.y);
    const flap = Math.floor(time * 14 + bf.ph) % 2;
    ctx.fillStyle = bf.color;
    if (flap === 0) {
      ctx.fillRect(x - 5, y - 3, 4, 4);
      ctx.fillRect(x + 1, y - 3, 4, 4);
    } else {
      ctx.fillRect(x - 3, y - 5, 6, 4);
    }
    ctx.fillStyle = '#1b1d26';
    ctx.fillRect(x - 1, y - 2, 2, 4);
  }

  drawCoreAltar(ctx, sx, sy, time, hasShard) {
    const x = Math.round(sx);
    const y = Math.round(sy + 48);
    ctx.save();
    if (hasShard) {
      // Golden beacon skyward
      ctx.fillStyle = `rgba(255, 224, 110, ${0.12 + Math.sin(time * 3) * 0.04})`;
      ctx.fillRect(x - 22, y - 520, 44, 520);
    }
    ctx.fillStyle = '#24140d';
    ctx.fillRect(x - 44, y - 16, 88, 16);
    ctx.fillStyle = '#5c311f';
    ctx.fillRect(x - 40, y - 14, 80, 12);
    ctx.fillStyle = '#f5b93b';
    ctx.fillRect(x - 32, y - 22, 64, 8);
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(x - 28, y - 22, 56, 3);
    ctx.restore();
  }

  drawCheckpoint(ctx, cp, time) {
    const x = Math.round(cp.x);
    const y = Math.round(cp.y);
    ctx.save();
    ctx.fillStyle = '#3c3029';
    ctx.fillRect(x - 6, y - 54, 12, 54);
    ctx.fillRect(x - 16, y - 8, 32, 8);
    ctx.fillStyle = '#6b5548';
    ctx.fillRect(x - 4, y - 50, 4, 42);
    if (cp.active) {
      const pulse = Math.round(Math.sin(time * 4) * 6);
      ctx.fillStyle = 'rgba(255, 214, 92, 0.18)';
      this.fillPixelCircle(ctx, x, y - 54, 52 + pulse, 6);
      ctx.fillStyle = 'rgba(255, 232, 130, 0.34)';
      this.fillPixelCircle(ctx, x, y - 54, 28 + Math.round(pulse * 0.5), 6);
      ctx.fillStyle = '#ffd452';
      ctx.fillRect(x - 10, y - 64, 20, 20);
      ctx.fillStyle = '#fff9c4';
      ctx.fillRect(x - 6, y - 60, 10, 12);
      ctx.font = '8px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText('SAVE', x + 1, y - 73);
      ctx.fillStyle = '#ffe58f';
      ctx.fillText('SAVE', x, y - 74);
    } else {
      ctx.fillStyle = '#5c6170';
      ctx.fillRect(x - 10, y - 64, 20, 20);
    }
    ctx.strokeStyle = '#1d1612';
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 10, y - 64, 20, 20);
    ctx.restore();
  }

  drawAnvil(ctx, an, time) {
    const x = Math.round(an.x);
    const y = Math.round(an.y);
    ctx.save();
    ctx.fillStyle = '#2b2d38';
    ctx.fillRect(x - 20, y - 10, 40, 10);
    ctx.fillStyle = '#474c5c';
    ctx.fillRect(x - 10, y - 22, 20, 12);
    ctx.fillStyle = '#7c8499';
    ctx.fillRect(x - 22, y - 34, 44, 12);
    ctx.fillRect(x + 22, y - 32, 8, 6);
    ctx.fillStyle = '#b8c1d6';
    ctx.fillRect(x - 20, y - 34, 40, 4);
    ctx.strokeStyle = '#14161c';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 22, y - 34, 44, 12);
    const ly = y - 48 + Math.round(Math.sin(time * 3.5) * 3);
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000';
    ctx.fillText('FORGE', x + 1, ly + 1);
    ctx.fillStyle = '#f2b244';
    ctx.fillText('FORGE', x, ly);
    ctx.restore();
  }

  drawChest(ctx, ch, time) {
    const x = Math.round(ch.x);
    const y = Math.round(ch.y);
    ctx.save();
    if (!ch.opened) {
      ctx.fillStyle = 'rgba(255, 212, 92, 0.2)';
      this.fillPixelCircle(ctx, x, y - 16, 36, 6);
    }
    ctx.fillStyle = '#241409';
    ctx.fillRect(x - 22, y - 30, 44, 30);
    ctx.fillStyle = ch.opened ? '#57361c' : '#9c5a22';
    ctx.fillRect(x - 20, y - 22, 40, 20);
    ctx.fillStyle = ch.opened ? '#3b220f' : '#c4782d';
    ctx.fillRect(x - 20, ch.opened ? y - 36 : y - 28, 40, ch.opened ? 8 : 10);
    ctx.fillStyle = '#f5c249';
    ctx.fillRect(x - 14, y - 28, 4, 26);
    ctx.fillRect(x + 10, y - 28, 4, 26);
    ctx.fillRect(x - 4, y - 18, 8, 8);
    if (!ch.opened) {
      const ly = y - 40 + Math.round(Math.sin(time * 4) * 3);
      ctx.font = '8px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText('LOOT', x + 1, ly + 1);
      ctx.fillStyle = '#ffe58f';
      ctx.fillText('LOOT', x, ly);
    }
    ctx.restore();
  }

  drawItem(ctx, it, time) {
    const x = Math.round(it.x);
    const by = Math.round(it.y + Math.sin(time * 3.8 + it.bob) * 5);
    ctx.save();
    if (it.kind === 'gold') {
      ctx.fillStyle = '#6e3d06';
      ctx.fillRect(x - 8, by - 8, 16, 16);
      ctx.fillStyle = '#f4b93b';
      ctx.fillRect(x - 6, by - 6, 12, 12);
      ctx.fillStyle = '#fff3ad';
      ctx.fillRect(x - 4, by - 4, 6, 4);
    } else if (it.kind === 'gem') {
      ctx.fillStyle = 'rgba(72, 224, 255, 0.25)';
      this.fillPixelCircle(ctx, x, by, 18, 4);
      ctx.fillStyle = '#1875a8';
      ctx.fillRect(x - 8, by - 4, 16, 8);
      ctx.fillRect(x - 4, by - 10, 8, 20);
      ctx.fillStyle = '#4ad7f7';
      ctx.fillRect(x - 6, by - 2, 12, 6);
      ctx.fillRect(x - 4, by - 8, 8, 14);
      ctx.fillStyle = '#d9fcff';
      ctx.fillRect(x - 4, by - 6, 4, 4);
    } else if (it.kind === 'heart') {
      ctx.fillStyle = '#6e1118';
      ctx.fillRect(x - 10, by - 6, 20, 8);
      ctx.fillRect(x - 6, by + 2, 12, 6);
      ctx.fillRect(x - 2, by + 8, 4, 4);
      ctx.fillStyle = '#eb444e';
      ctx.fillRect(x - 8, by - 4, 6, 6);
      ctx.fillRect(x + 2, by - 4, 6, 6);
      ctx.fillRect(x - 6, by - 2, 12, 6);
      ctx.fillRect(x - 4, by + 4, 8, 4);
      ctx.fillStyle = '#ffc2c6';
      ctx.fillRect(x - 6, by - 4, 4, 2);
    } else if (it.kind === 'potion') {
      ctx.fillStyle = '#1a202c';
      ctx.fillRect(x - 6, by - 12, 12, 6);
      ctx.fillRect(x - 10, by - 6, 20, 16);
      ctx.fillStyle = '#73e08f';
      ctx.fillRect(x - 8, by - 2, 16, 10);
      ctx.fillStyle = '#d6ffe0';
      ctx.fillRect(x - 6, by, 4, 4);
      ctx.fillStyle = '#c48d4f';
      ctx.fillRect(x - 4, by - 12, 8, 4);
    } else if (it.kind === 'bomb_pick') {
      ctx.fillStyle = '#1a1212';
      ctx.fillRect(x - 8, by - 8, 16, 16);
      ctx.fillStyle = '#d93a32';
      ctx.fillRect(x - 6, by - 6, 12, 12);
      ctx.fillStyle = '#ffe56b';
      ctx.fillRect(x - 2, by - 12, 4, 4);
    } else if (it.kind === 'elixir') {
      ctx.fillStyle = '#1a152e';
      ctx.fillRect(x - 6, by - 12, 12, 6);
      ctx.fillRect(x - 10, by - 6, 20, 16);
      ctx.fillStyle = '#c978ff';
      ctx.fillRect(x - 8, by - 2, 16, 10);
      ctx.fillStyle = '#f2dcff';
      ctx.fillRect(x - 6, by, 4, 4);
      ctx.fillStyle = '#f2b244';
      ctx.fillRect(x - 4, by - 12, 8, 4);
    } else if (it.kind === 'sigil') {
      const pulse = Math.round(Math.sin(time * 5) * 6);
      ctx.fillStyle = 'rgba(255, 120, 212, 0.30)';
      this.fillPixelCircle(ctx, x, by, 34 + pulse, 4);
      const scol = it.sigilId === 'amber' ? '#f4b93b' : it.sigilId === 'tide' ? '#45e6d3' : it.sigilId === 'prism' ? '#5adfff' : '#ff6f28';
      ctx.fillStyle = '#140c1f';
      ctx.fillRect(x - 14, by - 14, 28, 28);
      ctx.fillStyle = scol;
      ctx.fillRect(x - 10, by - 16, 20, 32);
      ctx.fillRect(x - 16, by - 10, 32, 20);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 5, by - 5, 10, 10);
      ctx.font = '6px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff5c8';
      ctx.fillText('SIGIL', x, by - 22);
    } else if (it.kind === 'relic') {
      const pulse = Math.round(Math.sin(time * 4) * 4);
      ctx.fillStyle = 'rgba(255, 214, 92, 0.28)';
      this.fillPixelCircle(ctx, x, by, 28 + pulse, 4);
      ctx.fillStyle = '#a3560b';
      ctx.fillRect(x - 10, by - 10, 20, 20);
      ctx.fillRect(x - 4, by - 14, 8, 28);
      ctx.fillRect(x - 14, by - 4, 28, 8);
      ctx.fillStyle = '#f7bc42';
      ctx.fillRect(x - 8, by - 8, 16, 16);
      ctx.fillStyle = '#fff5b8';
      ctx.fillRect(x - 4, by - 4, 8, 8);
    }
    ctx.restore();
  }

  drawCoreShard(ctx, shard, time) {
    const x = Math.round(shard.x);
    const by = Math.round(shard.y + Math.sin(time * 3.2) * 8);
    ctx.save();
    ctx.fillStyle = 'rgba(255, 210, 80, 0.28)';
    this.fillPixelCircle(ctx, x, by, 68, 6);
    ctx.fillStyle = '#d47c15';
    ctx.fillRect(x - 18, by - 8, 36, 16);
    ctx.fillRect(x - 10, by - 26, 20, 52);
    ctx.fillStyle = '#ffe56b';
    ctx.fillRect(x - 14, by - 6, 28, 12);
    ctx.fillRect(x - 8, by - 22, 16, 44);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 4, by - 16, 6, 16);
    ctx.font = '9px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000';
    ctx.fillText('CORE SHARD', x + 1, by - 35);
    ctx.fillStyle = '#fff6c8';
    ctx.fillText('CORE SHARD', x, by - 36);
    ctx.restore();
  }

  drawDrop(ctx, d, time) {
    this.drawItem(ctx, { kind: d.kind, x: d.x, y: d.y, bob: 0 }, time);
  }

  drawEnemy(ctx, en, time, player = null) {
    const sk = en.spriteKind || en.kind;
    const isFly = !!en.fly;
    const alpha = en.dead ? Math.max(0, en.deathTimer / (en.maxDeathTimer || 0.55)) : 1;

    if (en.miniboss && !en.dead) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 198, 72, ${0.14 + Math.sin(time * 5) * 0.05})`;
      this.fillPixelCircle(ctx, Math.round(en.x), Math.round(en.y - en.h / 2), 54, 6);
      ctx.restore();
    }
    if (en.slowTimer > 0 && !en.dead) {
      ctx.save();
      ctx.fillStyle = 'rgba(90, 223, 255, 0.25)';
      this.fillPixelCircle(ctx, Math.round(en.x), Math.round(isFly ? en.y : en.y - en.h / 2), 28, 6);
      ctx.restore();
    }

    let bobY = 0;
    if (en.kind === 'core_sovereign') {
      drawUltimateBoss(ctx, en, time, alpha, player);
    } else if (hasCustomEnemyArt(en.kind)) {
      drawCustomEnemy(ctx, en, time, alpha);
    } else {
      const isBat = sk === 'bat';
      let scale = en.scale || 1.12;
      let sx = 1, sy = 1, tilt = 0;

      if (sk === 'bat') {
        if (en.state !== 'sleep') {
          bobY = Math.sin(time * 8 + en.spawnX) * 5;
          tilt = Math.max(-0.22, Math.min(0.22, (en.vx / 220) * 0.22));
        } else if (!en.dead) {
          // Sleeping bat Zzz indicator!
          ctx.save();
          ctx.font = '7px "Press Start 2P", monospace';
          ctx.fillStyle = '#a8cfff';
          ctx.textAlign = 'center';
          const zOff = (time * 14) % 14;
          ctx.globalAlpha = 1 - zOff / 14;
          ctx.fillText('z', Math.round(en.x + 12), Math.round(en.y - 16 - zOff));
          ctx.restore();
        }
      } else if (sk === 'mole') {
        bobY = Math.abs(Math.sin(time * 12 + en.spawnX)) * -2.5;
      } else if (sk === 'crystal') {
        const breath = Math.sin(time * 3 + en.spawnX) * 0.03;
        sy = 1 + breath;
        sx = 1 - breath * 0.6;
        if (en.state === 'slam') { sy = 0.88; sx = 1.1; }
      } else if (sk === 'slime') {
        const hop = Math.sin(time * 7 + en.spawnX);
        sy = 1 + hop * 0.12;
        sx = 1 - hop * 0.1;
        bobY = -Math.max(0, hop) * 6;
      } else if (sk === 'salamander') {
        sy = 1 + Math.sin(time * 6 + en.spawnX) * 0.05;
      } else if (sk === 'core_golem') {
        scale = 2.34;
        const breath = Math.sin(time * 3.2) * 0.035;
        sy = 1 + breath;
        sx = 1 - breath * 0.5;
        if (en.state === 'windup_slam') { sy = 1.08; tilt = en.facing * -0.08; }
        if (en.state === 'slam') { sy = 0.88; sx = 1.12; tilt = en.facing * 0.06; }
      }

      drawEnemyFrame(
        ctx, sk, en.animFrame, en.x, en.y, scale,
        en.facing < 0, en.hitFlash > 0, isBat, alpha, sx, sy, tilt, bobY, en.tint || null
      );
    }

    // Attack telegraph alert '!'
    if (!en.dead && (en.telegraphTimer || 0) > 0) {
      const ax = Math.round(en.x);
      const ay = Math.round((isFly ? en.y - en.h / 2 : en.y - en.h) - 18);
      ctx.save();
      ctx.fillStyle = '#0a0b0f';
      ctx.fillRect(ax - 7, ay - 12, 14, 14);
      ctx.fillStyle = '#ff5e3a';
      ctx.fillRect(ax - 5, ay - 10, 10, 10);
      ctx.font = '8px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.fillText('!', ax, ay - 1);
      ctx.restore();
    }

    if (en.miniboss && !en.dead) {
      // Golden pixel Mini-Boss crown!
      const cx = Math.round(en.x);
      const cy = Math.round(en.y - en.h - 22 + bobY);
      ctx.fillStyle = '#0a0b0f';
      ctx.fillRect(cx - 12, cy - 2, 24, 12);
      ctx.fillStyle = '#ffd84d';
      ctx.fillRect(cx - 10, cy + 4, 20, 4);
      ctx.fillRect(cx - 10, cy, 4, 4);
      ctx.fillRect(cx - 2, cy - 2, 4, 6);
      ctx.fillRect(cx + 6, cy, 4, 4);
    }

    if (!en.dead && !en.boss && (en.hp < en.maxHp || en.miniboss)) {
      const bw = en.miniboss ? 68 : 40;
      const bh = en.miniboss ? 8 : 6;
      const bx = Math.round(en.x - bw / 2);
      const by = Math.round(isFly ? en.y - en.h / 2 - 14 : en.y - en.h - (en.miniboss ? 32 : 14));
      ctx.fillStyle = '#0e1015';
      ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
      ctx.fillStyle = en.slowTimer > 0 ? '#5adfff' : en.miniboss ? '#ffae33' : '#e54b43';
      ctx.fillRect(bx, by, Math.round(bw * Math.max(0, en.hp / en.maxHp)), bh);
    }
  }

  drawAttackEffect(ctx, pl, time) {
    const t = pl.attackSwingTimer / pl.attackSwingDur;
    ctx.save();
    ctx.translate(Math.round(pl.x + pl.facing * 26), Math.round(pl.y - 4));
    ctx.scale(pl.facing, 1);
    if (pl.equippedWeapon === 'drill') {
      const flick = Math.floor(time * 28) % 2;
      ctx.fillStyle = '#f4b93b';
      ctx.fillRect(4, -8 + flick * 2, 22, 12);
      ctx.fillStyle = '#fff5b0';
      ctx.fillRect(16, -4 + flick, 18, 6);
    } else if (pl.equippedWeapon === 'lance') {
      ctx.fillStyle = '#45e6d3';
      ctx.fillRect(0, -5, 68, 10);
      ctx.fillStyle = '#e0fffa';
      ctx.fillRect(28, -3, 46, 6);
    } else if (pl.equippedWeapon === 'spore') {
      ctx.fillStyle = '#c978ff';
      ctx.fillRect(6, -10, 16, 16);
      ctx.fillStyle = '#6bffcb';
      ctx.fillRect(18, -6 + Math.round(Math.sin(time * 24) * 5), 8, 8);
    } else if (pl.equippedWeapon === 'rail') {
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(4, -4, 40, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(8, -2, 32, 4);
    } else {
      const col = pl.equippedWeapon === 'blade' ? '#58ddff' : pl.equippedWeapon === 'cannon' ? '#ff8b3d' : '#fff3d6';
      ctx.globalAlpha = Math.max(0.25, t);
      ctx.fillStyle = col;
      const rad = pl.equippedWeapon === 'blade' ? 10 : 6;
      for (let i = 0; i < 6; i++) {
        const a = -1.0 + (i / 5) * 2.0 + (1 - t) * 0.4;
        const px = Math.round(Math.cos(a) * (pl.equippedWeapon === 'blade' ? 42 : 30));
        const py = Math.round(Math.sin(a) * (pl.equippedWeapon === 'blade' ? 38 : 28));
        ctx.fillRect(px, py, rad, rad);
      }
    }
    ctx.restore();
  }

  drawProjectile(ctx, pr, time) {
    const x = Math.round(pr.x);
    const y = Math.round(pr.y);
    ctx.save();
    if (pr.kind === 'tnt') {
      const blink = Math.floor(time * 18) % 2 === 0;
      ctx.fillStyle = '#140c0c';
      ctx.fillRect(x - 10, y - 10, 20, 20);
      ctx.fillStyle = blink ? '#ff5533' : '#c92a2a';
      ctx.fillRect(x - 8, y - 8, 16, 16);
      ctx.fillStyle = '#ffe56b';
      ctx.fillRect(x - 8, y - 2, 16, 4);
      ctx.fillStyle = '#fff8bd';
      ctx.fillRect(x - 2, y - 14, 4, 4);
    } else if (pr.kind === 'bomb') {
      ctx.fillStyle = 'rgba(255, 140, 32, 0.32)';
      this.fillPixelCircle(ctx, x, y, 18, 4);
      ctx.fillStyle = '#a82a0a';
      ctx.fillRect(x - 10, y - 10, 20, 20);
      ctx.fillStyle = '#ff6d1c';
      ctx.fillRect(x - 8, y - 8, 16, 16);
      ctx.fillStyle = '#ffeb80';
      ctx.fillRect(x - 4, y - 6, 8, 6);
    } else if (pr.kind === 'spore' || pr.kind === 'spore_enemy') {
      ctx.fillStyle = pr.kind === 'spore_enemy' ? 'rgba(107, 255, 203, 0.35)' : 'rgba(201, 120, 255, 0.35)';
      this.fillPixelCircle(ctx, x, y, 14, 4);
      ctx.fillStyle = pr.kind === 'spore_enemy' ? '#6bffcb' : '#c978ff';
      ctx.fillRect(x - 7, y - 7, 14, 14);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 3, y - 3, 6, 6);
    } else if (pr.kind === 'web_shot') {
      ctx.fillStyle = pr.parried ? '#7be8ff' : '#eef4ff';
      ctx.fillRect(x - 8, y - 2, 16, 4);
      ctx.fillRect(x - 2, y - 8, 4, 16);
      ctx.fillRect(x - 5, y - 5, 10, 10);
    } else if (pr.kind === 'crystal_shard') {
      ctx.fillStyle = pr.parried ? '#ffe066' : '#5adfff';
      ctx.fillRect(x - 8, y - 4, 16, 8);
      ctx.fillRect(x - 4, y - 8, 8, 16);
      ctx.fillStyle = '#fff';
      ctx.fillRect(x - 2, y - 2, 4, 4);
    } else if (pr.kind === 'rail') {
      ctx.fillStyle = 'rgba(255, 224, 102, 0.45)';
      ctx.fillRect(x - 24, y - 6, 48, 12);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(x - 20, y - 3, 40, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 14, y - 1, 28, 2);
    } else if (pr.kind === 'wave') {
      const dir = pr.vx >= 0 ? 1 : -1;
      ctx.fillStyle = '#38c6f4';
      for (let i = -2; i <= 2; i++) ctx.fillRect(x - dir * Math.abs(i) * 5, y + i * 7, 8, 8);
      ctx.fillStyle = '#ffffff';
      for (let i = -1; i <= 1; i++) ctx.fillRect(x + dir * 2 - dir * Math.abs(i) * 4, y + i * 7, 4, 6);
    } else if (pr.kind === 'enemy_fire') {
      ctx.fillStyle = pr.parried ? '#7be8ff' : '#ff5e1a';
      ctx.fillRect(x - pr.r, y - pr.r, pr.r * 2, pr.r * 2);
      ctx.fillStyle = pr.parried ? '#ffffff' : '#ffe875';
      ctx.fillRect(x - Math.floor(pr.r / 2), y - Math.floor(pr.r / 2), pr.r, pr.r);
    } else if (pr.kind === 'boss_volt') {
      const flick = Math.floor(time * 22) % 2 === 0;
      ctx.fillStyle = pr.parried ? 'rgba(255, 224, 102, 0.35)' : 'rgba(76, 232, 255, 0.35)';
      this.fillPixelCircle(ctx, x, y, pr.r + 6, 4);
      ctx.fillStyle = pr.parried ? '#ffe066' : (flick ? '#4ce8ff' : '#1fa8d9');
      ctx.fillRect(x - pr.r, y - pr.r, pr.r * 2, pr.r * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 4, y - 4, 8, 8);
    } else if (pr.kind === 'boss_meteor') {
      ctx.fillStyle = 'rgba(255, 96, 36, 0.38)';
      ctx.fillRect(x - 10, y - 26, 20, 26);
      ctx.fillStyle = '#2b0b08';
      ctx.fillRect(x - 12, y - 12, 24, 24);
      ctx.fillStyle = pr.parried ? '#7be8ff' : '#ff5238';
      ctx.fillRect(x - 10, y - 10, 20, 20);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(x - 5, y - 5, 10, 10);
    } else if (pr.kind === 'boss_star') {
      const col = pr.parried ? '#7be8ff' : '#ca9eff';
      ctx.fillStyle = 'rgba(150, 71, 255, 0.35)';
      this.fillPixelCircle(ctx, x, y, pr.r + 5, 4);
      ctx.fillStyle = col;
      ctx.fillRect(x - pr.r, y - 4, pr.r * 2, 8);
      ctx.fillRect(x - 4, y - pr.r, 8, pr.r * 2);
      ctx.fillStyle = '#fff5b8';
      ctx.fillRect(x - 4, y - 4, 8, 8);
    } else if (pr.kind === 'arc') {
      const flick = Math.floor(time * 28) % 2;
      ctx.fillStyle = 'rgba(76, 232, 255, 0.35)';
      ctx.fillRect(x - 18, y - 6, 36, 12);
      ctx.fillStyle = '#4ce8ff';
      ctx.fillRect(x - 16, y - 2 + (flick ? -2 : 1), 12, 4);
      ctx.fillRect(x - 4, y - 2 + (flick ? 2 : -1), 12, 4);
      ctx.fillRect(x + 6, y - 2 + (flick ? -1 : 2), 10, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 12, y - 1, 24, 2);
    } else if (pr.kind === 'scythe') {
      ctx.translate(x, y);
      ctx.rotate(time * 18 * (pr.vx >= 0 ? 1 : -1));
      ctx.fillStyle = 'rgba(255, 174, 51, 0.32)';
      this.fillPixelCircle(ctx, 0, 0, 20, 4);
      ctx.fillStyle = '#ff6d1c';
      ctx.fillRect(-16, -16, 32, 8);
      ctx.fillRect(8, -12, 8, 24);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(-12, -14, 24, 6);
      ctx.fillRect(10, -10, 6, 20);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, -12, 14, 4);
    } else if (pr.kind === 'nova') {
      const pulse = Math.floor(time * 18) % 2;
      ctx.fillStyle = 'rgba(202, 158, 255, 0.38)';
      this.fillPixelCircle(ctx, x, y, 16 + pulse * 3, 4);
      ctx.fillStyle = '#ca9eff';
      ctx.fillRect(x - 10, y - 4, 20, 8);
      ctx.fillRect(x - 4, y - 10, 8, 20);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(x - 6, y - 6, 12, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 3, y - 3, 6, 6);
    } else if (pr.kind === 'nova_shard') {
      ctx.fillStyle = '#ca9eff';
      ctx.fillRect(x - 8, y - 3, 16, 6);
      ctx.fillRect(x - 3, y - 8, 6, 16);
      ctx.fillStyle = '#fff5b8';
      ctx.fillRect(x - 3, y - 3, 6, 6);
    } else {
      ctx.fillStyle = pr.color || '#7be8ff';
      ctx.fillRect(x - 10, y - 4, 20, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 6, y - 2, 12, 4);
    }
    ctx.restore();
  }

  drawShockwave(ctx, sw, time) {
    const x = Math.round(sw.x);
    const y = Math.round(sw.y);
    ctx.save();
    ctx.fillStyle = sw.color || '#ff8828';
    ctx.fillRect(x - 14, y - 14, 28, 14);
    ctx.fillRect(x - 10, y - 28, 20, 14);
    ctx.fillRect(x - 6, y - sw.h, 12, Math.max(8, sw.h - 28));
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(x - 4, y - Math.round(sw.h * 0.7), 8, Math.round(sw.h * 0.55));
    ctx.restore();
    void time;
  }

  drawBossBeam(ctx, beam, time) {
    ctx.save();
    const drawRay = (x0, len) => {
      if (beam.telegraph) {
        const blink = Math.floor(time * 22) % 2 === 0;
        ctx.fillStyle = blink ? (beam.colorMid || '#ffe066') : 'rgba(255,255,255,0.45)';
        ctx.fillRect(x0, beam.y - 3, len, 6);
        return;
      }
      const h = 20 + (Math.floor(time * 24) % 2) * 6;
      ctx.fillStyle = beam.colorOuter || 'rgba(255, 110, 20, 0.85)';
      ctx.fillRect(x0, beam.y - h, len, h * 2);
      ctx.fillStyle = beam.colorMid || '#ffbf3b';
      ctx.fillRect(x0, beam.y - Math.round(h * 0.6), len, Math.round(h * 1.2));
      ctx.fillStyle = beam.colorCore || '#fffad6';
      ctx.fillRect(x0, beam.y - 6, len, 12);
    };
    if (beam.dual) {
      drawRay(beam.x - beam.len, beam.len);
      drawRay(beam.x, beam.len);
    } else {
      const x0 = beam.dir > 0 ? beam.x : beam.x - beam.len;
      drawRay(x0, beam.len);
    }
    ctx.restore();
  }

  drawLighting(ctx, w, h, cam, world, game, biome, time) {
    const div = 4;
    const lw = Math.max(160, Math.floor(w / div));
    const lh = Math.max(90, Math.floor(h / div));
    if (this.lightCanvas.width !== lw || this.lightCanvas.height !== lh) {
      this.lightCanvas.width = lw;
      this.lightCanvas.height = lh;
      this.tintCanvas.width = lw;
      this.tintCanvas.height = lh;
    }
    const lc = this.lightCtx;
    const tc = this.tintCtx;
    lc.imageSmoothingEnabled = false;
    tc.imageSmoothingEnabled = false;
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(0, 0, lw, lh);
    lc.fillStyle = `rgba(9, 11, 20, ${biome.darkness})`;
    lc.fillRect(0, 0, lw, lh);
    tc.clearRect(0, 0, lw, lh);

    lc.globalCompositeOperation = 'destination-out';
    const punch = (wx, wy, radWorld, tint = null) => {
      const lx = Math.round(((wx - cam.x) * cam.zoom) / div);
      const ly = Math.round(((wy - cam.y) * cam.zoom) / div);
      const lr = Math.round((radWorld * cam.zoom) / div);
      if (lx < -lr || lx > lw + lr || ly < -lr || ly > lh + lr) return;
      lc.fillStyle = 'rgba(0,0,0,0.28)';
      this.fillPixelCircle(lc, lx, ly, lr, 2);
      lc.fillStyle = 'rgba(0,0,0,0.52)';
      this.fillPixelCircle(lc, lx, ly, Math.round(lr * 0.78), 2);
      lc.fillStyle = 'rgba(0,0,0,0.78)';
      this.fillPixelCircle(lc, lx, ly, Math.round(lr * 0.54), 2);
      lc.fillStyle = 'rgba(0,0,0,1)';
      this.fillPixelCircle(lc, lx, ly, Math.round(lr * 0.34), 2);
      if (tint) {
        tc.fillStyle = tint;
        this.fillPixelCircle(tc, lx, ly, Math.round(lr * 0.72), 3);
      }
    };

    const lampLevel = game.upgrades.lamp || 0;
    const lampRadius = 260 + lampLevel * 68 + Math.sin(time * 5) * 4;
    if (game.player.onLadder) {
      punch(game.player.x, game.player.y - 36, lampRadius + 30, 'rgba(255, 224, 140, 0.08)');
    } else {
      punch(game.player.x + game.player.facing * 26, game.player.y - 10, lampRadius, 'rgba(255, 224, 140, 0.08)');
    }

    for (const cp of world.checkpoints) {
      if (cp.active) punch(cp.x, cp.y - 44, 195, 'rgba(255, 200, 82, 0.11)');
    }
    for (const p of world.props) {
      if (p.kind === 'lantern') punch(p.x, p.y - 26, 160, 'rgba(255, 196, 78, 0.12)');
      else if (p.kind === 'crystal_lg') punch(p.x, p.y - 24, 175, 'rgba(72, 214, 255, 0.13)');
    }
    if (game.placedTorches) {
      for (const tr of game.placedTorches) {
        punch(tr.x, tr.y - 22, 185 + Math.sin(time * 10 + tr.x) * 6, 'rgba(255, 165, 58, 0.13)');
      }
    }
    if (world.elevators) {
      for (const el of world.elevators) {
        if (game.activatedCheckpoints?.includes(el.id)) punch(el.x, el.y - 30, 145, 'rgba(72, 224, 255, 0.12)');
      }
    }
    if (world.loreTablets) {
      for (const lt of world.loreTablets) {
        if (!game.loreFound?.includes(lt.id)) punch(lt.x, lt.y - 24, 105, 'rgba(82, 224, 255, 0.1)');
      }
    }
    if (world.campfires) {
      for (const cf of world.campfires) {
        punch(cf.x, cf.y - 20, 210 + Math.sin(time * 9) * 8, 'rgba(255, 160, 48, 0.16)');
      }
    }
    if (world.mushrooms) {
      for (const m of world.mushrooms) {
        punch(m.x, m.y - 26, 95, 'rgba(195, 125, 255, 0.08)');
      }
    }
    if (world.springs) {
      for (const sp of world.springs) {
        punch(sp.x + sp.w / 2, sp.y - 8, Math.max(125, sp.w * 0.7), 'rgba(72, 232, 212, 0.14)');
      }
    }
    if (world.portals) {
      for (const pt of world.portals) {
        punch(pt.x, pt.y - 32, 160 + Math.sin(time * 5 + pt.x) * 8, 'rgba(160, 130, 255, 0.15)');
      }
    }
    if (world.plates) {
      for (const pl of world.plates) {
        punch(pl.x, pl.y - 10, 90, 'rgba(247, 195, 72, 0.12)');
      }
    }
    if (world.boostRings) {
      for (const ring of world.boostRings) {
        punch(ring.x, ring.y, 110, 'rgba(76, 232, 255, 0.13)');
      }
    }
    if (world.shrines) {
      for (const sh of world.shrines) {
        if (!sh.used) punch(sh.x, sh.y - 30, 155, 'rgba(255, 158, 242, 0.16)');
      }
    }
    for (const it of world.items) {
      if (it.collected) continue;
      if (it.kind === 'sigil') punch(it.x, it.y, 155, 'rgba(255, 120, 212, 0.14)');
      else if (it.kind === 'relic') punch(it.x, it.y, 115, 'rgba(255, 214, 92, 0.11)');
    }
    if (game.coreShard && !game.coreShard.collected) {
      punch(game.coreShard.x, game.coreShard.y, 260, 'rgba(255, 224, 102, 0.18)');
    }
    if (game.events?.supplyCrates) {
      for (const sc of game.events.supplyCrates) {
        punch(sc.x, sc.y, 160, 'rgba(115, 224, 143, 0.12)');
      }
    }
    for (const ch of world.chests) {
      if (!ch.opened) punch(ch.x, ch.y - 18, 125, 'rgba(255, 210, 92, 0.1)');
    }
    if (biome.id === 'core') {
      punch(world.coreShardSpot.x, (CORE_ROW - 6) * TILE, 760, 'rgba(255, 128, 32, 0.16)');
    }

    ctx.drawImage(this.lightCanvas, 0, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(this.tintCanvas, 0, 0, w, h);
    ctx.restore();
  }

  drawMotes(ctx, w, h, biome, time) {
    ctx.fillStyle = biome.moteColor;
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      const x = Math.round(((m.x * w + Math.sin(time * 0.7 + m.ph) * 26) + w) % w);
      const dir = biome.id === 'mantle' || biome.id === 'core' ? -1 : 1;
      const y = Math.round(((m.y * h + dir * time * m.sp * h) % h + h) % h);
      ctx.fillRect(x, y, m.s, m.s);
    }
  }

  drawDepthGauge(ctx, w, h, depthM) {
    if (w < 640 || h < 480) return;
    const gx = Math.round(w - 22);
    const gy0 = Math.round(Math.max(118, h * 0.24));
    const gh = Math.round(Math.min(240, h * 0.42));
    ctx.save();
    ctx.fillStyle = '#11131a';
    ctx.fillRect(gx - 8, gy0 - 2, 16, gh + 4);
    ctx.strokeStyle = '#f2b244';
    ctx.lineWidth = 2;
    ctx.strokeRect(gx - 8, gy0 - 2, 16, gh + 4);
    const segColors = [
      '#5fa8d3', '#a67546', '#3caeb8', '#b96bff',
      '#4ec4e8', '#c9a659', '#e05d28', '#c94a1c',
      '#4ce8ff', '#9c3d32', '#ff9ef2', '#b98cff', '#ffae33',
    ];
    const segH = gh / segColors.length;
    for (let i = 0; i < segColors.length; i++) {
      ctx.fillStyle = segColors[i];
      ctx.fillRect(gx - 4, Math.round(gy0 + i * segH + 1), 8, Math.max(2, Math.floor(segH - 2)));
    }
    const py = Math.round(gy0 + Math.max(0, Math.min(1, depthM / MAX_DEPTH_M)) * (gh - 8));
    ctx.fillStyle = '#000';
    ctx.fillRect(gx - 10, py - 2, 20, 10);
    ctx.fillStyle = '#fff5c8';
    ctx.fillRect(gx - 8, py, 16, 6);
    ctx.restore();
  }

  drawCompassArrow(ctx, w, h, cam, world, game, time) {
    let target = null;
    let color = '#ffe066';
    let label = 'CORE';
    // Priority: Hinted Relic -> Nearest uncollected Sigil -> Nearest Relic -> Core Shard!
    if (game.hintedRelic && !game.relics.includes(game.hintedRelic)) {
      const it = world.items.find((i) => i.relicId === game.hintedRelic && !i.collected);
      if (it) { target = it; color = '#7beaff'; label = 'RELIC'; }
    }
    if (!target && game.sigils && game.sigils.length < 4) {
      let bestDist = Infinity;
      for (const it of world.items) {
        if (it.kind === 'sigil' && !it.collected && !game.sigils.includes(it.sigilId)) {
          const d = Math.hypot(it.x - game.player.x, it.y - game.player.y);
          if (d < bestDist && d > 130) {
            bestDist = d;
            target = it;
            color = '#ff78d4';
            label = 'SIGIL';
          }
        }
      }
    }
    if (!target) {
      let bestDist = Infinity;
      for (const it of world.items) {
        if (it.kind === 'relic' && !it.collected) {
          const d = Math.hypot(it.x - game.player.x, it.y - game.player.y);
          if (d < bestDist && d > 120) {
            bestDist = d;
            target = it;
            color = '#ffd452';
            label = 'RELIC';
          }
        }
      }
    }
    if (!target && game.coreShard && !game.coreShard.collected) {
      target = game.coreShard;
      color = '#ffae33';
      label = 'CORE';
    }
    if (!target) return;

    const sx = (target.x - cam.x) * cam.zoom;
    const sy = (target.y - cam.y) * cam.zoom;
    if (sx > 40 && sx < w - 40 && sy > 70 && sy < h - 70) return;

    const dx = sx - w / 2;
    const dy = sy - h / 2;
    const ang = Math.atan2(dy, dx);
    const padX = Math.min(w * 0.38, Math.max(80, w / 2 - (game.touchEnabled ? 68 : 54)));
    const topSafe = h > w && w <= 600 ? 158 : 108;
    const botSafe = game.touchEnabled && h > w ? 226 : h <= 480 ? 116 : 98;
    const centerY = (topSafe + (h - botSafe)) / 2;
    const padY = Math.max(54, ((h - botSafe) - topSafe) / 2 - 18);
    const ax = Math.round(w / 2 + Math.cos(ang) * padX);
    const ay = Math.round(centerY + Math.sin(ang) * padY);
    const distM = Math.round(Math.hypot(target.x - game.player.x, target.y - game.player.y) / 14);
    const pulse = Math.sin(time * 6) * 2;

    ctx.save();
    ctx.translate(ax, ay);
    ctx.save();
    ctx.rotate(ang);
    ctx.fillStyle = '#0a0b0f';
    ctx.beginPath();
    ctx.moveTo(14 + pulse, 0);
    ctx.lineTo(-8, -10);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(11 + pulse, 0);
    ctx.lineTo(-6, -7);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.font = '6px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000';
    ctx.fillText(`${label} ${distM}m`, 1, 18);
    ctx.fillStyle = color;
    ctx.fillText(`${label} ${distM}m`, 0, 17);
    ctx.restore();
  }

  drawMiniMap(ctx, w, h, world, game, time) {
    // Measure actual live DOM chrome so the Radar never overlaps on real iPhones, iPads, or Desktop!
    let safeTop = 18;
    let safeBottom = h - 18;
    const safeLeft = 18;
    const safeRight = w - 18;

    const pad = 12;
    const measureRect = (sel) => {
      const el = document.querySelector(sel);
      if (!el || el.classList.contains('hidden')) return null;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return null;
      return r;
    };

    for (const sel of ['.hud-top', '#quick-item-bar', '#weapon-bar', '#hud-alerts', '#quest-pill']) {
      const r = measureRect(sel);
      if (!r) continue;
      if (r.bottom <= h * 0.5) safeTop = Math.max(safeTop, r.bottom + pad);
      if (r.top >= h * 0.5) safeBottom = Math.min(safeBottom, r.top - pad);
    }

    const frameHead = 28;
    const frameFoot = 26;
    const frameSide = 12;
    const availH = Math.max(130, (safeBottom - safeTop) - frameHead - frameFoot);
    const availW = Math.max(140, (safeRight - safeLeft) - frameSide * 2);

    const tileColorAt = (r, c) => {
      const t = world.tiles[r * WORLD_COLS + c];
      if (t === T.AIR) {
        return r < SURFACE_ROW ? '#3e7db8' :
          r < STRATA_ROWS.aquifer ? '#29201a' :
          r < STRATA_ROWS.fungal ? '#143845' :
          r < STRATA_ROWS.crystal ? '#291740' :
          r < STRATA_ROWS.catacombs ? '#152e40' :
          r < STRATA_ROWS.mantle ? '#362a1d' :
          r < STRATA_ROWS.outer_core ? '#331510' :
          r < STRATA_ROWS.dynamo ? '#471b0d' :
          r < STRATA_ROWS.citadel ? '#102e42' :
          r < STRATA_ROWS.prism ? '#3b1916' :
          r < STRATA_ROWS.temporal ? '#261b54' :
          r < STRATA_ROWS.core ? '#241242' : '#4a1b0e';
      }
      if (t === T.LAVA) return '#ff6b1c';
      if (t === T.WATER_TOP) return '#4ad7f7';
      if (t === T.SEAL_GATE) return '#ff78d4';
      if (t === T.DOOR_LOCKED) return '#ffe066';
      if (t === T.MYTHRIL_ORE) return '#62c4ff';
      if (t === T.GOLD_ORE || t === T.COPPER_ORE) return '#f4b93b';
      if (t === T.GEM_ORE) return '#4ad7f7';
      if (t === T.LADDER) return '#c48d4f';
      if (t === T.GRASS) return '#52a840';
      return null;
    };

    const showLocalZoom = availW >= 540 && availH >= 220;
    const gap = 16;
    const mh = Math.min(availH, 540);
    // Tall 108x1220 overview with clean readable width & depth tick gutter
    const tickGutter = 34;
    const mw = Math.min(showLocalZoom ? 196 : Math.min(availW - tickGutter, 230), Math.max(122, Math.round(mh * 0.42)));
    const zw = showLocalZoom ? Math.min(310, availW - mw - tickGutter - gap - 16) : 0;
    const totalInnerW = mw + tickGutter + (showLocalZoom ? gap + zw : 0);
    const ox = Math.round((safeLeft + safeRight - totalInnerW) / 2) + tickGutter;
    const oy = Math.round(safeTop + frameHead + (availH - mh) / 2);

    ctx.save();
    ctx.fillStyle = 'rgba(8, 10, 16, 0.90)';
    ctx.fillRect(0, 0, w, h);

    const fx = ox - tickGutter - frameSide;
    const fy = oy - frameHead;
    const fw = totalInnerW + frameSide * 2;
    const fh = mh + frameHead + frameFoot;

    ctx.fillStyle = '#12151f';
    ctx.fillRect(fx, fy, fw, fh);
    ctx.strokeStyle = '#f2b244';
    ctx.lineWidth = 3;
    ctx.strokeRect(fx, fy, fw, fh);

    ctx.font = `${fw < 210 ? 6 : fw < 290 ? 7 : 8}px "Press Start 2P", monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe078';
    const titleTxt = fw < 200 ? '15,000m RADAR' : fw < 300 ? 'RADAR 15,000m (TAP)' : 'DEEP CORE RADAR 15,000m [M]';
    ctx.fillText(titleTxt, fx + fw / 2, oy - 10, fw - 14);

    // Full-world overview map (compressed cleanly in rows)
    const cw = mw / WORLD_COLS;
    const ch = mh / WORLD_ROWS;
    const rowStep = WORLD_ROWS > mh * 2 ? 3 : WORLD_ROWS > mh ? 2 : 1;
    for (let r = 0; r < WORLD_ROWS; r += rowStep) {
      for (let c = 0; c < WORLD_COLS; c++) {
        let col = tileColorAt(r, c);
        if (!col && rowStep >= 2 && r + 1 < WORLD_ROWS) col = tileColorAt(r + 1, c);
        if (!col && rowStep >= 3 && r + 2 < WORLD_ROWS) col = tileColorAt(r + 2, c);
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(ox + c * cw, oy + r * ch, Math.ceil(cw), Math.ceil(ch * rowStep) + 0.5);
      }
    }

    // Highlight low-gravity rifts softly on overview radar
    if (world.lowGravZones) {
      ctx.strokeStyle = 'rgba(110, 245, 255, 0.55)';
      ctx.lineWidth = 1;
      for (const z of world.lowGravZones) {
        ctx.strokeRect(ox + (z.x / TILE) * cw, oy + (z.y / TILE) * ch, (z.w / TILE) * cw, (z.h / TILE) * ch);
      }
    }

    // Discovered secret rooms highlighted with emerald border
    if (world.secretRooms && game.secretsFound?.length) {
      ctx.strokeStyle = 'rgba(115, 224, 143, 0.85)';
      ctx.lineWidth = 1;
      for (const sr of world.secretRooms) {
        if (!game.secretsFound.includes(sr.id)) continue;
        ctx.strokeRect(
          ox + (sr.x / TILE) * cw,
          oy + (sr.y / TILE) * ch,
          Math.max(4, (sr.w / TILE) * cw),
          Math.max(3, (sr.h / TILE) * ch)
        );
      }
    }

    // Depth scale ticks: 0 / 3k / 6k / 9k / 12k / 15k
    ctx.font = '5.5px "Press Start 2P", monospace';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#a8b3c7';
    for (const dm of [0, 3000, 6000, 9000, 12000, 15000]) {
      const rTick = SURFACE_ROW + (dm / MAX_DEPTH_M) * (CORE_ROW - SURFACE_ROW);
      const ty = Math.round(oy + rTick * ch);
      ctx.fillRect(ox - 5, ty, 4, 1);
      ctx.fillText(dm === 0 ? '0m' : `${dm / 1000}k`, ox - 7, ty + 2);
    }

    // Draw zoomed local sector box on overview & render side-by-side zoomed panel on wide screens!
    const pRow = Math.max(0, Math.min(WORLD_ROWS - 1, Math.floor(game.player.y / TILE)));
    const zRowSpan = 108;
    const zr0 = Math.max(0, Math.min(WORLD_ROWS - zRowSpan, pRow - Math.floor(zRowSpan / 2)));
    const zr1 = Math.min(WORLD_ROWS - 1, zr0 + zRowSpan);

    if (showLocalZoom && zw > 80) {
      const zx = ox + mw + gap;
      const zy = oy;
      // Box on overview showing current zoomed sector
      ctx.strokeStyle = 'rgba(255, 224, 102, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(ox, oy + zr0 * ch, mw, (zr1 - zr0 + 1) * ch);

      // Local zoomed background & border
      ctx.fillStyle = '#0c0f17';
      ctx.fillRect(zx, zy, zw, mh);
      const zcw = zw / WORLD_COLS;
      const zch = mh / (zr1 - zr0 + 1);
      for (let r = zr0; r <= zr1; r++) {
        for (let c = 0; c < WORLD_COLS; c++) {
          const col = tileColorAt(r, c);
          if (!col) continue;
          ctx.fillStyle = col;
          ctx.fillRect(zx + c * zcw, zy + (r - zr0) * zch, Math.ceil(zcw) + 0.5, Math.ceil(zch) + 0.5);
        }
      }
      ctx.strokeStyle = '#6ef5ff';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(zx, zy, zw, mh);

      const zdot = (wx, wy, col, sz = 5) => {
        const wr = wy / TILE;
        if (wr < zr0 || wr > zr1 + 1) return;
        ctx.fillStyle = col;
        ctx.fillRect(Math.round(zx + (wx / TILE) * zcw - sz / 2), Math.round(zy + (wr - zr0) * zch - sz / 2), sz, sz);
      };
      if (world.springs) for (const sp of world.springs) zdot(sp.x + sp.w / 2, sp.y, '#45e6d3', 4);
      if (world.portals) for (const pt of world.portals) zdot(pt.x, pt.y - 24, pt.color || '#c978ff', 5);
      if (world.shrines) for (const sh of world.shrines) if (!sh.used) zdot(sh.x, sh.y - 20, '#ff9ef2', 6);
      for (const cp of world.checkpoints) zdot(cp.x, cp.y - 16, cp.active ? '#73e08f' : '#6c7791', 6);
      for (const chst of world.chests) if (!chst.opened) zdot(chst.x, chst.y - 16, '#ffd866', 5);
      for (const it of world.items) {
        if (it.collected) continue;
        if (it.kind === 'sigil' && !game.sigils?.includes(it.sigilId)) zdot(it.x, it.y, '#ff78d4', 7);
        else if (it.kind === 'relic') zdot(it.x, it.y, '#ff9d26', 6);
      }
      if (game.coreShard && !game.coreShard.collected) {
        zdot(game.coreShard.x, game.coreShard.y, '#fff5a1', Math.floor(time * 6) % 2 === 0 ? 8 : 6);
      }
      zdot(game.player.x, game.player.y, Math.floor(time * 10) % 2 === 0 ? '#ffffff' : '#ff4d4d', 8);

      ctx.font = '5.5px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(12,15,23,0.85)';
      ctx.fillRect(zx + 6, zy + 4, zw - 12, 12);
      ctx.fillStyle = '#7beaff';
      ctx.fillText(`SECTOR VIEW (ZOOM)`, zx + zw / 2, zy + 13, zw - 16);
    }

    const dot = (wx, wy, col, sz = 4) => {
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(ox + (wx / TILE) * cw - sz / 2), Math.round(oy + (wy / TILE) * ch - sz / 2), sz, sz);
    };

    if (world.springs) {
      for (const sp of world.springs) dot(sp.x + sp.w / 2, sp.y, '#45e6d3', 3);
    }
    if (world.portals) {
      for (const pt of world.portals) dot(pt.x, pt.y - 24, pt.color || '#c978ff', 4);
    }
    if (world.shrines) {
      for (const sh of world.shrines) if (!sh.used) dot(sh.x, sh.y - 20, '#ff9ef2', 4);
    }
    for (const cp of world.checkpoints) dot(cp.x, cp.y - 16, cp.active ? '#73e08f' : '#6c7791', 5);
    for (const chst of world.chests) if (!chst.opened) dot(chst.x, chst.y - 16, '#ffd866', 3);
    for (const it of world.items) {
      if (it.collected) continue;
      if (it.kind === 'sigil' && !game.sigils?.includes(it.sigilId)) dot(it.x, it.y, '#ff78d4', 6);
      else if (it.kind === 'relic') dot(it.x, it.y, '#ff9d26', 4);
    }
    if (game.coreShard && !game.coreShard.collected) {
      dot(game.coreShard.x, game.coreShard.y, '#fff5a1', Math.floor(time * 6) % 2 === 0 ? 7 : 5);
    }
    dot(game.player.x, game.player.y, Math.floor(time * 10) % 2 === 0 ? '#ffffff' : '#ff4d4d', 7);

    ctx.textAlign = 'center';
    ctx.font = '5.5px "Press Start 2P", monospace';
    ctx.fillStyle = '#bdb3a2';
    ctx.fillText(fw < 250 ? '●YOU ■WARP ◆SIG ★REL' : '● YOU  ■ WARP  ◆ SIGIL  ★ RELIC  ○ PORTAL  □ LOW-G', fx + fw / 2, oy + mh + 16, fw - 12);
    ctx.restore();
  }

  drawEvents(ctx, ev, time) {
    for (const r of ev.pulseRings) {
      const a = Math.max(0, r.life / r.maxLife);
      ctx.save();
      ctx.globalAlpha = a * 0.65;
      ctx.fillStyle = '#ffe066';
      const steps = 28;
      for (let i = 0; i < steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        ctx.fillRect(Math.round(r.x + Math.cos(ang) * r.r) - 4, Math.round(r.y + Math.sin(ang) * r.r) - 4, 8, 8);
      }
      ctx.restore();
    }

    for (const g of ev.geysers) {
      const x = Math.round(g.x);
      const fy = Math.round(g.floorY);
      ctx.save();
      if (g.warn > 0) {
        const blink = Math.floor(time * 14) % 2 === 0;
        ctx.fillStyle = blink ? '#ff8828' : '#ffe066';
        ctx.fillRect(x - 20, fy - 8, 40, 8);
        ctx.font = '8px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffe066';
        ctx.fillText('▲', x, fy - 18 - Math.round(Math.sin(time * 10) * 4));
      } else {
        const flick = Math.floor(time * 24) % 2;
        const w = 36 + flick * 6;
        ctx.fillStyle = 'rgba(255, 130, 32, 0.42)';
        ctx.fillRect(x - w / 2, fy - g.height, w, g.height);
        ctx.fillStyle = 'rgba(255, 224, 110, 0.58)';
        ctx.fillRect(x - 10, fy - g.height + 8, 20, g.height - 8);
        ctx.fillStyle = '#fff5b8';
        for (let py = fy - 16; py > fy - g.height; py -= 28) {
          const shift = ((Math.round(time * 160) + py) % 20) - 10;
          ctx.fillRect(x + shift - 3, py, 6, 8);
        }
      }
      ctx.restore();
    }

    for (const b of ev.boulders) {
      const x = Math.round(b.x);
      const y = Math.round(b.y);
      ctx.save();
      if (b.warnTimer > 0) {
        ctx.fillStyle = 'rgba(232, 88, 51, 0.22)';
        ctx.fillRect(x - 14, y, 28, 240);
        const blink = Math.floor(time * 16) % 2 === 0;
        ctx.fillStyle = blink ? '#ff6b52' : '#ffe078';
        ctx.font = '10px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('!', x, y + 20);
      } else {
        ctx.fillStyle = '#2d241f';
        ctx.fillRect(x - 16, y - 14, 32, 28);
        ctx.fillStyle = '#7a6352';
        ctx.fillRect(x - 14, y - 12, 28, 24);
        ctx.fillStyle = '#a88c74';
        ctx.fillRect(x - 12, y - 10, 14, 8);
        ctx.fillStyle = '#f2b244';
        ctx.fillRect(x + 2, y + 2, 6, 4);
      }
      ctx.restore();
    }

    for (const s of ev.supplyCrates) {
      const x = Math.round(s.x);
      const y = Math.round(s.y);
      ctx.save();
      ctx.fillStyle = 'rgba(115, 224, 143, 0.16)';
      ctx.fillRect(x - 6, y - 180, 12, 180);
      if (!s.landed) {
        const sway = Math.round(Math.sin(time * 4 + s.bob) * 3);
        ctx.fillStyle = '#fff5df';
        ctx.fillRect(x - 24 + sway, y - 48, 48, 12);
        ctx.fillRect(x - 18 + sway, y - 54, 36, 6);
        ctx.fillStyle = '#e85833';
        ctx.fillRect(x - 12 + sway, y - 48, 10, 12);
        ctx.fillRect(x + 6 + sway, y - 48, 10, 12);
        ctx.fillStyle = '#d1b894';
        ctx.fillRect(x - 16 + sway, y - 36, 2, 20);
        ctx.fillRect(x + 14 + sway, y - 36, 2, 20);
      }
      ctx.fillStyle = '#18241d';
      ctx.fillRect(x - 18, y - 18, 36, 36);
      ctx.fillStyle = '#4f9e66';
      ctx.fillRect(x - 16, y - 16, 32, 32);
      ctx.fillStyle = '#ffe078';
      ctx.fillRect(x - 16, y - 3, 32, 6);
      ctx.fillRect(x - 3, y - 16, 6, 32);
      ctx.fillStyle = '#fff';
      ctx.font = '7px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('DROP', x, y - 24 + Math.round(Math.sin(time * 4) * 2));
      ctx.restore();
    }

    for (const f of ev.fireflies) {
      const a = Math.max(0, Math.min(1, f.life / 2)) * (0.6 + Math.sin(time * 6 + f.ph) * 0.35);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = f.color;
      ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
      ctx.restore();
    }
  }

  // ==================== CORE DELVER 6.0 WORLD FEATURES ====================
  drawVent(ctx, v, time) {
    ctx.save();
    // Base grate on floor
    ctx.fillStyle = '#1b1f2b';
    ctx.fillRect(Math.round(v.x), Math.round(v.y + v.h - 10), Math.round(v.w), 10);
    ctx.fillStyle = v.color;
    ctx.globalAlpha = 0.35;
    ctx.fillRect(Math.round(v.x + 4), Math.round(v.y + v.h - 8), Math.round(v.w - 8), 4);
    // Rising wind / bubble / thermal streaks
    const cols = Math.max(2, Math.floor(v.w / 24));
    for (let i = 0; i < cols; i++) {
      const sx = Math.round(v.x + 8 + i * ((v.w - 16) / Math.max(1, cols - 1)));
      for (let s = 0; s < 4; s++) {
        const prog = ((time * 1.45 + s * 0.25 + i * 0.17) % 1);
        const sy = Math.round(v.y + v.h - prog * v.h);
        const hLen = Math.min(26, Math.round(12 + prog * 14));
        ctx.globalAlpha = (1 - prog) * 0.55;
        ctx.fillStyle = v.color;
        ctx.fillRect(sx - 2, sy - hLen, 4, hLen);
      }
    }
    ctx.globalAlpha = 0.10;
    ctx.fillStyle = v.color;
    ctx.fillRect(Math.round(v.x), Math.round(v.y), Math.round(v.w), Math.round(v.h));
    ctx.restore();
  }

  drawConveyor(ctx, cv, time) {
    const x = Math.round(cv.x);
    const y = Math.round(cv.y);
    const w = Math.round(cv.w);
    const h = Math.round(cv.h);
    ctx.save();
    // Iron rail base
    ctx.fillStyle = '#141722';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#3b4254';
    ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    // Moving amber chevron treads showing exact belt direction!
    const step = 22;
    const shift = (((time * 72 * cv.dir) % step) + step) % step;
    ctx.fillStyle = '#f7c348';
    for (let px = shift - step; px < w; px += step) {
      const bx = x + Math.round(px);
      if (bx < x + 2 || bx > x + w - 8) continue;
      ctx.fillRect(bx, y + 3, 6, 3);
      ctx.fillRect(bx + (cv.dir > 0 ? 3 : -3), y + 6, 6, 3);
    }
    // End rollers
    ctx.fillStyle = '#7e88a3';
    ctx.fillRect(x + 1, y + 1, 6, h - 2);
    ctx.fillRect(x + w - 7, y + 1, 6, h - 2);
    ctx.restore();
  }

  drawSpring(ctx, sp, time) {
    const x = Math.round(sp.x);
    const y = Math.round(sp.y);
    const w = Math.round(sp.w);
    ctx.save();
    ctx.fillStyle = '#0d2633';
    ctx.fillRect(x - 2, y + 4, w + 4, 20);
    ctx.fillStyle = sp.color;
    ctx.globalAlpha = 0.65;
    ctx.fillRect(x, y + 6, w, 16);
    // Sparkling surface shimmer & rising heal pixels
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = '#e8ffff';
    for (let i = 0; i < Math.floor(w / 24); i++) {
      const sx = x + 6 + i * 24;
      const wave = Math.round(Math.sin(time * 5 + i) * 2);
      ctx.fillRect(sx, y + 4 + wave, 14, 3);
      const by = Math.round(((time * 24 + i * 17) % 34));
      ctx.fillStyle = '#a8ffdc';
      ctx.fillRect(sx + 4, y - by, 4, 4);
      ctx.fillStyle = '#e8ffff';
    }
    ctx.fillStyle = '#b5fff4';
    ctx.font = '6px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('♥ HEAL', x + w / 2, y - 10 + Math.round(Math.sin(time * 3) * 2));
    ctx.restore();
  }

  drawPlate(ctx, pl, time) {
    const x = Math.round(pl.x);
    const y = Math.round(pl.y);
    ctx.save();
    const h = pl.pressed ? 5 : 10;
    ctx.fillStyle = '#18141c';
    ctx.fillRect(x - 22, y - h, 44, h);
    ctx.fillStyle = pl.pressed ? '#6be09a' : pl.color;
    ctx.fillRect(x - 18, y - h + 2, 36, Math.max(3, h - 2));
    if (!pl.pressed) {
      const pulse = Math.sin(time * 6) * 2;
      ctx.fillStyle = '#fff5b8';
      ctx.font = '6px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('DOOR', x, y - 18 + Math.round(pulse));
    }
    ctx.restore();
  }

  drawPortal(ctx, pt, time) {
    const x = Math.round(pt.x);
    const y = Math.round(pt.y);
    const pulse = Math.sin(time * 6 + x) * 3;
    ctx.save();
    // Stone rune frame
    ctx.fillStyle = '#12101a';
    ctx.fillRect(x - 26, y - 66, 52, 66);
    ctx.fillStyle = '#48425e';
    ctx.fillRect(x - 22, y - 62, 44, 62);
    // Swirling energy core
    ctx.fillStyle = pt.color;
    ctx.globalAlpha = 0.78;
    ctx.fillRect(x - 16, y - 54, 32, 50);
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.55;
    ctx.fillRect(x - Math.round(8 + pulse), y - Math.round(42 + pulse * 0.5), Math.round(16 + pulse * 2), 26);
    ctx.globalAlpha = 1;
    ctx.fillStyle = pt.color;
    ctx.font = '6px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(pt.label || 'PORTAL', x, y - 72 + Math.round(Math.sin(time * 4) * 2));
    ctx.restore();
  }

  // ==================== CORE DELVER 8.0 ENDGAME MECHANICS ====================
  drawBoostRing(ctx, ring, time) {
    const x = Math.round(ring.x);
    const y = Math.round(ring.y);
    const pulse = Math.sin(time * 7 + x) * 3;
    const rad = Math.round(28 + pulse);
    ctx.save();
    ctx.fillStyle = 'rgba(76, 232, 255, 0.16)';
    this.fillPixelCircle(ctx, x, y, rad + 10, 6);
    ctx.strokeStyle = ring.color || '#4ce8ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, Math.max(12, rad - 7), 0, Math.PI * 2);
    ctx.stroke();
    // Directional arrow showing exact launch vector!
    const ang = Math.atan2(ring.vy || -1, ring.vx || 0);
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = '#ffe066';
    ctx.fillRect(-10, -3, 14, 6);
    ctx.fillRect(2, -7, 5, 14);
    ctx.fillRect(7, -4, 4, 8);
    ctx.fillRect(11, -2, 3, 4);
    ctx.restore();
  }

  drawLaserGate(ctx, lg, time) {
    const x = Math.round(lg.x);
    const y0 = Math.round(lg.yTop);
    const y1 = Math.round(lg.yBot);
    const phase = ((time + (lg.offset || 0)) % (lg.period || 3.2)) / (lg.period || 3.2);
    const active = phase < 0.46;
    const warn = !active && phase > 0.84;
    ctx.save();
    // Top & bottom emitter pylons
    ctx.fillStyle = '#181a26';
    ctx.fillRect(x - 12, y0 - 4, 24, 14);
    ctx.fillRect(x - 12, y1 - 10, 24, 14);
    ctx.fillStyle = active ? '#ff4242' : warn ? '#ffe066' : '#58627a';
    ctx.fillRect(x - 8, y0, 16, 6);
    ctx.fillRect(x - 8, y1 - 6, 16, 6);
    if (active) {
      const flick = Math.floor(time * 26) % 2;
      ctx.fillStyle = 'rgba(255, 66, 66, 0.32)';
      ctx.fillRect(x - 10 - flick * 2, y0 + 8, 20 + flick * 4, Math.max(0, y1 - y0 - 16));
      ctx.fillStyle = lg.color || '#ff4d4d';
      ctx.fillRect(x - 4, y0 + 8, 8, Math.max(0, y1 - y0 - 16));
      ctx.fillStyle = '#fff5c8';
      ctx.fillRect(x - 1, y0 + 8, 2, Math.max(0, y1 - y0 - 16));
    } else if (warn) {
      if (Math.floor(time * 20) % 2 === 0) {
        ctx.fillStyle = 'rgba(255, 224, 102, 0.55)';
        ctx.fillRect(x - 1, y0 + 8, 2, Math.max(0, y1 - y0 - 16));
      }
    }
    ctx.restore();
  }

  drawShrine(ctx, sh, time) {
    const x = Math.round(sh.x);
    const y = Math.round(sh.y);
    const used = !!sh.used;
    const col = used ? '#5c667a' : (sh.color || '#ff9ef2');
    ctx.save();
    if (!used) {
      const pulse = Math.round(Math.sin(time * 4 + x) * 5);
      ctx.fillStyle = 'rgba(255, 158, 242, 0.20)';
      this.fillPixelCircle(ctx, x, y - 34, 48 + pulse, 6);
    }
    // Ornate stone pedestal
    ctx.fillStyle = '#141621';
    ctx.fillRect(x - 24, y - 16, 48, 16);
    ctx.fillRect(x - 14, y - 48, 28, 34);
    ctx.fillStyle = '#484f66';
    ctx.fillRect(x - 22, y - 14, 44, 12);
    ctx.fillRect(x - 12, y - 46, 24, 32);
    ctx.fillStyle = '#7580a1';
    ctx.fillRect(x - 20, y - 14, 40, 3);
    // Floating shrine crystal
    const cy = y - 58 + (used ? 0 : Math.round(Math.sin(time * 4.5 + x) * 5));
    ctx.fillStyle = col;
    ctx.fillRect(x - 10, cy - 4, 20, 8);
    ctx.fillRect(x - 5, cy - 12, 10, 24);
    if (!used) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 3, cy - 6, 6, 12);
      ctx.font = '6px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000';
      ctx.fillText('SHRINE', x + 1, cy - 17);
      ctx.fillStyle = '#fff0ff';
      ctx.fillText('SHRINE', x, cy - 18);
    }
    ctx.restore();
  }
}
