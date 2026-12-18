import express from 'express';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { drawRing } from './draw.js';

const PUBLIC = fileURLToPath(new URL('../public', import.meta.url));

class UserError extends Error {
  constructor(status, message, field) {
    super(message);
    Object.assign(this, { status, field });
  }
}

const clean = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');

function readWishes(body) {
  const wishes = (Array.isArray(body.wishes) ? body.wishes : []).slice(0, 5).map((w) => clean(w, 120)).filter(Boolean);
  const idea = clean(body.idea, 400);
  if (!wishes.length && !idea) {
    throw new UserError(400, 'Add at least one thing you like, or an idea for your Santa.', 'wish1');
  }
  return { wishes, idea };
}

const hashPin = (pin, salt = randomBytes(12).toString('hex')) => `${salt}:${scryptSync(pin, salt, 32).toString('hex')}`;
const pinMatches = (pin, stored) => same(hashPin(pin, stored.split(':')[0]), stored);

const same = (a, b) =>
  timingSafeEqual(createHash('sha256').update(String(a)).digest(), createHash('sha256').update(String(b)).digest());

function limiter(max, minutes) {
  const hits = new Map();
  setInterval(() => hits.clear(), minutes * 60000).unref();
  return (ip) => {
    const n = (hits.get(ip) || 0) + 1;
    hits.set(ip, n);
    if (n > max) throw new UserError(429, `Too many tries. Wait ${minutes} minutes and try again.`);
  };
}

