/* BONES PUP AUDIT
   Films the pup the way tools/anim-audit.mjs films BONES: plays the DOGCAM in headless Chromium,
   puts BONES on a STAY out of the way, and runs the pup through everything he does - fetch from
   several spots, being called, drinking, eating, napping, a bone from the button, a pat, and being
   told to stay or called away while he has the ball. Every frame is cropped around the pup (and the
   ball, if he has it) and laid out as a contact sheet per scenario:
     <out>/pup-<scenario>.png   cells labelled frame / state / sprite / depth / ball flag
     <out>/report.json          per frame: state, sprite, ball and mouth, plus flags:
                                  off    a ball he is carrying whose centre is outside his drawn box
                                  stuck  the scenario ended with the ball still in his mouth
                                  drop   where it landed relative to his facing (should be ahead)
   As with the fetch audit, the numbers only catch the gross failures. Look at the sheets.
   Usage:  node tools/pup-audit.mjs [game.html] [outDir]
   Env:    ONLY=fetch,call,...  LVL=1 (pup level: 1 puppy, 12 junior, 30 prime)  RM=1 (Reduce Motion) */
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import fs from 'fs'; import path from 'path';
const HF=path.resolve(process.argv[2] || fs.readdirSync('.').filter(f=>/^bones-v.*\.html$/.test(f)).sort().pop());
const OUT=path.resolve(process.argv[3] || 'pup-audit-out'); fs.mkdirSync(OUT,{recursive:true});
const ONLY=(process.env.ONLY||'').split(',').filter(Boolean);
const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
await ctx.addInitScript(([rm])=>{ try{ localStorage.clear(); }catch(e){} window.__RM=rm; },[process.env.RM==='1']);
const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+HF); await p.waitForTimeout(3000);
await p.evaluate(()=>document.querySelector('#breedBones').click()); await p.waitForTimeout(300);
await p.evaluate(()=>document.querySelector('#adopt').click()); await p.waitForTimeout(3000);
await p.evaluate((lvl)=>{ document.querySelectorAll('.overpanel.show,#choice.show').forEach(e=>e.classList.remove('show'));
  S.ballOwned=true; S.energy=100; S.food=100; S.water=100; S.fun=50; S.mood=100; S.lvl=12; XPANIM.lvl=12;
  S.snacks=50; CLK.h=12;
  Object.assign(S.pup,{owned:true,name:'PIP',hunger:80,thirst:80,mood:80,xp:0,lvl:lvl});
  S.sel='pup'; renderDogSel();
  if(window.__RM) SETTINGS.reduceMotion=true;
  CAM.x=0.12; CAM.z=0.30; CAM.px=CAM.x; CAM.pz=CAM.z; doStay('bones');
},+(process.env.LVL||1));

