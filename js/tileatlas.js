import { T } from './config.js?v=18';

// Handcrafted 24x24 native pixel-art tiles (drawn with imageSmoothingEnabled=false at 48x48 = crisp 2x classic pixels!)
const P = 24;

function seeded(seed) {
  let s = seed | 0;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 10000) / 10000;
  };
}

function makeCanvas(w = P, h = P) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

function px(ctx, x, y, w, h, col) {
  ctx.fillStyle = col;
  ctx.fillRect(x | 0, y | 0, w | 0, h | 0);
}

function drawSpeckle(ctx, rng, count, col, maxS = 2, yMin = 0, yMax = P) {
  ctx.fillStyle = col;
  for (let i = 0; i < count; i++) {
    const x = Math.floor(rng() * P);
    const y = yMin + Math.floor(rng() * Math.max(1, yMax - yMin));
    const w = 1 + Math.floor(rng() * maxS);
    const h = 1 + Math.floor(rng() * Math.min(2, maxS));
    ctx.fillRect(x, y, w, h);
  }
}

function buildDirt(variant = 0) {
  const { c, ctx } = makeCanvas();
  const r = seeded(101 + variant * 97);
  px(ctx, 0, 0, P, P, '#6b4226');
  drawSpeckle(ctx, r, 26, '#59341b', 3);
  drawSpeckle(ctx, r, 18, '#825230', 2);
  drawSpeckle(ctx, r, 10, '#96643c', 1);
  // Subtle rounded pebbles
  px(ctx, 4 + variant * 3, 7, 3, 2, '#7d6c5d');
  px(ctx, 4 + variant * 3, 7, 2, 1, '#a69481');
  px(ctx, 15 - variant * 3, 16, 4, 2, '#5c4b3c');
  px(ctx, 16 - variant * 3, 16, 2, 1, '#8c7866');
  if (variant === 1) {
    // Embedded pixel spiral fossil shell!
    px(ctx, 14, 5, 5, 5, '#b8a991');
    px(ctx, 15, 6, 3, 3, '#5e432b');
    px(ctx, 16, 7, 2, 1, '#dfd2bc');
    px(ctx, 13, 7, 1, 2, '#8f7f67');
    // Tiny root fibers
    px(ctx, 3, 2, 1, 5, '#472a14');
    px(ctx, 4, 5, 2, 1, '#472a14');
  } else {
    // Tiny mineral glint specks
    px(ctx, 18, 11, 1, 1, '#b58d63');
    px(ctx, 7, 19, 1, 1, '#472a14');
  }
  return c;
}

function buildGrass() {
  const { c, ctx } = makeCanvas();
  const r = seeded(211);
  // Rich dirt lower base
  px(ctx, 0, 0, P, P, '#6b4226');
  drawSpeckle(ctx, r, 18, '#553219', 3, 6, P);
  drawSpeckle(ctx, r, 12, '#825230', 2, 7, P);
  // Deep shadow under turf overhang
  px(ctx, 0, 6, P, 2, '#3d2210');
  // Lush turf base layers
  px(ctx, 0, 0, P, 6, '#397b32');
  px(ctx, 0, 0, P, 4, '#52a840');
  px(ctx, 0, 0, P, 2, '#7bd459');
  px(ctx, 0, 0, P, 1, '#b8f57f');
  // Tiny wildflower speckle on grass top
  px(ctx, 5, 1, 1, 1, '#fff3a1');
  px(ctx, 18, 2, 1, 1, '#ffcfdf');
  // Overhanging pixel grass drips
  const drips = [0, 3, 6, 7, 10, 13, 14, 17, 20, 22];
  for (const x of drips) {
    const d = 1 + Math.floor(r() * 3);
    px(ctx, x, 5, 2, d, '#397b32');
    px(ctx, x, 4, 1, Math.max(1, d - 1), '#52a840');
  }
  return c;
}

