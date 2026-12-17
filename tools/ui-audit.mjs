/* BONES UI AUDIT
   Opens the game in headless Chromium at phone sizes and, for every theme, walks every screen and
   panel a player can reach from home, photographs each one and runs four mechanical checks on what
   is on screen:
     overflow  - text wider than the box it is in (clipped or spilling)
     contrast  - text whose colour against its real background is under 3:1
     target    - a visible button smaller than 32x32 CSS px
     offscreen - a visible button that runs past the left or right edge
   Usage:  node tools/ui-audit.mjs [game.html] [outDir]
   Env:    THEMES=classic,biscuit  SIZES=390x844,360x640  ONLY=menu,shop
   Writes: <outDir>/<theme>_<size>_<screen>.png, one contact sheet per theme+size
           (<theme>_<size>__sheet.png, needs python3+Pillow), and report.json. */
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process';
const HF=path.resolve(process.argv[2] || fs.readdirSync('.').filter(f=>/^bones-v.*\.html$/.test(f)).sort().pop());
const OUT=path.resolve(process.argv[3] || 'ui-audit-out'); fs.mkdirSync(OUT,{recursive:true});
const ALL_THEMES=['classic','concrete','biscuit','brat','pocket','scrapbook','pitwall','maison','spatial','riso','terminal'];
const THEMES=(process.env.THEMES||ALL_THEMES.join(',')).split(',');
const SIZES=(process.env.SIZES||'390x844,360x640').split(',').map(s=>s.split('x').map(Number));
const ONLY=(process.env.ONLY||'').split(',').filter(Boolean);
const SCREENS=[
  ['title',null],
  ['home','HOME'],
  ['menu',()=>document.querySelector('#bMenu').click()],
  ['settings',()=>document.querySelector('#mSettings').click()],
  ['care',()=>{ document.querySelector('#bMenu').click(); document.querySelector('#mCare').click(); }],
  ['copyright',()=>document.querySelector('#mCopyright').click()],
  ['todo',()=>document.querySelector('#todoBar').click()],
  ['supplies',()=>openSupplies()],
  ['shop',()=>openShopPanel()],
  ['nourish',()=>openNourish()],
  ['goout',()=>document.querySelector('#bGoOut').click()],
  ['doglog',()=>openDogLog()],
  ['alerts',()=>document.querySelector('#mailBtn').click()],
  ['moneypick',()=>openMoneyPick()],
  ['park','PARK'], ['parkshop','PARKSHOP'], ['parkshop-confirm','PARKSHOPSEL'], ['results','RESULTS'],
];
const CHECKS=()=>{
  const out=[], vis=e=>{ const r=e.getBoundingClientRect(), cs=getComputedStyle(e);
    return r.width>0 && r.height>0 && cs.visibility!=='hidden' && cs.display!=='none' && +cs.opacity>0.05 && r.bottom>0 && r.top<innerHeight; };
  const name=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\s+/).join('.'):''))+' "'+(e.textContent||'').trim().slice(0,30)+'"';
  const lum=c=>{ const m=c.match(/[\d.]+/g); if(!m) return null; const [r,g,b]=m.slice(0,3).map(v=>{ v/=255; return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4); }); return 0.2126*r+0.7152*g+0.0722*b; };
  const alpha=c=>{ const m=c.match(/[\d.]+/g); return m&&m.length>3?+m[3]:1; };
  const bgOf=e=>{ for(let n=e;n;n=n.parentElement){ const cs=getComputedStyle(n); if(cs.backgroundImage!=='none' || n.tagName==='CANVAS') return null; if(alpha(cs.backgroundColor)>0.6) return cs.backgroundColor; } return 'rgb(0,0,0)'; };
  const open=[...document.querySelectorAll('.overpanel.show,#choice.show,#pkShopUI.on')];
  const roots=open.length?open:[document.body];
  for(const root of roots) for(const e of root.querySelectorAll('*')){
    if(!vis(e) || e.closest('svg')) continue;
    const own=[...e.childNodes].some(n=>n.nodeType===3 && n.nodeValue.trim());
    if(own && e.scrollWidth>e.clientWidth+2 && getComputedStyle(e).overflowX!=='visible') out.push({check:'overflow',el:name(e)});
    if(own){ const bg=bgOf(e); if(bg){ const a=lum(getComputedStyle(e).color), b=lum(bg); if(a!=null&&b!=null){ const r=(Math.max(a,b)+0.05)/(Math.min(a,b)+0.05); if(r<3) out.push({check:'contrast',el:name(e),ratio:+r.toFixed(2)}); } } }
    if(e.tagName==='BUTTON'){ const r=e.getBoundingClientRect(); if(r.width<32||r.height<32) out.push({check:'target',el:name(e),size:Math.round(r.width)+'x'+Math.round(r.height)});
      if(r.left<-1||r.right>innerWidth+1) out.push({check:'offscreen',el:name(e)}); }
  }
  return out;
};
const report={game:path.basename(HF), runs:[]};
const b=await chromium.launch();
for(const [W,H] of SIZES) for(const theme of THEMES){
  const ctx=await b.newContext({viewport:{width:W,height:H},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await ctx.addInitScript(t=>{ try{ localStorage.clear(); if(t!=='classic') localStorage.setItem('bones_theme',t); }catch(e){} },theme);
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+HF); await p.waitForTimeout(3500);
  const tag=`${theme}_${W}x${H}`, shots=[];
  const close=()=>p.evaluate(()=>document.querySelectorAll('.overpanel.show,#choice.show').forEach(e=>e.classList.remove('show')));
  for(const [n,act] of SCREENS){
    if(ONLY.length && !ONLY.includes(n)) continue;
    try{
      if(act){   // every screen but the title needs a dog: adopt one the first time through
        if(await p.evaluate(()=>!!document.querySelector('#breedBones')&&getComputedStyle(document.querySelector('#start')).display!=='none')){
          await p.evaluate(()=>document.querySelector('#breedBones').click()); await p.waitForTimeout(300);
          await p.evaluate(()=>document.querySelector('#adopt').click()); await p.waitForTimeout(2500);
          await p.evaluate(()=>{ S.money=120; S.lvl=12; XPANIM.lvl=12; });
        }
      }
      if(act==='PARK'){ await close(); await p.evaluate(()=>{ S.energy=100; S.mood=100; startPark(false); PK.hp=PK.maxhp=99999; }); await p.waitForTimeout(2200); }
      else if(act==='PARKSHOP'){ await close(); await p.evaluate(()=>{ if(!PK.active){ S.energy=100; S.mood=100; startPark(false); PK.hp=PK.maxhp=99999; } }); await p.waitForTimeout(1500); await p.evaluate(()=>{ PK.wave=2; PK.bones=21; PK.speedBonus={unlocked:true,over:0,charm:PK_CHARMS[0]}; pkShopOpen(); }); await p.waitForTimeout(1600); }
      else if(act==='PARKSHOPSEL'){ await p.evaluate(()=>{ if(!PK.active){ S.energy=100; S.mood=100; startPark(false); PK.hp=PK.maxhp=99999; } if(!PK.shop){ PK.wave=2; PK.bones=21; pkShopOpen(); } }); await p.waitForTimeout(1600); await p.locator('#pkShopUI .ps-card').first().tap(); await p.waitForTimeout(900); }
      else if(act==='RESULTS'){ await p.evaluate(()=>{ pkShopUIReset(); PK.shop=null; pkBank({}); }); await p.waitForTimeout(2500); }
      else if(typeof act==='function'){ await close(); await p.evaluate(act); }
      await p.waitForTimeout(1000);
      const file=`${OUT}/${tag}_${n}.png`; await p.screenshot({path:file});
      const issues=await p.evaluate(CHECKS);
      shots.push({screen:n,file:path.basename(file),issues});
    }catch(e){ shots.push({screen:n,error:e.message.split('\n')[0]}); }
  }
  report.runs.push({theme,size:`${W}x${H}`,pageErrors:errs,shots});
  try{ execFileSync('python3',['-c',`
import sys,glob
from PIL import Image
fs=sorted(glob.glob(sys.argv[1]+'/'+sys.argv[2]+'_*.png')); fs=[f for f in fs if '__sheet' not in f]
if fs:
  w=220; ims=[Image.open(f).convert('RGB') for f in fs]; h=int(w*ims[0].height/ims[0].width); c=6
  o=Image.new('RGB',(c*(w+8),((len(ims)+c-1)//c)*(h+8)),'white')
  for i,im in enumerate(ims): o.paste(im.resize((w,h)),((i%c)*(w+8),(i//c)*(h+8)))
  o.save(sys.argv[1]+'/'+sys.argv[2]+'__sheet.png')`,OUT,tag]); }catch(e){}
  await ctx.close();
  const n=shots.reduce((a,s)=>a+(s.issues?s.issues.length:0),0);
  console.log(`${tag}: ${shots.length} screens, ${n} flagged, ${errs.length} page errors${shots.some(s=>s.error)?' (some screens failed: '+shots.filter(s=>s.error).map(s=>s.screen).join(',')+')':''}`);
}
await b.close();
fs.writeFileSync(OUT+'/report.json',JSON.stringify(report,null,1));
console.log('report:',OUT+'/report.json');
