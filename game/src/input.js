// Keyboard + mouse state, in arena (logical 1280x720) coordinates.
// The game reads this object each frame; nothing here knows about rules.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseX = 640;
    this.mouseY = 300;
    this.mouseDown = false;
    this.clicked = false;
    this.pressed = new Set();
    this.onFirstGesture = null;
    this._gestured = false;

    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.keys.add(event.code);
      this.pressed.add(event.code);
      this._gesture();
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDown = false;
    });
    canvas.addEventListener('mousemove', (event) => {
      this._updateMouse(event);
    });
    canvas.addEventListener('mousedown', (event) => {
      this._updateMouse(event);
      this.mouseDown = true;
      this.clicked = true;
      this._gesture();
    });
    window.addEventListener('mouseup', () => {
      this.mouseDown = false;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  _gesture() {
    if (this._gestured) return;
    this._gestured = true;
    if (this.onFirstGesture) this.onFirstGesture();
  }

  _updateMouse(event) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = 1280 / Math.max(1, rect.width);
    const scaleY = 720 / Math.max(1, rect.height);
    this.mouseX = (event.clientX - rect.left) * scaleX;
    this.mouseY = (event.clientY - rect.top) * scaleY;
  }

  /** True only on the frame the key went down; call once per frame. */
  wasPressed(code) {
    return this.pressed.has(code);
  }

  /** True only on the frame the mouse went down; call once per frame. */
  wasClicked() {
    return this.clicked;
  }

  endFrame() {
    this.pressed.clear();
    this.clicked = false;
  }

  get up() {
    return this.keys.has('KeyW') || this.keys.has('ArrowUp');
  }

  get down() {
    return this.keys.has('KeyS') || this.keys.has('ArrowDown');
  }

  get left() {
    return this.keys.has('KeyA') || this.keys.has('ArrowLeft');
  }

  get right() {
    return this.keys.has('KeyD') || this.keys.has('ArrowRight');
  }

  get firing() {
    return this.mouseDown || this.keys.has('Space');
  }

  get dashKey() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  /** -1/0/1 movement on each axis, from the keys held this frame. */
  moveX() {
    return (this.right ? 1 : 0) - (this.left ? 1 : 0);
  }

  moveY() {
    return (this.down ? 1 : 0) - (this.up ? 1 : 0);
  }
}
