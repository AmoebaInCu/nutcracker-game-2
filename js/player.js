/*
 * ИГРОК (Щелкунчик)
 *
 * Контракт с остальным кодом:
 *   player.update(dt, input, world)
 *   input: isDown(action), wasPressed(action)       (см. input.js)
 *   world: {
 *     solids:      [{x,y,w,h, type, solid, oneWay?}]   — платформы; solid=false = исчезла
 *     parryables:  [{x,y,w,h, pink:true, parried?, onParried?()}]
 *     spawnPlayerShot(shot)                            — пуля или снежок
 *     hostileProjectiles: [{x,y,w,h,pink?,dead?}]      — вражеские снаряды (аура их гасит)
 *     onSnowImpact?(player), onParry?(player, obj)     — необязательные хуки
 *   }
 * player.standingOn — платформа под ногами (уровень по ней запускает таймер хрупкой платформы).
 * draw() рисует в мировых координатах: камера применяется снаружи через ctx.translate.
 */

import { PLAYER, PHYSICS, SURFACES, DEBUG } from './config.js';

const approach = (value, target, delta) =>
  value < target ? Math.min(value + delta, target) : Math.max(value - delta, target);

const overlaps = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function circleTouchesRect(cx, cy, radius, r) {
  const nearestX = Math.max(r.x, Math.min(cx, r.x + r.w));
  const nearestY = Math.max(r.y, Math.min(cy, r.y + r.h));
  return (cx - nearestX) ** 2 + (cy - nearestY) ** 2 <= radius * radius;
}

// Отрисовка стены: с потерей hp появляются трещины, перед таянием стена мигает.
export function drawSnowWall(ctx, wall) {
  if (wall.life < 2 && Math.floor(wall.life * 8) % 2 === 0) return;
  ctx.save();
  ctx.fillStyle = '#e8f2ff';
  ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
  ctx.fillStyle = '#b9d4f5';
  ctx.fillRect(wall.x + wall.w * 0.7, wall.y, wall.w * 0.3, wall.h);
  ctx.strokeStyle = '#6f93c4';
  ctx.lineWidth = 2;
  ctx.strokeRect(wall.x + 1, wall.y + 1, wall.w - 2, wall.h - 2);
  const cracks = Math.floor((1 - wall.hp / wall.maxHp) * 5);
  for (let i = 0; i < cracks; i++) {
    const y = wall.y + (wall.h / 6) * (i + 1);
    ctx.beginPath();
    ctx.moveTo(wall.x + 4, y);
    ctx.lineTo(wall.x + wall.w / 2, y + 10);
    ctx.lineTo(wall.x + wall.w - 4, y);
    ctx.stroke();
  }
  ctx.restore();
}

export class Player {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.w = PLAYER.width; this.h = PLAYER.height;
    this.vx = 0; this.vy = 0;
    this.facing = 1;

    this.hp = PLAYER.maxHP;
    this.dead = false;
    this.invulnTimer = 0;
    this.hurtTimer = 0;

    this.onGround = false;
    this.standingOn = null;
    this.groundSpeedMultiplier = 1;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.isJumpingUp = false;

    this.dashTimer = 0;
    this.dashCooldownTimer = 0;
    this.dashAvailable = true;
    this.dashDirection = 1;

    this.shootCooldownTimer = 0;
    this.shootPoseTimer = 0;

    this.isBurrowed = false;
    this.snowCharge = 0;
    this.superCharge = 0;

    this.walls = [];               // построенные снежные стены
    this.buildCooldownTimer = 0;
    this.auraTimer = 0;
    this.auraHitsLeft = 0;
    this.auraCooldownTimer = 0;
    this.clock = 0;                // для пульсации ауры

