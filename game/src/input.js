// Neon Street Soccer 3v3 — keyboard + mouse state, one place.
// The game reads this each frame; the shot scenes feed it scripted input instead.

export class Input {
  constructor(canvas) {
    this.keysDown = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.clicked = null; // {x, y} of the latest click, consumed by the game
    this.canvas = canvas;
    this.onFirstGesture = null;
    this.gestureSeen = false;
  }

  attach() {
    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) this.keysDown.add(event.code);
      this.noteGesture();
    });
    window.addEventListener('keyup', (event) => {
      this.keysDown.delete(event.code);
    });
    window.addEventListener('blur', () => this.keysDown.clear());
    this.canvas.addEventListener('pointerdown', (event) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      this.mouseX = (event.clientX - rect.left) * scaleX;
      this.mouseY = (event.clientY - rect.top) * scaleY;
      this.clicked = { x: this.mouseX, y: this.mouseY };
      this.noteGesture();
    });
    this.canvas.addEventListener('pointermove', (event) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      this.mouseX = (event.clientX - rect.left) * scaleX;
      this.mouseY = (event.clientY - rect.top) * scaleY;
    });
  }

  noteGesture() {
    if (!this.gestureSeen) {
      this.gestureSeen = true;
      if (this.onFirstGesture) this.onFirstGesture();
    }
  }

  isDown(code) {
    return this.keysDown.has(code);
  }

  // Movement vector from WASD or arrow keys, normalized.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.isDown('KeyA') || this.isDown('ArrowLeft')) x -= 1;
    if (this.isDown('KeyD') || this.isDown('ArrowRight')) x += 1;
    if (this.isDown('KeyW') || this.isDown('ArrowUp')) y -= 1;
    if (this.isDown('KeyS') || this.isDown('ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const len = Math.sqrt(2);
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  isSprinting() {
    return this.isDown('ShiftLeft') || this.isDown('ShiftRight');
  }

  isShootPressed() {
    return this.isDown('Space');
  }

  isPassPressed() {
    return this.isDown('KeyX');
  }

  consumeClick() {
    const click = this.clicked;
    this.clicked = null;
    return click;
  }

  // Scripted input for deterministic scenes: pretend these keys are held.
  pressKeys(codes) {
    for (const code of codes) this.keysDown.add(code);
  }

  releaseAllKeys() {
    this.keysDown.clear();
  }
}
