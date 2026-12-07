# School Menu: project rules

Phone-first page with the CIDE school lunch for today (and the school's dinner idea), from the monthly menu PDF. Called Menú Mellis until
0.7.3. Gus, a little tomato-red cooking pot in a chef's hat, is the mascot; he talks in a speech bubble, and aloud after a tap: his own lines in a recorded Spanish voice (`speech/`), the menu and the other languages in the phone's voice (1.2.0). Plain HTML/CSS/JS,
no build step, GitHub Pages served from the root of its own subdomain, https://menu.rvlabs.app/ (`CNAME`; relative paths only). Built on the RV Labs skeleton's shell and the RV Labs kit (grojasv/rvlabs-skeleton,
`docs/CONVENTIONS.md`, `docs/KIT.md`). The plan and decisions are in `SPEC.md`; the data pipeline, the monthly update and reading the PDF in `docs/DEVELOPMENT.md`.

## Files
- `app.json`: **what the app is** (id, names, pitch, description, languages, colours, URL, storage prefix, birthday, the costume anchors, what the backup keeps).
  The head tags between the `<!-- app.json -->` markers, the manifest's names and colours, the README header, `ID`/`STORE`/`NAME` in `app.js` and the cache prefix
  follow it: edit `app.json`, then `node kit/tools/app-json.mjs --write`. `npm test` checks they agree.
