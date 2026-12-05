// Tests for the pure logic: node scripts/test.mjs. No browser.
// menu.js (which day opens, the weekend rule, month edges, Gus's mood, the share text), build-month.mjs (the month
// build) and mascot.js are UMD or plain modules, so Node loads them as they are. Every rule change gets a test here.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { buildMonth } from './build-month.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const Menu = require(join(root, 'menu.js'));
const Mascot = require(join(root, 'mascot.js'));
const json = (f) => JSON.parse(readFileSync(join(root, f), 'utf8'));
const { months } = json('data/index.json');
const monthFiles = months.map((m) => json(`data/${m}.json`));
const days = Menu.collect(monthFiles);
const at = (key) => days[Menu.startPos(days, key)]?.key;

let failed = 0, count = 0;
function test(name, fn) {
  count++;
  try { fn(); } catch (e) { failed++; console.error(`✗ ${name}\n  ${e.message.split('\n').join('\n  ')}`); }
}

// ---------- dates ----------
test('todayKey: the date in Madrid, whatever the clock\'s zone, winter and summer', () => {
  assert.equal(Menu.todayKey(new Date('2026-12-01T22:59:00Z')), '2026-12-01');
  assert.equal(Menu.todayKey(new Date('2026-12-01T23:30:00Z')), '2026-12-02'); // already Wednesday in Madrid (UTC+1)
  assert.equal(Menu.todayKey(new Date('2026-06-30T22:30:00Z')), '2026-07-01'); // summer time (UTC+2)
});
test('daysBetween: whole days, also across the change to winter time', () => {
  assert.equal(Menu.daysBetween('2026-10-24', '2026-10-26'), 2);
  assert.equal(Menu.daysBetween('2026-12-02', '2026-12-01'), -1);
  assert.equal(Menu.daysBetween('2026-11-30', '2026-12-01'), 1);
});
test('isWeekend: Saturday and Sunday only', () => {
  assert.deepEqual(['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30'].map(Menu.isWeekend), [false, true, true, false]);
});

// ---------- which day opens ----------
test('collect: every day of every month, sorted, one entry per date', () => {
  assert.equal(days[0].key, '2026-10-01');
  assert.equal(days.at(-1).key, '2026-12-22');
  assert.ok(days.every((d, i) => !i || days[i - 1].key < d.key), 'sorted, no repeats');
  assert.equal(days.find((d) => d.key === '2026-12-01').source.url, monthFiles[2].source.url, 'each day keeps its month\'s PDF');
});
test('translations: the same Catalan dish reads the same in ES and EN on every loaded day', () => {
  const seen = new Map(), clash = [];
  for (const { key, day } of days) {
    for (const c of [...(day.courses || []), ...(day.dinner?.items || [])]) {
      const was = seen.get(c.text.ca);
      if (!was) seen.set(c.text.ca, { ...c.text, key });
      else for (const l of ['es', 'en']) if (was[l] !== c.text[l]) clash.push(`"${c.text.ca}" ${l}: "${was[l]}" (${was.key}) vs "${c.text[l]}" (${key})`);
    }
  }
  assert.deepEqual(clash, [], 'one translation per dish');
});
test('collect: a menu the data does not have falls back to the general menu', () => {
  assert.deepEqual(Menu.collect(monthFiles, 'nope').map((d) => d.key), days.map((d) => d.key));
});
test('opens on today when it has a menu', () => {
  assert.equal(at('2026-12-02'), '2026-12-02');
  assert.equal(at('2026-10-01'), '2026-10-01');
});
test('weekend rule: Saturday and Sunday open on Monday', () => {
  assert.equal(at('2026-11-28'), '2026-11-30');
  assert.equal(at('2026-11-29'), '2026-11-30');
});
test('month edges: a weekend at the end of a month opens on the next month\'s first school day', () => {
  assert.equal(at('2026-10-31'), '2026-11-02'); // Saturday 31 October → Monday 2 November
  assert.equal(at('2026-11-01'), '2026-11-02');
});
test('a holiday is a day too: Saturday 5 December opens on the holiday on Monday 7', () => {
  assert.equal(at('2026-12-05'), '2026-12-07');
  assert.equal(days[Menu.startPos(days, '2026-12-05')].day.status, 'holiday');
});
test('before the first loaded day: the first day; after the last: "not loaded yet"', () => {
  assert.equal(Menu.startPos(days, '2026-09-15'), 0);
  assert.equal(Menu.startPos(days, '2026-12-23'), days.length);
  assert.equal(Menu.startPos([], '2026-12-23'), 0);
});
test('missingMonth: the month after the last loaded day, across the new year; this month if that one is over', () => {
  assert.equal(Menu.missingMonth(days, '2026-12-23'), '2027-01-01');
  assert.equal(Menu.missingMonth(days, '2027-02-10'), '2027-02-01');
  assert.equal(Menu.missingMonth([], '2027-02-10'), '2027-02-01');
});
test('rel: today, tomorrow, yesterday, nothing further away', () => {
  assert.deepEqual(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map((k) => Menu.rel('2026-12-02', k)), ['yesterday', 'today', 'tomorrow', '']);
});