function buildStone(variant = 0) {
  const { c, ctx } = makeCanvas();
  const r = seeded(307 + variant * 53);
  px(ctx, 0, 0, P, P, '#474a57');
  // Layered sculpted rock planes with richer bevel shading
  px(ctx, 1, 1, 10, 9, '#565969');
  px(ctx, 1, 1, 10, 1, '#6f7487');
  px(ctx, 12, 2, 11, 8, '#525666');
  px(ctx, 12, 2, 11, 1, '#686d80');
  px(ctx, 2, 12, 12, 10, '#4f5261');
  px(ctx, 15, 11, 8, 11, '#414452');
  drawSpeckle(ctx, r, 18, '#363945', 2);
  drawSpeckle(ctx, r, 14, '#6b7082', 2);
  // Subtle damp cave moss flecks on variant 0
  if (variant === 0) {
    px(ctx, 2, 1, 3, 1, '#487d44');
    px(ctx, 3, 2, 2, 1, '#5fa352');
    px(ctx, 16, 11, 3, 1, '#3b6638');
  } else {
    px(ctx, 6, 14, 2, 1, '#798099');
    px(ctx, 17, 5, 1, 2, '#2d303b');
  }
  // Bevel top highlight & bottom shade
  px(ctx, 0, 0, P, 1, '#757a8f');
  px(ctx, 0, P - 1, P, 1, '#292b36');
  // Crisp mortar crack line
  px(ctx, 0, 11, P, 1, '#2e303b');
  px(ctx, variant === 0 ? 11 : 14, 0, 1, 11, '#2e303b');
  px(ctx, variant === 0 ? 15 : 8, 12, 1, 12, '#2e303b');
  return c;
}

function buildBrick() {
  const { c, ctx } = makeCanvas();
  px(ctx, 0, 0, P, P, '#26201d'); // deep mortar
  const drawB = (x, y, w, h, base, hi, lo) => {
    px(ctx, x, y, w, h, base);
    px(ctx, x, y, w, 1, hi);
    px(ctx, x, y, 1, h - 1, hi);
    px(ctx, x, y + h - 1, w, 1, lo);
    px(ctx, x + w - 1, y + 1, 1, h - 1, lo);
  };
  drawB(1, 1, 10, 6, '#705949', '#947763', '#4d3b30');
  drawB(12, 1, 11, 6, '#665143', '#876d5b', '#48382e');
  drawB(0, 8, 5, 7, '#644f41', '#826856', '#46362c');
  drawB(6, 8, 11, 7, '#735c4d', '#967a66', '#4e3c31');
  drawB(18, 8, 6, 7, '#634e40', '#806655', '#45352b');
  drawB(1, 16, 11, 7, '#665143', '#856b59', '#48382e');
  drawB(13, 16, 10, 7, '#705949', '#917561', '#4d3b30');
  // Subtle aged moss tuft in mortar
  px(ctx, 11, 7, 2, 1, '#4b7840');
  px(ctx, 12, 8, 1, 1, '#619950');
  px(ctx, 2, 15, 2, 1, '#3e6336');
  return c;
}

function buildCrystalRock(variant = 0) {
  const { c, ctx } = makeCanvas();
  const r = seeded(409 + variant * 61);
  px(ctx, 0, 0, P, P, '#24364a');
  drawSpeckle(ctx, r, 24, '#1a293b', 3);
  drawSpeckle(ctx, r, 18, '#36506e', 2);
  drawSpeckle(ctx, r, 6, '#4cc9f0', 1);
  px(ctx, 0, 0, P, 1, '#4e7199');
  px(ctx, 0, P - 1, P, 1, '#141e2b');
  // Embedded glowing faceted pixel quartz cluster!
  const ox = variant === 0 ? 5 : 11;
  const oy = variant === 0 ? 6 : 5;
  px(ctx, ox, oy + 2, 4, 5, '#1b85b8');
  px(ctx, ox + 1, oy, 3, 6, '#4ad7f7');
  px(ctx, ox + 1, oy, 1, 3, '#e0fcff');
  px(ctx, ox + 5, oy + 4, 3, 4, '#249ad1');
  px(ctx, ox + 5, oy + 3, 2, 2, '#9cf1ff');
  px(ctx, ox - 2, oy + 5, 2, 2, '#3bbce6');
  return c;
}

