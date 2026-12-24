// The ocean sound button: filtered brown noise that gets darker as you dive,
// plus the odd bubble. Everything is generated, there are no audio files.
import { $, rand } from './util.js';
import { MAX_DEPTH } from './dive.js';

const VOLUME = 0.5;

function brownNoise(ctx, seconds) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = (last + 0.02 * rand(-1, 1)) / 1.02;
    data[i] = last * 3.5;
  }
  return buffer;
}

function createOcean() {
  const ctx = new AudioContext();
  const noise = new AudioBufferSourceNode(ctx, { buffer: brownNoise(ctx, 4), loop: true });
  const filter = new BiquadFilterNode(ctx, { type: 'lowpass' });
  const swell = new GainNode(ctx, { gain: 0.5 });
  const out = new GainNode(ctx, { gain: 0 });
  noise.connect(filter).connect(swell).connect(out).connect(ctx.destination);

  // a slow swell, like waves overhead
  const lfo = new OscillatorNode(ctx, { frequency: 0.09 });
  const lfoAmount = new GainNode(ctx, { gain: 0 });
  lfo.connect(lfoAmount).connect(swell.gain);
  noise.start();
  lfo.start();

  (function bubble() {
    setTimeout(bubble, rand(1500, 6500));
    if (ctx.state !== 'running') return;
    const now = ctx.currentTime;
    const tone = new OscillatorNode(ctx);
    const gain = new GainNode(ctx);
    tone.frequency.setValueAtTime(rand(250, 450), now);
    tone.frequency.exponentialRampToValueAtTime(rand(900, 1500), now + 0.12);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.05, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    tone.connect(gain).connect(filter);
    tone.start(now);
    tone.stop(now + 0.16);
  })();

  return {
    ctx,
    fadeTo: (volume) => out.gain.setTargetAtTime(volume, ctx.currentTime, 0.3),
    setDepth(depth) {
      const shallow = 1 - Math.min(1, depth / MAX_DEPTH);
      filter.frequency.setTargetAtTime(120 + 1500 * shallow ** 2, ctx.currentTime, 0.4);
      lfoAmount.gain.setTargetAtTime(0.45 * shallow, ctx.currentTime, 0.4);
    },
  };
}

export function initSound() {
  const button = $('.sound');
  let ocean = null;
  let on = false;
  let depth = 0;

  addEventListener('depth', (event) => {
    depth = event.detail.depth;
    if (ocean) ocean.setDepth(depth);
  });

  button.addEventListener('click', () => {
    on = !on;
    button.setAttribute('aria-pressed', String(on));
    if (on) {
      ocean ||= createOcean();
      ocean.setDepth(depth);
      ocean.ctx.resume();
      ocean.fadeTo(VOLUME);
    } else {
      ocean.fadeTo(0);
      setTimeout(() => { if (!on) ocean.ctx.suspend(); }, 1200);
    }
  });
}
