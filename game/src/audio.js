// Neon Street Soccer 3v3 — all sound is synthesized with WebAudio. No audio files.
// The bank stays silent until the first user gesture, as browsers require.

export class SoundBank {
  constructor() {
    this.context = null;
    this.master = null;
    this.cheerLevel = 0; // 0..1, set by the game (crowd murmur follows the match)
  }

  ensureAudioContext() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume().catch(() => {});
      return;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.context = new Ctor();
      this.master = this.context.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.context.destination);
    } catch (err) {
      this.context = null;
    }
  }

  playTone(freq, seconds, type, volume, slideTo) {
    if (!this.context || !this.master) return;
    try {
      const now = this.context.currentTime;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + seconds + 0.02);
    } catch (err) {
      // Sound is garnish; a failure must never break the game.
    }
  }

  playNoise(seconds, volume, lowpassHz) {
    if (!this.context || !this.master) return;
    try {
      const now = this.context.currentTime;
      const length = Math.max(1, Math.floor(this.context.sampleRate * seconds));
      const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      const filter = this.context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpassHz;
      const gain = this.context.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      source.start(now);
    } catch (err) {
      // Sound is garnish; a failure must never break the game.
    }
  }

  playKick(powerful) {
    this.playTone(powerful ? 160 : 120, 0.12, 'sine', powerful ? 0.9 : 0.6, 55);
    if (powerful) this.playNoise(0.25, 0.35, 1800);
  }

  playPass() {
    this.playTone(420, 0.07, 'triangle', 0.35, 300);
  }

  playWhistle(long) {
    this.playTone(2350, long ? 0.9 : 0.35, 'square', 0.16);
    this.playTone(2480, long ? 0.9 : 0.35, 'square', 0.1);
  }

  playGoalCheer() {
    this.playNoise(1.6, 0.8, 1200);
    this.playTone(523, 0.5, 'triangle', 0.25, 784);
    this.playTone(659, 0.5, 'triangle', 0.2, 988);
  }

  playClick() {
    this.playTone(700, 0.05, 'square', 0.2);
  }
}
