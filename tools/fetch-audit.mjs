/* BONES FETCH AUDIT
   Puts the ball in 72 places - against walls, by the bowls, by the bin, under his feet - and sends him
   (and the pup) for it from nine starts each. Fails anyone who never gets there, never gets back, or
   turns left and right more than four times on the way. No drawing, so it is quick.
   Usage:  node tools/fetch-audit.mjs [game.html] [3d]     3d: with the camera round the far side */
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import fs from 'fs'; import path from 'path';
const HF=path.resolve(process.argv[2] || fs.readdirSync('.').filter(f=>/^bones-v.*\.html$/.test(f)).sort().pop());
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:390,height:844}}); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+HF); await p.waitForTimeout(2500);
await p.evaluate(()=>document.querySelector('#breedBones').click()); await p.waitForTimeout(300);
await p.evaluate(()=>document.querySelector('#adopt').click()); await p.waitForTimeout(2500);
const r=await p.evaluate(three=>{
  let cb=null; const raf=window.requestAnimationFrame; window.requestAnimationFrame=f=>{ if(f===loop){ cb=f; return 0; } return raf(f); };
  document.querySelectorAll('.overpanel.show,#choice.show').forEach(e=>e.classList.remove('show'));
  FLY.next=1e9; S.ballOwned=true; S.tricks={fetch:1}; S.pup.owned=true; binInit();
  if(three){ ROOM3D.open(); ROOM3D.cam.az1=230; }
  const out={dog:{runs:0,stuck:[],flips:[],worst:0},pup:{runs:0,stuck:[],flips:[],worst:0}}, dt=1/60;
  for(const who of ['dog','pup']) for(const bin of [[.8,.1],[.35,.4]]) for(const bx of [.02,.1,.25,.5,.7,.77,.84,.915,.98]) for(const bz of [.06,.2,.4,.55,.63,.72,.9,.97])
    for(const [cx,cz] of [[.1,.3],[.5,.5],[.9,.9],[.9,.3],[bx,bz],[bx,Math.min(.95,bz+.12)],[bx+.05,Math.max(.08,bz-.15)],[.77,.45],[.6,.63]]){
      const D=who==='dog'?CAM:PUP, Q=out[who]; BIN.x=bin[0]; BIN.z=bin[1]; BIN.ball=null; BIN.phase='stand';
      PUP.st='stay'; STAY.pup=Date.now()+1e9; PUP.x=.1; PUP.z=.9; CAM.x=.1; CAM.z=.1; CAM.state='stay'; STAY.bones=Date.now()+1e9;
      D.x=Math.max(.05,Math.min(.95,cx)); D.z=cz; D.dir=1; D.oct=0; D.side=0;
      Object.assign(BALL,{x:bx,z:bz,hz:0,vx:0,vz:0,vh:0,off:false,carried:false,pcarried:false,held:false,cool:0,hold:0,needsFetch:who==='dog'});
      if(who==='dog'){ CAM.bedTarget=false; CAM.state='chase'; CAM.t=0; CAM.until=99; } else { PUP.st='fetchgo'; PUP.t=0; }
      const tick=()=>{ if(who==='dog'){ CAM.t+=dt; camBehavior(dt); } else { PUP.t+=dt; pupAct(dt); } };
      let f=0,d=D.dir,i=0; const has=()=>who==='dog'?BALL.carried:BALL.pcarried;
      for(;i<600&&!has();i++){ tick(); if(D.dir!==d){ f++; d=D.dir; } }
      const got=has(); let j=0; f=got?f:f; const go=f; let back=0; if(got) for(;j<900&&has();j++){ tick(); if(D.dir!==d){ back++; d=D.dir; } }
      Q.runs++; Q.worst=Math.max(Q.worst,go,back); const k=[bin,bx,bz,+cx.toFixed(2),+cz.toFixed(2),go,back]; if(!got||has()) Q.stuck.push(k); else if(go>4||back>4) Q.flips.push(k); }
  return out; },process.argv[3]==='3d');
let bad=errs.length; for(const w in r){ const q=r[w]; bad+=q.stuck.length+q.flips.length; console.log(q.stuck.length+q.flips.length?'FAIL':'PASS',w,q.runs+' fetches,',q.stuck.length,'stuck,',q.flips.length,'dithering, most turns',q.worst,JSON.stringify(q.stuck.slice(0,6)),JSON.stringify(q.flips.slice(0,6))); }
console.log(errs); await b.close(); process.exit(bad?1:0);
