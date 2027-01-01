import { SAMPLE } from './sample.js';

const isSide = new URLSearchParams(location.search).get('screen') === 'stack';
const KINDS = { today: "Today's Tasks", week: 'This Week', projects: 'Projects', notes: 'Notes', empty: 'Nothing' };
const DEFAULTS = {
  c1: '#28C5FE', c2: '#6B8BB1', c3: '#F77881', bg: '#000000', look: 'lcars',   // the three color slots, and the background
  show: { large: 'today', s1: 'week', s2: 'projects', s3: 'notes' },
  'size.split': [68, 32], 'size.mac': [1, 1, 1], 'size.monitor': [1, 1, 1],
};
const $ = (s, el = document) => el.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'text') n.textContent = v;
    else if (v !== false && v != null) n.setAttribute(k, v);
  }
  n.append(...kids.filter(Boolean)); return n;
};

/* ---------- saving, and keeping the two windows in step ---------- */
let state = {};
const get = (k) => state[k] ?? DEFAULTS[k];
const channel = new BroadcastChannel('star-trek-dashboard');
let pending = {}, timer;
let sample = false;   // true when there is no dashboard server (the recipe book copy): choices are kept in this browser only
const KEPT = 'star-trek-dashboard';
function put(k, v) {
  if (v === undefined) v = null;
  if (v === null) delete state[k]; else state[k] = v;
  if (!sample) pending[k] = v; else localStorage.setItem(KEPT, JSON.stringify(state));
  channel.postMessage({ patch: { [k]: v } });
  if (sample) return;
  clearTimeout(timer); timer = setTimeout(flush, 300);
}
async function flush() {
  if (!Object.keys(pending).length) return;
  const sent = pending; pending = {};
  try {
    const r = await fetch('state', { method: 'POST', body: JSON.stringify(sent) });
    if (!r.ok) throw 0;
    if (unsaved) { unsaved = false; toast('Saved again.'); }
  } catch {
    pending = { ...sent, ...pending }; unsaved = true;
    toast('Not saving right now. Double-click "Open Star Trek Dashboard" to restart it.', 6000);
    clearTimeout(timer); timer = setTimeout(flush, 5000);
  }
}
let unsaved = false;
addEventListener('pagehide', () => { if (Object.keys(pending).length) navigator.sendBeacon('state', JSON.stringify(pending)); });

let toastTimer;
function toast(text, ms = 3500) { const t = $('#toast'); t.textContent = text; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), ms); }

