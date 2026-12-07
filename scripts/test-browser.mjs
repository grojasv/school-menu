// The app in a real browser (Google Chrome through playwright-core): node scripts/test-browser.mjs
// Needs `npm install` once (dev tooling only: the app itself has no dependencies) and Google Chrome.
// The clock is fixed per test (page.clock), so "today" is a known day of the real data in data/.
// Covers: the intro (plays, never flashes the menu, a tap skips it, no replay, ?intro, reduced motion, not on a deep
// link), the language switch and its migration from Menú Mellis's key, day navigation (arrows, keys, swipe, across
// months), the weekend, a holiday, the "not loaded yet" card, a load error, the share card (kit/share.js: the image, the longest menu, Save without a share sheet, Share with one, the sheet
// at every size), Gus's sounds (kit/sound.js: his jingle on a tap, the ding before reading, silent when muted or before a tap), install
// help, the footer, What's new, the update flow and offline with a real service worker, and that nothing is cut off
// at the smallest supported screen and above (360×640, 390×844, 412×915, and 640×360, 844×390 in landscape), light and dark,
// with the arrows always on screen and, in portrait, today's lunch without scrolling; text at 130 % on 360×640 and at 160 %
// on 390×844. Any page error fails the test.
// Gus's voice (read it to me, mute, the recordings) is tested in scripts/test-speech.mjs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve, ROOT } from './serve.mjs';

let chromium;
try { ({ chromium } = await import('playwright-core')); } catch { console.error('playwright-core is missing: run `npm install` first'); process.exit(1); }

const appSrc = readFileSync(join(ROOT, 'app.js'), 'utf8');
const ID = appSrc.match(/const ID = '([^']+)'/)[1];
const STORE = appSrc.match(/const STORE = '([^']+)'/)[1]; // the storage prefix
const VERSION = appSrc.match(/const VERSION = '([^']+)'/)[1];
const LINES = JSON.parse(readFileSync(join(ROOT, 'data/lines.json'), 'utf8'));
const SCHOOL_PAGE = 'https://www.cide.es/espai-migdia-menjadors/';
let bumped = false; // the update test flips this to serve a newer sw.js
let broken = false; // the load-error test flips this to make data/index.json fail
const server = await serve({
  rewrite: (file, body) => {
    if (bumped && file === '/sw.js') return body.toString().replace(/const CACHE = '([^']+)'/, "const CACHE = '$1-next'");
    if (broken && file === '/data/index.json') return Buffer.from('not json');
    return body;
  },
});
const URL_ = server.url;
const browser = await chromium.launch({ channel: 'chrome' });

// Days of the real data used below (Madrid time, mid-morning).
const DAY = {
  school: '2026-12-02T10:00:00+01:00',   // Wednesday, a school day with a dinner idea
  saturday: '2026-11-28T10:00:00+01:00', // opens on Monday 30 November
  holiday: '2026-12-07T10:00:00+01:00',  // Monday 7 December, FESTA
  first: '2026-10-01T10:00:00+02:00',    // the first loaded day
  stale: '2027-01-11T10:00:00+01:00',    // after the last loaded day (22 December)
};

let passed = 0, failed = 0;
// text: the text size in per cent (130 = 130 %), set as the browser's default font size, as a phone's text-size setting does.
async function test(name, { width = 390, height = 844, dark = false, motion = 'no-preference', sw = false, locale = 'ca-ES', date = DAY.school, intro = false, setup, raw, init, text = 100 } = {}, fn) {
  const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: dark ? 'dark' : 'light', reducedMotion: motion, locale, hasTouch: true, serviceWorkers: sw ? 'allow' : 'block' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (date) await page.clock.setFixedTime(new Date(date));
  // First load of the session: preset storage (setup: under the app's prefix, as JSON; raw: exact keys) and, unless the
  // test is about the intro, mark it as seen. Every load: the first-paint probe records what the first frame shows.
  await page.addInitScript(([id, s, r, introOn]) => {
    if (!sessionStorage.getItem('test.init')) {
      sessionStorage.setItem('test.init', '1');
      if (!introOn) sessionStorage.setItem(`${id}.intro`, '1');
      for (const [k, v] of Object.entries(s || {})) localStorage.setItem(`${id}.${k}`, JSON.stringify(v));
      for (const [k, v] of Object.entries(r || {})) localStorage.setItem(k, v);
    }
    const probe = () => { // the first frame that shows the app's top bar (a frame can run before <html> exists, or while the
      // blocking kit/intro.js in <head> still loads, or a stylesheet in <head> has not loaded yet: those block rendering, so
      // nothing of the app is painted then; on a busy runner such a frame showed .top unstyled and failed the test)
      if (!document.documentElement || !document.querySelector('.top')
        || [...document.querySelectorAll('link[rel="stylesheet"]')].some((l) => !l.sheet)) { requestAnimationFrame(probe); return; }
      const top = document.querySelector('.top');
      window.__firstFrame = { intro: document.documentElement.classList.contains('kit-intro'), shown: !!top && getComputedStyle(top).visibility !== 'hidden' };
    };
    requestAnimationFrame(probe);
  }, [STORE, setup, raw, intro]);
  if (init) await page.addInitScript(init);
  if (text !== 100) await (await ctx.newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: Math.round(16 * text / 100), fixed: Math.round(13 * text / 100) } });
  try {
    await fn(page, ctx);
    assert.deepEqual(errors, [], 'page errors');
    passed++;
  } catch (e) { failed++; console.error(`✗ ${name} (${width}×${height}${dark ? ' dark' : ''}${text !== 100 ? ` text ${text} %` : ''})\n  ${e.message.split('\n').slice(0, 10).join('\n  ')}`); }
  await ctx.close();
}

// ---------- helpers ----------
const playing = (page) => page.evaluate(() => document.documentElement.classList.contains('kit-intro'));
const stored = (page, k) => page.evaluate(([id, key]) => JSON.parse(localStorage.getItem(`${id}.${key}`)), [STORE, k]);
const text = async (page, sel) => (await page.locator(sel).innerText()).trim();
const pose = (page) => page.locator('#heroMascot svg').getAttribute('class').then((c) => c.match(/pose-(\w+)/)[1]);
async function open(page, url = URL_) { // open the app and wait until the menu (or a card) is drawn and the intro is over
  await page.goto(url);
  await page.locator('#day .card').first().waitFor();
  await page.waitForFunction(() => !document.documentElement.classList.contains('kit-intro') && !document.getElementById('intro'), null, { timeout: 4000 });
}
const dateIs = (page, s) => page.waitForFunction((x) => document.getElementById('date')?.textContent === x, s, { timeout: 3000 });
// Nothing wider than the screen, nothing that leaves it sideways, and no text cut by its own box.
async function fits(page, selectors, where) {
  const bad = await page.evaluate((sels) => {
    const out = [], W = innerWidth;
    if (document.documentElement.scrollWidth > W + 1) out.push(`page is ${document.documentElement.scrollWidth}px wide, screen ${W}px`);
    for (const sel of sels) {
      const all = document.querySelectorAll(sel);
      if (!all.length) out.push(`${sel} is missing`);
      for (const e of all) {
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height) continue; // hidden at this size
        const label = `${sel} «${e.textContent.trim().slice(0, 24)}»`;
        if (r.left < -1 || r.right > W + 1) out.push(`${label} leaves the screen (${Math.round(r.left)} to ${Math.round(r.right)})`);
        const cs = getComputedStyle(e);
        if (e.scrollWidth > e.clientWidth + 1 && cs.overflow !== 'visible' && cs.textOverflow !== 'ellipsis') out.push(`${label} is cut (${e.scrollWidth}px in ${e.clientWidth}px)`);
      }
    }
    return out;
  }, selectors);
  assert.deepEqual(bad, [], where);
}
// The app's own rule: today's lunch readable without scrolling, and the ‹ › arrows always on screen (also scrolled down).
// The lunch part holds in portrait with normal text (the one-screen rule); the arrows everywhere.
async function lunchOnScreen(page, where, { lunch = true } = {}) {
  const r = await page.evaluate(() => {
    scrollTo(0, 0);
    const rows = [...document.querySelectorAll('.lunch .dishes li')], last = rows.at(-1).getBoundingClientRect();
    const arrows = () => ['prev', 'next'].map((id) => document.getElementById(id).getBoundingClientRect()).every((b) => b.top >= 0 && b.bottom <= innerHeight);
    const top = arrows();
    scrollTo(0, document.documentElement.scrollHeight);
    const scrolled = arrows();
    scrollTo(0, 0);
    return { lastBottom: Math.round(last.bottom), h: innerHeight, top, scrolled };
  });
  if (lunch) assert.ok(r.lastBottom <= r.h, `${where}: the last lunch course ends at ${r.lastBottom}px, the screen is ${r.h}px`);
  assert.ok(r.top && r.scrolled, `${where}: the day arrows leave the screen (top ${r.top}, scrolled ${r.scrolled})`);
}
const SHELL = ['.top', '.brand', '.langs button', '.foot .ver'];
const DAYBAR = ['.daybar', '.arrow', '.daytitle', '.date', '.hero', '.mascot', '.bubble'];

