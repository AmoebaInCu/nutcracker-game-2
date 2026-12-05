/*
 * ЗАГРУЗЧИК АССЕТОВ С ЗАГЛУШКАМИ
 * ------------------------------------------------------------------
 * Если файла нет или он не загрузился — игра не падает, а рисует
 * цветной прямоугольник с подписью (fallback).
 *
 * КУДА КЛАСТЬ СПРАЙТЫ (имена файлов уже подставлены в проект):
 *   assets/sprites/player.webp        — Щелкунчик (сетка 4x4, кадр 192x128)
 *   assets/sprites/rat_soldier.webp   — мыши-солдаты (сетка 7x6)
 *   assets/sprites/king.webp          — Король, анимации (сетка 5x4)
 *   assets/sprites/king_portrait.webp — Король, один большой кадр (слайды)
 *   assets/sprites/snow_fx.webp       — снаряды и эффекты снега (сетка 9x5)
 *   assets/sprites/environment.webp   — тайлы и декор (атлас прямоугольников)
 *   assets/backgrounds/village.webp   — фон Уровня 1
 *   assets/audio/*.ogg                — звуки (необязательно)
 *
 * ЗАГРУЗКА: сначала грузятся только CRITICAL_ASSETS (экран загрузки ждёт их),
 * всё остальное догружается в фоне — пока файла нет, рисуется заглушка.
 * Листы уже сжаты в WebP, уменьшены вдвое и очищены от белого фона.
 * Если подставляешь свои листы — сохраняй в WebP и поправь frameWidth/frameHeight.
 *
 * КАК НАСТРАИВАТЬ АНИМАЦИИ (SPRITE_DEFS ниже):
 *   frameWidth/frameHeight — размер одной ячейки сетки в пикселях исходника.
 *   animations: { имя: { row, frames: [номера колонок], fps, loop } }
 *   row — строка сетки (с 0), frames — какие колонки играть по порядку.
 *   Кадры в твоих листах нарисованы нейросетью и лежат не идеально ровно,
 *   поэтому если анимация "дёргается" — поменяй frameWidth/frameHeight
 *   на пару пикселей или список frames. Всё правится здесь, код не трогаем.
 *
 * Листы снега имеют чёрный фон: рисуй их с opts.additive = true (режим 'lighter').
 */

import { AUDIO } from './config.js';

export const SPRITE_DEFS = {
  player: {
    file: 'assets/sprites/player.webp',
    frameWidth: 192, frameHeight: 128,
    label: 'Nutcracker', color: '#b3202a',
    animations: {
      idle:  { row: 0, frames: [0, 1, 2, 3], fps: 5,  loop: true },
      walk:  { row: 1, frames: [0, 1, 2, 3], fps: 8,  loop: true },
      run:   { row: 2, frames: [0, 1, 2, 3], fps: 12, loop: true },
      jump:  { row: 3, frames: [0],          fps: 1,  loop: false },
      fall:  { row: 3, frames: [1],          fps: 1,  loop: false },
      shoot: { row: 3, frames: [2],          fps: 1,  loop: false },
      dash:  { row: 3, frames: [3],          fps: 1,  loop: false },
    },
  },

  ratSoldier: {
    file: 'assets/sprites/rat_soldier.webp',
    frameWidth: 768 / 7, frameHeight: 512 / 6,
    label: 'Rat', color: '#5a4a6a',
    animations: {
      idle:   { row: 0, frames: [0, 1, 2, 3, 4, 5, 6], fps: 8,  loop: true },
      walk:   { row: 1, frames: [0, 1, 2, 3, 4, 5, 6], fps: 10, loop: true },
      leap:   { row: 2, frames: [0, 1, 2, 3, 4, 5],    fps: 12, loop: false },
      attack: { row: 3, frames: [0, 1, 2, 3, 4, 5],    fps: 12, loop: false },
      hurt:   { row: 4, frames: [0, 1, 2, 3, 4],       fps: 10, loop: false },
      die:    { row: 5, frames: [0, 1, 2, 3, 4],       fps: 8,  loop: false },
    },
  },

  king: {
    file: 'assets/sprites/king.webp',
    frameWidth: 768 / 5, frameHeight: 128,
    label: 'Mouse King', color: '#6a1530',
    animations: {
      idle:     { row: 0, frames: [0],                fps: 1,  loop: true },
      swipe:    { row: 0, frames: [1, 2, 3, 4],       fps: 10, loop: false },
      slam:     { row: 1, frames: [0, 1, 2, 3, 4],    fps: 9,  loop: false },
      summon:   { row: 2, frames: [0, 1, 2, 3],       fps: 8,  loop: false },
      die:      { row: 3, frames: [0, 1, 2, 3, 4],    fps: 5,  loop: false },
    },
  },

  // Эффекты снега: чёрный фон, рисовать с additive: true
  snowFx: {
    file: 'assets/sprites/snow_fx.webp',
    frameWidth: 170, frameHeight: 205,
    label: 'Snow', color: '#cfe4ff',
    animations: {
      snowballFly:  { row: 0, frames: [0, 1, 2, 3, 4, 5, 6, 7, 8], fps: 18, loop: true },
      snowballFly2: { row: 1, frames: [0, 1, 2, 3, 4, 5, 6, 7, 8], fps: 18, loop: true },
      burst:        { row: 2, frames: [0, 1, 2, 3, 4, 5, 6],       fps: 20, loop: false },
      puff:         { row: 3, frames: [0, 1, 2, 3, 4, 5, 6, 7],    fps: 14, loop: false },
    },
  },
};