function buildBasalt(variant = 0) {
  const { c, ctx } = makeCanvas();
  const r = seeded(509 + variant * 71);
  px(ctx, 0, 0, P, P, '#261d20');
  drawSpeckle(ctx, r, 26, '#181214', 3);
  drawSpeckle(ctx, r, 15, '#3b2c30', 2);
  px(ctx, 0, 0, P, 1, '#4f3a3f');
  px(ctx, 0, P - 1, P, 1, '#120d0e');
  // Smoldering pixel magma fissure!
  if (variant === 0) {
    px(ctx, 3, 12, 5, 1, '#c93a0e');
    px(ctx, 7, 13, 6, 1, '#ff7b1c');
    px(ctx, 12, 12, 5, 1, '#ffcc4d');
    px(ctx, 16, 13, 4, 1, '#c93a0e');
    px(ctx, 13, 12, 2, 1, '#fff3a1');
  } else {
    px(ctx, 6, 4, 1, 5, '#c93a0e');
    px(ctx, 7, 8, 1, 6, '#ff7b1c');
    px(ctx, 8, 13, 5, 1, '#ffcc4d');
    px(ctx, 10, 13, 2, 1, '#fff3a1');
  }
  return c;
}

function buildObsidian() {
  const { c, ctx } = makeCanvas();
  px(ctx, 0, 0, P, P, '#15121f');
  px(ctx, 1, 1, P - 2, P - 2, '#1f1b30');
  // Glossy diagonal volcanic glass highlights
  px(ctx, 2, 2, 7, 1, '#584e7a');
  px(ctx, 2, 3, 4, 1, '#3d3559');
  px(ctx, 12, 10, 5, 1, '#3a3254');
  px(ctx, 16, 18, 5, 1, '#2f2945');
  // Subtle carved ancient rune vein
  px(ctx, 6, 13, 4, 1, '#7b4fb8');
  px(ctx, 8, 11, 1, 5, '#9d72db');
  px(ctx, 8, 13, 1, 1, '#e8d4ff');
  px(ctx, 0, 0, P, 1, '#383154');
  px(ctx, 0, 0, 1, P, '#2e2845');
  px(ctx, 0, P - 1, P, 1, '#0b0a12');
  px(ctx, P - 1, 0, 1, P, '#0b0a12');
  return c;
}

function buildCoreStone(variant = 0) {
  const { c, ctx } = makeCanvas();
  const r = seeded(607 + variant * 43);
  px(ctx, 0, 0, P, P, '#361812');
  drawSpeckle(ctx, r, 24, '#210d09', 3);
  drawSpeckle(ctx, r, 16, '#52261b', 2);
  px(ctx, 0, 0, P, 1, '#7a3826');
  px(ctx, 0, P - 1, P, 1, '#1a0a07');
  // Glowing golden core vein
  px(ctx, 2, 9 + variant * 4, 7, 2, '#cc4b14');
  px(ctx, 4, 9 + variant * 4, 13, 1, '#ff9d26');
  px(ctx, 8, 9 + variant * 4, 5, 1, '#fff099');
  return c;
}

function buildBreakDirt() {
  const { c, ctx } = makeCanvas();
  const r = seeded(701);
  px(ctx, 0, 0, P, P, '#875830');
  drawSpeckle(ctx, r, 20, '#6e4522', 2);
  drawSpeckle(ctx, r, 14, '#ab7441', 2);
  px(ctx, 0, 0, P, 1, '#c7905a');
  px(ctx, 0, P - 1, P, 1, '#3b210d');
  px(ctx, 0, 0, 1, P, '#ab7441');
  px(ctx, P - 1, 0, 1, P, '#3b210d');
  // Crisp pixel X crack
  for (let i = 3; i < 19; i++) {
    px(ctx, i, i, 2, 2, '#341c0a');
    if (i > 4 && i < 18) px(ctx, i, 21 - i, 1, 1, '#341c0a');
  }
  px(ctx, 11, 10, 3, 2, '#241205');
  return c;
}

function buildBreakRock() {
  const { c, ctx } = makeCanvas();
  const r = seeded(733);
  px(ctx, 0, 0, P, P, '#526b82');
  drawSpeckle(ctx, r, 18, '#3f5366', 2);
  drawSpeckle(ctx, r, 14, '#6d8ca8', 2);
  px(ctx, 0, 0, P, 1, '#94badb');
  px(ctx, 0, P - 1, P, 1, '#1d2a36');
  px(ctx, 0, 0, 1, P, '#789aba');
  px(ctx, P - 1, 0, 1, P, '#1d2a36');
  // Bright glowing cyan shatter fissures
  for (let i = 3; i < 20; i += 2) {
    px(ctx, i, i, 2, 2, '#1f3040');
    px(ctx, i, i - 1, 1, 1, '#9bf0ff');
  }
  px(ctx, 14, 5, 2, 5, '#9bf0ff');
  px(ctx, 12, 9, 4, 1, '#d8fbff');
  return c;
}

