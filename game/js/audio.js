// Procedural sound: a throaty prop engine, wind over the canopy, ring chimes.
// No audio files — everything is oscillators and filtered noise, started on
// the first key or click so the browser's autoplay rules stay happy.

export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureStarted() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a low-pass, pitch follows throttle.
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.oscA = ctx.createOscillator(); this.oscA.type = 'sawtooth';
    this.oscB = ctx.createOscillator(); this.oscB.type = 'square';
    this.oscA.connect(this.engineFilter); this.oscB.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.oscA.start(); this.oscB.start();

    // Wind: looping noise, gain follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.wind = ctx.createBufferSource();
    this.wind.buffer = buffer; this.wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 900; windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
    this.wind.connect(windFilter); windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    this.wind.start();
  }

  update(plane, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = flying ? 42 + plane.throttle * 95 + plane.speed * 0.22 : 0;
    this.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.oscB.frequency.setTargetAtTime(rpm * 0.5 + 1.5, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(300 + plane.throttle * 750, t, 0.1);
    this.engineGain.gain.setTargetAtTime(flying && !this.muted ? 0.055 + plane.throttle * 0.05 : 0, t, 0.12);
    this.windGain.gain.setTargetAtTime(flying && !this.muted ? Math.min(0.09, plane.speed / 1400) : 0, t, 0.2);
  }

  chime(step = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const notes = [659.25, 783.99, 987.77, 1318.5];
    [0, 1].forEach((i) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = notes[(step + i) % notes.length] * (i ? 1.5 : 1);
      gain.gain.setValueAtTime(0.16, t + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.55);
      osc.connect(gain); gain.connect(this.master);
      osc.start(t + i * 0.09); osc.stop(t + i * 0.09 + 0.6);
    });
  }

  thud(strength = 0.5) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(88, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.28);
    gain.gain.setValueAtTime(0.25 * strength + 0.05, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t); osc.stop(t + 0.4);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
