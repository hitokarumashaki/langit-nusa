// Langit Nusa — sound, synthesised live with WebAudio.
// One job: every sound the game makes, built from oscillators and noise — no audio
// files, no network. Starts only after the player's first gesture.

export function makeAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let windSrc = null;
  let windGain = null;
  let windFilter = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'sine';
      engineOsc2.frequency.value = 110;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineGain);
      engineOsc2.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      engineOsc2.start();

      const len = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      windSrc = ctx.createBufferSource();
      windSrc.buffer = buffer;
      windSrc.loop = true;
      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 400;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(ctx.destination);
      windSrc.start();
      return true;
    } catch (e) {
      ctx = null;
      return false;
    }
  }

  function blip(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    try {
      const osc = ctx.createOscillator();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur + 0.02);
    } catch (e) {}
  }

  return {
    ensure,
    setMuted(m) {
      muted = m;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
    },
    isMuted() {
      return muted;
    },
    setEngine(throttle, speed, flying) {
      if (!ctx || muted || !engineGain) return;
      const target = flying ? 0.02 + throttle * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
      engineOsc.frequency.setTargetAtTime(50 + throttle * 55 + speed * 0.4, ctx.currentTime, 0.1);
      engineOsc2.frequency.setTargetAtTime(100 + throttle * 110 + speed * 0.8, ctx.currentTime, 0.1);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.06, speed * 0.0007) : 0, ctx.currentTime, 0.2);
      windFilter.frequency.setTargetAtTime(300 + speed * 8, ctx.currentTime, 0.2);
    },
    chime() {
      blip(880, 0.35, 'sine', 0.16, 1320);
      setTimeout(() => blip(1320, 0.3, 'sine', 0.12, 1760), 90);
    },
    thud() {
      blip(90, 0.25, 'sine', 0.25, 45);
    },
    crash() {
      blip(160, 0.7, 'sawtooth', 0.2, 30);
      blip(70, 0.9, 'square', 0.14, 28);
    },
    click() {
      blip(660, 0.08, 'sine', 0.1);
    },
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.4, 'triangle', 0.14), i * 120));
    },
  };
}