    this.anim = 'idle';
    this.animTime = 0;
  }

  get isDashing() { return this.dashTimer > 0; }
  get isInvulnerable() { return this.invulnTimer > 0 || this.isDashing; }
  get centerX() { return this.x + this.w / 2; }

  update(dt, input, world) {
    if (this.dead) return;
    this.tickTimers(dt);

    const direction = (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0);
    const surface = this.currentSurface();

    this.handleBurrow(dt, input, world.solids, surface);
    this.handleDash(input, direction);
    this.handleJump(input, world);
    this.applyHorizontalMovement(dt, direction, surface);
    this.handleShooting(input, world);
    this.handleSnowTools(input, world);
    this.updateAura(dt, world);
    this.updateWalls(dt, world);
    this.applyGravity(dt);

    this.moveHorizontally(dt, world.solids);
    this.moveVertically(dt, world.solids, world);
    this.updateAnimation(dt);
  }

  currentSurface() {
    return SURFACES[this.standingOn?.type] ?? SURFACES.normal;
  }

  tickTimers(dt) {
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.dashTimer = Math.max(0, this.dashTimer - dt);
    this.dashCooldownTimer = Math.max(0, this.dashCooldownTimer - dt);
    this.shootCooldownTimer = Math.max(0, this.shootCooldownTimer - dt);
    this.shootPoseTimer = Math.max(0, this.shootPoseTimer - dt);
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    this.buildCooldownTimer = Math.max(0, this.buildCooldownTimer - dt);
    this.auraCooldownTimer = Math.max(0, this.auraCooldownTimer - dt);
    this.clock += dt;
    this.coyoteTimer = this.onGround ? PLAYER.coyoteTime : Math.max(0, this.coyoteTimer - dt);
    if (this.onGround) this.dashAvailable = true;
  }

  // ---------- Закапывание в сугроб: защита от снарядов и накопление снега ----------

  handleBurrow(dt, input, solids, surface) {
    const wantsBurrow = input.isDown('down') && this.onGround && surface.canBurrow && !this.isDashing;

    if (wantsBurrow && !this.isBurrowed) {
      this.setHeight(PLAYER.burrowHeight);
      this.isBurrowed = true;
    } else if (!wantsBurrow && this.isBurrowed) {
      this.setHeight(PLAYER.height);
      if (solids.some((s) => s.solid && !s.oneWay && overlaps(this, s))) {
        this.setHeight(PLAYER.burrowHeight); // над головой потолок — остаёмся внизу
      } else {
        this.isBurrowed = false;
      }
    }

    if (this.isBurrowed) {
      const cfg = PLAYER.snowball;
      this.snowCharge = Math.min(cfg.maxCharge, this.snowCharge + cfg.gatherRate * dt);
    }
  }

  setHeight(newHeight) {
    const bottom = this.y + this.h; // ноги остаются на месте
    this.h = newHeight;
    this.y = bottom - newHeight;
  }

  // ---------- Рывок ----------

  handleDash(input, direction) {
    if (this.isBurrowed || !input.wasPressed('dash')) return;
    if (this.dashCooldownTimer > 0 || !this.dashAvailable) return;
    this.dashDirection = direction || this.facing;
    this.facing = this.dashDirection;
    this.dashTimer = PLAYER.dashDuration;
    this.dashCooldownTimer = PLAYER.dashCooldown;
    this.dashAvailable = false;
    this.vy = 0;
  }

  // ---------- Прыжок и парирование ----------

  handleJump(input, world) {
    const pressed = input.wasPressed('jump');
    if (pressed) this.jumpBufferTimer = PLAYER.jumpBufferTime;
    if (this.isBurrowed) return;

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.vy = -PLAYER.jumpVelocity;
      this.isJumpingUp = true;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
    } else if (pressed && !this.onGround && this.tryParry(world)) {
      this.jumpBufferTimer = 0;
    }

    // Переменная высота прыжка: отпустили кнопку на подъёме — гасим скорость
    if (this.isJumpingUp && this.vy < 0 && !input.isDown('jump')) {
      this.vy *= PLAYER.jumpCutMultiplier;
      this.isJumpingUp = false;
    }
    if (this.vy >= 0) this.isJumpingUp = false;
  }

  tryParry(world) {
    const reach = PLAYER.parry.reach;
    const zone = { x: this.x - reach, y: this.y - reach, w: this.w + reach * 2, h: this.h + reach * 2 };
    for (const obj of world.parryables ?? []) {
      if (!obj.pink || obj.parried || !overlaps(zone, obj)) continue;
      obj.parried = true;
      obj.onParried?.(this);
      this.vy = -PLAYER.parry.bounce;
      this.dashAvailable = true;
      this.superCharge = Math.min(PLAYER.parry.maxSuper, this.superCharge + PLAYER.parry.superGain);
      world.onParry?.(this, obj);
      return true;
    }
    return false;
  }

  // ---------- Движение по горизонтали (учитывает лёд и глубокий снег) ----------

  applyHorizontalMovement(dt, direction, surface) {
    if (this.isDashing) { this.vx = this.dashDirection * PLAYER.dashSpeed; return; }
    if (this.isBurrowed) { this.vx = 0; return; }
    if (this.hurtTimer > 0) return; // во время оглушения управление отключено, работает только инерция

    if (this.onGround) this.groundSpeedMultiplier = surface.speedMultiplier;
    const accel = this.onGround ? surface.accel : PLAYER.airAccel;
    const friction = this.onGround ? surface.friction : PLAYER.airFriction;

    if (direction !== 0) {
      this.facing = direction;
      const maxSpeed = PLAYER.runSpeed * this.groundSpeedMultiplier;
      this.vx = approach(this.vx, direction * maxSpeed, accel * dt);
    } else {
      this.vx = approach(this.vx, 0, friction * dt); // на льду friction мала — скользим
    }
  }

  // ---------- Стрельба и снежки ----------

  handleShooting(input, world) {
    if (this.isBurrowed || this.isDashing) return;

    if (input.isDown('shoot') && this.shootCooldownTimer <= 0) {
      const b = PLAYER.bullet;
      const aimUp = input.isDown('up');
      world.spawnPlayerShot({
        kind: 'bullet',
        x: this.centerX + (aimUp ? 0 : this.facing * b.muzzleX) - b.width / 2,
        y: aimUp ? this.y - b.height : this.y + b.muzzleY,
        w: aimUp ? b.height : b.width,
        h: aimUp ? b.width : b.height,
        vx: aimUp ? 0 : this.facing * b.speed,
        vy: aimUp ? -b.speed : 0,
        damage: b.damage,
        life: b.life,
        gravity: false,
      });
      this.shootCooldownTimer = PLAYER.shootCooldown;
      this.shootPoseTimer = PLAYER.shootPoseTime;
    }

    const sb = PLAYER.snowball;
    if (input.wasPressed('throw') && this.snowCharge >= sb.minChargeToThrow) {
      const charges = Math.floor(this.snowCharge);
      world.spawnPlayerShot({
        kind: 'snowball',
        x: this.centerX - sb.size / 2, y: this.y + 10, w: sb.size, h: sb.size,
        vx: this.facing * sb.speedX, vy: -sb.speedY,
        damage: charges * sb.damagePerCharge,
        life: 3, gravity: true,
      });
      this.snowCharge = 0;
      this.shootPoseTimer = PLAYER.shootPoseTime;
    }
  }

  // ---------- Снежные инструменты: стена-убежище и аура-щит ----------

  handleSnowTools(input, world) {
    if (this.isBurrowed || this.isDashing) return;
    const { wall, aura } = PLAYER.snowTools;

    if (input.wasPressed('build') && this.onGround && this.buildCooldownTimer <= 0 &&
        this.snowCharge >= wall.cost && this.buildWall(world)) {
      this.snowCharge -= wall.cost;
      this.buildCooldownTimer = wall.cooldown;
    }

    if (input.wasPressed('aura') && this.auraTimer <= 0 && this.auraCooldownTimer <= 0 &&
        this.snowCharge >= aura.cost) {
      this.snowCharge -= aura.cost;
      this.auraTimer = aura.duration;
      this.auraHitsLeft = aura.maxHits;
      this.auraCooldownTimer = aura.cooldown;
    }
  }

  // Стена — обычная твёрдая платформа: блокирует снаряды врагов, на неё можно залезть.
  buildWall(world) {
    const cfg = PLAYER.snowTools.wall;
    const x = this.facing > 0 ? this.x + this.w + cfg.gap : this.x - cfg.gap - cfg.width;
    const wall = {
      x, y: this.y + this.h - cfg.height, w: cfg.width, h: cfg.height,
      type: 'snowWall', solid: true, isSnowWall: true,
      hp: cfg.hp, maxHp: cfg.hp, life: cfg.lifetime,
    };
    if (world.solids.some((s) => s.solid && overlaps(wall, s))) return false; // нет места
    if (this.walls.length >= cfg.maxActive) this.removeWall(this.walls[0], world);
    this.walls.push(wall);
    world.solids.push(wall);
    return true;
  }

  removeWall(wall, world) {
    wall.solid = false;
    this.walls = this.walls.filter((w) => w !== wall);
    const index = world.solids.indexOf(wall);
    if (index >= 0) world.solids.splice(index, 1);
  }

  updateWalls(dt, world) {
    for (const wall of [...this.walls]) {
      wall.life -= dt;
      if (wall.life <= 0 || wall.hp <= 0) this.removeWall(wall, world);
    }
  }

  // Аура гасит обычные снаряды в радиусе. Розовые не трогает — их нужно парировать.
  updateAura(dt, world) {
    if (this.auraTimer <= 0) return;
    this.auraTimer -= dt;
    const radius = PLAYER.snowTools.aura.radius;
    const cx = this.centerX, cy = this.y + this.h / 2;
    for (const p of world.hostileProjectiles ?? []) {
      if (p.dead || p.pink || !circleTouchesRect(cx, cy, radius, p)) continue;
      p.dead = true;
      world.onAuraBlock?.(this, p);
      this.absorbAuraHit();
      if (this.auraTimer <= 0) break;
    }
  }

  absorbAuraHit() {
    this.auraHitsLeft -= 1;
    if (this.auraHitsLeft <= 0) this.auraTimer = 0;
  }

  drawAura(ctx) {
    if (this.auraTimer <= 0) return;
    const cfg = PLAYER.snowTools.aura;
    const fade = Math.min(1, this.auraTimer / cfg.fadeTime);
    const radius = cfg.radius * (1 + Math.sin(this.clock * 8) * 0.04);
    ctx.save();
    ctx.beginPath();
    ctx.arc(this.centerX, this.y + this.h / 2, radius, 0, Math.PI * 2);
    ctx.globalAlpha = 0.3 * fade;
    ctx.fillStyle = '#cfe8ff';
    ctx.fill();
    ctx.globalAlpha = 0.9 * fade;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // ---------- Физика ----------

  applyGravity(dt) {
    if (this.isDashing) { this.vy = this.onGround ? PHYSICS.groundStickSpeed : 0; return; }
    this.vy = Math.min(this.vy + PHYSICS.gravity * dt, PHYSICS.maxFallSpeed);
  }

  moveHorizontally(dt, solids) {
    this.x += this.vx * dt;
    for (const s of solids) {
      if (!s.solid || s.oneWay || !overlaps(this, s)) continue;
      this.x = this.vx > 0 ? s.x - this.w : s.x + s.w;
      this.vx = 0;
    }
  }

  moveVertically(dt, solids, world) {
    const previousBottom = this.y + this.h;
    const impactSpeed = this.vy;
    const wasOnGround = this.onGround;

    this.y += this.vy * dt;
    this.onGround = false;
    this.standingOn = null;

    for (const s of solids) {
      if (!s.solid || !overlaps(this, s)) continue;
      if (this.vy >= 0) {
        // Проходная платформа: приземляемся, только если до этого были выше неё
        if (s.oneWay && previousBottom > s.y + PLAYER.oneWayTolerance) continue;
        this.y = s.y - this.h;
        this.onGround = true;
        this.standingOn = s;
        this.vy = 0;
        if (!wasOnGround) this.onLand(impactSpeed, s, world);
      } else if (!s.oneWay) {
        this.y = s.y + s.h; // ударились головой
        this.vy = 0;
      }
    }
  }

  onLand(impactSpeed, platform, world) {
    if (impactSpeed < PHYSICS.fallDamageSpeed) return;
    if (SURFACES[platform.type]?.absorbsFall) {
      world.onSnowImpact?.(this); // сугроб гасит удар — урона нет
    } else {
      this.takeDamage(1, { source: 'fall' });
    }
  }

  // ---------- Урон ----------

  // source: 'enemy' | 'projectile' | 'fall'. Зарытый в сугроб игрок не получает урон от снарядов.
  takeDamage(amount, { fromX = null, source = 'enemy' } = {}) {
    if (this.dead || this.isInvulnerable) return false;
    if (this.isBurrowed && source === 'projectile') return false;
    if (this.auraTimer > 0 && source !== 'fall') { this.absorbAuraHit(); return false; }

    this.hp -= amount;
    this.invulnTimer = PLAYER.hurt.invulnTime;
    this.hurtTimer = PLAYER.hurt.stunTime;
    if (fromX !== null) this.vx = (this.centerX < fromX ? -1 : 1) * PLAYER.hurt.knockbackX;
    this.vy = -PLAYER.hurt.knockbackY;
    if (this.hp <= 0) this.dead = true;
    return true;
  }

  // ---------- Анимация и отрисовка ----------

  updateAnimation(dt) {
    let next = 'idle';
    if (this.isDashing) next = 'dash';
    else if (this.shootPoseTimer > 0) next = 'shoot';
    else if (!this.onGround) next = this.vy < 0 ? 'jump' : 'fall';
    else if (Math.abs(this.vx) > 20) next = 'run';

    if (next !== this.anim) { this.anim = next; this.animTime = 0; }
    else this.animTime += dt;
  }

  draw(ctx, assets) {
    this.drawAura(ctx);
    const flicker = this.invulnTimer > 0 && !this.isDashing &&
      Math.floor(this.invulnTimer * PLAYER.hurt.flickerHz) % 2 === 0;
    if (flicker) return;

    if (this.isBurrowed) {
      ctx.save();
      ctx.fillStyle = '#e8f2ff';
      ctx.beginPath();
      ctx.ellipse(this.centerX, this.y + this.h, this.w * 0.9, this.h, 0, Math.PI, 0);
      ctx.fill();
      ctx.restore();
    } else {
      const r = PLAYER.render;
      const dest = {
        x: this.centerX - r.drawWidth / 2,
        y: this.y + this.h - r.drawHeight + r.footOffsetY,
        w: r.drawWidth, h: r.drawHeight,
      };
      assets.drawAnim(ctx, 'player', this.anim, this.animTime, dest, {
        flip: this.facing < 0,
        fallbackRect: { x: this.x, y: this.y, w: this.w, h: this.h }, // заглушка = хитбокс
      });
    }

    if (DEBUG.showHitboxes) {
      ctx.strokeStyle = '#0f0';
      ctx.strokeRect(this.x, this.y, this.w, this.h);
    }
  }
}
