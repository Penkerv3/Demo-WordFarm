// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 3] Web Audio API — Âm Thanh Pixel Chiptune
// Tạo âm thanh gõ phím, thu hoạch, chém kiếm, thắng/thua & phát âm tiếng Anh TTS.
// ============================================================================
class SoundFxEngine {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    return this.ctx;
  }

  tone(freq, dur = 0.08, type = 'square', vol = 0.06) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  keyClick() { this.tone(540, 0.04, 'square', 0.04); }
  harvest()  { this.tone(523, 0.08, 'triangle', 0.08); setTimeout(() => this.tone(784, 0.12, 'triangle', 0.08), 80); }
  attack()   { this.tone(240, 0.09, 'sawtooth', 0.07); setTimeout(() => this.tone(420, 0.08, 'square', 0.06), 60); }
  hurt()     { this.tone(150, 0.14, 'sawtooth', 0.08); }
  victory()  { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.14, 'triangle', 0.08), i * 110)); }
  defeat()   { [310, 260, 210].forEach((f, i) => setTimeout(() => this.tone(f, 0.18, 'sawtooth', 0.07), i * 140)); }

  speakEnglish(word) {
    if (!this.enabled || typeof window === 'undefined' || !window.speechSynthesis) return;
    const u = new SpeechSynthesisUtterance(word);
    u.lang = 'en-US';
    u.rate = 0.92;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }
}

export const soundFx = new SoundFxEngine();
