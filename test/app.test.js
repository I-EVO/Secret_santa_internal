import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../src/db.js';
import { createApp } from '../src/app.js';
import { drawRing } from '../src/draw.js';

test('everyone gives once, receives once, and never draws themselves', () => {
  for (let run = 0; run < 2000; run++) {
    const ids = Array.from({ length: 3 + (run % 40) }, (_, i) => i + 1);
    const pairs = drawRing(ids);
    assert.equal(new Set(pairs.map((p) => p[0])).size, ids.length);
    assert.equal(new Set(pairs.map((p) => p[1])).size, ids.length);
    assert.ok(pairs.every(([a, b]) => a !== b));
  }
});

test('join, draw, open with PIN, leave and reset', async (t) => {
  process.env.LOCAL_DB = 'memory://';
  const db = await openDb(process.env.TEST_DATABASE_URL);
  await db.query('TRUNCATE santa_people');
  await db.query('UPDATE santa_state SET drawn_at = NULL');
  const server = createApp(db, { adminPassword: 'secret', joinCode: 'Mistletoe' }).listen(0);
  t.after(async () => { server.close(); server.closeAllConnections(); await db.close(); });

  let cookie = '';
  const call = async (method, path, body) => {
    const r = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
      method, headers: { 'content-type': 'application/json', cookie }, body: body && JSON.stringify(body) });
    if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie').split(';')[0];
    return { status: r.status, body: await r.json() };
  };
  const join = (i, extra = {}) => call('POST', '/join', { code: 'mistletoe', name: `Person ${i}`, dept: 'Design', pin: `000${i}`.slice(-4), wishes: [`wish of ${i}`], ...extra });
  const open = (name, pin) => call('POST', '/open', { name, pin });

  assert.equal((await join(0, { code: 'nope' })).status, 403);
  assert.equal((await join(0, { wishes: ['  '] })).status, 400);
  for (const pin of ['', '12', '12a4', '12345']) assert.equal((await join(0, { pin })).body.field, 'pin');

  const tokens = {};
  for (let i = 1; i <= 8; i++) {
    const r = await join(i);
    assert.equal(r.status, 201);
    tokens[`Person ${i}`] = r.body.page.split('/').pop();
  }
  assert.equal((await join(1, { name: ' person  1 ' })).body.field, 'name');
  assert.ok(!JSON.stringify(await db.query('SELECT * FROM santa_people')).includes('"0001"'));

  assert.equal((await open('person 1', '0001')).body.page, `/letter/${tokens['Person 1']}`);
  assert.equal((await open('Nobody', '0001')).status, 401);
  for (let i = 0; i < 8; i++) assert.equal((await open('Person 2', '9999')).status, 401);
  assert.equal((await open('Person 2', '0002')).status, 429);
  assert.equal((await open('Person 3', '0003')).status, 200);

  assert.equal((await call('POST', `/letter/${tokens['Person 1']}/unwrap`)).status, 409);
  assert.equal((await call('PUT', `/letter/${tokens['Person 1']}`, { wishes: ['changed'] })).status, 200);
  for (const [m, p] of [['GET', '/admin/people'], ['POST', '/admin/draw'], ['POST', '/admin/people/1/pin']]) assert.equal((await call(m, p)).status, 401);
  assert.equal((await call('POST', '/admin/login', { password: 'x' })).status, 401);
  assert.equal((await call('POST', '/admin/login', { password: 'secret' })).status, 200);

  const people = async () => (await call('GET', '/admin/people')).body.people;
  const two = (await people()).find((p) => p.name === 'Person 2');
  const { code } = (await call('POST', `/admin/people/${two.id}/pin`)).body;
  assert.equal((await open('Person 2', '0002')).status, 401);
  assert.deepEqual((await open('Person 2', code)).body, { choosePin: true });
  const choose = (newPin) => call('POST', '/open', { name: 'Person 2', pin: code, newPin });
  assert.equal((await choose(code)).body.field, 'newPin');
  const own = code === '4321' ? '4322' : '4321';
  assert.equal((await choose(own)).body.page, `/letter/${tokens['Person 2']}`);
  assert.equal((await open('Person 2', code)).status, 401);
  assert.equal((await open('Person 2', own)).status, 200);

  assert.equal((await call('POST', '/admin/draw')).status, 200);
  assert.equal((await call('POST', '/admin/draw')).status, 409);
  assert.equal((await join(9)).status, 409);
  assert.equal((await call('PUT', `/letter/${tokens['Person 1']}`, { wishes: ['late'] })).status, 409);

  const unwrapAll = async (names) => {
    const got = {};
    for (const n of names) got[n] = (await call('POST', `/letter/${tokens[n]}/unwrap`)).body.name;
    assert.equal(new Set(Object.values(got)).size, names.length);
    assert.ok(Object.entries(got).every(([a, b]) => a !== b && names.includes(b)));
    return got;
  };
  const before = await unwrapAll(Object.keys(tokens));
  const desk = await people();
  assert.ok(!/gives_to|pin_hash|token|wish|rematch/.test(JSON.stringify(desk)));
  assert.ok(desk.every((p) => p.opened));

  const santa = Object.keys(before).find((n) => before[n] === 'Person 3');
  const gone = await call('DELETE', `/admin/people/${desk.find((p) => p.name === 'Person 3').id}`);
  assert.deepEqual(gone.body, { ok: true });
  assert.deepEqual(await people(), desk.filter((p) => p.name !== 'Person 3'), 'the organiser sees no sign of whose match changed');
  assert.equal((await call('GET', '/status')).body.changed, true);
  assert.equal((await call('GET', `/letter/${tokens[santa]}`)).body.opened, false);
  assert.equal((await open('Person 3', '0003')).status, 401);
  delete tokens['Person 3'];
  const after = await unwrapAll(Object.keys(tokens));
  assert.deepEqual(Object.keys(after).filter((n) => after[n] !== before[n]), [santa]);
  assert.equal((await call('GET', '/status')).body.changed, false);

  assert.equal((await call('POST', '/admin/reset')).status, 200);
  assert.equal((await call('GET', `/letter/${tokens['Person 1']}`)).body.drawn, false);
  assert.equal((await join(11)).status, 201);
});
