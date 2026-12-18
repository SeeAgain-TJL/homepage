/** Serve a split WebP on loopback to verify the initial render during a stalled transfer. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createServer } = require('node:http');
const { chromium, webkit } = require(process.env.PW_CORE || 'playwright-core');
const sharp = require('sharp');
const root = path.resolve('dist');
const out = path.resolve('docs/load-review');
fs.mkdirSync(out, { recursive: true });
const mime = { '.webp':'image/webp', '.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.png':'image/png', '.woff2':'font/woff2', '.mp4':'video/mp4', '.ico':'image/x-icon' };

async function check(browser, name, mobile, fail) {
  const requests = [];
  const held = [];
  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const file = path.resolve(root, '.' + (url.pathname === '/' ? '/index.html' : url.pathname));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404).end();
      return;
    }
    const ext = path.extname(file);
    requests.push(url.pathname);
    const data = fs.readFileSync(file);
    res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream', 'Content-Length': data.length, 'Cache-Control':'public, max-age=120' });
    if (ext !== '.webp') return res.end(data);
    const split = Math.floor(data.length / 2);
    res.write(data.subarray(0,split));
    held.push(() => fail ? res.destroy() : res.end(data.subarray(split)));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const page = await browser.newPage({ viewport: mobile ? {width:375,height:760} : {width:1440,height:900}, hasTouch:mobile, isMobile:mobile });
  try {
    page.setDefaultTimeout(9000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    const key = [name,mobile ? 'mobile':'desktop',fail ? 'failed':'stalled'].join('-');
    await page.goto('http://127.0.0.1:' + server.address().port, {waitUntil:'domcontentloaded'});
    const contact = page.getByRole('button',{name:'Contact'});
    await contact.click();
    await page.locator('a[href^="mailto:"]').waitFor();
    await contact.click();
    await page.evaluate(() => document.fonts.ready);
    const image = page.locator('picture img').first();
    await image.waitFor({state:'attached'});
    assert.equal(held.length, 1, 'Expected one still, got: ' + requests.filter(url => url.endsWith('.webp')).join(', '));
    assert.equal(await image.evaluate(i => i.complete),false);
    assert.equal(await image.evaluate(i => getComputedStyle(i.parentElement).opacity),'0');
    assert(!requests.some(s => s.endsWith('.mp4') || s.endsWith('-land.png')));
    const shot = await page.screenshot({path:path.join(out,key+'.png')});
    const {width,height} = await sharp(shot).metadata();
    // A blank strip left by a partially painted download is flat here, below the ridge.
    const strip = await sharp(shot).extract({left:Math.floor(width*.35),top:Math.floor(height*.60),width:Math.floor(width*.3),height:Math.floor(height*.12)}).png().toBuffer();
    assert((await sharp(strip).stats()).entropy > 2, 'foreground is missing');
    held[0]();
    await page.waitForFunction(() => document.querySelector('picture img').complete);
    if (fail) {
      assert.equal(await image.evaluate(i => getComputedStyle(i.parentElement).opacity),'0');
      assert(!requests.some(s => s.endsWith('.mp4')));
    } else {
      await page.waitForFunction(() => getComputedStyle(document.querySelector('picture')).opacity === '1');
      assert(await image.evaluate(i => i.naturalWidth > 0));
      assert.equal(requests.filter(s => s.endsWith('.webp')).length,1);
      if (name === 'chrome') await page.waitForFunction(() => document.querySelector('video')?.currentTime > .1);
    }
    assert.deepEqual(errors, []);
    console.log(key, 'passed');
  } finally {
    await page.close();
    server.close();
    server.closeAllConnections();
  }
}

(async () => {
  for (const [name, engine] of [['chrome', chromium], ['webkit', webkit]]) {
    const browser = await engine.launch(name === 'chrome' ? {channel:'chrome',args:['--no-proxy-server']} : {});
    try {
      await check(browser,name,false,false);
      await check(browser,name,true,false);
      await check(browser,name,true,true);
    } finally { await browser.close(); }
  }
})().catch(e => {console.error(e);process.exitCode = 1;});
