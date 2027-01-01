"""把 dist 包成兩個可以放上 claude.ai 的私人頁面：試玩、流暢度量測。
用法：npx vite build && python3 art/alder/pages/build.py <輸出資料夾>
那裡不能放 .glb，也不能帶網址參數，所以模型改存成文字，開關寫在頁面裡。"""
import base64, json, re, shutil, sys
from pathlib import Path

HERE = Path(__file__).parent
DIST = HERE.parents[2] / 'dist'
PAGES = {
    'play': ('雲上試煉 新模型試玩', ['load-model.js', 'play.js'], '雲上試煉的私人試玩頁：可以直接玩的 3D 日系動漫競技場對戰遊戲，用來試用新的角色模型，打開後預設是雙匕首女角莉絲。畫面上方的按鈕可以在新版與原本之間切換。支援電腦的鍵盤滑鼠與手機橫向觸控，可和電腦對手練習。'),
    'fps': ('雲上試煉 流暢度量測', ['load-model.js', 'measure.js'], '雲上試煉的私人量測頁：按一下就自動比較原本與新版畫面在這台電腦上的每秒幀數，大約三分鐘，最後顯示平均與最慢 1% 的結果表。'),
}
out = Path(sys.argv[1])
MODELS = {p.stem: base64.b64encode(p.read_bytes()).decode() for p in sorted((DIST / 'models').glob('*.glb'))}
for name, (title, scripts, about) in PAGES.items():
    root = out / name
    shutil.rmtree(root, ignore_errors=True)
    (root / 'models').mkdir(parents=True)
    shutil.copytree(DIST / 'assets', root / 'assets')
    for icon in ('icon-192.png', 'apple-touch-icon.png'):
        shutil.copy(DIST / icon, root / icon)
    for model, text in MODELS.items():
        (root / f'models/{model}.json').write_text(json.dumps([{'data': text[i:i + 60000]} for i in range(0, len(text), 60000)]))
    html = (DIST / 'index.html').read_text()
    html = re.sub(r'<title>.*?</title>', f'<title>{title}</title>\n    <meta name="claude:search" content="{about}">', html)
    html = re.sub(r'\s*<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>', '', html)
    html = re.sub(r'(src|href)="/', r'\1="./', html)
    script = '\n'.join((HERE / s).read_text() for s in scripts)
    at = html.index('<script')
    html = html[:at] + '<link rel="icon" type="image/png" href="./icon-192.png" />\n    <script>\n' + script + '    </script>\n    ' + html[at:]
    (root / 'index.html').write_text(html)
    print(root, sorted(str(f.relative_to(root)) for f in root.rglob('*') if f.is_file()))
