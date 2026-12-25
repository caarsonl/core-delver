import { T } from './config.js?v=4';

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
  drawSpeckle(ctx, r, 24, '#59341b', 3);
  drawSpeckle(ctx, r, 16, '#825230', 2);
  drawSpeckle(ctx, r, 8, '#96643c', 1);
  // Subtle rounded pebbles
  px(ctx, 4 + variant * 4, 7, 3, 2, '#7d6c5d');
  px(ctx, 4 + variant * 4, 7, 2, 1, '#9c8b79');
  px(ctx, 15 - variant * 3, 16, 4, 2, '#5c4b3c');
  px(ctx, 16 - variant * 3, 16, 2, 1, '#847160');
  // Tiny root fibers on variant 1
  if (variant === 1) {
    px(ctx, 3, 2, 1, 5, '#472a14');
    px(ctx, 4, 5, 2, 1, '#472a14');
    px(ctx, 19, 0, 1, 4, '#472a14');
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
  px(ctx, 0, 0, P, 1, '#a9eb73');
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
  px(ctx, 0, 0, P, P, '#494b57');
  // Layered sculpted rock planes
  px(ctx, 1, 1, 10, 9, '#555866');
  px(ctx, 12, 2, 11, 8, '#525563');
  px(ctx, 2, 12, 12, 10, '#505361');
  px(ctx, 15, 11, 8, 11, '#444652');
  drawSpeckle(ctx, r, 18, '#3a3c47', 2);
  drawSpeckle(ctx, r, 14, '#676b7c', 2);
  // Bevel top highlight & bottom shade
  px(ctx, 0, 0, P, 1, '#6f7385');
  px(ctx, 0, P - 1, P, 1, '#2c2e38');
  // Crisp mortar crack line
  px(ctx, 0, 11, P, 1, '#31333d');
  px(ctx, variant === 0 ? 11 : 14, 0, 1, 11, '#31333d');
  px(ctx, variant === 0 ? 15 : 8, 12, 1, 12, '#31333d');
  return c;
}

function buildBrick() {
  const { c, ctx } = makeCanvas();
  px(ctx, 0, 0, P, P, '#2b2421'); // deep mortar
  const drawB = (x, y, w, h, base, hi, lo) => {
    px(ctx, x, y, w, h, base);
    px(ctx, x, y, w, 1, hi);
    px(ctx, x, y, 1, h - 1, hi);
    px(ctx, x, y + h - 1, w, 1, lo);
  };
  drawB(1, 1, 10, 6, '#6e5849', '#8a705d', '#4d3b30');
  drawB(12, 1, 11, 6, '#665143', '#826958', '#48382e');
  drawB(0, 8, 5, 7, '#644f41', '#806756', '#46362c');
  drawB(6, 8, 11, 7, '#705a4b', '#8d725f', '#4e3c31');
  drawB(18, 8, 6, 7, '#634e40', '#7e6554', '#45352b');
  drawB(1, 16, 11, 7, '#665143', '#826958', '#48382e');
  drawB(13, 16, 10, 7, '#6e5849', '#8a705d', '#4d3b30');
  return c;
}

function buildCrystalRock(variant = 0) {
  const { c, ctx } = makeCanvas();
  const r = seeded(409 + variant * 61);
  px(ctx, 0, 0, P, P, '#26384d');
  drawSpeckle(ctx, r, 22, '#1c2b3d', 3);
  drawSpeckle(ctx, r, 16, '#354d69', 2);
  px(ctx, 0, 0, P, 1, '#48688c');
  px(ctx, 0, P - 1, P, 1, '#16212e');
  // Embedded glowing pixel quartz shard!
  const ox = variant === 0 ? 6 : 12;
  const oy = variant === 0 ? 7 : 5;
  px(ctx, ox, oy + 2, 3, 4, '#2aa8db');
  px(ctx, ox + 1, oy, 2, 5, '#5adfff');
  px(ctx, ox + 1, oy, 1, 2, '#d4fbff');
  px(ctx, ox + 4, oy + 4, 2, 3, '#2aa8db');
  px(ctx, ox + 4, oy + 3, 1, 2, '#9cf1ff');
  return c;
}

