// Sprite atlas loader & crisp nearest-neighbor pixel-art frame renderer
const state = {
  loaded: false,
  manifest: null,
  playerImg: null,
  enemiesImg: null,
  portraitImg: null,
};

export async function loadSprites() {
  const [manifest, playerImg, enemiesImg, portraitImg] = await Promise.all([
    fetch('assets/sprites/manifest.json?v=9').then((r) => r.json()),
    loadImg('assets/sprites/player_sheet.png?v=9'),
    loadImg('assets/sprites/enemies_sheet.png?v=9'),
    loadImg('assets/sprites/player_portrait.png?v=9'),
  ]);
  state.manifest = manifest;
  state.playerImg = playerImg;
  state.enemiesImg = enemiesImg;
  state.portraitImg = portraitImg;
  state.loaded = true;
  return state;
}

function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

export function spritesReady() {
  return state.loaded;
}

export function drawPlayerFrame(
  ctx, row, frameIdx, cx, footY,
  scale = 1.56, flipX = false, alpha = 1.0, hitFlash = false,
  sx = 1, sy = 1, tilt = 0, bobY = 0
) {
  if (!state.loaded) return;
  const frames = state.manifest.player.rows[row] || state.manifest.player.rows.idle;
  const f = frames[Math.max(0, Math.min(frames.length - 1, Math.floor(frameIdx) % frames.length))];
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(cx, footY + bobY);
  if (tilt) ctx.rotate(tilt);
  ctx.scale((flipX ? -1 : 1) * scale * sx, scale * sy);
  ctx.globalAlpha = alpha;
  if (hitFlash) ctx.filter = 'brightness(2.5) saturate(0.2)';
  // Crisp pixel cells bottom-center anchored with 1px bottom margin
  ctx.drawImage(
    state.playerImg,
    f.x, f.y, f.w, f.h,
    -f.w / 2, -f.h + 1, f.w, f.h
  );
  ctx.restore();
}

export function drawEnemyFrame(
  ctx, kind, frameIdx, cx, anchorY,
  scale = 1.0, flipX = false, hitFlash = false, centerAnchor = false,
  alpha = 1.0, sx = 1, sy = 1, tilt = 0, bobY = 0
) {
  if (!state.loaded) return;
  const frames = state.manifest.enemies.rows[kind];
  if (!frames) return;
  const f = frames[Math.max(0, Math.min(frames.length - 1, Math.floor(frameIdx) % frames.length))];
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(cx, anchorY + bobY);
  if (tilt) ctx.rotate(tilt);
  ctx.scale((flipX ? -1 : 1) * scale * sx, scale * sy);
  ctx.globalAlpha = alpha;
  if (hitFlash) ctx.filter = 'brightness(2.4) contrast(1.1)';
  if (centerAnchor) {
    ctx.drawImage(
      state.enemiesImg,
      f.x, f.y, f.w, f.h,
      -f.w / 2, -f.h / 2, f.w, f.h
    );
  } else {
    // Bottom-center anchored with 2px bottom margin
    ctx.drawImage(
      state.enemiesImg,
      f.x, f.y, f.w, f.h,
      -f.w / 2, -f.h + 2, f.w, f.h
    );
  }
  ctx.restore();
}
