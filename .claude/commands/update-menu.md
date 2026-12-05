---
description: Read the new CIDE menu PDF and publish it to School Menu (download, read the general menu pages, build, validate, release, push)
argument-hint: "[--force] (re-read even if this PDF was already processed)"
---

Update School Menu from the school's current menu PDF. Data format and rules are in `CLAUDE.md` and `docs/DEVELOPMENT.md`:
read them first. Needs Node 22+ and `npm install` once (pdf-lib and pdfjs-dist for the split, playwright-core for the tests).

## 1. Fetch
```bash
node scripts/fetch-menu.mjs --out <scratch dir>/menu
```
- `processedIn` not null and no `--force` in "$ARGUMENTS" → say "already up to date (<month>)", close any open
  "New CIDE menu PDF" issue (`gh issue list --label menu-pdf --state open`) with a comment, and stop.
- When the page lists several menu PDFs, the script picks the one named after next month, else this month.
- Errors (page changed, no single menu PDF for this or next month) → stop and show the message. Don't guess a URL.

## 2. Split and map pages
```bash
node scripts/split-pdf.mjs <menu.pdf> <scratch dir>/menu/pages
```
- It prints one line per page: file, title, month line. Read the month from the headers (`DESEMBRE 2026` → `2026-12`).
- Find the general menu's two pages by title (`pdfTitle` CA and `pdfTitleEs` ES in `data/variants.json`). Only the
  general menu is published; ignore every other page. Either page missing → **stop and ask Guille**.

## 3. Read the two pages (one page per Read call)
Read each `pNN.pdf` and look at the page image; don't parse the extracted text (the weekday columns get mixed).
1. **General (CA page)** in full: every weekday's status, courses (`first`, `second`, `side`, `dessert`) with
   allergen numbers, and the "Proposta de sopar" items. Mind the first week (the month may start mid-week).
2. **General (ES page)**: use its wording for `es`, but CA wins where they disagree. List the disagreements for the
   final report.
3. Two dishes stacked in one cell (e.g. `Lassanya … / Canelons …`): one course "A o B" with both allergen lists.
4. Translate to ES and EN as described in `CLAUDE.md` (local dish names kept, explained briefly in EN).

## 4. Write the source and build
- Write `data/src/YYYY-MM.json` (format at the top of `scripts/build-month.mjs`). If the file exists (mid-month
  "modificat" PDF), edit only what changed and say what changed.
- `node scripts/build-month.mjs data/src/YYYY-MM.json` → must end with ✔. Fix every ✖; add an `emoji` to dishes
  with a ⚠ emoji warning.

## 5. Check
- Spot-check 5 random days against the page images (`node -e` on `data/YYYY-MM.json`).
- Look at the app: `npm start`, open http://localhost:8765/ at 320×568 on the month's first school day and on the day
  with the longest dinner idea (the day arrows walk there).

## 6. Release and publish
- First `git pull --rebase`: the kit-update workflow (`.github/workflows/kit-update.yml`) may have released a patch on
  main by itself since the last pull, and the release below must start from that version.
- A monthly data refresh is a **patch** release, in one commit: a new `## [x.y.z] - YYYY-MM-DD` section on top of
  `CHANGELOG.md` ("Data: <month> menu (<PDF filename>)" + anything notable: ES/CA disagreements, new dishes,
  mid-month changes), `VERSION` in `app.js`, `CACHE` in `sw.js` (`school-menu-x.y.z`). No `data/news.json` line for data.
  The release tool does the three: `node kit/tools/release.mjs --patch --section Changed --note "Data: <month> menu (<PDF filename>)"`.
- If the push is refused because main moved (a kit update landed meanwhile): `git pull --rebase`, and where the version
  lines clash keep the bot's release and run the release tool again on top of it, then `npm test` and push.
- `npm test` must pass (it checks that the three versions match).
- Commit (repo git config, noreply email) and push without asking (Guille's call, November 2026); then show Guille
  a short summary (month, days, holidays/no-class days, disagreements, anything odd). Questions about new or
  dropped menus or unclear data still stop the run before this step.
- Close the open `menu-pdf` issue with a comment linking the commit.
