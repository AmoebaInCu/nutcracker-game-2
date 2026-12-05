// ВРЕМЕННАЯ ПЕСОЧНИЦА для проверки игрока и снежных механик.
// На следующем шаге заменим на полноценный цикл: состояния, уровни, камера, HUD.

import { CANVAS, TIMING, PLAYER } from './config.js';
import { Assets } from './assets.js';
import { Input } from './input.js';
import { Player, drawSnowWall } from './player.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;

const assets = new Assets();
const input = new Input();

const LEVEL_WIDTH = 3200;
const FLOOR_Y = 600;
const surfaceColors = { normal: '#3b3f6b', ice: '#4aa3ff', snow: '#e8f2ff', fragile: '#9a8fb8' };

const solids = [
  { x: 0,    y: FLOOR_Y, w: 900,  h: 120, type: 'normal',  solid: true },
  { x: 900,  y: FLOOR_Y, w: 600,  h: 120, type: 'ice',     solid: true },
  { x: 1500, y: FLOOR_Y, w: 600,  h: 120, type: 'snow',    solid: true },
  { x: 2100, y: FLOOR_Y, w: 1100, h: 120, type: 'normal',  solid: true },
  { x: 500,  y: 470,     w: 200,  h: 24,  type: 'normal',  solid: true, oneWay: true },
  { x: 2300, y: 450,     w: 200,  h: 24,  type: 'fragile', solid: true },
];

// Тестовая турель за сугробами: стреляет по игроку, каждый 4-й снаряд розовый (его можно парировать)
const turret = { x: 2150, y: FLOOR_Y - 70, w: 60, h: 70, hp: 40, fireTimer: 1, shotCount: 0 };
const orbs = [
  { x: 760,  y: 400, w: 30, h: 30, pink: true },
  { x: 1300, y: 380, w: 30, h: 30, pink: true },
];

const world = {
  solids,
  parryables: [],
  hostileProjectiles: [],
  shots: [],
  spawnPlayerShot(shot) { this.shots.push(shot); assets.playSound(shot.kind === 'bullet' ? 'shoot' : 'dash'); },
};

let player = new Player(120, 300);
let cameraX = 0;

const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function updateTurret(dt) {
  if (turret.hp <= 0 || Math.abs(player.centerX - turret.x) > 1100) return;
  turret.fireTimer -= dt;
  if (turret.fireTimer > 0) return;
  turret.fireTimer = 1.4;
  turret.shotCount++;
  const pink = turret.shotCount % 4 === 0;
  const projectile = {
    x: turret.x - 20, y: pink ? FLOOR_Y - 85 : FLOOR_Y - 50, w: 24, h: 24,
    vx: -520, vy: 0, damage: 1, pink, dead: false,
    onParried() { this.dead = true; },
  };
  world.hostileProjectiles.push(projectile);
}

function updateHostileProjectiles(dt) {
  for (const p of world.hostileProjectiles) {
    p.x += p.vx * dt;
    if (overlaps(p, player)) { player.takeDamage(1, { fromX: p.x, source: 'projectile' }); p.dead = true; continue; }
    for (const s of solids) {
      if (!s.solid || !overlaps(p, s)) continue;
      if (s.isSnowWall) s.hp -= p.damage; // стена принимает удар на себя
      p.dead = true;
      break;
    }
    if (p.x < -100 || p.x > LEVEL_WIDTH + 100) p.dead = true;
  }
  world.hostileProjectiles = world.hostileProjectiles.filter((p) => !p.dead);
}

function updateShots(dt) {
  for (const s of world.shots) {
    if (s.gravity) s.vy += 2000 * dt;
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    if (turret.hp > 0 && overlaps(s, turret)) { turret.hp -= s.damage; s.life = 0; continue; }
    // Свои пули проходят сквозь снежные стены
    if (solids.some((p) => p.solid && !p.isSnowWall && overlaps(s, p))) s.life = 0;
  }
  world.shots = world.shots.filter((s) => s.life > 0);
}

