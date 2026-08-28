export class AudioManager {
  private context?: AudioContext;
  private mutedByPause = false;
  enabled = true;

  async unlock(): Promise<void> {
    if (!this.context) this.context = new AudioContext();
    if (this.context.state === 'suspended' && !this.mutedByPause) await this.context.resume().catch(() => undefined);
  }

  setPaused(paused: boolean): void {
    this.mutedByPause = paused;
    if (!this.context) return;
    if (paused) void this.context.suspend(); else if (this.enabled) void this.context.resume();
  }

  private tone(freq: number, duration: number, type: OscillatorType, gain: number, endFreq = freq): void {
    if (!this.enabled || this.mutedByPause || !this.context) return;
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const volume = this.context.createGain();
    oscillator.type = type; oscillator.frequency.setValueAtTime(freq, now); oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    volume.gain.setValueAtTime(gain, now); volume.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(volume).connect(this.context.destination); oscillator.start(now); oscillator.stop(now + duration);
  }

  strike(grade: string): void {
    this.tone(grade === 'MISS' ? 95 : 185, 0.13, 'square', 0.12, 70);
    if (grade === 'PERFECT') { this.tone(680, 0.19, 'sine', 0.08, 1100); this.tone(1020, 0.15, 'sine', 0.05, 1360); }
    else if (grade === 'GREAT') this.tone(520, 0.13, 'sine', 0.05, 760);
  }

  coins(): void { this.tone(700, 0.08, 'sine', 0.05, 1000); window.setTimeout(() => this.tone(980, 0.12, 'sine', 0.04, 1350), 75); }
  unlockItem(): void { this.tone(330, 0.3, 'triangle', 0.05, 880); }
}
