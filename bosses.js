import { BOSSES, PROJECTILE, WORLD } from './config.js';
import { moveBody, makeProjectile, Rat, drawRat } from './enemies.js';

const FLOOR = WORLD.floorY;

// Базовый босс: конечный автомат. Состояние = метод do_<имя>(dt, ctx).
// ctx: { player, world, level }
class Boss {
  constructor(cfg, x) {
    Object.assign(this, { cfg, x, w: cfg.w, h: cfg.h, y: FLOOR - cfg.h, vx: 0, vy: 0, hp: cfg.hp, maxHp: cfg.hp,
      facing: -1, state: 'idle', t: 0, animTime: 0, hitTimer: 0, dead: false, defeated: false });
    this.done = new Set();
  }
  get centerX() { return this.x + this.w / 2; }
  setState(name) { this.state = name; this.t = 0; this.done.clear(); }
  faceTarget(p) { this.facing = p.centerX < this.centerX ? -1 : 1; }
  at(time, fn) { if (this.t >= time && !this.done.has(time)) { this.done.add(time); fn(); } }
  fire(c, opts) { c.world.hostileProjectiles.push(makeProjectile(opts)); }
  takeHit(damage) {
    if (this.state === 'dead') return false;
    this.hp -= damage; this.hitTimer = 0.1; return true;
  }
  update(dt, c) {
    this.t += dt; this.animTime += dt; this.hitTimer = Math.max(0, this.hitTimer - dt);
    if (this.hp <= 0 && this.state !== 'dead') { this.hp = 0; this.defeated = true; this.setState('dead'); }
    this[`do_${this.state}`]?.(dt, c);
    moveBody(this, dt, c.world.solids);
  }
  do_dead() { this.vx = 0; if (this.t > 1.8) this.dead = true; }
  // Горизонтальная волна по земле: её нужно перепрыгнуть
  groundWave(c, dir, wave, speed, pink = false, color = '#9fd8ff') {
    this.fire(c, { x: this.centerX + dir * (this.w / 2), y: FLOOR - wave.h, w: wave.w, h: wave.h,
      vx: dir * speed, ignoreSolids: true, pink, color, life: 5 });
  }
}

// ---------- Уровень 1: Мышиный капитан (2 фазы) ----------
export class CaptainBoss extends Boss {
  constructor(x) { super(BOSSES.captain, x); }
  get phase() { return this.hp > this.maxHp * this.cfg.phaseTwoAt ? 1 : 2; }

  do_idle() {
    this.vx = 0; this.faceTarget(this.target);
    if (this.t > this.cfg.idleTime) this.setState(this.phase === 1 ? 'chase' : 'telegraph');
  }
  do_chase() {
    this.faceTarget(this.target); this.vx = this.facing * this.cfg.chaseSpeed;
    if (this.t > this.cfg.chaseTime) this.setState('summon');
  }
  do_summon(dt, c) {
    this.vx = 0;
    this.at(0.3, () => {   // фаза 1: призыв солдат с краёв арены
      for (let i = 0; i < this.cfg.summonCount; i++) {
        const x = i % 2 ? c.level.arena.right - this.cfg.summonOffset : c.level.arena.left + this.cfg.summonOffset;
        c.world.enemies.push(new Rat(x, FLOOR - 120));
      }
    });
    if (this.t > this.cfg.summonTime) this.setState('idle');
  }
  do_telegraph() {   // фаза 2: замах перед выпадом
    this.vx = 0; this.faceTarget(this.target); this.lungeDir = this.facing;
    if (this.t > this.cfg.telegraphTime) this.setState('lunge');
  }
  do_lunge(dt, c) {
    this.vx = this.lungeDir * this.cfg.lungeSpeed;
    if (this.t > this.cfg.lungeTime) {
      const s = this.cfg.slash;   // в конце выпада шпага шлёт розовый взмах: его можно парировать
      this.fire(c, { x: this.centerX + this.lungeDir * 50, y: this.y + 20, w: s.w, h: s.h, vx: this.lungeDir * s.speed, pink: true, ignoreSolids: true });
      this.vx = 0; this.setState('recover');
    }
  }
  do_recover() { this.vx = 0; if (this.t > this.cfg.recoverTime) this.setState('idle'); }
  update(dt, c) { this.target = c.player; super.update(dt, c); }
  draw(ctx, assets) {
    const anim = { chase: 'walk', summon: 'attack', telegraph: 'idle', lunge: 'leap', recover: 'hurt', dead: 'die' }[this.state] ?? 'idle';
    drawRat(ctx, assets, { ...this, hitTimer: this.hitTimer }, anim, this.cfg.draw);
  }
}

