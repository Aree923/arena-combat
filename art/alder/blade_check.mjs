// node shot.mjs <new|old> <out> : 真正的對戰鏡頭，固定步進
// node art/alder/blade_check.mjs new：亂跑亂打 150 秒，逐格量劍的方向，找出突然轉向或翻面的動作
import { chromium } from '@playwright/test'; import { createServer } from 'vite'; import fs from 'node:fs';
const [,,mode,out,...pick]=process.argv;fs.mkdirSync(out,{recursive:true});
const s=await createServer({root:process.cwd(),logLevel:'error',server:{port:mode==='new'?5331:5332,hmr:false,watch:null}});await s.listen();
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:1280,height:720}});p.on('pageerror',e=>console.log('PAGEERR',e.message));p.on('console',m=>/warn|error/.test(m.type())&&!/GPU stall|ERR_|502|404/.test(m.text())&&console.log(m.type(),m.text().slice(0,900)));
await p.goto(`http://127.0.0.1:${mode==='new'?5331:5332}/?debug${mode==='new'?'&art=new':''}`);await p.waitForFunction(()=>window.__arena?.session,null,{timeout:90000});await p.waitForTimeout(1000);
await p.evaluate(()=>{const g=window.__arena;g.loop.stop();g.input.requestLock=()=>{};g.scene.adaptive=false;g.scene.ratio=1;g.scene.resize();document.getElementById('ui').style.visibility='hidden'});
// 腳本：每段 [按鍵, 幀數]；連段直接連點
const SC={film:{dist:9.5,frames:Array.from({length:150},(_,i)=>i*2+1),cmd:(f)=>f<50?{moveX:-1,moveZ:.45}:f<78?{moveX:.5,moveZ:1}:f<100?{moveX:0,moveZ:1}:f<250?{attack:f%2===0}:{}}};

const r=await p.evaluate(async()=>{const g=window.__arena;if(g.state.is('BATTLE'))g.state.change('PAUSED');g.choice={element:'fire',weapon:'sword',gender:'male'};g.rival={element:'wind',weapon:'sword',gender:'female'};if(g.state.is('MENU'))g.state.change('CHARACTER_SELECT');g.startBattle();const sim=g.session.simulation;sim.controllers.length=0;const{player,enemy}=sim;player.stats.maxHp=player.hp=enemy.stats.maxHp=enemy.hp=1e7;
let q=7;const rnd=()=>{q=(q*16807)%2147483647;return q/2147483647};const base={moveX:0,moveZ:0,faceYaw:0,attack:false,heavy:false,heavyHold:false,dodge:false,skill1:false,skill2:false,ultimate:false};let f=0,plan={},until=0,foe={};
sim.controllers.push({update(){if(f>=until){const k=rnd();const a=rnd()*6.283;until=f+8+Math.floor(rnd()*45);plan=k<.45?{moveX:Math.sin(a),moveZ:Math.cos(a)}:k<.68?{atk:1}:k<.84?{moveX:Math.sin(a),moveZ:Math.cos(a),dodge:true}:k<.9?{skill1:true}:k<.96?{skill2:true}:{};foe=rnd()<.25?{atk:1}:{};if(rnd()<.05)player.skills.gainEnergy(1e4),plan={ultimate:true}}
const o=(c)=>c.atk?{attack:f%2===0}:c;Object.assign(player.command,base,{faceYaw:Math.atan2(enemy.position.x-player.position.x,enemy.position.z-player.position.z)},o(plan));Object.assign(enemy.command,base,{faceYaw:Math.atan2(player.position.x-enemy.position.x,player.position.z-enemy.position.z)},o(foe))}});
const v=g.session.views[0],b=v.model.bones,V=v.position.constructor,Q=b.handR.quaternion.constructor;let last=null,prev='';const ev=[];let since=0;
for(;f<60*150;f++){sim.step(1/60);g.session.updateViews(1/60,1);v.model.group.updateMatrixWorld(true);const gq=v.model.group.getWorldQuaternion(new Q()).invert();const hq=gq.multiply(b.handR.getWorldQuaternion(new Q()));const z=new V(0,0,1).applyQuaternion(hq),y=new V(0,1,0).applyQuaternion(hq);const c=v.animation.current;since=c===prev?since+1:0;if(since===0&&prev)window.__from=prev;prev=c;if(last){const d=z.angleTo(last.z)*57.3;const yy=last.y.clone().applyQuaternion(new Q().setFromUnitVectors(last.z,z));const roll=yy.angleTo(y)*57.3;ev.push([window.__from+'>'+c,since,d,roll,player.attack?.elapsed??player.state.time])}last={z,y}}
return ev});
const G={};for(const[k,s,d,ro,t]of r){const c=k.split('>')[1];const key=s<14?k:c+' (中段)';const e=G[key]??={n:0,d:0,ro:0,ds:0,rs:0};e.n++;if(d>e.d){e.d=d;e.ds=s+'@'+t.toFixed(2)}if(ro>e.ro){e.ro=ro;e.rs=s+'@'+t.toFixed(2)}}
console.log(Object.entries(G).filter(([,e])=>e.d>25||e.ro>35).sort((a,b)=>Math.max(b[1].d,b[1].ro)-Math.max(a[1].d,a[1].ro)).slice(0,45).map(([k,e])=>`${k.padEnd(34)} 指向每格最多 ${e.d.toFixed(0).padStart(3)}° (第${e.ds}) 翻轉 ${e.ro.toFixed(0).padStart(3)}° (第${e.rs})`).join('\n'));console.log('轉超過40°的格數',r.filter(x=>x[2]>40).length,'翻超過40°',r.filter(x=>x[3]>40).length,'總格數',r.length);
process.exit(0)
