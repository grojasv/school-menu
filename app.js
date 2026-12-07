// School Menu: the core (storage, languages, data, the mascot's lines, a tiny router) on the RV Labs kit (kit/, synced from
// rvlabs-skeleton, never edited here): the kit does the shared parts (languages, footer, install, What's new, the changelog,
// updates, backup, costumes, secrets, the voice), this file the app's own. No tabs, no bottom nav. The day screen lives in
// today.js and registers itself:
//   App.routes.home = { render() }    the main screen (#/ or no hash); #/news and #/changelog are here
//   App.acts[name] = (el, event) => … a tap on any element with data-act="name"
//   App.need('file', fallback)        a data/file.json to load before the first render
//   App.before(async () => …)         any other loading to finish before the first render
//   Object.assign(App.T, { key: { ca, es, en } })  strings (CA is this app's source and default language)
window.App = (() => {
  const VERSION = '1.4.3'; // keep in sync with CHANGELOG.md and CACHE in sw.js (scripts/validate.mjs checks)
  // The names below come from app.json (node kit/tools/app-json.mjs checks that they agree).
  const ID = 'school-menu'; // the repo name: intro key, cache name, URL
  const STORE = 'school-menu'; // the storage prefix: the repo name too
  const NAME = 'School Menu';
  const LANGS = ['ca', 'es', 'en'];
  const NATIVE = { ca: 'Català', es: 'Español', en: 'English' }; // each language in its own words
  // Menú Mellis, this app's old name, kept the language under this key, read once, moved under the new prefix and removed.
  // It shared grojasv.github.io with this app; at menu.rvlabs.app (1.4.2) that storage stays behind, so here it is only a fallback.
  const LEGACY_LANG = 'menu-mellis.lang';
  Kit.config({ id: ID, name: NAME, version: VERSION, prefix: STORE });

  const T = {
    mascotLabel: { ca: 'En Gus, l’olla xef', es: 'Gus, la olla chef', en: 'Gus, the chef pot' },
    updated: { ca: 'Versió nova {v}! Mira les novetats.', es: '¡Nueva versión {v}! Mira las novedades.', en: 'New version {v}! Have a look at what’s new.' },
    bkLang: { ca: 'Idioma: {l}', es: 'Idioma: {l}', en: 'Language: {l}' },
    bkNews: { ca: 'Novetats vistes fins a la {v}', es: 'Novedades vistas hasta la {v}', en: 'What’s new seen up to {v}' },
    bkMute: { ca: 'Sense so', es: 'Sin sonido', en: 'Sound off' },
  };
  // The kit's strings in this app's own words: the install help as School Menu always said it, and an honest note on
  // what "Your data" holds here (the language, the sound, the voice and the news seen).
  Kit.strings({
    installOther: { ca: 'Obre el menú del navegador (⋮) i tria «Instal·la l’aplicació» o «Afegeix a la pantalla d’inici».', es: 'Abre el menú del navegador (⋮) y elige «Instalar aplicación» o «Añadir a pantalla de inicio».', en: 'Open the browser menu (⋮) and choose “Install app” or “Add to Home screen”.' },
    installIOS: { ca: 'A l’iPhone: toca Compartir ⬆︎ i després «Afegeix a la pantalla d’inici».', es: 'En el iPhone: toca Compartir ⬆︎ y luego «Añadir a pantalla de inicio».', en: 'On iPhone: tap Share ⬆︎, then “Add to Home Screen”.' },
    bkHint: { ca: 'Aquesta app només desa, en aquest telèfon, l’idioma triat, si en Gus parla o calla, la veu triada i quines novetats ja has vist. Amb una còpia ho pots passar a un altre telèfon.', es: 'Esta app solo guarda, en este teléfono, el idioma elegido, si Gus habla o calla, la voz elegida y qué novedades ya has visto. Con una copia puedes pasarlo a otro teléfono.', en: 'This app only keeps your language, whether Gus talks or keeps quiet, the voice you picked and which news you have seen, on this phone. A copy moves them to another phone.' },
  });

  // ---------- storage and languages (the kit: one prefix; the saved choice, else the old app's, else the phone's, else English) ----------
  const store = Kit.store(STORE);
  let migrated = false;
  if (!LANGS.includes(store.get('lang'))) {
    let old = null;
    try { old = localStorage.getItem(LEGACY_LANG); localStorage.removeItem(LEGACY_LANG); } catch { /* private mode */ }
    if (LANGS.includes(old)) { store.set('lang', old); migrated = true; }
  }
  const L = Kit.i18n({ langs: LANGS, store, strings: T });
  const t = L.t;
  const fill = Kit.fill;
  const esc = Kit.esc;
  const $ = (id) => document.getElementById(id);
  const view = $('view'), foot = $('foot'), toastEl = $('toast');
  const dateFmt = (iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => new Intl.DateTimeFormat(Kit.locale(L.lang), { ...opts, timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));
  const calm = Kit.calm;

  // ---------- data: data/<name>.json and other loading, done once before the first render ----------
  const data = {};
  const wanted = { lines: {}, news: [] };
  const need = (name, fallback) => { wanted[name] = fallback; };
  const tasks = [];
  const before = (fn) => { tasks.push(fn); };
  // What's new: filled once data/news.json is in. itemClass 'card': the entries keep Gus's chunky card look.
  let news = Kit.news.create({ items: [], store, itemClass: 'card' });

  // ---------- the mascot: lines, bubble, toast ----------
  const mascot = (pose) => (window.Mascot ? window.Mascot.svg(pose) : '');
  const lastLine = {};
  // A random line from data/lines.json, never the same one twice in a row. Falls back to T[key].
  function line(key, vars) {
    const pool = data.lines?.[key]?.[L.lang] || data.lines?.[key]?.ca;
    if (!pool?.length) return t(key, vars);
    let i = Math.floor(Math.random() * pool.length);
    if (pool.length > 1 && i === lastLine[key]) i = (i + 1) % pool.length;
    lastLine[key] = i;
    return fill(pool[i], vars);
  }
  let toastTimer = 0;
  function toast(text, { pose = 'cheer', ms = 4200 } = {}) {
    toastEl.innerHTML = `<span class="toast-head">${window.Mascot ? window.Mascot.head(pose) : ''}</span><span>${esc(text)}</span>`;
    toastEl.hidden = false;
    toastEl.classList.remove('show'); void toastEl.offsetWidth; toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, ms);
  }
  // ---------- Gus's voice (kit/speech.js): his own lines are recorded in Spanish (speech/), everything else, and Catalan and
  // English, is read by the phone's best voice. Only ever after a tap. One mute, remembered (school-menu.mute). ----------
  let muted = store.get('mute') === true;
  Kit.speech.start({ id: ID, prefix: STORE,
    onStart: () => document.body.classList.add('talking'), onEnd: () => document.body.classList.remove('talking') });
  // Gus's sounds (kit/sound.js): his jingle, a kitchen bell (app.json "sound"), when he is tapped, and a soft ding when
  // "read it to me" starts. Nothing else sounds: changing the day, the language or any other button stays silent. The same
  // mute as the voice silences them and the vibration that comes with them; nothing sounds before the first tap.
  Kit.sound.start({ muted: () => muted });
  // Says a text aloud unless muted. onEnd: the line is over (ended, cut or muted), once. A line asked for while a kit sound
  // still plays (the jingle) waits for it: the voice never talks over the bell.
  let spoken = 0; // how many lines were started: a line that follows another checks nothing else spoke in between
  let pending = 0, pendingEnd = null;
  function cancelPending() {
    clearTimeout(pending);
    const end = pendingEnd;
    pending = 0; pendingEnd = null;
    end?.();
  }
  function speak(text, { onEnd } = {}) {
    spoken++;
    cancelPending();
    if (muted || !text) { onEnd?.(); return; }
    const go = () => {
      pending = 0; pendingEnd = null;
      Kit.speech.say(text, { lang: L.lang, onEnd }).catch(() => { document.body.classList.remove('talking'); });
    };
    const wait = Kit.sound.left();
    if (wait > 0) { pendingEnd = onEnd || null; pending = setTimeout(go, wait); } else go();
  }
  // Silence now: the line being said and one still waiting for a sound.
  function hush() { cancelPending(); Kit.speech.stop(); }
  // A moment's sound (kit/sound.js): → ms it lasts, 0 when nothing plays (muted, before the first tap, no Web Audio).
  const sound = (name) => { try { return Kit.sound.play(name) || 0; } catch { return 0; } };
  function setMuted(on) {
    muted = !!on;
    store.set('mute', muted);
    if (muted) { hush(); Kit.sound.stop(); }
    document.dispatchEvent(new Event('mute-change'));
  }

  // Gus says a text: in the main screen's bubble when it is there, else in a toast; aloud too with { speak: true }.
  function show(text, { pose, speak: aloud } = {}) {
    const bubble = $('bubble');
    if (bubble) {
      bubble.textContent = text;
      bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
      if (pose && $('heroMascot')) $('heroMascot').innerHTML = mascot(pose);
    } else toast(text, { pose });
    if (aloud) speak(text);
    return text;
  }
  // Gus says a line from data/lines.json.
  const say = (key, vars, opts) => show(line(key, vars), opts);
  Kit.config({ say: (text) => show(text, { pose: 'cheer', speak: true }), toast: (text) => toast(text) }); // the kit speaks through Gus (the secrets, a backup restored)

  // ---------- secrets: five quick taps on Gus (his own poke line and wiggle still happen on every tap), the Konami
  // code or a long press on the version for the party. Never while the app is busy or the intro plays. ----------
  // The secret and the party bring no sounds of their own: the tap on Gus already rang his bell (a quiet utility, no fanfares).
  Kit.secrets.start({ mascot: '#heroMascot', line: () => line('secret'), sound: () => {}, isBusy: () => Kit.update.isBusy() || Kit.intro.on });

  // ---------- routes and actions ----------
  const routes = {}, acts = {};
  const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (el && acts[el.dataset.act]) acts[el.dataset.act](el, e);
  });

  // A small card for the main screen when there is news the family has not seen.
  function newsCard() {
    const fresh = news.fresh();
    return fresh ? `<a class="card news-card" href="#/news"><span class="pill">${esc(Kit.t('newsFresh'))}</span> <span aria-hidden="true">${esc(fresh.emoji)}</span> ${esc(t(fresh.text))}</a>` : '';
  }

  let current = '';
  function route() {
    if (!loaded) return;
    const [, name = 'home', arg] = location.hash.match(/^#\/([\w-]+)(?:\/(.+))?$/) || [];
    const r = routes[name] || routes.home;
    current = routes[name] ? name : 'home';
    document.body.dataset.route = current;
    toastEl.hidden = true;
    if (Kit.update.apply()) return; // a new version arrived while the app was busy: it reloads now
    r.render(arg ? decodeURIComponent(arg) : undefined);
    window.scrollTo(0, 0);
  }

  // ---------- What's new (data/news.json, for families) and the changelog (CHANGELOG.md, technical): the kit draws both ----------
  routes.news = { render() { news.page(view); footer.render(); } };
  routes.changelog = { render() { Kit.news.changelog(view); } };

  // ---------- shell: footer (install, version, What's new, More, RV Labs), language. The footer redraws itself on a
  // language change; it is drawn again by hand only when the news dot may change (news loaded, What's new seen). ----------
  const footer = Kit.footer.mount(foot, { news: { href: '#/news', unseen: () => news.unseen() } });
  L.switcher(document.querySelector('.langs'));
  L.onChange(() => { $('brandHead')?.setAttribute('title', t('mascotLabel')); route(); });
  window.addEventListener('hashchange', route);
  if ($('brandHead') && window.Mascot) $('brandHead').innerHTML = window.Mascot.head('idle');

  // ---------- backup: "Your data" in the footer's More sheet. Small and honest: the language and the news seen
  // (lastVersion stays out, app.json backup.skip). The file says so before an import replaces anything. ----------
  Kit.backup.start({
    describe: (d) => {
      const seen = (data.news || []).find((n) => n.id === d.newsSeen);
      return [LANGS.includes(d.lang) && t('bkLang', { l: NATIVE[d.lang] }), seen && t('bkNews', { v: seen.version }), (d.mute === true || d.mute === 'true') && t('bkMute')];
    },
  });

  // ---------- seasonal costumes: app.json says where they go on Gus (a Santa hat in place of the chef's hat, …) ----------
  Kit.season.start();

  // ---------- updates: the kit checks on return and reloads once, never while busy (App.busy) ----------
  Kit.update.start();

  let loaded = false;
  const get = (name, d) => fetch(`data/${name}.json`, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(name); return r.json(); }).catch(() => d);
  // Runs after every script has registered its routes and data.
  window.addEventListener('DOMContentLoaded', () => {
    const names = Object.keys(wanted);
    Promise.all([...names.map((n) => get(n, wanted[n])), ...tasks.map((fn) => Promise.resolve().then(fn).catch(() => { /* the feature shows its own error */ }))]).then((all) => {
      names.forEach((n, i) => { data[n] = all[i]; });
      // A family coming from Menú Mellis has not seen the news since: show them, starting with the rename.
      // Everyone else: a first visit counts everything as seen (the kit's rule).
      const before = migrated && store.get('newsSeen') == null ? (data.news || []).find((n) => /^0\./.test(n.version)) : null;
      if (before) store.set('newsSeen', before.id);
      news = Kit.news.create({ items: data.news, store, itemClass: 'card' });
      loaded = true;
      footer.render(); // the news dot, now that the news are in
      L.set(L.lang);
      if (Kit.update.justUpdated({ version: VERSION, store })) setTimeout(() => toast(t('updated', { v: VERSION }), { pose: 'cheer' }), Kit.intro.on ? 2400 : 600);
    });
  });

  return {
    VERSION, ID, STORE, NAME, LANGS, T, t, esc, $, view, store, data, need, before, mascot, line, say, show, toast, calm, speak, hush, sound, setMuted,
    routes, acts, go, route, dateFmt, newsCard, busy: (on, who) => Kit.update.busy(on, who),
    get lang() { return L.lang; },
    get muted() { return muted; },
    get spoken() { return spoken; },
    get current() { return current; },
  };
})();
