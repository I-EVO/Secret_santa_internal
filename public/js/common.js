export async function api(path, method = 'GET', body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'content-type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error("Can't reach the server. Check your internet and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Try again in a minute.'), { field: data.field, status: res.status });
  return data;
}
export const $ = (sel, root = document) => root.querySelector(sel);

export function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids.filter((k) => k !== null && k !== undefined && k !== ''));
  return node;
}
export function showError(form, err) {
  const box = $('.form-error', form);
  box.textContent = err.message;
  box.hidden = false;
  form.querySelectorAll('[aria-invalid]').forEach((n) => n.removeAttribute('aria-invalid'));
  const field = err.field && form.elements[err.field];
  if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
}
// An old error should not linger once the person starts fixing it.
document.addEventListener('input', (e) => {
  const form = e.target.form;
  const box = form && $('.form-error', form);
  if (!box || box.hidden) return;
  box.hidden = true;
  form.querySelectorAll('[aria-invalid]').forEach((n) => n.removeAttribute('aria-invalid'));
});
export const readWishes = (form) => ({
  wishes: [1, 2, 3, 4, 5].map((i) => form.elements[`wish${i}`].value),
  idea: form.elements.idea.value,
});
