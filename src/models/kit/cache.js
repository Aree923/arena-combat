const LIMIT = 6;

/**
 * 保留最近用過的計算結果（只有 CPU 端的陣列，不含 GPU 資源）。
 * 切換角色或重新開始時直接重用，超過數量就淘汰最久沒用的，72 名角色也不會占滿記憶體。
 */
export function remember(map, key, make) {
  const value = map.get(key) ?? make();
  map.delete(key);
  map.set(key, value);
  if (map.size > LIMIT) map.delete(map.keys().next().value);
  return value;
}