// Без этих ассетов экран загрузки не закрывается. Остальное догружается в фоне.
export const CRITICAL_ASSETS = ['player', 'bgVillage', 'snowFx'];

// Одиночные картинки (фоны, портреты)
export const IMAGE_DEFS = {
  bgVillage:    { file: 'assets/backgrounds/village.webp',   label: 'Village BG', color: '#141a4a' },
  kingPortrait: { file: 'assets/sprites/king_portrait.webp', label: 'Mouse King', color: '#6a1530' },
};

// Атлас тайлов окружения: прямоугольники внутри environment.jpeg (1536x1024).
// Координаты приблизительные — подправь по месту.
export const ATLAS_DEFS = {
  environment: {
    file: 'assets/sprites/environment.webp',
    rects: {
      groundLong:  { x: 35,   y: 28,  w: 440, h: 100 },
      groundShort: { x: 518,  y: 28,  w: 245, h: 100 },
      ice:         { x: 805,  y: 28,  w: 260, h: 100 },
      floatSmall:  { x: 1168, y: 340, w: 170, h: 65 },
      snowDrift:   { x: 963,  y: 618, w: 130, h: 60 },
      pine:        { x: 30,   y: 705, w: 165, h: 290 },
      snowman:     { x: 493,  y: 730, w: 140, h: 170 },
      lamp:        { x: 860,  y: 705, w: 60,  h: 190 },
      sign:        { x: 685,  y: 745, w: 105, h: 145 },
      crate:       { x: 1060, y: 150, w: 90,  h: 80 },
      gift:        { x: 1340, y: 150, w: 70,  h: 65 },
      crystal:     { x: 690,  y: 915, w: 75,  h: 70 },
    },
  },
};

// Звуки. Нет файла — просто тишина.
// Фоновая музыка: играет по кругу. Запускается после первого нажатия клавиши
// (браузеры запрещают автозапуск звука без действия игрока).
export const MUSIC_DEFS = {
  winter: 'assets/audio/winter_largo.mp3',   // Vivaldi — Winter II, Largo
};

export const SOUND_DEFS = {
  shoot: 'assets/audio/shoot.ogg',
  jump:  'assets/audio/jump.ogg',
  dash:  'assets/audio/dash.ogg',
  hurt:  'assets/audio/hurt.ogg',
  parry: 'assets/audio/parry.ogg',
};

function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null); // не нашли — вернём null, заглушка нарисуется сама
    img.src = src;
  });
}

export class Assets {
  constructor() {
    this.images = {};     // ключ -> HTMLImageElement | null
    this.sounds = {};     // ключ -> HTMLAudioElement | null
    this.missing = [];
    this.music = null;    // { key, audio }
    this.muted = false;
  }

  // Ждёт только критичные ассеты; остальные и звуки грузятся в фоне (this.background).
  async loadAll(onProgress = () => {}) {
    const jobs = [];
    for (const [k, d] of Object.entries(SPRITE_DEFS)) jobs.push({ key: k, file: d.file });
    for (const [k, d] of Object.entries(IMAGE_DEFS)) jobs.push({ key: k, file: d.file });
    for (const [k, d] of Object.entries(ATLAS_DEFS)) jobs.push({ key: k, file: d.file });

    const loadJob = async ({ key, file }) => {
      this.images[key] = await loadImage(file);
      if (!this.images[key]) this.missing.push(file);
    };

    const critical = jobs.filter((j) => CRITICAL_ASSETS.includes(j.key));
    const rest = jobs.filter((j) => !CRITICAL_ASSETS.includes(j.key));

    let done = 0;
    await Promise.all(critical.map((job) => loadJob(job).then(() => onProgress(++done / critical.length))));

    this.background = Promise.all([...rest.map(loadJob), this.loadSounds()]).then(() => {
      if (this.missing.length) console.warn('Нет файлов (используются заглушки):', this.missing);
    });
  }

