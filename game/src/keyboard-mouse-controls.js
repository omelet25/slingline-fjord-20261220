// Slingline Fjord — keyboard and mouse input. Arrows / WASD fly, Shift and
// Ctrl work the throttle, E hooks or releases the sling load, C changes the
// camera, P pauses, mouse drag looks around, wheel trims the chase distance.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.lookYaw = 0; this.lookPitch = 0; this.zoom = 1;
    this.dragging = false; this.lastX = 0; this.lastY = 0;
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) e.preventDefault();
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true; this.lastX = e.clientX; this.lastY = e.clientY;
    });
    window.addEventListener('pointerup', () => { this.dragging = false; });
    window.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      this.lookYaw = Math.max(-1.5, Math.min(1.5, this.lookYaw - (e.clientX - this.lastX) * 0.004));
      this.lookPitch = Math.max(-0.6, Math.min(0.7, this.lookPitch + (e.clientY - this.lastY) * 0.003));
      this.lastX = e.clientX; this.lastY = e.clientY;
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoom = Math.max(0.72, Math.min(2.0, this.zoom + Math.sign(e.deltaY) * 0.12));
    }, { passive: false });
  }
  down(...names) { return names.some((n) => this.keys.has(n)); }
  wasPressed(...names) { return names.some((n) => this.pressed.has(n)); }
  endFrame() { this.pressed.clear(); }
  flightControls() {
    const pitch = (this.down('arrowdown', 's') ? 1 : 0) - (this.down('arrowup', 'w') ? 1 : 0);
    const roll = (this.down('arrowright', 'd') ? 1 : 0) - (this.down('arrowleft', 'a') ? 1 : 0);
    const throttleDelta = (this.down('shift', 'r') ? 0.55 : 0)
      - (this.down('control', 'f') ? 0.7 : 0);
    return { pitch, roll, throttleDelta, brake: this.down('b', ' ') };
  }
}
export const CONTROLS_HELP = [
  ['W / S or Up / Down', 'Pitch down / up (stick)'],
  ['A / D or Left / Right', 'Bank left / right'],
  ['Shift / Ctrl (R / F)', 'Throttle up / down'],
  ['E', 'Hook or release the sling load'],
  ['B or Space', 'Wheel / water brake'],
  ['C', 'Camera: chase / cockpit / tower'],
  ['Mouse drag + wheel', 'Look around, chase distance'],
  ['P / Esc', 'Pause / back to the board'],
  ['Enter', 'Start the selected sortie'],
];