function buildBasalt(variant = 0) {
  const { c, ctx } = makeCanvas();
  const r = seeded(509 + variant * 71);
  px(ctx, 0, 0, P, P, '#281f22');
  drawSpeckle(ctx, r, 24, '#1b1416', 3);
  drawSpeckle(ctx, r, 14, '#3a2b2f', 2);
  px(ctx, 0, 0, P, 1, '#49363a');
  px(ctx, 0, P - 1, P, 1, '#140f11');
  // Smoldering pixel magma fissure!
  if (variant === 0) {
    px(ctx, 3, 12, 5, 1, '#d94814');
    px(ctx, 7, 13, 6, 1, '#ff7b1c');
    px(ctx, 12, 12, 5, 1, '#ffbb3b');
    px(ctx, 16, 13, 4, 1, '#d94814');
  } else {
    px(ctx, 6, 4, 1, 5, '#d94814');
    px(ctx, 7, 8, 1, 6, '#ff7b1c');
    px(ctx, 8, 13, 4, 1, '#ffbb3b');
  }
  return c;
}

function buildObsidian() {
  const { c, ctx } = makeCanvas();
  px(ctx, 0, 0, P, P, '#16141f');
  px(ctx, 1, 1, P - 2, P - 2, '#1f1c2e');
  // Glossy diagonal volcanic glass highlights
  px(ctx, 2, 2, 6, 1, '#484066');
  px(ctx, 2, 3, 3, 1, '#342e4c');
  px(ctx, 12, 10, 5, 1, '#342e4c');
  px(ctx, 16, 18, 5, 1, '#2b2540');
  px(ctx, 0, 0, P, 1, '#312b4a');
  px(ctx, 0, 0, 1, P, '#2b2540');
  px(ctx, 0, P - 1, P, 1, '#0c0b12');
  px(ctx, P - 1, 0, 1, P, '#0c0b12');
  return c;
}

function buildCoreStone(variant = 0) {
  const { c, ctx } = makeCanvas();
  const r = seeded(607 + variant * 43);
  px(ctx, 0, 0, P, P, '#361a14');
  drawSpeckle(ctx, r, 22, '#240f0b', 3);
  drawSpeckle(ctx, r, 14, '#4e261c', 2);
  px(ctx, 0, 0, P, 1, '#703524');
  px(ctx, 0, P - 1, P, 1, '#1a0a07');
  // Glowing golden core vein
  px(ctx, 2, 9 + variant * 4, 6, 2, '#cc4b14');
  px(ctx, 4, 9 + variant * 4, 12, 1, '#ff9d26');
  px(ctx, 8, 9 + variant * 4, 4, 1, '#ffe985');
  return c;
}

function buildBreakDirt() {
  const { c, ctx } = makeCanvas();
  const r = seeded(701);
  px(ctx, 0, 0, P, P, '#875830');
  drawSpeckle(ctx, r, 20, '#6e4522', 2);
  drawSpeckle(ctx, r, 14, '#a87240', 2);
  // Dark outer seam & unmistakable cracks
  px(ctx, 0, 0, P, 1, '#bc8752');
  px(ctx, 0, P - 1, P, 1, '#3b210d');
  px(ctx, 0, 0, 1, P, '#a87240');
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
  px(ctx, 0, 0, P, 1, '#8eb2d1');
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
  px(ctx, 0, 0, P, 1, '#6f6c7a');
  px(ctx, 0, P - 1, P, 1, '#26242b');
  // Rich 3-tone pixel gold veins
  const nuggets = [[3, 4, 5, 4], [13, 6, 6, 5], [7, 14, 6, 5], [16, 17, 4, 3]];
  for (const [x, y, w, h] of nuggets) {
    px(ctx, x, y, w, h, '#b86c14');
    px(ctx, x, y, w - 1, h - 1, '#f4ba38');
    px(ctx, x + 1, y + 1, Math.max(1, w - 3), 1, '#fff3ab');
  }
  return c;
}

