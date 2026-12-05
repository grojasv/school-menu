// School Menu: effects. The intro, the day's cards bouncing in and flying out, holiday confetti, and Gus's small life
// (eyes that follow a tap, a wiggle). All optional: nothing here changes data, and everything is skipped with
// prefers-reduced-motion (style.css also switches every animation off).
(() => {
  const { t, esc, T, calm } = App;

  Object.assign(T, {
    skip: { ca: 'Toca per entrar', es: 'Toca para entrar', en: 'Tap to enter' },
  });

  // ---------- intro: once per app open, main screen only, about 2 s ----------
  // The <head> script already decided (it adds .intro to <html>, which hides the app). Gus drops in with steam rising,
  // the name pops in letter by letter, then the day's menu rises into place. A tap anywhere skips it.
  function intro() {
    const root = document.documentElement;
    if (!root.classList.contains('intro')) return;
    let k = 0;
    // Each word stays whole (a nowrap box), so a long name wraps between words, never inside one.
    const letters = (text) => text.split(' ').map((w) => `<span class="w">${[...w].map((c) => `<span style="--i:${k++}">${esc(c)}</span>`).join('')}</span>`).join(' ');
    const words = App.NAME.split(' '), last = words.pop(); // the last word stands out, as in the brand
    const el = Object.assign(document.createElement('div'), { id: 'intro', className: 'intro-layer' });
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<div class="intro-stage">
        <div class="intro-mascot">${App.mascot('cheer')}</div>
        <p class="intro-name">${letters(words.join(' '))} <b>${letters(last)}</b></p>
        <p class="intro-skip">${esc(t('skip'))}</p>
      </div>
      ${Array.from({ length: 9 }, (_, i) => `<i class="intro-steam" style="--x:${8 + i * 10.5}%;--d:${(0.15 + (i % 4) * 0.12).toFixed(2)}s;--s:${12 + (i % 3) * 8}px"></i>`).join('')}`;
    document.body.append(el);
    let gone = false;
    const leave = (fast) => {
      if (gone) return; gone = true;
      el.classList.add(fast ? 'skip' : 'out');
      root.classList.remove('intro');
      document.body.classList.add('hub-in');
      document.dispatchEvent(new Event('intro-end')); // today.js bounces the day's cards in
      setTimeout(() => el.remove(), fast ? 160 : 360);
      setTimeout(() => document.body.classList.remove('hub-in'), 900);
    };
    el.addEventListener('pointerdown', () => leave(true));
    setTimeout(leave, 2000);
  }

  // ---------- the day's cards ----------
  // In: the cards bounce in (from below on opening, from the side we are heading to on a day change) and the dishes
  // pop in one by one. CSS does the rest (.day.anim in style.css).
  function dayIn(el, dir) {
    if (calm() || !el) return;
    el.classList.remove('anim', 'from-l', 'from-r', 'from-up');
    const sticker = [document.getElementById('rel'), document.getElementById('date')].filter(Boolean);
    sticker.forEach((n) => n.classList.remove('tick'));
    void el.offsetWidth; // restart the animations
    el.classList.add('anim', dir === 'up' ? 'from-up' : dir > 0 ? 'from-r' : 'from-l');
    sticker.forEach((n) => n.classList.add('tick'));
  }
  // Out: the old day flies off to the other side, then `done` draws the new one.
  let leaving = 0;
  function dayOut(el, step, done) {
    clearTimeout(leaving);
    if (calm() || !el) { done(); return; }
    const s = el.style;
    s.transition = 'transform .14s ease-in, opacity .14s ease-in';
    s.transform = `translateX(${step > 0 ? -56 : 56}px) rotate(${step > 0 ? -2 : 2}deg)`;
    s.opacity = '0';
    leaving = setTimeout(() => { s.transition = 'none'; s.transform = ''; s.opacity = ''; done(); }, 140);
  }
  // A swiped day follows the finger (stiffer where there is no day to go to) and springs back when let go too soon.
  function drag(el, dx, stuck) {
    if (calm() || !el) return;
    const x = dx * (stuck ? 0.15 : 0.6);
    el.style.transition = 'none';
    el.style.transform = `translateX(${x}px) rotate(${x / 60}deg)`;
  }
  function springBack(el) {
    if (!el) return;
    el.style.transition = 'transform .35s cubic-bezier(.3, 1.6, .5, 1)';
    el.style.transform = '';
  }
  // Confetti for a holiday card (markup; CSS makes it fall).
  const confetti = () => (calm() ? '' : `<div class="confetti" aria-hidden="true">${Array.from({ length: 14 }, (_, i) =>
    `<i style="--x:${(i * 37) % 100}%;--d:${(i % 5) * 0.12}s;--r:${(i * 53) % 360}deg"></i>`).join('')}</div>`);

  // ---------- Gus's life: a wiggle on a tap, and the eyes follow a tap on the main screen ----------
  function wiggle(el) {
    if (calm() || !el) return;
    el.classList.remove('wiggle'); void el.offsetWidth; el.classList.add('wiggle');
  }
  let lookTimer = 0;
  document.addEventListener('pointerdown', (e) => {
    const g = document.querySelector('#heroMascot .mascot-pupils'); if (!g || calm()) return;
    const r = g.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), d = Math.hypot(dx, dy) || 1;
    g.style.transform = `translate(${((dx / d) * 4).toFixed(1)}px, ${((dy / d) * 3).toFixed(1)}px)`;
    clearTimeout(lookTimer);
    lookTimer = setTimeout(() => { g.style.transform = ''; }, 1500);
  });

  App.fx = { intro, dayIn, dayOut, drag, springBack, confetti, wiggle };
  intro();
})();
