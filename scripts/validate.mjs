#!/usr/bin/env node
// Checks the menu data, the strings, the version and the shell: node scripts/validate.mjs (part of npm test)
// - the menu: every data/YYYY-MM.json in data/index.json (validateAll, also run by build-month.mjs): weekdays, statuses,
//   course roles, three languages on every dish, allergens 1-14, the source PDF
// - every { ca } object in data/ has es and en; every { ca, es, en } string in the app's scripts is complete
// - data/lines.json: spoken-line rules (12 words at most, no emoji, symbols or digits, same pools in every language)
// - data/news.json: well formed, versions that exist in CHANGELOG.md
// - one version in app.js, CHANGELOG.md and the service worker's cache name; one id for storage, intro and cache
// - every file in the service worker's SHELL exists, and every file index.html loads is in SHELL
// - index.html has the tags in the RV Labs conventions, the manifest is complete, icons/og.png is 1200 × 630, and the icons are the
//   ones kit/tools/icons.mjs makes
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkIcons } from '../kit/tools/icons.mjs';
import { langProblems } from '../kit/tools/langs.mjs';
import { bubbleProblems } from '../kit/tools/bubble.mjs';

const STATUSES = ['school', 'holiday', 'no-classes'];
const ROLES = ['first', 'second', 'side', 'dessert', 'bread'];
const LANGS = ['ca', 'es', 'en'];

export function validateAll(root) {
  const errors = [];
  const err = (m) => errors.push(m);
  const read = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));

  const canonical = read('data/variants.json');
  const ids = canonical.map((v) => v.id);
  if (new Set(ids).size !== ids.length) err('variants.json: duplicate ids');
  for (const v of canonical) {
    if (!/^[a-z0-9-]+$/.test(v.id)) err(`variants.json: bad id "${v.id}"`);
    for (const l of LANGS) if (!v.name?.[l]) err(`variants.json ${v.id}: missing name.${l}`);
  }

  const { months } = read('data/index.json');
  if (!Array.isArray(months) || !months.length) err('index.json: no months');
  if ([...months].sort().join() !== months.join()) err('index.json: months not sorted');

  const text = (t, where) => {
    for (const l of LANGS) if (typeof t?.[l] !== 'string' || !t[l].trim()) err(`${where}: missing text.${l}`);
  };
  const item = (c, where) => {
    text(c.text, where);
    if (c.note) text(c.note, `${where} note`);
    if (!c.emoji) err(`${where}: missing emoji`);
    if (!Array.isArray(c.allergens) || c.allergens.some((a) => !Number.isInteger(a) || a < 1 || a > 14)) {
      err(`${where}: allergens must be integers 1–14`);
    }
  };

  for (const m of months) {
    const file = `data/${m}.json`;
    if (!existsSync(join(root, file))) { err(`${file}: listed in index.json but missing`); continue; }
    const data = read(file);
    if (data.month !== m) err(`${file}: month is "${data.month}"`);
    if (!/^https:\/\/www\.cide\.es\/.+\.pdf$/i.test(data.source?.url || '')) err(`${file}: source.url is not a cide.es PDF`);
    if (!/^[0-9a-f]{64}$/.test(data.source?.sha256 || '')) err(`${file}: source.sha256 missing`);

    const variantIds = Object.keys(data.variants || {});
    for (const id of ids) if (!variantIds.includes(id)) err(`${file}: variant "${id}" missing`);
    for (const id of variantIds) if (!ids.includes(id)) err(`${file}: unknown variant "${id}"`);

    const generalDates = Object.keys(data.variants?.general?.days || {}).sort().join();
    const [y, mo] = m.split('-').map(Number);
    const weekdays = [];
    for (let d = 1; d <= new Date(Date.UTC(y, mo, 0)).getUTCDate(); d++) {
      const wd = new Date(Date.UTC(y, mo - 1, d)).getUTCDay();
      if (wd > 0 && wd < 6) weekdays.push(`${m}-${String(d).padStart(2, '0')}`);
    }
    const firstDay = generalDates.split(',')[0];
    const lastDay = generalDates.split(',').at(-1);
    const gaps = weekdays.filter((d) => d > firstDay && d < lastDay && !generalDates.includes(d));
    if (gaps.length) err(`${file}: weekdays missing inside the month: ${gaps.join(', ')}`);

    for (const [id, v] of Object.entries(data.variants || {})) {
      const dates = Object.keys(v.days).sort();
      if (dates.join() !== generalDates) err(`${file} ${id}: days differ from general`);
      for (const date of dates) {
        const where = `${file} ${id} ${date}`;
        if (!date.startsWith(`${m}-`) || !weekdays.includes(date)) err(`${where}: not a weekday of ${m}`);
        const d = v.days[date];
        if (!STATUSES.includes(d.status)) err(`${where}: bad status "${d.status}"`);
        if (d.status === 'school' && !d.courses.some((c) => c.role === 'first')) err(`${where}: school day without a first course`);
        if (d.status !== 'school' && d.courses.length) err(`${where}: ${d.status} day with courses`);
        const roles = d.courses.map((c) => c.role);
        if (roles.some((r) => !ROLES.includes(r)) || new Set(roles).size !== roles.length
          || roles.join() !== ROLES.filter((r) => roles.includes(r)).join()) err(`${where}: bad course roles [${roles}]`);
        d.courses.forEach((c) => item(c, `${where} ${c.role}`));
        if (d.dinner !== null) {
          if (!d.dinner?.items?.length) err(`${where}: dinner must be null or have items`);
          else d.dinner.items.forEach((c, i) => item(c, `${where} dinner[${i}]`));
          if (typeof d.dinner?.fromGeneral !== 'boolean') err(`${where}: dinner.fromGeneral missing`);
        }
      }
    }
  }
  return errors;
}