- `kit/`: the RV Labs kit, a **vendored copy** (intro, updates, install, languages, What's new and the changelog, footer and More, backup, costumes, secrets).
- `index.html`, `style.css`: the shell and the look (tokens on `:root`, light and dark; `style.css` loads after `kit/kit.css` and restyles it). `kit/intro.js` in `<head>` decides the intro before the first paint.
- `app.js`: the core as `window.App` (storage, languages, data, Gus's lines, router for `#/news` and `#/changelog`) wiring the kit: footer, install, updates, backup, costumes, secrets.
  **`VERSION` here must match `CHANGELOG.md` and `CACHE` in `sw.js`.**
- `today.js`: the one screen (registers `App.routes.home`). `menu.js`: its pure rules, UMD, tested in `scripts/test.mjs`.
- `fx.js`: effects only (intro, day animations, confetti, eyes). Never changes data; everything is skipped with `prefers-reduced-motion`. `?intro` forces the intro.
- `mascot.js`: Gus as SVG (`Mascot.svg(pose)`, `Mascot.head(pose)`; poses idle, cheer, holiday, think), UMD so the scripts reuse it.
- `data/lines.json`, `data/news.json`: Gus's lines and What's new.
- `speech/`: Gus's recorded voice (`config.json` the Piper voice, `phrases.mjs` what is recorded: his lines only, `manifest.json` and `es/*.m4a` from `npm run speech`). `kit/speech.js` plays a clip when a line has one, else the phone's voice. The menu is never recorded: it changes every month and the phone reads it, so a new month needs no recording. A changed line in `data/lines.json` needs `npm run speech` (or `.github/workflows/speech.yml` records it on push); `npm test` fails until then. `data/variants.json`, `data/index.json`, `data/YYYY-MM.json` (generated), `data/src/YYYY-MM.json` (the source): the menu.
- `scripts/`: `fetch-menu.mjs`, `watch-menu.mjs`, `split-pdf.mjs`, `build-month.mjs` (the pipeline); `validate.mjs`, `test.mjs`, `test-browser.mjs`, `test-phone.mjs` (the checks); `make-icons.mjs`, `og.mjs`, `shots.mjs`, `frame.mjs`, `serve.mjs`.
- `raw/`: downloaded PDFs and page splits, if you keep any. **Gitignored. Never commit them.**

## The kit
- **Never edit anything in `kit/`.** It is synced from the skeleton: `node scripts/sync.mjs ../school-menu` in rvlabs-skeleton, then add any new kit file to
  `index.html` and `SHELL`, and release. `node kit/tools/check.mjs` (in `npm test` and CI) fails when a file in `kit/` differs from `kit/MANIFEST.json`.
  A bug or a gap in the kit is fixed in the skeleton, never here; the app adapts through the kit's options, `Kit.strings` and `style.css`.
- `app.json` is the source for the app's names, colours and costume; never edit the generated lines between the markers.
- Costumes: after changing Gus or `costume` in `app.json`, run `node kit/tools/costumes.mjs --out /tmp/costumes.png` and look at every season and pose, light and dark.

## Data
- Update flow: the Action `.github/workflows/watch-menu.yml` opens a `menu-pdf` issue when the school's page links a menu PDF the site doesn't have
  (link only: cide.es blocks GitHub's servers) → Guille runs `/update-menu` (`.claude/commands/update-menu.md`), which closes it.
  Pipeline: `fetch-menu.mjs` → `split-pdf.mjs` → Claude writes `data/src/YYYY-MM.json` → `build-month.mjs` → `npm test`. Details in `docs/DEVELOPMENT.md`.
- **Only the general menu is published.** `data/src/` is the source of truth; `data/YYYY-MM.json` is generated, never edited by hand.
- Read the PDF one page per Read call (from `split-pdf.mjs`), from the page image; never parse the extracted text of the day grid.
- Allergen numbers are kept but not shown yet. No medical or nutrition advice.

## Content rules
- Languages CA / ES / EN for every user-facing string (`{ ca, es, en }`, in that order). **CA is the source language** (the school is Catalan-speaking);
  ES and EN are translations; keep local dish names. The first open is the kit's rule (1.5): saved choice (or Menú Mellis's), else the first of
  CA, ES, EN in the phone's languages, else English; no `fallback`, so every string must exist in all three. The language switch (CA · ES · EN)
  and Gus's speech bubble (`kit-bubble`, `data-tail="left"`, its tail on his mouth) are the kit's: `style.css` sets only their `--kit-langs-*` and `--kit-bubble-*` tokens.
- Gus's lines (`data/lines.json`, including the `secret` pool the kit uses): 12 words at most, no emoji, no symbols, no digits, the same number of lines in each language.
- News items have stable ids, never reused or renumbered.

## Rules
- `npm test` must pass before every commit: `validate.mjs`, the kit check, the app.json check, the speech check, `test.mjs`, `test-speech.mjs`, `test-browser.mjs` and `test-phone.mjs` (real Chrome
  through playwright-core, emulated iPhone and Android for the last; `npm install` once). CI (`.github/workflows/test.yml`, the skeleton's) runs it on every push.
- Every rule change in `menu.js` or `build-month.mjs` gets a test. Every UI change gets a browser test, including the sizes below.
- **Smallest supported screen: 360×640** (640×360 in landscape); below it is not supported or tested. At 360×640 in portrait today's lunch is
  readable without scrolling, and the ‹ › arrows are always on screen (sticky day bar) at every size. `test-browser.mjs` checks 360×640, 390×844,
  412×915, 640×360 and 844×390 in light and dark, and text at 130 % on 360×640 and 160 % on 390×844 (font sizes that should follow the phone's
  text size are in `rem`). Run with `npm start` (port 8765).
- **Voice:** nothing speaks before a tap or on a day change; one mute (`school-menu.mute`) silences everything and the app works fully muted.
- **Sounds** (`kit/sound.js`, 1.3.0): Gus's jingle, a kitchen bell (`app.json` `sound`), only when he is tapped, and a soft `notice` when "read it to me" starts; nothing else sounds (no day, language, share or mute sound; the secrets get `sound: () => {}`). A line waits for a playing sound (`App.speak`, `Kit.sound.left()`); the same mute silences sounds and vibration.
- **Share** (`kit/share.js`): one button under the cards opens the day's menu as a card (`acts.share` in `today.js`); the text that goes with it is `Menu.shareText` plus the link.
- **Kit updates by themselves:** `.github/workflows/kit-update.yml` (the skeleton's, byte for byte; never edit it here) releases a patch with `kit/tools/release.mjs` when the tests pass. Keep `VERSION`, `CACHE` and the changelog heading in their standard places so the tool can bump them, and `git pull --rebase` before any release.
- **Swipes:** a sideways swipe never scrolls the page (`touch-action: pan-y pinch-zoom` on the body, touchmove preventDefault once the swipe is
  sideways), so it leaves no fling that would eat the next tap. `test-phone.mjs` "swipe then tap" checks it at full speed.
- Everything on the phone is in `localStorage` under `school-menu.*` through `App.store` (the kit uses the same prefix; never rename it; the only exception:
  the one-time read of Menú Mellis's `menu-mellis.lang`). A new key that matters to a family goes into the backup by itself (every key under the prefix). Anything that must not be cut by an update reload calls `App.busy(true)` and then `App.busy(false)`.
- Release: `VERSION` in `app.js`, a new section on top of `CHANGELOG.md` (Keep a Changelog + SemVer, `## [x.y.z] - YYYY-MM-DD`), `CACHE` in `sw.js`
  (`school-menu-<version>`), a line in `data/news.json` when families would notice, new files in `SHELL`. All in the same commit as the change.
  New feature = minor, fix or monthly data = patch.
- Icons and `docs/mascot.svg` come from `npm run icons`, the link preview from `npm run og`, `docs/phones.png` from `npm run shots`. Never edit them by hand; look at them after.
  The icon is the kit's recipe (`kit/tools/icons.mjs`): Gus's real head on flat teal (`app.json` `colors.icon`, outline `colors.ink`). The name under the icon is `Menú` (`app.json` `short`); the full name stays School Menu.
- Tooling is Node and Google Chrome only: no uv, no Python tools.
- Commits use the GitHub noreply email (repo-local git config), never a work address.
