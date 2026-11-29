// Movement input: a floating touch stick (drag anywhere) and WASD / arrow keys.
export class Input {
  constructor(layer, stick, knob) {
    this.layer = layer; this.stick = stick; this.knob = knob;
    this.keys = new Set();
    this.ptr = null; this.ox = 0; this.oy = 0; this.sx = 0; this.sy = 0;
    this.R = 56;
    this.enabled = false;
    this.onPause = null;
    this.usedTouch = false;
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) { this.keys.add(k); e.preventDefault(); }
      if ((k === 'escape' || k === 'p') && this.onPause) this.onPause();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.release(); });
    layer.addEventListener('pointerdown', (e) => {
      if (!this.enabled || this.ptr !== null) return;
      if (e.pointerType === 'touch') this.usedTouch = true;
      this.ptr = e.pointerId;
      try { layer.setPointerCapture(e.pointerId); } catch (_) {}
      this.ox = e.clientX; this.oy = e.clientY; this.sx = 0; this.sy = 0;
      this.show(true);
      e.preventDefault();
    });
    layer.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.ptr) return;
      let dx = e.clientX - this.ox, dy = e.clientY - this.oy;
      const d = Math.hypot(dx, dy);
      if (d > this.R) {
        // drag the base along so the stick never feels stuck
        const k = (d - this.R) / d;
        this.ox += dx * k; this.oy += dy * k;
        dx = e.clientX - this.ox; dy = e.clientY - this.oy;
      }
      this.sx = dx / this.R; this.sy = dy / this.R;
      this.place();
      e.preventDefault();
    });
    const end = (e) => { if (e.pointerId === this.ptr) this.release(); };
    layer.addEventListener('pointerup', end);
    layer.addEventListener('pointercancel', end);
    layer.addEventListener('lostpointercapture', end);
    layer.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  release() { this.ptr = null; this.sx = 0; this.sy = 0; this.show(false); }
  show(on) {
    this.stick.style.opacity = on ? '1' : '0';
    if (on) this.place();
  }
  place() {
    this.stick.style.transform = `translate(${this.ox}px, ${this.oy}px)`;
    this.knob.style.transform = `translate(${this.sx * this.R}px, ${this.sy * this.R}px)`;
  }
  vector() {
    let x = 0, z = 0;
    const K = this.keys;
    if (K.has('a') || K.has('arrowleft')) x -= 1;
    if (K.has('d') || K.has('arrowright')) x += 1;
    if (K.has('w') || K.has('arrowup')) z -= 1;
    if (K.has('s') || K.has('arrowdown')) z += 1;
    if (x || z) { const l = Math.hypot(x, z); return { x: x / l, z: z / l }; }
    const m = Math.hypot(this.sx, this.sy);
    if (m < 0.12) return { x: 0, z: 0 };
    const k = Math.min(1, (m - 0.12) / 0.6) / m;
    return { x: this.sx * k, z: this.sy * k };
  }
}