/* ---------- colors ---------- */
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (a) => '#' + a.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('').toUpperCase();
const mix = (a, b, t) => hex(rgb(a).map((x, i) => x + (rgb(b)[i] - x) * t));
const lum = (h) => { const [r, g, b] = rgb(h).map((v) => ((v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
const on = (c) => (contrast(c, '#101214') >= contrast(c, '#FFFFFF') ? '#101214' : '#FFFFFF');
const readable = (c, bg) => { for (let t = 0; t <= 1; t += .1) { const m = mix(c, on(bg), t); if (contrast(m, bg) >= 4.5) return m; } return on(bg); };
const COLORS = ['c1', 'c2', 'c3', 'ink', 'bg'];
// Lettering is white until a font color is picked. Only a pale page background turns unpicked lettering dark.
const ink = () => state.ink ?? '#FFFFFF';
const inkOnPage = () => state.ink ?? (on(get('bg')) === '#FFFFFF' ? '#FFFFFF' : '#101214');
const color = (k) => (k === 'ink' ? ink() : get(k));
function paint() {
  document.documentElement.dataset.look = get('look');
  const r = document.documentElement.style, bg = get('bg'), text = inkOnPage();
  for (const k of ['c1', 'c2', 'c3']) { r.setProperty(`--${k}`, get(k)); r.setProperty(`--${k}-on`, ink()); r.setProperty(`--${k}-edge`, contrast(ink(), get(k)) < 3 ? (lum(ink()) > .4 ? '0 0 2px rgb(0 0 0 / .55)' : '0 0 2px rgb(255 255 255 / .55)') : 'none'); r.setProperty(`--${k}-text`, readable(get(k), bg)); }
  const surface = mix(bg, on(bg), .05);
  const set = { bg, text, surface, border: mix(bg, on(bg), .18), muted: state.ink ? mix(text, surface, .25) : readable(mix(bg, on(bg), .65), surface), accent: get('c1') };
  for (const [k, v] of Object.entries(set)) r.setProperty(`--fr-${k}`, v, 'important');
  r.setProperty('--plain-text', on(bg));   // for the Display box and messages, so they can always be read
  r.colorScheme = on(bg) === '#FFFFFF' ? 'dark' : 'light';
}

/* ---------- words you can type over ---------- */
// Typed words live under "word.<id>", apart from the Notion information, so a refresh can never erase them.
function words(tag, id, fallback, { lines = false, hint = '', ...props } = {}) {
  const n = el(tag, { contenteditable: 'plaintext-only', spellcheck: 'false', 'data-word': id, 'data-hint': hint, role: 'textbox', 'aria-label': hint || fallback, ...props });
  n.dataset.fallback = fallback; n.textContent = state['word.' + id] ?? fallback;
  n.addEventListener('input', () => {
    if (!n.textContent.trim()) n.textContent = '';
    put('word.' + id, n.innerText.replace(/\n$/, ''));
  });
  n.addEventListener('blur', () => { if (!n.textContent && fallback) { put('word.' + id, null); n.textContent = fallback; } n.scrollLeft = 0; });
  n.addEventListener('keydown', (e) => { if (e.key === 'Escape' || (e.key === 'Enter' && !lines)) { e.preventDefault(); n.blur(); } });
  return n;
}

/* ---------- areas ---------- */
const chevron = () => { const s = document.createElement('span'); s.style.display = 'contents'; s.innerHTML = '<svg viewBox="0 0 12 8" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M1 1l5 5 5-5"/></svg>'; return s; };
const contents = (kind) => {
  const b = el('div', { class: 'body' });
  if (kind === 'notes') b.append(words('div', 'notes', '', { lines: true, hint: 'Type your notes here', class: 'typed notes', 'aria-multiline': 'true' }));
  else if (kind !== 'empty') {
    b.append(el('ul', {}, ...SAMPLE[kind].map(([t, tag, now]) => el('li', now ? { class: 'now' } : {}, el('span', { text: t }), el('span', { class: 'tag', text: tag })))),
      words('div', 'under.' + kind, '', { lines: true, hint: 'Type here', class: 'typed', 'aria-multiline': 'true' }));
  }
  return b;
};
function area(slot, tag = 'section') {
  const kind = get('show')[slot];
  const pick = el('button', { class: 'pick', title: 'Choose what this shows', 'aria-label': 'Choose what this area shows', 'aria-haspopup': 'menu', onclick: () => choose(slot, pick) }, chevron());
  const head = el('div', { class: 'head' }, kind === 'empty' ? el('h2') : words('h2', 'title.' + kind, KINDS[kind]), pick);
  const n = el(tag, { class: slot === 'large' ? 'large' : 'area', 'data-slot': slot });
  if (slot === 'large') n.append(el('div', { class: 'bracket' }), head, contents(kind));
  else n.append(head, el('div', { class: 'rail' }), contents(kind));
  return n;
}
const titleOf = (k) => state['word.title.' + k] || KINDS[k];
const setShow = (slot, kind) => { put('show', { ...get('show'), [slot]: kind }); render(); };
function choose(slot, btn) {
  if (closeChoices()) return;
  const box = el('div', { class: 'choices', role: 'menu' }, ...Object.keys(KINDS).map((k) =>
    el('button', { role: 'menuitemradio', 'aria-checked': String(get('show')[slot] === k), text: titleOf(k), onclick: () => { closeChoices(); setShow(slot, k); $(`[data-slot=${slot}] .pick`)?.focus({ focusVisible: false }); } })));
  document.body.append(box);
  const r = btn.getBoundingClientRect();
  box.style.left = Math.max(8, Math.min(r.right - box.offsetWidth, innerWidth - box.offsetWidth - 8)) + 'px';
  box.style.top = Math.max(8, Math.min(r.bottom + 6, innerHeight - box.offsetHeight - 8)) + 'px';
  box.addEventListener('keydown', (e) => {
    const all = [...box.children], i = all.indexOf(document.activeElement), d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (d) { e.preventDefault(); all[(i + d + all.length) % all.length].focus(); }
    if (e.key === 'Tab') closeChoices();
  });
  $('[aria-checked=true]', box)?.focus({ focusVisible: false });
  setTimeout(() => addEventListener('pointerdown', outside, true));
  choicesFor = btn;
}
let choicesFor;
const outside = (e) => { if (!e.target.closest('.choices') && !choicesFor?.contains(e.target)) closeChoices(); };
function closeChoices() { const c = $('.choices'); removeEventListener('pointerdown', outside, true); c?.remove(); return !!c; }

/* ---------- dividers ---------- */
function grip(box, dir, key, index, tracks) {
  const col = dir === 'col';
  const g = el('div', { class: `grip ${dir}`, role: 'separator', tabindex: '0', 'aria-orientation': col ? 'vertical' : 'horizontal', 'aria-label': 'Divider: drag to resize, double-click to reset', title: 'Drag to resize. Double-click to reset.' }, el('i'));
  const areas = () => [...box.children].filter((n) => !n.classList.contains('grip')).map((n) => n.getBoundingClientRect()[col ? 'width' : 'height']);
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const min = col ? [22 * rem, 13 * rem] : [3 * rem, 3 * rem];
  const move = (from, d) => {
    const v = [...from], sum = v[index] + v[index + 1];
    v[index] = Math.max(min[0], Math.min(sum - min[1], v[index] + d)); v[index + 1] = sum - v[index];
    tracks(v); return v;
  };
  const keep = (v) => { const t = v.reduce((a, b) => a + b); put(key, v.map((x) => +(x / t * 100).toFixed(2))); };
  g.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    e.preventDefault(); g.setPointerCapture(e.pointerId); g.classList.add('on'); document.body.classList.add('dragging');
    const at = col ? e.clientX : e.clientY, from = areas(); let v = null;
    const mv = (ev) => { v = move(from, (col ? ev.clientX : ev.clientY) - at); };
    const up = () => { g.removeEventListener('pointermove', mv); g.classList.remove('on'); document.body.classList.remove('dragging'); if (v) keep(v); };
    g.addEventListener('pointermove', mv); g.addEventListener('lostpointercapture', up, { once: true });
  });
  g.addEventListener('dblclick', () => { put(key, null); tracks(get(key)); });
  g.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: col && -24, ArrowRight: col && 24, ArrowUp: !col && -24, ArrowDown: !col && 24 }[e.key];
    if (d) { e.preventDefault(); keep(move(areas(), d)); }
    if (e.key === 'Enter') { put(key, null); tracks(get(key)); }
  });
  return g;
}
function stack() {
  const key = isSide ? 'size.monitor' : 'size.mac', box = el('div', { class: 'stack' });
  const tracks = (v) => { const t = v.reduce((a, b) => a + b); box.style.gridTemplateRows = v.map((x) => `minmax(3rem, ${(x / t * 100).toFixed(3)}fr)`).join(' 1.25rem '); };
  tracks(get(key));
  box.append(area('s1'), grip(box, 'row', key, 0, tracks), area('s2'), grip(box, 'row', key, 1, tracks), area('s3'));
  return box;
}

