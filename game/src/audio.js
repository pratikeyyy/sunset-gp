// All sound is synthesised with WebAudio: an engine hum that follows speed, a countdown
// beep, a lap chime, a nitro whoosh and a finish fanfare. Nothing is loaded from the network.
// The context is created on the first user gesture, so browsers' autoplay rules are respected.
export function createAudio() {
  let ctx = null;
  let engine = null;
  let engineGain = null;
  let engineFilter = null;
  let muted = false;
  let skid = null;
  let skidGain = null;

  function ensure() {
    if (ctx !== null) return true;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 60;
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engine.connect(engineFilter).connect(engineGain).connect(ctx.destination);
      engine.start();
      const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      skid = ctx.createBufferSource();
      skid.buffer = noise;
      skid.loop = true;
      const skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 900;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skid.connect(skidFilter).connect(skidGain).connect(ctx.destination);
      skid.start();
      return true;
    } catch {
      ctx = null;
      return false;
    }
  }

  function resume() {
    if (ensure() && ctx.state === 'suspended') void ctx.resume();
  }

  function setEngine(speedRatio, racing) {
    if (!ctx || muted) return;
    const target = racing ? 0.05 + speedRatio * 0.075 : 0;
    engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
    engine.frequency.setTargetAtTime(58 + speedRatio * 165, ctx.currentTime, 0.08);
    engineFilter.frequency.setTargetAtTime(380 + speedRatio * 1400, ctx.currentTime, 0.1);
  }

  function setSkid(amount) {
    if (!ctx || muted) return;
    skidGain.gain.setTargetAtTime(amount * 0.05, ctx.currentTime, 0.05);
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  return {
    resume,
    setEngine,
    setSkid,
    beep: (final) => tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.12),
    chime: () => {
      tone(660, 0.16, 'sine', 0.14);
      tone(990, 0.3, 'sine', 0.14, 0.12);
    },
    nitro: () => tone(220, 0.5, 'sawtooth', 0.08),
    fanfare: () => {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.14, i * 0.13));
    },
    toggleMute() {
      muted = !muted;
      if (ctx) {
        engineGain.gain.value = 0;
        skidGain.gain.value = 0;
      }
      return muted;
    },
    get isMuted() {
      return muted;
    },
  };
}
