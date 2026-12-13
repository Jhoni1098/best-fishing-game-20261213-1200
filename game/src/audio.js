// All sound is synthesised with WebAudio: no files, no network. Ambient
// waves are filtered noise with a slow swell; effects are short envelopes.
export class SoundBank {
  constructor() { this.ctx = null; this.muted = false; this.master = null; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.startWaves();
    } catch { this.ctx = null; }
  }
  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.5; return this.muted; }
  startWaves() {
    const ctx = this.ctx, len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420;
    const gain = ctx.createGain(); gain.gain.value = 0.05;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.028;
    lfo.connect(lfoGain); lfoGain.connect(gain.gain);
    src.connect(filt); filt.connect(gain); gain.connect(this.master);
    src.start(); lfo.start();
  }
  tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  noise(dur, vol = 0.14, freq = 900, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay, ctx = this.ctx;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t);
  }
  play(name, arg) {
    if (!this.ctx) return;
    if (name === 'cast') { this.noise(0.32, 0.1, 1600); this.tone(520, 0.3, 'sine', 0.05, 180); }
    else if (name === 'splash') { this.noise(0.35, 0.2, 700); this.tone(220, 0.18, 'sine', 0.08, 90); }
    else if (name === 'nibble') this.tone(880, 0.09, 'sine', 0.07, 660);
    else if (name === 'bite') { this.tone(1320, 0.14, 'triangle', 0.18); this.tone(1760, 0.18, 'triangle', 0.14, null, 0.08); }
    else if (name === 'hook') { this.noise(0.18, 0.16, 1200); this.tone(340, 0.22, 'sawtooth', 0.06, 720); }
    else if (name === 'reel') this.tone(1900 + Math.random() * 500, 0.03, 'square', 0.018);
    else if (name === 'snap') { this.noise(0.12, 0.22, 2600); this.tone(900, 0.3, 'sawtooth', 0.08, 140); }
    else if (name === 'escape') this.tone(500, 0.4, 'sine', 0.1, 180);
    else if (name === 'coin') { this.tone(1568, 0.1, 'triangle', 0.14); this.tone(2093, 0.22, 'triangle', 0.14, null, 0.07); }
    else if (name === 'buy') { this.play('coin'); this.tone(1047, 0.3, 'triangle', 0.12, null, 0.14); }
    else if (name === 'deny') this.tone(180, 0.18, 'square', 0.06, 140);
    else if (name === 'catch') {
      const notes = arg === 'Legendary' || arg === 'Epic' ? [523, 659, 784, 1047, 1319] : [523, 659, 784, 1047];
      notes.forEach((n, i) => this.tone(n, 0.34, 'triangle', 0.15, null, i * 0.09));
      this.noise(0.4, 0.12, 800);
    }
    else if (name === 'dayend') [392, 523, 659].forEach((n, i) => this.tone(n, 0.5, 'triangle', 0.13, null, i * 0.16));
  }
}
