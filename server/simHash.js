import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../src/', import.meta.url));
/** 會影響戰鬥結果的程式。伺服器與網頁的這些檔案必須完全相同，雙方才會算出同一場戰鬥 */
const PARTS = ['ai', 'characters', 'combat', 'config', 'controllers/AIController.js', 'controllers/PlayerController.js', 'core/math.js', 'core/exactMath.js', 'core/EventBus.js', 'elements', 'entities/Character.js', 'net/protocol.js', 'net/playerStreams.js', 'physics', 'pve', 'skills', 'weapons'];

/** 換行字元統一後再計算，Windows 與 Linux 取出的檔案會得到相同結果 */
export function simulationHash() {
  const hash = createHash('sha256');
  const add = (path) => {
    if (path.endsWith('.js')) hash.update(path).update(readFileSync(join(ROOT, path), 'utf8').replaceAll('\r', ''));
    else for (const name of readdirSync(join(ROOT, path)).sort()) add(`${path}/${name}`);
  };
  PARTS.forEach(add);
  return hash.digest('hex').slice(0, 12);
}