export function createApp(db, { adminPassword, joinCode = '', appUrl = '' }) {
  const app = express();
  const production = process.env.NODE_ENV === 'production';
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy':
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
    });
    next();
  });
  app.use(express.json({ limit: '20kb' }));

  const base = (req) => (appUrl || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const route = (fn) => (req, res, next) => fn(req, res, next).catch(next);
  // Generous, because the whole office shares one internet address.
  const limitJoin = limiter(150, 10);
  const limitLogin = limiter(12, 15);
  const limitOpen = limiter(1000, 10);
  // Wrong PINs are counted per name, so nobody can guess their way into a colleague's page.
  const wrongPins = new Map();
  setInterval(() => wrongPins.clear(), 15 * 60000).unref();

  /* Pages */
  const page = (file) => {
    const source = readFileSync(`${PUBLIC}/${file}`, 'utf8');
    return (req, res) => res.set('Cache-Control', 'no-cache').type('html').send(source.replaceAll('{{BASE}}', encodeURI(base(req))));
  };
  app.get('/healthz', (req, res) => res.send('ok'));
  app.get('/', page('index.html'));
  app.get('/letter/:token', page('letter.html'));
  app.get('/admin', page('admin.html'));
  app.use(express.static(PUBLIC, { index: false, maxAge: production ? '1h' : 0 }));
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  /* Joining */
  const drawnAt = async (q) => (await q('SELECT drawn_at FROM santa_state WHERE id = 1'))[0].drawn_at;

  app.get('/api/status', route(async (req, res) => {
    const [{ changed }] = await db.query('SELECT count(*) > 0 AS changed FROM santa_people WHERE rematched');
    const depts = await db.query('SELECT min(dept) AS dept FROM santa_people GROUP BY lower(dept) ORDER BY 1');
    res.json({
      drawn: Boolean(await drawnAt(db.query)),
      changed,
      depts: depts.map((d) => d.dept),
      needsCode: Boolean(joinCode),
      exchange: process.env.EXCHANGE_DETAILS || '',
    });
  }));

  app.post('/api/join', route(async (req, res) => {
    limitJoin(req.ip);
    const b = req.body || {};
    if (joinCode && !same(clean(b.code, 60).toLowerCase(), joinCode.trim().toLowerCase())) {
      throw new UserError(403, "That office code isn't right. Ask the organiser for it.", 'code');
    }
    const name = clean(b.name, 80);
    const dept = clean(b.dept, 80);
    if (!name) throw new UserError(400, 'Write your name.', 'name');
    if (!dept) throw new UserError(400, 'Write your department.', 'dept');
    const { wishes, idea } = readWishes(b);
    const pin = clean(b.pin, 10);
    if (!/^\d{4}$/.test(pin)) throw new UserError(400, 'Choose a PIN with 4 digits.', 'pin');

    const token = randomBytes(18).toString('base64url');
    await db.tx(async (q) => {
      // Holding this row means nobody can slip in while the draw is running.
      const [state] = await q('SELECT drawn_at FROM santa_state WHERE id = 1 FOR UPDATE');
      if (state.drawn_at) throw new UserError(409, 'Names have already been drawn, so the list is closed.');
      const [taken] = await q('SELECT 1 FROM santa_people WHERE lower(name) = lower($1)', [name]);
      if (taken) {
        throw new UserError(409, 'This name is already on the list. If it is you, open your page with your PIN. If not, add your surname or initial.', 'name');
      }
      await q(
        `INSERT INTO santa_people (token, name, dept, pin_hash, wishes, idea) VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
        [token, name, dept, hashPin(pin), JSON.stringify(wishes), idea]);
    });
    res.status(201).json({ page: `/letter/${token}` });
  }));

  app.post('/api/open', route(async (req, res) => {
    limitOpen(req.ip);
    const name = clean(req.body?.name, 80);
    const pin = clean(req.body?.pin, 10);
    if (!name) throw new UserError(400, 'Write your name the way you did in your letter.', 'name');
    if (!/^\d{4}$/.test(pin)) throw new UserError(400, 'Enter your 4-digit PIN.', 'pin');
    const key = name.toLowerCase();
    const tries = wrongPins.get(key) || 0;
    if (tries >= 8) throw new UserError(429, 'Too many wrong PINs for this name. Wait 15 minutes, or ask the organiser for a new PIN.');
    const [p] = await db.query('SELECT id, token, pin_hash, pin_is_code FROM santa_people WHERE lower(name) = lower($1)', [name]);
    if (!p || !pinMatches(pin, p.pin_hash)) {
      wrongPins.set(key, tries + 1);
      throw new UserError(401, "That name and PIN don't match. Check the spelling, or ask the organiser for a new PIN.", 'pin');
    }
    wrongPins.delete(key);
    // A code from the organiser only lets someone choose their own PIN. It never opens the page by itself.
    if (p.pin_is_code) {
      const newPin = clean(req.body?.newPin, 10);
      if (!newPin) return res.json({ choosePin: true });
      if (!/^\d{4}$/.test(newPin)) throw new UserError(400, 'Choose a PIN with 4 digits.', 'newPin');
      if (newPin === pin) throw new UserError(400, 'Choose a PIN that is different from the code.', 'newPin');
      await db.query('UPDATE santa_people SET pin_hash = $1, pin_is_code = FALSE WHERE id = $2', [hashPin(newPin), p.id]);
    }
    res.json({ page: `/letter/${p.token}` });
  }));

  /* Private page */
  const byToken = async (q, token) => {
    const [p] = await q('SELECT * FROM santa_people WHERE token = $1', [token]);
    if (!p) throw new UserError(404, "This page doesn't match anyone on the list. Go to the front page and use your name and PIN.");
    return p;
  };

  app.get('/api/letter/:token', route(async (req, res) => {
    const p = await byToken(db.query, req.params.token);
    res.json({
      name: p.name, dept: p.dept, wishes: p.wishes, idea: p.idea,
      drawn: Boolean(p.gives_to), opened: Boolean(p.opened_at) && !p.rematched, rematched: p.rematched,
      exchange: process.env.EXCHANGE_DETAILS || '',
    });
  }));

  app.put('/api/letter/:token', route(async (req, res) => {
    const { wishes, idea } = readWishes(req.body || {});
    await db.tx(async (q) => {
      const [state] = await q('SELECT drawn_at FROM santa_state WHERE id = 1 FOR UPDATE');
      if (state.drawn_at) throw new UserError(409, 'Names are drawn, so wishes can no longer be changed.');
      const p = await byToken(q, req.params.token);
      await q('UPDATE santa_people SET wishes = $1::jsonb, idea = $2 WHERE id = $3', [JSON.stringify(wishes), idea, p.id]);
    });
    res.json({ ok: true });
  }));

  // Knowing the private link is proof enough, the same as editing wishes: no need to re-enter the old PIN.
  app.post('/api/letter/:token/pin', route(async (req, res) => {
    limitOpen(req.ip);
    const pin = clean(req.body?.pin, 10);
    if (!/^\d{4}$/.test(pin)) throw new UserError(400, 'Choose a PIN with 4 digits.', 'pin');
    const p = await byToken(db.query, req.params.token);
    await db.query('UPDATE santa_people SET pin_hash = $1, pin_is_code = FALSE WHERE id = $2', [hashPin(pin), p.id]);
    wrongPins.delete(p.name.toLowerCase());
    res.json({ ok: true });
  }));

  // A POST, so link previews in mail and chat apps can never unwrap a present.
  app.post('/api/letter/:token/unwrap', route(async (req, res) => {
    const p = await byToken(db.query, req.params.token);
    if (!p.gives_to) throw new UserError(409, 'Names have not been drawn yet.');
    await db.query('UPDATE santa_people SET opened_at = COALESCE(opened_at, now()), rematched = FALSE WHERE id = $1', [p.id]);
    const [m] = await db.query('SELECT name, dept, wishes, idea FROM santa_people WHERE id = $1', [p.gives_to]);
    res.json(m);
  }));

  /* Organiser */
  const sign = (exp) => createHmac('sha256', `santa:${adminPassword}`).update(String(exp)).digest('hex');
  const isAdmin = (req) => {
    const [, exp, mac] = /(?:^|;\s*)santa_admin=(\d+)\.([a-f0-9]{64})/.exec(req.headers.cookie || '') || [];
    return Boolean(exp) && Number(exp) > Date.now() && same(mac, sign(exp));
  };

  app.post('/api/admin/login', route(async (req, res) => {
    limitLogin(req.ip);
    if (!same(req.body?.password ?? '', adminPassword)) throw new UserError(401, "That password isn't right.", 'password');
    const exp = Date.now() + 12 * 3600e3;
    res.cookie('santa_admin', `${exp}.${sign(exp)}`, { httpOnly: true, sameSite: 'strict', secure: production, expires: new Date(exp) });
    res.json({ ok: true });
  }));
  app.post('/api/admin/logout', (req, res) => res.clearCookie('santa_admin').json({ ok: true }));

  const admin = express.Router();
  admin.use((req, res, next) => (isAdmin(req) ? next() : next(new UserError(401, 'Sign in first.'))));

  // Never includes who drew whom, wishes, or whose match changed: the organiser is usually playing too.
  admin.get('/people', route(async (req, res) => {
    const rows = await db.query('SELECT * FROM santa_people ORDER BY lower(name), id');
    const drawn = Boolean(await drawnAt(db.query));
    res.json({
      drawn,
      people: rows.map((p) => ({
        id: p.id, name: p.name, dept: p.dept, opened: Boolean(p.opened_at), choosingPin: p.pin_is_code,
      })),
    });
  }));

  admin.post('/draw', route(async (req, res) => {
    await db.tx(async (q) => {
      const [state] = await q('SELECT drawn_at FROM santa_state WHERE id = 1 FOR UPDATE');
      if (state.drawn_at) throw new UserError(409, 'Names have already been drawn.');
      const ids = (await q('SELECT id FROM santa_people')).map((r) => r.id);
      if (ids.length < 3) throw new UserError(400, 'At least 3 people need to join before you can draw names.');
      for (const [giver, receiver] of drawRing(ids)) {
        await q('UPDATE santa_people SET gives_to = $1 WHERE id = $2', [receiver, giver]);
      }
      await q('UPDATE santa_state SET drawn_at = now() WHERE id = 1');
    });
    res.json({ ok: true });
  }));

  admin.post('/people/:id/pin', route(async (req, res) => {
    const code = String(randomInt(10000)).padStart(4, '0');
    const [p] = await db.query('UPDATE santa_people SET pin_hash = $1, pin_is_code = TRUE WHERE id = $2 RETURNING name', [hashPin(code), Number(req.params.id) || 0]);
    if (!p) throw new UserError(404, 'That person is no longer on the list.');
    wrongPins.delete(p.name.toLowerCase());
    res.json({ code });
  }));

  // After the draw, the leaver's Santa takes over the leaver's person. Nobody else is affected.
  admin.delete('/people/:id', route(async (req, res) => {
    await db.tx(async (q) => {
      const [state] = await q('SELECT drawn_at FROM santa_state WHERE id = 1 FOR UPDATE');
      const [p] = await q('SELECT * FROM santa_people WHERE id = $1', [Number(req.params.id) || 0]);
      if (!p) throw new UserError(404, 'That person is no longer on the list.');
      if (state.drawn_at) {
        const [{ n }] = await q('SELECT count(*)::int AS n FROM santa_people');
        if (n <= 3) throw new UserError(409, 'Only 3 people are left. Start the draw over instead.');
        await q('UPDATE santa_people SET gives_to = NULL WHERE id = $1', [p.id]);
        // Only someone who already looked needs telling. The note goes to them inside the app, not to the organiser.
        await q('UPDATE santa_people SET gives_to = $1, rematched = (opened_at IS NOT NULL) WHERE gives_to = $2', [p.gives_to, p.id]);
      }
      await q('DELETE FROM santa_people WHERE id = $1', [p.id]);
    });
    res.json({ ok: true });
  }));

  admin.post('/reset', route(async (req, res) => {
    await db.tx(async (q) => {
      await q('SELECT 1 FROM santa_state WHERE id = 1 FOR UPDATE');
      await q('UPDATE santa_people SET gives_to = NULL, rematched = FALSE, opened_at = NULL');
      await q('UPDATE santa_state SET drawn_at = NULL WHERE id = 1');
    });
    res.json({ ok: true });
  }));

  app.use('/api/admin', admin);
  app.use('/api', (req, res, next) => next(new UserError(404, 'Not found.')));
  app.use((req, res) => res.redirect('/'));

  app.use((err, req, res, next) => {
    const status = err.status || 500;
    if (status >= 500) console.error(err);
    res.status(status).json({
      error: err instanceof UserError ? err.message : 'Something went wrong on our side. Try again in a minute.',
      field: err.field,
    });
  });
  return app;
}
