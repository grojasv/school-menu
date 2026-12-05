// The app on emulated phones (Google Chrome through playwright-core): node scripts/test-phone.mjs   (part of npm test)
//   node scripts/test-phone.mjs --live https://grojasv.github.io/school-menu/   a smoke check of the live site instead
// As close to a phone as Chrome gets without one: an iPhone (Safari's iOS user agent, 390×844 and 375×667, touch, DPR 3)
// and Android phones (Chrome's Android user agent, 360×640, the smallest supported screen, and 412×915, touch); landscape turns
// each one (640×360 for the smallest). Only taps and real touch swipes (CDP touch events):
// no mouse, no hover, no keyboard. Covers every screen by touch (the day, the arrows, a swipe, the languages, Gus, share,
// What's new, the changelog, More and Your data), the install help each platform gets (and the Android prompt), safe-area
// padding with viewport-fit=cover (insets simulated through CDP), the app installed (display-mode: standalone, simulated
// in JavaScript: Chrome cannot emulate it), the update flow and offline with a real service worker, landscape in the
// browser, and text that is not cut off with the phone's text size raised (text-size-adjust 130 %, as Android's font
// scaling does). What only a real phone can confirm is in docs/PHONE-CHECK.md. Any page error fails the test.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve, ROOT } from './serve.mjs';

let chromium;
try { ({ chromium } = await import('playwright-core')); } catch { console.error('playwright-core is missing: run `npm install` first'); process.exit(1); }

const appSrc = readFileSync(join(ROOT, 'app.js'), 'utf8');
const ID = appSrc.match(/const ID = '([^']+)'/)[1];
const VERSION = appSrc.match(/const VERSION = '([^']+)'/)[1];
const KIT = readFileSync(join(ROOT, 'kit/VERSION'), 'utf8').trim();
const IOS_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const PHONES = [
  { name: 'iPhone 390×844', ios: true, userAgent: IOS_UA, viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, insets: { top: 47, bottom: 34, left: 0, right: 0 } },
  { name: 'iPhone SE 375×667', ios: true, userAgent: IOS_UA, viewport: { width: 375, height: 667 }, deviceScaleFactor: 3, insets: { top: 20, bottom: 0, left: 0, right: 0 } },
  { name: 'Android 360×640', ios: false, userAgent: ANDROID_UA, viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, insets: { top: 24, bottom: 0, left: 0, right: 0 } },
  { name: 'Android 412×915', ios: false, userAgent: ANDROID_UA, viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, insets: { top: 24, bottom: 24, left: 0, right: 0 } },
];
const live = process.argv.includes('--live') ? process.argv[process.argv.indexOf('--live') + 1] : null;

