// Все числа баланса — только здесь. Единицы: пиксели, секунды, пиксели/сек.

export const DEBUG = { showHitboxes: false };

export const CANVAS = { width: 1280, height: 720 };

export const AUDIO = { musicVolume: 0.35, sfxVolume: 0.6 };   // громкость фоновой музыки и эффектов (0..1)

// Логика считается фиксированным шагом, поэтому игра одинакова на 60 и 144 Гц.
export const TIMING = { fixedStep: 1 / 120, maxFrameTime: 0.25 };

export const PHYSICS = {
  gravity: 2600,
  maxFallSpeed: 1500,
  fallDamageSpeed: 1300,   // быстрее — урон, если поверхность не гасит падение
  groundStickSpeed: 60,    // лёгкое "прижатие" к полу, чтобы onGround не мигал
};

// Свойства поверхностей. Новый тип = новая строка здесь.
export const SURFACES = {
  normal:  { accel: 4200, friction: 5200, speedMultiplier: 1 },
  ice:     { accel: 700,  friction: 220,  speedMultiplier: 1 },            // скольжение по инерции
  snow:    { accel: 2600, friction: 5200, speedMultiplier: 0.55, absorbsFall: true, canBurrow: true },
  fragile: { accel: 4200, friction: 5200, speedMultiplier: 1, collapseDelay: 1.0 },
  snowWall: { accel: 4200, friction: 5200, speedMultiplier: 1 },   // построенная игроком стена
};

export const CONTROLS = {
  left:  ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  up:    ['ArrowUp', 'KeyW'],        // прицел вверх
  down:  ['ArrowDown', 'KeyS'],      // закопаться в сугроб
  jump:  ['Space', 'KeyZ'],          // в воздухе рядом с розовым объектом = парирование
  shoot: ['KeyX', 'KeyJ'],
  dash:  ['ShiftLeft', 'ShiftRight', 'KeyC'],
  throw: ['KeyV', 'KeyK'],           // бросок накопленного снежка
  build: ['KeyB', 'KeyE'],           // построить снежную стену-убежище
  aura:  ['KeyQ', 'KeyR'],           // снежная аура-щит
};

export const PLAYER = {
  width: 44,
  height: 84,
  maxHP: 5,

  runSpeed: 420,
  airAccel: 2800,
  airFriction: 900,          // в воздухе импульс (например, со льда) гаснет медленно
  jumpVelocity: 1050,
  jumpCutMultiplier: 0.45,   // отпустили прыжок раньше — прыжок ниже
  coyoteTime: 0.1,
  jumpBufferTime: 0.12,
  oneWayTolerance: 16,       // допуск для проходных платформ, px

  dashSpeed: 900,
  dashDuration: 0.2,
  dashCooldown: 0.55,        // на время рывка игрок неуязвим

  shootCooldown: 0.12,
  shootPoseTime: 0.18,
  bullet: { speed: 1100, damage: 1, life: 0.8, width: 18, height: 10, muzzleX: 34, muzzleY: 30 },

  snowball: {
    maxCharge: 4,
    gatherRate: 1.2,         // единиц заряда в секунду, пока игрок зарыт в сугробе
    minChargeToThrow: 1,
    damagePerCharge: 3,
    speedX: 800,
    speedY: 450,             // стартовый подброс вверх; снежок летит дугой
    size: 22,
  },

  parry: { reach: 36, bounce: 800, superGain: 1, maxSuper: 5 },

  hurt: { invulnTime: 1.5, stunTime: 0.25, knockbackX: 380, knockbackY: 420, flickerHz: 20 },

  burrowHeight: 30,

  // Снежные инструменты: тратят накопленный снег (зарываемся в сугроб и копим)
  snowTools: {
    wall: {
      cost: 1, width: 48, height: 96, gap: 12,
      hp: 6,              // сколько попаданий выдерживает
      lifetime: 15,       // стена тает сама через N секунд
      maxActive: 2,       // при третьей самая старая рассыпается
      cooldown: 0.4,
    },
    aura: {
      cost: 2, duration: 5, maxHits: 4, radius: 90, cooldown: 1,
      fadeTime: 1,        // последние секунды аура мигает и тает
    },
  },

  // Размер кадра на экране (кадр 384x256 уменьшается ~в 2.6 раза)
  render: { drawWidth: 146, drawHeight: 97, footOffsetY: 6 },
};
