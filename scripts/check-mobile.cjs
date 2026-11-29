/** Narrow-screen layout and interaction regression checks. */
const { chromium, webkit } = require(process.env.PW_CORE || 'playwright-core');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const base = process.argv[2] || 'http://127.0.0.1:5188';
const engines = (process.argv[3] || 'chromium,webkit').split(',');
const out = path.resolve('docs/mobile-review');
fs.mkdirSync(out, { recursive: true });
const english = 'Pessimists are always right; optimists keep moving forward.';
const chinese = '悲观者总是正确，乐观者正在前行';
const cases = [
  ...[300, 320, 360, 368, 375, 390, 430, 640, 720].map(width => [`phone-${width}`, width, 760, true]),
  ['short-phone', 320, 390, true], ['wide-phone', 844, 390, true],
  ['zoomed-phone', 375, 620, true], ['desktop-721', 721, 768, false], ['desktop', 1440, 900, false],
];

async function check(browser, engine, [name, width, height, mobile]) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
  try {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
    // Test without any native Popover API, including on engines which implement it.
    await page.addInitScript(() => { delete HTMLElement.prototype.showPopover; delete HTMLElement.prototype.hidePopover; });
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    if (name === 'zoomed-phone') await page.addStyleTag({ content: 'html { font-size: 150%; } :is(header,section) [data-ink] { font-size: 125%; }' });
    if (name === 'phone-368') await page.addStyleTag({ content: 'nav a { font-family: Georgia, serif; }' });
    const title = page.getByRole('heading', { name: 'Build your future now' });
    const contact = page.getByRole('button', { name: 'Contact' });
    const email = page.getByRole('link', { name: '寫封郵件' });
    assert.equal(await page.getByRole('link', { name: 'See Again' }).getAttribute('href'), 'https://library.tingjieli.shop/');
    assert.equal(await email.isVisible(), false);
    await title.waitFor();
    const signoff = page.getByText(english);
    await signoff.waitFor();
    assert.equal(await page.getByText(chinese).isVisible(), !mobile);
    await page.evaluate(() => document.fonts.ready);
    const geometry = await page.evaluate(() => {
      const box = el => el.getBoundingClientRect();
      const nav = document.querySelector('nav');
      const header = document.querySelector('header');
      const title = [...document.querySelectorAll('h2')].find(h => h.textContent.includes('Build your'));
      const footer = document.querySelector('footer');
      return {
        viewport: innerWidth, scrollWidth: document.documentElement.scrollWidth,
        rows: new Set([...nav.querySelectorAll('a')].map(a => a.offsetTop)).size,
        labelsSingleLine: [...nav.querySelectorAll('a')].every(a =>
          box(a.firstElementChild).height < parseFloat(getComputedStyle(a).lineHeight) * 1.5),
        targets: [...nav.querySelectorAll('a')].every(a => box(a).height >= 44 && a.scrollWidth <= a.clientWidth + 1),
        gap: Math.round(box(title).top - box(header).bottom),
        footerGap: Math.round(box(footer).top - box(title.parentElement).bottom),
        footerHeight: Math.round(box(footer).height),
      };
    });
    assert.equal(geometry.viewport, width);
    assert.equal(geometry.viewport, geometry.scrollWidth);
    assert.equal(geometry.rows, width < 320 ? 2 : 1, `${name}: nav rows`);
    assert(geometry.targets, `${name}: nav target clipped or short`);
    if (name !== 'zoomed-phone') assert(geometry.labelsSingleLine, `${name}: nav labels wrap`);
    assert(geometry.gap >= 18 && geometry.footerGap >= 95, `${name}: overlapping layout`);
    if (name !== 'zoomed-phone' && mobile) assert(geometry.footerHeight < 130, `${name}: tall footer`);
    const signoffLines = await signoff.evaluate(el => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getClientRects().length;
    });
    if (mobile && width >= 375 && name !== 'zoomed-phone') assert.equal(signoffLines, 1, `${name}: signoff rows`);
    if (name === 'zoomed-phone') assert(signoffLines > 1, `${name}: enlarged signoff wraps`);
    if (['phone-320', 'phone-375', 'phone-390', 'desktop', 'wide-phone', 'zoomed-phone'].includes(name)) {
      await page.screenshot({path:path.join(out, `${engine}-${name}.jpg`),quality:92, fullPage:true});
    }
    await contact.click();
    assert.equal(await contact.getAttribute('aria-expanded'), 'true');
    assert.match(await email.getAttribute('href'), /^mailto:/);
    await page.keyboard.press('Escape');
    assert.equal(await email.isVisible(), false);
    await contact.click();
    const footer = await page.locator('footer').boundingBox();
    await page.mouse.click(12, footer.y - 30);
    assert.equal(await email.isVisible(), false);
    if (name === 'phone-375') {
      await page.getByRole('link', { name: '小小怪' }).click();
      await page.getByText('這個站點仍在規劃中，尚未開放。').waitFor();
    }
    assert.deepEqual(errors, []);
    console.log(engine, name, JSON.stringify({ ...geometry, signoffLines }));
  } finally { await page.close(); }
}

(async () => {
  for (const engine of engines) {
    const browser = await (engine === 'webkit' ? webkit.launch() : chromium.launch({channel:'chrome', args:['--no-proxy-server']}));
    try {
      for (let i = 0; i < cases.length; i += 3) {
        await Promise.all(cases.slice(i, i + 3).map(c => check(browser, engine, c)));
      }
    }
    finally { await browser.close(); }
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
