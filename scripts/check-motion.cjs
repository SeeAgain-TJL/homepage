/** Real Chrome QA (localhost only). PW_CORE optionally names a Playwright installation. */
const { chromium } = require(process.env.PW_CORE || 'playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const base = process.argv[2] || 'http://127.0.0.1:5186';
const cases = (process.argv[3] || 'desktop,retina,phone,slow,reduced,saver,failed,record').split(',');
if (!['127.0.0.1', 'localhost'].includes(new URL(base).hostname)) throw Error('Use a local build');
const out = path.resolve('docs/motion-study'); fs.mkdirSync(out, { recursive: true });
const delay = ms => new Promise(r => setTimeout(r, ms));
async function run(browser, name) {
  const mobile = ['phone', 'slow'].includes(name), rec = name === 'record';
  const ctx = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    deviceScaleFactor: name === 'retina' ? 2 : mobile ? 2.5 : 1, hasTouch: mobile, isMobile: mobile,
    reducedMotion: name === 'reduced' ? 'reduce' : 'no-preference',
    recordVideo: rec ? {dir: out, size: {width:1440,height:900}} : undefined });
  try {
    const p = await ctx.newPage(), errors = [], urls = [];
    if (name==='saver') await p.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:Object.assign(new EventTarget(),{saveData:true})}));
    if (name==='failed') await p.route('**/*-land.png',r=>r.abort());
    p.on('pageerror', e => errors.push(e.message)); p.on('request', r => urls.push(r.url()));
    p.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    const cdp = await ctx.newCDPSession(p);
    if (name === 'slow') {
      await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:100,downloadThroughput:185000,uploadThroughput:100000,connectionType:'cellular3g'});
    }
    await p.addInitScript(() => {
      window.samples = {waits:[], bootstrap:[], seekWaits:[], wraps:[], intervals:[], first:0}; let last = null;
      addEventListener('waiting', e => { const v=e.target, s=window.samples; if (v instanceof HTMLVideoElement) { const item={at:v.currentTime,ms:Math.round(performance.now()),ready:v.readyState}; if (!s.first || !v.parentElement.dataset.visible) s.bootstrap.push(item); else if(v.seeking || v.currentTime<.05) s.seekWaits.push(item); else s.waits.push(item); } }, true);
      addEventListener('playing', e => {
        const s=window.samples, v=e.target; if(!(v instanceof HTMLVideoElement)||s.first) return;
        s.first=performance.now();
        function frame(_,f) {
          if (last) {const d=f.expectedDisplayTime-last.expectedDisplayTime;s.intervals.push(d);if (f.mediaTime+1<last.mediaTime) s.wraps.push(Math.round(d));}
          last=f;v.requestVideoFrameCallback(frame);
        }
        v.requestVideoFrameCallback(frame);
      },true);
    });
    await p.goto(base,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>document.querySelector('picture img')?.naturalWidth>0);
    if(name==='failed'){ await p.waitForTimeout(1200);assert.equal(await p.locator('video').evaluate(el=>getComputedStyle(el.parentElement).opacity),'0');assert(!urls.some(u=>u.endsWith('.mp4')));console.log(name,'missing holdout leaves the full photograph visible');return; }
    if(name==='saver'){ assert.equal(await p.locator('video').count(),0);assert(!urls.some(u=>u.endsWith('.mp4')));console.log(name,'no film fetched');return; }
    if(name==='reduced') {
      assert.equal(await p.locator('video').count(),0); assert(!urls.some(u=>u.includes('.mp4')));
      await p.mouse.move(1300,200);assert.equal(await p.locator('section>div').first().evaluate(el=>getComputedStyle(el).transform),'none');
      await p.keyboard.press('Tab'); assert.equal(await p.locator('header>a').evaluate(el=>el===document.activeElement),true);
      await p.getByRole('button',{name:'Contact'}).focus();await p.keyboard.press('Enter');assert.match(await p.getByText('寫封郵件').getAttribute('href'),/^mailto:/);
      await p.keyboard.press('Escape'); console.log(name,'static, no film request, keyboard and Contact pass');return;
    }
    await p.waitForFunction(()=>document.querySelector('video')?.parentElement.dataset.visible==='true',null,{timeout:60000});
    await p.waitForFunction(()=>document.querySelector('section')?.dataset.intro==='false');
    // Instrument steady playback separately from cold decode, recording and screenshots.
    if (name==='retina' || name==='desktop') {
      const metrics=p.evaluate(()=>new Promise(resolve=>{
        const v=document.querySelector('video'), q=v.getVideoPlaybackQuality(), d=q.droppedVideoFrames, total=q.totalVideoFrames;
        const start=performance.now(), deltas=[];let prev=0;
        function sample(now){if(prev)deltas.push(now-prev);prev=now;
          if(now-start<8500)requestAnimationFrame(sample);else{deltas.sort((a,b)=>a-b);const end=v.getVideoPlaybackQuality();resolve({dropped:end.droppedVideoFrames-d,total:end.totalVideoFrames-total,rafP95Ms:+deltas[Math.floor(deltas.length*.95)].toFixed(1),rafMaxMs:+deltas.at(-1).toFixed(1)});}}
        requestAnimationFrame(sample);
      }));
      for(let j=0;j<8;j++){await p.mouse.move(j%2?90:1290,j%2?54:540,{steps:20});await delay(160);}
      const cadence=await metrics;assert(cadence.rafP95Ms<34 && cadence.dropped/cadence.total<.03,'steady motion budget');console.log(name,'steady motion',cadence);fs.writeFileSync(path.join(out,name+'-cadence.json'),JSON.stringify(cadence));
    }
    const home=p.locator('header>a'), headline=p.getByRole('heading',{name:'Build your future now'});
    const logoScale=()=>home.locator('img').evaluate(el=>{const m=new DOMMatrix(getComputedStyle(el.parentElement).transform);return Math.hypot(m.a,m.b);});
    const cameraX=()=>p.locator('section>div').first().evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).m41);
    if(mobile){
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:70,y:470}]});
      await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:205,y:470}]});await delay(650);
      assert(await cameraX()>10);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await p.getByRole('button',{name:'Contact'}).tap();assert(await p.getByText('寫封郵件').isVisible());await p.touchscreen.tap(22,556);
    }else{
      // Draw the pointer ONLY in the review recording (Chrome screencasts omit OS cursors).
      if(rec) await p.evaluate(()=>{const cur=document.createElement('div');cur.innerHTML='<svg width="20" height="26" viewBox="0 0 20 26"><path d="M2 2 L3 22 L8 16 L13 24 L16 22 L11 14 L19 13 Z" stroke="white" stroke-width="1.5" fill="#152927"/></svg>';cur.style.cssText='position:fixed;top:0;left:0;z-index:100;pointer-events:none';document.body.append(cur);addEventListener('pointermove',e=>{cur.style.transform=`translate(${e.clientX}px,${e.clientY}px)`})});
      await p.mouse.move(1250,448,{steps:40});await delay(470);assert(await cameraX() < -15);
      const h=await headline.boundingBox();await p.mouse.move(h.x+h.width*.48,h.y+h.height*.6,{steps:35});await delay(520);
      assert(await logoScale()>1.075,'headline links to signature');
      await p.screenshot({path:path.join(out,`${name}-ink.jpg`),quality:92});
      const box=await home.boundingBox();await p.mouse.move(box.x+box.width*.5,box.y+box.height*.5,{steps:22});await delay(500);
      assert(await logoScale()>1.15,'direct logo hover');assert(await cameraX()>18,'no reset at header boundary');
      // Repeatedly pass the mark's edge: the link's layout must never expand with its ink.
      for(let i=0;i<4;i++)await p.mouse.move(box.x+box.width+(i%2?2:-2),box.y+box.height*.55,{steps:3});
      assert.deepEqual(await home.boundingBox(),box);
      for(const link of await p.locator('nav a').all()){await link.hover();await delay(110);}assert.equal(await p.locator('nav').getAttribute('data-glide'),'on');
      const foot=await p.locator('footer [lang=en]').boundingBox();await p.mouse.move(foot.x+44,foot.y+12,{steps:32});await delay(560);assert(await logoScale()>1.07);
      await p.mouse.move(790,490,{steps:22});await delay(420);
    }
    await p.waitForFunction(n=>window.samples.wraps.length>=n,name==='desktop'||rec?3:1,{timeout:40000});
    const result=await p.evaluate(()=>{const v=document.querySelector('video'), q=v.getVideoPlaybackQuality(),s=window.samples,sorted=[...s.intervals].sort((a,b)=>a-b);return{shot:v.dataset.shot,size:[v.videoWidth,v.videoHeight],poster:document.querySelector('picture img').currentSrc.split('/').pop(),wrapMs:s.wraps,waiting:s.waits,bootstrap:s.bootstrap,seekWaits:s.seekWaits,firstPlayMs:Math.round(s.first),dropped:q.droppedVideoFrames,total:q.totalVideoFrames,p95Ms:Math.round(sorted[Math.floor(.95*sorted.length)]),maxMs:Math.round(sorted.at(-1)),width:document.documentElement.scrollWidth,viewport:innerWidth};});
    console.log(name,JSON.stringify(result));fs.writeFileSync(path.join(out,`${name}.json`),JSON.stringify(result,null,2));
    assert.deepEqual(result.waiting,[]);assert.deepEqual(errors,[]);assert.equal(result.width,result.viewport);assert(result.wrapMs.every(ms=>ms<140),'long loop seam');assert.equal(result.shot,mobile?'cloud-portrait':'cloud-wide');
    if(name==='retina') assert.match(result.poster,/3840/);
    await p.screenshot({path:path.join(out,`${name}.jpg`),quality:93});
    if(name==='desktop'){
      // Image-diff the rock at a fixed pointer across the old problem interval.
      for(const t of [4.4,6.6,7.85]){
        await p.locator('video').evaluate(async(v,t)=>{v.pause();await new Promise(r=>{v.addEventListener('seeked',r,{once:true});v.currentTime=t;});},t);
        await p.screenshot({path:path.join(out,`ridge-${t}.png`),clip:{x:865,y:460,width:200,height:175}});
      }
      const sharp=require('sharp');const crops=await Promise.all([4.4,6.6,7.85].map(t=>sharp(path.join(out,`ridge-${t}.png`)).raw().toBuffer()));
      assert(crops.every(b=>b.equals(crops[0])),'rock detail changed during cloud transition');
      await p.reload();await p.waitForFunction(()=>document.querySelector('video')?.currentTime>.12);
      console.log('warm desktop',await p.evaluate(()=>Math.round(window.samples.first)),'ms');
    }
    await p.emulateMedia({reducedMotion:'reduce'});await p.locator('video').waitFor({state:'detached'});
    if(rec){await ctx.close();await p.video().saveAs(path.join(out,'after.webm'));await p.video().delete();}
  } finally {await ctx.close();}
}
(async()=>{const b=await chromium.launch({channel:'chrome',args:['--no-proxy-server']});try{for(const n of cases)await run(b,n);}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