/* ---------- the monitor window ---------- */
let out = false, misses = 0;
const sideOpen = async () => (await navigator.locks.query()).held.some((l) => l.name === 'stack-window');
const setOut = (v) => { if (v !== out) { out = v; render(); } };
function sendOut() {
  if (out) { channel.postMessage({ close: true }); return; }
  const w = open('?screen=stack', 'star-trek-stack', 'popup,width=900,height=800');
  if (!w) return toast('Chrome blocked the new window. Choose "Always allow pop-ups" in the address bar, then try again.', 7000);
  toast('Drag the new window to your monitor. Close it to bring the stack back.', 6000);
}

/* ---------- drawing the page ---------- */
let colorsOpen = false;
// Her format: 20270101  |  FRIDAY  |  09:28AM
const clock = () => {
  const d = new Date(), two = (n) => String(n).padStart(2, '0');
  return [`${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}`, d.toLocaleDateString('en-US', { weekday: 'long' }).toUpperCase(),
    `${two(d.getHours() % 12 || 12)}:${two(d.getMinutes())}${d.getHours() < 12 ? 'AM' : 'PM'}`].join('  |  ');
};
let clickTimer;
function menuButton(id, label, onclick, pressed, about) {
  const b = el('button', { 'aria-pressed': pressed == null ? null : String(pressed), title: (about ? about + '. ' : '') + 'Double-click to rename' }, el('span', { 'data-word': 'menu.' + id, text: state['word.menu.' + id] ?? label }));
  // Buttons that open something wait a moment, so a double-click renames them instead
  const waits = id === 'stack' || id === 'alexandria' || id === 'colors';
  b.addEventListener('click', (e) => {
    clearTimeout(clickTimer);
    if (b.querySelector('input') || e.detail > 1) return;
    if (waits && e.detail) clickTimer = setTimeout(onclick, 300); else onclick();
  });
  return b;
}
// Double-click a menu button to rename it. Listening here, since the first click may redraw the button.
document.addEventListener('dblclick', (e) => {
  const b = e.target.closest?.('.menu button'), s = b && $('[data-word]', b); if (!s) return;
  const old = s.textContent, box = el('input', { value: old, 'aria-label': 'Button name', style: 'width:100%;background:none;border:0;border-bottom:1px solid' });
  let done = false;
  const end = (keep) => { if (done) return; done = true; const v = box.value.trim(); if (keep && v !== old) put('word.' + s.dataset.word, v || null); render(); };
  box.addEventListener('blur', () => end(true));
  box.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') end(true); if (ev.key === 'Escape') end(false); });
  box.addEventListener('keyup', (ev) => { if (ev.key === ' ') ev.preventDefault(); });
  s.replaceWith(box); box.focus(); box.select();
});

