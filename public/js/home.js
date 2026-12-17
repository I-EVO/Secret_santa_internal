import { api, $, showError, readWishes } from './common.js';
import { burstFrom } from './glitter.js';
import { drawScene, flySanta } from './scene.js';

drawScene($('#skyline'));
flySanta($('#sleigh'), $('.hero'));

// Remembers that this browser already sealed a letter, so the same person can't fill the form again by mistake.
const STORAGE_KEY = 'santaLetter';
const getSaved = () => { try { return JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch { return null; } };
const saveLetter = (name, page) => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ name, page })); } catch {} };
const clearSaved = () => { try { localStorage.removeItem(STORAGE_KEY); } catch {} };

const form = $('#join');
const signature = $('#signature');
form.elements.name.addEventListener('input', (e) => { signature.textContent = e.target.value.trim(); });

const code = new URLSearchParams(location.search).get('code');
if (code) form.elements.code.value = code;

api('/status').then((s) => {
  if (s.needsCode) { $('#code-row').hidden = false; form.elements.code.required = true; }
  if (s.exchange) { $('#exchange').textContent = `Gift exchange: ${s.exchange}`; $('#exchange').hidden = false; }
  $('#changed').hidden = !s.changed;
  if (s.drawn) {
    form.hidden = true;
    $('#cta').textContent = 'See whose Santa I am';
    $('#cta').href = '#open';
    $('#open-title').textContent = 'The names are drawn!';
    $('#open-text').textContent = 'A present with one name inside is waiting for you. Enter the name and PIN from your letter.';
    return;
  }
  const saved = getSaved();
  if (saved) {
    form.hidden = true;
    $('#open').hidden = true;
    $('#sealed-name').textContent = saved.name;
    $('#open-page').href = saved.page;
    $('#sealed').hidden = false;
  }
}).catch(() => {});

$('#not-me').addEventListener('click', (e) => {
  e.preventDefault();
  clearSaved();
  $('#sealed').hidden = true;
  $('#open').hidden = false;
  form.hidden = false;
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const button = $('button[type=submit]', form);
  $('.form-error', form).hidden = true;
  button.disabled = true;
  button.textContent = 'Sealing your letter';
  try {
    const f = form.elements;
    const { page } = await api('/join', 'POST', {
      name: f.name.value, dept: f.dept.value, pin: f.pin.value, code: f.code.value, ...readWishes(form),
    });
    const firstName = f.name.value.trim().split(/\s+/)[0];
    saveLetter(firstName, page);
    $('#open-page').href = page;
    $('#sealed-name').textContent = firstName;
    form.hidden = true;
    form.reset();
    $('#open').hidden = true;
    const sealed = $('#sealed');
    sealed.hidden = false;
    sealed.scrollIntoView({ block: 'center' });
    $('h2', sealed).focus({ preventScroll: true });
    setTimeout(() => burstFrom($('.seal', sealed)), 1050);
  } catch (err) {
    showError(form, err);
  } finally {
    button.disabled = false;
    button.textContent = 'Seal and send my letter';
  }
});

const open = $('#open');
open.addEventListener('submit', async (e) => {
  e.preventDefault();
  const button = $('button', open);
  $('.form-error', open).hidden = true;
  button.disabled = true;
  try {
    const f = open.elements;
    const { page, choosePin } = await api('/open', 'POST', { name: f.name.value, pin: f.pin.value, newPin: f.newPin.value });
    if (choosePin) {
      $('#new-pin').hidden = false;
      f.newPin.focus();
      return;
    }
    open.reset();
    location.href = page;
  } catch (err) { showError(open, err); } finally { button.disabled = false; }
});