let bumped = false; // the update test serves a newer sw.js
const server = live ? null : await serve({ rewrite: (file, body) => (bumped && file === '/sw.js' ? body.toString().replace(/const CACHE = '([^']+)'/, "const CACHE = '$1-next'") : body) });
const URL_ = live || server.url;
const browser = await chromium.launch({ channel: 'chrome' });
const DAY = '2026-12-02T10:00:00+01:00'; // a Wednesday with a school lunch and a dinner idea

let passed = 0, failed = 0;
async function test(name, phone, { sw = false, standalone = false, date = DAY, locale = 'ca-ES' } = {}, fn) {
  const ctx = await browser.newContext({ viewport: phone.viewport, deviceScaleFactor: phone.deviceScaleFactor, isMobile: true, hasTouch: true, userAgent: phone.userAgent,
    locale, serviceWorkers: sw ? 'allow' : 'block' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  if (date) await page.clock.setFixedTime(new Date(date));
  await page.addInitScript(([id, ios, alone]) => {
    if (!sessionStorage.getItem('test.init')) { sessionStorage.setItem('test.init', '1'); sessionStorage.setItem(`${id}.intro`, '1'); }
    navigator.share = async (d) => { window.__shared = d; }; // both phones have a share sheet
    if (alone) { // the app installed on the home screen
      const mm = window.matchMedia.bind(window);
      const fake = (q) => ({ matches: true, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false });
      window.matchMedia = (q) => (/display-mode:\s*standalone/.test(q) ? fake(q) : mm(q));
      if (ios) Object.defineProperty(navigator, 'standalone', { value: true });
    }
  }, [ID, phone.ios, standalone]);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: phone.insets });
  try {
    await fn(page, { ctx, cdp });
    assert.deepEqual(errors, [], 'page errors');
    passed++;
  } catch (e) { failed++; console.error(`✗ ${name} (${phone.name})\n  ${e.message.split('\n').slice(0, 10).join('\n  ')}`); }
  await ctx.close();
}

// ---------- helpers ----------
const text = async (page, sel) => (await page.locator(sel).innerText()).trim();
async function open(page, url = URL_) {
  await page.goto(url);
  await page.locator('#day .card').first().waitFor();
}
const dateIs = (page, s) => page.waitForFunction((x) => document.getElementById('date')?.textContent === x, s, { timeout: 3000 });
// A real finger: touchStart, six quick moves, touchEnd at once, lifted at full speed as people do. That leaves Chrome a
// fling, and Chrome treats a tap that stops a fling as no click (seen on GitHub's Linux runner): the app must not let a
// day swipe start one (today.js), so the arrows answer the next tap. The app only reads how far the finger went.
async function swipe(cdp, from, to, y = 420) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from, y }] });
  for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from + ((to - from) * i) / 6, y }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function fits(page, selectors, where) { // nothing wider than the screen, nothing cut by its own box
  const bad = await page.evaluate((sels) => {
    const out = [], W = innerWidth;
    if (document.documentElement.scrollWidth > W + 1) out.push(`page is ${document.documentElement.scrollWidth}px wide, screen ${W}px`);
    for (const sel of sels) {
      const all = document.querySelectorAll(sel);
      if (!all.length) out.push(`${sel} is missing`);
      for (const e of all) {
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height) continue;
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
const arrowsOnScreen = (page) => page.evaluate(() => ['prev', 'next'].every((id) => { const b = document.getElementById(id).getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth; }));
const MAIN = ['.top', '.brand', '.langs button', '.daybar', '.arrow', '.date', '.bubble', '.lunch .dishes li', '.dinner .dishes li', '.source', '#shareBtn', '#readBtn', '#muteBtn', '.foot .ver'];

if (live) {
  // ---------- the live site: loads, no errors, the service worker runs the new version, the kit is there ----------
  for (const phone of [PHONES[0], PHONES[3]]) {
    await test('live: loads, no errors, the new cache controls the page, the kit is present', phone, { sw: true, date: null }, async (page) => {
      await page.goto(URL_);
      await page.locator('#day .card').first().waitFor({ timeout: 15000 });
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 });
      const s = await page.evaluate(() => ({ caches: caches.keys(), kit: window.Kit?.VERSION, foot: document.querySelector('.kit-ver-name')?.textContent }));
      s.caches = await page.evaluate(() => caches.keys());
      assert.ok(s.caches.includes(`${ID}-${VERSION}`), `cache ${ID}-${VERSION} (has ${s.caches})`);
      assert.equal(s.kit, KIT, 'the kit runs');
      assert.equal(s.foot, `School Menu v${VERSION}`);
      await page.reload();
      await page.locator('#day .card').first().waitFor();
      assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller), 'still controlled after a reload');
    });
  }
} else {
  for (const phone of PHONES) {
    // ---------- every main screen by touch ----------
    await test('touch only: day arrows, a swipe, languages, Gus, share, What\'s new, changelog, More', phone, {}, async (page, { cdp }) => {
      await open(page);
      assert.equal(await page.evaluate(() => matchMedia('(pointer: coarse)').matches), true, 'a touch screen');
      await fits(page, MAIN, 'the day');
      assert.ok(await arrowsOnScreen(page), 'the arrows are on screen');
      await page.locator('#next').tap();
      await dateIs(page, 'dijous, 3 de desembre');
      await swipe(cdp, 300, 80); // to the left: the next day
      await dateIs(page, 'divendres, 4 de desembre');
      await swipe(cdp, 80, 320); // to the right: back
      await dateIs(page, 'dijous, 3 de desembre');
      await page.locator('#prev').tap();
      await dateIs(page, 'dimecres, 2 de desembre');
      await page.locator('.langs [data-lang=en]').tap();
      assert.match(await text(page, '.lunch h2'), /For lunch/);
      await page.locator('#muteBtn').tap();
      assert.ok(await page.locator('#readBtn').isDisabled(), 'muted by a tap');
      await page.locator('#muteBtn').tap();
      assert.ok(await page.locator('#readBtn').isEnabled(), 'sound on again');
      await page.locator('#heroMascot').tap();
      assert.equal(await page.locator('#heroMascot svg').getAttribute('class').then((c) => /pose-cheer/.test(c)), true, 'Gus cheers on a tap');
      await page.locator('#shareBtn').tap(); // the card's preview, then Share from a second tap
      await page.locator('.kit-sh-img').waitFor();
      await fits(page, ['.kit-sheet', '.kit-sh-img', '.kit-sh-share', '.kit-sh-save'], 'share card');
      await page.locator('.kit-sh-share:not([disabled])').tap();
      assert.match((await page.waitForFunction(() => window.__shared).then((h) => h.jsonValue())).text, /Wednesday 2 December/, 'the share sheet gets the day');
      // Shared as a file (the sheet closes), or as text where the browser cannot share files (it stays: close it)
      if (await page.locator('dialog.kit-sheet').count()) await page.locator('.kit-sheet-x').tap().catch(() => {});
      await page.locator('dialog.kit-sheet').waitFor({ state: 'detached' });
      await page.locator('.foot .kit-news-link').tap();
      await page.locator('.news li').first().waitFor();
      await fits(page, ['.back', '.news li', '.news p', '.foot .ver'], 'What\'s new');
      await page.locator('a[href="#/changelog"]').tap();
      await page.locator('#clog h3').first().waitFor();
      await fits(page, ['#clog', '#clog li'], 'changelog');
      await page.locator('.back').tap();
      await page.locator('.news li').first().waitFor();
      await page.locator('.back').tap();
      await page.locator('#day .card').first().waitFor();
      await page.locator('.foot .kit-more-btn').tap();
      await page.locator('.kit-more-backup .kit-bk-export').waitFor();
      await fits(page, ['.kit-sheet', '.kit-sheet-head h2', '.kit-bk-hint', '.kit-row .kit-btn'], 'More');
      await page.locator('.kit-sheet-x').tap();
      await page.locator('dialog.kit-sheet').waitFor({ state: 'detached' });
    });

    await test('swipe then tap: after a full-speed swipe, an arrow or the share button tapped 200 ms later still works', phone, {}, async (page, { cdp }) => {
      await open(page);
      // left to the next day, ‹ back; right to the day before, › back. A dropped tap leaves the swiped-to day.
      for (const [from, to, arrow, swiped] of [[300, 60, '#prev', 'dijous, 3 de desembre'], [60, 330, '#next', 'dimarts, 1 de desembre']]) {
        await swipe(cdp, from, to);
        await page.waitForTimeout(200);
        assert.equal(await page.locator('#date').textContent(), swiped, 'the swipe moved a day');
        await page.locator(arrow).tap();
        await page.waitForTimeout(900);
        assert.equal(await page.locator('#date').textContent(), 'dimecres, 2 de desembre', `the swipe moved a day and the ${arrow} tap 200 ms later moved it back`);
      }
      // Any other control too: no fling is left to eat its tap.
      await swipe(cdp, 300, 60);
      await page.waitForTimeout(200);
      await page.locator('#shareBtn').tap();
      await page.locator('dialog.kit-sheet .kit-sh-img').waitFor({ timeout: 3000 }).catch(() => assert.fail('the share tap 200 ms after a swipe did nothing'));
    });

    // ---------- install help, safe areas, installed ----------
    await test('install: the help this phone gets, and the safe areas', phone, {}, async (page) => {
      await open(page);
      await page.locator('#installBtn').tap();
      await page.locator('#installHelp').waitFor();
      assert.match(await text(page, '#installHelp'), phone.ios ? /A l’iPhone: toca Compartir/ : /menú del navegador/, 'the right help');
      const pad = await page.evaluate(() => ({ top: parseFloat(getComputedStyle(document.querySelector('.top')).paddingTop), body: parseFloat(getComputedStyle(document.body).paddingBottom) }));
      assert.ok(pad.top >= phone.insets.top + 5, `the top bar clears the notch (${pad.top}px)`);
      assert.ok(pad.body >= phone.insets.bottom + 14, `the page clears the home bar (${pad.body}px)`);
      await page.locator('.foot .kit-more-btn').tap();
      const sheet = await page.locator('dialog.kit-sheet').evaluate((e) => parseFloat(getComputedStyle(e).paddingBottom));
      assert.ok(sheet >= phone.insets.bottom, `the More sheet clears the home bar (${sheet}px)`);
      if (!phone.ios) { // Chrome on Android offers its own prompt: the button uses it
        await page.locator('.kit-sheet-x').tap();
        await page.evaluate(() => {
          const e = new Event('beforeinstallprompt', { cancelable: true });
          e.prompt = () => { window.__prompted = true; }; e.userChoice = Promise.resolve({ outcome: 'accepted' });
          window.dispatchEvent(e);
        });
        await page.locator('#installBtn').tap();
        await page.waitForFunction(() => window.__prompted === true, null, { timeout: 2000 });
      }
    });
    await test('installed (standalone): no install button, everything else works', phone, { standalone: true }, async (page) => {
      await open(page);
      assert.equal(await page.locator('#installBtn').count(), 0, 'no install button in the installed app');
      await page.locator('#next').tap();
      await dateIs(page, 'dijous, 3 de desembre');
      await fits(page, MAIN, 'installed');
    });

    // ---------- landscape, and a bigger text size ----------
    await test('landscape in the browser, then back to portrait', phone, {}, async (page, { cdp }) => {
      await open(page);
      await page.setViewportSize({ width: phone.viewport.height, height: phone.viewport.width });
      // turned with the camera on the left: a safe area on that side only
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: phone.insets.bottom ? 21 : 0, left: phone.insets.top, right: 0 } });
      await page.waitForTimeout(200);
      await fits(page, MAIN, 'landscape');
      assert.ok(await arrowsOnScreen(page), 'the arrows stay on screen in landscape');
      // The day bar's background spans the whole screen (its content stays in the column), also once scrolled under it.
      await page.evaluate(() => scrollTo(0, 200));
      const bar = await page.evaluate(() => { const el = document.querySelector('.daybar'), r = el.getBoundingClientRect(), b = getComputedStyle(el, '::before');
        return { left: r.left + parseFloat(b.left), right: r.right - parseFloat(b.right), top: r.top, bg: b.backgroundColor, W: innerWidth }; });
      assert.ok(bar.left <= 0 && bar.right >= bar.W && bar.bg !== 'rgba(0, 0, 0, 0)', `the day bar spans the screen (${JSON.stringify(bar)})`);
      await page.evaluate(() => scrollTo(0, 0));
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: phone.insets });
      await page.locator('#next').tap();
      await dateIs(page, 'dijous, 3 de desembre');
      await page.setViewportSize(phone.viewport);
      await page.waitForTimeout(900); // the new day has bounced in
      await fits(page, MAIN, 'portrait again');
    });
    await test('text size raised to 130 %: nothing cut off', phone, {}, async (page) => {
      await open(page);
      await page.addStyleTag({ content: 'html { -webkit-text-size-adjust: 130% !important; text-size-adjust: 130% !important; }' });
      const size = await page.locator('.lunch .dishes .name').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
      assert.ok(size >= 20, `the text grew (${size}px)`);
      await fits(page, MAIN, 'the day, big text');
      assert.ok(await arrowsOnScreen(page), 'the arrows stay on screen');
      await page.locator('.langs [data-lang=es]').tap();
      await fits(page, MAIN, 'the day, big text, ES');
      await page.locator('.foot .kit-more-btn').tap();
      await fits(page, ['.kit-sheet', '.kit-bk-hint', '.kit-row .kit-btn'], 'More, big text');
    });
  }

  // ---------- updates and offline, on one phone of each kind ----------
  for (const phone of [PHONES[0], PHONES[3]]) {
    await test('update flow and offline with a real service worker', phone, { sw: true }, async (page, { ctx }) => {
      bumped = false;
      await open(page);
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 8000 });
      assert.deepEqual(await page.evaluate(async () => (await caches.keys()).filter((k) => !k.endsWith('-speech'))), [`${ID}-${VERSION}`]);
      await page.evaluate(() => { window.__same = 1; });
      bumped = true;
      const reloaded = page.waitForEvent('load', { timeout: 8000 });
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); // back from the background
      await reloaded;
      await page.locator('#day .card').first().waitFor();
      assert.equal(await page.evaluate(() => window.__same), undefined, 'the new version reloaded the page once');
      assert.deepEqual(await page.evaluate(async () => (await caches.keys()).filter((k) => !k.endsWith('-speech'))), [`${ID}-${VERSION}-next`]);
      bumped = false;
      await ctx.setOffline(true);
      await page.reload();
      await page.locator('.lunch .dishes li').first().waitFor();
      await page.locator('#next').tap();
      await dateIs(page, 'dijous, 3 de desembre');
      await ctx.setOffline(false);
    });
  }
}

await browser.close();
await server?.close();
console.log(`test-phone${live ? ` (live ${live})` : ''}: ${passed} passed${failed ? `, ${failed} FAILED` : ''}`);
if (failed) process.exit(1);
