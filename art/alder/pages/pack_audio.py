"""把試玩頁的 mp3 合併成幾個文字包（那裡不能放 mp3）：python3 pack_audio.py <build.py 產生的 play 資料夾>"""
import base64,json,re,sys
from pathlib import Path
r=Path(sys.argv[1]); g={}
for f in sorted((r/'assets').glob('*.mp3')):
    m=re.match(r'(fire|water|wind|thunder|earth|physical)_',f.name); k=m[1] if m else 'core' if re.match('core|element|weapon|alder|amy|dorn|ethan|leia|lise',f.name) else 'music'
    g.setdefault(k,[]).append(f)
(r/'audio').mkdir(exist_ok=True); where={}
for k,fs in g.items():
    rows=[]
    for f in fs:
        d=base64.b64encode(f.read_bytes()).decode(); where[f.name]=k
        rows+=[{'file':f.name,'data':d[i:i+60000]} for i in range(0,len(d),60000)]; f.unlink()
    (r/f'audio/{k}.json').write_text(json.dumps(rows))
h=(r/'index.html').read_text(); i=h.index('<script>\n')+9
(r/'index.html').write_text(h[:i]+'window.AUDIO_PACKS = '+json.dumps(where)+';\n'+((Path(__file__).parent/'load-audio.js').read_text())+h[i:])
