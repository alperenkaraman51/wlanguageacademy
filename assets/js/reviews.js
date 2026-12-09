/* =====================================================================
   W Language Academy — Deneyim Gönderme & Onaylı Yorumları Yayınlama
   Hem Profesyonel görünüm hem de W Language for Kids görünümünde çalışır.
   ===================================================================== */
(function () {
  var CFG = window.W_CONFIG || {};
  var CACHE_KEY = 'w_approved_reviews_v1';

  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }

  /* ---- Yıldız SVG (Pro görünüm) ---- */
  function createStarSvg() {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'ic');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'currentColor');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.5');
    svg.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(ns, 'path');
    p.setAttribute('d', 'm12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z');
    svg.appendChild(p);
    return svg;
  }

  function subtitleText(r) {
    if (r.program && r.role) return r.program + ' · ' + r.role;
    return r.program || r.role || 'W Language Ailesi';
  }

  /* ---- Pro görünüm kartı (.quote-card, güvenli DOM oluşturma) ---- */
  function buildProCard(r) {
    var card = document.createElement('div');
    card.className = 'quote-card';
    card.setAttribute('data-dynamic-review', r.id || '1');

    var stars = document.createElement('div');
    stars.className = 'stars';
    var count = Math.max(1, Math.min(5, Number(r.stars) || 5));
    for (var i = 0; i < count; i++) stars.appendChild(createStarSvg());
    card.appendChild(stars);

    var bq = document.createElement('blockquote');
    bq.textContent = '“' + r.comment + '”';
    card.appendChild(bq);

    var who = document.createElement('div');
    who.className = 'quote-who';
    var av = document.createElement('span');
    av.className = 'av';
    av.textContent = (r.avatar || 'WA').slice(0, 2);
    var meta = document.createElement('div');
    var st = document.createElement('strong');
    st.textContent = r.initials || 'W. A.';
    var sm = document.createElement('small');
    sm.textContent = subtitleText(r);
    meta.appendChild(st);
    meta.appendChild(sm);
    who.appendChild(av);
    who.appendChild(meta);
    card.appendChild(who);
    return card;
  }

  /* ---- Kids anasayfa kartı ---- */
  function buildKidsHomeCard(r) {
    var card = document.createElement('div');
    card.className = 'bg-surface-container-lowest p-space-xl rounded-xl shadow-md flex flex-col justify-between hover:shadow-xl hover:-translate-y-1 transition-all duration-300';
    card.setAttribute('data-dynamic-review', r.id || '1');

    var p = document.createElement('p');
    p.className = 'font-body-md text-body-md text-on-surface italic leading-relaxed mb-space-md';
    p.textContent = '"' + r.comment + '"';

    var row = document.createElement('div');
    row.className = 'flex items-center gap-space-sm pt-space-sm';
    var av = document.createElement('div');
    av.className = 'w-10 h-10 shrink-0 rounded-full bg-primary-fixed text-primary font-bold flex items-center justify-center shadow-sm';
    av.textContent = (r.avatar || 'WA').slice(0, 2);
    var info = document.createElement('div');
    var h4 = document.createElement('h4');
    h4.className = 'font-label-lg text-label-lg text-on-surface font-bold';
    h4.textContent = r.initials || 'W. A.';
    var sub = document.createElement('p');
    sub.className = 'font-body-sm text-body-sm text-outline';
    sub.textContent = subtitleText(r);
    info.appendChild(h4);
    info.appendChild(sub);
    row.appendChild(av);
    row.appendChild(info);
    card.appendChild(p);
    card.appendChild(row);
    return card;
  }

  /* ---- Kids başarılar sayfası kartı ---- */
  function buildKidsPageCard(r) {
    var card = document.createElement('div');
    card.className = 'testimonial-card yle lgs lise bg-surface-container-lowest p-6 rounded-lg shadow-md hover:shadow-xl transition-all duration-300 flex flex-col justify-between';
    card.setAttribute('data-dynamic-review', r.id || '1');

    var top = document.createElement('div');
    var head = document.createElement('div');
    head.className = 'flex items-center justify-between mb-4 gap-2';
    var stars = document.createElement('div');
    stars.className = 'flex text-tertiary-container';
    var count = Math.max(1, Math.min(5, Number(r.stars) || 5));
    for (var i = 0; i < count; i++) {
      var sp = document.createElement('span');
      sp.className = 'material-symbols-outlined text-[18px]';
      sp.style.fontVariationSettings = "'FILL' 1";
      sp.textContent = 'star';
      stars.appendChild(sp);
    }
    var badge = document.createElement('span');
    badge.className = 'px-3 py-1 rounded-full bg-primary-fixed text-primary font-label-md text-label-md font-bold';
    badge.textContent = 'Onaylı Görüş';
    head.appendChild(stars);
    head.appendChild(badge);

    var p = document.createElement('p');
    p.className = 'font-body-md text-body-md text-on-surface leading-relaxed';
    p.textContent = '“' + r.comment + '”';
    top.appendChild(head);
    top.appendChild(p);

    var foot = document.createElement('div');
    foot.className = 'mt-6 pt-4 bg-surface-container-low/40 rounded px-4 py-3';
    var h4 = document.createElement('h4');
    h4.className = 'font-headline-sm text-body-lg font-bold text-on-surface';
    h4.textContent = r.initials || 'W. A.';
    var sub = document.createElement('p');
    sub.className = 'font-body-sm text-body-sm text-secondary';
    sub.textContent = subtitleText(r);
    foot.appendChild(h4);
    foot.appendChild(sub);

    card.appendChild(top);
    card.appendChild(foot);
    return card;
  }

  /* ---- Onaylanmış yorumları tüm ilgili alanlara bas ---- */
  function renderApproved(list) {
    var staticList = Array.isArray(CFG.approvedReviews) ? CFG.approvedReviews : [];
    var all = (list || []).concat(staticList);
    if (!all.length) return;

    function mount(selector, builder) {
      $$(selector).forEach(function (grid) {
        $$('[data-dynamic-review]', grid).forEach(function (n) { n.remove(); });
        var limit = parseInt(grid.getAttribute('data-reviews-limit') || '0', 10);
        var items = limit > 0 ? all.slice(0, limit) : all;
        var frag = document.createDocumentFragment();
        items.forEach(function (r) { if (r && r.comment) frag.appendChild(builder(r)); });
        grid.insertBefore(frag, grid.firstChild);
        var wrap = grid.closest('[data-reviews-section]');
        if (wrap) wrap.hidden = false;
      });
    }

    mount('[data-reviews-pro]', buildProCard);
    mount('[data-reviews-kids-home]', buildKidsHomeCard);
    mount('[data-reviews-kids-page]', buildKidsPageCard);
  }

  function loadApprovedReviews() {
    renderApproved([]);
    var api = (CFG.reviewsApiUrl || '').trim();
    if (!api) return;

    try {
      var cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
      if (cached && Array.isArray(cached.items)) renderApproved(cached.items);
    } catch (e) {}

    var sep = api.indexOf('?') === -1 ? '?' : '&';
    fetch(api + sep + 'action=list', { method: 'GET', mode: 'cors', credentials: 'omit' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ok && Array.isArray(j.reviews)) {
          try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), items: j.reviews })); } catch (e) {}
          renderApproved(j.reviews);
        }
      })
      .catch(function () {});
  }

  /* ---- Deneyim formunu gönder (e-posta onayına düşür) ---- */
  function extractPayload(form) {
    var get = function (sel) { var el = form.querySelector(sel); return el ? el.value.trim() : ''; };
    var checked = form.querySelector('input[name="puan"]:checked');
    var stars = checked ? parseInt(checked.value, 10) : (parseInt(form.getAttribute('data-rating') || '5', 10) || 5);
    var school = get('[name="okul"]');
    var prog = get('[name="program"]');
    if (school && prog) prog = prog + ' (' + school + ')';
    return {
      _honey: get('[name="_honey"]'),
      name: get('[name="ad_soyad"]'),
      role: get('[name="katilimci"]') || 'Veli',
      program: prog,
      stars: stars,
      comment: get('[name="yorum"]')
    };
  }

  function sendViaFormSubmitFallback(payload) {
    return fetch(CFG.formEndpoint || 'https://formsubmit.co/ajax/wlanguageacademy@gmail.com', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({
        _subject: '⏳ [Onay Bekliyor] Yeni Deneyim Yorumu: ' + payload.name + ' — wlanguageacademy.com',
        _template: 'table',
        _captcha: 'false',
        'Durum': 'ONAY BEKLİYOR (Onaylandığında sitede yayınlanacaktır)',
        'Ad Soyad': payload.name,
        'Katılımcı': payload.role,
        'Program': payload.program || '-',
        'Puan': payload.stars + ' / 5 Yıldız',
        'Deneyim / Yorum': payload.comment
      })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok || String(j.success) === 'false') throw new Error(j.message || 'Gönderim hatası');
        return { ok: true };
      });
    });
  }

  function sendReview(payload) {
    var api = (CFG.reviewsApiUrl || '').trim();
    if (api) {
      // text/plain kullanılarak tarayıcı CORS OPTIONS ön-kontrol hatası önlenir
      return fetch(api, {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j || !j.ok) throw new Error((j && j.error) || 'Onay servisi hatası');
          return j;
        });
    }
    return sendViaFormSubmitFallback(payload);
  }

  function bindReviewForms() {
    $$('form[data-review-form]').forEach(function (form) {
      var msg = form.querySelector('.form-msg') || form.querySelector('[data-review-msg]');
      var waBtn = form.querySelector('[data-wa-send]');
      if (waBtn) {
        waBtn.addEventListener('click', function () {
          if (!form.reportValidity()) return;
          var p = extractPayload(form);
          var text = '*Yeni Deneyim Paylaşımı (Onay Bekliyor)*\n' +
            'Ad Soyad: ' + p.name + '\n' +
            'Katılımcı: ' + p.role + '\n' +
            (p.program ? 'Program: ' + p.program + '\n' : '') +
            'Puan: ' + p.stars + '/5\n' +
            'Yorum: ' + p.comment;
          window.open('https://wa.me/' + (CFG.whatsapp || '905444737693') + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
        });
      }

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var payload = extractPayload(form);
        if (payload._honey) return;
        var btn = form.querySelector('button[type="submit"]');
        if (btn) {
          btn.disabled = true;
          btn.dataset.oldHtml = btn.innerHTML;
          btn.textContent = 'Onaya Gönderiliyor…';
        }
        if (msg) { msg.className = msg.getAttribute('data-base-cls') || 'form-msg'; msg.style.display = 'none'; }

        sendReview(payload)
          .then(function () {
            form.reset();
            form.setAttribute('data-rating', '5');
            if (typeof window.setRating === 'function') { try { window.setRating(5); } catch (err) {} }
            var okText = 'Teşekkür ederiz! Deneyiminiz wlanguageacademy@gmail.com adresine onaya gönderildi. Onaylandığında sitemizde baş harflerinizle otomatik olarak yayınlanacaktır.';
            var kidsDone = form.querySelector('#review-success-feedback');
            var kidsFields = form.querySelector('#review-form-fields');
            if (kidsDone && kidsFields) {
              kidsFields.classList.add('hidden');
              kidsDone.classList.remove('hidden');
              var pEl = kidsDone.querySelector('p');
              if (pEl) pEl.textContent = okText;
            } else if (msg) {
              msg.style.display = '';
              if (msg.hasAttribute('data-kids-msg')) {
                msg.classList.remove('hidden');
                var spanTxt = msg.querySelector('[data-msg-text]');
                if (spanTxt) spanTxt.textContent = okText; else msg.textContent = okText;
              } else {
                msg.className = 'form-msg ok';
                msg.textContent = okText;
              }
            }
          })
          .catch(function () {
            var errText = 'Şu an e-posta sunucusuna ulaşılamadı. Lütfen "WhatsApp ile İlet" butonunu kullanın veya birkaç saniye sonra tekrar deneyin.';
            if (msg) {
              msg.style.display = '';
              if (msg.hasAttribute('data-kids-msg')) {
                msg.classList.remove('hidden');
                var spanTxt = msg.querySelector('[data-msg-text]');
                if (spanTxt) spanTxt.textContent = errText; else msg.textContent = errText;
              } else {
                msg.className = 'form-msg err';
                msg.textContent = errText;
              }
            }
          })
          .then(function () {
            if (btn) {
              btn.disabled = false;
              btn.innerHTML = btn.dataset.oldHtml;
            }
          });
      });
    });
  }

  function init() {
    loadApprovedReviews();
    bindReviewForms();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
