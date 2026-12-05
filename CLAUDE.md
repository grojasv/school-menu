# School Menu: project rules

Phone-first page with the CIDE school lunch for today (and the school's dinner idea), from the monthly menu PDF. Called Menú Mellis until
0.7.3. Gus, a little tomato-red cooking pot in a chef's hat, is the mascot; he talks in a speech bubble (no sound, no voice). Plain HTML/CSS/JS,
no build step, GitHub Pages under `/school-menu/` (relative paths only). Built on the RV Labs skeleton's shell (grojasv/rvlabs-skeleton,
`docs/CONVENTIONS.md`). The plan and decisions are in `SPEC.md`; the data pipeline, the monthly update and reading the PDF in `docs/DEVELOPMENT.md`.

## Files
- `index.html`, `style.css`: the shell and the look (tokens on `:root`, light and dark). The `<head>` script decides the intro before the first paint.
- `app.js`: the core as `window.App` (storage, languages, data, Gus's lines, router for `#/news` and `#/changelog`, footer, install, updates).
  **`VERSION` here must match `CHANGELOG.md` and `CACHE` in `sw.js`.**
- `today.js`: the one screen (registers `App.routes.home`). `menu.js`: its pure rules, UMD, tested in `scripts/test.mjs`.
- `fx.js`: effects only (intro, day animations, confetti, eyes). Never changes data; everything is skipped with `prefers-reduced-motion`. `?intro` forces the intro.
- `mascot.js`: Gus as SVG (`Mascot.svg(pose)`, `Mascot.head(pose)`; poses idle, cheer, holiday, think), UMD so the scripts reuse it.
- `data/lines.json`, `data/news.json`: Gus's lines and What's new. `data/variants.json`, `data/index.json`, `data/YYYY-MM.json` (generated), `data/src/YYYY-MM.json` (the source): the menu.
- `scripts/`: `fetch-menu.mjs`, `watch-menu.mjs`, `split-pdf.mjs`, `build-month.mjs` (the pipeline); `validate.mjs`, `test.mjs`, `test-browser.mjs` (the checks); `make-icons.mjs`, `og.mjs`, `shots.mjs`, `frame.mjs`, `serve.mjs`.
- `raw/`: downloaded PDFs and page splits, if you keep any. **Gitignored. Never commit them.**

## Data
- Update flow: the Action `.github/workflows/watch-menu.yml` opens a `menu-pdf` issue when the school's page links a menu PDF the site doesn't have
  (link only: cide.es blocks GitHub's servers) → Guille runs `/update-menu` (`.claude/commands/update-menu.md`), which closes it.
  Pipeline: `fetch-menu.mjs` → `split-pdf.mjs` → Claude writes `data/src/YYYY-MM.json` → `build-month.mjs` → `npm test`. Details in `docs/DEVELOPMENT.md`.
- **Only the general menu is published.** `data/src/` is the source of truth; `data/YYYY-MM.json` is generated, never edited by hand.
- Read the PDF one page per Read call (from `split-pdf.mjs`), from the page image; never parse the extracted text of the day grid.
- Allergen numbers are kept but not shown yet. No medical or nutrition advice.

## Content rules
- Languages CA / ES / EN for every user-facing string (`{ ca, es, en }`, in that order). **CA is the source and the default language** (the school
  is Catalan-speaking): saved choice, else the phone's language, else CA. ES and EN are translations; keep local dish names.
- Gus's lines (`data/lines.json`): 12 words at most, no emoji, no symbols, no digits, the same number of lines in each language.
- News items have stable ids, never reused or renumbered.

## Rules
- `npm test` must pass before every commit: `validate.mjs`, `test.mjs` and `test-browser.mjs` (real Chrome through playwright-core; `npm install` once).
- Every rule change in `menu.js` or `build-month.mjs` gets a test. Every UI change gets a browser test, including the sizes below.
- **Small phones:** today's lunch readable at **320×568** without scrolling, and the ‹ › arrows always on screen (sticky day bar). Check 320×568
  and 390×844, light and dark, after any UI change (`test-browser.mjs` does). Run with `npm start` (port 8765).
- Everything on the phone is in `localStorage` under `school-menu.*` through `App.store` (the only exception: the one-time read of Menú Mellis's
  `menu-mellis.lang`). Anything that must not be cut by an update reload calls `App.busy(true)` and then `App.busy(false)`.
- Release: `VERSION` in `app.js`, a new section on top of `CHANGELOG.md` (Keep a Changelog + SemVer, `## [x.y.z] - YYYY-MM-DD`), `CACHE` in `sw.js`
  (`school-menu-<version>`), a line in `data/news.json` when families would notice, new files in `SHELL`. All in the same commit as the change.
  New feature = minor, fix or monthly data = patch.
- Icons and `docs/mascot.svg` come from `npm run icons`, the link preview from `npm run og`, `docs/phones.png` from `npm run shots`. Never edit them by hand; look at them after.
- Tooling is Node and Google Chrome only: no uv, no Python tools.
- Commits use the GitHub noreply email (repo-local git config), never a work address.
