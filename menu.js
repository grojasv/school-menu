/* School Menu: the pure rules, no DOM. UMD, so scripts/test.mjs requires it as it is.
 * Browser: <script src="menu.js"></script> then Menu.startPos(days, today).
 * Dates are plain 'YYYY-MM-DD' strings in Madrid time; Date objects only at noon UTC, so summer time never shifts a day. */
(function (root) {
  'use strict';

  const TZ = 'Europe/Madrid';

  // Today's date in Madrid, whatever the phone's time zone.
  function todayKey(now = new Date()) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(now).map((x) => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}`;
  }
  const toDate = (key) => new Date(`${key}T12:00:00Z`);
  const keyOf = (d) => d.toISOString().slice(0, 10);
  const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
  const isWeekend = (key) => [0, 6].includes(toDate(key).getUTCDay());

  // Every day of one menu from the loaded month files (data/YYYY-MM.json), sorted: [{ key, day, source }].
  // A month without that variant falls back to the general menu.
  function collect(months, variant = 'general') {
    const days = [];
    for (const m of months) {
      const v = m.variants?.[variant] || m.variants?.general;
      if (!v) continue;
      for (const [key, day] of Object.entries(v.days)) days.push({ key, day, source: m.source });
    }
    return days.sort((a, b) => a.key.localeCompare(b.key));
  }

  // The day the app opens on: today, else the next day in the menu (a weekend opens on Monday).
  // days.length means "past the last loaded day": the next month's menu is not loaded yet.
  function startPos(days, today) {
    const i = days.findIndex((d) => d.key >= today);
    return i === -1 ? days.length : i;
  }

  // The first day of the month whose menu is missing: the month after the last loaded day, or this month if that is
  // already over.
  function missingMonth(days, today) {
    const last = days.length ? days[days.length - 1].key : null;
    const next = last && keyOf(new Date(Date.UTC(+last.slice(0, 4), +last.slice(5, 7), 1, 12)));
    return next && next > today ? next : `${today.slice(0, 7)}-01`;
  }

  // The little label over the date.
  function rel(today, key) {
    const d = daysBetween(today, key);
    return d === 0 ? 'today' : d === 1 ? 'tomorrow' : d === -1 ? 'yesterday' : '';
  }

  // What Gus says and how he looks for the day on screen (entry undefined: the menu is not loaded yet).
  // Line keys are the pools in data/lines.json; poses are in mascot.js.
  function mood(entry, today) {
    if (!entry) return { line: 'missing', pose: 'think' };
    if (entry.day.status === 'holiday') return { line: 'holiday', pose: 'holiday' };
    if (entry.day.status === 'no-classes') return { line: 'noClasses', pose: 'holiday' };
    const d = daysBetween(today, entry.key);
    if (d === 0) return { line: 'today', pose: 'idle' };
    if (d > 0 && d <= 2 && isWeekend(today)) return { line: 'weekend', pose: 'cheer' }; // Saturday or Sunday, Monday on screen
    return d > 0 ? { line: 'ahead', pose: 'idle' } : { line: 'past', pose: 'idle' };
  }

  // The text the share button sends: a heading, the lunch (or why there is none), then the dinner idea.
  //   t: the app's translate function; labels: { holiday, noClasses, dinner } in the current language.
  function shareText(day, { head, t, labels }) {
    const lines = [head];
    if (day.status === 'school') lines.push(...day.courses.map((c) => `${c.emoji} ${t(c.text)}`));
    else lines.push(day.status === 'holiday' ? labels.holiday : labels.noClasses);
    if (day.dinner) lines.push('', `🌙 ${labels.dinner}:`, ...day.dinner.items.map((c) => `${c.emoji} ${t(c.text)}`));
    return lines.join('\n');
  }

  // What the phone's voice reads after Gus's own line (the "read it to me" button): the day, then each dish as a sentence of
  // its own, then the dinner idea. Whole sentences, no emoji, no symbols: text-to-speech reads them badly.
  // labels: { lunch, dinner, holiday, noClasses }, already in the language.
  function readText(day, { date, t, labels }) {
    const say = (s) => String(s).replace(/[…:.\s]+$/u, '').trim();
    const parts = [date];
    if (day.status === 'school') parts.push(labels.lunch, ...day.courses.map((c) => t(c.text)));
    else parts.push(day.status === 'holiday' ? labels.holiday : labels.noClasses);
    if (day.dinner) parts.push(labels.dinner, ...day.dinner.items.map((c) => t(c.text)));
    return parts.map(say).filter(Boolean).map((s) => `${s.charAt(0).toUpperCase()}${s.slice(1)}.`).join(' ');
  }

  const Menu = { TZ, todayKey, toDate, keyOf, daysBetween, isWeekend, collect, startPos, missingMonth, rel, mood, shareText, readText };
  if (typeof module === 'object' && module.exports) module.exports = Menu;
  else root.Menu = Menu;
})(typeof self !== 'undefined' ? self : this);
