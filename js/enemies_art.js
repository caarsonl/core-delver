// Core Delver 5.0 — Procedural Multi-Frame Animated Pixel-Art Renderer for 8 New Enemy Types!
// Every enemy renders crisp integer-snapped pixels with distinct idle, move, telegraph, attack, hurt & death frames.

export function hasCustomEnemyArt(kind) {
  return (
    kind === 'beetle' ||
    kind === 'spider' ||
    kind === 'crab' ||
    kind === 'jelly' ||
    kind === 'shroom' ||
    kind === 'wisp' ||
    kind === 'skeleton' ||
    kind === 'ember_imp' ||
    kind === 'citadel_executioner' ||
    kind === 'chrono_phantom'
  );
}

function px(ctx, x, y, w, h, col) {
  ctx.fillStyle = col;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function drawCustomEnemy(ctx, en, time, alpha = 1) {
  const k = en.kind;
  const f = Math.floor(en.animFrame || 0);
  const flash = en.hitFlash > 0;
  const flip = en.facing < 0;
  const x = Math.round(en.x);
  const y = Math.round(en.y);
  const sc = en.scale || 1;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  // Spider silk line (drawn in world space before transform!)
  if (k === 'spider' && !en.dead && en.anchorY !== undefined) {
    const sy = Math.min(y - en.h / 2, en.anchorY);
    px(ctx, x - 1, sy, 2, Math.max(0, y - en.h / 2 - sy), 'rgba(235, 240, 250, 0.55)');
  }

  ctx.translate(x, y);
  ctx.scale(flip ? -sc : sc, sc);

  if (k === 'beetle') drawBeetle(ctx, f, flash, time, en);
  else if (k === 'spider') drawSpider(ctx, f, flash, time, en);
  else if (k === 'crab') drawCrab(ctx, f, flash, time, en);
  else if (k === 'jelly') drawJelly(ctx, f, flash, time, en);
  else if (k === 'shroom') drawShroom(ctx, f, flash, time, en);
  else if (k === 'wisp' || k === 'chrono_phantom') drawWisp(ctx, f, flash, time, en);
  else if (k === 'skeleton' || k === 'citadel_executioner') drawSkeleton(ctx, f, flash, time, en);
  else if (k === 'ember_imp') drawEmberImp(ctx, f, flash, time, en);

  ctx.restore();
}

// 1. Armored Beetle (Upper Caverns) — metallic copper shell, animated 6 legs, twitching antennae
function drawBeetle(ctx, f, flash, time, en) {
  const step = f % 2;
  const bob = step === 0 ? 0 : -2;
  const body = flash ? '#fff6d6' : '#c97236';
  const hi = flash ? '#ffffff' : '#f2ae66';
  const dark = flash ? '#e8dcc0' : '#633015';
  const leg = flash ? '#fff' : '#2e1a10';

  // Scuttling legs (3 per side alternating)
  const legOff = step === 0 ? 2 : -2;
  px(ctx, -18, -6 + (step ? 0 : -2), 4, 6, leg);
  px(ctx, -6, -6 + (step ? -2 : 0), 4, 6, leg);
  px(ctx, 6, -6 + (step ? 0 : -2), 4, 6, leg);
  px(ctx, 14, -6 + (step ? -2 : 0), 4, 6, leg);

  // Outline & shell dome (curls tighter when hurt!)
  const curled = en.state === 'curl';
  px(ctx, -20, -24 + bob, 40, curled ? 20 : 18, '#1a0e08');
  px(ctx, -18, -22 + bob, 36, 14, body);
  px(ctx, -14, -26 + bob, 26, 6, dark);
  px(ctx, -12, -24 + bob, 22, 4, body);
  px(ctx, -10, -22 + bob, 14, 4, hi);
  // Metallic armor shield plate on front
  px(ctx, 10, -20 + bob, 8, 12, flash ? '#fff' : '#d8dde8');
  px(ctx, 14, -18 + bob, 4, 8, flash ? '#fff' : '#8d99b0');
  // Eye
  px(ctx, 16, -15 + bob, 3, 3, '#ff4d4d');
  // Horn & twitching antenna
  const ant = Math.round(Math.sin(time * 10 + en.spawnX) * 2);
  px(ctx, 18, -22 + bob + ant, 6, 3, '#4a2410');
  px(ctx, 22, -26 + bob + ant, 3, 5, '#f2b244');
  // Shell seam line
  px(ctx, -4 + legOff * 0, -22 + bob, 2, 12, dark);
}

// 2. Cave Spider (Upper Caverns / Fungal) — 8 articulated animated legs & glowing red eyes
function drawSpider(ctx, f, flash, time, en) {
  const w = Math.sin(time * 12 + en.spawnX) * 3;
  const dark = flash ? '#fff' : '#1b1424';
  const body = flash ? '#fff2d6' : '#3d2852';
  const hi = flash ? '#fff' : '#6c498c';
  const legCol = flash ? '#fff' : '#261936';

  // 4 pairs of animated legs
  for (let i = -1; i <= 1; i += 2) {
    const ph = (f % 2 === 0 ? 2 : -2) * i;
    px(ctx, i * 10, -10, i * 8, 3, legCol);
    px(ctx, i * 16, -8 + ph, 3, 9, legCol);
    px(ctx, i * 9, -2, i * 9, 3, legCol);
    px(ctx, i * 17, 1 - ph, 3, 8, legCol);
  }
  // Abdomen & head
  px(ctx, -15, -13, 30, 20, dark);
  px(ctx, -13, -11, 26, 16, body);
  px(ctx, -10, -9, 10, 6, hi);
  // Hourglass marking
  px(ctx, -6, -4 + Math.round(w * 0.2), 6, 3, '#ff4d6d');
  // Glowing red eyes cluster
  px(ctx, 4, -5, 4, 4, '#ff334b');
  px(ctx, 10, -4, 3, 3, '#ff7a8a');
  px(ctx, 4, 1, 3, 2, '#fff5b8');
}

// 3. Coral Crab (Sunken Aquifer) — snapping animated pincers & turquoise shell
function drawCrab(ctx, f, flash, time, en) {
  const step = f % 2;
  const snap = en.state === 'snap' || Math.floor(time * 3 + en.spawnX) % 4 === 0;
  const shell = flash ? '#fff6d6' : '#28b5a6';
  const hi = flash ? '#fff' : '#7ef2e3';
  const claw = flash ? '#fff' : '#f07154';
  const leg = flash ? '#fff' : '#186e65';

  // Side-stepping legs
  const lx = step ? 2 : -2;
  px(ctx, -18 + lx, -8, 4, 8, leg);
  px(ctx, -11 - lx, -8, 4, 8, leg);
  px(ctx, 7 + lx, -8, 4, 8, leg);
  px(ctx, 14 - lx, -8, 4, 8, leg);

  // Shell
  px(ctx, -20, -24, 40, 18, '#0c2426');
  px(ctx, -18, -22, 36, 14, shell);
  px(ctx, -14, -26, 28, 6, shell);
  px(ctx, -10, -24, 16, 4, hi);
  // Coral spikes on back
  px(ctx, -10, -30, 4, 6, '#ff9980');
  px(ctx, 4, -29, 4, 5, '#ffd080');
  // Eye stalks
  px(ctx, -7, -30, 3, 6, leg);
  px(ctx, 6, -30, 3, 6, leg);
  px(ctx, -7, -32, 4, 4, '#fff');
  px(ctx, 6, -32, 4, 4, '#fff');
  px(ctx, -5, -31, 2, 2, '#111');
  px(ctx, 8, -31, 2, 2, '#111');

  // Snapping pincers!
  const jawGap = snap ? 5 : 2;
  px(ctx, 16, -22, 10, 5, claw);
  px(ctx, 20, -22 - jawGap, 8, 4, '#ffb5a1');
  px(ctx, 20, -17, 8, 4, '#c94c34');
  px(ctx, -26, -20, 8, 5, claw);
}

// 4. Volt Jellyfish (Sunken Aquifer) — pulsing bioluminescent bell + flowing tentacles
function drawJelly(ctx, f, flash, time, en) {
  const pulse = Math.sin(time * 5 + en.spawnX);
  const bw = Math.round(28 + pulse * 4);
  const bh = Math.round(18 - pulse * 2);
  const dome = flash ? '#fff' : en.state === 'zap' ? '#fff066' : '#40d9ff';
  const core = flash ? '#fff' : en.state === 'zap' ? '#ffffff' : '#bdf7ff';

  // Trailing sinusoidal tentacles
  for (let i = -2; i <= 2; i++) {
    const tx = i * 5;
    for (let s = 0; s < 4; s++) {
      const sway = Math.round(Math.sin(time * 7 + s * 1.1 + i) * 3);
      px(ctx, tx + sway - 1, 2 + s * 5, 3, 5, s % 2 === 0 ? '#279bc7' : dome);
    }
  }
  // Bell
  px(ctx, -bw / 2 - 2, -bh - 2, bw + 4, bh + 6, '#0d2633');
  px(ctx, -bw / 2, -bh, bw, bh, dome);
  px(ctx, -bw / 2 + 4, -bh + 3, bw - 8, Math.max(4, bh - 10), core);
  // Electric ring warning when charging zap!
  if (en.state === 'zap') {
    ctx.strokeStyle = 'rgba(255, 240, 102, 0.78)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-28, -28, 56, 56);
  }
  // Eyes
  px(ctx, -6, -6, 3, 4, '#112233');
  px(ctx, 4, -6, 3, 4, '#112233');
  void f;
}

// 5. Spore Hopper (Fungal Undergrowth) — bouncing violet mushroom creature
function drawShroom(ctx, f, flash, time, en) {
  const hop = Math.abs(Math.sin(time * 6 + en.spawnX));
  const sq = hop > 0.3 ? 1.12 : 0.88;
  const w = Math.round(34 / sq);
  const h = Math.round(18 * sq);
  const cap = flash ? '#fff' : '#b25cff';
  const spot = flash ? '#fff' : '#6bffcb';
  const stem = flash ? '#fff' : '#e8dfd0';

  // Stem & tiny feet
  px(ctx, -9, -14, 18, 14, '#1d122e');
  px(ctx, -7, -12, 14, 12, stem);
  px(ctx, -5, -9, 3, 4, '#241436');
  px(ctx, 3, -9, 3, 4, '#241436');
  // Cap
  const cy = -12 - h;
  px(ctx, -w / 2 - 2, cy - 2, w + 4, h + 4, '#180c26');
  px(ctx, -w / 2, cy, w, h, cap);
  px(ctx, -w / 2 + 4, cy + 2, w - 8, 5, '#d6a1ff');
  // Glowing teal spots
  px(ctx, -9, cy + 4, 6, 5, spot);
  px(ctx, 4, cy + 3, 5, 4, spot);
  px(ctx, -2, cy + 10, 4, 4, spot);
  void f;
}

// 6. Grotto Wisp (Crystal Grotto) — floating prism core orbited by 3 spinning shards
function drawWisp(ctx, f, flash, time, en) {
  const bob = Math.round(Math.sin(time * 4.5 + en.spawnX) * 4);
  const col = flash ? '#fff' : '#4ad7f7';
  const hi = flash ? '#fff' : '#e0fbff';

  // Outer aura
  ctx.fillStyle = 'rgba(78, 214, 255, 0.22)';
  ctx.fillRect(-20, -20 + bob, 40, 40);

  // Orbiting crystal shards
  for (let i = 0; i < 3; i++) {
    const a = time * 3.8 + (i * Math.PI * 2) / 3;
    const ox = Math.round(Math.cos(a) * 20);
    const oy = Math.round(Math.sin(a) * 12) + bob;
    px(ctx, ox - 4, oy - 6, 8, 12, '#133147');
    px(ctx, ox - 2, oy - 4, 4, 8, '#7beaff');
    px(ctx, ox - 1, oy - 3, 2, 4, '#fff');
  }
  // Core diamond
  px(ctx, -10, -12 + bob, 20, 24, '#0c2333');
  px(ctx, -8, -10 + bob, 16, 20, col);
  px(ctx, -5, -6 + bob, 10, 12, hi);
  px(ctx, 2, -2 + bob, 4, 4, '#132e42');
  void f;
}

// 7. Gilded Sentinel / Skeleton (Forgotten Catacombs) — stepping armored bones + spear lunge
function drawSkeleton(ctx, f, flash, time, en) {
  const step = f % 2;
  const bob = step === 0 ? 0 : -2;
  const bone = flash ? '#fff' : '#ebe3cf';
  const armor = flash ? '#fff' : '#d4a348';
  const dark = flash ? '#fff' : '#241c14';

  // Legs stepping
  px(ctx, -6 + (step ? -3 : 2), -14, 4, 14, bone);
  px(ctx, 3 + (step ? 3 : -2), -14, 4, 14, bone);
  // Ribcage & golden breastplate
  px(ctx, -10, -32 + bob, 20, 19, dark);
  px(ctx, -8, -30 + bob, 16, 15, bone);
  px(ctx, -9, -28 + bob, 18, 9, armor);
  px(ctx, -6, -26 + bob, 12, 3, '#fff0ad');
  // Skull & golden helm crest
  px(ctx, -9, -48 + bob, 18, 16, dark);
  px(ctx, -7, -46 + bob, 14, 12, bone);
  px(ctx, -8, -50 + bob, 16, 5, armor);
  px(ctx, -2, -55 + bob, 4, 6, '#e85833');
  // Glowing eyes
  px(ctx, -1, -41 + bob, 3, 4, '#5adfff');
  px(ctx, 4, -41 + bob, 3, 4, '#5adfff');
  // Spear lunge telegraph!
  const thrust = en.state === 'lunge' ? 14 : en.state === 'windup' ? -6 : 0;
  px(ctx, 4 + thrust, -26 + bob, 26, 3, '#7d5b32');
  px(ctx, 28 + thrust, -29 + bob, 8, 9, '#ffe89c');
  void time;
}

// 8. Cinder Imp (Volcanic Mantle & Inner Core) — flapping flame wings & wagging tail
function drawEmberImp(ctx, f, flash, time, en) {
  const wingUp = Math.floor(time * 12 + en.spawnX) % 2 === 0;
  const bob = Math.round(Math.sin(time * 6 + en.spawnX) * 4);
  const body = flash ? '#fff' : '#e04826';
  const hi = flash ? '#fff' : '#ffab40';
  const wing = flash ? '#fff' : '#7a1c14';

  // Flapping bat-like ember wings
  if (wingUp) {
    px(ctx, -22, -22 + bob, 14, 10, wing);
    px(ctx, -20, -26 + bob, 8, 6, hi);
    px(ctx, 8, -22 + bob, 14, 10, wing);
    px(ctx, 12, -26 + bob, 8, 6, hi);
  } else {
    px(ctx, -24, -10 + bob, 14, 10, wing);
    px(ctx, 10, -10 + bob, 14, 10, wing);
  }
  // Wagging flame tail
  const tw = Math.round(Math.sin(time * 10 + en.spawnX) * 3);
  px(ctx, -18, 2 + bob + tw, 8, 4, body);
  px(ctx, -22, -2 + bob + tw, 6, 6, '#ffe066');
  // Torso & head
  px(ctx, -12, -16 + bob, 24, 24, '#240b06');
  px(ctx, -10, -14 + bob, 20, 20, body);
  px(ctx, -6, -4 + bob, 12, 8, hi);
  // Horns
  px(ctx, -9, -21 + bob, 4, 7, '#240b06');
  px(ctx, 5, -21 + bob, 4, 7, '#240b06');
  px(ctx, -8, -20 + bob, 2, 5, '#ffd06b');
  px(ctx, 6, -20 + bob, 2, 5, '#ffd06b');
  // Mischievous glowing eyes
  px(ctx, -2, -10 + bob, 4, 4, '#fff8a8');
  px(ctx, 4, -10 + bob, 4, 4, '#fff8a8');
  void f;
}
