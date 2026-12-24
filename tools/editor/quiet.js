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
    var secs = { other: section('other', 'Status and Chart Colours'), tag: section('tag', 'Tag Colours'), calc: section('calc', 'Calculated Colours') };
    function show(id, on) { secs[id].setAttribute('aria-expanded', String(on)); wrap.classList.toggle('show-' + id, on); }
    function dress() {
      sw.querySelectorAll('.fr-sw').forEach(function (row) {
        if (row.hasAttribute('data-grp')) return;
        var k = row.querySelector('[data-k]').getAttribute('data-k');
        row.setAttribute('data-grp', row.querySelector('.fr-sw__calc') ? 'calc' : core[k] ? 'main' : k.indexOf('tag-') === 0 ? 'tag' : 'other');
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
    return { all: function () { show('other', true); show('tag', true); show('calc', true); } };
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

  /* Build Around a Colour: two choices applied after Fournée's own Build (OKLCH, the same colour wheel as its picker).
     muted: chart and status colours get the accent's own strength (chroma) in place of Fournée's fixed one. A near-grey
       accent still leaves enough colour to tell ok from bad.
     penta: the four chart colours take the other four hues of a pentadic set: the accent's hue + 72, 144, 216 and 288 degrees.
     mix: "My Mix", the plum palette's own chart colours kept as a recipe (MIX): how far round from the accent, how strong
       next to it, how light. The last one is a close relative of the accent; if it would blend in, it goes further round
       and clearly darker or lighter. It sets its own strengths, so muted then only changes the status colours.
     Lightness moves only as far as it must to stay 3:1 on the background and cards. */
  var STATUS = ['ok', 'warn', 'bad'], SERIES = ['series-1', 'series-2', 'series-3', 'series-4'], LEAST = 0.05;
  var MIX = [{ h: 269.2, c: 0.505, l: 0.624 }, { h: 249.5, c: 0.486, l: 0.362 }, { h: 99.2, c: 0.964, l: 0.552 }, { h: 35.5, c: 0.719, l: 0.584 }];
  function rebuilt(d, want) {
    var F = FrostingFills, C = FrostingColor, out = Object.assign({}, d), A = F.oklch(d.accent);
    function reads(h) { return C.contrast(h, d.bg) >= 3 && C.contrast(h, d.surface) >= 3; }
    function near(l, c, h) {   // the closest lightness that reads; as strong as asked, or as a screen can show there
      for (var i = 0; i <= 100; i++) {
        var tries = [l - i / 100, l + i / 100];
        for (var j = 0; j < 2; j++) {
          if (tries[j] < 0 || tries[j] > 1) continue;
          var x = F.inGamut([tries[j], c, h % 360]).toUpperCase(); if (reads(x)) return x;
        }
      }
      return null;
    }
    function apart(x) { var p = F.oklab(x), q = F.oklab(d.accent); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
    if (want.mix) MIX.forEach(function (m, n) {
      var c = Math.max(0.045, A[1] * m.c), l = C.isDark(d.bg) ? 1.2 - m.l : m.l, x = near(l, c, A[2] + m.h);   // dark page: light and deep swap
      if (n === 3 && x && apart(x) < 0.1) {
        var two = [near(A[0] - 0.17, c, A[2] + 50), near(A[0] + 0.17, c, A[2] + 50)].filter(Boolean);
        x = two.sort(function (a, b) { return apart(b) - apart(a); })[0] || x;
      }
      if (x) out[SERIES[n]] = x;
    });
    (want.muted ? STATUS : []).concat(!want.mix && (want.muted || want.penta) ? SERIES : []).forEach(function (k) {
      var o = F.oklch(d[k]), n = SERIES.indexOf(k), chroma = want.muted ? Math.max(LEAST, A[1]) : o[1];
      var hue = want.penta && n >= 0 ? (A[2] + 72 * (n + 1)) % 360 : o[2];
      out[k] = near(o[0], chroma, hue) || d[k];
    });
    return out;
  }
  function buildChoices(box, steps) {
    var acts = box.querySelector('.fr-build__acts'); if (!acts) return;
    function choice(label, tip, key, first) {
      var l = make('label', 'look-match', '<input type="checkbox"> ' + label), on = l.firstChild; l.title = tip;
      try { var was = localStorage.getItem(key); on.checked = was ? was === 'on' : first; } catch (e) { on.checked = first; }
      on.addEventListener('change', function () { try { localStorage.setItem(key, on.checked ? 'on' : 'off'); } catch (e) { /* not remembered */ } });
      acts.parentNode.insertBefore(l, acts); return on;
    }
    var muted = choice('Match how muted the colours are', 'Chart and ok / warning / bad colours come out as soft or as strong as your accent', 'editor.matchmuted', true);
    var penta = choice('Pentadic chart colours', 'Your accent and the four chart colours sit evenly around the colour wheel, 72° apart', 'editor.pentadic', false);
    var mix = choice('My Mix chart colours', 'The chart colours of your plum palette, as a recipe: a soft and a deep partner, a contrast and a close relative of your accent', 'editor.mymix', false);
    [[penta, mix], [mix, penta]].forEach(function (p) {   // one way of choosing chart colours at a time
      p[0].addEventListener('change', function () { if (p[0].checked && p[1].checked) { p[1].checked = false; p[1].dispatchEvent(new Event('change')); } });
    });
    // runs after Fournée's own Build, which has already put the new colours on the page
    box.addEventListener('click', function (e) {
      if (!e.target.closest('[data-build]') || !(muted.checked || penta.checked || mix.checked)) return;
      steps.frosting().setDraft(rebuilt(JSON.parse(JSON.stringify(steps.frosting().draft())), { muted: muted.checked, penta: penta.checked, mix: mix.checked }), 'Built around your colours');
    });
  }

  /* One Style: a second row for a style with several versions (Heading: All · XL · LG · MD · SM). Fontdant's own fields edit
     the base style, and a version with its own value ignores them. Here one version gets fields of its own, and "All"
     reaches every version, except for size: there it is the plain style's, so the headings keep their steps. */
  function oneSize(body, styles, steps) {
    var T = window.FontdantTokens, C = window.FontdantCheck, F = window.FontdantFonts, type = function () { return steps.fontdant(); };
    var row = make('div', 'fd-seg look-sizes'), mine = make('div', 'fd-styles__fields look-size'), pick = '', shown = null;
    if (!T || !C || !F || !type()) return;
    row.setAttribute('role', 'radiogroup'); row.setAttribute('aria-label', 'Which size'); body.appendChild(row); body.appendChild(mine);
    var copy = function (v) { return JSON.parse(JSON.stringify(v || {})); }, cap = function (w) { return w.charAt(0).toUpperCase() + w.slice(1); };
    var label = function (k) { return k.length < 3 ? k.toUpperCase() : cap(k); };
    function role() { var b = styles.querySelector('[data-stylerole][aria-pressed="true"]'), n = b && b.getAttribute('data-stylerole'); return T.roles.filter(function (x) { return x.name === n; })[0]; }
    function versions(r) { return Object.assign({}, r.steps, r.variants); }
    function change(fn) {
      var d = copy(type().draft()); d.roles = d.roles || {}; fn(d.roles, d);
      Object.keys(d.roles).forEach(function (k) { if (!Object.keys(d.roles[k]).length) delete d.roles[k]; });
      if (!Object.keys(d.roles).length) delete d.roles;
      type().wear(d);
    }
    var FIELDS = [['face', 'Face'], ['weight', 'Weight'], ['size', 'Size', 12, 160, 1, 'px'], ['leading', 'Line spacing', 0.8, 2.5, 0.05], ['tracking', 'Letter spacing', -0.1, 0.3, 0.01, 'em'], ['case', 'Case']];
    FIELDS.forEach(function (f) {
      var l = make('label', 'fd-styles__f', '<span class="fd-pal__label"></span>'), i = make(f[2] == null ? 'select' : 'input'); l.firstChild.textContent = f[1];
      i.setAttribute('data-lookfield', f[0]);
      if (f[2] == null) l.appendChild(i);
      else { i.type = 'number'; i.min = f[2]; i.max = f[3]; i.step = f[4]; var u = make('span', 'fd-styles__unit'); u.appendChild(i); if (f[5]) u.appendChild(document.createTextNode(' ' + f[5])); l.appendChild(u); }
      mine.appendChild(l);
    });
    var back = make('button', 'fr-link look-size__back'); back.type = 'button'; mine.appendChild(back);
    back.addEventListener('click', function () { var n = shown; change(function (roles) { delete roles[n]; }); });
    mine.addEventListener('change', function (e) {
      var f = e.target.getAttribute('data-lookfield'), v = e.target.value, n = shown; if (!f || !n) return;
      if (e.target.type === 'number') { v = Number(v); if (e.target.value === '' || isNaN(v)) return draw(); v = Math.max(Number(e.target.min), Math.min(Number(e.target.max), v)); }
      change(function (roles, d) {
        var o = roles[n] = roles[n] || {};
        o[f] = f === 'size' ? Math.round(v / 16 / (d.scaling || 1) * 1e5) / 1e5 + 'rem' : f === 'tracking' ? (v ? v + 'em' : '0') : f === 'weight' && /^\d+$/.test(v) ? Number(v) : v;
      });
    });
    row.addEventListener('click', function (e) { var b = e.target.closest('[data-looksize]'); if (b) { pick = b.getAttribute('data-looksize'); draw(); row.querySelector('[data-looksize="' + pick + '"]').focus(); } });

    /* "All": after Fontdant has changed the base style, its versions drop their own value of that field */
    function reach(f) {
      var r = role(), vs = r && versions(r); if (!r || f === 'size' || !Object.keys(vs).length) return;
      change(function (roles) {
        var base = roles[r.name] || {};
        Object.keys(vs).forEach(function (k) {
          var n = r.name + '-' + k, o = roles[n] = roles[n] || {}; delete o[f];
          if (f in base && f in (vs[k] || {})) o[f] = base[f];       // Fournée gives this version its own default, so say it outright
        });
      });
    }
    styles.addEventListener('change', function (e) { var f = e.target.getAttribute('data-rolefield'); if (f) setTimeout(reach, 0, f); });
    styles.addEventListener('click', function (e) { var b = e.target.closest('[data-fieldreset]'); if (b) setTimeout(reach, 0, b.getAttribute('data-fieldreset')); });

    function options(i, list, cur) {
      i.textContent = ''; list.forEach(function (o) { var x = make('option'); x.value = o[0]; x.textContent = o[1]; x.selected = String(o[0]) === String(cur); i.appendChild(x); });
    }
    function draw() {
      var r = role(); if (!r) return;
      var vs = Object.keys(versions(r)); if (vs.indexOf(pick) < 0) pick = '';
      row.hidden = !vs.length; row.textContent = '';
      [''].concat(vs).forEach(function (k) {
        var b = make('button'); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('data-looksize', k); b.setAttribute('aria-checked', String(k === pick)); b.textContent = k ? label(k) : 'All'; row.appendChild(b);
      });
      body.classList.toggle('is-onesize', !!pick); shown = pick ? r.name + '-' + pick : null;
      var d = type().draft(), R = C.resolve(d), by = {}; R.styles.forEach(function (s) { by[s.name] = s; });
      if (!pick) {   // "All": say which versions differ, in place of Fontdant's note
        styles.querySelectorAll('.fd-styles__keep').forEach(function (n) { n.remove(); });
        if (vs.length) styles.querySelectorAll('[data-rolefield]').forEach(function (i) {
          var f = i.getAttribute('data-rolefield'), key = { size: 'sizePx', tracking: 'trackingEm' }[f] || f, b = by[r.name];
          var diff = vs.filter(function (k) { return String(by[r.name + '-' + k][key]) !== String(b[key]); });
          if (diff.length) { var n = make('small', 'fd-styles__keep'); n.textContent = f === 'size' ? 'Plain ' + (r.label || r.name) + ' only' : 'Different: ' + diff.map(label).join(', '); i.closest('.fd-styles__f').appendChild(n); }
        });
        return;
      }
      var s = by[shown], own = (d.roles || {})[shown] || {}, get = function (f) { return mine.querySelector('[data-lookfield="' + f + '"]'); };
      options(get('face'), ['display', 'text', 'mono'].map(function (sl) { var e = F.entryOf(R.faces[sl]); return [sl, { display: 'Headings', text: 'Body', mono: 'Code' }[sl] + ' · ' + (e ? e.family : R.faces[sl])]; }), s.face);
      var w = Object.keys(T.weights).filter(function (k) { return k !== 'about'; }).map(function (k) { return [k, cap(k) + ' · ' + R.weights[k]]; });
      if (!s.weightDial) w.push([s.weight, String(s.weight)]);
      options(get('weight'), w, s.weightDial || s.weight);
      options(get('case'), [['none', 'As typed'], ['upper', 'UPPERCASE'], ['lower', 'lowercase'], ['capitalize', 'Each Word']], s.case);
      get('size').value = Math.round(s.sizePx * 10) / 10; get('leading').value = Math.round(s.leading * 100) / 100; get('tracking').value = Math.round((s.trackingEm || 0) * 1000) / 1000;
      back.textContent = 'Back to default for ' + (r.label || r.name) + ' ' + label(pick); back.disabled = !Object.keys(own).length;
    }
    new MutationObserver(draw).observe(styles, { childList: true });
    draw();
  }

  /* Size and Styles: Fine-tune's parts as toggles of their own. Fontdant redraws the insides of [data-dials] and
     [data-styles] on every change, so those two stay whole and CSS shows or hides what is in them. */
  function sizes(fine, steps) {
    if (!fine) return null;
    var dials = fine.querySelector('[data-dials]'), styles = fine.querySelector('[data-styles]'); if (!dials || !styles) return null;
    var wrap = make('div', 'look-type'), btns = {};
    [['scale', 'Whole Scale', 'The size of every text step, from smallest to largest'], ['weights', 'Font Weights', 'How thick the letters are for regular, emphasis, title, bold and display']].forEach(function (x) {
      var b = make('button', 'look-tog__btn'); b.type = 'button'; b.textContent = x[1]; b.title = x[2]; b.setAttribute('data-sec', x[0]); b.setAttribute('aria-expanded', 'false');
      b.addEventListener('click', function () { show(x[0], b.getAttribute('aria-expanded') !== 'true'); });
      wrap.appendChild(b); btns[x[0]] = b;
    });
    function show(id, on) { btns[id].setAttribute('aria-expanded', String(on)); wrap.classList.toggle('show-' + id, on); }
    var one = make('details', 'look-tog look-one', '<summary>One Style</summary><div class="look-tog__body"></div>');
    var notes = make('details', 'look-tog look-notes', '<summary>Readability Notes</summary><div class="look-tog__body"></div>');
    fine.parentNode.insertBefore(wrap, fine); wrap.appendChild(dials); one.lastChild.appendChild(styles); oneSize(one.lastChild, styles, steps); wrap.appendChild(one); wrap.appendChild(notes);
    fine.open = false; fine.hidden = true;
    fine.addEventListener('toggle', function () {   // Fournée opening Fine-tune by itself (a Fix link): open what was in it
      if (!fine.open) return;
      fine.open = false; one.open = true; show('scale', true); show('weights', true);
    });

    /* the type checks cover every style, not just the one picked above them, so they get their own place and plainer words.
       A check this doesn't know is shown in Fournée's words. */
    var SAY = {
      'Tracking sign': ['Letters set close together on small text (under 20px)', /^(\S+) -(\S+?)em @ (\S+)px$/, function (m) { return m[1] + ': −' + m[2] + ' em at ' + m[3] + 'px'; }],
      'Leading bands': ['Line spacing outside the usual range', /^(\S+) leading (\S+) outside (\S+)$/, function (m) { return m[1] + ': ' + m[2] + ' (usually ' + m[3] + ')'; }]
    };
    function draw() {
      dials.querySelectorAll('[data-weight="emph"]').forEach(function (i) { var t = i.parentNode.querySelector('span'); if (t.textContent !== 'emphasis') t.textContent = 'emphasis'; });
      var body = notes.lastChild, list = styles.querySelectorAll('.fd-styles__checks li'); body.textContent = ''; notes.hidden = !list.length;
      list.forEach(function (li) {
        var t = li.textContent, i = t.indexOf(': '), say = SAY[i < 0 ? t : t.slice(0, i)], h = make('p', 'look-notes__h'), ul = make('ul');
        h.textContent = say ? say[0] : i < 0 ? t : t.slice(0, i); body.appendChild(h);
        if (i >= 0) t.slice(i + 2).split('; ').forEach(function (x) { var m = say && x.match(say[1]), row = make('li'); row.textContent = m ? say[2](m) : x; ul.appendChild(row); });
        if (ul.children.length) body.appendChild(ul);
      });
    }
    new MutationObserver(draw).observe(styles, { childList: true });
    new MutationObserver(draw).observe(dials, { childList: true });
    draw();
  }

  function arrange(box, steps, ours) {
    var $ = function (s) { return box.querySelector(s); }, heads = {}, bodies = {}, clicked = false;
    var frost = $('[data-body="frosting"]'), fr = $('.fr-pal'), fd = $('.fd-pal'), ctl = $('.fd-pal__controls'), col = null;
    group(fr, [['[data-grid]', 'Presets'], ['[data-favs]', 'My Palettes'], ['[data-swatches]', 'My Colours'], ['[data-pins]', 'Build Around a Colour']], '[data-flash], [data-badge], [data-extras]');
    palettes($('[data-favs]'), $('.fr-pal [data-favs]') && $('[data-favs]').parentNode.querySelector('[data-fav]'), ours.palettes);
    var flash = $('.fr-pal [data-flash]'); if (flash) flash.hidden = true;   // the new palette showing up says it; errors still show (CSS)
    buildChoices(box, steps);
    col = colours($('[data-swatches]'));
    group(fd, [['[data-cards]', 'Presets'], ['[data-pick]', 'Fonts']], '.fd-pal__grid, [data-addbox]');
    if (fd && ctl) { var grid = $('.fd-pal__grid'); if (grid) fd.appendChild(grid); var add = $('[data-addbox]'); if (add) fd.appendChild(add); }   // after the toggles
    group(ctl, [['[data-scaling]', 'Size and Styles']], '[data-flash], [data-notes]');
    sizes($('[data-fine]'), steps);
    // Spacing: the last toggle under Fontdant. Its events stay in it, so Fontdant doesn't take them for its own.
    var space = make('details', 'look-tog', '<summary>Spacing</summary><div class="look-tog__body"></div>'), last = ctl && ctl.querySelector(':scope > details.look-tog:last-of-type');
    space.lastChild.appendChild(ours.spacing); ours.spacing.hidden = false;
    if (last) last.after(space); else $('[data-body="fontdant"]').appendChild(space);
    ['click', 'input', 'change', 'keydown'].forEach(function (t) { space.addEventListener(t, function (e) { e.stopPropagation(); }); });
    group($('.mise-expo'), [], '[data-handoffslot]');
    var hand = $('[data-handoffslot]'); if (hand) hand.parentNode.appendChild(hand);

    /* the steps as four toggles; opening one closes the others */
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

    /* the foot: Compare, Discard, Revert, Publish */
    var tools = $('.mise-steps__tools'), sheet = $('[data-pubsheet]'), peek = $('[data-peekbtn]');
    shell.appendChild(ours.foot); ours.foot.hidden = false;
    if (peek) { peek.textContent = 'Compare'; ours.foot.insertBefore(peek, ours.foot.firstChild); }
    if (tools) ours.foot.appendChild(tools);
    if (sheet) ours.foot.appendChild(sheet);
    if (sheet) sheet.addEventListener('click', function (e) { if (e.target.closest('[data-pubreview]')) { var c = $('.mise-expo > details.look-tog'); if (c) c.open = true; } });
    box.classList.add('is-arranged');
  }
  window.LookQuiet = { arrange: function (box, steps, ours) { try { arrange(box, steps, ours); } catch (e) { console.error('Quiet layout:', e); ours.spacing.hidden = ours.foot.hidden = false; } } };
})();