function buildGoldOre() {
  const { c, ctx } = makeCanvas();
  const r = seeded(811);
  px(ctx, 0, 0, P, P, '#4b4952');
  drawSpeckle(ctx, r, 18, '#38363e', 2);
  drawSpeckle(ctx, r, 12, '#625f6b', 2);
  px(ctx, 0, 0, P, 1, '#757282');
  px(ctx, 0, P - 1, P, 1, '#26242b');
  // Rich 3-tone pixel gold veins
  const nuggets = [[3, 4, 5, 4], [13, 6, 6, 5], [7, 14, 6, 5], [16, 17, 4, 3]];
  for (const [x, y, w, h] of nuggets) {
    px(ctx, x, y, w, h, '#a85f10');
    px(ctx, x, y, w - 1, h - 1, '#f4ba38');
    px(ctx, x + 1, y + 1, Math.max(1, w - 3), 1, '#fff6bd');
  }
  return c;
}

function buildGemOre() {
  const { c, ctx } = makeCanvas();
  const r = seeded(829);
  px(ctx, 0, 0, P, P, '#2b3e54');
  drawSpeckle(ctx, r, 18, '#1e2c3d', 2);
  drawSpeckle(ctx, r, 12, '#3d5673', 2);
  px(ctx, 0, 0, P, 1, '#52759c');
  px(ctx, 0, P - 1, P, 1, '#15202d');
  // Faceted pixel azure crystals
  const gems = [[5, 4], [15, 7], [10, 15]];
  for (const [x, y] of gems) {
    px(ctx, x, y + 2, 5, 3, '#1a7fb3');
    px(ctx, x + 1, y, 3, 7, '#3fd1f7');
    px(ctx, x + 1, y + 1, 2, 2, '#e0fcff');
    px(ctx, x + 2, y + 5, 2, 2, '#1c6d99');
  }
  return c;
}

function buildWoodPlat() {
  const { c, ctx } = makeCanvas();
  px(ctx, 0, 0, P, 7, '#754621');
  px(ctx, 0, 0, P, 2, '#c4894d');
  px(ctx, 0, 2, P, 2, '#996332');
  px(ctx, 0, 6, P, 2, '#3d220e');
  px(ctx, 11, 0, 1, 7, '#472811');
  px(ctx, 23, 0, 1, 7, '#472811');
  // Subtle woodgrain streaks
  px(ctx, 4, 3, 4, 1, '#b57b42');
  px(ctx, 16, 4, 5, 1, '#613819');
  // Iron rivets
  px(ctx, 2, 2, 2, 2, '#323640');
  px(ctx, 2, 2, 1, 1, '#8c94a8');
  px(ctx, 14, 2, 2, 2, '#323640');
  px(ctx, 14, 2, 1, 1, '#8c94a8');
  px(ctx, 2, 8, 2, 2, '#5c3618');
  px(ctx, 20, 8, 2, 2, '#5c3618');
  return c;
}

function buildLadder() {
  const { c, ctx } = makeCanvas();
  px(ctx, 4, 0, 4, P, '#5c3518');
  px(ctx, 5, 0, 2, P, '#9f6a37');
  px(ctx, 5, 0, 1, P, '#d19858');
  px(ctx, 16, 0, 4, P, '#5c3518');
  px(ctx, 17, 0, 2, P, '#9f6a37');
  px(ctx, 17, 0, 1, P, '#d19858');
  for (const ry of [3, 10, 17]) {
    px(ctx, 4, ry, 16, 4, '#593215');
    px(ctx, 5, ry, 14, 2, '#c88d4f');
    px(ctx, 5, ry, 14, 1, '#edc080');
    px(ctx, 6, ry + 1, 1, 1, '#323640');
    px(ctx, 17, ry + 1, 1, 1, '#323640');
  }
  return c;
}

