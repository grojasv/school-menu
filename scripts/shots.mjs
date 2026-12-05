// Phone screenshots of the app for the README: node scripts/shots.mjs [outDir]
// Takes Gus's intro, a school day and a holiday at 390 × 844 (deviceScaleFactor 3), English UI, light theme, from this
// copy, with the clock fixed on days of the real data, then frames them into docs/phones.png. The single shots stay in
// outDir (default: a temporary folder) to look at.
import { chromium } from 'playwright-core';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { serve, ROOT } from './serve.mjs';
import { frame } from './frame.mjs';

const ID = readFileSync(join(ROOT, 'app.js'), 'utf8').match(/const ID = '([^']+)'/)[1];
const STORE = readFileSync(join(ROOT, 'app.js'), 'utf8').match(/const STORE = '([^']+)'/)[1]; // the storage prefix
const out = process.argv[2] || mkdtempSync(join(tmpdir(), `${ID}-shots-`));
const server = await serve();
const browser = await chromium.launch({ channel: 'chrome' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, locale: 'en-GB', colorScheme: 'light', hasTouch: true, isMobile: true, serviceWorkers: 'block', reducedMotion: 'no-preference' });
const page = await ctx.newPage();
await page.addInitScript((id) => { if (!localStorage.getItem(`${id}.lang`)) localStorage.setItem(`${id}.lang`, JSON.stringify('en')); }, STORE);
// A real phone has a status bar on top (env(safe-area-inset-top)); the frame's camera pill stands for it, so leave it room.
const shot = async (name) => { await page.addStyleTag({ content: '.top { padding-top: 40px !important; }' }); await page.screenshot({ path: join(out, `${name}.png`) }); };
const say = (text) => page.evaluate((s) => { document.getElementById('bubble').textContent = s; }, text);

await page.clock.setFixedTime(new Date('2026-12-02T10:00:00+01:00')); // a Wednesday with lunch and a dinner idea
await page.goto(`${server.url}?intro&season=none`); await page.waitForTimeout(1500); // Gus has landed and the name is in (his everyday chef hat, whatever the season)
await shot('1-intro');
await page.waitForTimeout(2200); // the intro is over and the cards have bounced in
await say('Enjoy your meal! This is today\'s school lunch.');
await shot('2-today');
await page.clock.setFixedTime(new Date('2026-12-07T10:00:00+01:00')); // Monday 7 December, a holiday
await page.reload(); await page.waitForTimeout(2600); // the confetti has fallen
await say('Day off! The pot rests and so do I.');
await shot('3-holiday');

await browser.close(); await server.close();
await frame(join(ROOT, 'docs', 'phones.png'), ['1-intro', '2-today', '3-holiday'].map((n) => ({ file: join(out, `${n}.png`) })));
console.log(`docs/phones.png (single shots in ${out})`);
