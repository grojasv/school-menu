/* Gus: School Menu's mascot, a little tomato-red cooking pot in a chef's hat, drawn as inline SVG.
 * Browser: <script src="mascot.js"></script> then Mascot.svg('cheer').
 * Node:    const Mascot = require('./mascot.js')   (scripts/make-icons.mjs, scripts/og.mjs, scripts/test.mjs).
 * No external assets and no text. The app animates the parts by class:
 *   .mascot-body (bob), .mascot-eyes (blink), .mascot-pupils (look), .mascot-mouth (talk),
 *   .mascot-hat (wobble), .mascot-arm (wave), .mascot-steam (rise), .mascot-spark (twinkle).
 * Poses: idle, cheer, holiday (sunglasses: no school), think (the menu is not loaded yet).
 * The global is always `Mascot`, whatever the mascot is called, so the app code never changes with it. */
(function (root) {
  'use strict';

  const NAME = 'Gus';
  const C = {
    ink: '#3b2a2a',
    pot: '#f0603e',
    potHi: '#ff9a7c',
    potShade: '#c9452a',
    rim: '#ff7d5c',
    hat: '#ffffff',
    hatShade: '#e6e0ee',
    cheek: '#ffc3b0',
    mouth: '#5a1626',
    tongue: '#ff7a8a',
    spark: '#ffd23f',
    lens: '#2a2140',
    white: '#ffffff',
    confetti: ['#ffd23f', '#2ec4b6', '#9b5de5'],
  };
  const POSES = ['idle', 'cheer', 'holiday', 'think'];
  const SW = 4; // outline width
  const line = (w = 3.5) => `fill="none" stroke="${C.ink}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;

  function star(cx, cy, r) {
    const p = [];
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - Math.PI / 2, rr = i % 2 ? r * 0.42 : r;
      p.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
    }
    return `<polygon class="mascot-spark" points="${p.join(' ')}" fill="${C.spark}" stroke="${C.ink}" stroke-width="2.5" stroke-linejoin="round"/>`;
  }

  // An arm is a curved line from the side of the pot that ends in a round oven mitt.
  function arm(side, d, hand) {
    return `<g class="mascot-arm mascot-arm-${side}">
      <path d="${d}" ${line(6)}/>
      <circle cx="${hand[0]}" cy="${hand[1]}" r="9" fill="${C.white}" stroke="${C.ink}" stroke-width="3.5"/></g>`;
  }
  function arms(pose) {
    if (pose === 'cheer') return arm('l', 'M44,166 Q22,160 14,138', [13, 135]) + arm('r', 'M156,166 Q178,160 186,138', [187, 135]);
    if (pose === 'holiday') return arm('l', 'M44,168 Q30,180 28,190', [27, 192]) + arm('r', 'M156,166 Q184,164 190,144', [190, 141]);
    if (pose === 'think') return arm('l', 'M44,168 Q30,180 28,190', [27, 192]) + arm('r', 'M156,176 Q180,176 170,154', [169, 151]);
    return arm('l', 'M44,168 Q30,180 28,190', [27, 192]) + arm('r', 'M156,168 Q170,180 172,190', [173, 192]);
  }

  // The chef's hat: three puffs over a pleated band. Drawn twice (a wide outline, then the fill on top),
  // so the puffs and the band share one outline.
  function hat(pose) {
    const shapes = (attrs) => `<circle cx="70" cy="62" r="20" ${attrs}/><circle cx="100" cy="48" r="26" ${attrs}/>
      <circle cx="130" cy="62" r="20" ${attrs}/><rect x="64" y="62" width="72" height="38" rx="6" ${attrs}/>`;
    const tilt = pose === 'holiday' ? ' transform="rotate(-9 100 98)"' : pose === 'cheer' ? ' transform="translate(0,-9) rotate(4 100 98)"' : '';
    return `<g class="mascot-hat"${tilt}>
      ${shapes(`fill="${C.ink}" stroke="${C.ink}" stroke-width="${SW * 2}"`)}
      ${shapes(`fill="${C.hat}"`)}
      <path d="M56,60 Q60,48 70,44" fill="none" stroke="${C.hatShade}" stroke-width="5" stroke-linecap="round"/>
      <path d="M82,76 V94 M100,74 V94 M118,76 V94" fill="none" stroke="${C.hatShade}" stroke-width="4" stroke-linecap="round"/></g>`;
  }

  function eyes(pose) {
    if (pose === 'cheer') { // happy closed eyes: ^ ^
      return `<g class="mascot-eyes"><path d="M68,142 Q80,126 92,142 M108,142 Q120,126 132,142" ${line(5)}/></g>`;
    }
    if (pose === 'holiday') { // sunglasses
      return `<g class="mascot-eyes">
        <path d="M96,138 Q100,134 104,138" ${line(4)}/>
        <rect x="62" y="128" width="35" height="22" rx="9" fill="${C.lens}" stroke="${C.ink}" stroke-width="${SW}"/>
        <rect x="103" y="128" width="35" height="22" rx="9" fill="${C.lens}" stroke="${C.ink}" stroke-width="${SW}"/>
        <path d="M70,134 L78,134 M111,134 L119,134" stroke="${C.white}" stroke-width="3.5" stroke-linecap="round" opacity="0.85"/></g>`;
    }
    const look = pose === 'think' ? 'translate(3,-4)' : '';
    return `<g class="mascot-eyes">
      <ellipse cx="80" cy="138" rx="12.5" ry="15" fill="${C.white}" stroke="${C.ink}" stroke-width="${SW}"/>
      <ellipse cx="120" cy="138" rx="12.5" ry="15" fill="${C.white}" stroke="${C.ink}" stroke-width="${SW}"/>
      <g class="mascot-pupils" transform="${look}">
        <circle cx="82" cy="141" r="7.5" fill="${C.ink}"/><circle cx="122" cy="141" r="7.5" fill="${C.ink}"/>
        <circle cx="85" cy="137" r="2.8" fill="${C.white}"/><circle cx="125" cy="137" r="2.8" fill="${C.white}"/>
      </g></g>`;
  }

  function mouth(pose) {
    if (pose === 'cheer' || pose === 'holiday') {
      return `<g class="mascot-mouth"><path d="M84,160 Q100,186 116,160 Z" fill="${C.mouth}" stroke="${C.ink}" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M92,172 Q100,166 108,172 Q100,180 92,172 Z" fill="${C.tongue}"/></g>`;
    }
    if (pose === 'think') return `<g class="mascot-mouth"><path d="M89,166 Q96,161 102,166 T114,164" ${line(3.5)}/></g>`;
    return `<g class="mascot-mouth"><path d="M88,160 Q100,176 112,160 Q100,164 88,160 Z" fill="${C.mouth}" stroke="${C.ink}" stroke-width="3.5" stroke-linejoin="round"/></g>`;
  }

  function extras(pose) {
    if (pose === 'cheer') {
      return `<g class="mascot-steam"><path d="M40,92 q-8,-9 0,-18 q8,-9 0,-18" ${line(3.5)}/><path d="M160,92 q8,-9 0,-18 q-8,-9 0,-18" ${line(3.5)}/></g>`
        + star(24, 40, 11) + star(178, 30, 9) + star(186, 92, 6);
    }
    if (pose === 'holiday') {
      return `<g class="mascot-confetti" stroke="${C.ink}" stroke-width="2">
        <rect x="18" y="58" width="9" height="14" rx="2" fill="${C.confetti[0]}" transform="rotate(-20 22 65)"/>
        <rect x="168" y="62" width="9" height="14" rx="2" fill="${C.confetti[1]}" transform="rotate(25 172 69)"/>
        <circle cx="36" cy="30" r="5" fill="${C.confetti[2]}"/><circle cx="160" cy="24" r="4.5" fill="${C.confetti[0]}"/></g>`;
    }
    if (pose === 'think') return `<g class="mascot-dots" fill="${C.ink}"><circle cx="158" cy="98" r="3.5"/><circle cx="170" cy="82" r="5"/><circle cx="182" cy="62" r="7"/></g>`;
    return '';
  }

  // The whole pot. withArms is off for the head (icons, toasts).
  function pot(pose, withArms) {
    const BODY = 'M42,108 H158 V172 Q158,202 128,202 H72 Q42,202 42,172 Z';
    const handle = (s) => `<path d="M${100 + s * 58},114 H${100 + s * 74} Q${100 + s * 82},114 ${100 + s * 82},122 Q${100 + s * 82},130 ${100 + s * 74},130 H${100 + s * 58}"
      fill="${C.potShade}" stroke="${C.ink}" stroke-width="${SW}" stroke-linejoin="round"/>`;
    return `<ellipse class="mascot-shadow" cx="100" cy="212" rx="52" ry="6" fill="${C.ink}" opacity="0.16"/>
    <g class="mascot-body">
      <ellipse cx="76" cy="203" rx="13" ry="7" fill="${C.ink}"/>
      <ellipse cx="124" cy="203" rx="13" ry="7" fill="${C.ink}"/>
      ${withArms ? arms(pose) : ''}
      ${handle(-1)}${handle(1)}
      <path d="${BODY}" fill="${C.pot}"/>
      <path d="M146,118 V170 Q146,190 126,192" fill="none" stroke="${C.potShade}" stroke-width="9" stroke-linecap="round" opacity="0.7"/>
      <path d="M54,122 V158" stroke="${C.potHi}" stroke-width="7" stroke-linecap="round"/>
      <path d="${BODY}" fill="none" stroke="${C.ink}" stroke-width="${SW}" stroke-linejoin="round"/>
      ${hat(pose)}
      <rect x="34" y="98" width="132" height="16" rx="8" fill="${C.rim}" stroke="${C.ink}" stroke-width="${SW}"/>
      <path d="M46,104 H70" stroke="${C.potHi}" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="62" cy="164" rx="9" ry="5.5" fill="${C.cheek}" opacity="0.9"/>
      <ellipse cx="138" cy="164" rx="9" ry="5.5" fill="${C.cheek}" opacity="0.9"/>
      ${eyes(pose)}
      ${mouth(pose)}
    </g>
    ${withArms ? extras(pose) : ''}`;
  }

  const check = (pose) => (POSES.includes(pose) ? pose : 'idle');
  const size = (s, ratio) => (s ? ` width="${s}" height="${Math.round(s * ratio)}"` : '');

  const Mascot = {
    NAME,
    POSES,
    COLORS: C,
    /** The whole mascot, 200 × 220. */
    svg(pose = 'idle', opts = {}) {
      pose = check(pose);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220"${size(opts.size, 1.1)} class="mascot-svg pose-${pose}" role="img" aria-label="${NAME}">${pot(pose, true)}</svg>`;
    },
    /** The pot without arms, on a square viewBox (favicon, app icons, toasts, the brand). */
    head(pose = 'idle', opts = {}) {
      pose = check(pose);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 18 188 188"${size(opts.size, 1)} class="mascot-svg mascot-head pose-${pose}" role="img" aria-label="${NAME}">${pot(pose, false)}</svg>`;
    },
  };

  if (typeof module === 'object' && module.exports) module.exports = Mascot;
  else root.Mascot = Mascot;
})(typeof self !== 'undefined' ? self : this);
