// Sound, made not fetched: every effect is a small WebAudio oscillator (or filtered noise for
// water), so the game needs no audio files and makes no network request. The context is created
// on the first user gesture; nothing plays before that.

export function createSound() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context && context.state === 'suspended') void context.resume();
    return context;
  }

  function tone(freq, dur, type, gain, when, slideTo) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.exponentialRampToValueAtTime(gain || 0.12, t0 + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, gain) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2400;
    const amp = ctx.createGain();
    amp.gain.value = gain || 0.08;
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start(t0);
  }

  return {
    unlock() {
      ensure();
    },
    setMuted(value) {
      muted = value;
    },
    isMuted() {
      return muted;
    },
    plant() {
      tone(300, 0.12, 'triangle', 0.12, 0, 520);
    },
    water() {
      noise(0.35, 0.07);
      tone(500, 0.3, 'sine', 0.05, 0, 240);
    },
    harvest() {
      tone(660, 0.1, 'triangle', 0.12);
      tone(880, 0.16, 'triangle', 0.12, 0.08);
    },
    coin() {
      tone(988, 0.1, 'sine', 0.1);
      tone(1319, 0.22, 'sine', 0.1, 0.07);
    },
    day() {
      tone(523, 0.12, 'triangle', 0.1);
      tone(659, 0.12, 'triangle', 0.1, 0.1);
      tone(784, 0.2, 'triangle', 0.1, 0.2);
    },
    error() {
      tone(160, 0.16, 'square', 0.06, 0, 110);
    },
    click() {
      tone(700, 0.05, 'sine', 0.06);
    },
  };
}
