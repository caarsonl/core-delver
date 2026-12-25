// Sprite atlas loader & crisp renderer for the extracted miner and enemy sheets
const state = {
  loaded: false,
  manifest: null,
  playerImg: null,
  enemiesImg: null,
  portraitImg: null,
};

export async function loadSprites() {
  const [manifest, playerImg, enemiesImg, portraitImg] = await Promise.all([
    fetch('assets/sprites/manifest.json').then((r) => r.json()),
    loadImg('assets/sprites/player_sheet.png'),
    loadImg('assets/sprites/enemies_sheet.png'),
    loadImg('assets/sprites/player_portrait.png'),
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

export function drawPlayerFrame(ctx, row, frameIdx, cx, footY, scale = 1.0, flipX = false, alpha = 1.0, hitFlash = false, sx = 1, sy = 1) {
  if (!state.loaded) return;
  const frames = state.manifest.player.rows[row] || state.manifest.player.rows.idle;
  const f = frames[Math.max(0, Math.min(frames.length - 1, Math.floor(frameIdx) % frames.length))];
  ctx.save();
  ctx.translate(cx, footY);
  ctx.scale((flipX ? -1 : 1) * scale * sx, scale * sy);
  ctx.globalAlpha = alpha;
  if (hitFlash) ctx.filter = 'brightness(2.4) saturate(0.2)';
  // Frames are bottom-center anchored with 2px padding at bottom
  ctx.drawImage(
    state.playerImg,
    f.x, f.y, f.w, f.h,
    -f.w / 2, -f.h + 2, f.w, f.h
  );
  ctx.restore();
}

export function drawEnemyFrame(ctx, kind, frameIdx, cx, anchorY, scale = 1.0, flipX = false, hitFlash = false, centerAnchor = false, alpha = 1.0) {
  if (!state.loaded) return;
  const frames = state.manifest.enemies.rows[kind];
  if (!frames) return;
  const f = frames[Math.max(0, Math.min(frames.length - 1, Math.floor(frameIdx) % frames.length))];
  ctx.save();
  ctx.translate(cx, anchorY);
  ctx.scale((flipX ? -1 : 1) * scale, scale);
  ctx.globalAlpha = alpha;
  if (hitFlash) ctx.filter = 'brightness(2.3) contrast(1.1)';
  if (centerAnchor) {
    ctx.drawImage(
      state.enemiesImg,
      f.x, f.y, f.w, f.h,
      -f.w / 2, -f.h / 2, f.w, f.h
    );
  } else {
    // Bottom-center anchored with 4px bottom margin
    ctx.drawImage(
      state.enemiesImg,
      f.x, f.y, f.w, f.h,
      -f.w / 2, -f.h + 4, f.w, f.h
    );
  }
  ctx.restore();
}
