# School Menu: spec (v1)

What's for lunch at the CIDE school canteen today, on the phone, in one glance, with a dinner idea. Built from the school's
monthly menu PDF (https://www.cide.es/espai-migdia-menjadors/), refreshed by Claude on Guille's Mac: no API key anywhere.
Called **Menú Mellis** until 0.7.3 (refined with Guille on 2026-10-22); renamed **School Menu** with its own mascot in 1.0.0 (2026-12-05).

## Goal
1. **Today's lunch at a glance** on a small phone, readable without scrolling, in Catalan, Spanish or English.
2. **Always current with no work in between:** the watcher notices the new PDF, `/update-menu` turns it into data.
3. A friendly face: Gus says something about the day, and the app follows the RV Labs conventions (install, offline, updates, What's new).

## Decisions

| Topic | Decision |
|---|---|
| Audience | Families at the school, starting with ours. Public GitHub Pages site. No accounts; nothing leaves the phone. |
| Repo | `grojasv/school-menu` → `https://grojasv.github.io/school-menu/` (was `grojasv/menu-mellis`; the old address stops working, installed apps must be reinstalled from the new one). |
| Name | "School Menu" in all three languages (Guille's words, 2026-12-05): a brand, not translated. |
| Main view | **Today** card first; swipe / arrows / keys for the next and previous day. Weekend opens on Monday. One screen; What's new and the changelog from the footer. |
| Variants | **Only the general menu** (since 0.6.0, Nov 2026: the PDF went from 15 to 22 menus; Guille chose to keep it simple). No picker. |
| Languages | CA / ES / EN buttons, remembered. **CA is the default and the source** (the school is Catalan-speaking); the phone's language when it is one of the three. |
| Mascot | **Gus**, a little tomato-red cooking pot in a chef's hat (1.0.0, replaces the Mellis twins borrowed from Laboratorio Mellis). Poses: idle, cheer (weekend, a tap), holiday (sunglasses: holiday or no classes), think (menu not loaded yet, load error). He speaks in a bubble from `data/lines.json`, and aloud after a tap (1.2.0): "read it to me" plays his line in his recorded Spanish voice (Piper, `es_ES-sharvard-medium` speaker 0 at 1.08), then the phone's voice reads the day's menu; a tap on him says his poke line. The menu is never recorded (it changes every month). Catalan and English use the phone's voice. One mute, remembered. Seasonal costumes from the kit (1.1.0): the hats replace his chef's hat; no second pair of sunglasses on his holiday pose. Secrets: five quick taps, and the party (a long press on the version, or the Konami code). |
| Style | Gus's kitchen: cream, tomato red and teal; big type, chunky outlined cards, **one food emoji and one colour per course**, a starry card for dinner, confetti on holidays. Light and dark. System rounded fonts. |
| Extras | Dinner suggestion · share the day (share sheet, else copy) · install (PWA, offline) · Your data: export and import a copy (1.1.0). |
| Shared parts | The RV Labs kit (`kit/`, vendored from rvlabs-skeleton) since 1.1.0; `app.json` says what the app is. |
| Not yet | Allergen icons (numbers kept in the data). Berenars (afternoon snack). |
| Stale data | Past the last loaded day: "This menu isn't loaded yet" for the missing month + a button to the official page. |
| Updates | GitHub Action watches at the turn of each month (free, no key) → opens an issue → Guille runs `/update-menu` in Claude Code. |
| Tooling | Node and Google Chrome only (RV Labs convention): `npm test`, `npm start`; the PDF split with pdf-lib and pdfjs-dist. |

## Screens
- **Today** (no hash or `#/`): top bar (Gus's head, School Menu, CA ES EN); sticky day bar (‹ label + date ›); Gus and his bubble; the lunch card
  (or the holiday / no-classes card, or the "not loaded yet" card); the dinner card; source line (menu name · official PDF); share; a news card when
  there is unseen news; footer (install, `School Menu vX · What's new · More · RV Labs`).
- **More** (a sheet from the footer): **Your data**, what the app keeps and a copy to a file (export, import).
- **What's new** (`#/news`) and the **changelog** (`#/changelog`), from the footer.
- **Intro:** Gus drops in, the name pops in, about 2 s, once per app open, only on Today.

## How the update works
See `docs/DEVELOPMENT.md` ("The monthly update" and "Reading the PDF") for the watcher, `/update-menu` and the page reading.
History: the watcher ran daily at first (0.3.0), only at the month's edges since 0.7.1, and compares the PDF **link** only since 0.3.1
(cide.es blocks GitHub runners after one request). The PDF split moved from Python (uv + pypdf) to Node in 1.0.0.

### Canonical variants (until 0.5.0; only `general` is published since 0.6.0)
| id | PDF title |
|---|---|
| `general` | MENÚ AMB PROPOSTES DE SOPARS (p1 CA / p2 ES) |
| `petit-cide` | MENÚ PETIT CIDE AMB PROPOSTES DE SOPARS |
| `petit-cide-triturat` | MENÚ PETIT CIDE TRITURAT |
| `diabetic-6r` | MENÚ 0.1 DIABÈTIC 6R |
| `diabetic-7r` | MENÚ 0.2 DIABÈTIC 7R |
| `no-gluten` | MENÚ 1 NO GLUTEN |
| `no-gluten-lactosa-plv` | MENÚ 1.2 NO GLUTEN NI LACTOSA NI PLV |
| `no-lactosa-plv` | MENÚ 2 NO LACTOSA NI PLV |
| `no-ou` | MENÚ 3 NO OU |
| `no-peix-marisc` | MENÚ 4 NO PEIX NI MARISC |
| `no-fruits-secs` | MENÚ 5 NO FRUITS SECS |
| `no-fruits-secs-ou` | MENÚ 5.1 NO FRUITS SECS NI OU |
| `no-fruits-secs-marisc` | MENÚ 5 NO FRUITS SECS NI MARISC (NI CEFALÒPODES) |
| `no-fruits-secs-peix-marisc` | MENÚ 5.2.1 NO FRUITS SECS NI PEIX NI MARISC |
| `vegetaria` | MENÚ 6 OVO-LACTI-VEGETARIÀ |

(15 ids + the ES page of `general` = 16 pages.) Menu codes aren't unique ("MENÚ 5" twice), hence slugs.
The list lives in `data/variants.json` (with names in CA/ES/EN).

## Data — `data/YYYY-MM.json` + `data/index.json`

```jsonc
// data/index.json — which months exist (front end loads current + neighbours for swiping)
{ "months": ["2026-10", "2026-11"] }

// data/2026-10.json
{
  "month": "2026-10",
  "source": { "url": "https://www.cide.es/wp-content/uploads/2026/09/Menu-octubre-modificat.pdf",
              "sha256": "…", "processedAt": "2026-10-22T09:00:00+02:00" },
  "variants": {
    "general": {
      "days": {
        "2026-10-01": {
          "status": "school",                 // school | holiday (FESTIU) | no-classes (CLASSES SUSPESES)
          "courses": [
            { "role": "first",   "emoji": "🥗", "text": { "ca": "…", "es": "…", "en": "…" }, "allergens": [7],
              "changed": false },             // true when bold on a variant page (differs from general)
            { "role": "second",  "emoji": "🍝", "text": {…}, "allergens": [1,3,6,7] },
            { "role": "side",    "emoji": "🥬", "text": {…}, "allergens": [] },
            { "role": "dessert", "emoji": "🍎", "text": {…}, "allergens": [] }
          ],
          "dinner": { "items": [ { "emoji": "🐟", "text": {…}, "allergens": [4] } ], "fromGeneral": false }  // null if none
        }
      }
    }
  }
}
```
- Alternatives ("Arròs brut o Gaspatxo", "Iogurt (7) o Fruita") stay in one `text`; the UI shows them as-is.
- Variants with no "Proposta de sopar" (e.g. no-gluten) get the general menu's dinner with `fromGeneral: true`
  and a small "suggestion from the general menu" note. (Open: confirm with Guille once he sees it.)
- `status` other than `school` → card shows "No school 🎉" / "No classes" instead of dishes; the triturat page
  still lists a dish on 19 Oct — keep it in `raw`, status wins.

### Berenars — planned, not built: `data/berenars-2026-27.json` (static, once per school year)
Fixed weekly rotation for Infantil + 1st cycle Primary: Mon apple · Tue tomato & cheese sandwich · Wed pear ·
Thu banana · Fri tomato, olive & cheese sandwich (allergen notes kept). CA PDF is the source (ES differs slightly).
Re-check when "Berenars-2027-28.pdf" appears.

## On the phone (`localStorage`, prefix `school-menu.`)
| Key | What |
|---|---|
| `lang` | `"ca"`, `"es"` or `"en"` (moved once from Menú Mellis's `menu-mellis.lang`) |
| `newsSeen` | the newest news id the family has seen |
| `lastVersion` | the version that ran last time (to say "updated"); not in the backup |
| `backupAt` | when the last copy was exported or imported (the kit's note; not in the backup) |

`sessionStorage` `school-menu.intro`: the intro played in this app open. Service worker cache: `school-menu-<version>`.

### `data/lines.json`: Gus's line pools, keyed by moment
`today`, `ahead`, `past`, `weekend`, `holiday`, `noClasses`, `missing`, `oops`, `poke`, `secret` (the kit's five-tap secret): `{ "ca": […], "es": […], "en": […] }`, the same number per
language; 12 words at most, no emoji, symbols or digits. `menu.js` `mood()` picks the pool and the pose.

### `data/news.json`: What's new, newest first
`[{ "id": 5, "version": "1.0.0", "date": "2026-12-05", "emoji": "🍲", "text": { "ca": "…", "es": "…", "en": "…" } }]`

## Build order
1. ✅ Repo + Pages + static shell with hand-made `2026-10.json` for `general` (0.1.0).
2. ✅ `/update-menu` command + validator → full October file, all 15 variants (0.2.0).
3. ✅ Watcher Action + issue flow (0.3.0, link-only since 0.3.1).
4. ✅ New look and animations (0.4.0), PWA (0.5.0), share (0.7.0).
5. ✅ First real run on the November PDF (0.6.0): diet menus dropped, general menu only.
6. ✅ School Menu on the RV Labs skeleton with Gus (1.0.0).
7. ✅ On the RV Labs kit: costumes, Your data, secrets, the phone check (1.1.0).

## Open questions
- Should the Today card also show tomorrow's first dish as a teaser at night (after ~18:00)?
- Berenars (the afternoon snack rotation) are described above but not built.
