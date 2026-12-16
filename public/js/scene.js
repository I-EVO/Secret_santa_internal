// The hero scene: Santa crossing the sky over a lake palace, reflected in the water.
import { spark, still } from './glitter.js';

const WATER = 300;

/* Palace: small helpers so every dome shares the same proportions */
const win = (x, y, w, h, lit) =>
  `<path class="${lit ? 'lit' : 'unlit'}" style="animation-delay:${-((x * 7 + y * 3) % 9)}s" d="M${x} ${y + h}V${y + w / 2}Q${x} ${y} ${x + w / 2} ${y - w * 0.25}Q${x + w} ${y} ${x + w} ${y + w / 2}V${y + h}Z"/>`;
const dome = (cx, y, r) =>
  `<path d="M${cx - r} ${y}C${cx - r * 1.12} ${y - r * 0.75} ${cx - r * 0.45} ${y - r * 1.05} ${cx} ${y - r * 1.42}C${cx + r * 0.45} ${y - r * 1.05} ${cx + r * 1.12} ${y - r * 0.75} ${cx + r} ${y}Z"/>
   <path class="finial" d="M${cx} ${y - r * 1.35}V${y - r * 1.95}"/><circle class="finial-dot" cx="${cx}" cy="${y - r * 1.62}" r="${Math.max(1.2, r * 0.1)}"/>`;
const chhatri = (cx, y, r) => {
  const h = r * 1.15;
  const cols = [-0.8, -0.28, 0.28, 0.8].map((k) => `<rect x="${cx + k * r - r * 0.07}" y="${y - h}" width="${r * 0.14}" height="${h}"/>`).join('');
  return `<rect x="${cx - r * 1.05}" y="${y - r * 0.14}" width="${r * 2.1}" height="${r * 0.14}"/>${cols}
    <rect x="${cx - r * 1.2}" y="${y - h - r * 0.14}" width="${r * 2.4}" height="${r * 0.18}"/>${dome(cx, y - h - r * 0.1, r * 0.92)}`;
};
function block(x, top, w, rows, seed) {
  let s = `<rect x="${x}" y="${top}" width="${w}" height="${WATER - top}"/><rect x="${x - 3}" y="${top - 3}" width="${w + 6}" height="5"/>`;
  const n = Math.max(1, Math.floor(w / 21));
  const gap = w / n;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < n; i++) s += win(x + gap * (i + 0.5) - 4.5, top + 15 + r * 27, 9, 14, (i * 5 + r * 3 + seed) % 4 !== 0);
  }
  return s;
}
const palace = () => `
  ${block(560, 262, 110, 1, 1)}${chhatri(577, 262, 12)}${chhatri(653, 262, 12)}
  ${block(668, 226, 104, 2, 2)}${chhatri(685, 226, 13)}${chhatri(755, 226, 13)}
  ${block(770, 178, 150, 4, 3)}${chhatri(786, 178, 14)}${chhatri(904, 178, 14)}
  <rect x="812" y="160" width="66" height="20"/>${dome(845, 161, 31)}
  ${block(918, 206, 96, 3, 1)}${chhatri(966, 206, 21)}
  ${block(1012, 236, 124, 2, 2)}${chhatri(1030, 236, 12)}${chhatri(1074, 236, 15)}${chhatri(1118, 236, 12)}
  ${block(1134, 266, 92, 1, 3)}${chhatri(1210, 266, 12)}
  <path d="M520 300V290H1262V300Z"/>`;

const tree = (x, s) => `<path transform="translate(${x} ${WATER}) scale(${s})" d="M-2 0V-16C-16 -14 -20 -26 -12 -32C-14 -44 -2 -50 4 -44C14 -48 20 -38 15 -31C22 -22 12 -13 2 -16V0Z"/>`;