// ---------- every screen at every supported size, light and dark; bigger text ----------
const SIZES = [[360, 640], [390, 844], [412, 915], [640, 360], [844, 390]];
const everyScreen = async (page, { lunch }) => {
  await open(page);
  await fits(page, [...SHELL, ...DAYBAR, '.lunch', '.lunch .dishes li', '.dinner', '.dinner .dishes li', '.source', '#shareBtn', '#readBtn', '#installBtn'], 'school day (CA)');
  await lunchOnScreen(page, 'school day (CA)', { lunch });
  await page.locator('.langs [data-lang=en]').click();
  await fits(page, [...SHELL, ...DAYBAR, '.lunch .dishes li', '.dinner .dishes li', '#readBtn'], 'school day (EN)');
  await lunchOnScreen(page, 'school day (EN)', { lunch });
  await page.clock.setFixedTime(new Date(DAY.holiday));
  await open(page);
  await fits(page, [...SHELL, ...DAYBAR, '.closed', '.closed h2', '.closed p', '#readBtn'], 'holiday');
  await page.clock.setFixedTime(new Date(DAY.stale));
  await open(page);
  await fits(page, [...SHELL, ...DAYBAR, '.missing', '.missing .btn'], 'not loaded yet');
  await page.goto(`${URL_}#/news`);
  await page.locator('.news li').first().waitFor();
  await fits(page, [...SHELL, '.back', '.news li', '.news p'], 'What\'s new');
  await page.locator('a[href="#/changelog"]').click();
  await page.locator('#clog h3').first().waitFor();
  await fits(page, [...SHELL, '#clog', '#clog li'], 'changelog');
  await page.goto(URL_);
  await page.locator('#day .card').first().waitFor();
  await page.locator('.foot .kit-more-btn').click();
  await page.locator('.kit-more-backup .kit-bk-export').waitFor();
  const more = ['.kit-sheet', '.kit-sheet-head h2', '.kit-bk-hint', '.kit-row .kit-btn'];
  if (await page.locator('.kit-sheet select').count()) more.push('.kit-sheet select'); // the voice picker, when Chrome has voices
  await fits(page, more, 'More');
};
for (const [width, height] of SIZES) for (const dark of [false, true]) {
  await test('screens fit: a school day, a holiday, not loaded yet, What\'s new, changelog, More', { width, height, dark }, (page) => everyScreen(page, { lunch: height > width }));
}
await test('text at 130 % on the floor: screens fit, the arrows on screen', { width: 360, height: 640, text: 130 }, (page) => everyScreen(page, { lunch: false }));
await test('text at 160 % on 390×844: screens fit, the arrows on screen', { width: 390, height: 844, text: 160 }, (page) => everyScreen(page, { lunch: false }));

// The menu itself follows the phone's text size (it was in px, so 130 % grew the buttons but not the dishes, 1.3.2).
const menuSizes = (page) => page.evaluate(() => Object.fromEntries(['.lunch .dishes .name', '.dinner .dishes .name', '.card h2', '.date', '.source']
  .map((s) => [s, parseFloat(getComputedStyle(document.querySelector(s)).fontSize)])));
let base100;
await test('text size: measured at 100 %', { width: 360, height: 640 }, async (page) => { await open(page); base100 = await menuSizes(page); });
await test('text size: the dishes, headings, date and source grow at 130 %', { width: 360, height: 640, text: 130 }, async (page) => {
  await open(page);
  const big = await menuSizes(page);
  for (const [s, px] of Object.entries(big)) assert.ok(px >= base100[s] * 1.2, `${s}: ${base100[s]}px at 100 %, ${px}px at 130 %`);
});
// One h1 (the day on screen, its "today" sticker in it), then the cards' h2; small links get a finger-sized hit area.
await test('headings and hit areas: an h1 with the day, small links reachable about 44 px around', { width: 360, height: 640 }, async (page) => {
  await open(page);
  assert.deepEqual(await page.locator('h1').allInnerTexts().then((a) => a.map((s) => s.replace(/\s+/g, ' ').trim())), ['AVUI Dimecres, 2 de desembre']);
  assert.deepEqual(await page.locator('main h2').evaluateAll((hs) => hs.map((h) => h.closest('section').className.split(' ')[1])), ['lunch', 'dinner']);
  const hits = await page.evaluate(() => ['.source a', '.langs button'].map((sel) => {
    const e = document.querySelector(sel), r = e.getBoundingClientRect(), a = getComputedStyle(e, '::after');
    const h = r.height - parseFloat(a.top) - parseFloat(a.bottom), w = r.width - parseFloat(a.left) - parseFloat(a.right);
    return { sel, w: Math.round(w), h: Math.round(h) };
  }));
  for (const { sel, w, h } of hits) assert.ok(h >= 40 && w >= 30, `${sel}: hit area ${w}×${h}`);
  const top = await page.evaluate(() => { const b = document.getElementById('shareBtn'); b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect();
    return b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + 2)); });
  assert.ok(top, 'the PDF link\'s hit area never covers the share button');
  // The footer's links and More: the kit's tap areas (1.3.2). Up and down from the middle, as a finger finds it, each takes a tap
  // about 44 px tall (at least 40, the skeleton audit's tap-size line), or as tall as its neighbours leave room for (another link,
  // the version, the page above the footer): on two close lines of links (Linux's wider fonts) the kit shares the gaps.
  await page.locator('.foot').scrollIntoViewIfNeeded();
  const foot = await page.evaluate(() => [...document.querySelectorAll('.foot .ver a, .foot .kit-more-btn')].filter((e) => e.getClientRects().length === 1).map((e) => {
    const r = e.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, f = document.querySelector('.foot');
    const tappable = 'a[href], button, [role="button"], .kit-ver-name';
    const scan = (dir) => { for (let d = 1; d <= 22; d++) { const y = cy + dir * d, at = document.elementFromPoint(cx, y);
      if (e.contains(at)) continue;
      if (!at || !f.contains(at) || at.closest(tappable)) return { stop: 'neighbour', reach: d - 1 }; // or outside the footer
      return { stop: 'dead', reach: d - 1, at: at.className || at.tagName }; } return { stop: 'max', reach: 22 }; };
    return { text: e.textContent.trim(), h: r.height, up: scan(-1), down: scan(1) };
  }));
  assert.ok(foot.length >= 3, `the footer's links: ${foot.length}`);
  for (const { text, h, up, down } of foot) {
    const span = Math.round(h + up.reach + down.reach), boxed = up.stop === 'neighbour' && down.stop === 'neighbour';
    assert.ok(span >= 40 || boxed, `«${text}»: a tap ${span}px tall with room left (${JSON.stringify({ up, down })})`);
  }
  // a tap below the footer's "More" (inside its tap area, outside the text) opens the sheet
  await page.locator('.foot .kit-more-btn').scrollIntoViewIfNeeded();
  const box = await page.locator('.foot .kit-more-btn').boundingBox();
  const below = Math.min(8, foot.find((x) => x.text === 'Més')?.down.reach ?? 0);
  if (below >= 2) await page.mouse.click(box.x + box.width / 2, box.y + box.height + below - 1);
  else await page.locator('.foot .kit-more-btn').click();
  await page.locator('.kit-sheet').waitFor({ timeout: 2000 });
  // the sheet's close button: the kit's 44 px tap area (1.3.2), no hit-area rule of the app's own for the footer or the sheet
  const x = await page.locator('.kit-sheet-x').evaluate((e) => { const a = getComputedStyle(e, '::after'); // insets count from inside the border
    return [e.clientWidth - parseFloat(a.left) - parseFloat(a.right), e.clientHeight - parseFloat(a.top) - parseFloat(a.bottom)].map(Math.round); });
  assert.ok(x[0] >= 44 && x[1] >= 44, `the sheet's close button: hit area ${x.join('×')}`);
  const css = readFileSync(join(ROOT, 'style.css'), 'utf8');
  assert.doesNotMatch(css, /(\.foot\s+\.ver\s+a|\.kit-more-btn|\.kit-sheet-x)::after/, 'style.css leaves the footer\'s and the sheet\'s hit areas to the kit');
});
// "Read it to me" and the mute are 38 px tall: each takes a tap about 44 px tall, measured as a finger finds it, without moving.
for (const [width, height, textSize] of [[360, 640, 100], [640, 360, 100], [360, 640, 130]]) {
  await test('the voice buttons take a 44 px tap', { width, height, text: textSize }, async (page) => {
    await open(page);
    const r = await page.evaluate(() => ['readBtn', 'muteBtn'].map((id) => {
      const b = document.getElementById(id), box = b.getBoundingClientRect(), cx = box.left + box.width / 2, cy = box.top + box.height / 2;
      const on = (x, y) => b.contains(document.elementFromPoint(x, y));
      let up = 0, down = 0; while (on(cx, cy - up - 1) && up < 40) up++; while (on(cx, cy + down + 1) && down < 40) down++;
      return { id, h: box.height, tap: up + down + 1 };
    }));
    for (const { id, h, tap } of r) { assert.ok(h >= 37.5 && h <= 60, `#${id} looks as before (${h}px tall)`); assert.ok(tap >= 43, `#${id}: a tap ${tap}px tall`); }
  });
}
// The mute shows a drawn speaker in the text colour (the emoji was too dark in dark mode), with a cross while muted;
// screen readers hear its label ("Mute") and whether it is pressed, never the drawing.
for (const dark of [false, true]) {
  await test('the mute button: a drawn speaker in the text colour, label and state for screen readers', { width: 360, height: 640, dark }, async (page) => {
    await open(page);
    const look = () => page.locator('#muteBtn').evaluate((b) => { const s = b.querySelector('svg');
      return { text: b.textContent.trim(), label: b.getAttribute('aria-label'), pressed: b.getAttribute('aria-pressed'), svgs: b.querySelectorAll('svg').length,
        hidden: s?.getAttribute('aria-hidden'), stroke: s?.getAttribute('stroke'), muted: s?.dataset.muted, color: s && getComputedStyle(s).color,
        ink: getComputedStyle(b).color, w: s?.getBoundingClientRect().width }; });
    const on = await look();
    assert.deepEqual([on.text, on.label, on.pressed, on.svgs, on.hidden, on.stroke, on.muted], ['', 'Silenci', 'false', 1, 'true', 'currentColor', 'false']);
    assert.equal(on.color, on.ink, 'drawn in the button\'s text colour');
    const ink = await page.evaluate(() => getComputedStyle(document.body).color);
    assert.equal(on.color, ink, 'the theme\'s text colour');
    assert.ok(on.w >= 16, `a visible icon (${on.w}px)`);
    await page.locator('#muteBtn').click();
    const off = await look();
    assert.deepEqual([off.text, off.label, off.pressed, off.svgs, off.muted], ['', 'Silenci', 'true', 1, 'true']);
    assert.equal(off.color, off.ink);
    await page.locator('.langs button', { hasText: 'EN' }).click();
    assert.equal(await page.locator('#muteBtn').getAttribute('aria-label'), 'Mute');
  });
}

