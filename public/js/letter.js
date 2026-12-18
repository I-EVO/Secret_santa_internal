import { api, $, el, showError, readWishes } from './common.js';
import { burstFrom, still } from './glitter.js';

const token = location.pathname.split('/')[2];
const show = (id) => document.querySelectorAll('main > section').forEach((s) => { s.hidden = s.id !== id; });

function reveal(m) {
  $('#match-name').textContent = m.name;
  $('#match-dept').textContent = m.dept;
  $('#match-wishes').replaceChildren(...m.wishes.map((w) => el('li', { textContent: w })));
  $('#match-wishes').hidden = !m.wishes.length;
  $('#match-idea').textContent = m.idea;
  $('#match-idea').hidden = !m.idea;
  show('match');
  $('#match-name').focus({ preventScroll: true });
  scrollTo(0, 0);
}

async function unwrap(animate) {
  const gift = $('#gift');
  gift.disabled = true;
  try {
    const m = await api(`/letter/${token}/unwrap`, 'POST');
    if (animate && !still) {
      gift.classList.add('open');
      setTimeout(() => burstFrom(gift), 420);
      setTimeout(() => reveal(m), 1500);
    } else reveal(m);
  } catch (err) {
    $('#gift-error').textContent = err.message;
    gift.disabled = false;
    show('wrapped');
  }
}

async function load() {
  try {
    const p = await api(`/letter/${token}`);
    const first = p.name.split(/\s+/)[0];
    document.querySelectorAll('[data-first]').forEach((n) => { n.textContent = first; });
    document.querySelectorAll('[data-exchange]').forEach((n) => { n.textContent = `Gift exchange: ${p.exchange}`; n.hidden = !p.exchange; });
    $('#pin-box').hidden = false;
    if (p.drawn) {
      $('#rematched').hidden = !p.rematched;
      if (p.opened) return unwrap(false);
      $('#gift').addEventListener('click', () => unwrap(true));
      return show('wrapped');
    }
    const form = $('#edit');
    p.wishes.forEach((w, i) => { form.elements[`wish${i + 1}`].value = w; });
    form.elements.idea.value = p.idea;
    show('waiting');
  } catch (err) {
    $('#lost-text').textContent = err.message;
    show('lost');
  }
}

$('#change-pin-link').addEventListener('click', (e) => {
  e.preventDefault();
  $('#pin-form').hidden = !$('#pin-form').hidden;
});
$('#pin-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const button = $('button', form);
  $('.form-error', form).hidden = true;
  $('#pin-saved').textContent = '';
  const pin = form.elements.pin.value.trim();
  if (form.elements.pin2.value.trim() !== pin) {
    return showError(form, { message: "The PINs don't match. Enter the same 4 digits twice.", field: 'pin2' });
  }
  button.disabled = true;
  try {
    await api(`/letter/${token}/pin`, 'POST', { pin });
    form.reset();
    $('#pin-saved').textContent = 'PIN updated. Use it next time you open your page.';
  } catch (err) { showError(form, err); } finally { button.disabled = false; }
});

$('#edit').addEventListener('input', () => { $('#saved').textContent = ''; });
$('#edit').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const button = $('button', form);
  $('.form-error', form).hidden = true;
  button.disabled = true;
  try {
    await api(`/letter/${token}`, 'PUT', readWishes(form));
    $('#saved').textContent = 'Wishes saved.';
    burstFrom(button);
  } catch (err) { showError(form, err); } finally { button.disabled = false; }
});

load();