function buildSpike() {
  const { c, ctx } = makeCanvas();
  for (let i = 0; i < 3; i++) {
    const sx = i * 8;
    px(ctx, sx + 1, 20, 6, 4, '#737d8f');
    px(ctx, sx + 2, 16, 4, 4, '#8d98ab');
    px(ctx, sx + 2, 12, 3, 4, '#b8c4d9');
    px(ctx, sx + 3, 8, 2, 4, '#e6edf7');
    px(ctx, sx + 3, 6, 1, 2, '#ffffff');
    px(ctx, sx + 5, 16, 1, 8, '#464d59');
    px(ctx, sx + 4, 12, 1, 4, '#5b6373');
  }
  return c;
}

function buildLava(frame = 0) {
  const { c, ctx } = makeCanvas();
  const off = frame * 4;
  px(ctx, 0, 3, P, P - 3, '#c72c10');
  px(ctx, 0, 4, P, 8, '#eb5b14');
  px(ctx, 0, 3, P, 3, '#ff9c24');
  for (let x = 0; x < P; x++) {
    const wave = ((x + off) % 8 < 4) ? 0 : 1;
    px(ctx, x, 2 + wave, 1, 2, '#ffe86b');
    if (((x + off) % 6) === 0) px(ctx, x, 4 + wave, 2, 1, '#fff8c2');
  }
  px(ctx, (3 + off) % 18, 12, 5, 2, '#ff881c');
  px(ctx, (12 + off) % 18, 17, 4, 2, '#ff6d14');
  px(ctx, (5 + off * 2) % 20, 19, 3, 2, '#ffd04d');
  return c;
}

// Multi-hit mining crack overlays (transparent background)
function buildCrackOverlay(stage = 1) {
  const { c, ctx } = makeCanvas();
  const dark = 'rgba(10, 8, 12, 0.85)';
  const edge = 'rgba(255, 248, 215, 0.35)';
  // Stage 1: tiny center fracture
  px(ctx, 10, 10, 2, 1, dark);
  px(ctx, 11, 11, 2, 2, dark);
  px(ctx, 13, 12, 2, 1, dark);
  px(ctx, 9, 12, 2, 1, dark);
  px(ctx, 11, 10, 1, 1, edge);
  if (stage >= 2) {
    // Stage 2: radiating fractures
    px(ctx, 7, 8, 2, 2, dark);
    px(ctx, 5, 6, 2, 2, dark);
    px(ctx, 14, 9, 2, 2, dark);
    px(ctx, 16, 7, 2, 2, dark);
    px(ctx, 11, 14, 1, 3, dark);
    px(ctx, 10, 17, 2, 2, dark);
    px(ctx, 15, 13, 3, 1, dark);
    px(ctx, 16, 14, 1, 2, edge);
  }
  if (stage >= 3) {
    // Stage 3: heavy shatter web
    px(ctx, 3, 4, 2, 2, dark);
    px(ctx, 18, 5, 2, 2, dark);
    px(ctx, 18, 15, 2, 3, dark);
    px(ctx, 19, 18, 2, 2, dark);
    px(ctx, 6, 14, 2, 2, dark);
    px(ctx, 4, 17, 2, 2, dark);
    px(ctx, 11, 5, 1, 4, dark);
    px(ctx, 12, 3, 1, 2, dark);
    px(ctx, 10, 11, 3, 2, 'rgba(0,0,0,0.92)');
    px(ctx, 6, 13, 1, 1, edge);
    px(ctx, 17, 14, 1, 1, edge);
  }
  return c;
}

function buildLimestone(variant = 0) {
  const { c, ctx } = makeCanvas();
  const r = seeded(907 + variant * 59);
  px(ctx, 0, 0, P, P, '#3b5c63');
  drawSpeckle(ctx, r, 24, '#2b474d', 3);
  drawSpeckle(ctx, r, 16, '#4f7a82', 2);
  px(ctx, 0, 0, P, 1, '#6ba3ad');
  px(ctx, 0, P - 1, P, 1, '#1d3236');
  // Damp teal aquifer algae veins
  px(ctx, 2, 1, 5, 2, '#3a9c8e');
  px(ctx, 13, 12, 4, 2, '#2d8075');
  if (variant === 1) {
    px(ctx, 7, 7, 3, 2, '#78c9c2');
    px(ctx, 16, 4, 2, 3, '#22383d');
  }
  return c;
}

