import INDEX from './sfx/index.json' with { type: 'json' };

/**
 * 音效檔。每個檔案（包）裝多個音效，開頭有一個定位脈衝：各瀏覽器解碼 mp3 時多出的空白不同，以脈衝為零點就不會偏。
 * 檔案與 index.json 由離線腳本產生，見 docs/SOUND.md。
 */
const FILES = Object.fromEntries(Object.entries(import.meta.glob('./sfx/*.mp3', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.slice(6, -4), url]));
/** 最早製作的六名用名字當檔名，其餘用角色 id */
const CHARACTER_PACK = Object.freeze({ fire_sword_male: 'alder', thunder_bow_male: 'ethan', earth_greatsword_male: 'dorn', wind_daggers_female: 'lise', water_pistol_female: 'amy', physical_axe_female: 'leia' });
const MARKER_WITHIN = 0.2; // 定位脈衝一定在開頭這幾秒內

/** 一名角色需要的包 */
export const packsFor = ({ element, weapon, gender }) => {
  const id = `${element}_${weapon}_${gender}`;
  return [`weapon_${weapon}`, `element_${element}`, CHARACTER_PACK[id] ?? id].filter((p) => p in FILES);
};

export class SampleBank {
  #load;
  #packs = new Map(); // 名稱 -> { buffer, zero }；載入中為 null
  #turn = new Map();

  constructor({ load = fetchPack } = {}) {
    this.#load = load;
  }

  /** 只留共用的與這幾包，其餘釋放 */
  async use(packs) {
    const wanted = new Set(['core', ...packs]);
    for (const name of this.#packs.keys()) if (!wanted.has(name)) this.#packs.delete(name);
    await Promise.all([...wanted].filter((name) => !this.#packs.has(name)).map(async (name) => {
      this.#packs.set(name, null);
      try {
        const buffer = await this.#load(FILES[name]);
        if (this.#packs.has(name)) this.#packs.set(name, { buffer, zero: findMarker(buffer) });
      } catch {
        this.#packs.delete(name); // 下載失敗時沿用合成音效，下一場再試
      }
    }));
  }

  /** 取出音效的下一個變化版（輪流，不會連續重複）；沒有或還沒載入時為 null */
  take(name) {
    for (const [pack, data] of this.#packs) {
      const sound = data && INDEX[pack][name];
      if (!sound) continue;
      const turn = this.#turn.get(name) ?? 0;
      this.#turn.set(name, turn + 1);
      const [at, length] = sound.v[turn % sound.v.length];
      return { buffer: data.buffer, at: data.zero + at, length, lead: sound.lead ?? 0, own: isOwn(pack) };
    }
    return null;
  }

  has(name) {
    return this.#packOf(name) !== undefined;
  }

  /** 角色專屬的聲音：已經包含蓄勢與出手，不需要再疊共用的 */
  owns(name) {
    const pack = this.#packOf(name);
    return pack !== undefined && isOwn(pack);
  }

  #packOf(name) {
    for (const [pack, data] of this.#packs) if (data && INDEX[pack][name]) return pack;
    return undefined;
  }
}

const isOwn = (pack) => !/^(core|weapon_|element_)/.test(pack);

function findMarker(buffer) {
  const data = buffer.getChannelData(0);
  const end = Math.min(data.length, buffer.sampleRate * MARKER_WITHIN);
  let best = 0;
  for (let i = 1; i < end; i++) if (Math.abs(data[i]) > Math.abs(data[best])) best = i;
  return best / buffer.sampleRate;
}

/** 用離線的 context 解碼，第一次點擊之前就能準備好 */
async function fetchPack(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`sfx ${response.status}`);
  return new OfflineAudioContext(1, 1, 44100).decodeAudioData(await response.arrayBuffer());
}
