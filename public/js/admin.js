import { api, $, el, showError } from './common.js';

const plural = (n) => `${n} ${n === 1 ? 'person' : 'people'}`;
let state;

const say = (text, bad) => { const n = $('#notice'); n.textContent = text; n.classList.toggle('bad', Boolean(bad)); n.hidden = !text; };

function ask(title, text, action, cancel = true) {
  const d = $('#confirm');
  $('h2', d).textContent = title;
  $('p', d).textContent = text;
  $('#yes').textContent = action;
  $('#no').hidden = !cancel;
  d.classList.toggle('code-shown', !cancel);
  d.returnValue = '';
  d.showModal();
  return new Promise((ok) => d.addEventListener('close', () => ok(d.returnValue === 'yes'), { once: true }));
}

async function run(button, work) {
  button.disabled = true;
  say('');
  try {
    const text = await work();
    await load();
    if (text) say(text);
  } catch (err) {
    if (err.status === 401) return gate();
    await load().catch(() => {});
    say(err.message, true);
  } finally { button.disabled = false; }
}

function status(p) {
  if (p.choosingPin) return ['Has a code, has not chosen a new PIN yet', 'bad'];
  if (!state.drawn) return ['On the list', ''];
  return p.opened ? ['Opened their present', 'good'] : ['Not opened yet', ''];
}

function row(p) {
  const [text, tone] = status(p);
  const pin = el('button', { type: 'button', className: 'quiet', textContent: 'Reset PIN' });
  pin.setAttribute('aria-label', `Reset PIN for ${p.name}`);
  pin.addEventListener('click', async () => {
    if (await ask(`Reset PIN for ${p.name}?`, 'Their old PIN stops working. You get a one-time code to give them, and they choose a new PIN that only they know.', 'Reset PIN')) {
      run(pin, async () => {
        const { code } = await api(`/admin/people/${p.id}/pin`, 'POST');
        await ask(`Code: ${code}`, `Give this to ${p.name} in private. They enter their name and this code under "Open my page", then choose their own PIN. The code stops working after that.`, 'Done', false);
      });
    }
  });
  const remove = el('button', { type: 'button', className: 'quiet', textContent: 'Remove' });
  remove.setAttribute('aria-label', `Remove ${p.name}`);
  remove.addEventListener('click', async () => {
    const yes = await ask(`Remove ${p.name}?`, state.drawn
      ? 'Their Secret Santa quietly gets a new person. This cannot be undone.'
      : 'Their letter will be deleted. This cannot be undone.', 'Remove');
    if (yes) {
      run(remove, async () => {
        await api(`/admin/people/${p.id}`, 'DELETE');
        return `${p.name} was removed.${state.drawn ? ' One match may have changed. The front page will ask people who already looked to check again, so a short reminder to everyone helps.' : ''}`;
      });
    }
  });
  const actions = el('div', { className: 'row-actions' }, pin, remove);
  return el('li', {},
    el('div', { className: 'who' }, el('strong', { textContent: p.name }), el('span', { textContent: p.dept })),
    el('p', { className: `status ${tone}`, textContent: text }),
    actions);
}

const deptKey = (p) => p.dept.toLowerCase();

function fillDepts() {
  const select = $('#dept');
  const chosen = select.value;
  const names = new Map(state.people.map((p) => [deptKey(p), p.dept]).sort((a, b) => (a[1] < b[1] ? 1 : -1)));
  select.replaceChildren(el('option', { value: '', textContent: 'All departments' }),
    ...[...names].sort().map(([value, textContent]) => el('option', { value, textContent })));
  select.value = names.has(chosen) ? chosen : '';
}

function showPeople() {
  const dept = $('#dept').value;
  const words = $('#search').value.trim().toLowerCase();
  const found = state.people.filter((p) => (!dept || deptKey(p) === dept) && p.name.toLowerCase().includes(words));
  $('#people').replaceChildren(...found.map(row));
  $('#none').hidden = found.length > 0 || !state.people.length;
}

function gate() {
  $('#gate').hidden = false;
  $('#desk').hidden = true;
}

async function load() {
  state = await api('/admin/people');
  const { people, drawn } = state;
  $('#gate').hidden = true;
  $('#desk').hidden = false;
  $('#title').textContent = drawn ? 'Names are drawn' : `${plural(people.length)} on the list`;
  $('#summary').textContent = drawn
    ? `${people.filter((p) => p.opened).length} of ${people.length} have opened their present.`
    : people.length < 3 ? 'You need at least 3 people to draw names.' : 'Draw names once everyone has joined. The list closes when you do.';
  $('#draw').hidden = drawn;
  $('#draw').disabled = people.length < 3;
  $('#reset').hidden = !drawn;
  $('#filter').hidden = !people.length;
  fillDepts();
  showPeople();
  $('#empty').hidden = people.length > 0;
}

$('#dept').addEventListener('change', showPeople);
$('#search').addEventListener('input', showPeople);
$('#login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  try {
    await api('/admin/login', 'POST', { password: form.elements.password.value });
    form.reset();
    $('.form-error', form).hidden = true;
    await load();
  } catch (err) { showError(form, err); }
});
$('#draw').addEventListener('click', async (e) => {
  const button = e.currentTarget;
  const n = state.people.length;
  if (await ask(`Draw names for ${plural(n)}?`, `The list closes and wishes are locked. After this, ask HR to send the email telling everyone to look.`, 'Draw names')) {
    run(button, async () => { await api('/admin/draw', 'POST'); return 'Names drawn. Everyone can open their present now, so HR can send the email.'; });
  }
});
$('#reset').addEventListener('click', async (e) => {
  const button = e.currentTarget;
  if (await ask('Start the draw over?', 'Every match is thrown away and the list opens again. Anyone who already bought a gift may have bought it for the wrong person.', 'Start over')) {
    run(button, async () => { await api('/admin/reset', 'POST'); return 'The list is open again.'; });
  }
});
$('#logout').addEventListener('click', async () => { await api('/admin/logout', 'POST'); gate(); });

load().catch(gate);