function update(dt) {
  world.parryables = [...orbs, ...world.hostileProjectiles.filter((p) => p.pink)];
  player.update(dt, input, world);
  updateTurret(dt);
  updateHostileProjectiles(dt);
  updateShots(dt);
  for (let i = orbs.length - 1; i >= 0; i--) if (orbs[i].parried) orbs.splice(i, 1);
  if (player.y > CANVAS.height + 300 || player.dead) { player = new Player(120, 300); world.solids.length = 6; }
  cameraX = Math.max(0, Math.min(LEVEL_WIDTH - CANVAS.width, player.centerX - CANVAS.width / 2));
}

function drawHud() {
  ctx.fillStyle = '#ff6f7d';
  ctx.font = '22px "Courier New", monospace';
  ctx.fillText('♥'.repeat(Math.max(player.hp, 0)), 20, 34);

  const max = PLAYER.snowball.maxCharge;
  for (let i = 0; i < max; i++) {
    const fill = Math.max(0, Math.min(1, player.snowCharge - i));
    ctx.strokeStyle = '#cfe4ff';
    ctx.strokeRect(20 + i * 34, 48, 28, 14);
    ctx.fillStyle = '#e8f2ff';
    ctx.fillRect(21 + i * 34, 49, 26 * fill, 12);
  }
  ctx.fillStyle = '#cfe4ff';
  ctx.font = '14px "Courier New", monospace';
  const aura = player.auraTimer > 0 ? `  аура: ${player.auraTimer.toFixed(1)}с, ударов ${player.auraHitsLeft}` : '';
  ctx.fillText(`снег ${player.snowCharge.toFixed(1)}  парри ${player.superCharge}  стен ${player.walls.length}/${PLAYER.snowTools.wall.maxActive}${aura}`, 20, 82);
  ctx.fillText('←/→ бег · Space/Z прыжок · X огонь · Shift рывок · V бросок · ↓ в сугробе: копить снег', 20, 684);
  ctx.fillText('B/E стена из снега (1) · Q/R аура-щит (2) · прыжок у розового = парри · M звук вкл/выкл', 20, 704);
}

function render() {
  assets.drawImage(ctx, 'bgVillage', { x: 0, y: 0, w: CANVAS.width, h: CANVAS.height });
  ctx.save();
  ctx.translate(-Math.round(cameraX), 0);

  for (const s of solids) {
    if (s.isSnowWall) { drawSnowWall(ctx, s); continue; }
    ctx.fillStyle = surfaceColors[s.type];
    ctx.fillRect(s.x, s.y, s.w, s.h);
  }

  if (turret.hp > 0) {
    ctx.fillStyle = '#8a2030';
    ctx.fillRect(turret.x, turret.y, turret.w, turret.h);
    ctx.fillStyle = '#ff6f7d';
    ctx.fillRect(turret.x, turret.y - 10, turret.w * (turret.hp / 40), 5);
  }

  ctx.fillStyle = '#ff6fb5';
  for (const p of orbs) { ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + p.h / 2, p.w / 2, 0, 7); ctx.fill(); }
  for (const p of world.hostileProjectiles) {
    ctx.fillStyle = p.pink ? '#ff6fb5' : '#ff4040';
    ctx.beginPath(); ctx.arc(p.x + p.w / 2, p.y + p.h / 2, p.w / 2, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#fff';
  for (const s of world.shots) ctx.fillRect(s.x, s.y, s.w, s.h);

  player.draw(ctx, assets);
  ctx.restore();
  drawHud();
}

function startLoop() {
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    accumulator += Math.min((now - last) / 1000, TIMING.maxFrameTime);
    last = now;
    while (accumulator >= TIMING.fixedStep) {
      update(TIMING.fixedStep);
      input.endStep();
      accumulator -= TIMING.fixedStep;
    }
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

const bar = document.getElementById('loading-bar');
await assets.loadAll((p) => { bar.style.width = `${Math.round(p * 100)}%`; });
document.getElementById('loading-screen').classList.add('hidden');
// Музыка стартует после первого нажатия (правило браузеров), M — выключить/включить звук
const startMusic = () => assets.playMusic('winter');
window.addEventListener('keydown', startMusic, { once: true });
window.addEventListener('pointerdown', startMusic, { once: true });
window.addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat) assets.toggleMute(); });
document.addEventListener('visibilitychange', () => {   // на скрытой вкладке музыка на паузе
  const audio = assets.music?.audio;
  if (!audio) return;
  if (document.hidden) audio.pause(); else if (!assets.muted) audio.play().catch(() => {});
});

startLoop();