// ---------- the intro ----------
await test('intro: plays with no flash of the menu, a tap skips it, no replay, ?intro forces it, the app works after', { intro: true }, async (page) => {
  await page.goto(URL_);
  await page.locator('#intro').waitFor();
  assert.ok(await playing(page), 'the intro plays when the app opens');
  const first = await page.evaluate(() => window.__firstFrame);
  assert.ok(first.intro && !first.shown, `the first frame hides the app (${JSON.stringify(first)})`);
  assert.equal(await page.locator('.top').evaluate((e) => getComputedStyle(e).visibility), 'hidden', 'the app is hidden under the intro');
  await page.mouse.click(8, 600); // a tap anywhere
  assert.ok(!(await playing(page)), 'a tap skips the intro');
  await page.locator('#intro').waitFor({ state: 'detached', timeout: 600 });
  await page.reload();
  await page.locator('#day .card').first().waitFor();
  assert.ok(!(await playing(page)) && !(await page.locator('#intro').count()), 'a reload in the same session does not replay it');
  await page.goto(`${URL_}?intro`);
  await page.locator('#intro').waitFor();
  assert.ok(await playing(page), '?intro forces the intro');
  const t0 = Date.now();
  await page.waitForFunction(() => !document.getElementById('intro'), null, { timeout: 3000 }); // it ends by itself
  assert.ok(Date.now() - t0 < 2900, 'about 2 seconds');
  await page.locator('#next').click(); // the app works after the intro: nothing left on top of it
  await dateIs(page, 'dijous, 3 de desembre');
});
await test('intro: never on a deep link', { intro: true }, async (page) => {
  await page.goto(`${URL_}#/news`);
  await page.locator('.news li').first().waitFor();
  assert.ok(!(await playing(page)) && !(await page.locator('#intro').count()), 'no intro outside the main screen');
});
await test('reduced motion: no intro even with ?intro, no confetti, days change at once', { motion: 'reduce', intro: true, date: DAY.holiday }, async (page) => {
  await page.goto(`${URL_}?intro`);
  await page.locator('#day .card').first().waitFor();
  assert.ok(!(await playing(page)) && !(await page.locator('#intro').count()), 'no intro with reduced motion');
  assert.equal(await page.locator('.confetti').count(), 0, 'no confetti with reduced motion');
  await page.locator('#next').click();
  assert.equal(await text(page, '#date'), 'Dimarts, 8 de desembre', 'no fly-out delay');
});

// ---------- languages ----------
await test('languages: CA from the phone, EN by tap, remembered, then ES', {}, async (page) => {
  await open(page);
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'ca', 'Catalan from the phone');
  assert.match(await text(page, '.lunch h2'), /Per dinar/);
  await page.locator('.langs [data-lang=en]').click();
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'en');
  assert.match(await text(page, '.lunch h2'), /For lunch/);
  assert.equal(await text(page, '#date'), 'Wednesday 2 December');
  assert.equal(await page.locator('.langs [data-lang=en]').getAttribute('aria-pressed'), 'true');
  assert.ok(LINES.today.en.includes(await text(page, '#bubble')), 'Gus speaks English');
  await page.reload();
  await page.locator('#day .card').first().waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'en', 'the choice is remembered');
  await page.locator('.langs [data-lang=es]').click();
  assert.match(await text(page, '.lunch h2'), /Para comer/);
  assert.equal(await stored(page, 'lang'), 'es');
});
await test('languages: a phone in Spanish opens in Spanish', { locale: 'es-ES' }, async (page) => {
  await open(page);
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'es');
  assert.equal(await text(page, '#rel'), 'HOY');
  assert.match(await text(page, '#date'), /^[Mm]iércoles, 2 de diciembre$/);
});
await test('languages: the choice saved by Menú Mellis is moved to the new key, and its families see the news', { locale: 'es-ES', raw: { 'menu-mellis.lang': 'en' } }, async (page) => {
  await open(page);
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'en', 'the old choice wins over the phone\'s language');
  assert.equal(await stored(page, 'lang'), 'en', 'saved under school-menu.lang');
  assert.equal(await page.evaluate(() => localStorage.getItem('menu-mellis.lang')), null, 'the old key is gone');
  assert.equal(await stored(page, 'newsSeen'), 4, 'the news since Menú Mellis count as unseen, the rename included');
  assert.ok(await page.locator('.news-card').isVisible(), 'the news card shows');
  assert.equal(await page.locator('.foot .kit-dot').count(), 1);
  await page.locator('.news-card').click();
  await page.locator('.news li').first().waitFor();
  assert.match(await page.locator('.news').innerText(), /Menú Mellis is now School Menu/, 'the rename news is there');
  await page.goto(URL_);
  await page.locator('#day .card').first().waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'en', 'still English after the migration');
});

// The first open (kit 1.5): the phone's languages in order; the first that is CA, ES or EN wins; none of them: English (no app default
// any more: a phone in German used to open in Catalan). The menu, the day and Gus all follow.
for (const [phone, want, lunch] of [[['de-DE'], 'en', /For lunch/], [['fr-FR', 'es-ES'], 'es', /Para comer/], [['de-DE', 'ca-ES', 'es-ES'], 'ca', /Per dinar/], [['en-GB', 'ca'], 'en', /For lunch/]]) {
  await test(`languages (kit 1.5): a first open on a phone set to ${phone.join(', ')} shows ${want.toUpperCase()}`, { width: 360, height: 640 }, async (page) => {
    await page.addInitScript((l) => { Object.defineProperty(Navigator.prototype, 'languages', { get: () => l }); Object.defineProperty(Navigator.prototype, 'language', { get: () => l[0] }); }, phone);
    await open(page);
    assert.equal(await page.evaluate(() => document.documentElement.lang), want);
    assert.match(await text(page, '.lunch h2'), lunch);
    assert.equal(await page.locator(`.langs [data-lang=${want}]`).getAttribute('aria-pressed'), 'true');
    await page.reload();
    await page.locator('#day .card').first().waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.lang), want, 'the same after a reload');
  });
}
await test('languages (kit 1.5): Menú Mellis\'s saved choice still wins over a phone that is none of the three', { locale: 'de-DE', raw: { 'menu-mellis.lang': 'ca' } }, async (page) => {
  await open(page);
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'ca');
  assert.equal(await stored(page, 'lang'), 'ca');
});

