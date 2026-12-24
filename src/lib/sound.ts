import type { GunId } from '../../shared/types.ts';

// Web Audio API synthesized western sound engine with 3 distinct gun audio signatures

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private noiseBuffer: AudioBuffer | null = null;
  private tickTimer: ReturnType<typeof setInterval> | null = null;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 1.2;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopStandoffTick();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playIntroReady() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.14);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public startStandoffTick() {
    this.stopStandoffTick();
    if (this.muted) return;
    const beat = () => {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(64, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.09);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    };
    beat();
    this.tickTimer = setInterval(beat, 760);
  }

  public stopStandoffTick() {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  public playDrawBell() {
    this.stopStandoffTick();
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const freqs = [587.33, 1174.66, 1760, 2349.32];
    const gains = [0.22, 0.12, 0.06, 0.03];
    const decays = [1.1, 0.75, 0.45, 0.28];

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(gains[idx], now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + decays[idx]);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + decays[idx] + 0.02);
    });
  }

  public playGunshot(isLocal = true, gunId: GunId = 'revolver') {
    this.stopStandoffTick();
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = isLocal ? 1.0 : 0.72;

    if (gunId === 'flintlock') {
      // Deep black-powder cannon boom with longer smoky rumble
      if (this.noiseBuffer) {
        const boom = ctx.createBufferSource();
        boom.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(980, now);
        filter.frequency.exponentialRampToValueAtTime(140, now + 0.58);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.68 * vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
        boom.connect(filter);
        filter.connect(g);
        g.connect(ctx.destination);
        boom.start(now);
        boom.stop(now + 0.85);

        // Flint click transient
        const spark = ctx.createBufferSource();
        spark.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(2800, now);
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.32 * vol, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        spark.connect(hp);
        hp.connect(sg);
        sg.connect(ctx.destination);
        spark.start(now);
        spark.stop(now + 0.07);
      }

      const sub = ctx.createOscillator();
      const sg = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(118, now);
      sub.frequency.exponentialRampToValueAtTime(26, now + 0.34);
      sg.gain.setValueAtTime(0.55 * vol, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      sub.connect(sg);
      sg.connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.4);
      return;
    }

    if (gunId === 'magnum') {
      // Razor-sharp high-impact metallic snap + heavy roar + shell ping
      if (this.noiseBuffer) {
        const snap = ctx.createBufferSource();
        snap.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2100, now);
        bp.frequency.exponentialRampToValueAtTime(340, now + 0.22);
        bp.Q.setValueAtTime(0.75, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.72 * vol, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        snap.connect(bp);
        bp.connect(g);
        g.connect(ctx.destination);
        snap.start(now);
        snap.stop(now + 0.46);

        const roar = ctx.createBufferSource();
        roar.buffer = this.noiseBuffer;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(760, now);
        lp.frequency.exponentialRampToValueAtTime(170, now + 0.65);
        const rg = ctx.createGain();
        rg.gain.setValueAtTime(0.32 * vol, now);
        rg.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
        roar.connect(lp);
        lp.connect(rg);
        rg.connect(ctx.destination);
        roar.start(now);
        roar.stop(now + 0.76);
      }

      const thump = ctx.createOscillator();
      const tg = ctx.createGain();
      thump.type = 'triangle';
      thump.frequency.setValueAtTime(220, now);
      thump.frequency.exponentialRampToValueAtTime(34, now + 0.21);
      tg.gain.setValueAtTime(0.5 * vol, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      thump.connect(tg);
      tg.connect(ctx.destination);
      thump.start(now);
      thump.stop(now + 0.26);

      // Subtle metallic ring
      const ping = ctx.createOscillator();
      const pg = ctx.createGain();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(3200, now + 0.01);
      ping.frequency.exponentialRampToValueAtTime(1850, now + 0.14);
      pg.gain.setValueAtTime(0.05 * vol, now + 0.01);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      ping.connect(pg);
      pg.connect(ctx.destination);
      ping.start(now + 0.01);
      ping.stop(now + 0.17);
      return;
    }

    // Default: Classic Six-Shooter Revolver crack + desert echo tail
    if (this.noiseBuffer) {
      const crack = ctx.createBufferSource();
      crack.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(280, now + 0.24);
      filter.Q.setValueAtTime(0.9, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.56 * vol, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

      crack.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      crack.start(now);
      crack.stop(now + 0.38);

      const tail = ctx.createBufferSource();
      tail.buffer = this.noiseBuffer;
      const lowpass = ctx.createBiquadFilter();
      lowpass.type = 'lowpass';
      lowpass.frequency.setValueAtTime(620, now + 0.06);
      lowpass.frequency.exponentialRampToValueAtTime(180, now + 0.62);

      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.001, now);
      tg.gain.linearRampToValueAtTime(0.18 * vol, now + 0.08);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.66);

      tail.connect(lowpass);
      lowpass.connect(tg);
      tg.connect(ctx.destination);
      tail.start(now);
      tail.stop(now + 0.7);
    }

    const punch = ctx.createOscillator();
    const pg = ctx.createGain();
    punch.type = 'sine';
    punch.frequency.setValueAtTime(165, now);
    punch.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    pg.gain.setValueAtTime(0.42 * vol, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    punch.connect(pg);
    pg.connect(ctx.destination);
    punch.start(now);
    punch.stop(now + 0.2);
  }

  public playFoul() {
    this.stopStandoffTick();
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'square';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.linearRampToValueAtTime(112, now + 0.34);
    osc2.frequency.setValueAtTime(151, now);
    osc2.frequency.linearRampToValueAtTime(118, now + 0.34);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(480, now);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.4);
    osc2.stop(now + 0.4);
  }

  public playRoundResult(won: boolean) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = won ? [392, 493.88, 587.33] : [261.63, 233.08, 196];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      g.gain.setValueAtTime(0.1, now + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.35);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.38);
    });
  }
}

export const soundEngine = new SoundEngine();