function render() {
  closeChoices(); paint();
  const app = $('#app');
  const top = el('header', { class: 'top' });
  if (isSide) {
    document.title = 'Side Stack';
    top.append(el('div', { class: 'bar start' }), words('h1', 'sideheading', 'Side Stack'), el('div', { class: 'bar' }), el('div', { class: 'bar end' }));
    app.replaceChildren(el('div', { class: 'screen side' }, top, stack()));
    return;
  }
  top.append(el('div', { class: 'elbow' }), el('div', { class: 'bar' }), words('h1', 'heading', 'Systems Display'), el('div', { class: 'bar end' }));
  const large = get('show').large;
  const view = (k) => menuButton(k, KINDS[k], () => setShow('large', k), large === k);
  const menu = el('nav', { class: 'menu', 'aria-label': 'Menu' },
    menuButton('today', 'Today', () => setShow('large', 'today'), large === 'today'), view('week'), view('projects'), view('notes'),
    menuButton('alexandria', 'Alexandria', () => (get('link.alexandria') ? open(get('link.alexandria'), '_blank', 'noopener') : toast('Alexandria needs its web address first.'))),
    el('div', { class: 'fill' }),
    menuButton('stack', 'Stack', sendOut, out, out ? 'Bring the stack back to this screen' : 'Send the stack to your monitor'),
    menuButton('colors', 'Display', () => { colorsOpen = !colorsOpen; drawer(); }));
  const work = el('main', { class: 'work' });
  if (out) { work.style.gridTemplateColumns = 'minmax(0, 1fr)'; work.append(area('large')); }
  else {
    const tracks = (v) => { const t = v.reduce((a, b) => a + b); work.style.gridTemplateColumns = `minmax(0, ${(v[0] / t * 100).toFixed(3)}fr) 1.25rem minmax(13rem, ${(v[1] / t * 100).toFixed(3)}fr)`; };
    tracks(get('size.split'));
    const g = grip(work, 'col', 'size.split', 0, tracks); g.style.width = '1.25rem';
    const side = stack(); 
    work.append(area('large'), g, side);
  }
  const bottom = el('footer', { class: 'bottom' }, el('div', { class: 'elbow' }),
    el('div', { class: 'line' }, el('time', { text: clock() })),
    el('div', { class: 'when' }, words('span', 'version', 'LCARS VKRS v1')));
  app.replaceChildren(el('div', { class: 'screen main' }, top, menu, work, bottom));
  drawer();
}