// ---------- the language switch (kit 1.5): the kit builds it, CA · ES · EN, 44 × 44 to tap, the app sets only its look ----------
const LANG_HITS = () => [...document.querySelectorAll('.langs [data-lang]')].map((b) => {
  const r = b.getBoundingClientRect(), a = getComputedStyle(b, '::after'), bw = getComputedStyle(b);
  const px = (v) => parseFloat(v) || 0;
  const pad = { l: r.left + px(bw.borderLeftWidth), t: r.top + px(bw.borderTopWidth), r: r.right - px(bw.borderRightWidth), b: r.bottom - px(bw.borderBottomWidth) };
  const hit = a.position === 'absolute' ? { l: pad.l + px(a.left), t: pad.t + px(a.top), r: pad.r - px(a.right), b: pad.b - px(a.bottom) } : { l: r.left, t: r.top, r: r.right, b: r.bottom };
  const x = { l: Math.min(hit.l, r.left), t: Math.min(hit.t, r.top), r: Math.max(hit.r, r.right), b: Math.max(hit.b, r.bottom) };
  const n = (v) => Math.round(v * 100) / 100;
  return { lang: b.dataset.lang, w: n(x.r - x.l), h: n(x.b - x.t), box: [n(r.width), n(r.height)], ...x };
});
async function langSwitch(page, where) {
  const s = await page.evaluate(() => {
    const g = document.querySelector('.langs');
    return {
      order: [...g.querySelectorAll('button')].map((b) => b.dataset.lang),
      attrs: [...g.querySelectorAll('button')].map((b) => [b.type, b.getAttribute('lang'), b.getAttribute('aria-label'), b.getAttribute('aria-pressed')]),
      group: [g.classList.contains('kit-langs'), g.getAttribute('role'), g.getAttribute('aria-label')],
      widths: [...g.querySelectorAll('button')].map((b) => Math.round(b.getBoundingClientRect().width)),
    };
  });
  assert.deepEqual(s.order, ['ca', 'es', 'en'], `${where}: CA, ES, EN`);
  const cur = await page.evaluate(() => document.documentElement.lang);
  assert.deepEqual(s.attrs, [['button', 'ca', 'Català', String(cur === 'ca')], ['button', 'es', 'Español', String(cur === 'es')], ['button', 'en', 'English', String(cur === 'en')]], where);
  assert.deepEqual(s.group.slice(0, 2), [true, 'group'], where);
  assert.equal(s.group[2], { es: 'Idioma', ca: 'Idioma', en: 'Language' }[cur], `${where}: the group's label in the current language`);
  assert.equal(new Set(s.widths).size, 1, `${where}: every button the same width (${s.widths})`);
  const hits = await page.evaluate(LANG_HITS);
  for (const h of hits) assert.ok(h.w >= 43.99 && h.h >= 43.99, `${where}: ${h.lang} takes a tap of ${h.w}×${h.h} (drawn ${h.box.join('×')})`);
  for (let i = 1; i < hits.length; i++) assert.ok(hits[i].l >= hits[i - 1].r - 0.5, `${where}: the tap areas of ${hits[i - 1].lang} and ${hits[i].lang} overlap`);
  const own = await page.evaluate((hs) => hs.every((h) => [0.05, 0.5, 0.95].every((fx) => [0.05, 0.5, 0.95].every((fy) => {
    const e = document.elementFromPoint(h.l + (h.r - h.l) * fx, h.t + (h.b - h.t) * fy);
    return e && e.closest('[data-lang]')?.dataset.lang === h.lang;
  }))), hits);
  assert.ok(own, `${where}: every point of each tap area is its own button's`);
  const bar = await page.evaluate(() => {
    const W = innerWidth, [a, b] = ['.brand', '.langs'].map((q) => document.querySelector(q).getBoundingClientRect());
    return { out: [a, b].some((r) => r.left < -0.5 || r.right > W + 0.5), overlap: a.right > b.left + 0.5, page: document.documentElement.scrollWidth - W };
  });
  assert.deepEqual(bar, { out: false, overlap: false, page: 0 }, `${where}: the top bar fits`);
  // Gus's look, through the tokens: three separate rounded buttons, the current one yellow, a hard shadow.
  const look = await page.evaluate(() => { const g = document.querySelector('.langs'), b = g.querySelector('[aria-pressed="true"]'), o = g.querySelector('[aria-pressed="false"]'), cs = getComputedStyle(b);
    return { joined: g.classList.contains('kit-langs-joined'), radius: cs.borderTopLeftRadius, border: cs.borderTopWidth, on: cs.backgroundColor, off: getComputedStyle(o).backgroundColor, card: getComputedStyle(document.querySelector('.card')).backgroundColor, shadow: cs.boxShadow !== 'none', size: cs.fontSize, gap: getComputedStyle(g).columnGap }; });
  assert.deepEqual([look.joined, look.radius, look.border, look.on, look.shadow, look.size, look.gap], [false, '14px', '2px', 'rgb(255, 210, 63)', true, '16px', '6px'], `${where}: Gus's look`);
  assert.equal(look.off, look.card, `${where}: the others on the card colour`);
}
for (const [width, height, textSize, dark] of [[360, 640, 100, false], [360, 640, 130, true], [390, 844, 100, true], [390, 844, 160, false]]) {
  await test('language switch (kit 1.5): CA · ES · EN, the same width, 44 × 44 to tap with no overlap, the top bar fits', { width, height, text: textSize, dark }, async (page) => {
    await open(page);
    await langSwitch(page, 'Catalan');
    await page.locator('.langs [data-lang=en]').click();
    await langSwitch(page, 'English');
  });
}

// ---------- the speech bubble (kit 1.5): the kit's .kit-bubble, tail joined and anchored at Gus's mouth ----------
const ONE = 'Bon profit!', THREE = 'Avui toca un dinar boníssim, menja-t’ho tot i després juguem una estona al pati';
const tailOf = (page) => page.evaluate(() => {
  const b = document.getElementById('bubble'), cs = getComputedStyle(b), r = b.getBoundingClientRect(), s = getComputedStyle(b, '::before'), a = getComputedStyle(b, '::after');
  const range = document.createRange(); range.selectNodeContents(b);
  const lines = new Set([...range.getClientRects()].map((q) => Math.round(q.top))).size;
  const m = document.querySelector('#heroMascot .mascot-mouth').getBoundingClientRect(), gus = document.querySelector('#heroMascot svg').getBoundingClientRect();
  return { lines, x: parseFloat(s.left) + parseFloat(cs.borderLeftWidth), y: parseFloat(s.top) + parseFloat(cs.borderTopWidth), ax: parseFloat(a.left) + parseFloat(cs.borderLeftWidth), ay: parseFloat(a.top) + parseFloat(cs.borderTopWidth),
    content: [s.content, a.content], tail: r.top + parseFloat(s.top) + parseFloat(cs.borderTopWidth), mouth: m.top + m.height / 2, gap: r.left - gus.right, scroll: document.documentElement.scrollWidth, screen: innerWidth };
});
for (const [width, height, textSize, dark, season] of [[360, 640, 100, false, 'none'], [390, 844, 100, true, 'none'], [360, 640, 100, true, 'christmas'], [390, 844, 100, false, 'christmas'], [360, 640, 130, false, 'christmas'], [390, 844, 160, true, 'none'], [640, 360, 100, false, 'none']]) {
  await test(`bubble (kit 1.5): the kit's, its tail attached and on Gus's mouth for one line and three (${season})`, { width, height, text: textSize, dark, motion: 'reduce' }, async (page) => {
    await open(page, `${URL_}?season=${season}`);
    assert.deepEqual(await page.evaluate(() => { const b = document.getElementById('bubble'); return [b.tagName, b.classList.contains('kit-bubble'), b.dataset.tail, b.closest('[aria-live]')?.id]; }), ['P', true, 'left', 'view']);
    const seen = [];
    for (const line of [ONE, THREE]) {
      await page.evaluate((t) => { document.getElementById('bubble').textContent = t; }, line);
      const t = await tailOf(page);
      const where = `«${line.slice(0, 12)}»`;
      assert.deepEqual(t.content, ['""', '""'], `${where}: the tail is drawn`);
      assert.ok(Math.abs(t.x) < 0.75, `${where}: the tail sits on the left edge (${t.x})`);
      assert.ok(Math.abs(t.x - t.ax) < 0.01 && Math.abs(t.y - t.ay) < 0.01, `${where}: outline and fill triangles together`);
      assert.ok(Math.abs(t.tail - t.mouth) <= 8, `${where}: the tail is at ${t.tail.toFixed(1)}, Gus's mouth at ${t.mouth.toFixed(1)}`);
      assert.ok(t.gap >= 12, `${where}: room for the tail beside Gus (${t.gap.toFixed(1)}px)`);
      assert.ok(t.scroll <= t.screen, `${where}: nothing sideways`);
      seen.push(t);
    }
    assert.equal(seen[0].lines, 1, `«${ONE}» takes one line`);
    assert.ok(seen[1].lines >= (width > height ? 2 : 3), `the long line wraps (${seen[1].lines} lines)`);
    assert.ok(Math.abs(seen[0].y - seen[1].y) < 0.5, `the tail stays put from one line to three (${seen[0].y} → ${seen[1].y})`);
    await fits(page, ['.hero', '.bubble', '.voice .btn'], 'the hero with a long line');
  });
}
await test('bubble (kit 1.5): a new line plays the kit\'s pop; with reduced motion it does not', {}, async (page) => {
  await open(page);
  await page.locator('#heroMascot').click();
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('bubble')).animationName), 'kit-bubble-pop');
});
await test('bubble (kit 1.5): with reduced motion a new line does not pop', { motion: 'reduce' }, async (page) => {
  await open(page);
  await page.locator('#heroMascot').click();
  assert.ok(await page.evaluate(() => document.getElementById('bubble').classList.contains('pop')), 'the app still adds .pop');
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('bubble')).animationName), 'none');
});