  loadSounds() {
    return Promise.all(Object.entries(SOUND_DEFS).map(([key, file]) => new Promise((resolve) => {
      const audio = new Audio();
      audio.oncanplaythrough = () => { this.sounds[key] = audio; resolve(); };
      audio.onerror = () => { this.sounds[key] = null; resolve(); };
      audio.src = file;
    })));
  }

  playMusic(key) {
    const src = MUSIC_DEFS[key];
    if (!src) return;
    if (this.music?.key === key) {
      if (this.music.audio.paused && !this.muted) this.music.audio.play().catch(() => {});
      return;
    }
    this.stopMusic();
    const audio = new Audio(src);
    audio.loop = true;
    audio.volume = this.muted ? 0 : AUDIO.musicVolume;
    audio.play().catch(() => {});   // если браузер заблокировал — повторится при следующем нажатии
    this.music = { key, audio };
  }

  stopMusic() {
    this.music?.audio.pause();
    this.music = null;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.music) this.music.audio.volume = this.muted ? 0 : AUDIO.musicVolume;
    return this.muted;
  }

  playSound(key, volume = AUDIO.sfxVolume) {
    const base = this.sounds[key];
    if (!base || this.muted) return;
    const s = base.cloneNode();
    s.volume = volume;
    s.play().catch(() => {});
  }

  // Индекс кадра анимации по времени t (секунды с её начала)
  getAnimFrame(spriteKey, animName, t) {
    const anim = SPRITE_DEFS[spriteKey]?.animations[animName];
    if (!anim) return null;
    const step = Math.floor(t * anim.fps);
    const i = anim.loop ? step % anim.frames.length : Math.min(step, anim.frames.length - 1);
    return { col: anim.frames[i], row: anim.row, finished: !anim.loop && step >= anim.frames.length - 1 };
  }

  /**
   * Рисует кадр анимации в прямоугольник dest {x,y,w,h} (мировые координаты).
   * opts.flip — отразить по горизонтали; opts.additive — для листов с чёрным фоном;
   * opts.fallbackRect — где рисовать заглушку (по умолчанию dest, у игрока — хитбокс).
   * Возвращает { finished } — удобно, чтобы узнать, доиграла ли анимация.
   */
  drawAnim(ctx, spriteKey, animName, t, dest, opts = {}) {
    const def = SPRITE_DEFS[spriteKey];
    const img = this.images[spriteKey];
    const frame = this.getAnimFrame(spriteKey, animName, t);
    if (!img || !frame) {
      this.drawPlaceholder(ctx, opts.fallbackRect ?? dest, def?.label ?? spriteKey, def?.color ?? '#888');
      return { finished: false };
    }
    ctx.save();
    if (opts.additive) ctx.globalCompositeOperation = 'lighter';
    if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
    if (opts.flip) {
      ctx.translate(dest.x + dest.w / 2, dest.y);
      ctx.scale(-1, 1);
      ctx.drawImage(img, frame.col * def.frameWidth, frame.row * def.frameHeight,
        def.frameWidth, def.frameHeight, -dest.w / 2, 0, dest.w, dest.h);
    } else {
      ctx.drawImage(img, frame.col * def.frameWidth, frame.row * def.frameHeight,
        def.frameWidth, def.frameHeight, dest.x, dest.y, dest.w, dest.h);
    }
    ctx.restore();
    return { finished: frame.finished };
  }

  // Целая картинка (фон, портрет)
  drawImage(ctx, key, dest) {
    const img = this.images[key];
    if (!img) { this.drawPlaceholder(ctx, dest, IMAGE_DEFS[key]?.label ?? key, IMAGE_DEFS[key]?.color ?? '#444'); return; }
    ctx.drawImage(img, dest.x, dest.y, dest.w, dest.h);
  }

  // Тайл/декор из атласа по имени прямоугольника
  drawAtlasRect(ctx, atlasKey, rectName, dest) {
    const img = this.images[atlasKey];
    const r = ATLAS_DEFS[atlasKey]?.rects[rectName];
    if (!img || !r) { this.drawPlaceholder(ctx, dest, rectName, '#3a4a8a'); return; }
    ctx.drawImage(img, r.x, r.y, r.w, r.h, dest.x, dest.y, dest.w, dest.h);
  }

  drawPlaceholder(ctx, rect, label, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 2;
    ctx.strokeRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
    ctx.fillStyle = '#fff';
    ctx.font = '12px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2, Math.max(rect.w - 4, 20));
    ctx.restore();
  }
}