// ---------- what Gus says ----------
const entry = (key) => days.find((d) => d.key === key);
test('mood: today, ahead, past, and the menu not loaded yet', () => {
  assert.deepEqual(Menu.mood(entry('2026-12-02'), '2026-12-02'), { line: 'today', pose: 'idle' });
  assert.deepEqual(Menu.mood(entry('2026-12-04'), '2026-12-02'), { line: 'ahead', pose: 'idle' });
  assert.deepEqual(Menu.mood(entry('2026-12-01'), '2026-12-02'), { line: 'past', pose: 'idle' });
  assert.deepEqual(Menu.mood(undefined, '2026-12-23'), { line: 'missing', pose: 'think' });
});
test('mood: the weekend shows Monday with a weekend line; a Friday looking at Monday does not', () => {
  assert.deepEqual(Menu.mood(entry('2026-11-30'), '2026-11-28'), { line: 'weekend', pose: 'cheer' });
  assert.deepEqual(Menu.mood(entry('2026-11-30'), '2026-11-29'), { line: 'weekend', pose: 'cheer' });
  assert.equal(Menu.mood(entry('2026-11-30'), '2026-11-27').line, 'ahead');
  assert.equal(Menu.mood(entry('2026-12-01'), '2026-11-28').line, 'ahead', 'Tuesday is not "Monday"');
});
test('mood: a holiday and a day with no classes win over everything, with the sunglasses', () => {
  assert.deepEqual(Menu.mood(entry('2026-12-07'), '2026-12-05'), { line: 'holiday', pose: 'holiday' });
  assert.deepEqual(Menu.mood({ key: '2026-12-09', day: { status: 'no-classes', courses: [], dinner: null } }, '2026-12-09'), { line: 'noClasses', pose: 'holiday' });
});
test('every line and pose mood() gives exists', () => {
  const lines = json('data/lines.json');
  for (const today of ['2026-11-28', '2026-12-02', '2026-12-23']) {
    for (const e of [...days, undefined]) {
      const m = Menu.mood(e, today);
      assert.ok(lines[m.line], `no lines for ${m.line}`);
      assert.ok(Mascot.POSES.includes(m.pose), `no pose ${m.pose}`);
    }
  }
});

// ---------- share ----------
const t = (o) => o.en;
const labels = { holiday: 'Holiday, no school', noClasses: 'No classes', dinner: 'For dinner' };
test('shareText: heading, lunch with emoji, then the dinner idea', () => {
  const text = Menu.shareText(entry('2026-12-02').day, { head: '🍽️ School Menu · Wednesday 2 December', t, labels });
  assert.equal(text, ['🍽️ School Menu · Wednesday 2 December', '🫘 Lentil and vegetable stew', '🍗 Baked chicken sausages',
    '🥗 Lettuce, sweetcorn and green pepper salad', '🍎 Fruit', '', '🌙 For dinner:', '🥣 Minestrone soup with wholemeal pasta',
    '🍳 Plain omelette with cheese', '🍎 Fruit'].join('\n'));
});
test('shareText: a holiday says so, and has no dinner idea when the menu has none', () => {
  assert.equal(Menu.shareText(entry('2026-12-07').day, { head: 'H', t, labels }), 'H\nHoliday, no school');
});

// ---------- read aloud (the phone's voice, after Gus's recorded line) ----------
const read = { lunch: 'For lunch', dinner: 'And for dinner…', holiday: 'Holiday, no school', noClasses: 'No classes' };
test('readText: the day, the lunch, the dinner idea, one sentence each, no emoji', () => {
  assert.equal(Menu.readText(entry('2026-12-02').day, { date: 'Wednesday 2 December', t, labels: read }),
    'Wednesday 2 December. For lunch. Lentil and vegetable stew. Baked chicken sausages. Lettuce, sweetcorn and green pepper salad. Fruit. '
    + 'And for dinner. Minestrone soup with wholemeal pasta. Plain omelette with cheese. Fruit.');
});
test('readText: a holiday says so; the first letter of the day is a capital', () => {
  assert.equal(Menu.readText(entry('2026-12-07').day, { date: 'dilluns, 7 de desembre', t, labels: read }), 'Dilluns, 7 de desembre. Holiday, no school.');
});