export function drawScene(svg) {
  let glints = '';
  for (let i = 0; i < 46; i++) {
    const d = (i * 37) % 130;
    const x = 845 + Math.sin(i * 2.4) * (60 + d * 1.8);
    glints += `<rect class="glint" style="animation-delay:${-(i % 11) * 0.55}s" x="${x.toFixed(0)}" y="${WATER + 6 + d}" width="${14 + (i % 5) * 9}" height="1.6" rx=".8"/>`;
  }
  svg.innerHTML = `
  <defs>
    <linearGradient id="far" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#2d6a64"/><stop offset="1" stop-color="#b98d63"/></linearGradient>
    <linearGradient id="near" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#174747"/><stop offset="1" stop-color="#3d6256"/></linearGradient>
    <linearGradient id="stone" x1="0" y1="130" x2="0" y2="300" gradientUnits="userSpaceOnUse"><stop stop-color="#0f3536"/><stop offset="1" stop-color="#0a2829"/></linearGradient>
    <linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#c79462"/><stop offset=".16" stop-color="#5d7a68"/><stop offset=".5" stop-color="#1c4c4c"/><stop offset="1" stop-color="#0b2a2b"/></linearGradient>
    <linearGradient id="sink" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#0b2a2b" stop-opacity="0"/><stop offset="1" stop-color="#0b2a2b"/></linearGradient>
    <g id="town" fill="url(#stone)">${palace()}</g>
  </defs>
  <path fill="url(#far)" d="M0 300V214C90 190 150 160 240 176C320 190 372 132 462 148C540 162 590 196 690 176C800 152 860 190 960 170C1060 148 1120 118 1210 146C1300 172 1370 150 1450 172C1520 190 1560 178 1600 186V300Z"/>
  <path fill="url(#near)" d="M0 300V250C110 232 190 238 290 216C380 198 440 252 540 246C700 240 960 262 1140 244C1260 230 1330 206 1430 222C1510 234 1560 244 1600 238V300Z"/>
  <rect y="${WATER}" width="1600" height="160" fill="url(#water)"/>
  <g opacity=".42" transform="translate(0 ${WATER * 2}) scale(1 -1)"><use href="#town"/></g>
  <rect y="${WATER + 60}" width="1600" height="100" fill="url(#sink)"/>
  ${glints}
  <use href="#town"/>
  <g fill="#0a2829">${tree(534, 0.9)}${tree(1246, 1)}${tree(1270, 0.7)}</g>`;
}

/* Sleigh */
const deer = (x, y, d) => `
<g transform="translate(${x} ${y})"><g class="bob" style="animation-delay:${d}s">
  <g class="far">
    <path class="leg front" style="animation-delay:${d - 0.12}s" d="M74 62Q88 68 96 80L108 84"/>
    <path class="leg back" style="animation-delay:${d - 0.12}s" d="M30 64Q20 76 8 80L-2 90"/>
  </g>
  <path fill="none" stroke="#e3c08a" stroke-width="2.6" stroke-linecap="round" d="M88 18C87 8 80 4 76 -7M85 6C91 3 93 -3 92 -10M81 2C76 2 71 0 68 -5"/>
  <path fill="#f2dcb5" d="M20 57C12 54 10 47 14 44C20 46 24 50 24 55Z"/>
  <path fill="#8d5837" d="M18 61C19 49 34 46 50 48C61 49 69 45 74 37L81 23C84 15 92 13 98 17L109 24C113 27 111 32 106 32L96 33C92 41 90 52 83 61C77 71 66 73 54 71C42 70 34 74 26 71C19 69 17 66 18 61Z"/>
  <path fill="#d9ac7c" d="M30 71C42 69 50 72 60 72C72 72 80 65 85 56C80 62 70 63 56 63C42 63 34 66 30 71Z"/>
  <path fill="#8d5837" d="M86 19C79 18 75 13 74 8C80 8 87 12 89 17Z"/>
  <circle cx="96" cy="22" r="1.9" fill="#23120a"/><path fill="#3a2013" d="M108 24C112 26 112 30 108 30C105 29 105 25 108 24Z"/>
  <path fill="none" stroke="#b3202f" stroke-width="4.6" stroke-linecap="round" d="M73 41Q80 49 90 46"/>
  <path fill="none" stroke="#b3202f" stroke-width="3.4" d="M55 48Q60 60 57 72"/>
  <circle cx="84" cy="50" r="3" fill="#f3c969"/>
  <path class="leg front" style="animation-delay:${d}s" d="M76 62Q90 64 100 72L112 70"/>
  <path class="leg back" style="animation-delay:${d}s" d="M28 62Q22 76 10 84L4 96"/>
</g></g>`;