// ---------- Уровень 2: Снежный голем ----------
export class GolemBoss extends Boss {
  constructor(x) { super(BOSSES.golem, x); this.attackIndex = 0; this.throws = 0; }
  get phase() { return this.hp > this.maxHp * this.cfg.phaseTwoAt ? 1 : 2; }

  do_idle(dt, c) {
    this.vx = 0; this.faceTarget(c.player);
    if (this.t > (this.phase === 1 ? this.cfg.cooldown : this.cfg.phaseTwoCooldown)) {
      this.setState(this.attackIndex++ % 2 === 0 ? 'throw' : 'wave');
    }
  }
  throwChunk(c) {   // ледяная глыба летит дугой в игрока; каждая N-я розовая
    const size = this.cfg.chunkSize, flight = this.cfg.chunkFlight, g = PROJECTILE.gravity;
    const sx = this.centerX, sy = this.y;
    const dx = c.player.centerX - sx, dy = c.player.y - sy;
    this.throws++;
    this.fire(c, { x: sx - size / 2, y: sy, w: size, h: size, vx: dx / flight, vy: (dy - 0.5 * g * flight * flight) / flight,
      gravity: true, pink: this.throws % this.cfg.pinkEvery === 0, color: '#bfe6ff' });
  }
  do_throw(dt, c) {
    this.at(this.cfg.chunkWindup, () => this.throwChunk(c));
    if (this.phase === 2) this.at(this.cfg.chunkWindup + 0.35, () => this.throwChunk(c));
    if (this.t > this.cfg.throwTime) this.setState('idle');
  }
  do_wave(dt, c) {   // волна по земле в сторону игрока
    this.at(this.cfg.chunkWindup, () => this.groundWave(c, this.facing, this.cfg.wave, this.cfg.wave.speed));
    if (this.t > this.cfg.throwTime) this.setState('idle');
  }
  draw(ctx) {
    const { x, y, w, h } = this;
    ctx.save();
    ctx.fillStyle = this.hitTimer > 0 ? '#fff' : '#cfe8ff';
    ctx.strokeStyle = '#5b86c0'; ctx.lineWidth = 4;
    ctx.fillRect(x, y + 50, w, h - 50); ctx.strokeRect(x, y + 50, w, h - 50);     // туловище
    ctx.fillRect(x + 35, y, w - 70, 70); ctx.strokeRect(x + 35, y, w - 70, 70);   // голова
    ctx.fillStyle = '#1d3a6b';
    ctx.fillRect(x + 50, y + 24, 14, 14); ctx.fillRect(x + w - 64, y + 24, 14, 14);
    ctx.fillStyle = '#8fd0ff';
    for (let i = 0; i < 4; i++) ctx.fillRect(x + 8 + i * 36, y + 40 - (i % 2) * 14, 18, 28);  // ледяные шипы
    ctx.restore();
  }
}

// ---------- Финал: Семиглавый король (3 фазы) ----------
const PLANS = { 1: ['barrage', 'barrage', 'swarm'], 2: ['slam', 'barrage', 'slam', 'swarm'], 3: ['barrage', 'slam', 'swarm', 'barrage'] };

