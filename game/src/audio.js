// LAST STONE audio: everything is synthesised with WebAudio — slide
// hiss, stone clacks, brush noise and the end chime. No audio files,
// no network. Silent when the browser has no AudioContext.
export function createAudio() {
  let ctx = null;
  let slideGain = null;
  let slideSource = null;
  let sweepGain = null;
  let sweepSource = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function startLoop(kind) {
    const c = ensure();
    if (!c) return null;
    const source = c.createBufferSource();
    source.buffer = noiseBuffer(1);
    source.loop = true;
    const filter = c.createBiquadFilter();
    filter.type = kind === 'slide' ? 'lowpass' : 'bandpass';
    filter.frequency.value = kind === 'slide' ? 900 : 2400;
    filter.Q.value = 0.8;
    const gain = c.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(c.destination);
    source.start();
    return { source, gain };
  }

  return {
    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume().catch(() => {});
    },
    setSlide(level) {
      const c = ensure();
      if (!c) return;
      if (!slideSource) {
        const loop = startLoop('slide');
        if (!loop) return;
        slideSource = loop.source;
        slideGain = loop.gain;
      }
      slideGain.gain.setTargetAtTime(Math.min(0.16, level * 0.16), c.currentTime, 0.05);
    },
    stopSlide() {
      if (slideGain && ctx) slideGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    },
    setSweep(on) {
      const c = ensure();
      if (!c) return;
      if (on && !sweepSource) {
        const loop = startLoop('sweep');
        if (!loop) return;
        sweepSource = loop.source;
        sweepGain = loop.gain;
      }
      if (sweepGain) sweepGain.gain.setTargetAtTime(on ? 0.12 : 0, c.currentTime, 0.03);
    },
    clack(strength) {
      const c = ensure();
      if (!c) return;
      try {
        const t = c.currentTime;
        const osc = c.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(620, t);
        osc.frequency.exponentialRampToValueAtTime(180, t + 0.07);
        const gain = c.createGain();
        gain.gain.setValueAtTime(Math.min(0.35, 0.1 + strength * 0.25), t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.connect(gain).connect(c.destination);
        osc.start(t);
        osc.stop(t + 0.14);
      } catch {}
    },
    chime() {
      const c = ensure();
      if (!c) return;
      try {
        const notes = [523.25, 659.25, 783.99];
        notes.forEach((freq, i) => {
          const t = c.currentTime + i * 0.12;
          const osc = c.createOscillator();
          osc.type = 'triangle';
          osc.frequency.value = freq;
          const gain = c.createGain();
          gain.gain.setValueAtTime(0.0001, t);
          gain.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
          osc.connect(gain).connect(c.destination);
          osc.start(t);
          osc.stop(t + 0.55);
        });
      } catch {}
    },
    click() {
      const c = ensure();
      if (!c) return;
      try {
        const t = c.currentTime;
        const osc = c.createOscillator();
        osc.type = 'square';
        osc.frequency.value = 880;
        const gain = c.createGain();
        gain.gain.setValueAtTime(0.08, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        osc.connect(gain).connect(c.destination);
        osc.start(t);
        osc.stop(t + 0.07);
      } catch {}
    },
  };
}