const frameRec=()=>p.evaluate(()=>{
  const c=document.querySelector('#dogcv'), w=c.width, h=c.height, bs=ballScreen();
  const px=rmX(PUP.x,PUP.z)*w, py=rmY(PUP.z)*h;
  const sp=(typeof pupSprite==='function')?(pupSprite()||{}):{key:PUP.moving?'dir':'set:'+pupPose()};
  const cw=110, ch=90, cc=document.createElement('canvas'); cc.width=cw; cc.height=ch;
  const cx=BALL.pcarried? (px+bs.x*w)/2 : px, cy=py-30;
  cc.getContext('2d').drawImage(c, Math.max(0,Math.min(w-cw,cx-cw/2)), Math.max(0,Math.min(h-ch,cy-ch/2)), cw, ch, 0,0,cw,ch);
  const B=PUPBOX;
  const rec={st:PUP.st, key:sp.key||'', mv:PUP.moving, dir:PUP.dir, oct:PUP.oct, car:BALL.pcarried, bx:bs.x*w, by:bs.y*h, px, py,
             box:B?[B.x0*w,B.y0*h,B.x1*w,B.y1*h]:null};
  window.__SHEET.push({cc, label:window.__SHEET.length+' '+PUP.st+(BALL.pcarried?'*':'')+' '+rec.key+' z'+PUP.z.toFixed(2)});
  return rec;
});
const SCEN={
  fetch: [[0.85,0.30],[0.20,0.35],[0.80,0.85],[0.55,0.20]].map(([x,z],i)=>({name:'fetch-'+i, n:150,
    setup:`BALL.carried=false;BALL.pcarried=false;BALL.held=false;BALL.off=false;BALL.settle=null;BALL.x=${x};BALL.z=${z};BALL.hz=0;BALL.vx=BALL.vz=BALL.vh=0;
           Object.assign(PUP,{x:0.35,z:0.75,st:'idle',t:0,until:9}); document.querySelector('#bFetch').click();`,
    done:`PUP.st!=='fetchgo'&&PUP.st!=='fetchret'&&!BALL.pcarried&&PUP.t>1.0`})),
  call:[{name:'call', n:90, setup:`Object.assign(PUP,{x:0.85,z:0.25,st:'idle',t:0,until:9}); document.querySelector('#bCall').click();`, done:`PUP.st==='idle'&&PUP.t>1`}],
  drink:[{name:'drink', n:130, setup:`S.pup.thirst=20;BOWL.level=1;Object.assign(PUP,{x:0.3,z:0.5,st:'idle',t:9,until:1});`, done:`PUP.st==='idle'&&PUP.t>0.8`}],
  eat:[{name:'eat', n:130, setup:`S.pup.thirst=90;S.pup.hunger=20;FBOWL.level=1;Object.assign(PUP,{x:0.3,z:0.5,st:'idle',t:9,until:1});`, done:`PUP.st==='idle'&&PUP.t>0.8`}],
  nap:[{name:'nap', n:110, setup:`S.pup.thirst=90;S.pup.hunger=90;S.bedTier=1;CLK.h=23;Object.assign(PUP,{x:0.2,z:0.7,st:'idle',t:9,until:1});`, done:`PUP.st==='nap'&&PUP.t>3`, after:`CLK.h=12;`}],
  bone:[{name:'bone', n:60, setup:`S.pup.hunger=50;Object.assign(PUP,{x:0.4,z:0.7,st:'idle',t:0,until:20}); giveBone();`, done:`false`}],
  pet:[{name:'pet', n:50, setup:`Object.assign(PUP,{x:0.4,z:0.7,st:'idle',t:0,until:20});`, tap:true, done:`false`}],
  staycarry:[{name:'staycarry', n:120, setup:`BALL.carried=false;BALL.pcarried=false;BALL.x=0.8;BALL.z=0.4;BALL.hz=0;BALL.vx=BALL.vz=BALL.vh=0;
           Object.assign(PUP,{x:0.35,z:0.75,st:'idle',t:0,until:9}); document.querySelector('#bFetch').click();`,
    mid:{at:'PUP.st==="fetchret"&&PUP.t>0.6', js:`doStay('pup')`}, done:`false`}],
  callcarry:[{name:'callcarry', n:120, setup:`BALL.carried=false;BALL.pcarried=false;BALL.x=0.8;BALL.z=0.3;BALL.hz=0;BALL.vx=BALL.vz=BALL.vh=0;
           Object.assign(PUP,{x:0.35,z:0.75,st:'idle',t:0,until:9}); document.querySelector('#bFetch').click();`,
    mid:{at:'PUP.st==="fetchret"&&PUP.t>0.4', js:`document.querySelector('#bCall').click()`}, done:`PUP.st==='idle'&&PUP.t>1.2`}],
};
const report={game:path.basename(HF), lvl:+(process.env.LVL||1), scenarios:[], errors:errs};
for(const [group,list] of Object.entries(SCEN)){
  if(ONLY.length && !ONLY.includes(group)) continue;
  for(const sc of list){
    await p.evaluate(`window.__SHEET=[]; STAY.pup=0; ${sc.setup}`);
    if(sc.tap){ const pt=await p.evaluate(()=>{ const r=document.querySelector('#dogcv').getBoundingClientRect(); const B=PUPBOX;
        return {x:r.left+(B.x0+B.x1)/2*r.width, y:r.top+(B.y0*0.4+B.y1*0.6)*r.height}; });
      await p.waitForTimeout(200); await p.mouse.click(pt.x,pt.y); }
    const frames=[]; let midDone=false;
    for(let i=0;i<sc.n;i++){
      frames.push(await frameRec());
      if(sc.mid && !midDone && await p.evaluate(sc.mid.at)){ await p.evaluate(sc.mid.js); midDone=true; }
      await p.waitForTimeout(70);
      if(i>8 && await p.evaluate(sc.done)) { frames.push(await frameRec()); break; }
    }
    if(sc.after) await p.evaluate(sc.after);
    const flags=[];
    frames.forEach((r,i)=>{ const q=frames[i-1];
      if(r.car && r.box && (r.bx<r.box[0]||r.bx>r.box[2]||r.by<r.box[1]||r.by>r.box[3])) flags.push({i,flag:'off',key:r.key});
      if(q && q.car && !r.car) flags.push({i,flag:'drop',ahead:Math.sign(r.bx-r.px)===Math.sign(r.dir)});
    });
    if(frames.length && frames[frames.length-1].car) flags.push({flag:'stuck'});
    const sheet=await p.evaluate(()=>{
      const L=window.__SHEET, cols=8, S_=3, cw=110, ch=90, rows=Math.ceil(L.length/cols);
      const c=document.createElement('canvas'); c.width=cols*cw*S_; c.height=rows*(ch*S_+14);
      const x=c.getContext('2d'); x.imageSmoothingEnabled=false; x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height);
      L.forEach((e,k)=>{ const X=(k%cols)*cw*S_, Y=Math.floor(k/cols)*(ch*S_+14);
        x.drawImage(e.cc,X,Y+14,cw*S_,ch*S_); x.fillStyle='#000'; x.font='11px monospace'; x.fillText(e.label,X+2,Y+11); });
      return c.toDataURL('image/jpeg',0.8);
    });
    fs.writeFileSync(`${OUT}/pup-${sc.name}.jpg`,Buffer.from(sheet.split(',')[1],'base64'));
    report.scenarios.push({name:sc.name, frames:frames.map(({box,...r})=>r), flags});
    console.log(`${sc.name}: ${frames.length} frames, end ${frames.at(-1).st}, flags ${JSON.stringify(flags.filter(f=>f.flag!=='x'))}`);
  }
}
fs.writeFileSync(OUT+'/report.json',JSON.stringify(report,null,1));
if(errs.length) console.log('PAGE ERRORS:',errs);
await b.close();
