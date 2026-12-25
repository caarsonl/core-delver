import { T, TILE, WORLD_COLS, WORLD_ROWS, SURFACE_ROW, CORE_ROW, BIOMES, getBiomeAtDepth, yToDepthMeters } from './config.js';
import { drawPlayerFrame, drawEnemyFrame } from './sprites.js';

function lerpColor(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const ar = (pa >> 16) & 255, ag = (pa >> 8) & 255, ab = pa & 255;
  const br = (pb >> 16) & 255, bg = (pb >> 8) & 255, bb = pb & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r},${g},${bl})`;
}

export class GameRenderer {
  constructor() {
    this.motes = [];
    for (let i = 0; i < 42; i++) {
      this.motes.push({
        x: Math.random(),
        y: Math.random(),
        s: 1.5 + Math.random() * 2.5,
        sp: 0.015 + Math.random() * 0.035,
        ph: Math.random() * 6.28,
      });
    }
    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d');
  }

  render(ctx, viewW, viewH, cam, world, game, time) {
    const depthM = yToDepthMeters(cam.y + viewH * 0.4);
    const biome = getBiomeAtDepth(depthM);

    // 1. Sky / Cavern Parallax Background
    this.drawBackground(ctx, viewW, viewH, cam, biome, depthM, time);

    // 2. World Transform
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

    // Core Arena giant glowing background sphere
    if (r1 >= 144) {
      const cx = 42.5 * TILE;
      const cy = 154 * TILE;
      const pulse = 1 + Math.sin(time * 2.2) * 0.05;
      const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 420 * pulse);
      grad.addColorStop(0, 'rgba(255, 240, 165, 0.92)');
      grad.addColorStop(0.28, 'rgba(255, 145, 42, 0.58)');
      grad.addColorStop(0.65, 'rgba(180, 48, 12, 0.25)');
      grad.addColorStop(1, 'rgba(40, 10, 5, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, 420 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // Back-wall props (tent, headframe, sign, crystals, hanging lanterns)
    for (let i = 0; i < world.props.length; i++) {
      const p = world.props[i];
      if (p.x < cam.x - 160 || p.x > cam.x + visW + 160 || p.y < cam.y - 220 || p.y > cam.y + visH + 120) continue;
      this.drawProp(ctx, p, time);
    }

    // Tilemap
    this.drawTiles(ctx, world, c0, c1, r0, r1, time);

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

    // Earth Core Shard (after boss defeated!)
    if (game.coreShard && !game.coreShard.collected) {
      this.drawCoreShard(ctx, game.coreShard, time);
    }

    // Dynamic loot dropped by enemies/ores
    for (const d of game.drops) {
      this.drawDrop(ctx, d, time);
    }

    // Enemies
    for (const en of game.enemies) {
      if (en.dead && en.deathTimer <= 0) continue;
      if (en.x < cam.x - 160 || en.x > cam.x + visW + 160 || en.y < cam.y - 160 || en.y > cam.y + visH + 160) continue;
      this.drawEnemy(ctx, en, time);
    }

    // Active Player Attack FX (slash arcs, drill sparks)
    if (game.player.attackSwingTimer > 0) {
      this.drawAttackEffect(ctx, game.player);
    }

    // Boss Firebeam
    if (game.bossBeam && game.bossBeam.active) {
      this.drawBossBeam(ctx, game.bossBeam, time);
    }

    // Player dash afterimages
    for (const g of game.afterimages) {
      drawPlayerFrame(ctx, g.row, g.frame, g.x, g.y, 1.0, g.flip, g.alpha * 0.45, false);
    }

    // Player
    const pl = game.player;
    const blink = pl.invuln > 0 && Math.floor(time * 20) % 2 === 0;
    const hideClimbLadder = pl.animRow === 'climb';
    drawPlayerFrame(
      ctx,
      pl.animRow,
      pl.animFrame,
      pl.x,
      pl.y + pl.h / 2,
      1.04,
      pl.facing < 0,
      blink ? 0.45 : 1.0,
      pl.hitFlash > 0,
      pl.scaleX,
      pl.scaleY
    );
    void hideClimbLadder;

    // Projectiles (player & enemy)
    for (const pr of game.projectiles) {
      this.drawProjectile(ctx, pr, time);
    }

    // Shockwaves (boss/golem ground waves)
    for (const sw of game.shockwaves) {
      this.drawShockwave(ctx, sw, time);
    }

    // Particles & floating text
    game.particles.draw(ctx);

    ctx.restore();

    // 3. Ambient Underground Darkness + Headlamp Glow (smooth & warm, never pitch black!)
    if (biome.darkness > 0.01) {
      this.drawLighting(ctx, viewW, viewH, cam, world, game, biome, time);
    }

    // 4. Foreground atmospheric motes (spores / quartz sparkles / embers)
    this.drawMotes(ctx, viewW, viewH, biome, time);

    // 5. Subtle Mini Depth Gauge on right edge (compact, informative!)
    if (game.mode === 'playing') {
      this.drawDepthGauge(ctx, viewW, viewH, depthM, biome);
    }
  }

  drawBackground(ctx, w, h, cam, biome, depthM, time) {
    // Smooth color blend between biomes by depth
    let top = biome.bgTop;
    let bot = biome.bgBot;
    const nextIdx = BIOMES.findIndex((b) => b.id === biome.id) + 1;
    if (nextIdx < BIOMES.length) {
      const next = BIOMES[nextIdx];
      const span = 120;
      if (depthM > biome.maxDepth - span) {
        const t = Math.max(0, Math.min(1, (depthM - (biome.maxDepth - span)) / span));
        top = lerpColor(biome.bgTop, next.bgTop, t);
        bot = lerpColor(biome.bgBot, next.bgBot, t);
      }
    }

    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, top);
    g.addColorStop(1, bot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Surface sunlit sky elements
    const surfaceBottomScreen = (SURFACE_ROW * TILE - cam.y) * cam.zoom;
    if (surfaceBottomScreen > -80) {
      // Warm sun disk
      const sunX = w * 0.78 - cam.x * 0.04;
      const sunY = Math.min(surfaceBottomScreen - 130, h * 0.22);
      const sg = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 130);
      sg.addColorStop(0, 'rgba(255, 250, 210, 0.95)');
      sg.addColorStop(0.35, 'rgba(255, 224, 130, 0.4)');
      sg.addColorStop(1, 'rgba(255, 224, 130, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 130, 0, Math.PI * 2);
      ctx.fill();

      // Soft clouds
      ctx.fillStyle = 'rgba(255, 252, 244, 0.65)';
      for (let i = 0; i < 6; i++) {
        const cx = ((i * 290 + time * (10 + (i % 3) * 4) - cam.x * 0.08) % (w + 260)) - 130;
        const cy = 65 + (i % 3) * 46;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 58, 18, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 28, cy - 12, 34, 16, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - 26, cy - 8, 28, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Distant parallax mountains
      ctx.fillStyle = '#5c8a9e';
      ctx.beginPath();
      ctx.moveTo(0, surfaceBottomScreen + 24);
      for (let x = 0; x <= w + 60; x += 60) {
        const wx = x + cam.x * 0.14;
        const mh = 80 + Math.sin(wx * 0.0045) * 44 + Math.cos(wx * 0.011) * 20;
        ctx.lineTo(x, surfaceBottomScreen - mh + 18);
      }
      ctx.lineTo(w, surfaceBottomScreen + 24);
      ctx.closePath();
      ctx.fill();

      // Nearer grassy rolling hills
      ctx.fillStyle = '#4f8558';
      ctx.beginPath();
      ctx.moveTo(0, surfaceBottomScreen + 24);
      for (let x = 0; x <= w + 48; x += 48) {
        const wx = x + cam.x * 0.25;
        const hh = 34 + Math.sin(wx * 0.009 + 1.4) * 22;
        ctx.lineTo(x, surfaceBottomScreen - hh + 16);
      }
      ctx.lineTo(w, surfaceBottomScreen + 24);
      ctx.closePath();
      ctx.fill();

      // Solid subterranean cavern back-wall below the grass line so carved shafts look truly underground!
      const ugY = Math.max(0, surfaceBottomScreen + 4);
      const ugGrad = ctx.createLinearGradient(0, ugY, 0, Math.max(h, ugY + 320));
      ugGrad.addColorStop(0, '#2c1e15');
      ugGrad.addColorStop(0.5, '#211610');
      ugGrad.addColorStop(1, '#19110d');
      ctx.fillStyle = ugGrad;
      ctx.fillRect(0, ugY, w, h - ugY + 20);
    } else {
      // Underground parallax rock strata ridges
      ctx.fillStyle = biome.id === 'crystal'
        ? 'rgba(40, 108, 140, 0.2)'
        : biome.id === 'mantle' || biome.id === 'core'
          ? 'rgba(130, 38, 16, 0.22)'
          : 'rgba(16, 12, 10, 0.26)';
      for (let layer = 0; layer < 2; layer++) {
        const offY = (-cam.y * (0.12 + layer * 0.1)) % 220;
        for (let x = -40; x < w + 80; x += 110) {
          const sx = x - ((cam.x * (0.15 + layer * 0.1)) % 110);
          ctx.beginPath();
          ctx.moveTo(sx, offY + 60);
          ctx.lineTo(sx + 55, offY - 10 + layer * 20);
          ctx.lineTo(sx + 110, offY + 80);
          ctx.lineTo(sx + 110, h);
          ctx.lineTo(sx, h);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }

  drawTiles(ctx, world, c0, c1, r0, r1, time) {
    const { tiles, cols } = world;
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const t = tiles[r * cols + c];
        if (t === T.AIR) continue;
        const x = c * TILE;
        const y = r * TILE;
        const hash = (c * 73 + r * 37) & 255;

        switch (t) {
          case T.DIRT:
            ctx.fillStyle = '#6f482c';
            ctx.fillRect(x, y, TILE, TILE);
            ctx.fillStyle = 'rgba(0,0,0,0.14)';
            ctx.fillRect(x + (hash % 24), y + ((hash * 3) % 28), 10, 6);
            ctx.fillStyle = 'rgba(255,215,165,0.09)';
            ctx.fillRect(x + ((hash * 5) % 26), y + ((hash * 7) % 24), 8, 5);
            break;

          case T.GRASS:
            ctx.fillStyle = '#6d472b';
            ctx.fillRect(x, y, TILE, TILE);
            ctx.fillStyle = '#4e9e45';
            ctx.fillRect(x, y, TILE, 13);
            ctx.fillStyle = '#74c654';
            ctx.fillRect(x, y, TILE, 6);
            // Small grass tufts
            if (hash % 3 === 0) {
              ctx.fillStyle = '#7dd45b';
              ctx.fillRect(x + 8, y - 4, 4, 5);
              ctx.fillRect(x + 14, y - 6, 3, 7);
            }
            break;

          case T.STONE:
            ctx.fillStyle = '#4b4c56';
            ctx.fillRect(x, y, TILE, TILE);
            ctx.fillStyle = 'rgba(255,255,255,0.06)';
            ctx.fillRect(x + 2, y + 2, TILE - 4, 7);
            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.fillRect(x, y + TILE - 6, TILE, 6);
            if (hash % 4 === 0) {
              ctx.strokeStyle = 'rgba(20,20,26,0.35)';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(x + 10, y + 14);
              ctx.lineTo(x + 26, y + 26);
              ctx.lineTo(x + 36, y + 22);
              ctx.stroke();
            }
            break;

          case T.BRICK:
            ctx.fillStyle = '#5a4e46';
            ctx.fillRect(x, y, TILE, TILE);
            ctx.strokeStyle = 'rgba(22,18,16,0.48)';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE / 2 - 1);
            ctx.strokeRect(x + 1, y + TILE / 2, TILE / 2, TILE / 2 - 1);
            ctx.strokeRect(x + TILE / 2, y + TILE / 2, TILE / 2 - 1, TILE / 2 - 1);
            break;

          case T.CRYSTAL_ROCK:
            ctx.fillStyle = '#2d3f54';
            ctx.fillRect(x, y, TILE, TILE);
            ctx.fillStyle = 'rgba(105, 222, 255, 0.14)';
            ctx.fillRect(x + 2, y + 2, TILE - 4, 8);
            if (hash % 5 === 0) {
              ctx.fillStyle = '#5ad2f5';
              ctx.beginPath();
              ctx.moveTo(x + 12, y + 22);
              ctx.lineTo(x + 18, y + 8);
              ctx.lineTo(x + 24, y + 24);
              ctx.fill();
            }
            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.fillRect(x, y + TILE - 5, TILE, 5);
            break;

          case T.BASALT:
            ctx.fillStyle = '#2e2426';
            ctx.fillRect(x, y, TILE, TILE);
            ctx.fillStyle = 'rgba(255, 118, 42, 0.12)';
            if (hash % 3 === 0) {
              ctx.fillRect(x + 6, y + 20, TILE - 14, 3);
            }
            ctx.fillStyle = 'rgba(0,0,0,0.32)';
            ctx.fillRect(x, y + TILE - 6, TILE, 6);
            break;

          case T.OBSIDIAN:
            ctx.fillStyle = '#1b1a23';
            ctx.fillRect(x, y, TILE, TILE);
            ctx.fillStyle = 'rgba(155, 145, 195, 0.12)';
            ctx.fillRect(x + 3, y + 3, TILE - 6, 5);
            ctx.strokeStyle = 'rgba(0,0,0,0.45)';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
            break;

          case T.CORE_STONE:
            ctx.fillStyle = '#3b201b';
            ctx.fillRect(x, y, TILE, TILE);
            ctx.fillStyle = 'rgba(255, 148, 48, 0.2)';
            ctx.fillRect(x + 2, y + 2, TILE - 4, 4);
            if (hash % 4 === 0) {
              ctx.fillStyle = `rgba(255, 160, 40, ${0.28 + Math.sin(time * 2.5 + hash) * 0.14})`;
              ctx.fillRect(x + 10, y + 18, 24, 3);
            }
            break;

          case T.BREAK_DIRT:
            ctx.fillStyle = '#8b5c34';
            ctx.fillRect(x, y, TILE, TILE);
            ctx.strokeStyle = '#3c210e';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
            ctx.beginPath();
            ctx.moveTo(x + 8, y + 8);
            ctx.lineTo(x + 24, y + 26);
            ctx.lineTo(x + 40, y + 14);
            ctx.moveTo(x + 24, y + 26);
            ctx.lineTo(x + 16, y + 40);
            ctx.stroke();
            break;

          case T.BREAK_ROCK:
            ctx.fillStyle = '#5e768c';
            ctx.fillRect(x, y, TILE, TILE);
            ctx.strokeStyle = '#1f2e3c';
            ctx.lineWidth = 2.5;
            ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
            ctx.strokeStyle = '#9fe7ff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x + 10, y + 10);
            ctx.lineTo(x + 25, y + 24);
            ctx.lineTo(x + 36, y + 38);
            ctx.moveTo(x + 25, y + 24);
            ctx.lineTo(x + 38, y + 12);
            ctx.stroke();
            break;

          case T.GOLD_ORE:
            ctx.fillStyle = '#514d55';
            ctx.fillRect(x, y, TILE, TILE);
            ctx.fillStyle = '#f5bd42';
            ctx.fillRect(x + 8, y + 9, 10, 9);
            ctx.fillRect(x + 26, y + 14, 12, 10);
            ctx.fillRect(x + 14, y + 28, 13, 9);
            ctx.fillStyle = '#fff0a6';
            ctx.fillRect(x + 10, y + 11, 4, 3);
            ctx.fillRect(x + 28, y + 16, 4, 3);
            ctx.strokeStyle = 'rgba(0,0,0,0.4)';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
            break;

          case T.GEM_ORE:
            ctx.fillStyle = '#33465c';
            ctx.fillRect(x, y, TILE, TILE);
            ctx.fillStyle = '#4ad7f7';
            const glow = 0.65 + Math.sin(time * 4 + hash) * 0.25;
            ctx.globalAlpha = glow;
            ctx.beginPath();
            ctx.moveTo(x + 14, y + 8);
            ctx.lineTo(x + 24, y + 20);
            ctx.lineTo(x + 14, y + 32);
            ctx.lineTo(x + 6, y + 20);
            ctx.closePath();
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(x + 34, y + 14);
            ctx.lineTo(x + 42, y + 26);
            ctx.lineTo(x + 34, y + 38);
            ctx.lineTo(x + 26, y + 26);
            ctx.closePath();
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.strokeStyle = 'rgba(0,0,0,0.4)';
            ctx.lineWidth = 2;
            ctx.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
            break;

          case T.WOOD_PLAT:
            ctx.fillStyle = '#8d5b32';
            ctx.fillRect(x, y, TILE, 14);
            ctx.fillStyle = '#b67d46';
            ctx.fillRect(x, y, TILE, 5);
            ctx.fillStyle = '#4e2f16';
            ctx.fillRect(x, y + 11, TILE, 3);
            ctx.fillRect(x + 4, y + 3, 3, 6);
            ctx.fillRect(x + TILE - 7, y + 3, 3, 6);
            break;

          case T.LADDER:
            ctx.fillStyle = '#5c371c';
            ctx.fillRect(x + 9, y, 6, TILE);
            ctx.fillRect(x + TILE - 15, y, 6, TILE);
            ctx.fillStyle = '#b57b42';
            ctx.fillRect(x + 11, y, 2, TILE);
            ctx.fillRect(x + TILE - 13, y, 2, TILE);
            for (let ry = 6; ry < TILE; ry += 14) {
              ctx.fillStyle = '#c88c4f';
              ctx.fillRect(x + 9, y + ry, TILE - 18, 6);
              ctx.fillStyle = '#6c4120';
              ctx.fillRect(x + 9, y + ry + 4, TILE - 18, 2);
            }
            break;

          case T.SPIKE:
            ctx.fillStyle = '#9ea8b8';
            for (let i = 0; i < 3; i++) {
              const sx = x + i * 16;
              ctx.beginPath();
              ctx.moveTo(sx + 1, y + TILE);
              ctx.lineTo(sx + 8, y + 14);
              ctx.lineTo(sx + 15, y + TILE);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = '#e5edf6';
              ctx.beginPath();
              ctx.moveTo(sx + 8, y + 14);
              ctx.lineTo(sx + 11, y + TILE);
              ctx.lineTo(sx + 8, y + TILE);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = '#9ea8b8';
            }
            break;

          case T.LAVA: {
            const wave = Math.sin(time * 3.5 + c * 0.9) * 3;
            ctx.fillStyle = '#d93814';
            ctx.fillRect(x, y + 6 + wave, TILE, TILE - 6);
            ctx.fillStyle = '#ff7d1c';
            ctx.fillRect(x, y + 6 + wave, TILE, 12);
            ctx.fillStyle = '#ffe066';
            ctx.fillRect(x + 4, y + 7 + wave, TILE - 8, 4);
            break;
          }
        }
      }
    }
  }

  drawProp(ctx, p, time) {
    ctx.save();
    if (p.kind === 'tent') {
      // Expedition canvas tent
      ctx.fillStyle = '#d6b67d';
      ctx.beginPath();
      ctx.moveTo(p.x - 52, p.y);
      ctx.lineTo(p.x, p.y - 68);
      ctx.lineTo(p.x + 52, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#9a5f2b';
      ctx.beginPath();
      ctx.moveTo(p.x - 16, p.y);
      ctx.lineTo(p.x, p.y - 44);
      ctx.lineTo(p.x + 16, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#683f1c';
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (p.kind === 'headframe') {
      // Wooden mine shaft headframe with pulley wheel
      ctx.strokeStyle = '#6e4523';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(p.x - 42, p.y);
      ctx.lineTo(p.x - 18, p.y - 108);
      ctx.lineTo(p.x + 18, p.y - 108);
      ctx.lineTo(p.x + 42, p.y);
      ctx.moveTo(p.x - 32, p.y - 48);
      ctx.lineTo(p.x + 32, p.y - 48);
      ctx.stroke();
      ctx.strokeStyle = '#2d2d34';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 96, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#e89d2f';
      ctx.fillRect(p.x - 4, p.y - 100, 8, 8);
    } else if (p.kind === 'sign_down') {
      ctx.fillStyle = '#6e4523';
      ctx.fillRect(p.x - 4, p.y - 44, 8, 44);
      ctx.fillStyle = '#b98247';
      ctx.fillRect(p.x - 24, p.y - 46, 52, 22);
      ctx.fillStyle = '#2a1808';
      ctx.font = '800 12px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('MINE ↓', p.x + 2, p.y - 31);
    } else if (p.kind === 'lantern') {
      const sway = Math.sin(time * 2.1 + p.x * 0.05) * 3;
      const gx = p.x + sway;
      const gy = p.y - 26;
      const gr = ctx.createRadialGradient(gx, gy, 3, gx, gy, 68);
      gr.addColorStop(0, 'rgba(255, 220, 125, 0.52)');
      gr.addColorStop(1, 'rgba(255, 175, 55, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(gx, gy, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#40342e';
      ctx.fillRect(gx - 2, p.y - 44, 4, 14);
      ctx.fillStyle = '#ffd666';
      ctx.fillRect(gx - 6, gy - 6, 12, 14);
      ctx.strokeStyle = '#33251d';
      ctx.lineWidth = 2;
      ctx.strokeRect(gx - 6, gy - 6, 12, 14);
    } else if (p.kind === 'crystal_lg') {
      const pulse = 0.72 + Math.sin(time * 2.5 + p.x) * 0.22;
      const gr = ctx.createRadialGradient(p.x, p.y - 24, 4, p.x, p.y - 24, 72);
      gr.addColorStop(0, `rgba(78, 214, 255, ${0.42 * pulse})`);
      gr.addColorStop(1, 'rgba(40, 160, 220, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 24, 72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#42c4ed';
      ctx.beginPath();
      ctx.moveTo(p.x - 16, p.y);
      ctx.lineTo(p.x - 6, p.y - 48);
      ctx.lineTo(p.x + 6, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#8ef0ff';
      ctx.beginPath();
      ctx.moveTo(p.x + 2, p.y);
      ctx.lineTo(p.x + 14, p.y - 36);
      ctx.lineTo(p.x + 22, p.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawCheckpoint(ctx, cp, time) {
    ctx.save();
    ctx.fillStyle = '#45352d';
    ctx.fillRect(cp.x - 5, cp.y - 54, 10, 54);
    ctx.fillRect(cp.x - 16, cp.y - 8, 32, 8);
    if (cp.active) {
      const pulse = 1 + Math.sin(time * 4) * 0.12;
      const gr = ctx.createRadialGradient(cp.x, cp.y - 54, 4, cp.x, cp.y - 54, 62 * pulse);
      gr.addColorStop(0, 'rgba(255, 224, 110, 0.72)');
      gr.addColorStop(0.5, 'rgba(242, 165, 55, 0.25)');
      gr.addColorStop(1, 'rgba(242, 165, 55, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(cp.x, cp.y - 54, 62 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff0a0';
    } else {
      ctx.fillStyle = '#6e7280';
    }
    ctx.beginPath();
    ctx.arc(cp.x, cp.y - 54, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2d231c';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Little flag label when active
    if (cp.active) {
      ctx.font = '800 10px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe599';
      ctx.fillText('CHECKPOINT', cp.x, cp.y - 72);
    }
    ctx.restore();
  }

  drawAnvil(ctx, an, time) {
    ctx.save();
    ctx.fillStyle = '#3c3e49';
    ctx.fillRect(an.x - 18, an.y - 12, 36, 12);
    ctx.fillStyle = '#5c606f';
    ctx.fillRect(an.x - 10, an.y - 24, 20, 12);
    ctx.fillStyle = '#8b91a3';
    ctx.beginPath();
    ctx.moveTo(an.x - 24, an.y - 24);
    ctx.lineTo(an.x + 22, an.y - 24);
    ctx.lineTo(an.x + 28, an.y - 34);
    ctx.lineTo(an.x - 18, an.y - 34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1f2027';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Soft glowing beacon
    const y = an.y - 48 + Math.sin(time * 3) * 3;
    ctx.fillStyle = '#f2b244';
    ctx.font = '800 11px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('UPGRADE', an.x, y);
    ctx.restore();
  }

  drawChest(ctx, ch, time) {
    ctx.save();
    const x = ch.x, y = ch.y;
    if (!ch.opened) {
      const gr = ctx.createRadialGradient(x, y - 16, 4, x, y - 16, 44);
      gr.addColorStop(0, 'rgba(255, 212, 92, 0.45)');
      gr.addColorStop(1, 'rgba(255, 190, 50, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(x, y - 16, 44, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = ch.opened ? '#57361c' : '#8a5223';
    ctx.fillRect(x - 20, y - 22, 40, 22);
    ctx.fillStyle = ch.opened ? '#3d2410' : '#b8722d';
    ctx.fillRect(x - 21, ch.opened ? y - 36 : y - 30, 42, ch.opened ? 10 : 12);
    // Brass straps
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(x - 12, y - 28, 4, 28);
    ctx.fillRect(x + 8, y - 28, 4, 28);
    ctx.fillRect(x - 4, y - 18, 8, 8);
    ctx.strokeStyle = '#251709';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 20, y - 28, 40, 28);
    if (!ch.opened) {
      ctx.fillStyle = '#ffe58f';
      ctx.font = '800 11px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★ CHEST', x, y - 40 + Math.sin(time * 3.5) * 2.5);
    }
    ctx.restore();
  }

  drawItem(ctx, it, time) {
    const by = it.y + Math.sin(time * 3.4 + it.bob) * 5;
    ctx.save();
    if (it.kind === 'gold') {
      ctx.fillStyle = '#f4b93b';
      ctx.beginPath();
      ctx.arc(it.x, by, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff0a6';
      ctx.beginPath();
      ctx.arc(it.x - 2, by - 2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8b5108';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (it.kind === 'gem') {
      const gr = ctx.createRadialGradient(it.x, by, 2, it.x, by, 22);
      gr.addColorStop(0, 'rgba(92, 232, 255, 0.55)');
      gr.addColorStop(1, 'rgba(92, 232, 255, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(it.x, by, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38c6f4';
      ctx.beginPath();
      ctx.moveTo(it.x, by - 11);
      ctx.lineTo(it.x + 9, by);
      ctx.lineTo(it.x, by + 11);
      ctx.lineTo(it.x - 9, by);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c5f8ff';
      ctx.beginPath();
      ctx.moveTo(it.x, by - 8);
      ctx.lineTo(it.x + 4, by - 1);
      ctx.lineTo(it.x, by + 2);
      ctx.lineTo(it.x - 4, by - 1);
      ctx.closePath();
      ctx.fill();
    } else if (it.kind === 'heart') {
      ctx.fillStyle = '#ec4b53';
      ctx.beginPath();
      ctx.arc(it.x - 4.5, by - 2, 5.5, 0, Math.PI * 2);
      ctx.arc(it.x + 4.5, by - 2, 5.5, 0, Math.PI * 2);
      ctx.moveTo(it.x - 10, by);
      ctx.lineTo(it.x, by + 11);
      ctx.lineTo(it.x + 10, by);
      ctx.fill();
      ctx.fillStyle = '#ffb5b8';
      ctx.beginPath();
      ctx.arc(it.x - 5, by - 3.5, 2, 0, Math.PI * 2);
      ctx.fill();
    } else if (it.kind === 'relic') {
      const pulse = 1 + Math.sin(time * 4) * 0.14;
      const gr = ctx.createRadialGradient(it.x, by, 3, it.x, by, 34 * pulse);
      gr.addColorStop(0, 'rgba(255, 214, 102, 0.8)');
      gr.addColorStop(1, 'rgba(255, 160, 42, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(it.x, by, 34 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f5a93b';
      ctx.strokeStyle = '#fff3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = i * (Math.PI / 4) + time * 0.7;
        const rad = i % 2 === 0 ? 14 : 6.5;
        const px = it.x + Math.cos(a) * rad;
        const py = by + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCoreShard(ctx, shard, time) {
    const by = shard.y + Math.sin(time * 3) * 8;
    ctx.save();
    const gr = ctx.createRadialGradient(shard.x, by, 6, shard.x, by, 84);
    gr.addColorStop(0, 'rgba(255, 250, 195, 0.95)');
    gr.addColorStop(0.4, 'rgba(255, 180, 48, 0.55)');
    gr.addColorStop(1, 'rgba(255, 120, 20, 0)');
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.arc(shard.x, by, 84, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe57a';
    ctx.strokeStyle = '#fff9d9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(shard.x, by - 26);
    ctx.lineTo(shard.x + 18, by);
    ctx.lineTo(shard.x, by + 26);
    ctx.lineTo(shard.x - 18, by);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.font = '800 13px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff6c8';
    ctx.fillText('EARTH CORE SHARD', shard.x, by - 36);
    ctx.restore();
  }

  drawDrop(ctx, d, time) {
    this.drawItem(ctx, { kind: d.kind, x: d.x, y: d.y, bob: 0 }, time);
  }

  drawEnemy(ctx, en, time) {
    const isBat = en.kind === 'bat';
    let scale = 0.58;
    if (en.kind === 'bat') scale = 0.5;
    else if (en.kind === 'mole') scale = 0.54;
    else if (en.kind === 'crystal') scale = 0.72;
    else if (en.kind === 'slime') scale = 0.56;
    else if (en.kind === 'salamander') scale = 0.56;
    else if (en.kind === 'core_golem') scale = 1.18;

    const alpha = en.dead ? Math.max(0, en.deathTimer / 0.55) : 1;
    drawEnemyFrame(
      ctx,
      en.kind,
      en.animFrame,
      en.x,
      isBat ? en.y : en.y,
      scale,
      en.facing < 0,
      en.hitFlash > 0,
      isBat,
      alpha
    );

    // Compact health bar above wounded non-boss enemies
    if (!en.dead && !en.boss && en.hp < en.maxHp) {
      const bw = 38;
      const bh = 5;
      const bx = en.x - bw / 2;
      const by = isBat ? en.y - 32 : en.y - en.h - 14;
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = '#e5534b';
      ctx.fillRect(bx, by, bw * Math.max(0, en.hp / en.maxHp), bh);
    }
    void time;
  }

  drawAttackEffect(ctx, pl) {
    const t = pl.attackSwingTimer / pl.attackSwingDur;
    ctx.save();
    ctx.translate(pl.x + pl.facing * 26, pl.y - 4);
    ctx.scale(pl.facing, 1);
    if (pl.equippedWeapon === 'drill') {
      // Spinning golden drill sparks cone
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = '#ffd159';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(36, 0);
      ctx.lineTo(0, 10);
      ctx.closePath();
      ctx.fill();
    } else {
      // Clean sweeping arc slash
      const col = pl.equippedWeapon === 'blade' ? '#58ddff' : pl.equippedWeapon === 'cannon' ? '#ff8b3d' : '#f4e6cf';
      ctx.globalAlpha = t * 0.85;
      ctx.strokeStyle = col;
      ctx.lineWidth = pl.equippedWeapon === 'blade' ? 9 : 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      const rad = pl.equippedWeapon === 'blade' ? 54 : 38;
      ctx.arc(-6, 0, rad, -1.1 + (1 - t) * 0.5, 0.9 + (1 - t) * 0.35);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawProjectile(ctx, pr, time) {
    ctx.save();
    if (pr.kind === 'bomb') {
      const gr = ctx.createRadialGradient(pr.x, pr.y, 2, pr.x, pr.y, 22);
      gr.addColorStop(0, 'rgba(255, 196, 68, 0.9)');
      gr.addColorStop(1, 'rgba(255, 70, 20, 0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff6b1f';
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe680';
      ctx.beginPath();
      ctx.arc(pr.x - 2, pr.y - 2, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (pr.kind === 'wave') {
      ctx.translate(pr.x, pr.y);
      ctx.scale(pr.vx >= 0 ? 1 : -1, 1);
      ctx.strokeStyle = '#6feaff';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-10, 0, 24, -0.95, 0.95);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else if (pr.kind === 'enemy_fire') {
      ctx.fillStyle = '#ff6d1f';
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.r + 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe875';
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = pr.color || '#7be8ff';
      ctx.beginPath();
      ctx.ellipse(pr.x, pr.y, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(pr.x, pr.y, 5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    void time;
  }

  drawShockwave(ctx, sw, time) {
    ctx.save();
    ctx.fillStyle = sw.color || '#ff8828';
    ctx.beginPath();
    ctx.moveTo(sw.x - 16, sw.y);
    ctx.lineTo(sw.x, sw.y - sw.h);
    ctx.lineTo(sw.x + 16, sw.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff0a0';
    ctx.beginPath();
    ctx.moveTo(sw.x - 7, sw.y);
    ctx.lineTo(sw.x, sw.y - sw.h * 0.65);
    ctx.lineTo(sw.x + 7, sw.y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    void time;
  }

  drawBossBeam(ctx, beam, time) {
    ctx.save();
    const h = 22 + Math.sin(time * 40) * 5;
    const x0 = beam.dir > 0 ? beam.x : beam.x - beam.len;
    const gr = ctx.createLinearGradient(0, beam.y - h, 0, beam.y + h);
    gr.addColorStop(0, 'rgba(255, 110, 20, 0)');
    gr.addColorStop(0.3, 'rgba(255, 130, 35, 0.92)');
    gr.addColorStop(0.5, 'rgba(255, 250, 200, 1)');
    gr.addColorStop(0.7, 'rgba(255, 130, 35, 0.92)');
    gr.addColorStop(1, 'rgba(255, 110, 20, 0)');
    ctx.fillStyle = gr;
    ctx.fillRect(x0, beam.y - h, beam.len, h * 2);
    ctx.restore();
  }

  drawLighting(ctx, w, h, cam, world, game, biome, time) {
    // Low-res offscreen lightmap for buttery 60fps performance even on iPhones/iPads
    const lw = Math.max(160, Math.floor(w / 4));
    const lh = Math.max(90, Math.floor(h / 4));
    if (this.lightCanvas.width !== lw || this.lightCanvas.height !== lh) {
      this.lightCanvas.width = lw;
      this.lightCanvas.height = lh;
    }
    const lc = this.lightCtx;
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(0, 0, lw, lh);
    lc.fillStyle = `rgba(12, 14, 22, ${biome.darkness})`;
    lc.fillRect(0, 0, lw, lh);

    lc.globalCompositeOperation = 'destination-out';
    const toLightX = (wx) => ((wx - cam.x) * cam.zoom) / 4;
    const toLightY = (wy) => ((wy - cam.y) * cam.zoom) / 4;

    const punch = (wx, wy, radWorld) => {
      const lx = toLightX(wx);
      const ly = toLightY(wy);
      const lr = (radWorld * cam.zoom) / 4;
      if (lx < -lr || lx > lw + lr || ly < -lr || ly > lh + lr) return;
      const g = lc.createRadialGradient(lx, ly, lr * 0.12, lx, ly, lr);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.beginPath();
      lc.arc(lx, ly, lr, 0, Math.PI * 2);
      lc.fill();
    };

    // Player headlamp glow (upgradable!)
    const lampLevel = game.upgrades.lamp || 0;
    const lampRadius = 250 + lampLevel * 65 + Math.sin(time * 5) * 4;
    punch(game.player.x + game.player.facing * 26, game.player.y - 10, lampRadius);

    // Checkpoints, lanterns, large crystals, chests, core arena glow
    for (const cp of world.checkpoints) {
      if (cp.active) punch(cp.x, cp.y - 44, 190);
    }
    for (const p of world.props) {
      if (p.kind === 'lantern') punch(p.x, p.y - 26, 155);
      else if (p.kind === 'crystal_lg') punch(p.x, p.y - 24, 165);
    }
    for (const ch of world.chests) {
      if (!ch.opened) punch(ch.x, ch.y - 18, 120);
    }
    if (biome.id === 'core') {
      punch(42.5 * TILE, 154 * TILE, 650);
    }

    ctx.drawImage(this.lightCanvas, 0, 0, w, h);
  }

  drawMotes(ctx, w, h, biome, time) {
    ctx.fillStyle = biome.moteColor;
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      const x = ((m.x * w + Math.sin(time * 0.7 + m.ph) * 26) + w) % w;
      const dir = biome.id === 'mantle' || biome.id === 'core' ? -1 : 1;
      const y = ((m.y * h + dir * time * m.sp * h) % h + h) % h;
      ctx.beginPath();
      ctx.arc(x, y, m.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawDepthGauge(ctx, w, h, depthM, biome) {
    if (w < 460) return; // keep narrow phone portraits super clean
    const gx = w - 20;
    const gy0 = Math.max(96, h * 0.22);
    const gh = Math.min(240, h * 0.44);
    ctx.save();
    ctx.fillStyle = 'rgba(16, 18, 25, 0.65)';
    ctx.strokeStyle = 'rgba(224, 160, 74, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(gx - 5, gy0, 10, gh, 5);
    ctx.fill();
    ctx.stroke();

    // Colored strata segments
    const segColors = ['#5fa8d3', '#a67546', '#4ec4e8', '#e05d28', '#ffae33'];
    const segH = gh / 5;
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = segColors[i];
      ctx.globalAlpha = 0.55;
      ctx.fillRect(gx - 3, gy0 + i * segH + 1, 6, segH - 2);
    }
    ctx.globalAlpha = 1;
    const py = gy0 + Math.max(0, Math.min(1, depthM / 3000)) * gh;
    ctx.fillStyle = '#fff5d0';
    ctx.strokeStyle = '#68360b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(gx, py, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    void biome;
  }
}
