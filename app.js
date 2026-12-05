// School Menu: the core (storage, languages, data, the mascot's lines, a tiny router, footer, install, updates),
// What's new and the changelog. The RV Labs skeleton's shell, cut to what a one-screen app uses: no tabs, no bottom
// nav, no sound. The day screen lives in today.js and registers itself:
//   App.routes.home = { render() }    the main screen (#/ or no hash); #/news and #/changelog are here
//   App.acts[name] = (el, event) => … a tap on any element with data-act="name"
//   App.need('file', fallback)        a data/file.json to load before the first render
//   App.before(async () => …)         any other loading to finish before the first render
//   Object.assign(App.T, { key: { ca, es, en } })  strings (CA is this app's source and default language)
window.App = (() => {
  const VERSION = '1.0.0'; // keep in sync with CHANGELOG.md and CACHE in sw.js (scripts/validate.mjs checks)
  const ID = 'school-menu'; // the repo name: intro key, cache name, URL
  const STORE = 'school-menu'; // the storage prefix: the repo name too
  const NAME = 'School Menu';
  const LANGS = ['ca', 'es', 'en'];
  const LOCALE = { ca: 'ca-ES', es: 'es-ES', en: 'en-GB' };
  // Menú Mellis, this app's old name, kept the language under this key. Same origin (grojasv.github.io), so it is
  // read once, moved under the new prefix and removed.
  const LEGACY_LANG = 'menu-mellis.lang';

  const T = {
    back: { ca: '‹ Torna', es: '‹ Volver', en: '‹ Back' },
    loadError: { ca: 'No s’ha pogut carregar.', es: 'No se ha podido cargar.', en: 'Couldn’t load it.' },
    install: { ca: 'Instal·la l’app', es: 'Instala la app', en: 'Install the app' },
    installOther: { ca: 'Obre el menú del navegador (⋮) i tria «Instal·la l’aplicació» o «Afegeix a la pantalla d’inici».', es: 'Abre el menú del navegador (⋮) y elige «Instalar aplicación» o «Añadir a pantalla de inicio».', en: 'Open the browser menu (⋮) and choose “Install app” or “Add to Home screen”.' },
    installIOS: { ca: 'A l’iPhone: toca Compartir ⬆︎ i després «Afegeix a la pantalla d’inici».', es: 'En el iPhone: toca Compartir ⬆︎ y luego «Añadir a pantalla de inicio».', en: 'On iPhone: tap Share ⬆︎, then “Add to Home Screen”.' },
    news: { ca: 'Novetats', es: 'Novedades', en: 'What’s new' },
    newsFresh: { ca: 'Novetat', es: 'Novedad', en: 'New' },
    changelog: { ca: 'Registre tècnic de canvis', es: 'Registro técnico de cambios', en: 'Technical changelog' },
    mascotLabel: { ca: 'En Gus, l’olla xef', es: 'Gus, la olla chef', en: 'Gus, the chef pot' },
    updated: { ca: 'Versió nova {v}! Mira les novetats.', es: '¡Nueva versión {v}! Mira las novedades.', en: 'New version {v}! Have a look at what’s new.' },
  };

  // ---------- storage: every key under one prefix, the repo name ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem(`${STORE}.${k}`); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(`${STORE}.${k}`, JSON.stringify(v)); } catch { /* private mode */ } },
    del(k) { try { localStorage.removeItem(`${STORE}.${k}`); } catch { /* private mode */ } },
  };

  // ---------- language: the saved choice, else the old app's, else the phone's, else Catalan ----------
  let migrated = false;
  if (!LANGS.includes(store.get('lang'))) {
    let old = null;
    try { old = localStorage.getItem(LEGACY_LANG); localStorage.removeItem(LEGACY_LANG); } catch { /* private mode */ }
    if (LANGS.includes(old)) { store.set('lang', old); migrated = true; }
  }
  const guess = (navigator.language || '').slice(0, 2);
  let lang = LANGS.includes(store.get('lang')) ? store.get('lang') : LANGS.includes(guess) ? guess : 'ca';
  // {x} placeholders are filled from vars.
  const fill = (s, vars) => { if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v); return s; };
  // t('key') reads T; t({ ca, es, en }) reads the object.
  function t(o, vars) {
    const src = typeof o === 'string' ? T[o] : o;
    return fill((src && (src[lang] ?? src.ca)) || (typeof o === 'string' ? o : ''), vars);
  }
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = (id) => document.getElementById(id);
  const view = $('view'), foot = $('foot'), toastEl = $('toast');
  const dateFmt = (iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) => new Intl.DateTimeFormat(LOCALE[lang], { ...opts, timeZone: 'UTC' }).format(new Date(`${iso}T12:00:00Z`));
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- data: data/<name>.json and other loading, done once before the first render ----------
  const data = {};
  const wanted = { lines: {}, news: [] };
  const need = (name, fallback) => { wanted[name] = fallback; };
  const tasks = [];
  const before = (fn) => { tasks.push(fn); };

  // ---------- the mascot: lines, bubble, toast ----------
  const mascot = (pose) => (window.Mascot ? window.Mascot.svg(pose) : '');
  const lastLine = {};
  // A random line from data/lines.json, never the same one twice in a row. Falls back to T[key].
  function line(key, vars) {
    const pool = data.lines?.[key]?.[lang] || data.lines?.[key]?.ca;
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
  // The mascot says a line: in the main screen's bubble when it is there, else in a toast. No voice in this app.
  function say(key, vars, { pose } = {}) {
    const text = line(key, vars), bubble = $('bubble');
    if (bubble) {
      bubble.textContent = text;
      bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
      if (pose && $('heroMascot')) $('heroMascot').innerHTML = mascot(pose);
    } else toast(text, { pose });
    return text;
  }

  // ---------- routes and actions ----------
  const routes = {}, acts = {};
  const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (el && acts[el.dataset.act]) acts[el.dataset.act](el, e);
  });

  // News the player has not seen yet. A first visit counts everything as seen: nothing is new to a new player.
  const latestNews = () => (data.news || []).reduce((m, n) => Math.max(m, n.id), 0);
  const unseenNews = () => latestNews() > store.get('newsSeen', 0);
  // A small card for the main screen when there is news the player has not seen.
  function newsCard() {
    const fresh = unseenNews() ? data.news.find((n) => n.id === latestNews()) : null;
    return fresh ? `<a class="card news-card" href="#/news"><span class="pill">${esc(t('newsFresh'))}</span> <span aria-hidden="true">${esc(fresh.emoji)}</span> ${esc(t(fresh.text))}</a>` : '';
  }

  let current = '';
  function route() {
    if (!loaded) return;
    const [, name = 'home', arg] = location.hash.match(/^#\/([\w-]+)(?:\/(.+))?$/) || [];
    const r = routes[name] || routes.home;
    current = routes[name] ? name : 'home';
    document.body.dataset.route = current;
    toastEl.hidden = true;
    if (reloadPending && !busy) { location.reload(); return; } // a new version arrived while the app was busy
    r.render(arg ? decodeURIComponent(arg) : undefined);
    window.scrollTo(0, 0);
  }

  // ---------- What's new (data/news.json, for players) and the changelog (CHANGELOG.md, technical) ----------
  routes.news = {
    render() {
      store.set('newsSeen', latestNews());
      renderFoot();
      view.innerHTML = `<a class="back" href="#/">${esc(t('back'))}</a>
        <h1 class="title">${esc(t('news'))}</h1>
        <ul class="news">${(data.news || []).map((n) => `<li class="card"><span class="news-emoji" aria-hidden="true">${esc(n.emoji)}</span>
          <div><small>v${esc(n.version)} · ${esc(dateFmt(n.date))}</small><p>${esc(t(n.text))}</p></div></li>`).join('')}</ul>
        <p class="center"><a href="#/changelog">${esc(t('changelog'))}</a></p>`;
    },
  };
  // A very small Markdown subset: headings, bullets, bold, code, links (as text).
  function md(src) {
    const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>').replace(/\[(.+?)\]\((https?:[^)]+)\)/g, '$1');
    let html = '', inList = false;
    for (const l of src.split('\n')) {
      const li = l.match(/^\s*- (.*)/);
      if (li) { html += `${inList ? '' : '<ul>'}<li>${inline(li[1])}</li>`; inList = true; continue; }
      if (inList) { html += '</ul>'; inList = false; }
      const h = l.match(/^(#{1,3}) (.*)/);
      if (h) html += `<h${h[1].length + 1}>${inline(h[2])}</h${h[1].length + 1}>`;
      else if (l.trim()) html += `<p>${inline(l)}</p>`;
    }
    return html + (inList ? '</ul>' : '');
  }
  routes.changelog = {
    render() {
      view.innerHTML = `<a class="back" href="#/news">${esc(t('back'))}</a><article class="card prose" id="clog"><p class="muted">…</p></article>`;
      fetch('CHANGELOG.md', { cache: 'no-cache' }).then((r) => r.text())
        .then((text) => { if ($('clog')) $('clog').innerHTML = md(text); })
        .catch(() => { if ($('clog')) $('clog').innerHTML = `<p>${esc(t('loadError'))}</p>`; });
    },
  };

  // ---------- shell: footer, install, language ----------
  let installEvent = null;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function renderFoot() {
    foot.innerHTML = `${standalone() ? '' : `<button class="btn small ghost" id="installBtn" type="button">📲 ${esc(t('install'))}</button>
      <p class="install-help" id="installHelp" hidden>${esc(t(isIOS() ? 'installIOS' : 'installOther'))}</p>`}
      <p class="ver"><a href="#/news">${esc(NAME)} v${VERSION} · ${esc(t('news'))}${unseenNews() ? '<i class="dot" aria-hidden="true"></i>' : ''}</a> · <a class="lab" href="https://rvlabs.app/">RV Labs</a></p>`;
    $('installBtn')?.addEventListener('click', async () => {
      if (!installEvent) { $('installHelp').hidden = !$('installHelp').hidden; return; }
      installEvent.prompt();
      await installEvent.userChoice;
      installEvent = null;
    });
  }
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; });
  window.addEventListener('appinstalled', () => { installEvent = null; renderFoot(); });
  function setLang(next) {
    lang = next;
    store.set('lang', next);
    document.documentElement.lang = next;
    document.querySelectorAll('.langs button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === next ? 'true' : 'false'));
    $('brandHead')?.setAttribute('title', t('mascotLabel'));
    renderFoot(); route();
  }
  document.querySelector('.langs').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-lang]');
    if (b) setLang(b.dataset.lang);
  });
  window.addEventListener('hashchange', route);
  if ($('brandHead') && window.Mascot) $('brandHead').innerHTML = window.Mascot.head('idle');

  // ---------- updates ----------
  // The browser checks sw.js on every open; we check again whenever the app comes back to the screen (an installed
  // app resumed from the background never reloads by itself). When a new version takes over, the page reloads once
  // to run the new code, but never while a feature says it is busy (App.busy(true)): it waits until it is free.
  let busy = false, reloadPending = false;
  function setBusy(b) {
    busy = !!b;
    if (!busy && reloadPending) location.reload();
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    let hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then((reg) => {
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => { /* offline */ }); });
    }).catch(() => { /* the offline cache is optional */ });
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // The first install claims a page that was running without a worker: the code is the same, so no reload. Only that
      // first change is skipped: a release that comes out while this page is still open must reload it too.
      if (!hadController) { hadController = true; return; }
      if (reloadPending) return;
      reloadPending = true;
      if (!busy) location.reload();
    });
  }
  // True once after the running version changed (never on a first visit).
  function justUpdated() {
    const last = store.get('lastVersion');
    store.set('lastVersion', VERSION);
    return !!last && last !== VERSION;
  }

  let loaded = false;
  const get = (name, d) => fetch(`data/${name}.json`, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(name); return r.json(); }).catch(() => d);
  // Runs after every script has registered its routes and data.
  window.addEventListener('DOMContentLoaded', () => {
    const names = Object.keys(wanted);
    Promise.all([...names.map((n) => get(n, wanted[n])), ...tasks.map((fn) => Promise.resolve().then(fn).catch(() => { /* the feature shows its own error */ }))]).then((all) => {
      names.forEach((n, i) => { data[n] = all[i]; });
      if (store.get('newsSeen') == null) {
        // A family coming from Menú Mellis has not seen the news since: show them, starting with the rename.
        const before = migrated ? (data.news || []).find((n) => /^0\./.test(n.version)) : null;
        store.set('newsSeen', before ? before.id : latestNews());
      }
      loaded = true;
      setLang(lang);
      if (justUpdated()) setTimeout(() => toast(t('updated', { v: VERSION }), { pose: 'cheer' }), document.documentElement.classList.contains('intro') ? 2400 : 600);
    });
  });

  return {
    VERSION, ID, STORE, NAME, LANGS, LOCALE, T, t, esc, $, view, store, data, need, before, mascot, line, say, toast, calm,
    routes, acts, go, route, dateFmt, newsCard, busy: setBusy,
    get lang() { return lang; },
    get current() { return current; },
  };
})();
