// One fixed canvas: slow gold dust everywhere, plus bursts and a sleigh trail on request.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.createElement('canvas');
canvas.className = 'glitter';
canvas.setAttribute('aria-hidden', 'true');
document.body.append(canvas);
const ctx = canvas.getContext('2d');
const COLORS = ['#ffe9b0', '#f3c969', '#fff8e6', '#e8a9a0'];

// Pre-drawn four-point glints are much cheaper than drawing paths per frame.
const sprites = COLORS.map((color) => {
  const s = document.createElement('canvas');
  s.width = s.height = 48;
  const c = s.getContext('2d');
  const glow = c.createRadialGradient(24, 24, 0, 24, 24, 24);
  glow.addColorStop(0, color);
  glow.addColorStop(0.18, color + '88');
  glow.addColorStop(1, color + '00');
  c.fillStyle = glow;
  c.fillRect(0, 0, 48, 48);
  c.fillStyle = '#fffdf6';
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 2.4 : 21;
    c.lineTo(24 + r * Math.cos((i * Math.PI) / 4), 24 + r * Math.sin((i * Math.PI) / 4));
  }
  c.fill();
  return s;
});

document.querySelectorAll('.stars').forEach((sky) => {
  let dots = '';
  for (let i = 0; i < 120; i++) {
    const y = Math.random() ** 1.5;
    dots += `<circle cx="${(Math.random() * 100).toFixed(1)}%" cy="${(y * 100).toFixed(1)}%" r="${(0.5 + Math.random() ** 3 * 1.3).toFixed(2)}" fill="${COLORS[i % 3]}" opacity="${(0.95 - y * 0.8).toFixed(2)}"/>`;
  }
  sky.innerHTML = `<svg>${dots}</svg>`;
});

let W, H, dpr;
const dust = [];
const sparks = [];
const pick = () => sprites[(Math.random() * sprites.length) | 0];

function size() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth;
  H = innerHeight;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const want = Math.min(70, Math.round((W * H) / 15000));
  while (dust.length < want) {
    dust.push({ x: Math.random(), y: Math.random(), r: 3 + Math.random() * 7, v: 8 + Math.random() * 16, p: Math.random() * 7, s: 1 + Math.random() * 2, img: pick() });
  }
  dust.length = want;
}
addEventListener('resize', size);
size();

export function spark(x, y, { n = 1, speed = 20, size: r = 9, life = 1.6, gravity = 22 } = {}) {
  if (still) return;
  for (let i = 0; i < n && sparks.length < 500; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.25 + Math.random());
    sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: r * (0.4 + Math.random()), life: life * (0.6 + Math.random() * 0.6), t: 0, g: gravity, img: pick() });
  }
}
export const burst = (x, y) => spark(x, y, { n: 110, speed: 260, size: 13, life: 1.5, gravity: 190 });
export function burstFrom(el) {
  const b = el.getBoundingClientRect();
  burst(b.left + b.width / 2, b.top + b.height / 2);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  for (const d of dust) {
    d.y += (d.v * dt) / H;
    if (d.y > 1.03) d.y = -0.03;
    ctx.globalAlpha = 0.08 + 0.6 * Math.max(0, Math.sin((now / 1000) * d.s + d.p)) ** 3;
    ctx.drawImage(d.img, d.x * W + Math.sin(now / 2600 + d.p) * 14, d.y * H, d.r, d.r);
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.t += dt;
    if (s.t > s.life) { sparks.splice(i, 1); continue; }
    s.vx *= 1 - 1.4 * dt;
    s.vy = s.vy * (1 - 1.4 * dt) + s.g * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const k = 1 - s.t / s.life;
    ctx.globalAlpha = k * (0.65 + 0.35 * Math.sin(s.t * 24 + s.r));
    const r = s.r * (0.5 + k * 0.8);
    ctx.drawImage(s.img, s.x - r / 2, s.y - r / 2, r, r);
  }
  if (!still) requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
export { still };
