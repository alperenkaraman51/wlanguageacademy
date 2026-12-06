/* W Language Academy — Profesyonel görünüm etkileşimleri (vanilla JS) */
(function () {
  var doc = document.documentElement;
  doc.classList.remove('no-js');
  var CFG = window.W_CONFIG || {};

  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }

  /* ---- Header gölgesi ---- */
  var hdr = $('.hdr');
  function onScroll() { if (hdr) hdr.classList.toggle('is-scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---- Mobil menü ---- */
  var burger = $('.burger'), drawer = $('.drawer');
  if (burger && drawer) {
    burger.addEventListener('click', function () {
      var open = drawer.classList.toggle('is-open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.innerHTML = open ? burger.getAttribute('data-close') : burger.getAttribute('data-open');
    });
    $$('a', drawer).forEach(function (a) {
      a.addEventListener('click', function () {
        drawer.classList.remove('is-open');
        burger.setAttribute('aria-expanded', 'false');
        burger.innerHTML = burger.getAttribute('data-open');
      });
    });
  }

  /* ---- Scroll reveal ---- */
  var reveals = $$('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -40px 0px', threshold: 0.08 });
    reveals.forEach(function (el) { io.observe(el); });
  } else reveals.forEach(function (el) { el.classList.add('in'); });

  /* ---- Sekmeler (Programlar: İngilizce / Fransızca + alt sekmeler) ---- */
  function selectBtn(btn) {
    var group = btn.parentNode;
    $$('[role="tab"]', group).forEach(function (b) {
      var on = b === btn;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      var p = document.getElementById(b.getAttribute('aria-controls'));
      if (p) p.hidden = !on;
    });
  }
  $$('[role="tab"]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      selectBtn(btn);
      var h = btn.getAttribute('data-hash');
      if (h && history.replaceState) history.replaceState(null, '', '#' + h);
    });
  });
  function openHash(hash, scroll) {
    if (!hash) return;
    var id = decodeURIComponent(hash.replace(/^#/, ''));
    var target = document.getElementById(id);
    if (!target) {
      var b = $('[role="tab"][data-hash="' + id + '"]');
      if (b) target = document.getElementById(b.getAttribute('aria-controls'));
    }
    if (!target) return;
    // Hedefi içeren tüm panelleri sırayla aç
    var chain = [], n = target;
    while (n && n !== document.body) { if (n.getAttribute && n.getAttribute('role') === 'tabpanel') chain.unshift(n); n = n.parentNode; }
    chain.forEach(function (panel) {
      var btn = $('[role="tab"][aria-controls="' + panel.id + '"]');
      if (btn) selectBtn(btn);
    });
    if (scroll) {
      var el = target.getAttribute('role') === 'tabpanel' ? (target.closest('[data-tabs-root]') || target) : target;
      setTimeout(function () { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
    }
  }
  if ($('[role="tab"]')) {
    openHash(location.hash, true);
    window.addEventListener('hashchange', function () { openHash(location.hash, true); });
  }

  /* ---- Instagram duyuru akışı ---- */
  $$('[data-ig]').forEach(function (box) {
    var ig = CFG.instagram || {};
    var src = ig.widgetUrl || ('https://www.instagram.com/' + (ig.username || 'wlanguageacademy') + '/embed/');
    var f = document.createElement('iframe');
    f.src = src;
    f.title = 'W Language Academy Instagram paylaşımları';
    f.loading = 'lazy';
    f.setAttribute('scrolling', 'yes');
    f.setAttribute('allowtransparency', 'true');
    box.appendChild(f);
  });

  /* ---- Sertifikalar ---- */
  $$('[data-certs]').forEach(function (grid) {
    var list = CFG.certificates || [];
    if (!list.length) return;
    grid.innerHTML = list.map(function (c) {
      return '<figure class="cert" style="margin:0"><div class="cert-img"><img loading="lazy" src="' + c.src + '" alt="' + (c.title || 'Sertifika') + '"></div>' +
        '<figcaption class="cert-cap">' + (c.title || '') + (c.note ? '<small>' + c.note + '</small>' : '') + '</figcaption></figure>';
    }).join('');
  });

  /* ---- Paylaşım linki ---- */
  $$('[data-copy]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var input = document.getElementById(btn.getAttribute('data-copy'));
      if (!input) return;
      var txt = input.value, old = btn.innerHTML;
      function done() { btn.textContent = 'Kopyalandı ✓'; setTimeout(function () { btn.innerHTML = old; }, 1800); }
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done, function () { input.select(); document.execCommand('copy'); done(); });
      else { input.select(); document.execCommand('copy'); done(); }
    });
  });
  $$('[data-share]').forEach(function (btn) {
    if (!navigator.share) return;
    btn.hidden = false;
    btn.addEventListener('click', function () {
      navigator.share({ title: btn.getAttribute('data-share-title') || document.title, text: btn.getAttribute('data-share-text') || '', url: btn.getAttribute('data-share') }).catch(function () {});
    });
  });

  /* ---- Formlar (FormSubmit + WhatsApp alternatifi) ---- */
  function formText(form) {
    var lines = [];
    $$('input, select, textarea', form).forEach(function (el) {
      if (!el.name || el.name.charAt(0) === '_' || el.type === 'checkbox' && !el.checked || el.type === 'radio' && !el.checked) return;
      if (!el.value) return;
      var label = el.getAttribute('data-label') || el.name;
      lines.push(label + ': ' + el.value);
    });
    return lines.join('\n');
  }
  $$('form[data-wform]').forEach(function (form) {
    var msg = $('.form-msg', form);
    var title = form.getAttribute('data-title') || 'Web sitesi formu';
    var waBtn = $('[data-wa-send]', form);
    if (waBtn) waBtn.addEventListener('click', function () {
      if (!form.reportValidity()) return;
      var text = '*' + title + '*\n' + formText(form);
      window.open('https://wa.me/' + (CFG.whatsapp || '905444737693') + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = $('button[type="submit"]', form);
      var data = {};
      $$('input, select, textarea', form).forEach(function (el) {
        if (!el.name) return;
        if ((el.type === 'checkbox' || el.type === 'radio') && !el.checked) return;
        data[el.getAttribute('data-label') || el.name] = el.value;
      });
      if (data._honey) return;
      data._subject = title + ' — wlanguageacademy.com';
      data._template = 'table';
      data._captcha = 'false';
      if (btn) { btn.disabled = true; btn.dataset.old = btn.innerHTML; btn.textContent = 'Gönderiliyor…'; }
      fetch(CFG.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify(data) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok || String(j.success) === 'false') throw new Error(j.message || 'Hata'); return j; }); })
        .then(function () {
          form.reset();
          msg.className = 'form-msg ok';
          msg.textContent = form.getAttribute('data-ok') || 'Teşekkürler! Mesajınız bize ulaştı.';
        })
        .catch(function () {
          msg.className = 'form-msg err';
          msg.innerHTML = 'Mesajınız şu an iletilemedi. Lütfen “WhatsApp ile Gönder” butonunu kullanın veya 0544 473 76 93 numarasını arayın.';
        })
        .then(function () { if (btn) { btn.disabled = false; btn.innerHTML = btn.dataset.old; } });
    });
  });

  /* ---- Yıl ---- */
  $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
