cd /home/claude/lise; EB=/home/claude/tools/node_modules/.bin/esbuild; export NODE_PATH=/home/claude/arena-combat/node_modules
for f in clips face; do $EB dump_$f.mjs --bundle --platform=node --format=esm --outfile=/tmp/dump_$f.mjs --log-level=error && node /tmp/dump_$f.mjs >/dev/null; done
/home/claude/bl/bin/python build_lise.py 2>&1 | grep -E "RESULT|Error|line"; cp out/lise.glb out/lise_dagger.glb page/; mkdir -p page/face; cp ../arena-combat/src/face/*.js lise_face.js page/face/
