/* BONES 3D ROOM AUDIT
   Opens DOGCAM 3D in headless Chromium and works it with real touches: tap to open, drag, pinch,
   bowl, pat, lamp, call him over, mess to bin, sponge, throw and carry, full height, close. The
   game's clock is stepped by hand, so it is the same run however slow the machine is.
   Writes <out>/<step>.png and prints PASS or FAIL per control. The pictures still need looking at.
   Usage:  node tools/room3d-audit.mjs [game.html] [outDir]
   GFX=retro audits the pixel picture instead of HD; DPR=1 TIER=3 is the quick way round, for the controls alone
   ONLY=feet runs just the other half: his paws on the carpet from all round (run it alongside) */
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import fs from 'fs'; import path from 'path';
const HF=path.resolve(process.argv[2] || fs.readdirSync('.').filter(f=>/^bones-v.*\.html$/.test(f)).sort().pop());
const OUT=path.resolve(process.argv[3] || 'room3d-audit-out'); fs.mkdirSync(OUT,{recursive:true});
async function start(opt={}){
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const ctx=await b.newContext({viewport:opt.vp||{width:390,height:844},deviceScaleFactor:opt.dpr||+process.env.DPR||2,isMobile:true,hasTouch:true});
  if(opt.theme) await ctx.addInitScript(t=>localStorage.setItem('bones_theme',t),opt.theme);
  const p=await ctx.newPage(); p.errs=[]; p.on('pageerror',e=>{p.errs.push(e.message);console.log('ERR',e.message,(e.stack||'').split('\n').slice(1,4).join('|').slice(0,400))}); p.on('console',m=>{ if(['error','warning'].includes(m.type())&&!/GPU stall|sw.js|AudioContext/.test(m.text())) console.log(m.type(),m.text().slice(0,900)); });
  await p.goto('file://'+HF); await p.waitForTimeout(2500);
  await p.evaluate(()=>document.querySelector('#breedBones').click()); await p.waitForTimeout(300);
  await p.evaluate(()=>document.querySelector('#adopt').click()); await p.waitForTimeout(2500);
  await p.evaluate(([gfx,tier])=>{ document.querySelectorAll('.overpanel.show,#choice.show').forEach(e=>e.classList.remove('show'));
   S.ballOwned=true; S.energy=100; S.food=100; S.water=100; S.hunger=90;S.thirst=90; S.fun=60; S.mood=100; S.lvl=12; XPANIM.lvl=12; S.bedTier=2; S.pup.owned=true; S.slingShots=99; BOWL.level=0.8; FBOWL.level=0.7; ROOM3D.lockQ=true; S.r3Auto=1; S.r3Pos=null; ROOM3D.close(true); if(gfx==='retro') S.r3Gfx='retro'; if(tier) ROOM3D.tier(+tier);
   // step the clock by hand: the page's own loop is stopped and frames are asked for
   window.__raf=window.requestAnimationFrame; let cb=null; window.requestAnimationFrame=f=>{ if(f===loop){ cb=f; return 0; } return __raf(f); };
   window.__T=performance.now(); window.step=(n,ms=33)=>{ for(let i=0;i<n;i++){ __T+=ms; const f=cb; cb=null; if(f) f(__T); } };
  },[process.env.GFX,process.env.TIER]);
  await p.waitForTimeout(300);
  return {b,p};
}
const {b,p}=await start(); const cam=async(n)=>{ await p.locator('#cam').screenshot({path:OUT+'/'+n+'.png'}); };
const ev=(f,a)=>p.evaluate(f,a); const st=(n,ms)=>ev(([n,ms])=>step(n,ms),[n,ms||33]);
const cdp=await p.context().newCDPSession(p);
const touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map((q,i)=>({x:q[0],y:q[1],id:i}))});
const tap=async(x,y)=>{ await touch('touchStart',[[x,y]]); await touch('touchEnd',[]); };
let bad=0; const check=(n,ok,v)=>{ if(!ok) bad++; console.log(ok?'PASS':'FAIL',n,JSON.stringify(v)); };
await ev(()=>{ CAM.state="idle";CAM.t=0;CAM.until=99;CAM.x=.42;CAM.z=.5;PUP.x=.2;PUP.z=.3;PUP.until=99;BALL.x=.6;BALL.z=.8; step(3); });
if(process.env.ONLY==='feet'){
// his paws: from all round, walking and stood still, the lowest front and hind paw are both on the carpet
{ const v=await ev(()=>{ let worst=0; const ds=dogSprite; CAM.state='idle'; CAM.until=999; CAM.x=.5; CAM.z=.45; ROOM3D.open(); step(50,40); const C=ROOM3D.cam, g=DOGDIR.E, ft=dogDirFeet('E');
   for(const walk of [0,1]) for(let a=0;a<360;a+=45) for(const f of walk?[0,9]:[0]){ if(walk) dogSprite=()=>({key:'dir:E',art:g,img:DOGDIRIMG.E,fi:f,flip:false,face:1,lift:0,foot:ft[f],sx:f*g.w,sw:g.w,sh:g.h}); CAM.oct=0; CAM.t=0; C.az=C.az1=a; C.el=C.el1=.4; step(2,40);
     for(const q of ROOM3D._.feet()) worst=Math.max(worst,Math.abs(q)); } dogSprite=ds; ROOM3D.reset(); return +worst.toFixed(3); }); check('front and hind paws both on the floor (share of his height)',v<0.075,v); }
 check('no page errors',!p.errs.length,p.errs); await b.close(); process.exit(bad?1:0); }
