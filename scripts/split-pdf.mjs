// Splits the menu PDF into one file per page and lists each page's title, so Claude can read the pages one by one
// (the Read tool takes at most 10 pages per PDF, and this Mac has no pdftoppm).
//   node scripts/split-pdf.mjs <menu.pdf> <out-dir>
// Prints one line per page: "<file>\t<title>\t<month line>". Titles come from the text layer (pdf.js), which is fine for
// headers; the day grid itself must be read from the page image (the text layer mixes the weekday columns).
// Node only: pdf-lib writes the pages, pdfjs-dist reads the text (both dev dependencies, `npm install` once).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const [src, out] = process.argv.slice(2);
if (!src || !out) { console.error('usage: node scripts/split-pdf.mjs <menu.pdf> <out-dir>'); process.exit(1); }
mkdirSync(out, { recursive: true });
const bytes = readFileSync(src);

// The page's text as lines, top to bottom: items on the same baseline (±2 pt) join, left to right.
async function lines(page) {
  const { items } = await page.getTextContent();
  const rows = [];
  for (const it of items) {
    if (!it.str.trim()) continue;
    const [x, y] = [it.transform[4], it.transform[5]];
    let row = rows.find((r) => Math.abs(r.y - y) <= 2);
    if (!row) rows.push(row = { y, parts: [] });
    row.parts.push({ x, s: it.str });
  }
  return rows.sort((a, b) => b.y - a.y)
    .map((r) => r.parts.sort((a, b) => a.x - b.x).map((p) => p.s).join(' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

const whole = await PDFDocument.load(bytes);
const task = getDocument({ data: new Uint8Array(bytes), verbosity: 0, useSystemFonts: true, isEvalSupported: false });
const text = await task.promise;
for (let i = 0; i < whole.getPageCount(); i++) {
  const one = await PDFDocument.create();
  const [page] = await one.copyPages(whole, [i]);
  one.addPage(page);
  const file = join(out, `p${String(i + 1).padStart(2, '0')}.pdf`);
  writeFileSync(file, await one.save());
  const l = await lines(await text.getPage(i + 1));
  // Title = the lines before the "<MONTH> <YEAR>" line (some titles wrap onto two lines).
  let m = l.slice(0, 4).findIndex((s) => /\b20\d\d\b/.test(s));
  if (m < 0) m = 1;
  console.log(`${file}\t${l.slice(0, m).join(' ')}\t${l[m] || ''}`);
}
await task.destroy();
