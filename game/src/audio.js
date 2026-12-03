// Bean & Bloom Cafe — procedural WebAudio sounds. No audio files: every sound is an
// oscillator or a burst of filtered noise, built when it is played.

export function createAudio() {
  let context = null;
  let enabled = true;

  function ensure() {
    if (!context) {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  /** A short tone: frequency, duration, wave shape, volume and an optional slide. */
  function tone(freq, duration, type = 'sine', volume = 0.12, slideTo = 0) {
    if (!enabled) return;
    const ctx = ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), ctx.currentTime + duration);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.02);
  }

  /** A burst of noise through a low-pass filter: pours, thuds and whooshes. */
  function noise(duration, filterFreq, volume = 0.1) {
    if (!enabled) return;
    const ctx = ensure();
    if (!ctx) return;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  }

  return {
    /** Toggle sound on and off (the M key). */
    get enabled() { return enabled; },
    toggle() { enabled = !enabled; return enabled; },
    unlock() { ensure(); },
    click() { tone(660, 0.06, 'triangle', 0.06); },
    coin() { tone(1318, 0.09, 'sine', 0.1); tone(1760, 0.14, 'sine', 0.08); },
    pour() { noise(0.35, 900, 0.07); tone(420, 0.3, 'sine', 0.04, 300); },
    bell() { tone(1568, 0.25, 'sine', 0.07); tone(2093, 0.3, 'sine', 0.05); },
    build() { noise(0.18, 300, 0.16); tone(180, 0.16, 'triangle', 0.12, 90); },
    error() { tone(160, 0.16, 'square', 0.06, 110); },
    lost() { tone(392, 0.2, 'sine', 0.07, 240); },
    dawn() { tone(523, 0.16, 'triangle', 0.08); tone(659, 0.16, 'triangle', 0.08); tone(784, 0.3, 'triangle', 0.08); },
    win() {
      [523, 659, 784, 1047].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.28, 'triangle', 0.1), i * 130);
      });
    },
  };
}