// 1 tap bare wall opens
await tap(60,60); { const v=await ev(()=>ROOM3D.on); check('tap opens it',v,v); } await st(50);

// 2 drag orbits
let a0=await ev(()=>ROOM3D.cam.az1); await touch('touchStart',[[330,60]]); for(let i=1;i<=8;i++) await touch('touchMove',[[330-i*12,60+i*2]]); await touch('touchEnd',[]); await st(10); { const v=await ev(()=>ROOM3D.cam.az1); check('drag looks round',Math.abs(v-a0)>20,[a0,v]); }
// 3 pinch zooms
let d0=await ev(()=>ROOM3D.cam.dist1); await touch('touchStart',[[170,150],[220,150]]); for(let i=1;i<=8;i++) await touch('touchMove',[[170-i*6,150],[220+i*6,150]]); await touch('touchEnd',[]); await st(15); { const v=await ev(()=>ROOM3D.cam.dist1); check('pinch zooms',v<d0*0.6,[d0,v]); } await cam('pinch');
await p.click('#r3home'); await st(25);
const at=(k)=>ev(k=>{ const G=ROOM3D._.G(); const o=k==='floor'?ROOM3D._.P(.2,.85,0):k==='dog'?G.act.dog.pos.clone().setY(G.act.dog.pos.y+.14):k==='ball'?G.ball.position:k==='lamp'?G.shade.getWorldPosition(G.ball.position.clone()).setY(G.lampY-G.lampRim+.02):k==='bin'?G.bin.position.clone().setY(.06):k==='bag'?G.pool.poo[0].position.clone().setY(.02):k==='sponge'?G.sponge.getWorldPosition(G.ball.position.clone()):k==='window'?G.pane.getWorldPosition(G.ball.position.clone()):G.bowl[k].g.position.clone().setY(.03); const s=ROOM3D._.toScreen(o); const pk=ROOM3D._.pick(s.x,s.y); return [s.x+3,s.y,pk&&pk.k]; },k);
for(const k of ['dog','ball','lamp','water','food','floor','bin','sponge','window']) { const v=await at(k); check('finger finds '+k,v[2]===k,v); }
let q=await at('water'); let L0=await ev(()=>{BOWL.level=.2;return BOWL.level}); await tap(q[0],q[1]); await st(12); { const v=await ev(()=>BOWL.level); check('tap pours',v>L0,v); }
q=await at('dog'); let m=await ev(()=>{S.mood=50;return HP.length}); await tap(q[0],q[1]); { const v=await ev(()=>S.mood); check('tap pats him',v>50,v); } await st(3); await cam('pat'); 
q=await at('lamp'); let l0=await ev(()=>lampLit()); await tap(q[0],q[1]); { const v=await ev(()=>lampLit()); check('tap switches the lamp',v!==l0,v); } await st(12);
q=await at('floor'); await p.waitForTimeout(400); await tap(q[0],q[1]);  await st(15); await cam('walk'); await st(40); { const v=await ev(()=>[CAM.x,CAM.z]); check('he comes to the floor tap',Math.hypot(v[0]-.2,v[1]-.85)<.15,v); }
// poo to bin
await ev(()=>{ POOS.push({x:.45,z:.8}); CAM.state='idle';CAM.until=99;CAM.t=0; step(2); }); q=await at('bag'); const bn=await at('bin'); await touch('touchStart',[[q[0],q[1]]]);  await touch('touchMove',[[bn[0]-20,bn[1]]]); await touch('touchMove',[[bn[0],bn[1]]]); await st(2); await cam('bag'); await touch('touchEnd',[]); { const v=await ev(()=>[BAG.held,BAGS.length]); check('mess goes in the bin',!v[0]&&!v[1],v); }
// sponge
await ev(()=>{ S.shampooPct=100; S.clean=40; CAM.x=.5; CAM.z=.6; step(20); }); q=await at('sponge'); const dg=await at('dog'); await touch('touchStart',[[q[0],q[1]]]); for(let i=0;i<14;i++){ await touch('touchMove',[[dg[0]+(i%4)*4,dg[1]+(i%3)*3]]); await st(1); } await cam('sponge'); await touch('touchEnd',[]); { const v=await ev(()=>S.clean); check('sponge scrubs',v>41,v); }
// throw
await ev(()=>{ BALL.x=.5;BALL.z=.8;BALL.hz=0;BALL.carried=false;BALL.pcarried=false;BALL.off=false;BIN.ball=null; CAM.x=.3;CAM.z=.7; step(3); }); q=await at('ball'); await touch('touchStart',[[q[0],q[1]]]); for(let i=1;i<=6;i++) await touch('touchMove',[[q[0]+i*3,q[1]+i*11]]); await st(2); await cam('aim'); await touch('touchEnd',[]); { const v=await ev(()=>[BALL.vx,BALL.vz,BALL.vh]); check('pull back throws',v[2]>.3,v); } await st(10); await cam('fly');
let seen=0; for(let i=0;i<260&&!seen;i++){ await st(2,40); seen=await ev(()=>BALL.carried||BALL.pcarried); } check('it is fetched',seen,seen); await ev(()=>{ROOM3D.cam.dist1=.8;}); await st(16); for(let i=0;i<4;i++){ await st(5); await cam('carry'+i); }
{ const v=await ev(()=>{ const a=ROOM3D.hd(); document.querySelector('#r3gfx').click(); step(3); const b=ROOM3D.hd(); document.querySelector('#r3gfx').click(); step(3); return [a,b,ROOM3D.hd(),ROOM3D.on]; }); check('the GFX button swaps the picture and back',v[0]!==v[1]&&v[0]===v[2]&&v[3],v); }
await p.click('#r3full'); await p.waitForTimeout(60); await st(30); await p.screenshot({path:OUT+'/full.png'}); await p.click('#r3full'); await p.waitForTimeout(60); await st(8);
await p.click('#r3back'); await st(20); { const v=await ev(()=>[ROOM3D.on,ROOM3D.live,ROOM3D.cam.az1,S.r3Pos&&S.r3Pos.az]); check('keep leaves the camera where it was',v[0]&&!v[1]&&Math.abs(((v[2]%360)+360)%360-v[3])<.01,v); } await cam('kept');
{ const a=await ev(()=>ROOM3D.cam.az1); await touch('touchStart',[[330,60]]); for(let i=1;i<=8;i++) await touch('touchMove',[[330-i*12,60]]); await touch('touchEnd',[]); await st(5); const v=await ev(()=>ROOM3D.cam.az1); check('a parked camera does not turn',v===a,[a,v]); }
{ const v=await ev(()=>{ PK.active=true; step(2); const o=ROOM3D.on; PK.active=false; step(3); return [o,ROOM3D.on,ROOM3D.live,ROOM3D.m]; }); check('the view is there when you come home',!v[0]&&v[1]&&!v[2]&&v[3]===1,v); }
const bv=await p.locator('#bView').boundingBox(), bx=bv.x+bv.width/2, by=bv.y+bv.height/2;
await tap(bx,by); await p.waitForTimeout(60); await st(3); { const v=await ev(()=>ROOM3D.live); check('change position goes back in',v,v); }
await touch('touchStart',[[bx,by]]); await p.waitForTimeout(800); await touch('touchEnd',[]); await st(60); { const v=await ev(()=>[ROOM3D.on,S.r3Pos]); check('holding it resets the view',!v[0]&&!v[1],v); } await cam('after');
// called, and with the ball, he comes to the side of the room you are looking from
for(const az of [180,300]){ const v=await ev(az=>{ ROOM3D.open(); step(45,40); const c=ROOM3D.cam,a=az*Math.PI/180; c.az=c.az1=az; c.dist=c.dist1=1.5; S.sel='bones'; BIN.ball=null; BALL.off=BALL.held=BALL.carried=BALL.pcarried=false; BALL.x=.4; BALL.z=.45; BALL.hz=BALL.vx=BALL.vz=BALL.vh=0; BALL.cool=0; CAM.x=.5; CAM.z=.5;
   const at=()=>+((CAM.x-.5)*Math.cos(a)+(CAM.z-.5)*Math.sin(a)).toFixed(2), o=[]; callBones(); for(let i=0;i<150&&CAM.state!=='bark';i++) step(1,40); o.push(CAM.state,at());
   CAM.x=.5; CAM.z=.5; CAM.state='fetch'; CAM.fetchPhase=5; CAM.t=0; BALL.needsFetch=true; BALL.hold=0; for(let i=0;i<200&&CAM.state!=='bark';i++) step(1,40); o.push(CAM.state,at(),+((BALL.x-.5)*Math.cos(a)+(BALL.z-.5)*Math.sin(a)).toFixed(2)); return o; },az); check('called and fetching, he comes to a camera at '+az,v[0]==='bark'&&v[1]>.3&&v[2]==='bark'&&v[3]>.3&&v[4]>.3,v); }
await ev(()=>{ ROOM3D.reset(); step(50,40); });
// pinch from the flat view
await ev(()=>{CAM.x=.8;CAM.z=.8;}); await touch('touchStart',[[100,60]]); await touch('touchStart',[[100,60],[140,60]]);  for(let i=1;i<=8;i++) await touch('touchMove',[[100-i*5,60],[140+i*8,60]]); { const v=await ev(()=>[ROOM3D.on,ROOM3D.cam.dist1]); check('pinching the flat view opens and zooms',v[0]&&v[1]<1.2,v); } await touch('touchEnd',[]); await st(50); await cam('po');
await ev(()=>{ROOM3D.cam.az=ROOM3D.cam.az1=100; S.energy=5; CAM.state='rest';CAM.fi=0;CAM.t=0;CAM.until=99;CAM.x=.5;CAM.z=.42; ROOM3D.cam.dist1=.75; step(20);}); await cam('rest'); 
check('no page errors',!p.errs.length,p.errs); await b.close(); process.exit(bad?1:0);