// ---------- days ----------
async function swipe(page, dx) {
  await page.evaluate((d) => {
    const fire = (type, x) => {
      const t = new Touch({ identifier: 1, target: document.body, clientX: x, clientY: 400 });
      document.body.dispatchEvent(new TouchEvent(type, { changedTouches: [t], touches: type === 'touchend' ? [] : [t], bubbles: true }));
    };
    fire('touchstart', 200); fire('touchmove', 200 + d / 2); fire('touchend', 200 + d);
  }, dx);
}
await test('days: today first; arrows, keys and swipe move a day; across months; no day before the first', {}, async (page) => {
  await open(page);
  assert.equal(await text(page, '#rel'), 'AVUI');
  assert.equal(await text(page, '#date'), 'Dimecres, 2 de desembre'); // CSS capitalises the first letter
  assert.equal(await page.locator('.lunch .dishes li').count(), 4);
  assert.deepEqual(await page.locator('.lunch .dishes li').evaluateAll((l) => l.map((e) => e.className)), ['first', 'second', 'side', 'dessert'], 'one colour per course');
  assert.ok(LINES.today.ca.includes(await text(page, '#bubble')), 'a line for today');
  assert.equal(await pose(page), 'idle');
  await page.locator('#next').click();
  await dateIs(page, 'dijous, 3 de desembre');
  assert.equal(await text(page, '#rel'), 'DEMÀ');
  assert.ok(LINES.ahead.ca.includes(await text(page, '#bubble')), 'a line for a day ahead');
  await page.keyboard.press('ArrowLeft');
  await dateIs(page, 'dimecres, 2 de desembre');
  await page.keyboard.press('ArrowLeft');
  await dateIs(page, 'dimarts, 1 de desembre');
  assert.equal(await text(page, '#rel'), 'AHIR');
  assert.ok(LINES.past.ca.includes(await text(page, '#bubble')), 'a line for a past day');
  await swipe(page, 120); // a swipe to the right goes back, across the month
  await dateIs(page, 'dilluns, 30 de novembre');
  await swipe(page, -120); // to the left goes forward
  await dateIs(page, 'dimarts, 1 de desembre');
  await swipe(page, -30); // too short: stays
  await page.waitForTimeout(400);
  assert.equal(await text(page, '#date'), 'Dimarts, 1 de desembre');
  await page.clock.setFixedTime(new Date(DAY.first));
  await open(page);
  assert.equal(await text(page, '#date'), 'Dijous, 1 d’octubre');
  assert.ok(await page.locator('#prev').isDisabled(), 'no day before the first loaded one');
});
await test('weekend: Saturday opens on Monday, and Gus says it is the weekend', { date: DAY.saturday, locale: 'en-GB' }, async (page) => {
  await open(page);
  assert.equal(await text(page, '#date'), 'Monday 30 November');
  assert.equal(await text(page, '#rel'), '');
  assert.ok(LINES.weekend.en.includes(await text(page, '#bubble')), `a weekend line, not «${await text(page, '#bubble')}»`);
  assert.equal(await pose(page), 'cheer');
  assert.equal(await page.locator('.lunch .dishes li').count(), 4);
});
await test('holiday: the day-off card with confetti, Gus in sunglasses, no lunch', { date: DAY.holiday, locale: 'en-GB' }, async (page) => {
  await open(page);
  assert.equal(await text(page, '#date'), 'Monday 7 December');
  assert.match(await text(page, '.closed.holiday'), /Day off!\s*Holiday, no school/);
  assert.ok(await page.locator('.confetti i').count() > 0, 'confetti');
  assert.equal(await page.locator('.lunch').count(), 0);
  assert.equal(await pose(page), 'holiday');
  assert.ok(LINES.holiday.en.includes(await text(page, '#bubble')), 'a holiday line');
  await page.locator('#next').click();
  await dateIs(page, 'Tuesday 8 December');
  await page.locator('#next').click();
  await dateIs(page, 'Wednesday 9 December');
  assert.equal(await page.locator('.lunch .dishes li').count(), 4, 'school again after the two holidays');
});
for (const dark of [false, true]) await test('holiday: the falling confetti never widens the card at 360×640, wherever it is in its fall', { width: 360, height: 640, dark, date: DAY.holiday }, async (page) => {
  // The pieces start up to 96% across and drift right as they fall; the card hides them, but they used to count in its scrollWidth,
  // so "screens fit" failed now and then (".closed is cut (332px in 330px)") depending on when it measured. Freeze the fall at each point.
  await open(page);
  for (const t of [0, 300, 600, 900, 1200, 1500, 1800, 2300]) {
    await page.evaluate((ms) => { for (const a of document.querySelector('.confetti').getAnimations({ subtree: true })) { a.pause(); a.currentTime = ms; } }, t);
    await fits(page, ['.closed', '.closed h2', '.closed p'], `holiday, confetti at ${t} ms`);
  }
});
await test('not loaded yet: past the last loaded day, the month, the official PDF, back to the last day', { date: DAY.stale, locale: 'en-GB' }, async (page) => {
  await open(page);
  assert.equal(await text(page, '#date'), 'January 2027');
  assert.match(await text(page, '.missing'), /This menu isn’t loaded yet/);
  assert.equal(await page.locator('.missing a.btn').getAttribute('href'), SCHOOL_PAGE);
  assert.ok(await page.locator('#next').isDisabled());
  assert.ok(await page.locator('#shareBtn').isHidden(), 'nothing to share');
  assert.equal(await pose(page), 'think');
  assert.ok(LINES.missing.en.includes(await text(page, '#bubble')));
  await page.locator('#prev').click();
  await dateIs(page, 'Tuesday 22 December');
  assert.match(await page.locator('.source a').getAttribute('href'), /^https:\/\/www\.cide\.es\/.+\.pdf$/, 'the day links its PDF');
});
await test('load error: the menu does not load, Gus says so, the official PDF instead', { locale: 'en-GB' }, async (page) => {
  broken = true;
  try {
    await open(page);
    assert.match(await text(page, '.missing'), /Couldn’t load the menu/);
    assert.equal(await page.locator('.missing a.btn').getAttribute('href'), SCHOOL_PAGE);
    assert.ok(await page.locator('#prev').isDisabled() && await page.locator('#next').isDisabled());
    assert.ok(LINES.oops.en.includes(await text(page, '#bubble')));
  } finally { broken = false; }
});

