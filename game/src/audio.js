// Synthesized WebAudio only: wind rush, the variometer beep every glider
// pilot lives by (faster + higher in lift), thermal chime, storm rumble,
// landing fanfare. No audio assets, nothing loaded over the network.

export class ThermalAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.windGain = null;
    this.lastBeep = 0;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 700; filter.Q.value = 0.6;
    this.windGain = this.ctx.createGain(); this.windGain.gain.value = 0.0;
    src.connect(filter).connect(this.windGain).connect(this.ctx.destination);
    src.start();
  }

  tone(freq, dur, type = 'sine', gain = 0.12, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  update(state, now) {
    if (!this.ctx) return;
    const wind = this.muted ? 0 : Math.min(0.16, 0.03 + state.speed / 700 + (state.inThermal >= 0 ? 0.05 : 0));
    this.windGain.gain.setTargetAtTime(wind, this.ctx.currentTime, 0.2);
    // Variometer: beeping climbs with lift, a low groan in sink.
    if (state.mode === 'play' && now - this.lastBeep > (state.vario > 0 ? 260 : 900)) {
      this.lastBeep = now;
      if (state.vario > 60) this.tone(620 + Math.min(700, state.vario / 4), 0.09, 'sine', 0.05);
      else if (state.vario < -500) this.tone(196, 0.16, 'triangle', 0.035);
    }
  }

  thermalDone() { [660, 880, 1320].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.11, i * 0.09)); }
  thunder() { this.tone(58, 0.9, 'sawtooth', 0.14); this.tone(43, 1.2, 'triangle', 0.16, 0.08); }
  win() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.34, 'triangle', 0.13, i * 0.13)); }
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.32, 'triangle', 0.12, i * 0.15)); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
