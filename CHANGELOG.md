# Changelog

All notable changes to School Menu (called Menú Mellis until 0.7.3). Format: [Keep a Changelog](https://keepachangelog.com/), versions: [SemVer](https://semver.org/). New feature = minor, fix or monthly data = patch.

## [1.4.4] - 2026-12-07
### Fixed
- The app's name in the top bar takes a tap of 44 × 44 (the kit's `kit-tap`, kit 1.6.1); nothing drawn or moved.
- Service worker cache `school-menu-1.4.4`.

## [1.4.3] - 2026-12-07
### Changed
- **Kit 1.6.1** (from 1.5.1), installed by the kit-update workflow after this app's tests passed with it. What changed: [the skeleton's docs/KIT.md](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/KIT.md).
- Service worker cache `school-menu-1.4.3`.

## [1.4.2] - 2026-12-07
### Changed
- New address: menu.rvlabs.app (was grojasv.github.io/school-menu/, which redirects). An installed app must be installed again from there; what it saved stays at the old address.
- Service worker cache `school-menu-1.4.2`.
### Fixed
- The holiday confetti no longer makes the card wider while it falls (the browser test saw the card "cut" by 2px now and then at 360×640).

## [1.4.1] - 2026-12-07
### Changed
- **Kit 1.5.1** (from 1.4.0): one language switch, one first-open rule and one speech bubble for every RV Labs app.
- **The first open follows the phone:** the saved choice (or Menú Mellis's), else the first of Catalan, Spanish or English in the phone's languages, else English. A phone in none of the three used to open in Catalan; `fallback: 'ca'` is gone from `Kit.i18n`. Every string already exists in all three languages.
- **The language switch is the kit's** (`L.switcher` builds CA · ES · EN, each 44 × 44 to tap): `index.html` has an empty `.langs.kit-langs`; `style.css` keeps Gus's look (three separate rounded buttons, the current one yellow, a hard shadow) through the `--kit-langs-*` tokens and drops its own button and tap-area rules. The top bar sits above the sticky day bar so the taps reach their full 44 px.
- **Gus's bubble is the kit's** (`kit-bubble`, `data-tail="left"`): its tail now points at his mouth (it pointed at his hat, about 45 px too high) and stays there for one line or four; the outline and tail are one shape with no seam. The talk column starts at Gus's mouth less `--kit-tail-at`; the old look comes back through `--kit-bubble-*` tokens (small-screen padding and radius too). The hero is about 40 px taller at 360 × 640; today's lunch still fits.
- `scripts/validate.mjs` runs the kit's `langProblems` and `bubbleProblems`; `test-browser.mjs` checks the first open on four phones, the switch (order, labels, 44 × 44 taps, the top bar fits, Gus's look) and the bubble (tail on the mouth, attached, steady from one line to three, in costume, large text, landscape, the pop).
- Service worker cache `school-menu-1.4.1`.