// ---------- share: the day's menu as a card (kit/share.js) ----------
// What the card looks like, read back from its PNG: size, colours, Gus drawn, and every line inside the card.
const readCard = (page) => page.evaluate(async () => {
  const c = window.__card;
  const head = new Uint8Array(await c.blob.slice(0, 8).arrayBuffer());
  const bmp = await createImageBitmap(c.blob);
  const cv = Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height });
  const g = cv.getContext('2d'); g.drawImage(bmp, 0, 0);
  const px = (x, y) => Array.from(g.getImageData(x, y, 1, 1).data.slice(0, 3)).join();
  const colours = new Set();
  for (let y = 5; y < bmp.height; y += 37) for (let x = 5; x < bmp.width; x += 37) colours.add(px(x, y));
  let inked = 0, total = 0;
  const m = c.layout.mascot;
  if (m) { const bg = px(3, Math.round(m.y + m.h / 2)); for (let y = m.y; y < m.y + m.h; y += 9) for (let x = m.x; x < m.x + m.w; x += 9) { total++; if (px(x, y) !== bg) inked++; } }
  const gm = c.canvas.getContext('2d'), out = [];
  for (const b of c.layout.blocks) for (const l of b.lines) {
    gm.font = `${b.weight} ${b.size.toFixed(1)}px ${getComputedStyle(document.body).fontFamily}`;
    const w = gm.measureText(l.text).width;
    if (w > c.layout.inner + 1 || l.y + b.size / 2 > c.layout.band.y) out.push(`${b.kind} «${l.text}» ${Math.round(w)} > ${c.layout.inner}`);
  }
  return { png: Array.from(head).join() === '137,80,78,71,13,10,26,10', w: bmp.width, h: bmp.height, colours: colours.size, mascot: m ? inked / total : 0,
    cut: out, fits: c.layout.fits, k: c.layout.k, text: c.text, name: c.name, words: c.layout.blocks.flatMap((b) => b.lines.map((l) => l.text)).join(' ') };
});
// Keeps the card the sheet made (Kit.share.open → { card }) for readCard.
const keepCard = () => { const wait = setInterval(() => { if (window.Kit?.share?.open) { clearInterval(wait); const open = Kit.share.open; Kit.share.open = async (x) => { const r = await open(x); window.__card = r.card; return r; }; } }, 5); };
const openCard = async (page) => {
  await page.locator('#shareBtn').click();
  await page.locator('.kit-sh-img').waitFor();
  await page.waitForFunction(() => window.__card);
};
await test('share: the button opens the day\'s menu as a card: the date, the lunch, the dinner idea, Gus, the address', { locale: 'en-GB', init: keepCard }, async (page) => {
  await open(page);
  await page.locator('.langs [data-lang=en]').click();
  assert.equal(await page.locator('#shareBtn, .share-btn').count(), 1, 'one share button');
  await openCard(page);
  assert.equal(await text(page, '.kit-sh-hint'), 'This is what you send:');
  const r = await readCard(page);
  assert.ok(r.png, 'a PNG');
  assert.deepEqual([r.w, r.h], [1080, 1350], 'portrait, the best in a chat');
  assert.ok(r.colours >= 6, `not blank (${r.colours} colours)`);
  assert.ok(r.mascot > 0.15, `Gus is drawn (${Math.round(r.mascot * 100)} % of his box)`);
  assert.deepEqual(r.cut, [], 'nothing cut');
  assert.match(r.words, /^Today’s school lunch 2 Dec Wednesday /);
  for (const w of ['Lentil and vegetable stew', 'For dinner: Minestrone soup']) assert.ok(r.words.replace(/\s+/g, ' ').includes(w), `the card says «${w}»`);
  assert.equal(r.name, 'school-menu-2026-12-02.png');
  assert.match(r.text, /^🍽️ School Menu · Wednesday 2 December\n🫘 Lentil and vegetable stew\n/, 'the text is the menu, as before');
  assert.match(r.text, /\n\n🌙 For dinner:\n🥣 Minestrone soup/);
  assert.ok(r.text.endsWith('\n\nEvery day on School Menu: https://menu.rvlabs.app/'), 'with the app\'s address');
});
for (const dark of [false, true]) await test('share: the longest menu (21 October in Catalan) fits on the card, every word, Gus in his costume', { dark, date: '2026-10-21T10:00:00+02:00', init: keepCard }, async (page) => {
  await open(page, `${URL_}?season=christmas`);
  await openCard(page);
  const r = await readCard(page);
  assert.ok(r.fits, 'it fits');
  assert.deepEqual(r.cut, []);
  assert.ok(r.k > 0.5, `the type stays readable (×${r.k})`);
  assert.ok(r.mascot > 0.1, 'Gus is still there');
  const want = await page.evaluate(() => [...document.querySelectorAll('.lunch .dishes .name')].map((e) => e.textContent));
  const words = r.words.replace(/\s+/g, '');
  for (const w of want) assert.ok(words.includes(w.replace(/\s+/g, '')), `«${w}» is on the card`);
});
await test('share: a holiday card says so, with Gus on his day off', { date: DAY.holiday, locale: 'en-GB', init: keepCard }, async (page) => {
  await open(page);
  await openCard(page);
  const r = await readCard(page);
  assert.match(r.words, /Holiday, no school/);
  assert.deepEqual(r.cut, []);
});
await test('share: no share button when there is no menu to share', { date: DAY.stale }, async (page) => {
  await open(page);
  assert.ok(await page.locator('#shareBtn').isHidden(), 'not loaded yet: nothing to share');
});
await test('share: without navigator.share (GitHub\'s Linux Chrome) Save downloads the card and copies the menu', { init: () => {
  delete Navigator.prototype.share; delete Navigator.prototype.canShare;
  window.__copied = [];
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (s) => { window.__copied.push(s); } } });
} }, async (page) => {
  await open(page);
  await page.locator('#shareBtn').click();
  await page.locator('.kit-sh-img').waitFor();
  assert.equal(await page.locator('.kit-sh-share').count(), 0, 'no Share button where the browser cannot share');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('.kit-sh-save').click()]);
  assert.equal(dl.suggestedFilename(), 'school-menu-2026-12-02.png');
  const buf = readFileSync(await dl.path());
  assert.deepEqual([buf.readUInt32BE(16), buf.readUInt32BE(20)], [1080, 1350], 'the downloaded PNG');
  await page.locator('.kit-sh-msg:not([hidden])').waitFor();
  assert.match(await text(page, '.kit-sh-msg'), /Imatge desada i text copiat/);
  const copied = await page.evaluate(() => window.__copied);
  assert.equal(copied.length, 1);
  assert.match(copied[0], /^🍽️ School Menu · dimecres, 2 de desembre\n🫘 Cuinat de llenties amb verdures/);
  assert.ok(copied[0].endsWith('\n\nCada dia a School Menu: https://menu.rvlabs.app/'), 'with the link');
});
await test('share: where the phone can share files, Share sends the card as a PNG with the menu as text', { locale: 'en-GB', init: () => {
  window.__shared = [];
  Object.defineProperty(Navigator.prototype, 'canShare', { configurable: true, value: (d) => !!(d && d.files && d.files.length) });
  Object.defineProperty(Navigator.prototype, 'share', { configurable: true, value: async (d) => { window.__shared.push({ files: (d.files || []).map((f) => [f.name, f.type, f.size]), text: d.text, title: d.title }); } });
} }, async (page) => {
  await open(page);
  await page.locator('.langs [data-lang=en]').click();
  await page.locator('#shareBtn').click();
  await page.locator('.kit-sh-share:not([disabled])').click();
  await page.waitForFunction(() => window.__shared.length === 1, null, { timeout: 3000 });
  const [s] = await page.evaluate(() => window.__shared);
  assert.equal(s.files.length, 1);
  assert.deepEqual(s.files[0].slice(0, 2), ['school-menu-2026-12-02.png', 'image/png']);
  assert.ok(s.files[0][2] > 20000, 'a real image');
  assert.match(s.text, /^🍽️ School Menu · Wednesday 2 December\n/);
  await page.locator('dialog.kit-sheet').waitFor({ state: 'detached' });
});
for (const [width, height, size] of [[360, 640, 100], [360, 640, 130], [390, 844, 160], [640, 360, 100]]) for (const dark of [false, true]) {
  await test('share sheet fits', { width, height, dark, text: size }, async (page) => {
    await open(page);
    await page.locator('#shareBtn').scrollIntoViewIfNeeded();
    await fits(page, ['#shareBtn'], 'share button');
    await page.locator('#shareBtn').click();
    await page.locator('.kit-sh-img').waitFor();
    await page.locator('.kit-sh-img').evaluate((img) => img.decode());
    await fits(page, ['.kit-sheet', '.kit-sh-hint', '.kit-sh-img', '.kit-sh-save'], 'share sheet');
  });
}

