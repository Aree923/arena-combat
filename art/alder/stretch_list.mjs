// 列出拉伸超過 2 倍的邊。node stretch_list.mjs x x <glb 資料夾>
// 20 個動作 × 30 個時間點，新舊阿爾同一套量測。node motion_audit.mjs x x <glb 資料夾> [輸出.json]
import fs from 'node:fs'; process.argv[2] = '/dev/null';
const src = fs.readFileSync(new URL('./motion_shoot.mjs', import.meta.url), 'utf8').split('\nconst p = await open()')[0].replace("JSON.parse(fs.readFileSync(job, 'utf8'))", '{}').replace("new URL('../../', import.meta.url)", `new URL('../../', '${import.meta.url}')`).replace(/from '(?!node:)([^']+)'/g, (_, m) => `from '${import.meta.resolve(m)}'`);
const { open } = await import(`data:text/javascript;base64,${Buffer.from(src).toString('base64')}`);
const p = await open('audit'), clips = await p.evaluate(() => window.clips);
const e = await p.evaluate((c) => window.stretchEdges('new', c), clips); const g = {}; for (const x of e) { const k = x.wa.split('+').map((v)=>v.split(' ')[0]).sort().join('/'); (g[k] ??= []).push(x); }
console.log('總數', e.length); for (const [k, l] of Object.entries(g).sort((a, b) => b[1][0].r - a[1][0].r)) { console.log(`${k}：${l.length} 條`); for (const x of l.slice(0, Number(process.env.N ?? 3))) console.log('  ', x.r.toFixed(2), x.clip, (x.l*1000).toFixed(0)+'mm', x.a, x.wa, '→', x.b, x.wb); } process.exit(0);