function buildGemOre() {
  const { c, ctx } = makeCanvas();
  const r = seeded(829);
  px(ctx, 0, 0, P, P, '#2b3e54');
  drawSpeckle(ctx, r, 18, '#1e2c3d', 2);
  drawSpeckle(ctx, r, 12, '#3d5673', 2);
  px(ctx, 0, 0, P, 1, '#4c6d91');
  px(ctx, 0, P - 1, P, 1, '#15202d');
  // Faceted pixel azure crystals
  const gems = [[5, 4], [15, 7], [10, 15]];
  for (const [x, y] of gems) {
    px(ctx, x, y + 2, 5, 3, '#1a7fb3');
    px(ctx, x + 1, y, 3, 7, '#3fd1f7');
    px(ctx, x + 1, y + 1, 2, 2, '#d4fbff');
    px(ctx, x + 2, y + 5, 2, 2, '#1c6d99');
  }
  return c;
}

function buildWoodPlat() {
  const { c, ctx } = makeCanvas();
  // One-way wooden mine plank bridge (top 8px of tile)
  px(ctx, 0, 0, P, 7, '#754621');
  px(ctx, 0, 0, P, 2, '#b87f47');
  px(ctx, 0, 2, P, 2, '#966130');
  px(ctx, 0, 6, P, 2, '#3d220e');
  // Wood plank grain & seam
  px(ctx, 11, 0, 1, 7, '#472811');
  px(ctx, 23, 0, 1, 7, '#472811');
  // Iron rivets
  px(ctx, 2, 2, 2, 2, '#323640');
  px(ctx, 2, 2, 1, 1, '#798091');
  px(ctx, 14, 2, 2, 2, '#323640');
  px(ctx, 14, 2, 1, 1, '#798091');
  // Diagonal underside corner struts
  px(ctx, 2, 8, 2, 2, '#5c3618');
  px(ctx, 20, 8, 2, 2, '#5c3618');
  return c;
}

function buildLadder() {
  const { c, ctx } = makeCanvas();
  // Side wooden rails
  px(ctx, 4, 0, 4, P, '#5c3518');
  px(ctx, 5, 0, 2, P, '#9f6a37');
  px(ctx, 5, 0, 1, P, '#c99155');
  px(ctx, 16, 0, 4, P, '#5c3518');
  px(ctx, 17, 0, 2, P, '#9f6a37');
  px(ctx, 17, 0, 1, P, '#c99155');
  // Nailed horizontal rungs
  for (const ry of [3, 10, 17]) {
    px(ctx, 4, ry, 16, 4, '#593215');
    px(ctx, 5, ry, 14, 2, '#c88d4f');
    px(ctx, 5, ry, 14, 1, '#e6b070');
    px(ctx, 6, ry + 1, 1, 1, '#323640');
    px(ctx, 17, ry + 1, 1, 1, '#323640');
  }
  return c;
}

function buildSpike() {
  const { c, ctx } = makeCanvas();
  for (let i = 0; i < 3; i++) {
    const sx = i * 8;
    // Pixel steel triangle spike
    px(ctx, sx + 1, 20, 6, 4, '#737d8f');
    px(ctx, sx + 2, 16, 4, 4, '#8d98ab');
    px(ctx, sx + 2, 12, 3, 4, '#b8c4d9');
    px(ctx, sx + 3, 8, 2, 4, '#e6edf7');
    px(ctx, sx + 3, 6, 1, 2, '#ffffff');
    // Shadow right face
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
  // Bubbling crust wave
  for (let x = 0; x < P; x++) {
    const wave = ((x + off) % 8 < 4) ? 0 : 1;
    px(ctx, x, 2 + wave, 1, 2, '#ffe86b');
    if (((x + off) % 6) === 0) px(ctx, x, 4 + wave, 2, 1, '#fff8c2');
  }
  // Subsurface glowing ember pockets
  px(ctx, (3 + off) % 18, 12, 5, 2, '#ff881c');
  px(ctx, (12 + off) % 18, 17, 4, 2, '#ff6d14');
  px(ctx, (5 + off * 2) % 20, 19, 3, 2, '#ffd04d');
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
    [T.BREAK_DIRT]: [buildBreakDirt()],
    [T.BREAK_ROCK]: [buildBreakRock()],
    [T.GOLD_ORE]: [buildGoldOre()],
    [T.GEM_ORE]: [buildGemOre()],
    [T.WOOD_PLAT]: [buildWoodPlat()],
    [T.LADDER]: [buildLadder()],
    [T.SPIKE]: [buildSpike()],
    [T.LAVA]: [buildLava(0), buildLava(1)],
  };
}