// ---------- sound: Gus's jingle and the ding (kit/sound.js) ----------
// Counts what Web Audio is asked to make and what the phone is asked to vibrate (Linux Chrome has no vibration: a stub records it).
const audioProbe = () => {
  window.__osc = 0; window.__vib = []; window.__played = [];
  const A = window.AudioContext;
  if (A) { const make = A.prototype.createOscillator; A.prototype.createOscillator = function () { window.__osc++; return make.call(this); }; }
  Object.defineProperty(Navigator.prototype, 'vibrate', { configurable: true, value(p) { window.__vib.push(p); return true; } });
  const wait = setInterval(() => { // which kit sounds were asked for and actually played
    if (!window.Kit?.sound?.play) return;
    clearInterval(wait);
    const play = Kit.sound.play;
    Kit.sound.play = (n, o) => { const ms = play(n, o); if (ms > 0) window.__played.push(n); return ms; };
  }, 5);
};
const probe = (page) => page.evaluate(() => ({ osc: window.__osc, vib: window.__vib.length, last: window.__vib[window.__vib.length - 1] || null, played: [...window.__played] }));
await test('sound: nothing before the first tap; a tap on Gus rings his bell and vibrates; the day, the language and share stay silent', { setup: { mute: false } }, async (page) => {
  await page.addInitScript(audioProbe);
  await open(page);
  assert.equal(await page.evaluate(() => Kit.sound.play('jingle')), 0, 'no sound before a gesture');
  assert.deepEqual(await probe(page), { osc: 0, vib: 0, last: null, played: [] });
  await page.locator('#heroMascot').click();
  await page.waitForFunction(() => window.__osc > 0, null, { timeout: 2000 });
  const after = await probe(page);
  assert.deepEqual(after.played, ['jingle']);
  assert.ok(after.osc >= 7, `the jingle scheduled its notes (${after.osc} oscillators)`);
  assert.ok(Array.isArray(after.last) && after.last.length >= 3 && after.last.every((x) => x > 0), `vibrated with a pattern (${JSON.stringify(after.last)})`);
  assert.ok(await page.evaluate(() => Kit.sound.unlocked && Kit.sound.context.state === 'running'), 'the tap started the AudioContext');
  assert.equal(await page.evaluate(() => Kit.speech.talking), false, 'his poke line waits for the bell');
  await page.waitForFunction(() => Kit.sound.left() === 0, null, { timeout: 4000 });
  const before = await probe(page);
  await page.locator('#next').click();
  await page.locator('.langs [data-lang=en]').click();
  await page.locator('#prev').click();
  await page.locator('#shareBtn').click();
  await page.locator('.kit-sh-img').waitFor();
  await page.keyboard.press('Escape');
  const now = await probe(page);
  assert.deepEqual([now.osc, now.vib, now.played], [before.osc, before.vib, before.played], 'changing the day, the language and share make no sound');
});
await test('sound: "read it to me" starts with a soft ding, then Gus talks; muted, nothing sounds or vibrates', { setup: { mute: false } }, async (page) => {
  await page.addInitScript(audioProbe);
  await open(page);
  await page.locator('#readBtn').click();
  await page.waitForFunction(() => window.__played.length === 1, null, { timeout: 2000 });
  assert.deepEqual((await probe(page)).played, ['notice']);
  await page.locator('#readBtn').click(); // stop
  await page.locator('#muteBtn').click(); // muted now
  const m = await probe(page);
  await page.locator('#heroMascot').click();
  assert.equal(await page.evaluate(() => Kit.sound.play('jingle', { again: true })), 0);
  assert.deepEqual(await probe(page), m, 'muted: no bell, no vibration');
  await page.locator('#muteBtn').click(); // sound on again
  await page.waitForFunction(() => Kit.sound.left() === 0, null, { timeout: 4000 });
  await page.locator('#heroMascot').click();
  await page.waitForFunction(() => window.__played.length === 2, null, { timeout: 2000 });
  assert.deepEqual((await probe(page)).played, ['notice', 'jingle'], 'the mute button itself made no sound; Gus rings again');
});
await test('sound: no Web Audio at all is a silent no-op, never an error', { setup: { mute: false } }, async (page) => {
  await page.addInitScript(() => { delete window.AudioContext; delete window.webkitAudioContext; });
  await open(page);
  await page.locator('#heroMascot').click();
  await page.locator('#readBtn').click();
  assert.equal(await page.evaluate(() => Kit.sound.play('jingle')), 0);
});

// ---------- the shell ----------
await test('shell: footer, What\'s new, install help, Gus on a tap', {}, async (page) => {
  await open(page);
  const lab = page.locator('.foot .ver a.lab');
  assert.equal(await lab.getAttribute('href'), 'https://rvlabs.app/');
  assert.equal((await lab.innerText()).trim(), 'RV Labs');
  assert.ok((await text(page, '.foot .ver')).includes(`School Menu v${VERSION}`), 'the footer shows the version');
  assert.equal(await page.locator('.news-card').count(), 0, 'a first visit has no news to show');
  await page.evaluate((id) => localStorage.setItem(`${id}.newsSeen`, '0'), STORE); // as if a release came out since the last visit
  await page.reload();
  await page.locator('.news-card').waitFor();
  assert.equal(await page.locator('.foot .kit-dot').count(), 1, 'the footer marks the news');
  await page.locator('.foot .ver a[href="#/news"]').click();
  await page.locator('.news li').first().waitFor();
  assert.equal(await page.locator('.news li').count(), JSON.parse(readFileSync(join(ROOT, 'data/news.json'), 'utf8')).length);
  await page.locator('a[href="#/changelog"]').click();
  await page.locator('#clog h3').first().waitFor();
  assert.match(await page.locator('#clog h3').first().innerText(), new RegExp(`\\[${VERSION.replaceAll('.', '\\.')}\\]`), 'the changelog starts with this version');
  await page.goto(URL_);
  await page.locator('#day .card').first().waitFor();
  assert.equal(await page.locator('.news-card').count(), 0, 'seen news leave the main screen');
  assert.equal(await page.locator('.foot .kit-dot').count(), 0);
  assert.ok(await page.locator('#installHelp').isHidden());
  await page.locator('#installBtn').click(); // no install prompt in a test browser: the help shows instead
  assert.ok(await page.locator('#installHelp').isVisible(), 'the install help shows when the browser cannot prompt');
  assert.match(await text(page, '#installHelp'), /menú del navegador/);
  await page.locator('#heroMascot').click();
  assert.ok(LINES.poke.ca.includes(await text(page, '#bubble')), 'a tap on Gus gets a poke line');
  assert.equal(await pose(page), 'cheer');
  assert.equal(await page.locator('#brandHead svg').count(), 1, 'Gus in the brand');
});

// ---------- seasonal costumes (kit/season.js, anchors in app.json) ----------
const costume = (page, sel = '#heroMascot svg') => page.locator(sel).evaluate((svg) => ({
  season: svg.dataset.kitCostume || null, chefHat: svg.querySelector('.mascot-hat')?.getAttribute('visibility') !== 'hidden',
  parts: [...svg.querySelectorAll('.kit-costume')].length, inBody: !!svg.querySelector('.mascot-body > .kit-costume'),
}));
await test('costumes: in December Gus swaps the chef\'s hat for a Santa hat, also after a day change and in the intro', { intro: true }, async (page) => {
  await page.goto(URL_);
  await page.locator('#intro .intro-mascot svg[data-kit-costume="christmas"]').waitFor({ timeout: 2000 });
  await page.waitForFunction(() => !document.getElementById('intro'), null, { timeout: 4000 });
  await page.locator('#heroMascot svg[data-kit-costume]').waitFor();
  assert.deepEqual(await costume(page), { season: 'christmas', chefHat: false, parts: 1, inBody: true }, 'a Santa hat inside the bobbing body, the chef\'s hat hidden');
  await page.locator('#next').click();
  await dateIs(page, 'dijous, 3 de desembre');
  await page.locator('#heroMascot svg[data-kit-costume]').waitFor();
  assert.equal((await costume(page)).season, 'christmas', 'dressed again when Gus is redrawn');
  assert.equal(await page.locator('#brandHead svg[data-kit-costume]').count(), 0, 'the brand keeps the chef\'s hat');
});
await test('costumes: ?season=none takes it off; in summer no second pair of sunglasses on a holiday', { date: DAY.holiday }, async (page) => {
  await open(page, `${URL_}?season=none`);
  await page.waitForTimeout(300);
  assert.deepEqual(await costume(page), { season: null, chefHat: true, parts: 0, inBody: false });
  await open(page, `${URL_}?season=summer`);
  await page.locator('#heroMascot svg[data-kit-costume]').waitFor();
  assert.equal(await pose(page), 'holiday');
  assert.equal(await page.locator('#heroMascot .kit-costume').evaluate((g) => g.innerHTML.includes('#ff4f79')), false, 'his own sunglasses, not the kit\'s on top');
  assert.equal((await costume(page)).chefHat, true, 'summer keeps the chef\'s hat');
});

