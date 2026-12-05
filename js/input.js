import { CONTROLS } from './config.js';

// Ввод с клавиатуры. wasPressed живёт до вызова endStep() — его нужно звать
// после каждого шага логики, иначе при нескольких шагах за кадр нажатие сработает дважды.
export class Input {
  constructor(target = window) {
    this.heldCodes = new Set();
    this.pressedActions = new Set();

    const blocked = new Set(Object.values(CONTROLS).flat());
    target.addEventListener('keydown', (e) => {
      if (blocked.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.heldCodes.add(e.code);
      for (const [action, codes] of Object.entries(CONTROLS)) {
        if (codes.includes(e.code)) this.pressedActions.add(action);
      }
    });
    target.addEventListener('keyup', (e) => this.heldCodes.delete(e.code));
    target.addEventListener('blur', () => this.heldCodes.clear());
  }

  isDown(action) { return CONTROLS[action].some((code) => this.heldCodes.has(code)); }
  wasPressed(action) { return this.pressedActions.has(action); }
  endStep() { this.pressedActions.clear(); }
}
