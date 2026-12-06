import type { EngineEvent } from '../engine/types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    try {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return;
      if (!this.ctx) {
        this.ctx = new AudioCtor();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // AudioContext blocked or unsupported
    }
  }

  public handleEvent(event: EngineEvent): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    switch (event.type) {
      case 'countdown_tick':
        this.tone(event.value === 1 ? 880 : 587, 0.09, 'triangle', 0.14);
        break;
      case 'hit': {
        const semitoneBoost = Math.min(14, event.streak - 1);
        const baseFreq = event.kind === 'micro' ? 660 : event.kind === 'moving' ? 580 : 490;
        const freq = baseFreq * Math.pow(2, semitoneBoost / 12);
        this.tone(freq, 0.085, 'sine', 0.16);
        this.tone(freq * 1.5, 0.05, 'triangle', 0.07, 0.02);
        break;
      }
      case 'decoy_hit':
        this.tone(160, 0.22, 'sawtooth', 0.18);
        this.tone(115, 0.25, 'square', 0.12, 0.06);
        break;
      case 'miss':
        if (event.reason === 'empty_click') {
          this.tone(180, 0.07, 'sine', 0.08);
        }
        break;
      case 'phase_change':
        if (event.phase === 'overdrive') {
          this.tone(440, 0.1, 'sawtooth', 0.12, 0);
          this.tone(659, 0.1, 'sawtooth', 0.12, 0.08);
          this.tone(880, 0.24, 'triangle', 0.16, 0.16);
        } else {
          this.tone(523, 0.08, 'triangle', 0.1, 0);
          this.tone(659, 0.12, 'triangle', 0.1, 0.07);
        }
        break;
      case 'run_end':
        this.tone(523, 0.11, 'triangle', 0.14, 0);
        this.tone(659, 0.11, 'triangle', 0.14, 0.1);
        this.tone(784, 0.14, 'triangle', 0.15, 0.2);
        this.tone(1046, 0.28, 'sine', 0.17, 0.31);
        break;
    }
  }

  private tone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0,
  ): void {
    if (!this.ctx) return;
    try {
      const now = this.ctx.currentTime + delaySec;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // Ignore oscillator scheduling errors
    }
  }
}