function buildFungalRock(variant = 0) {
  const { c, ctx } = makeCanvas();
  const r = seeded(941 + variant * 71);
  px(ctx, 0, 0, P, P, '#322247');
  drawSpeckle(ctx, r, 22, '#221533', 3);
  drawSpeckle(ctx, r, 16, '#473163', 2);
  px(ctx, 0, 0, P, 1, '#694a8f');
  px(ctx, 0, P - 1, P, 1, '#170d24');
  // Glowing bioluminescent spore flecks
  const ox = variant === 0 ? 5 : 13;
  px(ctx, ox, 6, 3, 2, '#b96bff');
  px(ctx, ox + 1, 6, 1, 1, '#f0d4ff');
  px(ctx, (ox + 10) % 20, 16, 2, 2, '#57f2b9');
  px(ctx, (ox + 10) % 20, 16, 1, 1, '#dcfff2');
  return c;
}

function buildCatacombBrick() {
  const { c, ctx } = makeCanvas();
  px(ctx, 0, 0, P, P, '#261e16');
  const drawB = (x, y, w, h) => {
    px(ctx, x, y, w, h, '#594838');
    px(ctx, x, y, w, 1, '#826b54');
    px(ctx, x, y + h - 1, w, 1, '#362b21');
  };
  drawB(1, 1, 10, 6);
  drawB(12, 1, 11, 6);
  drawB(0, 8, 5, 7);
  drawB(6, 8, 11, 7);
  drawB(18, 8, 6, 7);
  drawB(1, 16, 11, 7);
  drawB(13, 16, 10, 7);
  // Ancient gilded trim inset!
  px(ctx, 0, 7, P, 1, '#b88b35');
  px(ctx, 9, 10, 5, 2, '#e8be5a');
  px(ctx, 10, 10, 3, 1, '#fff3b8');
  return c;
}

function buildCopperOre() {
  const { c, ctx } = makeCanvas();
  const r = seeded(853);
  px(ctx, 0, 0, P, P, '#4e4847');
  drawSpeckle(ctx, r, 18, '#3b3534', 2);
  drawSpeckle(ctx, r, 12, '#69605f', 2);
  px(ctx, 0, 0, P, 1, '#7a706f');
  px(ctx, 0, P - 1, P, 1, '#262120');
  const veins = [[4, 5, 5, 4], [14, 7, 5, 5], [8, 15, 6, 4]];
  for (const [x, y, w, h] of veins) {
    px(ctx, x, y, w, h, '#99471f');
    px(ctx, x, y, w - 1, h - 1, '#e07a3f');
    px(ctx, x + 1, y + 1, Math.max(1, w - 3), 1, '#ffc89e');
  }
  return c;
}

function buildMythrilOre() {
  const { c, ctx } = makeCanvas();
  const r = seeded(887);
  px(ctx, 0, 0, P, P, '#262b3d');
  drawSpeckle(ctx, r, 20, '#191d2b', 2);
  drawSpeckle(ctx, r, 14, '#38415c', 2);
  px(ctx, 0, 0, P, 1, '#4f5d85');
  px(ctx, 0, P - 1, P, 1, '#11141f');
  const stars = [[4, 4, 5, 5], [13, 6, 6, 5], [7, 14, 7, 5]];
  for (const [x, y, w, h] of stars) {
    px(ctx, x, y, w, h, '#2864ab');
    px(ctx, x + 1, y + 1, w - 2, h - 2, '#62c4ff');
    px(ctx, x + 1, y + 1, 2, 1, '#ffffff');
  }
  return c;
}

function buildWater(frame = 0) {
  const { c, ctx } = makeCanvas();
  const off = frame * 4;
  px(ctx, 0, 0, P, P, 'rgba(32, 142, 178, 0.58)');
  px(ctx, 0, 0, P, 4, 'rgba(105, 224, 245, 0.72)');
  for (let x = 0; x < P; x += 6) {
    px(ctx, (x + off) % P, 1, 3, 1, 'rgba(220, 252, 255, 0.9)');
    px(ctx, (x + off + 2) % P, 10, 4, 1, 'rgba(140, 232, 250, 0.4)');
    px(ctx, (x + off * 2) % P, 18, 3, 1, 'rgba(140, 232, 250, 0.3)');
  }
  return c;
}

