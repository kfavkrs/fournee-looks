/* The look editor: Fournée's own four-step panel (KitchenSteps) docked beside the sample page.
   The server adds this file to the sample page at /look/<slug>/edit. The panel itself is never copied here: /panel/
   serves it straight from ../fournee by Fournée's own list, so updating Fournée updates this editor.
   Ours: the drawer around it, Revert / Discard, and Spacing (which Fournée doesn't cover).
   Publish writes recipe.json and rebuilds the look. Drafts, saved palettes and added fonts go to panel.json. */
(function () {
  'use strict';
  var SLUG = (location.pathname.match(/^\/look\/([^/]+)\//) || [])[1], API = '/api/look/' + SLUG;
  var html = document.documentElement, clone = function (v) { return JSON.parse(JSON.stringify(v)); };
  var steps = null, palettes = null, spacing = {}, savedSpacing = {}, fields = [], leaving = false;

  var drawer = document.createElement('aside');
  drawer.className = 'look-drawer'; drawer.setAttribute('data-fournee-panel', ''); drawer.setAttribute('aria-label', 'Look editor');
  drawer.innerHTML =
    '<div class="look-drawer__edge" role="separator" aria-orientation="vertical" aria-label="Resize the editor" tabindex="0" title="Drag to resize; double-click to reset"></div>' +
    '<div class="look-drawer__scroll">' +
    '<div class="look-drawer__head"><a href="/">← Recipe Book</a><strong data-name>Look Editor</strong></div>' +
    '<p class="look-drawer__msg" role="status" data-msg hidden></p>' +
    '<div class="look-quiet" data-steps></div>' +
    '<section class="look-spacing" data-spacing hidden><div data-fields></div>' +
    '<button type="button" class="fr-btn" data-spsave disabled>Save Spacing</button></section>' +
    '<div class="look-foot" data-foot hidden>' +
    '<button type="button" data-discard disabled title="Throw away changes you haven\'t published">Discard</button>' +
    '<button type="button" data-revert disabled title="Swap back to the version before your last Publish">Revert</button></div></div>';
  document.body.appendChild(drawer);
  var $ = function (s) { return drawer.querySelector(s); };

  // ── width: the page keeps the rest of the window ──
  var MIN = 440, KEY = 'editor.width.quiet';
  function width(px, keep) {
    var w = Math.max(Math.min(MIN, window.innerWidth), Math.min(px, window.innerWidth - 48));
    html.style.setProperty('--look-drawer', w + 'px');
    if (keep) try { localStorage.setItem(KEY, String(w)); } catch (e) { /* not remembered */ }
  }
  function stored() { try { return Number(localStorage.getItem(KEY)) || MIN; } catch (e) { return MIN; } }
  width(stored());
  window.addEventListener('resize', function () { width(stored()); });
  var edge = $('.look-drawer__edge');
  edge.addEventListener('pointerdown', function (e) { e.preventDefault(); edge.setPointerCapture(e.pointerId); });
  edge.addEventListener('pointermove', function (e) { if (edge.hasPointerCapture(e.pointerId)) width(window.innerWidth - e.clientX, true); });
  edge.addEventListener('dblclick', function () { width(MIN, true); });
  edge.addEventListener('keydown', function (e) {
    var d = e.key === 'ArrowLeft' ? 24 : e.key === 'ArrowRight' ? -24 : 0; if (!d) return;
    e.preventDefault(); width(drawer.offsetWidth + d, true);
  });

  function say(msg, bad) { var m = $('[data-msg]'); m.hidden = !msg; m.textContent = msg || ''; m.classList.toggle('is-error', !!bad); }
  function post(path, body) {
    return fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.error || 'the editor server said ' + r.status); return d; }); },
        function () { throw new Error('couldn\'t reach the editor server'); });
  }

  // ── storage for the panel ──
  // The published look comes from recipe.json. The panel publishes colours, then type, then Sprinkles, so the Sprinkles
  // write is the one that saves the whole recipe; if it fails, the panel says "Not published".
  function makeAdapter(data) {
    var r = data.recipe, mem = Object.assign({}, data.panel), queue = Promise.resolve();
    var look = clone(r.frosting.colors);
    if (r.frosting.fills) look.fills = r.frosting.fills;
    if (r.frosting.overrides) look.overrides = r.frosting.overrides;
    if (r.standard) look.standard = r.standard;
    mem.theme = JSON.stringify(look); mem.type = JSON.stringify(r.fontdant); mem.sprinkles = JSON.stringify(r.sprinkles !== false);
    var shelf = {}; try { shelf = JSON.parse(mem['type.fonts'] || '{}'); } catch (e) { /* start fresh */ }
    mem['type.fonts'] = JSON.stringify(Object.assign({}, r.fontdant.fonts, shelf));    // this look's own fonts are always offered
    function later(fn) { var p = queue.then(fn); queue = p.catch(function () {}); return p; }   // one write at a time
    return {
      get: function (k) { return Promise.resolve(k in mem ? mem[k] : null); },
      set: function (k, v) {
        mem[k] = v;
        if (k === 'theme' || k === 'type') return Promise.resolve();
        if (k === 'sprinkles') return later(function () { return publish(); });
        if (k === 'sprinkles.draft') return Promise.resolve();                       // a draft only once "Save draft" is pressed
        var set = {}; set[k] = v; if (k === 'draft' && 'sprinkles.draft' in mem) set['sprinkles.draft'] = mem['sprinkles.draft'];
        return later(function () { return post('/panel', set); });
      },
    };
  }
  /* Added fonts: Fontdant offers a font for Body only when it has every weight from 400 to 700. Here any font a person
     adds may be used for Body too (code fonts stay with Code); Fontdant still snaps each style to a weight the font has. */
  function openSlots(e) {
    if (e && e.category !== 'mono' && Array.isArray(e.slots) && e.slots.indexOf('text') < 0) e.slots = ['text'].concat(e.slots);
    return e;
  }
  function openShelf(shelf, client) {   // each look keeps its own fonts, so they stay with it when it is renamed
    var all = function (map) { Object.keys(map).forEach(function (id) { openSlots(map[id]).client = client; }); return map; };
    return { load: function () { return shelf.load().then(all); }, save: function (map) { return shelf.save(all(map)); } };
  }
  function openMetrics() {   // so the Add a font box says the same before the font is added
    return new Promise(function (ok) {
      var s = document.createElement('script'); s.src = '/panel/metrics.js'; s.onerror = ok;   // Fontdant loads it itself later
      s.onload = function () {
        var M = window.FontdantMetrics;
        if (M) window.FontdantMetrics = Object.assign({}, M, { makeEntry: function (o) { return openSlots(M.makeEntry(o)); } });
        ok();
      };
      document.head.appendChild(s);
    });
  }
  function publish() {
    var recipe = steps.recipe(), colours = steps.frosting().draft();
    if (colours.overrides && Object.keys(colours.overrides).length) recipe.frosting.overrides = clone(colours.overrides);
    return post('/save', { recipe: recipe }).then(function () { $('[data-revert]').disabled = false; });
  }
  function pending() {
    if (!steps) return false;
    var dot = drawer.querySelector('[data-pubdot]'); return !!(dot && !dot.hidden);
  }
  /* Palettes: Fournée picks a saved palette's name itself; this lets a person name and rename them. The panel keeps the
     very list its store hands back, so a new name goes into that list, is saved, and the panel is redrawn. */
  function namedStore(store) {
    var list = [], next = null, load = store.load, save = store.saveFavorites;
    store.load = function () { return load().then(function (r) { list = r.favorites; return r; }); };
    store.saveFavorites = function (favs) {
      if (next && favs.length > list.length) favs[favs.length - 1].name = next;
      return save(favs).then(function (f) { list = f; return f; });
    };
    function free(name, not) { var n = name, i = 2; while (list.some(function (f, j) { return j !== not && f.name === n; })) n = name + ' ' + i++; return n; }
    return {
      store: store, names: function () { return list.map(function (f) { return f.name; }); },
      saveAs: function (name, press) { next = name ? free(name) : null; try { press(); } finally { next = null; } },
      rename: function (i, name) {
        var old = list[i].name; list[i].name = free(name, i);
        return save(list).then(function () { steps.frosting().refresh(); }, function (e) { list[i].name = old; steps.frosting().refresh(); say('Not renamed: ' + e.message, true); });
      },
    };
  }
  function refreshHead() { $('[data-discard]').disabled = !(pending() || spacingDirty()); }
  function reload() { leaving = true; location.reload(); }

  $('[data-discard]').addEventListener('click', function () { post('/discard', {}).then(reload, function (e) { say('Not discarded: ' + e.message, true); }); });
  $('[data-revert]').addEventListener('click', function () { post('/revert', {}).then(function () { try { sessionStorage.setItem('editor.note', 'Went back to the version before your last Publish. To undo that, choose Revert again.'); } catch (e) { /* no note */ } reload(); }, function (e) { say('Not reverted: ' + e.message, true); }); });
  window.addEventListener('beforeunload', function (e) { if (!leaving && (pending() || spacingDirty())) { e.preventDefault(); e.returnValue = ''; } });

  // ── spacing ──
  var spaceCss = document.createElement('style'); document.head.appendChild(spaceCss);
  function spacingDirty() { return JSON.stringify(spacing) !== JSON.stringify(savedSpacing); }
  function paintSpacing() {
    spaceCss.textContent = ':root {' + fields.map(function (f) { return '--sp-' + f.key + ':' + spacing[f.key] + 'rem;'; }).join('') + '}';
    fields.forEach(function (f) {
      var row = $('[data-sp="' + f.key + '"]');
      row.querySelector('input').value = spacing[f.key]; row.querySelector('output').textContent = spacing[f.key] * 16 + 'px';
    });
    $('[data-spsave]').disabled = !spacingDirty(); refreshHead();
  }
  function mountSpacing() {
    fields.forEach(function (f) {
      var row = document.createElement('label'); row.className = 'look-spacing__row'; row.setAttribute('data-sp', f.key); row.title = f.help;
      row.innerHTML = '<span></span><input type="range" step="0.25"><output></output>';
      row.firstChild.textContent = f.label;
      var i = row.querySelector('input'); i.min = f.min; i.max = f.max;
      i.addEventListener('input', function () { spacing[f.key] = Number(i.value); paintSpacing(); });
      $('[data-fields]').appendChild(row);
    });
    paintSpacing();
  }
  $('[data-spsave]').addEventListener('click', function () {
    post('/spacing', { spacing: spacing }).then(function (d) { savedSpacing = clone(d.spacing); spacing = clone(d.spacing); paintSpacing(); say('Spacing saved.'); },
      function (e) { say('Spacing not saved: ' + e.message, true); });
  });

  // ── start ──
  Promise.all([fetch(API).then(function (r) { if (!r.ok) throw new Error('no such look'); return r.json(); }), FourneePanel.load('/panel/'), openMetrics()]).then(function (r) {
    var data = r[0], recipe = data.recipe, base = recipe.scheme === 'Dark' ? FrostingTokens.dark : FrostingTokens.light;
    $('[data-name]').textContent = recipe.name; document.title = recipe.name + ' · Look editor';
    $('[data-revert]').disabled = !data.hasPrev;
    fields = data.spacingFields; savedSpacing = data.spacing; spacing = clone(savedSpacing); mountSpacing();
    var adapter = makeAdapter(data); palettes = namedStore(FrostingStore.createStore(adapter, base));
    steps = window.lookSteps = KitchenSteps.mount($('[data-steps]'), {
      colours: { store: palettes.store, target: html },
      type: { store: FontdantPanel.createStore(adapter), fontShelf: openShelf(FontdantPanel.createShelf(adapter), recipe.client || recipe.name), client: recipe.client || recipe.name,
        baseUrl: '/fournee/fontdant/fonts', metricsUrl: '/panel/metrics.js' },
      sprinkles: KitchenSprinkles.store(adapter), name: recipe.name, client: recipe.client || recipe.name,
      point: false,   // no role names popping up on hover: too much on screen
      designColors: function () { return base; }, publishFor: 'you', handoff: true, handoffName: recipe.name,
      onChange: function () { setTimeout(refreshHead, 0); },
      onPublished: function () { refreshHead(); say(''); },
    });
    return steps.ready;
  }).then(function () {
    // the panel now paints the whole look; the built files would hide a setting put back to its default
    document.querySelectorAll('link[href*="mise-color.css"], link[href*="mise-type.css"]').forEach(function (l) { l.disabled = true; });
    LookQuiet.arrange($('[data-steps]'), steps, { spacing: $('[data-spacing]'), foot: $('[data-foot]'), palettes: palettes });
    try { var note = sessionStorage.getItem('editor.note'); if (note) { say(note); sessionStorage.removeItem('editor.note'); } } catch (e) { /* no note */ }
    refreshHead(); html.setAttribute('data-editor-ready', '');
  }).catch(function (e) { say('Couldn\'t open the editor: ' + e.message, true); });
})();