export class MouseKing extends Boss {
  constructor(x) {
    super(BOSSES.king, x);
    Object.assign(this, { attackIndex: 0, lastPhase: 1, shielded: false, windDir: 1, windTimer: 0, slamCount: 0 });
  }
  get phase() {
    const r = this.hp / this.maxHp;
    return r > this.cfg.phaseTwoAt ? 1 : r > this.cfg.phaseThreeAt ? 2 : 3;
  }
  update(dt, c) {
    if (this.phase === 3 && this.lastPhase === 3 && !this.defeated) {   // метель: ветер меняет направление
      this.windTimer += dt;
      if (this.windTimer > this.cfg.windFlipTime) { this.windTimer = 0; this.windDir *= -1; }
      c.world.wind = this.windDir * this.cfg.windForce;
    }
    super.update(dt, c);
  }
  // Фаза 3: корону не пробить пулями. Попадание снежком оглушает короля — тогда он уязвим.
  takeHit(damage, shot) {
    if (this.state === 'dead' || this.state === 'roar') return false;
    if (this.shielded) {
      if (shot?.kind !== 'snowball') return false;
      this.shielded = false; this.setState('stunned');
    }
    this.hp -= damage; this.hitTimer = 0.1; return true;
  }
  do_idle(dt, c) {
    this.vx = 0; this.faceTarget(c.player);
    if (this.phase !== this.lastPhase) { this.lastPhase = this.phase; this.setState('roar'); return; }
    if (this.t > this.cfg.idleTime) this.setState(PLANS[this.phase][this.attackIndex++ % PLANS[this.phase].length]);
  }
  do_roar(dt, c) {
    this.at(0.1, () => { if (this.phase === 2) this.enterPhaseTwo(c); if (this.phase === 3) this.enterPhaseThree(c); });
    if (this.t > this.cfg.roarTime) this.setState('idle');
  }
  // Пол арены замерзает: скользкий лёд и сугробы, где можно копить снег
  enterPhaseTwo(c) { c.level.arenaFloors.forEach((s, i) => { s.type = i % 3 === 1 ? 'snow' : 'ice'; }); }
  enterPhaseThree() { this.shielded = true; }

  do_barrage(dt, c) {
    this.vx = 0;
    this.at(this.cfg.barrageWindup, () => {   // веер из семи снарядов, центральный розовый
      const n = this.cfg.barrageCount, sx = this.centerX, sy = this.y + 40;
      const base = Math.atan2(c.player.y + c.player.h / 2 - sy, c.player.centerX - sx);
      for (let i = 0; i < n; i++) {
        const a = base + (i - (n - 1) / 2) * this.cfg.barrageSpread / (n - 1);
        this.fire(c, { x: sx - 12, y: sy - 12, vx: Math.cos(a) * this.cfg.projectileSpeed, vy: Math.sin(a) * this.cfg.projectileSpeed, pink: i === Math.floor(n / 2) });
      }
    });
    if (this.t > this.cfg.barrageTime) this.setState('idle');
  }
  do_slam(dt, c) {
    this.vx = 0;
    this.at(this.cfg.slamWindup, () => {
      this.slamCount++;
      this.groundWave(c, -1, this.cfg.wave, this.cfg.slamSpeed, this.slamCount % 2 === 0, '#ff9fc0');
      this.groundWave(c, 1, this.cfg.wave, this.cfg.slamSpeed, this.slamCount % 2 === 1, '#ff9fc0');
    });
    if (this.t > this.cfg.slamTime) this.setState('idle');
  }
  do_swarm(dt, c) {   // стая крыс бежит по полу
    this.vx = 0; this.faceTarget(c.player);
    for (const time of this.cfg.swarmTimes) this.at(time, () => this.groundWave(c, this.facing, this.cfg.swarm, this.cfg.swarmSpeed, false, '#8a4fc0'));
    if (this.t > this.cfg.swarmTime) this.setState('idle');
  }
  do_stunned() { this.vx = 0; if (this.t > this.cfg.stunTime) { this.shielded = this.phase === 3; this.setState('idle'); } }

  draw(ctx, assets) {
    const d = this.cfg.draw;
    const anim = { roar: 'summon', barrage: 'swipe', slam: 'slam', swarm: 'summon', dead: 'die' }[this.state] ?? 'idle';
    assets.drawAnim(ctx, 'king', anim, this.animTime, { x: this.centerX - d.w / 2, y: this.y + this.h - d.h + 6, w: d.w, h: d.h },
      { flip: this.facing < 0, alpha: this.hitTimer > 0 ? 0.6 : 1, fallbackRect: { x: this.x, y: this.y, w: this.w, h: this.h } });
    ctx.save();
    if (this.shielded) {   // щит-корона
      ctx.strokeStyle = '#9fe0ff'; ctx.lineWidth = 4; ctx.globalAlpha = 0.8;
      ctx.beginPath(); ctx.ellipse(this.centerX, this.y + this.h / 2, this.w * 0.8, this.h * 0.65, 0, 0, 7); ctx.stroke();
    }
    if (this.state === 'stunned') {
      ctx.fillStyle = '#ffd86b'; ctx.font = '26px "Courier New", monospace'; ctx.textAlign = 'center';
      ctx.fillText('★ ★ ★', this.centerX, this.y - 10);
    }
    ctx.restore();
  }
}
