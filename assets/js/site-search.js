(function () {
  // Landing handler: a code typed into site search rides to the result page as
  // ?code=<buyer's original input>. If it is present, fold the full original
  // input into this page's inquiry links (WhatsApp text / contact URL) so the
  // buyer is never reduced to the base code the search matched on.
  function rewriteHref(href, code) {
    if (href.indexOf('wa.me') > -1) {
      var existing = new URL(href, window.location.origin).searchParams.get('text') || '';
      if (existing.indexOf(code) > -1) return href;
      var add = encodeURIComponent(' Insert code: ' + code);
      if (href.indexOf('?text=') > -1 || href.indexOf('&text=') > -1) return href + add;
      return href + (href.indexOf('?') > -1 ? '&' : '?') + 'text=' + encodeURIComponent('Hello CarbideAxis, I would like to ask about an insert.') + add;
    }
    if (href.indexOf('/contact') === 0) {
      var contact = new URL(href, window.location.origin);
      contact.searchParams.set('code', code);
      return contact.pathname + contact.search + contact.hash;
    }
    return href;
  }
  try {
    var params = new URLSearchParams(window.location.search);
    var landed = (params.get('code') || '').trim().slice(0, 250);
    if (landed) {
      var links = document.querySelectorAll('a[href*="wa.me"], a[href^="/contact"]');
      for (var li = 0; li < links.length; li++) {
        links[li].setAttribute('href', rewriteHref(links[li].getAttribute('href'), landed));
      }
    }
  } catch (e) { /* landing prefill is best-effort; the page itself is unaffected */ }

  var input = document.getElementById('site-search-input');
  var box = document.getElementById('site-search-results');
  if (!input || !box) return;
  var index = null, loading = false;
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load() {
    if (index || loading) return; loading = true;
    fetch('/assets/search-index.json?v=20261214-1').then(function (r) { return r.json(); }).then(function (d) { index = d; render(); }).catch(function () { loading = false; });
  }
  // Base code: "CNMG432-PM" matches on CNMG432, "CNMG 120408" on CNMG120408.
  // The buyer's full original input is kept separately for the inquiry prefill.
  function baseCode(raw) {
    var up = raw.toUpperCase();
    var seg = up.split('-')[0].replace(/\s+/g, '');
    if (/^[A-Z]{4}\d{2,6}$/.test(seg)) return seg;
    var flat = up.replace(/[\s-]/g, '');
    var m = flat.match(/^[A-Z]{4}\d{3,6}/);
    return m ? m[0] : flat;
  }
  function isCodeLike(raw) { return /^[A-Z]{4}\d/.test(raw.toUpperCase().replace(/\s+/g, '')); }
  function lookupStock(raw) {
    var query = raw.toUpperCase().split(/[-–—]/)[0].replace(/[\s.]/g, '');
    var category = index.find(function (e) { return Array.isArray(e.stockModels); });
    if (!category) return null;
    return category.stockModels.find(function (m) {
      return [m.iso, m.ansi].some(function (alias) {
        var key = alias.replace(/\./g, '');
        return query === key || (query.indexOf(key) === 0 && /^[A-Z][A-Z0-9]*$/.test(query.slice(key.length)));
      });
    }) || null;
  }
  function resultUrl(path, raw) {
    var url = new URL(path, window.location.origin);
    url.pathname = url.pathname.replace(/\/$/, '') || '/';
    if (isCodeLike(raw)) url.searchParams.set('code', raw.slice(0, 250));
    return url.pathname + url.search + url.hash;
  }
  function score(e, q, rawUpper) {
    var s = 0, i;
    for (i = 0; i < e.c.length; i++) {
      if (e.c[i] === q) {
        s += 100;
        if (e.m && e.m.indexOf(q) > -1) s += 45;
        if (e.u.indexOf('/products/') === 0) s += 20;
      }
      else if (e.c[i].indexOf(q) === 0) s += 60;
      else if (e.c[i].indexOf(q) > -1) s += 30;
    }
    var fam = q.slice(0, 4);
    if (/^[A-Z]{4}[0-9]/.test(q) && e.t.toUpperCase().indexOf(fam) === 0) s += 50;
    if (e.t.toUpperCase().indexOf(q) > -1) s += 25;
    if (e.h.toUpperCase().indexOf(q) > -1) s += 12;
    if (e.d.toUpperCase().indexOf(q) > -1) s += 6;
    if (s === 0 && rawUpper.length > 2) {
      var all = (e.t + ' ' + e.h + ' ' + e.d + ' ' + e.c.join(' ')).toUpperCase();
      var words = rawUpper.split(/\s+/), ok = true;
      for (i = 0; i < words.length; i++) { if (all.indexOf(words[i]) === -1) { ok = false; break; } }
      if (ok) s = 5;
    }
    return s;
  }
  function render() {
    var raw = input.value.trim();
    if (!index || raw.length < 2) { box.innerHTML = ''; return; }
    var stock = lookupStock(raw);
    var flat = raw.toUpperCase().replace(/[\s-]/g, '');
    var base = baseCode(raw);
    var hits = index.map(function (e) {
      return { e: e, s: Math.max(score(e, base, raw.toUpperCase()), score(e, flat, raw.toUpperCase())) };
    })
      .filter(function (x) { return x.s > 0; })
      .sort(function (a, b) { return b.s - a.s; }).slice(0, 8);
    var primary = '';
    if (stock) {
      var target = stock.iso === 'CNMG120408' ? '/products/cnmg120408' : '/products/turning-inserts#model-' + stock.iso.toLowerCase();
      primary = '<a href="' + esc(resultUrl(target, raw)) + '"><span class="ss-t">' + esc(stock.iso + ' / ' + stock.ansi) + '</span><span class="ss-d">Regular turning insert model — check the specification and send your full code for matching.</span></a>';
    }
    if (!hits.length && !primary) {
      box.innerHTML = '<div class="ss-none">No match on the site. <a href="' + esc(resultUrl('/contact?product=turning-inserts', raw)) + '">Send us the code or a photo for matching.</a></div>';
      return;
    }
    box.innerHTML = primary + hits.map(function (x) {
      return '<a href="' + esc(resultUrl(x.e.u, raw)) + '"><span class="ss-t">' + esc(x.e.t) + '</span><span class="ss-d">' + esc(x.e.d.slice(0, 140)) + '</span></a>';
    }).join('');
  }
  input.addEventListener('focus', load);
  input.addEventListener('input', function () { load(); render(); });
})();