function buildSealGate(frame = 0) {
  const { c, ctx } = makeCanvas();
  px(ctx, 0, 0, P, P, '#24182e');
  px(ctx, 1, 1, P - 2, P - 2, '#3b2152');
  const glow = frame === 0 ? '#ffd866' : '#8ef5ff';
  px(ctx, 4, 2, 2, P - 4, glow);
  px(ctx, P - 6, 2, 2, P - 4, glow);
  px(ctx, 8, 8, 8, 8, '#190e24');
  px(ctx, 10, 10, 4, 4, glow);
  px(ctx, 11, 11, 2, 2, '#ffffff');
  return c;
}

function buildLockedDoor(frame = 0) {
  const { c, ctx } = makeCanvas();
  px(ctx, 0, 0, P, P, '#1f1b24');
  px(ctx, 1, 1, P - 2, P - 2, '#3d3345');
  // Iron rivets & heavy crossbars
  px(ctx, 2, 3, P - 4, 3, '#6b6278');
  px(ctx, 2, P - 6, P - 4, 3, '#6b6278');
  px(ctx, 10, 1, 4, P - 2, '#574e63');
  const glow = frame === 0 ? '#f7c348' : '#ffe88a';
  px(ctx, 9, 9, 6, 6, '#1a1220');
  px(ctx, 10, 10, 4, 4, glow);
  px(ctx, 11, 11, 2, 2, '#fff9d6');
  return c;
}

function buildIronRock(v = 0) {
  const { c, ctx } = makeCanvas();
  const r = seeded(911 + v * 37);
  px(ctx, 0, 0, P, P, v === 0 ? '#362118' : '#2e1b13');
  drawSpeckle(ctx, r, 24, '#4d2d1e', 2);
  drawSpeckle(ctx, r, 16, '#1f110c', 2);
  px(ctx, 0, 0, P, 1, '#6e4028');
  px(ctx, 0, P - 1, P, 1, '#140a07');
  // Glowing molten iron fissure
  px(ctx, v === 0 ? 4 : 10, 8, 10, 2, '#ff7b29');
  px(ctx, v === 0 ? 6 : 12, 8, 5, 1, '#ffd06b');
  px(ctx, v === 0 ? 12 : 4, 17, 8, 2, '#c94f1c');
  return c;
}

function buildDynamoRock(v = 0) {
  const { c, ctx } = makeCanvas();
  const r = seeded(941 + v * 41);
  px(ctx, 0, 0, P, P, v === 0 ? '#182c3b' : '#152633');
  drawSpeckle(ctx, r, 20, '#224157', 2);
  drawSpeckle(ctx, r, 14, '#0f1c26', 2);
  px(ctx, 0, 0, P, 1, '#396885');
  px(ctx, 0, P - 1, P, 1, '#091117');
  // Magnetic coil strips
  px(ctx, 2, 6, P - 4, 2, '#2d5873');
  px(ctx, v === 0 ? 5 : 13, 6, 6, 2, '#4ce8ff');
  px(ctx, 2, 16, P - 4, 2, '#2d5873');
  px(ctx, v === 0 ? 14 : 6, 16, 5, 2, '#f7d45e');
  return c;
}

function buildCitadelBrick() {
  const { c, ctx } = makeCanvas();
  const r = seeded(977);
  px(ctx, 0, 0, P, P, '#261414');
  // Heavy fortress masonry courses
  px(ctx, 1, 1, 10, 10, '#472523');
  px(ctx, 12, 1, 11, 10, '#522c28');
  px(ctx, 1, 12, 5, 11, '#4f2926');
  px(ctx, 7, 12, 11, 11, '#422220');
  px(ctx, 19, 12, 4, 11, '#522c28');
  drawSpeckle(ctx, r, 16, '#693731', 1);
  px(ctx, 1, 1, 10, 1, '#7a423a');
  px(ctx, 12, 1, 11, 1, '#7a423a');
  px(ctx, 7, 12, 11, 1, '#7a423a');
  // Forged iron corner rivets
  px(ctx, 2, 2, 2, 2, '#d49a4c');
  px(ctx, 19, 13, 2, 2, '#d49a4c');
  return c;
}

