# 試煉六區場景：未完成的起頭

只有可以切換場景的骨架，還沒有任何一區的美術；目前每一區看起來都和雲上神殿相同。由「場地組」接手，要不要沿用由接手的人決定。

- `Arena.home`：雲上神殿的所有物件。界線留在 `Arena.group`，各區共用，顏色由 `barrier.glowLow`、`glowHigh` 調整。
- `SceneManager.setRegion(id)`：`Game.startTrial` 會傳入關卡的屬性，其他情況傳 null。`?art=old` 沒有分區。
- `src/scene/regions/RegionScenes.js`：在 `BUILDERS` 登記一區，第一次進入才建立。
- `createFloorTexture(…, theme)`：磚色、落葉與中央紋樣可換。`paintFloor(…, { sheen, haze, extra, key })`：反光與遠處顏色可換。`PostGlow` 的 `warm`：亮部色調。

原本打算先做水之領域：取消浮島，改成一望無際的鏡面湖；平台往下成階入水，四座白色月洞門、石燈籠、荷花、遠方石灰岩山峰與瀑布，清晨的青藍天色。倒影可以用上下翻轉的網格加半透明水面，不必多畫一次整個場景。

限制：只改畫面，場地大小、碰撞、數值不變；雙莉絲最重畫面已到 196,440 面（上限 200,000），新場景的面數與繪製次數不可超過雲上神殿。
