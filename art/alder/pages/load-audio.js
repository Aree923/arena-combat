// 音效與音樂合併成幾個包，第一次用到才下載
{
  const real = window.fetch, packs = {};
  const pack = (name) => (packs[name] ??= real(`./audio/${name}.json`).then((r) => r.json()).then((rows) => { const all = {}; for (const { file, data } of rows) all[file] = (all[file] ?? '') + data; return all; }));
  window.fetch = async (q, o) => {
    const file = String(q?.url ?? q).match(/assets\/([^/?]+\.mp3)/)?.[1];
    if (!file) return real(q, o);
    const text = atob((await pack(window.AUDIO_PACKS[file]))[file]), bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) bytes[i] = text.charCodeAt(i);
    return new Response(bytes, { headers: { 'Content-Type': 'audio/mpeg' } });
  };
}