export const SLEIGH = `
<svg viewBox="-10 -24 590 214" aria-hidden="true">
  <g fill="none" stroke="#f3c969" stroke-width="1.6"><path d="M146 96Q215 96 262 78T388 60T510 42"/></g>
  ${deer(450, -2, -0.3)}${deer(325, 16, -0.15)}${deer(200, 34, 0)}
  <path fill="#c4934a" d="M14 92C-4 70 8 38 30 34C28 28 32 24 38 25C44 22 50 26 47 33C68 40 76 70 62 94Z"/>
  <path fill="none" stroke="#b3202f" stroke-width="3.4" stroke-linecap="round" d="M29 35Q38 40 48 34"/>
  <g transform="rotate(-14 16 36)"><rect x="4" y="22" width="22" height="22" rx="2" fill="#f5e6c8"/><path d="M15 22V44M4 33H26" stroke="#b3202f" stroke-width="3.4"/></g>
  <path fill="#b3202f" d="M62 100C58 74 68 58 88 57C108 56 120 72 120 100Z"/>
  <path fill="none" stroke="#fffaf0" stroke-width="7" d="M91 59Q98 78 96 100"/>
  <path fill="#f0c3a0" d="M78 44C78 32 88 26 98 28C108 30 111 38 109 47C106 58 80 58 78 44Z"/>
  <path fill="#fffaf0" d="M78 40C74 54 78 68 94 74C108 72 116 62 113 47C108 50 101 47 98 46C90 47 84 46 82 36Z"/>
  <path fill="#fffdf8" d="M97 45C101 41 110 42 114 47C109 51 102 51 97 47C93 50 88 49 86 46C90 45 94 43 97 45Z"/>
  <circle cx="105" cy="40" r="4" fill="#e59c83"/><circle cx="101" cy="36" r="1.7" fill="#2a1a14"/>
  <path fill="#b3202f" d="M78 31C74 12 60 8 46 16C54 -2 90 -6 108 28Z"/>
  <path fill="none" stroke="#fffaf0" stroke-width="8" stroke-linecap="round" d="M78 34Q92 24 109 30"/>
  <circle cx="45" cy="17" r="6.5" fill="#fffaf0"/>
  <g class="wave"><path fill="none" stroke="#98182a" stroke-width="13" stroke-linecap="round" d="M78 76Q62 70 56 56"/><path fill="none" stroke="#fffaf0" stroke-width="6" stroke-linecap="round" d="M49 57L62 52"/><circle cx="52" cy="45" r="7" fill="#2f6b4b"/></g>
  <path fill="none" stroke="#98182a" stroke-width="12" stroke-linecap="round" d="M104 78Q118 92 134 86"/><circle cx="141" cy="85" r="6.5" fill="#2f6b4b"/>
  <path fill="#c62a39" d="M6 98C-8 78 -2 52 14 50C28 50 26 70 36 84C44 96 92 94 114 95C130 95 132 80 146 76C160 72 170 84 163 95C158 103 149 104 148 117C146 138 128 146 100 146H48C24 146 14 126 6 98Z"/>
  <path fill="none" stroke="#f3c969" stroke-width="3.4" stroke-linecap="round" d="M14 51C28 50 26 70 36 84C44 96 92 94 114 95C130 95 132 80 146 76C160 72 170 84 163 95"/>
  <path fill="none" stroke="#f3c969" stroke-width="2" stroke-linecap="round" d="M34 124Q52 106 70 120T106 120T136 112"/>
  <path fill="none" stroke="#f3c969" stroke-width="4.6" stroke-linecap="round" d="M44 146L38 166M104 146L110 166M2 160Q8 167 20 167H142C166 167 176 152 168 141C162 134 152 139 157 147"/>
</svg>`;

export function flySanta(el, hero) {
  el.innerHTML = SLEIGH;
  // On phones the sky starts under the button, so the moon and sleigh never cover the text.
  const text = hero.querySelector('.hero-text');
  let skyTop = 0;
  const measure = () => {
    skyTop = text.offsetTop + text.offsetHeight;
    hero.style.setProperty('--sky-top', `${skyTop}px`);
  };
  measure();
  new ResizeObserver(measure).observe(text);
  const PERIOD = 19000;
  const PAUSE = 5000;
  let start = performance.now() - 1500;
  let trail = 0;
  const place = (p) => {
    const W = hero.clientWidth;
    const H = hero.clientHeight;
    const w = el.offsetWidth;
    const css = getComputedStyle(el);
    const [from, to, rise] = ['--from', '--to', '--rise'].map((v) => parseFloat(css.getPropertyValue(v)));
    const phone = rise > 0;
    const start = phone ? skyTop + 16 + rise * W : H * from;
    const climb = phone ? 0 : H * (to - from);
    const at = (t) => [-w + (W + w) * t, start + climb * t * t * (3 - 2 * t) - Math.sin(t * Math.PI) * rise * W + Math.sin(t * 15) * 5];
    const [x, y] = at(p);
    const [x2, y2] = at(p + 0.01);
    const tilt = (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI;
    el.style.transform = `translate(${x}px, ${y}px) rotate(${tilt}deg)`;
    return [x, y, w];
  };
  if (still) { place(0.62); addEventListener('resize', () => place(0.62)); return; }
  let prev = start;
  const tick = (now) => {
    requestAnimationFrame(tick);
    if (now - start > PERIOD + PAUSE) start = now;
    const p = (now - start) / PERIOD;
    if (p > 1) return;
    const [x, y, w] = place(p);
    const top = hero.getBoundingClientRect().top;
    trail += Math.min(now - prev, 50);
    prev = now;
    while (trail > 14) {
      trail -= 14;
      if (top + y > -100) spark(x + w * (Math.random() * 0.05 - 0.02), top + y + w * (0.2 + Math.random() * 0.13), { speed: 16, size: w / 26, life: 2.6, gravity: 14 });
    }
  };
  requestAnimationFrame(tick);
}
