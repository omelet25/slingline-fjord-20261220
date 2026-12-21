// Slingline Fjord — procedural WebAudio: engine thrum tied to throttle,
// wind rush tied to airspeed, hook clunk, delivery chime, landing thud.
// No audio files; everything is synthesised after the first user gesture.
export class SoundEngine {
  constructor() {
    this.ctx = null; this.muted = false;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;
    this.master = ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineOsc = ctx.createOscillator(); this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = ctx.createOscillator(); this.engineOsc2.type = 'square';
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain).connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start();
    // Wind: filtered noise, gain follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 700;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    noise.connect(this.windFilter).connect(this.windGain).connect(this.master);
    noise.start();
  }
  update(plane, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = flying ? 42 + plane.throttle * 95 : 0;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(rpm * 0.5 + 3, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(320 + plane.throttle * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(
      this.muted ? 0 : (flying ? 0.05 + plane.throttle * 0.10 : 0), t, 0.1);
    this.windFilter.frequency.setTargetAtTime(420 + plane.speed * 16, t, 0.15);
    this.windGain.gain.setTargetAtTime(
      this.muted ? 0 : Math.min(0.16, plane.speed * 0.0016), t, 0.15);
  }
  blip(freq, dur, gain, type = 'sine') {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(g).connect(this.master);
    osc.start(); osc.stop(ctx.currentTime + dur);
  }
  thud(strength = 0.5) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180;
    const g = ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.7, strength), ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    src.connect(f).connect(g).connect(this.master);
    src.start(); src.stop(ctx.currentTime + 0.4);
  }
  hookClunk() { this.thud(0.35); this.blip(190, 0.18, 0.16, 'triangle'); }
  releaseClick() { this.blip(620, 0.09, 0.10, 'square'); }
  objectiveDone() { this.blip(880, 0.22, 0.14); setTimeout(() => this.blip(1318, 0.3, 0.12), 110); }
  warning() { this.blip(440, 0.16, 0.10, 'square'); }
  crash() { this.thud(0.9); this.blip(70, 0.7, 0.3, 'sawtooth'); }
}