function buildTemporalRock(v = 0) {
  const { c, ctx } = makeCanvas();
  const r = seeded(997 + v * 53);
  px(ctx, 0, 0, P, P, v === 0 ? '#1f1436' : '#1b1130');
  drawSpeckle(ctx, r, 22, '#2f1e52', 2);
  drawSpeckle(ctx, r, 16, '#120a21', 2);
  px(ctx, 0, 0, P, 1, '#4f3585');
  px(ctx, 0, P - 1, P, 1, '#0b0614');
  // Tiny starlight flecks
  px(ctx, v === 0 ? 5 : 9, 5, 2, 2, '#c89eff');
  px(ctx, v === 0 ? 17 : 15, 10, 2, 2, '#8ef5ff');
  px(ctx, v === 0 ? 11 : 4, 18, 2, 2, '#ffe899');
  px(ctx, v === 0 ? 18 : 6, 17, 1, 1, '#ffffff');
  return c;
}

function buildPrismBlock(v = 0) {
  const { c, ctx } = makeCanvas();
  const r = seeded(1031 + v * 61);
  px(ctx, 0, 0, P, P, v === 0 ? '#241b4d' : '#1f1642');
  drawSpeckle(ctx, r, 18, '#362773', 2);
  drawSpeckle(ctx, r, 14, '#140e2e', 2);
  px(ctx, 0, 0, P, 1, '#7a5cff');
  px(ctx, 0, P - 1, P, 1, '#0e0a21');
  // Iridescent prism diamond facets
  px(ctx, v === 0 ? 4 : 11, 4, 8, 8, '#4e3ba8');
  px(ctx, v === 0 ? 5 : 12, 5, 6, 6, '#ff9ef2');
  px(ctx, v === 0 ? 6 : 13, 6, 3, 3, '#ffffff');
  px(ctx, v === 0 ? 14 : 4, 15, 6, 5, '#6ef5ff');
  px(ctx, v === 0 ? 15 : 5, 16, 3, 2, '#ffffff');
  return c;
}

export function buildTileAtlas() {
  return {
    [T.DIRT]: [buildDirt(0), buildDirt(1)],
    [T.GRASS]: [buildGrass()],
    [T.STONE]: [buildStone(0), buildStone(1)],
    [T.BRICK]: [buildBrick()],
    [T.CRYSTAL_ROCK]: [buildCrystalRock(0), buildCrystalRock(1)],
    [T.BASALT]: [buildBasalt(0), buildBasalt(1)],
    [T.OBSIDIAN]: [buildObsidian()],
    [T.CORE_STONE]: [buildCoreStone(0), buildCoreStone(1)],
    [T.LIMESTONE]: [buildLimestone(0), buildLimestone(1)],
    [T.FUNGAL_ROCK]: [buildFungalRock(0), buildFungalRock(1)],
    [T.CATACOMB_BRICK]: [buildCatacombBrick()],
    [T.IRON_ROCK]: [buildIronRock(0), buildIronRock(1)],
    [T.DYNAMO_ROCK]: [buildDynamoRock(0), buildDynamoRock(1)],
    [T.CITADEL_BRICK]: [buildCitadelBrick()],
    [T.TEMPORAL_ROCK]: [buildTemporalRock(0), buildTemporalRock(1)],
    [T.PRISM_BLOCK]: [buildPrismBlock(0), buildPrismBlock(1)],
    [T.BREAK_DIRT]: [buildBreakDirt()],
    [T.BREAK_ROCK]: [buildBreakRock()],
    [T.COPPER_ORE]: [buildCopperOre()],
    [T.GOLD_ORE]: [buildGoldOre()],
    [T.GEM_ORE]: [buildGemOre()],
    [T.MYTHRIL_ORE]: [buildMythrilOre()],
    [T.WOOD_PLAT]: [buildWoodPlat()],
    [T.LADDER]: [buildLadder()],
    [T.SPIKE]: [buildSpike()],
    [T.LAVA]: [buildLava(0), buildLava(1)],
    [T.WATER_TOP]: [buildWater(0), buildWater(1)],
    [T.SEAL_GATE]: [buildSealGate(0), buildSealGate(1)],
    [T.DOOR_LOCKED]: [buildLockedDoor(0), buildLockedDoor(1)],
    cracks: [buildCrackOverlay(1), buildCrackOverlay(2), buildCrackOverlay(3)],
  };
}
