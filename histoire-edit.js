/* WYK Histoires : lightbox, progression, contenu modifiable par l'admin (table site_pages, slug « histoire ») */
(function () {
  var SLUG = 'histoire', ADMIN = 'dcdb1af5-6305-4138-b991-cf3a931740ed', BUCKET = 'wyk-images';
  var root = document.getElementById('hs'); if (!root) return;
  /* progression de lecture */
  var bar = document.getElementById('hsProg');
  addEventListener('scroll', function () { var m = document.documentElement.scrollHeight - innerHeight; bar.style.width = (m ? scrollY / m * 100 : 0) + '%'; }, { passive: true });
  /* galerie plein écran */
  var box = document.getElementById('lightbox');
  root.querySelectorAll('.gallery-grid button').forEach(function (b) { b.addEventListener('click', function () { if (EDIT) return; box.querySelector('img').src = b.querySelector('img').src; box.classList.add('open'); }); });
  box.querySelector('.close').addEventListener('click', function () { box.classList.remove('open'); });
  box.addEventListener('click', function (e) { if (e.target === box) box.classList.remove('open'); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') box.classList.remove('open'); });
  /* liens d'ancre doux (la barre WYK reste fixe) */
  root.querySelectorAll('a[href^="#"]').forEach(function (a) { a.addEventListener('click', function (e) { var t = document.querySelector(a.getAttribute('href')); if (t) { e.preventDefault(); window.scrollTo({ top: t.getBoundingClientRect().top + scrollY - 70, behavior: 'smooth' }); } }); });

  /* champs texte modifiables : indexés dans l'ordre du document */
  var TXT = root.querySelectorAll('.eyebrow,h1,h2,h3,.hero-sub,.hero-desc,.intro-copy p:not(.eyebrow),.legacy-copy p:not(.eyebrow),.book-copy p:not(.eyebrow),.banner-copy p:last-child,.caption,.year,.facts b,.facts span,.book-note strong,.book-note p,.event p,.legacy-photo span,.quote blockquote,.quote p,.hs-foot p,.hs-foot small,.gallery h2,.timeline-section .section-head>p,.gallery-head .caption');
  var ORI = [];
  TXT.forEach(function (e, i) { e.setAttribute('data-ed', 't' + i); ORI[i] = e.innerHTML; });
  var IMG = {}; root.querySelectorAll('img[data-img]').forEach(function (i) { IMG[i.getAttribute('data-img')] = i; });
  var ORIIMG = {}; Object.keys(IMG).forEach(function (k) { ORIIMG[k] = IMG[k].getAttribute('src'); });
  var EDIT = false, db = null;

  function clean(html) {
    var d = document.createElement('div'); d.innerHTML = html;
    (function walk(n) { [].slice.call(n.childNodes).forEach(function (c) {
      if (c.nodeType === 3) return;
      if (c.nodeType !== 1) { c.remove(); return; }
      var t = c.tagName.toLowerCase();
      if (['br', 'em', 'i', 'b', 'strong'].indexOf(t) < 0) { walk(c); while (c.firstChild) n.insertBefore(c.firstChild, c); c.remove(); return; }
      [].slice.call(c.attributes).forEach(function (a) { c.removeAttribute(a.name); }); walk(c);
    }); })(d);
    return d.innerHTML;
  }
  function safeUrl(u) { return /^(https:\/\/|\/assets\/)/.test(u || '') ? u : null; }
  function apply(c) {
    if (!c) return;
    if (c.texts) Object.keys(c.texts).forEach(function (k) { var e = root.querySelector('[data-ed="' + k + '"]'); if (e) e.innerHTML = clean(c.texts[k]); });
    if (c.imgs) Object.keys(c.imgs).forEach(function (k) { var u = safeUrl(c.imgs[k]); if (u && IMG[k]) IMG[k].src = u; });
  }

  window.WYK && WYK.ensureDb && WYK.ensureDb().then(function (d) {
    db = d; if (!db) return;
    db.from('site_pages').select('content').eq('slug', SLUG).maybeSingle().then(function (r) {
      if (r && r.data && r.data.content) { try { apply(JSON.parse(r.data.content)); } catch (e) {} }
    }, function () {});
    db.auth.getSession().then(function (r) { var u = r && r.data && r.data.session && r.data.session.user; if (u && u.id === ADMIN) adminUi(); }, function () {});
  });

  function toast(m) { if (window.WYK && WYK.toast) WYK.toast(m); else alert(m); }
  function proc(file, maxS) { return new Promise(function (res, rej) {
    var im = new Image(), u = URL.createObjectURL(file);
    im.onload = function () { var sc = Math.min(1, maxS / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * sc); c.height = Math.round(im.naturalHeight * sc); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(function (b) { b ? res(b) : rej(new Error('image')); }, 'image/webp', .84); };
    im.onerror = function () { rej(new Error('Image illisible')); }; im.src = u; }); }

  function adminUi() {
    var st = document.createElement('style');
    st.textContent = '.he-bar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(96px + env(safe-area-inset-bottom,0px));z-index:95;display:flex;gap:10px}@media(min-width:621px){.he-bar{bottom:26px}}'
      + '.he-b{display:inline-flex;align-items:center;gap:8px;padding:13px 20px;border-radius:30px;border:0;cursor:pointer;font:700 13px Inter,system-ui,sans-serif;background:rgba(255,255,255,.9);color:#111;-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);box-shadow:0 10px 30px rgba(0,0,0,.25)}.he-b.pri{background:#e8192c;color:#fff}'
      + '.hs.he-on [data-ed]{outline:1.5px dashed rgba(232,25,44,.65);outline-offset:4px;border-radius:4px;cursor:text}.hs.he-on [data-ed]:focus{outline:2px solid #e8192c;background:rgba(232,25,44,.06)}'
      + '.he-img{position:absolute;z-index:6;right:14px;top:14px;display:none;padding:9px 14px;border:0;border-radius:20px;background:rgba(0,0,0,.62);color:#fff;font:600 12px Inter,system-ui,sans-serif;cursor:pointer;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}.hs.he-on .he-img{display:block}'
      + '.hs.he-on .hero .he-img{top:96px}';
    document.head.appendChild(st);
    Object.keys(IMG).forEach(function (k) {
      var img = IMG[k], host = img.parentNode; if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
      var b = document.createElement('button'); b.type = 'button'; b.className = 'he-img'; b.textContent = 'Changer l’image';
      var f = document.createElement('input'); f.type = 'file'; f.accept = 'image/*'; f.style.display = 'none';
      b.onclick = function (e) { e.stopPropagation(); e.preventDefault(); f.click(); };
      f.onchange = function () { var file = f.files[0]; if (!file) return; b.textContent = 'Envoi…';
        proc(file, 2000).then(function (blob) { var path = 'histoire/' + Date.now() + '_' + Math.random().toString(36).slice(2, 8) + '.webp';
          return db.storage.from(BUCKET).upload(path, blob, { upsert: true, contentType: 'image/webp' }).then(function (r) { if (r.error) throw r.error; return db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl; }); })
          .then(function (u) { img.src = u; b.textContent = 'Changer l’image'; }).catch(function (e) { b.textContent = 'Changer l’image'; toast('Erreur image : ' + (e.message || e)); }); f.value = ''; };
      host.appendChild(b); host.appendChild(f);
    });
    var bar = document.createElement('div'); bar.className = 'he-bar';
    bar.innerHTML = '<button class="he-b" id="he-edit">Modifier cette page</button><button class="he-b pri" id="he-save" style="display:none">Enregistrer</button><button class="he-b" id="he-cancel" style="display:none">Annuler</button><button class="he-b" id="he-reset" style="display:none">Original</button>';
    document.body.appendChild(bar);
    var snap = null;
    function set(on) { EDIT = on; root.classList.toggle('he-on', on);
      root.querySelectorAll('[data-ed]').forEach(function (e) { e.contentEditable = on ? 'true' : 'false'; if (on) e.setAttribute('spellcheck', 'true'); });
      ['he-save', 'he-cancel', 'he-reset'].forEach(function (i) { document.getElementById(i).style.display = on ? '' : 'none'; }); document.getElementById('he-edit').style.display = on ? 'none' : ''; }
    function collect() { var texts = {}, imgs = {};
      TXT.forEach(function (e, i) { var h = clean(e.innerHTML); if (h !== ORI[i]) texts['t' + i] = h; });
      Object.keys(IMG).forEach(function (k) { var s = IMG[k].getAttribute('src'); if (s !== ORIIMG[k] && safeUrl(s)) imgs[k] = s; });
      var h1 = root.querySelector('h1'), sub = root.querySelector('.hero-sub');
      return { texts: texts, imgs: imgs, meta: { title: h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : '', sub: sub ? sub.textContent.trim() : '', img: imgs.hero || ORIIMG.hero } }; }
    document.getElementById('he-edit').onclick = function () { snap = { t: TXT.length && [].map.call(TXT, function (e) { return e.innerHTML; }), i: Object.keys(IMG).reduce(function (o, k) { o[k] = IMG[k].src; return o; }, {}) }; set(true); };
    document.getElementById('he-cancel').onclick = function () { [].forEach.call(TXT, function (e, i) { e.innerHTML = snap.t[i]; }); Object.keys(snap.i).forEach(function (k) { IMG[k].src = snap.i[k]; }); set(false); };
    document.getElementById('he-save').onclick = function () {
      db.from('site_pages').upsert({ slug: SLUG, title: document.title, content: JSON.stringify(collect()), updated_at: new Date().toISOString() }).then(function (r) {
        if (r.error) { toast(/site_pages|relation|schema/i.test(r.error.message || '') ? 'Table site_pages manquante : voir le LISEZ-MOI' : 'Erreur : ' + r.error.message); return; }
        set(false); toast('Page enregistrée'); }); };
    document.getElementById('he-reset').onclick = function () { if (!confirm('Revenir à la version d’origine de cette page ?')) return;
      db.from('site_pages').delete().eq('slug', SLUG).then(function () { [].forEach.call(TXT, function (e, i) { e.innerHTML = ORI[i]; }); Object.keys(IMG).forEach(function (k) { IMG[k].src = ORIIMG[k]; }); set(false); toast('Version d’origine rétablie'); }); };
  }
})();
