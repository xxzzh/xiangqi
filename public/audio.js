// Lightweight zero-dependency WebAudio feedback for moves, captures, checks, and drill completion.
(function (root) {
  let ctx = null;
  function getContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone({ freq = 220, endFreq = 120, duration = 0.08, type = 'triangle', gain = 0.14, delay = 0 }) {
    const audio = getContext();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    amp.gain.setValueAtTime(0.001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(amp);
    amp.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  const SoundFX = {
    enabled: true,
    move() {
      if (!this.enabled) return;
      tone({ freq: 290, endFreq: 130, duration: 0.065, type: 'triangle', gain: 0.13 });
    },
    capture() {
      if (!this.enabled) return;
      tone({ freq: 380, endFreq: 140, duration: 0.085, type: 'sawtooth', gain: 0.11 });
      tone({ freq: 190, endFreq: 95, duration: 0.09, type: 'triangle', gain: 0.14, delay: 0.025 });
    },
    check() {
      if (!this.enabled) return;
      tone({ freq: 520, endFreq: 480, duration: 0.11, type: 'sine', gain: 0.13 });
      tone({ freq: 660, endFreq: 620, duration: 0.14, type: 'sine', gain: 0.13, delay: 0.11 });
    },
    success() {
      if (!this.enabled) return;
      tone({ freq: 523, endFreq: 523, duration: 0.11, type: 'sine', gain: 0.12, delay: 0 });
      tone({ freq: 659, endFreq: 659, duration: 0.12, type: 'sine', gain: 0.12, delay: 0.09 });
      tone({ freq: 784, endFreq: 784, duration: 0.18, type: 'sine', gain: 0.13, delay: 0.18 });
    },
    wrong() {
      if (!this.enabled) return;
      tone({ freq: 240, endFreq: 185, duration: 0.14, type: 'triangle', gain: 0.12 });
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = { SoundFX };
  else root.SoundFX = SoundFX;
})(globalThis);
