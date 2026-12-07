// The one screen: a day's school lunch (one emoji and one colour per course) and the dinner idea, with Gus and his line
// on top. Opens on today, or on the next school day (a weekend opens on Monday). ‹ › arrows, keyboard arrows and a
// swipe move between days, across months. Past the last loaded day: "this menu isn't loaded yet" and the official PDF.
// The rules are in menu.js (pure, tested); the motion is in fx.js.
(() => {
  const { T, t, esc, $, view, routes, acts } = App;
  const SCHOOL_PAGE = 'https://www.cide.es/espai-migdia-menjadors/';
  // Only the general menu is published; ?menu=<id> still picks another variant if the data has one.
  const VARIANT = new URLSearchParams(location.search).get('menu') || 'general';

  Object.assign(T, {
    today: { ca: 'Avui', es: 'Hoy', en: 'Today' },
    tomorrow: { ca: 'Demà', es: 'Mañana', en: 'Tomorrow' },
    yesterday: { ca: 'Ahir', es: 'Ayer', en: 'Yesterday' },
    lunch: { ca: 'Per dinar', es: 'Para comer', en: 'For lunch' },
    dinner: { ca: 'I per sopar…', es: 'Y para cenar…', en: 'And for dinner…' },
    holiday: { ca: 'Festiu, no hi ha escola', es: 'Festivo, no hay cole', en: 'Holiday, no school' },
    noClasses: { ca: 'No hi ha classes', es: 'No hay clases', en: 'No classes' },
    holidayTitle: { ca: 'Festa!', es: '¡Fiesta!', en: 'Day off!' },
    noClassesTitle: { ca: 'A casa!', es: '¡En casa!', en: 'Home day!' },
    missing: { ca: 'Aquest menú encara no està carregat.', es: 'Este menú aún no está cargado.', en: 'This menu isn’t loaded yet.' },
    openPdf: { ca: 'Obre el menú oficial', es: 'Abre el menú oficial', en: 'Open the official menu' },
    menuError: { ca: 'No s’ha pogut carregar el menú.', es: 'No se ha podido cargar el menú.', en: 'Couldn’t load the menu.' },
    fromGeneral: { ca: 'Del menú general', es: 'Del menú general', en: 'From the general menu' },
    pdf: { ca: 'PDF oficial', es: 'PDF oficial', en: 'Official PDF' },
    share: { ca: 'Comparteix el menú', es: 'Comparte el menú', en: 'Share the menu' },
    shareDinner: { ca: 'Per sopar', es: 'Para cenar', en: 'For dinner' },
    cardTitle: { ca: 'El menú del menjador', es: 'El menú del comedor', en: 'The school lunch menu' },
    card_today: { ca: 'Avui al menjador', es: 'Hoy en el comedor', en: 'Today’s school lunch' },
    card_tomorrow: { ca: 'Demà al menjador', es: 'Mañana en el comedor', en: 'Tomorrow’s school lunch' },
    card_yesterday: { ca: 'Ahir al menjador', es: 'Ayer en el comedor', en: 'Yesterday’s school lunch' },
    cardLink: { ca: 'Cada dia a School Menu: {url}', es: 'Cada día en School Menu: {url}', en: 'Every day on School Menu: {url}' },
    prevDay: { ca: 'Dia anterior', es: 'Día anterior', en: 'Previous day' },
    nextDay: { ca: 'Dia següent', es: 'Día siguiente', en: 'Next day' },
    days: { ca: 'Dies', es: 'Días', en: 'Days' },
    read: { ca: 'Llegeix-m’ho', es: 'Léemelo', en: 'Read it to me' },
    readStop: { ca: 'Calla', es: 'Para', en: 'Stop' },
    lunchRead: { ca: 'Per dinar', es: 'Para comer', en: 'For lunch' },
    dinnerRead: { ca: 'I per sopar', es: 'Y para cenar', en: 'And for dinner' },
    mute: { ca: 'Silenci', es: 'Silencio', en: 'Mute' },
  });

  let days = [];          // [{ key, day, source }], sorted
  let variantName = null; // { ca, es, en } from data/variants.json
  let pos = 0;            // index into days; days.length = "next month not loaded yet"
  let today = Menu.todayKey();
  let failed = false;
  let moodNow = null;     // { line, pose } of the day on screen

  App.before(async () => {
    try {
      const get = (u) => fetch(`data/${u}`, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(u); return r.json(); });
      const [index, variants] = await Promise.all([get('index.json'), get('variants.json')]);
      variantName = (variants.find((v) => v.id === VARIANT) || variants[0]).name;
      days = Menu.collect(await Promise.all(index.months.map((m) => get(`${m}.json`))), VARIANT);
      pos = Menu.startPos(days, today);
    } catch { failed = true; }
  });

  const monthName = (key) => App.dateFmt(key, { month: 'long', year: 'numeric' });
  const dayName = (key) => App.dateFmt(key, { weekday: 'long', day: 'numeric', month: 'long' });

  function dishList(items, withRoles) {
    return `<ol class="dishes">${items.map((c, i) => `
      <li class="${withRoles ? c.role : ''}" style="--i:${i}"><span class="e" aria-hidden="true">${c.emoji}</span>
      <span class="t"><span class="name">${esc(t(c.text))}</span>${c.note ? `<small>${esc(t(c.note))}</small>` : ''}</span></li>`).join('')}</ol>`;
  }
  const pdfButton = () => `<a class="btn" href="${SCHOOL_PAGE}" target="_blank" rel="noopener">${esc(t('openPdf'))} ↗</a>`;

  routes.home = {
    render() {
      view.innerHTML = `
        <nav class="daybar" aria-label="${esc(t('days'))}">
          <button type="button" class="arrow" id="prev" data-act="day" data-step="-1" aria-label="${esc(t('prevDay'))}">‹</button>
          <h1 class="daytitle"><span class="rel" id="rel"></span><span class="date" id="date"></span></h1>
          <button type="button" class="arrow" id="next" data-act="day" data-step="1" aria-label="${esc(t('nextDay'))}">›</button>
        </nav>
        <section class="hero">
          <button type="button" class="mascot" id="heroMascot" data-act="mascot" aria-label="${esc(t('mascotLabel'))}"></button>
          <div class="talk">
            <p class="bubble kit-bubble" id="bubble" data-tail="left"></p>
            <div class="voice">
              <button type="button" class="btn small read" id="readBtn" data-act="read"></button>
              <button type="button" class="btn small mute" id="muteBtn" data-act="mute" aria-label="${esc(t('mute'))}"></button>
            </div>
          </div>
        </section>
        <div class="day" id="day"></div>
        <div class="after">
          <p class="source" id="source"></p>
          <button type="button" class="btn share-btn" id="shareBtn" data-act="share">📤 ${esc(t('share'))}</button>
          ${App.newsCard()}
        </div>`;
      show('up');
    },
  };

  // Draws the day at `pos`: the day bar, Gus and his line, the cards. dir: 'up' (opening), 1 or -1 (a day change).
  function show(dir) {
    const dayEl = $('day');
    if (!dayEl) return;
    if (reading) stopReading();
    const entry = days[pos];
    $('prev').disabled = failed || pos <= 0;
    $('next').disabled = failed || pos >= days.length;
    $('shareBtn').hidden = failed || !entry;
    let html = '', source = '';
    if (failed) {
      $('rel').textContent = ''; $('date').textContent = '';
      html = `<section class="card missing"><div class="big" aria-hidden="true">⚠️</div><p>${esc(t('menuError'))}</p>${pdfButton()}</section>`;
      moodNow = { line: 'oops', pose: 'think' };
    } else if (!entry) {
      // Past the last loaded day: the next month's PDF hasn't been processed yet.
      $('rel').textContent = '';
      $('date').textContent = monthName(Menu.missingMonth(days, today));
      html = `<section class="card missing"><div class="big" aria-hidden="true">🗓️</div><p>${esc(t('missing'))}</p>${pdfButton()}</section>`;
      moodNow = Menu.mood(entry, today);
    } else {
      const { key, day } = entry;
      const r = Menu.rel(today, key);
      $('rel').textContent = r ? t(r) : '';
      $('date').textContent = dayName(key);
      if (day.status === 'school') {
        html += `<section class="card lunch"><h2><span aria-hidden="true">🍽️</span> ${esc(t('lunch'))}</h2>${dishList(day.courses, true)}</section>`;
      } else {
        const holiday = day.status === 'holiday';
        html += `<section class="card closed${holiday ? ' holiday' : ''}">${holiday ? App.fx.confetti() : ''}
          <div class="big" aria-hidden="true">${holiday ? '🎉' : '🏠'}</div>
          <h2>${esc(t(holiday ? 'holidayTitle' : 'noClassesTitle'))}</h2><p>${esc(t(holiday ? 'holiday' : 'noClasses'))}</p></section>`;
      }
      if (day.dinner) {
        const from = day.dinner.fromGeneral ? `<p class="from">${esc(t('fromGeneral'))}</p>` : '';
        html += `<section class="card dinner" style="--c:1"><h2><span aria-hidden="true">🌙</span> ${esc(t('dinner'))}</h2>${dishList(day.dinner.items, false)}${from}</section>`;
      }
      source = `${esc(t(variantName))} · <a href="${esc(entry.source.url)}" target="_blank" rel="noopener">${esc(t('pdf'))} ↗</a>`;
      moodNow = Menu.mood(entry, today);
    }
    dayEl.innerHTML = html;
    $('source').innerHTML = source;
    $('heroMascot').innerHTML = App.mascot(moodNow.pose);
    lineNow = App.say(moodNow.line);
    voiceButtons();
    if (dir) App.fx.dayIn(dayEl, dir);
  }

  // ---------- "read it to me": Gus says his line (recorded in Spanish), then the phone's voice reads the day's menu ----------
  let lineNow = '';      // Gus's line on screen
  let reading = 0;       // the read-aloud in progress (a turn number), 0 when none
  let turn = 0;
  // The mute button's icon, drawn in the text colour (an emoji speaker was too dark to see in dark mode): a speaker with a
  // sound wave, or with a cross while muted. Hidden from screen readers: the button's label ("Mute") and aria-pressed say it.
  const speaker = (muted) => `<svg class="speaker" data-muted="${muted}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">`
    + '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/>'
    + (muted ? '<path d="M16 9.5l5 5M21 9.5l-5 5"/>' : '<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>')
    + '</svg>';
  function voiceButtons() {
    const read = $('readBtn'), mute = $('muteBtn');
    if (!read) return;
    read.innerHTML = `<span aria-hidden="true">${reading ? '⏹' : '🔊'}</span> ${esc(t(reading ? 'readStop' : 'read'))}`;
    read.disabled = App.muted;
    read.setAttribute('aria-pressed', String(!!reading));
    mute.innerHTML = speaker(App.muted);
    mute.setAttribute('aria-pressed', String(App.muted));
  }
  function stopReading() {
    reading = 0;
    App.hush();
    voiceButtons();
  }
  function menuText() {
    const entry = days[pos];
    if (failed || !entry) return '';
    return Menu.readText(entry.day, { date: $('date').textContent, t,
      labels: { lunch: t('lunchRead'), dinner: t('dinnerRead'), holiday: t('holiday'), noClasses: t('noClasses') } });
  }
  acts.read = () => {
    if (reading) { stopReading(); return; }
    if (App.muted) return;
    const me = reading = ++turn;
    const done = () => { if (reading === me) { reading = 0; voiceButtons(); } };
    voiceButtons();
    App.sound('notice'); // a soft ding: the reading starts (Gus's line waits for it)
    const said = App.spoken + 1;
    App.speak(lineNow || $('bubble').textContent, { onEnd: () => {
      if (reading !== me) return;
      if (App.spoken !== said) { done(); return; } // something else was said in between (a secret): stop there
      const rest = menuText();
      if (rest) App.speak(rest, { onEnd: done }); else done();
    } });
  };
  acts.mute = () => {
    if (reading) stopReading();
    App.setMuted(!App.muted);
    voiceButtons();
  };

  function go(step) {
    const next = Math.min(days.length, Math.max(0, pos + step));
    if (failed || next === pos) { App.fx.springBack($('day')); return; }
    pos = next;
    App.fx.dayOut($('day'), step, () => show(step));
  }

  acts.day = (el) => go(Number(el.dataset.step));
  let poseBack = 0;
  acts.mascot = (el) => {
    App.fx.wiggle(el);
    if (reading) { reading = 0; voiceButtons(); } // his poke line cuts the reading
    App.hush();
    App.sound('jingle'); // Gus's kitchen bell; his poke line waits for it (App.speak)
    App.say('poke', null, { pose: 'cheer', speak: true });
    clearTimeout(poseBack);
    poseBack = setTimeout(() => { if ($('heroMascot') && moodNow) $('heroMascot').innerHTML = App.mascot(moodNow.pose); }, 2400);
  };
  // The share card (kit/share.js): the day's menu as an image, with Gus (in today's costume) on top: the date, the lunch
  // dishes, the dinner idea, and School Menu's name and address at the bottom. The tap opens a preview ("this is what you
  // send") with Share (where the phone has a share sheet) and Save image; the text that goes with it is the menu as the
  // app always shared it, with the link. Nothing is uploaded.
  acts.share = async () => {
    const entry = days[pos];
    if (failed || !entry) return;
    const { day, key } = entry;
    const dish = (c) => `${c.emoji} ${t(c.text)}`;
    const lines = day.status === 'school' ? day.courses.map(dish) : [t(day.status === 'holiday' ? 'holiday' : 'noClasses')];
    if (day.dinner) lines.push(`🌙 ${t('shareDinner')}: ${day.dinner.items.map((c, i) => { const d = t(c.text); return i ? d.charAt(0).toLocaleLowerCase(App.lang) + d.slice(1) : d; }).join(', ')}`);
    const r = Menu.rel(today, key);
    const url = (await Kit.app()).url || location.origin + location.pathname;
    const text = Menu.shareText(day, {
      head: `🍽️ ${App.NAME} · ${$('date').textContent}`, t,
      labels: { holiday: t('holiday'), noClasses: t('noClasses'), dinner: t('shareDinner') },
    });
    Kit.share.open({
      title: t(r ? `card_${r}` : 'cardTitle'),
      value: App.dateFmt(key, { day: 'numeric', month: 'short' }),
      label: App.dateFmt(key, { weekday: 'long' }),
      lines,
      pose: day.status === 'holiday' ? 'holiday' : 'cheer',
      text: `${text}\n\n${t('cardLink', { url })}`,
      file: `school-menu-${key}.png`,
    });
  };
  document.addEventListener('intro-end', () => App.fx.dayIn($('day'), 'up'));

  // ---------- keyboard and swipe, on the main screen only ----------
  const onHome = () => App.current === 'home' && !document.documentElement.classList.contains('kit-intro');
  document.addEventListener('keydown', (e) => {
    if (!onHome() || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
  });
  // A horizontal swipe anywhere on the page; the day follows the finger. Once the finger is clearly going sideways the
  // page's own scrolling is cancelled (touchmove preventDefault; style.css also allows only vertical panning), so a swipe
  // lifted at full speed leaves no fling behind: Chrome treats a tap that stops a fling as no click, and the ‹ › tapped
  // right after a swipe did nothing (any control: scripts/test-phone.mjs "swipe then tap").
  let touch = null;
  document.addEventListener('touchstart', (e) => {
    if (!onHome() || e.touches.length > 1) { touch = null; return; } // two fingers: a pinch, not a swipe
    const p = e.changedTouches[0];
    touch = { x: p.clientX, y: p.clientY, drag: false };
  }, { passive: true });
  document.addEventListener('touchmove', (e) => {
    if (!touch) return;
    if (e.touches.length > 1) { if (touch.drag) App.fx.springBack($('day')); touch = null; return; }
    const p = e.changedTouches[0];
    const dx = p.clientX - touch.x, dy = p.clientY - touch.y;
    if (!touch.drag && Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5) touch.drag = true;
    if (touch.drag) {
      if (e.cancelable) e.preventDefault();
      App.fx.drag($('day'), dx, dx < 0 ? $('next').disabled : $('prev').disabled);
    }
  }, { passive: false });
  document.addEventListener('touchend', (e) => {
    if (!touch) return;
    const p = e.changedTouches[0];
    const dx = p.clientX - touch.x, dy = p.clientY - touch.y, { drag } = touch;
    touch = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
    else if (drag) App.fx.springBack($('day'));
  }, { passive: true });
  document.addEventListener('touchcancel', () => { if (touch?.drag) App.fx.springBack($('day')); touch = null; });

  // Back to the right day when the app comes back to the screen on a later date.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Menu.todayKey() === today) return;
    today = Menu.todayKey();
    pos = Menu.startPos(days, today);
    if (App.current === 'home') show();
  });
})();
