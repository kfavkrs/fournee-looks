/* The quiet layout: rearranges Fournée's panel into closed toggles. Nothing of Fournée's is changed or copied; its own
   elements are moved inside its own container, so its code keeps working. A section this file doesn't know (something
   new in Fournée) becomes its own closed toggle under Fournée's title. If Fournée's markup changes, a piece that isn't
   found is left where Fournée put it. */
(function () {
  'use strict';
  function make(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
  function title(h) {   // an h3's own words, without its "i" tip or buttons
    var c = h.cloneNode(true); c.querySelectorAll('button').forEach(function (b) { b.remove(); });
    return c.textContent.trim().toLowerCase().replace(/(^|[\s(])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }).replace(/ (A|An|And|Of|Or|The|To) /g, function (m) { return m.toLowerCase(); });
  }
  /* each h3 and what follows it → a closed toggle. known: [[selector inside, title]], in the order wanted */
  function group(box, known, stay) {
    if (!box) return [];
    var groups = [], cur = null;
    Array.prototype.slice.call(box.children).forEach(function (n) {
      if (n.tagName === 'H3') {
        cur = { h: n, d: make('details', 'look-tog') }; cur.b = make('div', 'look-tog__body');
        cur.d.appendChild(make('summary')); cur.d.appendChild(cur.b); groups.push(cur);
        n.parentNode.insertBefore(cur.d, n); n.querySelectorAll('button:not(.mise-tipi)').forEach(function (b) { cur.b.appendChild(b); });
        cur.d.firstChild.textContent = title(n); n.hidden = true; cur.b.appendChild(n);
      } else if (cur && !(stay && n.matches(stay))) cur.b.appendChild(n);
      else if (cur) box.insertBefore(n, groups[0].d);          // messages stay in view, above the toggles
    });
    known.slice().reverse().forEach(function (k) {
      groups.forEach(function (g) { if (g.b.querySelector(k[0])) { if (k[1]) g.d.firstChild.textContent = k[1]; box.insertBefore(g.d, groups.length ? box.querySelector(':scope > details.look-tog') : null); } });
    });
    return groups;
  }

  /* My Colours: the main ones in view; status and chart colours, and the calculated ones, each behind a toggle; a
     colour's gradient folds under that colour. Fournée redraws these rows, so this runs again after each redraw. */
  function colours(sw) {
    if (!sw) return;
    var core = {}, open = {}, wrap = sw.parentNode; wrap.classList.add('look-colours');
    FrostingTokens.roles.forEach(function (r) { if (r.group === 'core' && r.name.indexOf('progress') !== 0) core[r.name] = 1; });
    function section(id, label) {
      var b = make('button', 'look-tog__btn'); b.type = 'button'; b.textContent = label; b.setAttribute('data-sec', id); b.setAttribute('aria-expanded', 'false');
      b.addEventListener('click', function () { show(id, b.getAttribute('aria-expanded') !== 'true'); }); wrap.appendChild(b); return b;
    }
    var secs = { other: section('other', 'Status and Chart Colours'), calc: section('calc', 'Calculated Colours') };
    function show(id, on) { secs[id].setAttribute('aria-expanded', String(on)); wrap.classList.toggle('show-' + id, on); }
    function dress() {
      sw.querySelectorAll('.fr-sw').forEach(function (row) {
        if (row.hasAttribute('data-grp')) return;
        var k = row.querySelector('[data-k]').getAttribute('data-k');
        row.setAttribute('data-grp', row.querySelector('.fr-sw__calc') ? 'calc' : core[k] ? 'main' : 'other');
        if (!row.querySelector('[data-gtoggle]')) return;
        var b = make('button', 'look-tog__btn look-grad'), on = row.classList.contains('has-fill'); b.type = 'button';
        b.textContent = on ? 'Gradient' : ''; b.title = 'Gradient'; b.setAttribute('aria-label', 'Gradient for ' + k + (on ? ', on' : '')); b.setAttribute('aria-expanded', String(!!open[k])); row.classList.toggle('is-open', !!open[k]);
        b.addEventListener('click', function (e) { e.stopPropagation(); open[k] = !open[k]; b.setAttribute('aria-expanded', String(open[k])); row.classList.toggle('is-open', open[k]); });
        row.insertBefore(b, row.querySelector('.fr-sw__tools'));
      });
    }
    new MutationObserver(dress).observe(sw, { childList: true }); dress();
    // the picker opens with its matching colours (complement, triad …) already showing
    sw.addEventListener('click', function (e) {
      if (e.target.closest('[data-k]')) setTimeout(function () { var h = document.querySelector('.fr-pick__harm[aria-pressed="false"]'); if (h) h.click(); }, 0);
    });
    return { all: function () { show('other', true); show('calc', true); } };
  }

  /* My Palettes: a name box beside Save, and Rename under each palette (Fournée redraws the cards, so it's put back) */
  function palettes(favs, saveBtn, P) {
    if (!favs || !saveBtn || !P) return;
    var form = make('form', 'look-pal'), name = make('input'), go = make('button', 'fr-btn fr-btn--sm'); go.type = 'submit'; go.textContent = 'Save';
    name.type = 'text'; name.maxLength = 40; name.placeholder = 'Name these colours'; name.setAttribute('aria-label', 'Name for the new palette');
    form.appendChild(name); form.appendChild(go); saveBtn.parentNode.insertBefore(form, saveBtn); saveBtn.hidden = true;
    form.addEventListener('submit', function (e) { e.preventDefault(); P.saveAs(name.value.trim(), function () { saveBtn.click(); }); name.value = ''; });
    function edit(wrap, i, link) {
      var box = make('input', 'look-pal__name'), done = false, was = P.names()[i];
      box.type = 'text'; box.maxLength = 40; box.value = was; box.setAttribute('aria-label', 'New name for ' + was);
      function finish(keep) { if (done) return; done = true; var v = box.value.trim(); if (keep && v && v !== was) P.rename(i, v); else box.replaceWith(link); }
      box.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); finish(true); } else if (e.key === 'Escape') finish(false); });
      box.addEventListener('blur', function () { finish(true); });
      link.replaceWith(box); box.focus(); box.select();
    }
    function dress() {
      favs.querySelectorAll('.fr-pal__favwrap').forEach(function (w, i) {
        if (w.querySelector('.look-pal__ren, .look-pal__name')) return;
        var r = make('button', 'look-pal__ren'); r.type = 'button'; r.textContent = 'Rename';
        r.addEventListener('click', function (e) { e.stopPropagation(); edit(w, i, r); }); w.appendChild(r);
      });
    }
    new MutationObserver(dress).observe(favs, { childList: true }); dress();
  }

  function arrange(box, steps, ours) {
    var $ = function (s) { return box.querySelector(s); }, heads = {}, bodies = {}, clicked = false;
    var frost = $('[data-body="frosting"]'), fr = $('.fr-pal'), fd = $('.fd-pal'), ctl = $('.fd-pal__controls'), col = null;
    group(fr, [['[data-grid]', 'Presets'], ['[data-favs]', 'My Palettes'], ['[data-swatches]', 'My Colours'], ['[data-pins]', 'Build Around a Colour']], '[data-flash], [data-badge], [data-extras]');
    palettes($('[data-favs]'), $('.fr-pal [data-favs]') && $('[data-favs]').parentNode.querySelector('[data-fav]'), ours.palettes);
    var flash = $('.fr-pal [data-flash]'); if (flash) flash.hidden = true;   // the new palette showing up says it; errors still show (CSS)
    col = colours($('[data-swatches]'));
    group(fd, [['[data-cards]', 'Presets'], ['[data-pick]', 'Fonts']], '.fd-pal__grid, [data-addbox]');
    if (fd && ctl) { var grid = $('.fd-pal__grid'); if (grid) fd.appendChild(grid); var add = $('[data-addbox]'); if (add) fd.appendChild(add); }   // after the toggles
    group(ctl, [['[data-scaling]', 'Size and Styles']], '[data-flash], [data-notes]');
    group($('.mise-expo'), [], '[data-handoffslot]');
    var hand = $('[data-handoffslot]'); if (hand) hand.parentNode.appendChild(hand);

    /* the steps as four toggles, plus Spacing; opening one closes the others */
    function open(id) {
      Object.keys(heads).forEach(function (k) { heads[k].setAttribute('aria-expanded', String(k === id)); bodies[k].toggleAttribute('data-on', k === id); });
      if (id) { var h = heads[id], sc = box.closest('.look-drawer__scroll'), y = h.getBoundingClientRect().top - sc.getBoundingClientRect().top; if (y < 0) sc.scrollTop += y; }
    }
    function head(id, label, body, num) {
      var h = make('button', 'look-step'); h.type = 'button'; h.setAttribute('data-step', id); h.setAttribute('aria-expanded', 'false');
      h.innerHTML = (num ? '<span class="look-step__n">' + num + '</span>' : '') + '<span></span>'; h.lastChild.textContent = label;
      h.addEventListener('click', function () {
        if (h.getAttribute('aria-expanded') === 'true') return open(null);
        if (num) { clicked = true; steps.show(id); } open(id);
      });
      body.parentNode.insertBefore(h, body); body.classList.add('look-step__body'); heads[id] = h; bodies[id] = body;
    }
    var shell = $('.mise-shell');
    KitchenSteps.STEPS.forEach(function (st, i) { head(st.id, st.label, $('[data-body="' + st.id + '"]'), i + 1); heads[st.id].title = st.tip; });
    shell.appendChild(ours.spacing); ours.spacing.hidden = false; head('spacing', 'Spacing', ours.spacing);
    // Fournée switching steps by itself (Next, a Fix link, Review in Expo): open that step, and what it points at
    new MutationObserver(function () {
      if (clicked) { clicked = false; return; }
      var t = $('.mise-shell__tab[aria-selected="true"]'), id = t && t.getAttribute('data-tab'); if (!id) return;
      open(id);
    }).observe($('.mise-shell__tabs'), { attributes: true, subtree: true, attributeFilter: ['aria-selected'] });
    box.addEventListener('click', function (e) {   // a Fix / Adjust link in Spec or Expo is about to point at a control
      if (!e.target.closest('[data-body="spec"], [data-body="expo"]') || e.target.closest('[data-step-go]')) return;
      setTimeout(function () {
        if (heads.frosting.getAttribute('aria-expanded') === 'true') { var c = $('[data-swatches]'); if (c) { c.closest('details').open = true; col.all(); } }
        if (heads.fontdant.getAttribute('aria-expanded') === 'true') { var s = $('[data-scaling]'); if (s && s.closest('details.look-tog')) s.closest('details.look-tog').open = true; }
      }, 0);
    });

    /* the foot: Publish, and everything occasional under More */
    var tools = $('.mise-steps__tools'), sheet = $('[data-pubsheet]'), peek = $('[data-peekbtn]');
    shell.appendChild(ours.foot); ours.foot.hidden = false;
    if (peek) ours.more.insertBefore(peek, ours.more.firstChild);
    if (tools) ours.foot.appendChild(tools);
    if (sheet) ours.foot.appendChild(sheet);
    if (sheet) sheet.addEventListener('click', function (e) { if (e.target.closest('[data-pubreview]')) { var c = $('.mise-expo > details.look-tog'); if (c) c.open = true; } });
    document.addEventListener('click', function (e) { var m = ours.more.parentNode; if (m.open && !m.contains(e.target)) m.open = false; });
    box.classList.add('is-arranged');
  }
  window.LookQuiet = { arrange: function (box, steps, ours) { try { arrange(box, steps, ours); } catch (e) { console.error('Quiet layout:', e); ours.spacing.hidden = ours.foot.hidden = false; } } };
})();
