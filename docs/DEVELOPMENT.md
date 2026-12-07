# Development

The app is plain HTML, CSS and JavaScript, with no build step and no dependencies. The tooling needs Node 22+ and Google Chrome.
The project rules are in [CLAUDE.md](../CLAUDE.md), the plan and decisions in [SPEC.md](../SPEC.md). The shared RV Labs rules live in the
skeleton: [grojasv/rvlabs-skeleton](https://github.com/grojasv/rvlabs-skeleton) (`docs/CONVENTIONS.md`), and so does the shared kit (`docs/KIT.md`).

## Structure
- `app.json`: what the app is; the generated tags and the README header follow it (below).
- `kit/`: the RV Labs kit, vendored and never edited here (below).
- `index.html`, `style.css`: the shell and Gus's kitchen look (tokens on `:root`, light and dark; loaded after `kit/kit.css`). `kit/intro.js` in `<head>` decides the intro.
- `app.js`: the core as `window.App` (storage, languages, data, the mascot's lines, a tiny router) and the kit's wiring: footer, install, updates, What's new and the changelog, backup, costumes, secrets.
- `today.js`: the one screen: the day bar, Gus and his bubble, the lunch and dinner cards, share, keys and swipe.
- `menu.js`: the pure rules (which day opens, the weekend, month edges, Gus's mood, the share text). UMD, tested in Node.
- `fx.js`: effects only (what the intro shows, the day animations, confetti, eyes that follow a tap). Nothing here changes data.
- `mascot.js`: Gus as SVG, UMD, global `Mascot`.
- `data/lines.json`: Gus's lines. `data/news.json`: What's new. `data/variants.json`, `data/index.json`, `data/YYYY-MM.json`, `data/src/`: the menu (below).
- `sw.js`, `manifest.webmanifest`, `icons/`: the installable app.
- `scripts/`: the data pipeline, the checks and the image tools. `.github/workflows/watch-menu.yml`: the watcher. `.claude/commands/update-menu.md`: `/update-menu`.

## Run locally
```bash
npm install   # once: playwright-core (tests, images), pdf-lib and pdfjs-dist (the PDF split)
npm start     # http://localhost:8765/  (python3 -m http.server 8765 works too)
```
Add `?intro` to the URL to see the intro again, `?season=christmas` (birthday, newyear, santjordi, halloween, summer, none) to try a costume,
`?menu=<id>` to show another variant if the data has one.

## Tests
```bash
npm test                         # all of the below, must pass before every commit
node scripts/validate.mjs        # the menu data, strings in CA/ES/EN, Gus's lines, news, one version, the service worker list, index.html tags
node kit/tools/check.mjs         # kit/ is an untouched copy (every file matches kit/MANIFEST.json)
node kit/tools/app-json.mjs      # app.json is valid and every place that repeats it agrees (--write fixes them)
node kit/tools/speech.mjs --check  # every line of Gus's has its Spanish clip, and no clip is stale
node scripts/test.mjs            # menu.js, the month build (data/src rebuilds into data/ exactly) and the mascot
node scripts/test-speech.mjs     # the voice: clips play, the phone reads the rest, read it to me, mute, the voice picker
node scripts/test-browser.mjs    # real Chrome with a fixed clock: intro, languages, days, weekend, holiday, not loaded yet,
                                 # share, footer, What's new, costumes, backup round trip, secrets, updates, offline,
                                 # sizes 360×640, 390×844, 412×915, 640×360, 844×390 in light and dark,
                                 # text at 130 % on 360×640 and 160 % on 390×844
node scripts/test-phone.mjs      # emulated iPhone (390×844, 375×667) and Android (360×640, 412×915), touch only: every screen, a swipe then a tap, install help,
                                 # safe areas, installed mode, landscape, text at 130 %, updates, offline
npm run smoke                    # after a release is live: the live site on the emulated iPhone and Android
```
CI (`.github/workflows/test.yml`, the skeleton's file unchanged) runs the kit check and `npm test` on Ubuntu with Google Chrome on every push.
What only a real phone can confirm is in [PHONE-CHECK.md](PHONE-CHECK.md).

## Gus's voice
`npm run speech` records Gus's own lines (`data/lines.json`) in Spanish with Piper (the open-source voice; `sherpa-onnx-node` 1.13.8, `afconvert` on the Mac),
into `speech/es/` and `speech/manifest.json`; commit them. `.github/workflows/speech.yml` does the same on GitHub when `data/lines.json` changes.
The voice is `es_ES-sharvard-medium`, speaker 0, at 1.08: a busy little chef, quicker than El Titán who uses the same model at 0.95.
The monthly menu is not recorded: the "read it to me" button plays Gus's line, then the phone's voice reads the day and the dishes,
so `/update-menu` needs no voice step and a new month can never leave the voice out of date. Catalan and English use the phone's voice for everything.

## The RV Labs kit
`kit/` is a copy of the kit in grojasv/rvlabs-skeleton (`docs/KIT.md` there). **Never edit it here**: change the kit in the skeleton, then
`node scripts/sync.mjs ../school-menu` from the skeleton, add any new kit file to `index.html` and `SHELL` in `sw.js`, and release.
- What the app passes it: `Kit.config` (id, name, version, prefix `school-menu`, Gus's bubble and toast), `Kit.strings` (the install help in this
  app's words, the backup note), `Kit.i18n` (CA first and the default), `Kit.footer.mount`, `Kit.news`, `Kit.update`, `Kit.backup.start({ describe })`,
  `Kit.season.start()`, `Kit.secrets.start({ mascot: '#heroMascot', line })`. `App.busy(on)` is `Kit.update.busy`.
- App-owned around it: the Menú Mellis language migration (and the rename news for those families), Gus's toast, `data/lines.json` (with the
  `secret` pool), the costume anchors in `app.json`, and the kit's look through `style.css`.
- **Costumes** (`app.json` `costume`): the hats replace the chef's hat (`mode: replace`, `hide: .mascot-hat`) and sit on the rim, following the
  hat's lift and tilt per pose; the Sant Jordi rose goes into `.mascot-hat` (`mode: on`); summer sunglasses go on the eyes, except in the
  `holiday` pose, which has its own (there `eyes: null`, so he holds an ice lolly). Check with `node kit/tools/costumes.mjs --out /tmp/c.png` and look.
- **Backup** keeps every key under the prefix except `lastVersion` (and the kit's `backupAt`): today the language and the news seen.

## Images
```bash
npm run icons    # icons/ and docs/mascot.svg from mascot.js, by the kit's recipe (kit/tools/icons.mjs): Gus's real head on flat teal, a maskable set, the portrait in the shared 238 × 220 frame
npm run og       # icons/og.png, the link preview, from <title> and og:description
npm run shots    # docs/phones.png: intro, a school day and a holiday at 390×844, framed (scripts/frame.mjs)
```
Never edit the PNGs by hand; look at them after.

## The menu data
- **Only the general menu is published** (Guille's decision, November 2026). The PDF's other pages (Petit CIDE, diets, allergies…) are ignored; October's diet data is in git history (≤ 0.5.0).
- `data/variants.json`: just `general` (PDF titles CA/ES, name in CA/ES/EN). The variant machinery in `build-month.mjs` and the app stays but is unused; `?menu=<anything>` shows the general menu.
- `data/src/YYYY-MM.json`: **the source of truth, written by Claude from the PDF**: the general menu in full (format at the top of `scripts/build-month.mjs`). Review data changes here.
- `data/YYYY-MM.json`: generated (minified), what the app loads. Never edit by hand.
  - `source`: `{ url, sha256, processedAt }` of the PDF it came from (the watcher compares `url`; `/update-menu` compares `sha256`).
  - `variants.<id>.days["YYYY-MM-DD"]`: `{ status, courses, dinner }`
    - `status`: `school` | `holiday` (FESTA/FESTIU) | `no-classes` (CLASSES SUSPESES). Non-school days have `courses: []`.
    - `courses[]`: `{ role: first|second|side|dessert, emoji, text: {ca,es,en}, allergens: [1–14] }`. Two dishes in one cell become one course "A o B" with both dishes' allergens.
    - `dinner`: `{ items: [{ emoji, text, allergens }], fromGeneral: false }` or `null`.
- `data/index.json` → `{ "months": ["2026-10", …] }`, sorted, maintained by the build. The app loads every month listed; the service worker caches them on install.
- **CA is the source.** ES comes from the ES page when it matches CA; when the two pages disagree, follow CA and translate. EN is always translated. Keep local dish names (arròs brut, tumbet, trempó, sopes mallorquines, raoles) and explain them briefly in EN. The same Catalan dish always gets the same ES and EN, in every month (`scripts/test.mjs` checks every loaded day): reuse the earlier months' words. Fix obvious typos (`910` → `9,10`, "hamburguesa se soja" → "de soja").
- Allergen numbers are kept but not shown yet.
- Emoji = the head noun of the dish, picked by keyword in `build-month.mjs` (🥗 salad, 🥣 soup/cream, 🫘 legumes, 🍝 pasta, 🍚 rice, 🐟 fish, 🍗 poultry, 🍳 egg/omelette, 🥔 potato, 🍎 fruit, 🥛 yogurt, 🍞 bread). Add a keyword or an `emoji` field when the build warns.

## The monthly update
```
 first and last 3 days of each month        when the PDF changed (≈1–2×/month)
┌──────────────────────┐   issue + push   ┌────────────────────────────────────┐
│ GitHub Action        │ ───────────────▶ │ Guille: `claude` in the repo       │
│ watch-menu.yml       │  to the phone    │ → /update-menu                     │
│ load page → PDF link │                  │ download · split · Claude reads ·  │
│ link not in data?    │                  │ build · npm test · release · push  │
└──────────────────────┘                  └────────────────────────────────────┘
```
1. **Watcher** (`.github/workflows/watch-menu.yml`, `scripts/watch-menu.mjs`): on days 1–3 and the last 3 days of each month at 05:00 UTC, and by hand.
   It loads only the menjador page (https://www.cide.es/espai-migdia-menjadors/) and takes the menu PDF link (`fetch-menu.mjs`: a filename with "menu",
   not "berenar" or "resolució"; with two menus listed, the one named after next month, else this month). It never downloads the PDF: cide.es blocks
   GitHub's servers after their first request. A link no `data/*.json` has → it opens one `menu-pdf` issue assigned to @grojasv (or updates the open
   one); a known link → it closes leftover issues. A PDF replaced under the same filename is not detected.
   Try it locally without touching GitHub: `npm run watch` (`--dry-run`), or `node scripts/watch-menu.mjs --dry-run --pretend-new`.
2. **`/update-menu`** (`.claude/commands/update-menu.md`) on the Mac: fetch the PDF (`scripts/fetch-menu.mjs --out <dir>`, says if this sha256 was
   already processed) → split it (`scripts/split-pdf.mjs`) → Claude reads the general CA and ES pages → writes `data/src/YYYY-MM.json` →
   `scripts/build-month.mjs` → `npm test` → a patch release (CHANGELOG, `VERSION`, `CACHE`) → commit, push, close the issue.

## Reading the PDF
The Read tool reads at most 10 pages per PDF, and this Mac has no `pdftoppm`, so the PDF is split into single pages first:
```bash
node scripts/split-pdf.mjs <menu.pdf> <out-dir>    # p01.pdf, p02.pdf, … and one line per page: file, title, month line
```
Titles come from the text layer (pdfjs-dist) and are reliable for finding the general menu's pages (`MENÚ AMB PROPOSTES DE SOPARS` and
`MENÚ CON PROPUESTAS DE CENAS`, by title, not position). The day grid must be read from the page image (one page per Read call): the text
layer mixes the five weekday columns together. Mind the first week (a month can start mid-week) and cells with two dishes.

## Releases
In the same commit: the change, a new `## [x.y.z] - YYYY-MM-DD` section on top of `CHANGELOG.md`, `VERSION` in `app.js`, `CACHE` in `sw.js`
(`school-menu-x.y.z`), a line in `data/news.json` when families would notice, new files in `SHELL`. A monthly data refresh is a patch, with no
news line. `npm test` checks that the versions match. `node kit/tools/release.mjs --patch|--minor --note "…"` bumps the three in one go.

**Kit updates by themselves** (kit 1.3): `.github/workflows/kit-update.yml`, the skeleton's file unchanged, runs every day at 04:23 UTC. When
the skeleton has a newer kit of the same major version, it syncs it, releases a patch with the release tool ("Kit x.y.z"), runs `npm test` and
only then pushes to main as github-actions[bot]. It never touches `data/`, and the menu watcher (`watch-menu.yml`) only opens issues, so the
two never push over each other; the other pushers to main are `speech.yml` and `/update-menu` on the Mac. A push refused because main moved
is simply tried again the next day. Before a monthly release, `git pull --rebase` (the bot may have released a patch).

Users get a release without reinstalling: the app checks for a new service worker whenever it comes back to the screen and reloads once when
it takes over. The address changed with 1.0.0 (from `/menu-mellis/` to `/school-menu/`) and again with 1.4.2 (to its own subdomain,
https://menu.rvlabs.app/; the old address redirects): an app installed from an old address does not move, and what it saved stays there.
