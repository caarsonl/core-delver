export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.texts = [];
    this.rings = [];
  }

  clear() {
    this.particles.length = 0;
    this.texts.length = 0;
    this.rings.length = 0;
  }

  burst(x, y, count, color, speed = 180, life = 0.45, size = 4, gravity = 520, spread = Math.PI * 2, angle = 0) {
    if (this.particles.length > 360) {
      this.particles.splice(0, this.particles.length - 320);
    }
    for (let i = 0; i < count; i++) {
      const a = angle + (Math.random() - 0.5) * spread;
      const spd = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (gravity > 0 ? 45 : 0),
        life: life * (0.65 + Math.random() * 0.5),
        maxLife: life,
        size: Math.max(2, Math.round(size * (0.7 + Math.random() * 0.7))),
        color,
        gravity,
      });
    }
  }

  ring(x, y, color, maxRadius = 60, life = 0.35, width = 4) {
    if (this.rings.length > 24) this.rings.shift();
    this.rings.push({ x, y, r: 8, maxRadius, life, maxLife: life, color, width });
  }

  text(x, y, str, color = '#fff', size = 12, life = 0.85) {
    if (this.texts.length > 28) this.texts.shift();
    this.texts.push({ x, y, vy: -48, str, color, size: Math.max(9, Math.min(13, Math.round(size * 0.72))), life, maxLife: life });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.rings.splice(i, 1);
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      r.r = 8 + (r.maxRadius - 8) * (1 - (1 - t) * (1 - t));
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.texts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= 0.93;
    }
  }

  draw(ctx) {
    // Crisp square pixel particles
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      const s = Math.max(2, Math.round(p.size * (0.45 + 0.55 * a)));
      ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s);
    }
    ctx.globalAlpha = 1;

    // Stepped pixel rings (octagonal blocks)
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      const a = Math.max(0, r.life / r.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = r.color;
      const steps = 16;
      const sz = Math.max(3, Math.round(r.width * a) + 1);
      for (let k = 0; k < steps; k++) {
        const ang = (k / steps) * Math.PI * 2;
        const px = Math.round(r.x + Math.cos(ang) * r.r);
        const py = Math.round(r.y + Math.sin(ang) * r.r);
        ctx.fillRect(px - Math.floor(sz / 2), py - Math.floor(sz / 2), sz, sz);
      }
    }
    ctx.globalAlpha = 1;

    // Classic pixel font floating combat numbers
    for (let i = 0; i < this.texts.length; i++) {
      const t = this.texts[i];
      const a = Math.max(0, Math.min(1, (t.life / t.maxLife) * 1.4));
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `${t.size}px "Press Start 2P", monospace`;
      ctx.textAlign = 'center';
      const tx = Math.round(t.x);
      const ty = Math.round(t.y);
      ctx.fillStyle = '#0e0c0a';
      ctx.fillText(t.str, tx + 2, ty + 2);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, tx, ty);
      ctx.restore();
    }
  }
}
