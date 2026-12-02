// All sound is synthesized with WebAudio: no audio files, no network.
// A tiny synth voice (oscillator + gain envelope) and a noise burst for
// water, played through one shared context that starts on first input.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let padNodes = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, when = 0, slideTo = 0) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + when;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, when = 0, lowpass = 1200) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + when;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(t0);
  }

  return {
    // Call once on the first user gesture so the browser allows sound.
    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume();
    },
    setMuted(value) {
      muted = value;
    },
    isMuted() {
      return muted;
    },
    plant() {
      tone(520, 0.09, 'sine', 0.16, 0, 760);
    },
    water() {
      noise(0.35, 0.22, 0, 900);
      tone(300, 0.2, 'sine', 0.05, 0, 180);
    },
    harvest() {
      tone(660, 0.1, 'triangle', 0.18);
      tone(880, 0.14, 'triangle', 0.18, 0.07);
      tone(1320, 0.18, 'triangle', 0.14, 0.14);
    },
    coin() {
      tone(1180, 0.07, 'square', 0.06);
      tone(1560, 0.12, 'square', 0.06, 0.06);
    },
    day() {
      tone(392, 0.16, 'triangle', 0.14);
      tone(523, 0.16, 'triangle', 0.14, 0.12);
      tone(659, 0.24, 'triangle', 0.14, 0.24);
    },
    rain() {
      noise(0.8, 0.1, 0, 1600);
    },
    pest() {
      tone(180, 0.25, 'sawtooth', 0.07, 0, 90);
    },
    error() {
      tone(160, 0.12, 'square', 0.08, 0, 110);
    },
    // A soft pad under the title screen.
    startPad() {
      const c = ensure();
      if (!c || muted || padNodes) return;
      const gain = c.createGain();
      gain.gain.value = 0.035;
      gain.connect(c.destination);
      const notes = [262, 330, 392];
      padNodes = notes.map((freq) => {
        const osc = c.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        osc.connect(gain);
        osc.start();
        return osc;
      });
    },
    stopPad() {
      if (!padNodes) return;
      for (const osc of padNodes) {
        try {
          osc.stop();
        } catch {
          // Already stopped.
        }
      }
      padNodes = null;
    },
  };
}