// ---------- the month build (build-month.mjs) ----------
const canonical = json('data/variants.json').map((v) => v.id);
test('build: every data/src month rebuilds into exactly the data file the app loads', () => {
  for (const m of months) {
    const { data, warnings } = buildMonth(json(`data/src/${m}.json`), canonical);
    assert.deepEqual(data, json(`data/${m}.json`), `${m} differs: run node scripts/build-month.mjs data/src/${m}.json`);
    assert.deepEqual(warnings, [], `${m}: emoji warnings`);
  }
});
const dish = (ca, extra = {}) => ({ ca, es: `${ca} (es)`, en: `${ca} (en)`, ...extra });
const src = (general) => ({ month: '2027-01', source: { url: 'https://www.cide.es/x.pdf', sha256: '0'.repeat(64) }, general });
test('build: courses in order, emoji from the dish name, allergens sorted and unique, dinner kept', () => {
  const { data } = buildMonth(src({
    '2027-01-11': { lunch: { dessert: dish('Fruita'), first: dish('Cuinat de llenties amb verdures', { a: [9, 1, 1] }), second: dish('Lluç al forn', { emoji: '🐠' }) },
      dinner: [dish('Sopa de pasta')] },
  }), canonical);
  const d = data.variants.general.days['2027-01-11'];
  assert.equal(d.status, 'school');
  assert.deepEqual(d.courses.map((c) => [c.role, c.emoji]), [['first', '🫘'], ['second', '🐠'], ['dessert', '🍎']]);
  assert.deepEqual(d.courses[0].allergens, [1, 9]);
  assert.deepEqual(d.dinner, { items: [{ emoji: '🥣', text: { ca: 'Sopa de pasta', es: 'Sopa de pasta (es)', en: 'Sopa de pasta (en)' }, allergens: [] }], fromGeneral: false });
});
test('build: a holiday has no courses; a dish with no emoji keyword warns and gets a plate', () => {
  const { data, warnings } = buildMonth(src({ '2027-01-06': { status: 'holiday' }, '2027-01-07': { lunch: { first: dish('Plat misteriós') } } }), canonical);
  assert.deepEqual(data.variants.general.days['2027-01-06'], { status: 'holiday', courses: [], dinner: null });
  assert.equal(data.variants.general.days['2027-01-07'].courses[0].emoji, '🍽️');
  assert.equal(warnings.length, 1);
});
test('build: refuses a dish without all three languages, an unknown course and a variant not in variants.json', () => {
  assert.throws(() => buildMonth(src({ '2027-01-07': { lunch: { first: { ca: 'Arròs', es: 'Arroz' } } } }), canonical), /missing "en"/);
  assert.throws(() => buildMonth(src({ '2027-01-07': { lunch: { starter: dish('Arròs') } } }), canonical), /unknown course role/);
  assert.throws(() => buildMonth({ ...src({}), variants: { 'no-ou': { dinner: 'general', days: {} } } }, canonical), /don't match data\/variants\.json/);
});

// ---------- the mascot ----------
test('mascot: every pose draws, with the parts the app animates, and no text or external assets', () => {
  for (const pose of Mascot.POSES) {
    const svg = Mascot.svg(pose);
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
    for (const part of ['mascot-body', 'mascot-eyes', 'mascot-mouth', 'mascot-hat', 'mascot-arm']) assert.ok(svg.includes(part), `${pose}: no ${part}`);
    assert.ok(!/<text|<image|href=|<script|<style|url\(/.test(svg), `${pose}: text, a script, a style or an external asset`);
  }
  for (const pose of ['idle', 'cheer', 'holiday', 'think']) assert.ok(Mascot.POSES.includes(pose), `no ${pose} pose`);
  assert.ok(Mascot.svg('idle').includes('mascot-pupils'), 'idle has pupils that can follow a tap');
  assert.ok(!Mascot.head('cheer').includes('mascot-arm'), 'the head has no arms');
  assert.equal(Mascot.NAME, 'Gus');
});
test('mascot: an unknown pose falls back to idle', () => {
  assert.ok(Mascot.svg('nope').includes('pose-idle'));
  assert.ok(Mascot.head().includes('viewBox="6 18 188 188"'), 'the head is square');
});

if (failed) { console.error(`\n✗ ${failed} of ${count} tests failed`); process.exit(1); }
console.log(`test: ✓ ${count} tests`);
