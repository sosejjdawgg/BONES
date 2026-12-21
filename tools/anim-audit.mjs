/* BONES ANIMATION AUDIT
   Plays the DOGCAM in headless Chromium and films the motion that is easiest to get wrong: the
   fetch. For each throw it lets BONES chase, pick up, carry home and drop the ball, grabbing the
   DOGCAM canvas every frame, and writes:
     <out>/mouth-atlas.png   every sheet he can carry in, with the mouth the code measures marked
                             in red - the ball goes exactly there, so a dot on his eye, his tail or
                             his chest is a bug
     <out>/fetch-<n>.png     contact sheet of one fetch, each cell cropped around the ball and
                             labelled frame / state / phase / sprite / depth
     <out>/report.json       per frame: state, sprite, ball and mouth positions, plus flags:
                               jump   the carried ball moved against him by more than JUMP_PX in one
                                      frame with the same sprite either side (a real bug)
                               pickup / cut   the same, but expected: the lift into his mouth, or
                                      a frame where the sprite itself changed
                               off    the carried ball's centre is outside the drawn dog
                               drop   where the ball landed relative to his facing (should be ahead)
   The numbers catch teleports and bad drops. They CANNOT tell whether the ball is in his jaws or on
   his eye - only looking at the contact sheets can. Always look.
   Usage:  node tools/anim-audit.mjs [game.html] [outDir]
   Env:    THROWS=6 (how many fetches)  FRAMES=140 (cap per fetch)  THEME=classic  RM=1 (Reduce Motion) */
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import fs from 'fs'; import path from 'path';
const HF=path.resolve(process.argv[2] || fs.readdirSync('.').filter(f=>/^bones-v.*\.html$/.test(f)).sort().pop());
const OUT=path.resolve(process.argv[3] || 'anim-audit-out'); fs.mkdirSync(OUT,{recursive:true});
const THROWS=+(process.env.THROWS||6), FRAMES=+(process.env.FRAMES||140), JUMP_PX=10;
const SPOTS=[[0.85,0.25],[0.15,0.3],[0.8,0.85],[0.2,0.9],[0.5,0.15],[0.9,0.55],[0.35,0.6],[0.65,0.4]];
const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
await ctx.addInitScript(([t,rm])=>{ try{ localStorage.clear(); if(t&&t!=='classic') localStorage.setItem('bones_theme',t); }catch(e){}
  window.__RM=rm; },[process.env.THEME||'classic', process.env.RM==='1']);
const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+HF); await p.waitForTimeout(3000);
await p.evaluate(()=>document.querySelector('#breedBones').click()); await p.waitForTimeout(300);
await p.evaluate(()=>document.querySelector('#adopt').click()); await p.waitForTimeout(3000);
await p.evaluate(()=>{ document.querySelectorAll('.overpanel.show,#choice.show').forEach(e=>e.classList.remove('show'));
  S.ballOwned=true; S.energy=100; S.food=100; S.water=100; S.fun=50; S.mood=100; S.lvl=12; XPANIM.lvl=12;
  if(window.__RM) SETTINGS.reduceMotion=true; });

// ---- the mouth atlas: every carrying sheet, the measured mouth in red
const atlas=await p.evaluate(()=>{
  const rows=[];
  for(const k of Object.keys(DOGDIR)) rows.push({label:'dir:'+k, a:DOGDIR[k], img:DOGDIRIMG[k], strip:true, face:(k==='N'||k==='S')?0:1, feet:dogDirFeet(k)});
  for(const k of ['idle','jump']) if(DOGIMG[k]&&DOGIMG[k].__art) rows.push({label:'set:'+k, a:DOGIMG[k].__art, frames:DOGIMG[k], face:1});
  const N=13, cw=150, ch=150, c=document.createElement('canvas'); c.width=N*cw; c.height=rows.length*(ch+12);
  const x=c.getContext('2d'); x.imageSmoothingEnabled=false; x.fillStyle='#777'; x.fillRect(0,0,c.width,c.height);
  rows.forEach((r,ri)=>{
    const n=r.a.n, step=Math.max(1,Math.floor(n/N));
    x.fillStyle='#fff'; x.font='10px monospace'; x.fillText(r.label,2,ri*(ch+12)+10);
    for(let j=0;j<N && j*step<n;j++){
      const fi=j*step, a=r.a, img=r.strip?r.img:r.frames[fi], sx=r.strip?fi*a.w:0;
      const foot=r.strip?((r.feet&&r.feet[fi])||a.foot):a.foot;
      const m=dogMuzzleOf('audit:'+r.label, a, img, fi, sx, a.w, a.h, r.face, foot, (a.lift&&a.lift[fi])||0);
      const sc=Math.min((cw-4)/a.w,(ch-4)/a.h), ox=j*cw+2, oy=ri*(ch+12)+12;
      x.drawImage(img, sx,0,a.w,a.h, ox,oy,a.w*sc,a.h*sc);
      if(m){ x.fillStyle='rgba(255,0,0,.85)'; x.beginPath(); x.arc(ox+m.mx*sc, oy+m.my*sc, 5,0,7); x.fill(); }
      x.fillStyle='#ff0'; x.fillText(fi,ox,oy+ch-4);
    }
  });
  return c.toDataURL('image/png');
});
fs.writeFileSync(OUT+'/mouth-atlas.png',Buffer.from(atlas.split(',')[1],'base64'));