/* ---------- colors drawer ---------- */
function drawer() {
  $('.colors')?.remove(); if (!colorsOpen) return;
  const refresh = () => { paint(); d.querySelectorAll('[data-sync]').forEach((i) => { if (i !== document.activeElement || i.type === 'color') i.value = color(i.dataset.sync); }); };
  const row = (label, key) => {
    const now = color(key), write = (v) => put(key, v);
    const swatch = el('input', { type: 'color', value: now, 'data-sync': key, 'aria-label': label });
    const code = el('input', { type: 'text', value: now, maxlength: '7', 'data-sync': key, 'aria-label': label + ' code', spellcheck: 'false' });
    swatch.addEventListener('input', () => { write(swatch.value.toUpperCase()); refresh(); });
    code.addEventListener('input', () => { const v = '#' + code.value.trim().replace(/^#/, ''), ok = /^#[0-9a-f]{6}$/i.test(v); code.setAttribute('aria-invalid', String(!ok)); if (ok) { write(v.toUpperCase()); refresh(); } });
    code.addEventListener('blur', () => { code.setAttribute('aria-invalid', 'false'); refresh(); });
    return el('label', {}, el('span', { text: label }), code, swatch);
  };
  const KEYS = COLORS;
  const reset = el('button', { class: 'plain', text: 'Back To Original Colors', onclick: () => {
    const before = KEYS.map((k) => state[k] ?? null); KEYS.forEach((k) => put(k, null)); paint(); drawer();
    $('.colors').append(el('button', { class: 'plain', text: 'Undo', onclick: () => { KEYS.forEach((k, i) => put(k, before[i])); paint(); drawer(); } }));
  } });
  const d = el('aside', { class: 'colors', 'aria-label': 'Display' },
    el('div', { class: 'head' }, el('h2', { text: 'Display' }), el('button', { class: 'plain', text: 'Close', onclick: () => { colorsOpen = false; drawer(); } })),
    el('div', { class: 'looks', role: 'group', 'aria-label': 'Look' }, ...[['lcars', 'LCARS'], ['sleek', 'Sleek']].map(([k, t]) =>
      el('button', { 'aria-pressed': String(get('look') === k), text: t, onclick: () => { put('look', k); paint(); drawer(); } }))),
    row('Frame And Titles', 'c1'), row('Menu And Lines', 'c2'), row('Panels And Alerts', 'c3'), row('Font Color', 'ink'), row('Background', 'bg'),
    reset);
  document.body.append(d);
}

/* ---------- start ---------- */
channel.onmessage = ({ data }) => {
  if (data.close && isSide) return close();
  if (data.hello && !isSide) { misses = 0; return setOut(true); }
  if (!data.patch) return;
  for (const [k, v] of Object.entries(data.patch)) {
    if (v === null) delete state[k]; else state[k] = v;
    if (COLORS.includes(k) || k === 'look') paint();
    else if (k === 'show') render();
    else if (k.startsWith('word.')) document.querySelectorAll(`[data-word="${k.slice(5)}"]`).forEach((n) => { if (n !== document.activeElement) n.textContent = v ?? n.dataset.fallback ?? ''; });
  }
};
// The same words can appear in two areas of one window
document.addEventListener('input', (e) => { const id = e.target.dataset?.word; if (id) document.querySelectorAll(`[data-word="${id}"]`).forEach((n) => { if (n !== e.target) n.textContent = e.target.innerText.replace(/\n$/, ''); }); });
addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; const b = choicesFor; if (closeChoices()) b?.focus(); else if (colorsOpen) { colorsOpen = false; drawer(); } });

try {
  const r = await fetch('state');
  if (r.status === 404) { sample = true; state = JSON.parse(localStorage.getItem(KEPT) || '{}'); } else state = await r.json();
} catch { toast('Could not load your saved choices.'); }
if (isSide) navigator.locks.request('stack-window', () => { channel.postMessage({ hello: true }); return new Promise(() => {}); });
else {
  out = await sideOpen();
  setInterval(async () => {
    const t = $('time'); if (t && t.textContent !== clock()) t.textContent = clock();
    if (await sideOpen()) { misses = 0; setOut(true); } else if (out && ++misses >= 2) { misses = 0; setOut(false); }
  }, 700);
}
render();