## [1.4.0] - 2026-12-06
### Changed
- **Kit 1.4.0** (from 1.3.2): the RV Labs family rules for mascots, icons and the name under the icon ([the skeleton's conventions, § 8](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/CONVENTIONS.md#8-the-mascot)).
- The icon is drawn by the kit's shared recipe (`kit/tools/icons.mjs`): Gus's real head (the pot in his chef's hat), bigger, on flat teal, with a thicker outline; no rays and no yellow ring. A maskable set of its own in 192 and 512, fitted inside the safe circle. `scripts/make-icons.mjs` is a few lines that call it, and `scripts/validate.mjs` checks the icons are the kit's (`checkIcons`).
- `docs/mascot.svg` is in the frame all the RV Labs apps share (238 × 220, the same height, the feet on one line).
- On the dark theme Gus wears the kit's thin warm rim (`--kit-rim`) instead of the blurred halo: in the top bar, beside his bubble and in the toast.
- The name under the icon is now `Menú` (it was `School Menu`, which a phone cut to "School Me…"): the manifest's `short_name` and `apple-mobile-web-app-title`, both written from `app.json` `short`. The full name stays School Menu.
- Service worker cache `school-menu-1.4.0`.

## [1.3.5] - 2026-12-06
### Fixed
- **The mute button is easy to see in dark mode.** Its speaker was an emoji, dark grey on the dark theme; it is a drawn speaker now, in the theme's text colour, light and dark: with a sound wave while the sound is on, with a cross while muted (on the yellow button). Same size and place; screen readers still hear "Mute" (Silenci, Silencio) and whether it is pressed, never the drawing. `test-browser.mjs` checks it in light and dark, in both states.
- **"Read it to me" and the mute take a tap about 44 px tall** (they are 38 px): an invisible margin into the gaps around them, so nothing moves and the two never cover each other. `test-browser.mjs` measures it as a finger finds it at 360 × 640, 640 × 360 and with text at 130 %.
- The footer's links, More and the sheets' close button use the kit's own 44 px tap areas (kit 1.3.2): the app's older hit-area rules for them, which overrode the kit's, are gone from `style.css`. `test-browser.mjs` checks the close button's tap area and that `style.css` does not bring those rules back.
- `app.json`: the shelf blurb is the website's current one (it reads the menu out loud and sends it to the family chat).
- Service worker cache `school-menu-1.3.5`.

## [1.3.4] - 2026-12-06
### Changed
- **Kit 1.3.2** (from 1.3.1), installed by the kit-update workflow after this app's tests passed with it. What changed: [the skeleton's docs/KIT.md](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/KIT.md).
- Service worker cache `school-menu-1.3.4`.

## [1.3.3] - 2026-12-06
### Fixed
- The Official PDF link's hit area is a little taller (about 44 px on Linux's wider fonts too), and the share button under it stays on top of it, so a tap on the button's edge always shares (`test-browser.mjs` checks it).
- CI: the intro test's first-frame probe waited for the page's stylesheets before judging a frame (a frame before them is never painted); on a busy runner it read the top bar unstyled and failed though nothing showed.
- Service worker cache `school-menu-1.3.3`.

## [1.3.2] - 2026-12-06
### Fixed
- **The menu follows the phone's text size.** The dishes, the cards' headings, the date, the holiday card and the line under the cards were set in pixels, so with big text on the phone (130 %) the buttons grew but the menu itself stayed small. They are in `rem` now: at 100 % nothing moves; at 130 % the dishes are 30 % bigger. `test-browser.mjs` measures them at 100 % and 130 %.
- **One translation per dish.** The same Catalan dish now reads the same in Spanish and English on every day of October to December: "wholemeal" (not "wholewheat"), "baked" (not "oven-baked"), "brothy rice", "chips", "potato and onion omelette" (without "Spanish tortilla" on some days), "mayonesa", "tortilla a la francesa", "judías verdes", one explanation each for arròs brut, bullit de rap and raoles (Mallorcan fish cakes). 24 dish texts in `data/src/2026-10.json` and `2026-11.json`; the data's format and the monthly update are unchanged. `scripts/test.mjs` fails when a Catalan dish gets two different translations across the loaded months.
- English: a day with no classes said "No classes today" on any day you looked at; now "No classes".
- **Small links are easier to tap:** the footer's What's new, More and RV Labs, the Official PDF link and the sheets' close button get a hit area of about 44 px (an invisible margin; nothing moves), and the language buttons on a short screen too.
- Screen readers: the day on screen is the page's heading (`h1`, with its "today" sticker), above the cards' headings. Gus's bubble balances its lines, so a short last word ("¡A / disfrutar!") no longer sits alone.
- README: what the app does now (Gus's voice and bell, the share card, Your data, the kit updating itself, the 360 × 640 floor, the phone's text size) and `docs/phones.png` taken again (it showed 1.0.0, before the voice buttons); `npm run shots` takes Gus in his everyday chef's hat whatever the season.
- Service worker cache `school-menu-1.3.2`.

## [1.3.1] - 2026-12-05
### Changed
- **Kit 1.3.1** (from 1.3.0), installed by the kit-update workflow after this app's tests passed with it. What changed: [the skeleton's docs/KIT.md](https://github.com/grojasv/rvlabs-skeleton/blob/main/docs/KIT.md).
- Service worker cache `school-menu-1.3.1`.

## [1.3.0] - 2026-12-05
### Added
- **Gus's jingle**, a cheerful kitchen bell (app.json `sound`: `bell` timbre, `E6:0.5 E6:0.5 r:0.5 C6:0.25 D6:0.25 E6:0.25 G6:0.25 C7:1.5` at 184 bpm, about 1.3 s: ding ding, then a quick run up to the high C, like an order called from the kitchen pass), played by the kit's `kit/sound.js` when Gus is tapped; his poke line waits for it to end, so the voice never talks over the bell. A soft `notice` ding when "read it to me" starts, then Gus talks. Nothing else sounds: changing the day, the language, share, mute and every other button stay silent, and the secret and the party bring no sound of their own. On Android a short vibration comes with the same moments. The one mute silences the bell, the ding and the vibration too; nothing sounds before the first tap.
- **The day's menu as a share card** (`kit/share.js`): "Share the menu" now opens a preview of an image, 1080 × 1350, with Gus (cheering, in today's costume; on a holiday in his day-off pose), "Today's school lunch" (or tomorrow, yesterday, or "The school lunch menu"), the date big, the weekday, the lunch dishes, the dinner idea in one line, and School Menu's name and address at the bottom. Share sends the image with the menu as text, as the button always did, plus the link; Save image downloads `school-menu-YYYY-MM-DD.png` and copies the text where the phone has no share sheet. It replaces the old text-only share; one share button, under the cards. CA/ES/EN.
- **Kit 1.3.0** (from 1.2.1) and `.github/workflows/kit-update.yml` (the skeleton's, unchanged): the kit now updates itself every day when `npm test` passes with it, as a patch release by `kit/tools/release.mjs`. The menu watcher only opens issues, so the two never push over each other; `/update-menu` now pulls first and releases with the same tool.
- Tests: the share card (a PNG of the right size, not blank, Gus drawn, the longest menu of the data, 21 October in Catalan, fits with every word, light and dark; Save without `navigator.share`; Share with a file; the sheet at 360×640 at 100 % and 130 %, 390×844 at 160 % and 640×360, light and dark) and the sounds (nothing before a tap, the bell and a vibration pattern on a tap on Gus, the line waits for it, silence on day, language and share taps, the ding before reading, nothing while muted, no Web Audio is a no-op). The phone test taps Share in the card's preview.
- Service worker cache `school-menu-1.3.0`.

## [1.2.0] - 2026-12-05
### Added
- **Gus talks.** A "read it to me" button under his bubble: Gus says his line, then the day, the lunch and the dinner idea are read aloud. His own lines (the greeting, a day ahead or past, the weekend, a holiday, no classes, no menu yet, a load error, a poke, the secrets) are recorded in Spanish with Piper (`es_ES-sharvard-medium`, speaker 0, at 1.08: a busy little chef), 35 clips, 363 KB, in `speech/`, played by the kit's `kit/speech.js` and kept offline in their own cache. The menu itself is read by the phone's best voice: it changes every month, so recording it would leave clips to keep current after every update; this way a new month needs nothing. Catalan and English use the phone's voice for everything. A tap on Gus says his poke line aloud too. Nothing speaks before a tap or on a day change.
- **Mute:** the speaker button next to "read it to me" silences Gus, is remembered between visits and goes into "Your data". The voice picker for the phone's voice is in "More".
- `npm run speech` records the lines, `node kit/tools/speech.mjs --check` (in `npm test`) fails while a line has no clip, `scripts/test-speech.mjs` tests the voice in Chrome, and `.github/workflows/speech.yml` records again when `data/lines.json` changes. Dev dependency `sherpa-onnx-node` 1.13.8.

### Fixed
- **A tap right after a swipe:** on Android, an arrow (or any button) tapped right after a quick swipe between days could do nothing, because the swipe left the page a fling and Chrome treats a tap that stops a fling as no click. A sideways swipe now never scrolls the page (`touch-action: pan-y pinch-zoom` on the body, and the swipe cancels the page's scrolling once it is clearly sideways), so no fling is left. Pinch zoom works again on the menu (it was off with `touch-action: pan-y`). `test-phone.mjs` swipes at full speed and taps an arrow and the share button 200 ms later; it failed on GitHub's Linux runner before the fix. The 80 ms pause the test made before lifting the finger is gone.
- What's new no longer runs off the screen with big text (its text column could not shrink).

### Changed
- **Kit 1.2.1** (from 1.2.0): nothing of School Menu's to remove; the tests look for the news dot as `.kit-dot`.
- **Smallest supported screen: 360×640** (640×360 in landscape), the RV Labs floor. The browser test checks every screen at 360×640, 390×844, 412×915, 640×360 and 844×390 in light and dark, and with text at 130 % on 360×640 and 160 % on 390×844 (set as the browser's text size); today's lunch without scrolling holds in portrait. The 320×568 checks are gone. The phone test adds an Android phone at 360×640. The body's font size is in `rem` so the phone's text size reaches it.

## [1.1.1] - 2026-12-05
### Fixed
- **Landscape:** on a phone turned sideways, the day bar's background now spans the whole screen, safe areas included, instead of stopping at the 560 px column (the arrows stay in the column). `test-phone.mjs` checks it with a camera cutout on one side.
- **CI on Linux:** the phone test's swipe now stops before the finger lifts. Lifted at full speed, it left Chrome a fling, and on Linux Chrome eats the next tap for about a second (a tap that stops a fling is no click), so the ‹ tapped right after the swipe did nothing on GitHub's runner while it passed on macOS. The app was not at fault: it only reads how far the finger went.

### Changed
- **Kit 1.2.0** (from 1.0.0; `kit/speech.js` from 1.1.0 is synced but not loaded: Gus has no voice). Workarounds the kit now covers are gone: the app's own intro hide rule (`kit.css` has it; the class on `<html>` is now `kit-intro`, and `today.js` and the browser test read that), the stronger `.mascot.kit-glow` rule (the kit's glow now stacks on Gus's halo), the footer redraw on every language change (the footer redraws itself; it is still drawn by hand once the news are in and when What's new is seen, for the dot), and the note that the secrets had to start before the app's click listener (the kit now counts taps in the capture phase). What's new keeps Gus's card look on purpose (`itemClass: 'card'`).

## [1.1.0] - 2026-12-05
### Added
- **Costumes:** Gus dresses up for the season, by the phone's date: a Santa hat in place of his chef's hat from 1 December to 6 January, a party hat on New Year's Day and on the app's birthday (22 October, when Menú Mellis first went live), a witch hat for Halloween, a rose in his chef's hat on Sant Jordi, and sunglasses in July and August (on a day off, when he already wears his own, he holds an ice lolly instead). `?season=christmas` (or any season, or `none`) forces one.
- **Your data:** a "More" link in the footer opens "Your data": export a copy to a file (the share sheet on a phone, a download elsewhere) and import it back on another phone. The app keeps very little, and says so: the language and which news you have seen.
- **Secrets:** Gus has a few. Hints for the curious: try tapping him a lot, or a long press on the version in the footer (the Konami code works on a keyboard). Never while the app is busy; with reduce motion nothing moves.
- `scripts/test-phone.mjs` (in `npm test`): the main journeys on an emulated iPhone (390×844 and 375×667) and Android phone (412×915) by touch only, install help, safe areas, installed mode, landscape, big text, updates and offline. `npm run smoke` checks the live site the same way. `docs/PHONE-CHECK.md`: what only a real phone can confirm.

### Changed
- **On the RV Labs kit** (`kit/`, a vendored copy of the shared kit 1.0.0 from rvlabs-skeleton, checked by `kit/tools/check.mjs`): the intro, the update flow, the install button, the languages, What's new, the changelog and the footer now run on the kit instead of this app's own copies. They look and work as before; the install help keeps its own words.
- **`app.json`** says what the app is (names, colours, languages, the costume anchors, what the backup keeps); `node kit/tools/app-json.mjs` checks that the page tags, the manifest and the README header agree with it (`npm test` runs it). The only visible text change: the README pitch takes the curly apostrophe the link preview already had.
- The footer line wraps between its parts on a narrow phone, never inside "RV Labs".

## [1.0.0] - 2026-12-05
### Changed
- **New name: School Menu.** The repo is now `grojasv/school-menu` and the app lives at **https://grojasv.github.io/school-menu/**. The old address (`/menu-mellis/`) no longer works: anyone who installed the app must open the new address and install it again. Titles, the manifest, the docs, the watcher, `/update-menu`, the user agent and the cache all use the new name.
- **New mascot: Gus**, a little tomato-red cooking pot in a chef's hat (`mascot.js`, inline SVG, poses idle, cheer, holiday with sunglasses, and think). He replaces the Mellis twins, which belonged to Laboratorio Mellis. New icons, favicon and link preview drawn from him.
- New colours around Gus: cream, tomato red and teal. Still big type, one food emoji and one colour per course, light and dark. System rounded fonts instead of Fredoka from Google Fonts, so the first paint needs no third party.
- The language buttons, the share button and the install button work as before; CA stays the default language. The saved language moves from `menu-mellis.lang` to `school-menu.lang` (read once, then removed).
- On the RV Labs skeleton's shell: one `App` core, effects in `fx.js`, the pure rules in `menu.js`.

### Added
- **Gus talks:** a speech bubble over the menu with a line for today, the weekend, a holiday, a day with no classes, a day ahead or behind, and a menu not loaded yet (`data/lines.json`, CA/ES/EN). Tap him for more.
- **The intro:** Gus drops in and the name pops in, about 2 seconds, once per app open. A tap skips it, `?intro` forces it, the phone's reduce-motion setting turns it off.
- **What's new** for families (`data/news.json`, CA/ES/EN) and this changelog, both inside the app, from the footer. A red dot marks news you have not seen.
- **Footer:** the version, What's new and a quiet link to RV Labs (https://rvlabs.app/).
- **Updates:** the app checks for a new version whenever it comes back to the screen, and reloads once when one takes over. The service worker's cache is named after the version (`school-menu-1.0.0`) and the install also caches the month files.
- Link preview (`icons/og.png`, og and twitter tags), a PNG favicon fallback and its own maskable icon.
- Tooling on Node and Google Chrome only: `npm test` (`validate.mjs` for the data, strings, lines, version and tags; `test.mjs` for the pure rules and the month build; `test-browser.mjs` in real Chrome), `npm start`, `npm run icons`, `npm run og`, `npm run shots`.
- `docs/DEVELOPMENT.md` with the data pipeline, the monthly update and how to read the PDF.

### Removed
- `designs/`: the three look prototypes from 0.4.0 (still in git history).
- `scripts/split-pdf.py` (needed uv and pypdf): `scripts/split-pdf.mjs` does the same with Node (pdf-lib and pdfjs-dist).

## [0.7.3] - 2026-12-01
### Added
- Data: December menu (`Menu-desembre-2026.pdf`), 14 school days (1–22), holidays on 7 and 8. Term ends on 22 December. One day lists two mains in one cell, kept as "A o B" (15: turkey ribs or chicken thigh). New dish: "Sopa de Nadal" (18). Fixed typos: CA "Fruta" (1), "tomàtigaamb" (3), "lleguta" (11); ES "Ensalda" (1), "fancesa" (2), "zanahoriaaceitunas" (16). No real ES/CA disagreements.

### Fixed
- `fetch-menu.mjs` (and so the watcher) no longer fails when the school's page lists two menus at once (November and December on 1 December). It picks the PDF named after next month, else the current month (Madrid time).

## [0.7.2] - 2026-11-03
### Changed
- Data: November menu now points at the school's revised PDF (`Menu-novembre-2026-2.pdf`). The general menu is unchanged; the only difference on its pages is that the CA page's weekday names are now in Catalan.

## [0.7.1] - 2026-11-03
### Changed
- The **Watch CIDE menu** Action runs only on the first 3 and last 3 days of each month (05:00 UTC) instead of every day; the manual run still works any day.

## [0.7.0] - 2026-11-02
### Added
- "📤 Share the menu" button under the footer (CA/ES/EN): sends the day on screen (date, lunch with emoji, dinner idea and the site link) through the phone's share sheet (WhatsApp, Messages…). Without a share sheet (most desktop browsers) it copies the text instead.

### Changed
- Bigger CA / ES / EN buttons at the top (44×40 px, 16 px text), easier to tap. Still fit a 320 px-wide screen.
- `/update-menu` commits and pushes without asking; it still stops for new/dropped menus or unclear data.

## [0.6.0] - 2026-11-02
### Added
- Data: November 2026 menu (`Menu-novembre-2026-1.pdf`), 21 school days (2–30), no holidays. Three days list two mains in one cell, kept as "A o B" (5: lasagne or cannelloni, 18: squid stew or hake-and-squid raoles, 19: chicken thigh baked or grilled).
- ES/CA disagreements (CA followed): 16 Nov rice has allergen (9) only on the ES page; 27 Nov spaghetti is "integrales" only in ES and the ES salad has maize instead of green pepper. Fixed typos: "cosolanes", "tomàtigai", "calanbaza", "Crma", "coliclor", "aguacata".

### Removed
- All menus except the general one. The November PDF reorganised the diet menus (15 → 22, renumbered); only the general menu is published from now on. `data/variants.json` lists just `general`, October's diet data is gone (in git history), and `/update-menu` reads only the general CA/ES pages. Old `?menu=<id>` links show the general menu.

## [0.5.0] - 2026-10-22
### Added
- Install as an app: "📲 Install the app" button under the footer (CA/ES/EN). On Android/Chrome/Edge it opens the browser's install prompt; on iPhone (and browsers without a prompt) it shows how to add it by hand (Share → Add to Home Screen). Hidden when already opened as the installed app.
- `manifest.webmanifest` and app icons with the twins' heads on a plate (`icons/`, built by `scripts/make-icons.mjs`), also used as the favicon and iPhone home-screen icon.
- Service worker (`sw.js`): network-first, so new months and changes show up immediately; the cache is only used offline.

## [0.4.0] - 2026-10-22
### Changed
- New look, "Laboratori": the Mellis twins' candy lab from Laboratori Mellis. Twins badge in the header, Fredoka type, chunky outlined cards, one colour per course (starter teal, main orange, side yellow, dessert pink, bread lilac), pink/purple ‹ › buttons, a starry night card for the dinner idea, and the twins cheering on holidays. Light and dark mode; lunch still fits on a 320×568 screen.
- New CA/ES/EN headings: "Què dinen les mellis?", "I per sopar…", "Festa!" / "A casa!".
- Animations: on opening, the cards bounce up and the dishes pop in one by one; changing day, the old day flies out and the new one bounces in from that side; a swiped day follows the finger and springs back if the swipe is too short; confetti on holidays; tap the twins to make them wiggle. All off with the phone's reduce-motion setting.

### Added
- `designs/`: three look prototypes for the Today screen to compare (A Mercat editorial, B Laboratori with the Mellis twins, C Safata bold tiles) and a comparison page. They load the real data; the live site is unchanged.

## [0.3.1] - 2026-10-22
### Fixed
- The watcher failed on GitHub: cide.es lets a GitHub runner load one page, then blocks it (PDF download and later connections time out). It now loads only the menjador page and compares the PDF link with the site's `source.url`; the PDF is downloaded by `/update-menu` on the Mac. Limitation: a PDF replaced under the same filename isn't detected.
- Fetches to cide.es have a 30 s timeout, 3 tries and name the failing URL; the Action prints a connection diagnosis when it fails.

## [0.3.0] - 2026-10-22
### Added
- **Watch CIDE menu** GitHub Action (`.github/workflows/watch-menu.yml`, every day 05:00 UTC + manual run): finds the menu PDF on the school page and, if it isn't in the site yet, opens one `menu-pdf` issue assigned to @grojasv with the link and "run `/update-menu`". The same issue is updated if the school replaces the PDF again; open issues are closed once the PDF is processed. No API key involved.
- `scripts/watch-menu.mjs` (`--dry-run`, `--pretend-new` to test the issue flow; the manual run has a "pretend new" switch).

## [0.2.0] - 2026-10-22
### Added
- All 15 October menus (general, Petit CIDE, puréed, diabetic 6R/7R, gluten-, lactose-, egg-, fish- and nut-free combinations, vegetarian), read from every page of the PDF.
- `/update-menu` Claude Code command: fetch the PDF, split it, read each page, build, validate, commit.
- `scripts/fetch-menu.mjs` (finds the menu PDF on the school page and says if it was already processed), `scripts/split-pdf.py`, `scripts/build-month.mjs` (expands `data/src/YYYY-MM.json`: general menu + differences per variant) and `scripts/validate.mjs`.
- `data/variants.json` with the canonical menu ids and their names in CA/ES/EN.
- Diabetic portion notes and bread under each dish; "From the general menu" under borrowed dinner ideas.
- `?menu=<id>` URL parameter to view another menu until the picker exists.
### Changed
- `data/2026-10.json` is now generated and minified (~14 KB gzipped). The general menu is unchanged.

## [0.1.0] - 2026-10-22
### Added
- Today card: school lunch (emoji per dish) and the school's dinner idea, with "Today / Tomorrow / Yesterday".
- ‹ › arrows, keyboard arrows and swipe to move between school days. Weekends open on Monday.
- Holiday (FESTIU) and no-classes days. "Menu not loaded yet" card with a link to the school's page after the last loaded day.
- CA / ES / EN switch (remembered on the phone), light and dark mode, layout checked at 320×568 and 390×844.
- October 2026 general menu (`data/2026-10.json`), hand-checked against the PDF. Where the ES page disagrees with CA (salads on 13 and 16 Oct, dinner on 23 Oct), CA wins.