// ---------- backup and restore (kit/backup.js): the language and the news seen, round trip ----------
await test('backup: export, wipe, import: the language and the news seen come back; another app\'s file is refused', {}, async (page) => {
  await open(page);
  await page.locator('.langs [data-lang=es]').click();
  const latest = await stored(page, 'newsSeen');
  await page.locator('.foot .kit-more-btn').click();
  const sec = page.locator('.kit-more-backup');
  await sec.waitFor();
  assert.match(await sec.innerText(), /solo guarda, en este teléfono, el idioma elegido/, 'it says what it holds');
  const [download] = await Promise.all([page.waitForEvent('download'), sec.locator('.kit-bk-export').click()]);
  assert.match(download.suggestedFilename(), new RegExp(`^${ID}-\\d{4}-\\d{2}-\\d{2}\\.json$`));
  const saved = await download.path();
  const file = JSON.parse(readFileSync(saved, 'utf8'));
  assert.equal(file.app, ID);
  assert.deepEqual(Object.keys(file.data).sort(), ['lang', 'newsSeen'], 'only the language and the news seen (no lastVersion, no backupAt)');
  assert.equal(file.data.lang, 'es');
  assert.ok(await stored(page, 'backupAt'), 'the export is remembered');
  // A new phone: nothing saved.
  await page.evaluate(() => localStorage.clear());
  await page.goto(URL_);
  await page.locator('#day .card').first().waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'ca', 'wiped: back to the phone\'s Catalan');
  await page.locator('.foot .kit-more-btn').click();
  await sec.waitFor();
  // another app's copy first: refused, and it says whose it is
  await sec.locator('input[type=file]').setInputFiles({ name: 'other.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ rvlabs: 'backup', app: 'padel-score', data: { lang: 'en' } })) });
  await sec.locator('.kit-bk-msg:not([hidden])').waitFor();
  assert.match(await sec.locator('.kit-bk-msg').innerText(), /padel-score/);
  await sec.locator('input[type=file]').setInputFiles(saved);
  await sec.locator('.kit-bk-confirm').waitFor();
  const facts = await sec.locator('.kit-bk-facts').innerText();
  assert.match(facts, /Idioma: Español/);
  assert.match(facts, /Novetats vistes fins a la \d+\.\d+\.\d+/);
  const reloaded = page.waitForEvent('load');
  await sec.locator('.kit-bk-yes').click();
  await reloaded;
  await page.locator('#day .card').first().waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.lang), 'es', 'the language is back');
  assert.equal(await stored(page, 'newsSeen'), latest, 'the news seen are back');
  assert.equal(await page.locator('.news-card').count(), 0, 'so no old news shows as new');
});

// ---------- secrets (kit/secrets.js) ----------
const taps = async (page, n) => { for (let i = 0; i < n; i++) await page.locator('#heroMascot').click({ delay: 10 }); };
await test('secrets: five taps on Gus, a secret line on top of his own poke lines; the party by Konami code or a long press on the version', {}, async (page) => {
  await open(page);
  await taps(page, 4);
  assert.ok(LINES.poke.ca.includes(await text(page, '#bubble')), 'four taps: still his own poke line');
  await taps(page, 1);
  await page.waitForFunction((pool) => pool.includes(document.getElementById('bubble').textContent), LINES.secret.ca, { timeout: 2000 });
  assert.ok(await page.evaluate(() => /kit-(spin|jump)/.test(document.getElementById('heroMascot').className)), 'a silly move');
  for (const k of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) await page.keyboard.press(k);
  await page.locator('.kit-party img').first().waitFor({ state: 'attached', timeout: 2000 });
  assert.ok(await page.locator('.kit-party img').first().evaluate((i) => decodeURIComponent(i.src).includes('kit-costume-christmas')), 'Gus rains down dressed as today');
  assert.equal(await page.locator('.kit-party').evaluate((e) => getComputedStyle(e).pointerEvents), 'none', 'the party never takes a tap');
  assert.equal(await text(page, '#date'), 'Dimecres, 2 de desembre', 'the code\'s arrows leave the day where it was');
  await page.locator('.kit-party').waitFor({ state: 'detached', timeout: 8000 });
  const v = page.locator('.kit-ver-name');
  await v.scrollIntoViewIfNeeded();
  const b = await v.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down(); await page.waitForTimeout(850); await page.mouse.up();
  await page.locator('.kit-party').waitFor({ state: 'attached', timeout: 1000 });
});
await test('secrets: nothing fires while the app is busy; with reduced motion Gus only glows', { motion: 'reduce' }, async (page) => {
  await open(page);
  await page.evaluate(() => App.busy(true, 'test'));
  await taps(page, 5);
  await page.waitForTimeout(300);
  assert.ok(LINES.poke.ca.includes(await text(page, '#bubble')), 'busy: no secret');
  for (const k of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']) await page.keyboard.press(k);
  await page.waitForTimeout(300);
  assert.equal(await page.locator('.kit-party').count(), 0, 'busy: no party');
  await page.evaluate(() => App.busy(false, 'test'));
  await page.waitForTimeout(2100); // the five taps must be quick: start again
  await taps(page, 5);
  await page.waitForFunction((pool) => pool.includes(document.getElementById('bubble').textContent), LINES.secret.ca, { timeout: 2000 });
  assert.ok(await page.locator('#heroMascot').evaluate((e) => e.classList.contains('kit-glow') && getComputedStyle(e).filter.includes('drop-shadow')), 'a glow instead of a move');
});

// ---------- updates and offline (a real service worker) ----------
await test('updates: no reload on first install, waits while busy, reloads once, works offline', { sw: true, locale: 'en-GB' }, async (page, ctx) => {
  bumped = false;
  await open(page);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 8000 });
  await page.evaluate(() => { window.__same = 1; });
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(() => window.__same), 1, 'the first install does not reload the page');
  assert.deepEqual(await page.evaluate(async () => (await caches.keys()).filter((k) => !k.endsWith('-speech'))), [`${ID}-${VERSION}`], 'the cache is named after the version');
  const months = JSON.parse(readFileSync(join(ROOT, 'data/index.json'), 'utf8')).months;
  const cached = await page.evaluate((c) => caches.open(c).then((x) => x.keys()).then((k) => k.map((r) => new URL(r.url).pathname)), `${ID}-${VERSION}`);
  for (const m of months) assert.ok(cached.includes(`/data/${m}.json`), `the install caches data/${m}.json`);
  bumped = true; // a new release is out
  await page.evaluate(() => { App.busy(true); document.dispatchEvent(new Event('visibilitychange')); }); // the app comes back to the screen
  await page.waitForFunction((v) => navigator.serviceWorker.controller && caches.keys().then((k) => k.includes(v)), `${ID}-${VERSION}-next`, { timeout: 8000, polling: 200 });
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => window.__same), 1, 'no reload while the app is busy');
  const reloaded = page.waitForEvent('load', { timeout: 5000 });
  await page.evaluate(() => App.busy(false));
  await reloaded;
  await page.locator('#day .card').first().waitFor();
  assert.equal(await page.evaluate(() => window.__same), undefined, 'reloaded once the app was free');
  assert.deepEqual(await page.evaluate(async () => (await caches.keys()).filter((k) => !k.endsWith('-speech'))), [`${ID}-${VERSION}-next`], 'the old cache is gone');
  bumped = false;
  await ctx.setOffline(true);
  await page.reload();
  await page.locator('.lunch .dishes li').first().waitFor();
  assert.equal(await text(page, '#date'), 'Wednesday 2 December', 'offline, the app and the menu load from the cache');
  await page.locator('#next').click();
  await dateIs(page, 'Thursday 3 December');
  await page.goto(`${URL_}#/news`);
  await page.locator('.news li').first().waitFor();
  await ctx.setOffline(false);
});

await browser.close();
await server.close();
console.log(`test-browser: ${passed} passed${failed ? `, ${failed} FAILED` : ''}`);
if (failed) process.exit(1);