// ---- the fetches
const report={game:path.basename(HF), theme:process.env.THEME||'classic', reduceMotion:process.env.RM==='1', fetches:[], errors:errs};
await p.evaluate(()=>{ window.__SHEET=[]; });
for(let t=0;t<THROWS;t++){
  const [x,z]=SPOTS[t%SPOTS.length];
  await p.evaluate(([x,z])=>{ window.__SHEET=[]; BALL.carried=false; BALL.held=false; BALL.off=false; BALL.settle=null;
    BALL.x=x; BALL.z=z; BALL.hz=0; BALL.vx=BALL.vz=BALL.vh=0; BALL.cool=0; BALL.hold=0; BALL.needsFetch=true;
    CAM.state="idle"; CAM.t=0; CAM.until=0.1; },[x,z]);
  const frames=[];
  for(let i=0;i<FRAMES;i++){
    const r=await p.evaluate(()=>{
      const c=document.querySelector('#dogcv'), w=c.width, h=c.height, bs=ballScreen(), sp=dogSprite()||{}, M=DOGMASK||{};
      const bx=bs.x*w, by=bs.y*h;
      // the drawn dog's box, whichever way he was drawn
      let box=null;
      if(M.img) box=[M.x0,M.y0,M.x0+M.dw,M.y0+M.dh];
      else if(M.dir){ const D=DOGDIR[DOGDIR_MAP[((M.oct|0)%8+8)%8].k], sc=dogBodyF()/D.body*h, cx=rmX(M.x,M.z)*w, fy=rmY(M.z)*h; box=[cx-D.w*sc/2, fy-D.h*sc, cx+D.w*sc/2, fy]; }
      // one 90x80 crop around the ball, kept in the page and laid out at the end
      const cw=90, ch=80, cc=document.createElement('canvas'); cc.width=cw; cc.height=ch;
      cc.getContext('2d').drawImage(c, Math.max(0,Math.min(w-cw,bx-cw/2)), Math.max(0,Math.min(h-ch,by-ch/2)), cw, ch, 0,0,cw,ch);
      const rec={st:CAM.state, ph:CAM.fetchPhase, key:sp.key||'', car:BALL.carried, dir:CAM.dir, cx:CAM.x, cz:CAM.z,
                 bx, by, dsx:rmX(CAM.x,CAM.z)*w, dsy:rmY(CAM.z)*h, box, k:(typeof CARRY!=='undefined')?CARRY.k:1};
      window.__SHEET.push({cc, label:window.__SHEET.length+' '+rec.st+rec.ph+' '+rec.key+' z'+CAM.z.toFixed(2)});
      return rec;
    });
    frames.push(r);
    await p.waitForTimeout(60);
    if(i>10 && r.st!=='fetch' && r.st!=='chase' && r.st!=='catch' && !r.car && frames.length>3 && !frames[frames.length-3].car) break;
  }
  // flags
  const flags=[];
  frames.forEach((r,i)=>{
    const q=frames[i-1];
    // a jump is the ball moving against HIM - his own walking carries it legitimately
    if(q && r.car && q.car){ const d=Math.hypot((r.bx-r.dsx)-(q.bx-q.dsx),(r.by-r.dsy)-(q.by-q.dsy));
      // ...and two kinds are expected, so they are labelled rather than flagged: the pickup tween
      // (the first few carried frames) and a CUT, where the sprite itself changed and the ball
      // went with his teeth. A jump with the SAME sprite either side is the real bug.
      let n=0; for(let j=i;j>=0&&frames[j].car;j--) n++;
      const kind = n<=4 ? 'pickup' : r.key!==q.key ? 'cut' : 'jump';
      if(d>JUMP_PX) flags.push({i,flag:kind,px:Math.round(d),from:q.key,to:r.key}); }
    if(r.car && r.k>=1 && r.box && (r.bx<r.box[0]||r.bx>r.box[2]||r.by<r.box[1]||r.by>r.box[3])) flags.push({i,flag:'off',key:r.key});
    if(q && q.car && !r.car) flags.push({i,flag:'drop',ahead:Math.sign(r.bx-r.dsx)===Math.sign(r.dir)});
  });
  const sheet=await p.evaluate(()=>{
    const L=window.__SHEET, cols=8, S=3, cw=90, ch=80, rows=Math.ceil(L.length/cols);
    const c=document.createElement('canvas'); c.width=cols*cw*S; c.height=rows*(ch*S+14);
    const x=c.getContext('2d'); x.imageSmoothingEnabled=false; x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height);
    L.forEach((e,k)=>{ const X=(k%cols)*cw*S, Y=Math.floor(k/cols)*(ch*S+14);
      x.drawImage(e.cc,X,Y+14,cw*S,ch*S); x.fillStyle='#000'; x.font='11px monospace'; x.fillText(e.label,X+2,Y+11); });
    return c.toDataURL('image/png');
  });
  fs.writeFileSync(`${OUT}/fetch-${t}.png`,Buffer.from(sheet.split(',')[1],'base64'));
  report.fetches.push({throw:[x,z], frames:frames.map(({box,...r})=>r), flags});
  console.log(`fetch ${t} (${x},${z}): ${frames.length} frames, ${flags.filter(f=>['jump','off'].includes(f.flag)).length} problems, drop ${JSON.stringify(flags.find(f=>f.flag==='drop')||null)}`);
}
fs.writeFileSync(OUT+'/report.json',JSON.stringify(report,null,1));
if(errs.length) console.log('PAGE ERRORS:',errs);
await b.close();
