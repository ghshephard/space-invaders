const MARCH_NOTES = [98, 87.3, 77.8, 73.4];

/** All effects are synthesized with Web Audio; nothing is sampled from the arcade. */
export class Sound {
  muted = false;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private ufoNodes: { osc: OscillatorNode; lfo: OscillatorNode; gain: GainNode } | null = null;
  private marchIndex = 0;

  constructor(muted: boolean) {
    this.muted = muted;
  }

  /** Must be called from a user gesture before audio can play. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(m: boolean): void {
    this.muted = m;
    if (this.master && this.ctx) this.master.gain.setValueAtTime(m ? 0 : 0.5, this.ctx.currentTime);
  }

  suspend(): void {
    if (this.ctx?.state === 'running') void this.ctx.suspend();
  }

  resume(): void {
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }

  private ready(): AudioContext | null {
    return this.ctx && this.master && this.ctx.state === 'running' ? this.ctx : null;
  }

  private env(ctx: AudioContext, peak: number, attack: number, decay: number): GainNode {
    const g = ctx.createGain();
    const t = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(this.master!);
    return g;
  }

  private tone(type: OscillatorType, from: number, to: number, dur: number, peak: number, delay = 0): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private burst(dur: number, peak: number, fromHz: number, toHz: number): void {
    const ctx = this.ready();
    if (!ctx || !this.noise) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    const t = ctx.currentTime;
    f.frequency.setValueAtTime(fromHz, t);
    f.frequency.exponentialRampToValueAtTime(toHz, t + dur);
    src.connect(f).connect(this.env(ctx, peak, 0.005, dur));
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  march(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const freq = MARCH_NOTES[this.marchIndex];
    this.marchIndex = (this.marchIndex + 1) % MARCH_NOTES.length;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.8, ctx.currentTime + 0.1);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 500;
    osc.connect(f).connect(this.env(ctx, 0.5, 0.005, 0.1));
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  }

  resetMarch(): void {
    this.marchIndex = 0;
  }

  shoot(): void {
    this.tone('square', 1400, 120, 0.18, 0.06);
    this.burst(0.12, 0.08, 6000, 800);
  }

  invaderKilled(): void {
    this.burst(0.28, 0.3, 3000, 200);
    this.tone('square', 500, 60, 0.2, 0.05);
  }

  playerDeath(): void {
    this.burst(1.1, 0.5, 1200, 60);
  }

  ufoBomb(): void {
    this.tone('triangle', 1800, 300, 0.12, 0.15);
  }

  ufoStart(): void {
    const ctx = this.ready();
    if (!ctx || this.ufoNodes) return;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = 700;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 7;
    const depth = ctx.createGain();
    depth.gain.value = 220;
    lfo.connect(depth).connect(osc.frequency);
    const gain = ctx.createGain();
    gain.gain.value = 0.04;
    osc.connect(gain).connect(this.master!);
    osc.start();
    lfo.start();
    this.ufoNodes = { osc, lfo, gain };
  }

  ufoStop(): void {
    if (!this.ufoNodes || !this.ctx) return;
    const { osc, lfo, gain } = this.ufoNodes;
    const t = this.ctx.currentTime;
    gain.gain.setTargetAtTime(0, t, 0.02);
    osc.stop(t + 0.1);
    lfo.stop(t + 0.1);
    this.ufoNodes = null;
  }

  ufoHit(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1300, t);
    osc.frequency.exponentialRampToValueAtTime(150, t + 0.9);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 16;
    const depth = ctx.createGain();
    depth.gain.value = 150;
    lfo.connect(depth).connect(osc.frequency);
    osc.connect(this.env(ctx, 0.08, 0.01, 0.9));
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 1);
    lfo.stop(t + 1);
  }

  extraLife(): void {
    [880, 1175, 1568].forEach((f, i) => this.tone('square', f, f, 0.1, 0.06, i * 0.12));
  }
}
