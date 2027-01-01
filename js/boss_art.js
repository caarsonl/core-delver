// Core Delver 7.5 — Ultimate Final Boss 4-Stage Procedural Pixel-Art Models!
// Stage I:   OBSIDIAN TITAN      (Grounded Colossal Magma Colossus)
// Stage II:  DYNAMO WYRM         (Levitating Electric-Cyan & Gold Magnetic Dragon)
// Stage III: CINDER SERAPH       (Radiant 6-Winged Volcanic Phoenix Seraphim)
// Stage IV:  ASTRAL SINGULARITY  (Cosmic Starlight Core Eye & Orbiting Rune Rings)

function px(ctx, x, y, w, h, col) {
  ctx.fillStyle = col;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function pixelCircle(ctx, cx, cy, r, col, step = 4) {
  ctx.fillStyle = col;
  const rr = r * r;
  for (let y = -r; y <= r; y += step) {
    const half = Math.floor(Math.sqrt(Math.max(0, rr - y * y)) / step) * step;
    if (half > 0) ctx.fillRect(Math.round(cx - half), Math.round(cy + y), half * 2, step);
  }
}

export function drawUltimateBoss(ctx, en, time, alpha = 1, player = null) {
  const phase = en.phase || 1;
  const flash = en.hitFlash > 0;
  const flip = en.facing < 0;
  const x = Math.round(en.x);
  const y = Math.round(en.y);

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  // Dramatic metamorphosis cocoon during stage transition!
  if (en.state === 'transform' && !en.dead) {
    drawTransformCocoon(ctx, x, en.fly ? y : y - en.h / 2, phase, time, en.stateTimer || 0);
  }

  ctx.translate(x, y);
  if (flip && phase !== 4) ctx.scale(-1, 1);

  if (phase === 1) {
    drawObsidianTitan(ctx, en, time, flash);
  } else if (phase === 2) {
    drawDynamoWyrm(ctx, en, time, flash);
  } else if (phase === 3) {
    drawCinderSeraph(ctx, en, time, flash);
  } else {
    drawAstralSingularity(ctx, en, time, flash, player);
  }

  ctx.restore();
}

function drawTransformCocoon(ctx, cx, cy, phase, time, timer) {
  const col =
    phase === 2 ? '#4ce8ff' :
    phase === 3 ? '#ff5268' :
    phase === 4 ? '#ca9eff' : '#ffae33';
  const pulse = Math.sin(time * 26) * 10;
  const rad = Math.round(68 + (1.35 - Math.min(1.35, timer)) * 42 + pulse);
  ctx.save();
  pixelCircle(ctx, cx, cy, rad + 14, `${col}26`, 6);
  pixelCircle(ctx, cx, cy, Math.max(16, rad - 10), `${col}44`, 6);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(cx - rad / 2, cy - rad / 2, rad, rad);
  for (let i = 0; i < 8; i++) {
    const a = time * 6.5 + (i * Math.PI) / 4;
    const ox = Math.round(cx + Math.cos(a) * (rad * 0.72));
    const oy = Math.round(cy + Math.sin(a) * (rad * 0.72));
    px(ctx, ox - 5, oy - 5, 10, 10, i % 2 === 0 ? '#ffffff' : col);
  }
  ctx.restore();
}

// ==================== STAGE I: OBSIDIAN TITAN (Grounded Magma Colossus) ====================
// Origin (0,0) = bottom-center feet on arena floor!
function drawObsidianTitan(ctx, en, time, flash) {
  const walk = Math.abs(en.vx || 0) > 10 ? Math.sin(time * 9) : 0;
  const breath = Math.round(Math.sin(time * 3.6) * 2.5);
  const slamWind = en.state === 'windup_slam';
  const slamHit = en.state === 'slam';
  const charging = en.state === 'charge' || en.state === 'windup_charge';

  const outline = '#12080a';
  const stone = flash ? '#fff6dc' : '#352229';
  const stoneHi = flash ? '#ffffff' : '#573a44';
  const stoneDk = flash ? '#e8dcc0' : '#1f1217';
  const magma = flash ? '#ffffff' : '#ff6a1c';
  const gold = flash ? '#ffffff' : '#ffe066';

  // Ambient furnace aura
  pixelCircle(ctx, 0, -64, 62 + Math.round(Math.sin(time * 5) * 4), 'rgba(255, 118, 32, 0.16)', 6);

  // Heavy stomping legs & molten greaves
  const lLegY = walk > 0.2 ? -6 : 0;
  const rLegY = walk < -0.2 ? -6 : 0;
  px(ctx, -36, -34 + lLegY, 26, 34 - lLegY, outline);
  px(ctx, -32, -30 + lLegY, 18, 28 - lLegY, stone);
  px(ctx, -28, -22 + lLegY, 10, 8, magma);
  px(ctx, -38, -8 + lLegY, 28, 8, stoneDk);

  px(ctx, 10, -34 + rLegY, 26, 34 - rLegY, outline);
  px(ctx, 14, -30 + rLegY, 18, 28 - rLegY, stone);
  px(ctx, 18, -22 + rLegY, 10, 8, magma);
  px(ctx, 10, -8 + rLegY, 28, 8, stoneDk);

  // Back shoulder spikes & obsidian mantle
  const bodyY = (slamHit ? 10 : slamWind ? -8 : 0) + breath;
  px(ctx, -46, -98 + bodyY, 92, 68, outline);
  px(ctx, -42, -94 + bodyY, 84, 60, stone);
  px(ctx, -38, -94 + bodyY, 76, 12, stoneHi);

  // Giant spiked pauldrons
  px(ctx, -58, -104 + bodyY, 28, 36, outline);
  px(ctx, -54, -100 + bodyY, 22, 28, stoneHi);
  px(ctx, -52, -112 + bodyY, 10, 12, magma);
  px(ctx, -44, -106 + bodyY, 6, 8, gold);

  px(ctx, 30, -104 + bodyY, 28, 36, outline);
  px(ctx, 32, -100 + bodyY, 22, 28, stoneHi);
  px(ctx, 42, -112 + bodyY, 10, 12, magma);
  px(ctx, 38, -106 + bodyY, 6, 8, gold);

  // Cracked molten furnace ribcage & beating core heart!
  const corePulse = Math.floor(time * 8) % 2 === 0;
  px(ctx, -26, -80 + bodyY, 52, 36, '#1c0a08');
  px(ctx, -22, -76 + bodyY, 44, 28, magma);
  px(ctx, -14, -70 + bodyY, 28, 16, corePulse ? gold : '#ffae33');
  px(ctx, -6, -66 + bodyY, 12, 8, '#ffffff');
  // Iron furnace grate ribs
  px(ctx, -24, -72 + bodyY, 48, 4, stoneDk);
  px(ctx, -24, -58 + bodyY, 48, 4, stoneDk);
  px(ctx, -4, -78 + bodyY, 8, 32, stoneDk);

  // Horned Obsidian Crown Helm & blazing visor slit
  px(ctx, -24, -124 + bodyY, 48, 32, outline);
  px(ctx, -20, -120 + bodyY, 40, 24, stone);
  px(ctx, -16, -120 + bodyY, 32, 6, stoneHi);
  // Twin curved bull horns
  px(ctx, -34, -134 + bodyY, 12, 16, outline);
  px(ctx, -30, -130 + bodyY, 8, 10, gold);
  px(ctx, 22, -134 + bodyY, 12, 16, outline);
  px(ctx, 22, -130 + bodyY, 8, 10, gold);
  // Blazing furnace visor eyes
  px(ctx, -14, -110 + bodyY, 30, 8, '#1a0605');
  px(ctx, -10, -108 + bodyY, 24, 4, charging ? '#ffffff' : gold);
  px(ctx, 4, -108 + bodyY, 10, 4, '#ffffff');

  // Huge articulated smashing gauntlets!
  const armRaise = slamWind ? -42 : slamHit ? 22 : charging ? -10 : Math.round(Math.sin(time * 4.5) * 4);
  const armFwd = charging ? 16 : slamHit ? 10 : 0;
  // Back fist
  px(ctx, -64, -74 + bodyY + armRaise, 24, 44, outline);
  px(ctx, -60, -70 + bodyY + armRaise, 16, 36, stoneHi);
  px(ctx, -58, -42 + bodyY + armRaise, 14, 10, magma);
  // Front smashing fist
  px(ctx, 40 + armFwd, -74 + bodyY + armRaise, 26, 46, outline);
  px(ctx, 44 + armFwd, -70 + bodyY + armRaise, 18, 38, stoneHi);
  px(ctx, 46 + armFwd, -44 + bodyY + armRaise, 16, 12, magma);
  px(ctx, 50 + armFwd, -40 + bodyY + armRaise, 8, 6, gold);
}

// ==================== STAGE II: DYNAMO WYRM (Levitating Magnetic Dragon) ====================
// Origin (0,0) = center of levitating dragon body!
function drawDynamoWyrm(ctx, en, time, flash) {
  const bob = Math.round(Math.sin(time * 5.2) * 7);
  const firing = en.state === 'beam' || en.state === 'windup_beam';
  const swoop = en.state === 'swoop' || en.state === 'windup_swoop';

  const outline = '#091826';
  const armor = flash ? '#ffffff' : '#1b6d96';
  const armorHi = flash ? '#ffffff' : '#4ce8ff';
  const gold = flash ? '#ffffff' : '#ffe066';
  const core = flash ? '#ffffff' : '#d6fbff';

  // Magnetic electric aura
  pixelCircle(ctx, 0, bob, 56 + Math.round(Math.sin(time * 8) * 5), 'rgba(76, 232, 255, 0.16)', 6);

  // 6 Articulated undulating serpent tail segments trailing behind!
  for (let i = 6; i >= 1; i--) {
    const sx = -18 - i * 16;
    const sy = Math.round(Math.sin(time * 7.5 - i * 0.72) * (10 + i * 2.2)) + bob;
    const sz = Math.max(12, 34 - i * 3);
    px(ctx, sx - sz / 2 - 2, sy - sz / 2 - 2, sz + 4, sz + 4, outline);
    px(ctx, sx - sz / 2, sy - sz / 2, sz, sz, i % 2 === 0 ? armor : '#145070');
    px(ctx, sx - sz / 2 + 3, sy - sz / 2 + 3, sz - 6, Math.max(4, Math.floor(sz * 0.35)), armorHi);
    // Golden dorsal lightning fin
    px(ctx, sx - 3, sy - sz / 2 - 10, 6, 10, gold);
    px(ctx, sx - 1, sy - sz / 2 - 14, 3, 5, core);
  }

  // Crackling electric arc sparks around coils
  for (let i = 0; i < 4; i++) {
    const a = time * 5.2 + (i * Math.PI) / 2;
    const ex = Math.round(Math.cos(a) * 44);
    const ey = Math.round(Math.sin(a) * 28) + bob;
    px(ctx, ex - 3, ey - 3, 6, 6, i % 2 === 0 ? armorHi : gold);
  }

  // Armored chest & sweeping dynamo wing-fins
  const flap = Math.round(Math.sin(time * 10) * 8);
  px(ctx, -28, -42 + bob + flap, 30, 14, outline);
  px(ctx, -24, -38 + bob + flap, 24, 8, gold);
  px(ctx, -22, -46 + bob + flap, 16, 6, armorHi);
  px(ctx, -28, 22 + bob - flap, 28, 12, outline);
  px(ctx, -24, 24 + bob - flap, 22, 8, armorHi);

  px(ctx, -24, -22 + bob, 48, 44, outline);
  px(ctx, -20, -18 + bob, 40, 36, armor);
  px(ctx, -12, -10 + bob, 24, 20, armorHi);
  px(ctx, -6, -6 + bob, 12, 12, core);

  // Sculpted Dragon Skull & Articulated Jaw!
  const jawOpen = firing ? 14 : swoop ? 8 : 3;
  // Upper skull
  px(ctx, 14, -28 + bob, 44, 24, outline);
  px(ctx, 18, -24 + bob, 36, 16, armor);
  px(ctx, 22, -24 + bob, 28, 6, armorHi);
  // Swept golden lightning horns
  px(ctx, 8, -40 + bob, 18, 12, outline);
  px(ctx, 12, -38 + bob, 14, 8, gold);
  px(ctx, 2, -46 + bob, 12, 8, core);
  // Glowing golden dragon eye
  px(ctx, 30, -18 + bob, 10, 6, '#091826');
  px(ctx, 32, -17 + bob, 8, 4, gold);
  px(ctx, 36, -17 + bob, 3, 4, '#ffffff');
  // Lower jaw + plasma fangs
  px(ctx, 18, -2 + bob + jawOpen, 36, 14, outline);
  px(ctx, 22, 0 + bob + jawOpen, 28, 8, '#145070');
  px(ctx, 42, -4 + bob + jawOpen, 4, 6, '#ffffff');
  px(ctx, 42, -6 + bob, 4, 6, '#ffffff');

  // Charging plasma orb inside open dragon jaws!
  if (firing) {
    const r = 10 + (Math.floor(time * 24) % 2) * 4;
    pixelCircle(ctx, 48, -2 + bob + Math.round(jawOpen / 2), r + 6, 'rgba(76, 232, 255, 0.55)', 4);
    pixelCircle(ctx, 48, -2 + bob + Math.round(jawOpen / 2), r, '#ffffff', 4);
  }
}

// ==================== STAGE III: CINDER SERAPH (6-Winged Volcanic Phoenix) ====================
// Origin (0,0) = center of levitating seraphim!
function drawCinderSeraph(ctx, en, time, flash) {
  const bob = Math.round(Math.sin(time * 4.4) * 6);
  const flap1 = Math.round(Math.sin(time * 8.5) * 12);
  const flap2 = Math.round(Math.sin(time * 8.5 - 0.8) * 10);
  const flap3 = Math.round(Math.sin(time * 8.5 - 1.6) * 8);
  const casting = en.state === 'meteor_rain' || en.state === 'beam' || en.state === 'windup_beam';

  const outline = '#24070c';
  const crimson = flash ? '#ffffff' : '#d92944';
  const flame = flash ? '#ffffff' : '#ff7b24';
  const gold = flash ? '#ffffff' : '#ffe066';
  const white = '#fffbe0';

  // Blazing phoenix solar aura
  pixelCircle(ctx, 0, bob, 70 + Math.round(Math.sin(time * 7) * 5), 'rgba(255, 82, 104, 0.17)', 6);

  // SIX HUGE FLAPPING FLAME WINGS (3 pairs: upper, mid, lower!)
  const drawWingPair = (spanX, baseY, dy, thick, colOuter, colInner) => {
    for (const s of [-1, 1]) {
      const wx = s > 0 ? 18 : -18 - spanX;
      px(ctx, wx - 2, baseY + dy - 2, spanX + 4, thick + 4, outline);
      px(ctx, wx, baseY + dy, spanX, thick, colOuter);
      px(ctx, s > 0 ? wx + 4 : wx + 6, baseY + dy + 3, spanX - 10, Math.max(4, thick - 8), colInner);
      // Swept feather tips
      const tipX = s > 0 ? wx + spanX - 8 : wx - 10;
      px(ctx, tipX, baseY + dy - 6, 18, 10, colInner);
      px(ctx, tipX + (s > 0 ? 8 : -4), baseY + dy - 10, 10, 6, gold);
    }
  };
  drawWingPair(64, -38 + bob, flap1, 18, crimson, flame);
  drawWingPair(56, -12 + bob, flap2, 16, flame, gold);
  drawWingPair(44, 14 + bob, flap3, 14, crimson, flame);

  // Trailing fire ribbons below
  for (let i = -1; i <= 1; i++) {
    const sway = Math.round(Math.sin(time * 9 + i * 1.4) * 5);
    px(ctx, i * 10 - 4 + sway, 28 + bob, 8, 22, crimson);
    px(ctx, i * 10 - 2 + sway, 32 + bob, 4, 14, gold);
  }

  // Radiant Armored Seraph Torso & Solar Heart
  px(ctx, -20, -28 + bob, 40, 58, outline);
  px(ctx, -16, -24 + bob, 32, 50, '#4f121e');
  px(ctx, -14, -20 + bob, 28, 14, gold);
  px(ctx, -10, -6 + bob, 20, 22, flame);
  px(ctx, -6, -2 + bob, 12, 14, casting ? white : gold);

  // Crowned Angelic Helm + Levitating Halo Ring!
  px(ctx, -16, -54 + bob, 32, 26, outline);
  px(ctx, -12, -50 + bob, 24, 18, gold);
  px(ctx, -10, -44 + bob, 20, 8, outline);
  px(ctx, -6, -42 + bob, 14, 4, white);
  // Golden Floating Halo above crown
  const haloY = -66 + bob + Math.round(Math.sin(time * 6) * 3);
  px(ctx, -24, haloY - 2, 48, 8, outline);
  px(ctx, -22, haloY, 44, 4, gold);
  px(ctx, -14, haloY, 28, 2, white);

  // Orbiting solar flame orbs when casting Meteor Rain / Solar Beam
  if (casting) {
    for (let i = 0; i < 4; i++) {
      const a = time * 6 + (i * Math.PI) / 2;
      const ox = Math.round(Math.cos(a) * 44);
      const oy = Math.round(Math.sin(a) * 36) + bob;
      pixelCircle(ctx, ox, oy, 8, flame, 4);
      px(ctx, ox - 3, oy - 3, 6, 6, white);
    }
  }
}

// ==================== STAGE IV: ASTRAL SINGULARITY (Ultimate Cosmic Core Eye) ====================
// Origin (0,0) = center of cosmic entity!
function drawAstralSingularity(ctx, en, time, flash, player) {
  const bob = Math.round(Math.sin(time * 3.8) * 5);
  const firing = en.state === 'beam' || en.state === 'windup_beam' || en.state === 'star_spiral';

  const violet = flash ? '#ffffff' : '#9647ff';
  const lavender = flash ? '#ffffff' : '#ca9eff';
  const cyan = flash ? '#ffffff' : '#6ef5ff';
  const gold = flash ? '#ffffff' : '#ffe880';
  const voidCol = '#0d051c';

  // Reality-warping cosmic aura
  pixelCircle(ctx, 0, bob, 74 + Math.round(Math.sin(time * 9) * 6), 'rgba(150, 71, 255, 0.20)', 6);
  pixelCircle(ctx, 0, bob, 50 + Math.round(Math.cos(time * 7) * 4), 'rgba(110, 245, 255, 0.14)', 6);

  // Outer counter-rotating octagonal cosmic rune ring (12 segments!)
  for (let i = 0; i < 12; i++) {
    const a = time * 1.45 + (i * Math.PI * 2) / 12;
    const rx = Math.round(Math.cos(a) * 54);
    const ry = Math.round(Math.sin(a) * 54) + bob;
    px(ctx, rx - 6, ry - 6, 12, 12, voidCol);
    px(ctx, rx - 4, ry - 4, 8, 8, i % 3 === 0 ? gold : i % 2 === 0 ? violet : cyan);
    px(ctx, rx - 2, ry - 2, 4, 4, '#ffffff');
  }

  // Inner fast-spinning diamond ring (8 shards)
  for (let i = 0; i < 8; i++) {
    const a = -time * 2.8 + (i * Math.PI * 2) / 8;
    const rx = Math.round(Math.cos(a) * 34);
    const ry = Math.round(Math.sin(a) * 34) + bob;
    px(ctx, rx - 4, ry - 4, 8, 8, i % 2 === 0 ? lavender : gold);
  }

  // 4 Orbiting Star-Crystal Turret Satellites!
  for (let i = 0; i < 4; i++) {
    const a = time * 2.2 + (i * Math.PI) / 2;
    const tx = Math.round(Math.cos(a) * 68);
    const ty = Math.round(Math.sin(a) * 48) + bob;
    px(ctx, tx - 9, ty - 9, 18, 18, voidCol);
    px(ctx, tx - 7, ty - 7, 14, 14, firing ? gold : violet);
    px(ctx, tx - 4, ty - 4, 8, 8, firing ? '#ffffff' : cyan);
  }

  // Central Singularity Horizon & Cosmic Eye!
  pixelCircle(ctx, 0, bob, 28, voidCol, 4);
  pixelCircle(ctx, 0, bob, 24, flash ? '#ffffff' : '#260d4d', 4);
  // Glowing iris ring
  pixelCircle(ctx, 0, bob, 18, firing ? gold : lavender, 4);
  pixelCircle(ctx, 0, bob, 12, voidCol, 4);

  // Tracking pupil stares directly at the player!
  let pxOff = 0;
  let pyOff = 0;
  if (player) {
    const ang = Math.atan2(player.y - en.y, player.x - en.x);
    pxOff = Math.round(Math.cos(ang) * 5);
    pyOff = Math.round(Math.sin(ang) * 5);
  }
  px(ctx, pxOff - 5, bob + pyOff - 7, 10, 14, firing ? '#ffffff' : gold);
  px(ctx, pxOff - 2, bob + pyOff - 5, 4, 10, '#ffffff');
}
