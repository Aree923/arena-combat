const noiseBuffers = new WeakMap();

function noiseBuffer(context) {
  if (!noiseBuffers.has(context)) {
    const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noiseBuffers.set(context, buffer);
  }
  return noiseBuffers.get(context);
}

/** 將配方排入 AudioContext（也可用 OfflineAudioContext 測試）。節點播完會自動回收。 */
export function playRecipe(context, destination, recipe, { pitch = 1, volume = 1, when = context.currentTime } = {}) {
  for (const { type, f, d, g, at = 0, q = 1, filter = 'bandpass' } of recipe) {
    const start = when + at;
    const end = start + d;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, g * volume), start + Math.min(0.012, d * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    gain.connect(destination);

    let source;
    let frequency;
    if (type === 'noise') {
      source = context.createBufferSource();
      source.buffer = noiseBuffer(context);
      source.loop = true;
      const node = context.createBiquadFilter();
      node.type = filter;
      node.Q.value = q;
      source.connect(node).connect(gain);
      frequency = node.frequency;
    } else {
      source = context.createOscillator();
      source.type = type;
      source.connect(gain);
      frequency = source.frequency;
    }
    frequency.setValueAtTime(f[0] * pitch, start);
    frequency.exponentialRampToValueAtTime(Math.max(20, f[1] * pitch), end);
    source.start(start);
    source.stop(end + 0.02);
  }
}
