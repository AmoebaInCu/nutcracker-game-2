import { ENEMY, PHYSICS, PROJECTILE } from './config.js';

const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// Гравитация и столкновения для врагов и боссов (упрощённая версия игрока)
export function moveBody(b, dt, solids) {
  const prevBottom = b.y + b.h;
  b.vy = Math.min(b.vy + PHYSICS.gravity * dt, PHYSICS.maxFallSpeed);
  b.x += b.vx * dt;
  for (const s of solids) {
    if (s.solid && !s.oneWay && overlaps(b, s)) { b.x = b.vx > 0 ? s.x - b.w : s.x + s.w; b.vx = 0; }
  }
  b.y += b.vy * dt;
  b.onGround = false;
  for (const s of solids) {
    if (!s.solid || !overlaps(b, s)) continue;
    if (b.vy >= 0) {
      if (s.oneWay && prevBottom > s.y + 16) continue;
      b.y = s.y - b.h; b.vy = 0; b.onGround = true;
    } else if (!s.oneWay) { b.y = s.y + s.h; b.vy = 0; }
  }
}

export function makeProjectile(o) {
  return {
    w: PROJECTILE.size, h: PROJECTILE.size, vx: 0, vy: 0, damage: 1, pink: false,
    gravity: false, ignoreSolids: false, life: PROJECTILE.lifetime, dead: false, color: null,
    onParried() { this.dead = true; }, ...o,
  };
}

export function drawRat(ctx, assets, e, anim, size) {
  const dest = { x: e.x + e.w / 2 - size.w / 2, y: e.y + e.h - size.h + 4, w: size.w, h: size.h };
  assets.drawAnim(ctx, 'ratSoldier', anim, e.animTime, dest, {
    flip: e.facing < 0, alpha: e.hitTimer > 0 ? 0.55 : 1,
    fallbackRect: { x: e.x, y: e.y, w: e.w, h: e.h },
  });
}

class Enemy {
  constructor(cfg, x, y) {
    Object.assign(this, { x, y, w: cfg.w, h: cfg.h, vx: 0, vy: 0, hp: cfg.hp, facing: -1,
      dead: false, dying: false, deathTimer: 0, hitTimer: 0, animTime: 0, cfg });
  }
  get centerX() { return this.x + this.w / 2; }
  get alive() { return this.hp > 0; }
  takeHit(damage) { if (!this.alive) return false; this.hp -= damage; this.hitTimer = ENEMY.hitFlash; return true; }
  tickDeath(dt, c) {
    if (!this.dying) { this.dying = true; this.animTime = 0; this.vx = 0; }
    this.deathTimer += dt; this.animTime += dt;
    moveBody(this, dt, c.world.solids);
    if (this.deathTimer > 0.9) this.dead = true;
  }
}

export class Rat extends Enemy {
  constructor(x, y) { super(ENEMY.rat, x, y); }
  update(dt, c) {
    if (!this.alive) return this.tickDeath(dt, c);
    this.hitTimer = Math.max(0, this.hitTimer - dt); this.animTime += dt;
    const dx = c.player.centerX - this.centerX;
    this.sees = Math.abs(dx) < this.cfg.sight;
    this.facing = dx < 0 ? -1 : 1;
    this.vx = this.sees ? this.facing * this.cfg.speed : 0;
    moveBody(this, dt, c.world.solids);
    // Крысы грызут снежные стены, которые преграждают путь
    for (const s of c.world.solids) {
      if (s.isSnowWall && s.solid && overlaps({ x: this.x - 4, y: this.y, w: this.w + 8, h: this.h }, s)) {
        s.hp -= this.cfg.wallDamagePerSec * dt;
      }
    }
  }
  draw(ctx, assets) { drawRat(ctx, assets, this, !this.alive ? 'die' : this.sees ? 'walk' : 'idle', this.cfg.draw); }
}

// Элитный страж: стоит на месте и стреляет; каждый N-й снаряд розовый
export class Guard extends Enemy {
  constructor(x, y) { super(ENEMY.guard, x, y); this.fireTimer = 1; this.shots = 0; this.pose = 0; }
  update(dt, c) {
    if (!this.alive) return this.tickDeath(dt, c);
    this.hitTimer = Math.max(0, this.hitTimer - dt); this.animTime += dt;
    this.pose = Math.max(0, this.pose - dt);
    const dx = c.player.centerX - this.centerX;
    this.facing = dx < 0 ? -1 : 1;
    this.sees = Math.abs(dx) < this.cfg.sight;
    this.fireTimer -= dt;
    if (this.sees && this.fireTimer <= 0) {
      this.fireTimer = this.cfg.fireCooldown;
      this.pose = this.cfg.attackPose;
      this.shots++;
      c.world.hostileProjectiles.push(makeProjectile({
        x: this.facing > 0 ? this.x + this.w : this.x - PROJECTILE.size, y: this.y + 18,
        vx: this.facing * this.cfg.projectileSpeed, pink: this.shots % this.cfg.pinkEvery === 0,
      }));
    }
    moveBody(this, dt, c.world.solids);
  }
  draw(ctx, assets) { drawRat(ctx, assets, this, !this.alive ? 'die' : this.pose > 0 ? 'attack' : 'idle', this.cfg.draw); }
}
