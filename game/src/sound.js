// Synthesised sound effects with the Web Audio API — no audio files, no
// network. Thuds, booms, pops and a little chime for finished challenges.
export function createSound() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function noiseBuffer(duration) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function playNoise({ duration = 0.15, frequency = 400, gain = 0.3, type = 'lowpass' }) {
    const ac = ensure();
    if (!ac || muted) return;
    const src = ac.createBufferSource();
    src.buffer = noiseBuffer(duration);
    const filter = ac.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const amp = ac.createGain();
    amp.gain.setValueAtTime(gain, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    src.connect(filter).connect(amp).connect(ac.destination);
    src.start();
    src.stop(ac.currentTime + duration);
  }

  function playTone({ frequency = 440, end = null, duration = 0.15, gain = 0.2, type = 'sine' }) {
    const ac = ensure();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ac.currentTime);
    if (end !== null) osc.frequency.exponentialRampToValueAtTime(end, ac.currentTime + duration);
    const amp = ac.createGain();
    amp.gain.setValueAtTime(gain, ac.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    osc.connect(amp).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + duration);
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
    play(name) {
      if (muted) return;
      if (name === 'thud') {
        playNoise({ duration: 0.12, frequency: 300, gain: 0.25 });
        playTone({ frequency: 120, end: 60, duration: 0.12, gain: 0.2 });
      } else if (name === 'thudHard') {
        playNoise({ duration: 0.2, frequency: 220, gain: 0.4 });
        playTone({ frequency: 100, end: 45, duration: 0.2, gain: 0.3 });
      } else if (name === 'boom') {
        playNoise({ duration: 0.7, frequency: 150, gain: 0.6 });
        playTone({ frequency: 90, end: 30, duration: 0.6, gain: 0.5 });
      } else if (name === 'place') {
        playTone({ frequency: 520, end: 380, duration: 0.08, gain: 0.15, type: 'triangle' });
      } else if (name === 'delete') {
        playTone({ frequency: 300, end: 140, duration: 0.12, gain: 0.15, type: 'triangle' });
      } else if (name === 'nail') {
        playNoise({ duration: 0.06, frequency: 2000, gain: 0.2, type: 'highpass' });
        playTone({ frequency: 900, duration: 0.05, gain: 0.12, type: 'square' });
      } else if (name === 'freeze') {
        playTone({ frequency: 880, end: 1320, duration: 0.18, gain: 0.12, type: 'sine' });
      } else if (name === 'challenge') {
        [523, 659, 784].forEach((f, i) => {
          setTimeout(() => playTone({ frequency: f, duration: 0.18, gain: 0.18, type: 'triangle' }), i * 90);
        });
      }
    },
  };
}
