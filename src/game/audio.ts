import { EngineSoundType } from './types';

export class RacingAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private tireGain: GainNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private nitroGain: GainNode | null = null;
  private enabled = true;
  private volume = 0.7;
  private running = false;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.volume : 0;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setSettings(enabled: boolean, volume: number): void {
    this.enabled = enabled;
    this.volume = volume;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(enabled ? volume : 0, this.ctx.currentTime, 0.05);
    }
  }

  public startEngine(soundType: EngineSoundType): void {
    this.unlock();
    if (!this.ctx || !this.masterGain || this.running) return;
    const ctx = this.ctx;

    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 600;
    this.engineFilter.Q.value = 2.4;

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;

    this.engineOsc1 = ctx.createOscillator();
    this.engineOsc2 = ctx.createOscillator();

    const profiles: Record<EngineSoundType, { type1: OscillatorType; type2: OscillatorType; detune: number }> = {
      i4: { type1: 'sawtooth', type2: 'triangle', detune: 12 },
      i6: { type1: 'sawtooth', type2: 'sawtooth', detune: 7 },
      v8: { type1: 'sawtooth', type2: 'square', detune: -18 },
      flat6: { type1: 'sawtooth', type2: 'triangle', detune: 19 },
      v10: { type1: 'sawtooth', type2: 'sawtooth', detune: 24 },
      hyper: { type1: 'sawtooth', type2: 'sine', detune: 32 },
    };
    const p = profiles[soundType];
    this.engineOsc1.type = p.type1;
    this.engineOsc2.type = p.type2;
    this.engineOsc2.detune.value = p.detune;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOsc1.start();
    this.engineOsc2.start();

    // Shared white noise buffer for tire screech & nitro roar
    const bufferSize = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const tireSource = ctx.createBufferSource();
    tireSource.buffer = buffer;
    tireSource.loop = true;
    this.tireFilter = ctx.createBiquadFilter();
    this.tireFilter.type = 'bandpass';
    this.tireFilter.frequency.value = 1450;
    this.tireFilter.Q.value = 5.5;
    this.tireGain = ctx.createGain();
    this.tireGain.gain.value = 0;
    tireSource.connect(this.tireFilter);
    this.tireFilter.connect(this.tireGain);
    this.tireGain.connect(this.masterGain);
    tireSource.start();

    const nitroSource = ctx.createBufferSource();
    nitroSource.buffer = buffer;
    nitroSource.loop = true;
    const nitroFilter = ctx.createBiquadFilter();
    nitroFilter.type = 'bandpass';
    nitroFilter.frequency.value = 420;
    nitroFilter.Q.value = 1.1;
    this.nitroGain = ctx.createGain();
    this.nitroGain.gain.value = 0;
    nitroSource.connect(nitroFilter);
    nitroFilter.connect(this.nitroGain);
    this.nitroGain.connect(this.masterGain);
    nitroSource.start();

    this.running = true;
  }

  public updateEngine(
    rpm: number,
    maxRpm: number,
    soundType: EngineSoundType,
    throttle: number,
    drifting: boolean,
    nitroActive: boolean,
  ): void {
    if (!this.ctx || !this.running || !this.engineOsc1 || !this.engineOsc2 || !this.engineGain || !this.engineFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    const norm = Math.max(0, Math.min(1.1, rpm / Math.max(4000, maxRpm)));
    const baseHz: Record<EngineSoundType, number> = {
      i4: 52,
      i6: 64,
      v8: 38,
      flat6: 68,
      v10: 84,
      hyper: 98,
    };
    const freq = baseHz[soundType] + norm * (baseHz[soundType] * 3.1);
    this.engineOsc1.frequency.setTargetAtTime(freq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(freq * (soundType === 'v8' ? 0.5 : 1.5), now, 0.04);
    this.engineFilter.frequency.setTargetAtTime(280 + norm * 2100 + throttle * 450, now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.065 + throttle * 0.075 + norm * 0.045, now, 0.06);

    if (this.tireGain) {
      this.tireGain.gain.setTargetAtTime(drifting ? 0.08 : 0, now, 0.06);
    }
    if (this.nitroGain) {
      this.nitroGain.gain.setTargetAtTime(nitroActive ? 0.11 : 0, now, 0.06);
    }
  }

  public playTurboShift(): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1900, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.16);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playCollision(intensity: number): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120 + intensity * 60, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.22);
    g.gain.setValueAtTime(0.14 * Math.min(1, intensity + 0.2), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playCountdownBeep(go: boolean): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(go ? 880 : 440, now);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (go ? 0.35 : 0.18));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (go ? 0.38 : 0.2));
  }

  public playVictory(): void {
    if (!this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.1);
      g.gain.setValueAtTime(0.09, now + i * 0.1);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.35);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.1);
      osc.stop(now + i * 0.1 + 0.38);
    });
  }

  public stopEngine(): void {
    if (this.engineOsc1) {
      try { this.engineOsc1.stop(); } catch { /* noop */ }
      this.engineOsc1.disconnect();
      this.engineOsc1 = null;
    }
    if (this.engineOsc2) {
      try { this.engineOsc2.stop(); } catch { /* noop */ }
      this.engineOsc2.disconnect();
      this.engineOsc2 = null;
    }
    if (this.engineGain) {
      this.engineGain.disconnect();
      this.engineGain = null;
    }
    if (this.tireGain) {
      this.tireGain.disconnect();
      this.tireGain = null;
    }
    if (this.nitroGain) {
      this.nitroGain.disconnect();
      this.nitroGain = null;
    }
    this.running = false;
  }

  public dispose(): void {
    this.stopEngine();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