// ---------- the app: strings, lines, news, version, shell, tags (the RV Labs skeleton's checks) ----------
export function validateApp(root) {
  const errors = [];
  const err = (m) => errors.push(m);
  const read = (f) => readFileSync(join(root, f), 'utf8');
  const json = (f) => JSON.parse(read(f));
  const words = (s) => s.trim().split(/\s+/).length;
  const tri = (o, where) => { for (const l of LANGS) if (!o || typeof o[l] !== 'string' || !o[l].trim()) err(`${where}: missing ${l}`); };

  // every { ca } object in data/ has es and en (the month files are checked dish by dish in validateAll)
  const dataFiles = readdirSync(join(root, 'data')).filter((f) => f.endsWith('.json'));
  function walk(v, where) {
    if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${where}[${i}]`));
    else if (v && typeof v === 'object') {
      if ('ca' in v) for (const l of LANGS) if (!(l in v)) err(`${where}: has ca but no ${l}`);
      for (const [k, x] of Object.entries(v)) walk(x, `${where}.${k}`);
    }
  }
  for (const f of dataFiles) walk(json(`data/${f}`), f);

  // spoken lines: the mascot's bubble. Short and plain, the same pools in every language.
  const lines = json('data/lines.json');
  const SYMBOL = /[%°#@&*/<>=+~|\\]|\d/;
  const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const [key, pool] of Object.entries(lines)) {
    for (const l of LANGS) {
      if (!Array.isArray(pool[l]) || !pool[l].length) { err(`lines ${key}: no ${l} lines`); continue; }
      if (pool[l].length !== pool.ca.length) err(`lines ${key}: ${l} has ${pool[l].length} lines, ca has ${pool.ca.length}`);
      pool[l].forEach((s, i) => {
        if (words(s) > 12) err(`lines ${key}.${l}: over 12 words: ${s}`);
        if (/\p{Extended_Pictographic}/u.test(s)) err(`lines ${key}.${l}: emoji: ${s}`);
        if (SYMBOL.test(s.replace(/\{\w+\}/g, ''))) err(`lines ${key}.${l}: symbol or digit: ${s}`);
        if (holes(s) !== holes(pool.ca[i] || '')) err(`lines ${key}.${l}[${i}]: placeholders differ from ca`);
      });
    }
  }
  // every line key the app uses has a pool (menu.js mood(), today.js)
  const used = new Set([...read('menu.js').matchAll(/line: '(\w+)'/g), ...read('today.js').matchAll(/line: '(\w+)'|say\('(\w+)'/g)].map((m) => m[1] || m[2]));
  for (const k of used) if (!lines[k]) err(`data/lines.json: no "${k}" pool (used by the app)`);

  // the version, the id and the changelog
  const app = read('app.js'), sw = read('sw.js'), html = read('index.html'), changelog = read('CHANGELOG.md');
  const VERSION = app.match(/const VERSION = '([^']+)'/)?.[1];
  const ID = app.match(/const ID = '([^']+)'/)?.[1];
  const STORE = app.match(/const STORE = '([^']+)'/)?.[1];
  const releases = [...changelog.matchAll(/^## \[(\d+\.\d+\.\d+)\] - (\d{4}-\d{2}-\d{2})$/gm)].map((m) => m[1]);
  const CACHE = sw.match(/const CACHE = '([^']+)'/)?.[1];
  if (!/^\d+\.\d+\.\d+$/.test(VERSION || '')) err(`app.js: VERSION ${VERSION} is not x.y.z`);
  if (releases[0] !== VERSION) err(`app.js VERSION ${VERSION} != newest CHANGELOG.md entry ${releases[0]} (heading: ## [x.y.z] - YYYY-MM-DD)`);
  if (CACHE !== `${ID}-${VERSION}`) err(`sw.js CACHE ${CACHE} != ${ID}-${VERSION}`);
  if (STORE !== ID) err(`app.js STORE ${STORE} != ID ${ID}`);
  if (json('package.json').name !== ID) err(`package.json name != app.js ID ${ID}`);
  if (!html.includes(`<script src="kit/intro.js" data-id="${ID}"></script>`)) err(`index.html: the intro must be decided by kit/intro.js with data-id="${ID}" (key '${ID}.intro')`);

  // player-facing news
  const news = json('data/news.json');
  news.forEach((n, i) => {
    const w = `news ${n.id}`;
    if (!Number.isInteger(n.id) || (i && n.id >= news[i - 1].id)) err(`${w}: ids must be whole numbers, newest (highest) first`);
    if (!releases.includes(n.version)) err(`${w}: version ${n.version} is not in CHANGELOG.md`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(n.date || '')) err(`${w}: date must be YYYY-MM-DD`);
    if (!n.emoji) err(`${w}: no emoji`);
    tri(n.text, `${w} text`);
  });

  // every { ca: …, es: …, en: … } in the scripts is complete (CA is this app's source language, so it comes first)
  const STR = String.raw`('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|\x60(?:[^\x60\\]|\\.)*\x60)`;
  const full = new RegExp(String.raw`\{\s*ca:\s*${STR},\s*es:\s*${STR},\s*en:\s*${STR}\s*\}`, 'g');
  for (const f of readdirSync(root).filter((x) => x.endsWith('.js'))) {
    const src = read(f);
    const opened = (src.match(/\{\s*ca:/g) || []).length, complete = [...src.matchAll(full)];
    if (opened !== complete.length) err(`${f}: ${opened - complete.length} string(s) without all of ca, es, en (in that order)`);
    for (const m of complete) if (m.slice(1).some((s) => s.length <= 2)) err(`${f}: empty translation near ${m[0].slice(0, 40)}`);
  }

  // the service worker's file list. The month files are cached by the install from data/index.json, not listed.
  const shell = JSON.parse(`[${sw.match(/const SHELL = \[([\s\S]*?)\];/)?.[1].replace(/'/g, '"') || ''}]`);
  for (const f of shell) if (f !== './' && !existsSync(join(root, f))) err(`sw.js SHELL: ${f} does not exist`);
  const loaded = [...html.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !/^https?:/.test(u));
  for (const f of loaded) if (!shell.includes(f) && !f.endsWith('og.png') && !f.endsWith('-512.png')) err(`index.html loads ${f}, which is not in sw.js SHELL`);
  for (const f of dataFiles) if (!/^\d{4}-\d{2}\.json$/.test(f) && !shell.includes(`data/${f}`)) err(`data/${f} is not in sw.js SHELL`);
  if (!/data\/index\.json[\s\S]*months/.test(sw)) err('sw.js: the install must cache the months listed in data/index.json');

  // index.html: browser-facing conventions
  const tag = (re, what) => { const m = html.match(re); if (!m) err(`index.html: no ${what}`); return m?.[1]; };
  if (/(?:src|href)="\//.test(html)) err('index.html: an absolute path (/…): use relative paths, the app lives under /<repo>/');
  tag(/<html lang="(es|ca|en)"/, '<html lang> set to the default language');
  tag(/name="viewport" content="[^"]*viewport-fit=cover/, 'viewport with viewport-fit=cover (safe areas)');
  const title = tag(/<title>([^<]+)<\/title>/, '<title>');
  if (title && !/^.+ · .+$/.test(title)) err(`index.html: <title> must be "Name · Mascot", is "${title}"`);
  const description = tag(/<meta name="description" content="([^"]{20,})">/, 'meta description (one sentence)');
  tag(/<meta name="theme-color" content="(#\w+)" media="\(prefers-color-scheme: light\)">/, 'light theme-color');
  tag(/<meta name="theme-color" content="(#\w+)" media="\(prefers-color-scheme: dark\)">/, 'dark theme-color');
  tag(/<link rel="icon" href="(icons\/icon\.svg)" type="image\/svg\+xml">/, 'SVG favicon icons/icon.svg');
  tag(/<link rel="icon" href="(icons\/[\w-]+\.png)" type="image\/png"/, 'PNG favicon fallback');
  tag(/<link rel="apple-touch-icon" href="([^"]+)">/, 'apple-touch-icon');
  tag(/<link rel="manifest" href="(manifest\.webmanifest)">/, 'manifest link');
  const ogUrl = tag(/<meta property="og:url" content="(https:\/\/[^"]+\/)">/, 'og:url');
  const appUrl = json('app.json').url; // the app's own address: https://menu.rvlabs.app/
  if (ogUrl && ogUrl !== appUrl) err(`index.html: og:url ${ogUrl} != app.json url ${appUrl}`);
  tag(/<meta property="og:type" content="(website)">/, 'og:type website');
  if (tag(/<meta property="og:title" content="([^"]+)">/, 'og:title') !== title) err('index.html: og:title must match <title>');
  tag(/<meta property="og:description" content="([^"]+)">/, 'og:description');
  const ogImage = tag(/<meta property="og:image" content="([^"]+)">/, 'og:image');
  if (ogImage && !ogImage.startsWith(`${ogUrl}icons/og.png`)) err(`index.html: og:image must be ${ogUrl}icons/og.png (absolute)`);
  tag(/<meta property="og:image:width" content="(1200)">/, 'og:image:width 1200');
  tag(/<meta property="og:image:height" content="(630)">/, 'og:image:height 630');
  tag(/<meta name="twitter:card" content="(summary_large_image)">/, 'twitter:card summary_large_image');
  const png = (f) => { const b = readFileSync(join(root, f)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  if (!existsSync(join(root, 'icons/og.png'))) err('icons/og.png is missing: npm run og');
  else if (png('icons/og.png').join('x') !== '1200x630') err(`icons/og.png is ${png('icons/og.png').join('x')}, not 1200x630`);

  // manifest
  const manifest = json('manifest.webmanifest');
  for (const k of ['name', 'short_name', 'description', 'start_url', 'scope', 'display', 'background_color', 'theme_color']) if (!manifest[k]) err(`manifest: no ${k}`);
  if (manifest.start_url !== './' || manifest.scope !== './') err('manifest: start_url and scope must be "./"');
  if (description && manifest.description !== description) err('manifest: description must match the meta description');
  for (const i of manifest.icons || []) if (!existsSync(join(root, i.src))) err(`manifest: ${i.src} does not exist`);
  if (!(manifest.icons || []).some((i) => i.purpose === 'maskable')) err('manifest: no maskable icon');
  for (const m of checkIcons(root)) err(m);

  // the language switch and the first open, and the speech bubble (kit 1.5, the skeleton's docs/CONVENTIONS.md § 4): the kit's;
  // the app sets only tokens
  const ownOf = (ext) => readdirSync(root).filter((x) => x.endsWith(ext) && x !== 'sw.js').map((x) => read(x)).join('\n');
  for (const m of langProblems({ html, js: ownOf('.js'), css: ownOf('.css') })) err(`language switch: ${m}`);
  for (const m of bubbleProblems({ html, js: ownOf('.js'), css: ownOf('.css') })) err(`speech bubble: ${m}`);
  if (!/class="[^"]*\bkit-bubble\b[^"]*"[^>]* data-tail="left"/.test(read('today.js'))) err('today.js: Gus\'s bubble must be the kit\'s: <p class="bubble kit-bubble" … data-tail="left">');

  return { errors, summary: `version ${VERSION}, ${Object.keys(lines).length} line pools, ${news.length} news, ${shell.length} shell files` };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const app = validateApp(root);
  const errors = [...validateAll(root), ...app.errors];
  if (errors.length) { errors.forEach((e) => console.error(`✖ ${e}`)); console.error(`\n${errors.length} problem(s)`); process.exit(1); }
  const { months } = JSON.parse(readFileSync(join(root, 'data/index.json'), 'utf8'));
  console.log(`validate: ok (menu ${months[0]} to ${months.at(-1)}; ${app.summary})`);
}
