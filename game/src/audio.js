// All sound is synthesised with WebAudio — no audio files. The engine is two
// detuned oscillators through a low-pass filter, pitched by speed; skids are
// filtered noise; the countdown, fanfare and the music loop are scheduled notes.
// Nothing here runs until the player first presses a key or clicks (the
// browser's gesture rule), and M mutes everything.
export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    engineOsc1: null,
    engineOsc2: null,
    engineFilter: null,
    engineGain: null,
    skidGain: null,
    musicGain: null,
    muted: false,
    musicTimer: null,
    musicStep: 0,
    ready: false,
  };

  /** Create the graph on the first user gesture; safe to call more than once. */
  audio.init = function init() {
    if (audio.ready) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new Ctx();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = audio.muted ? 0 : 0.55;
      audio.master.connect(audio.ctx.destination);

      audio.engineFilter = audio.ctx.createBiquadFilter();
      audio.engineFilter.type = 'lowpass';
      audio.engineFilter.frequency.value = 900;
      audio.engineFilter.connect(audio.master);
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0;
      audio.engineGain.connect(audio.engineFilter);
      audio.engineOsc1 = audio.ctx.createOscillator();
      audio.engineOsc1.type = 'sawtooth';
      audio.engineOsc1.frequency.value = 70;
      audio.engineOsc1.connect(audio.engineGain);
      audio.engineOsc2 = audio.ctx.createOscillator();
      audio.engineOsc2.type = 'square';
      audio.engineOsc2.frequency.value = 35;
      audio.engineOsc2.connect(audio.engineGain);
      audio.engineOsc1.start();
      audio.engineOsc2.start();

      // Skid: a looped noise buffer through a band-pass filter.
      const noise = audio.ctx.createBuffer(1, audio.ctx.sampleRate, audio.ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const skidSrc = audio.ctx.createBufferSource();
      skidSrc.buffer = noise;
      skidSrc.loop = true;
      const skidFilter = audio.ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 900;
      skidFilter.Q.value = 0.8;
      audio.skidGain = audio.ctx.createGain();
      audio.skidGain.gain.value = 0;
      skidSrc.connect(skidFilter);
      skidFilter.connect(audio.skidGain);
      audio.skidGain.connect(audio.master);
      skidSrc.start();

      audio.musicGain = audio.ctx.createGain();
      audio.musicGain.gain.value = 0.16;
      audio.musicGain.connect(audio.master);
      audio.ready = true;
      audio.startMusic();
    } catch {
      // No audio in this browser: the game plays silent.
    }
  };

  /** A short tone: the countdown beeps, the go-note and the fanfare. */
  audio.tone = function tone(freq, at, dur, type = 'sine', vol = 0.3) {
    if (!audio.ready) return;
    const t = audio.ctx.currentTime + at;
    const osc = audio.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  };

  audio.countdownBeep = function countdownBeep(final) {
    if (final) audio.tone(880, 0, 0.5, 'sine', 0.4);
    else audio.tone(440, 0, 0.18, 'sine', 0.3);
  };

  /** The finish fanfare: a rising arpeggio, then a held chord. */
  audio.fanfare = function fanfare() {
    [523, 659, 784, 1047].forEach((freq, i) => audio.tone(freq, i * 0.12, 0.35, 'triangle', 0.32));
    audio.tone(1319, 0.5, 0.7, 'triangle', 0.3);
  };

  /** Engine and skid follow the player's car every frame. */
  audio.update = function update(speed, topSpeed, drifting, offTrack, racing) {
    if (!audio.ready) return;
    const ratio = Math.max(0, Math.min(1, Math.abs(speed) / topSpeed));
    const freq = 62 + ratio * 210 + (drifting ? 18 : 0);
    audio.engineOsc1.frequency.setTargetAtTime(freq, audio.ctx.currentTime, 0.06);
    audio.engineOsc2.frequency.setTargetAtTime(freq / 2, audio.ctx.currentTime, 0.06);
    audio.engineFilter.frequency.setTargetAtTime(500 + ratio * 2400, audio.ctx.currentTime, 0.08);
    audio.engineGain.gain.setTargetAtTime(racing ? 0.05 + ratio * 0.075 : 0, audio.ctx.currentTime, 0.1);
    const skid = drifting || offTrack ? 0.1 : 0;
    audio.skidGain.gain.setTargetAtTime(skid, audio.ctx.currentTime, 0.05);
  };

  // The music loop: a driving bassline in A minor over a soft kick and hats,
  // one eighth-note step every 0.21 s, scheduled a step ahead.
  const BASS = [55, 0, 55, 0, 65.4, 0, 55, 0, 49, 0, 49, 0, 58.3, 0, 73.4, 0];
  audio.startMusic = function startMusic() {
    if (audio.musicTimer !== null) return;
    audio.musicTimer = window.setInterval(() => {
      if (!audio.ready || audio.muted) {
        audio.musicStep += 1;
        return;
      }
      const step = audio.musicStep % 16;
      const bass = BASS[step];
      if (bass > 0) {
        const t = audio.ctx.currentTime;
        const osc = audio.ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = bass;
        const gain = audio.ctx.createGain();
        gain.gain.setValueAtTime(0.5, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
        osc.connect(gain);
        gain.connect(audio.musicGain);
        osc.start(t);
        osc.stop(t + 0.2);
      }
      if (step % 4 === 0) audio.kick();
      if (step % 2 === 1) audio.hat();
      audio.musicStep += 1;
    }, 210);
  };

  audio.kick = function kick() {
    const t = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.12);
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain);
    gain.connect(audio.musicGain);
    osc.start(t);
    osc.stop(t + 0.15);
  };

  audio.hat = function hat() {
    const t = audio.ctx.currentTime;
    const len = Math.floor(audio.ctx.sampleRate * 0.04);
    const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audio.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = audio.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 7000;
    const gain = audio.ctx.createGain();
    gain.gain.value = 0.12;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.musicGain);
    src.start(t);
  };

  audio.setMuted = function setMuted(muted) {
    audio.muted = muted;
    if (audio.master && audio.ctx) {
      audio.master.gain.setTargetAtTime(muted ? 0 : 0.55, audio.ctx.currentTime, 0.05);
    }
  };

  return audio;
}
