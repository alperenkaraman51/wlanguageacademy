// Mobile Drawer Navigation Toggle
function toggleMobileMenu() {
  const drawer = document.getElementById('mobile-drawer');
  if (drawer) {
    drawer.classList.toggle('hidden');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const CFG = window.W_CONFIG || {};

  // Scroll reveal animations
  const reveals = document.querySelectorAll('.reveal-init');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('reveal-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    reveals.forEach(el => observer.observe(el));
  } else {
    reveals.forEach(el => el.classList.add('reveal-visible'));
  }

  // Automatic Instagram Feed Embed (@wlanguageacademy)
  document.querySelectorAll('[data-ig]').forEach(box => {
    if (box.querySelector('iframe')) return;
    const ig = CFG.instagram || {};
    const src = ig.widgetUrl || ('https://www.instagram.com/' + (ig.username || 'wlanguageacademy') + '/embed/');
    const f = document.createElement('iframe');
    f.src = src;
    f.title = 'W Language Academy Instagram Paylaşımları';
    f.loading = 'lazy';
    f.className = 'w-full h-[580px] sm:h-[720px] border-0 relative z-10 bg-transparent';
    f.setAttribute('scrolling', 'yes');
    f.setAttribute('allowtransparency', 'true');
    box.appendChild(f);
  });

  // Real Certificates Gallery (Filterable + Full-Screen Lightbox for Kids view)
  let kidsLb = null, kidsLbItems = [], kidsLbIdx = 0;
  function relCertPath(p) {
    if (!p) return '';
    return p.startsWith('http') || p.startsWith('../') ? p : '../' + p;
  }
  function ensureKidsLightbox() {
    if (kidsLb) return kidsLb;
    kidsLb = document.createElement('div');
    kidsLb.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(17,12,28,.92);backdrop-filter:blur(6px);display:none;flex-direction:column;align-items:center;justify-content:center;padding:16px;';
    kidsLb.innerHTML = `
      <div style="width:100%;max-width:960px;display:flex;align-items:center;justify-content:space-between;color:#fff;margin-bottom:10px;">
        <span data-klb-cnt style="font-size:13px;font-weight:700;background:rgba(255,255,255,.12);padding:5px 12px;border-radius:999px;"></span>
        <button type="button" data-klb-close aria-label="Kapat" style="width:40px;height:40px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.12);color:#fff;font-size:22px;cursor:pointer;">&times;</button>
      </div>
      <div data-klb-stage style="position:relative;display:flex;align-items:center;justify-content:center;width:100%;max-width:960px;flex:1 1 auto;min-height:0;">
        <button type="button" data-klb-prev aria-label="Önceki" style="position:absolute;left:8px;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(28,18,46,.8);color:#fff;font-size:24px;cursor:pointer;">&#8249;</button>
        <img data-klb-img src="" alt="" style="max-height:78vh;max-width:min(90vw,740px);object-fit:contain;border-radius:12px;box-shadow:0 24px 60px rgba(0,0,0,.55);background:#F7F5FB;">
        <button type="button" data-klb-next aria-label="Sonraki" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(28,18,46,.8);color:#fff;font-size:24px;cursor:pointer;">&#8250;</button>
      </div>
      <div style="margin-top:12px;text-align:center;color:#fff;">
        <strong data-klb-title style="display:block;font-size:17px;font-weight:800;"></strong>
        <span data-klb-sub style="font-size:13px;color:rgba(255,255,255,.82);"></span>
      </div>`;
    document.body.appendChild(kidsLb);
    const close = () => { kidsLb.style.display = 'none'; document.body.style.overflow = ''; };
    const step = (d) => {
      if (!kidsLbItems.length) return;
      kidsLbIdx = (kidsLbIdx + d + kidsLbItems.length) % kidsLbItems.length;
      paintKidsLb();
    };
    kidsLb.addEventListener('click', (e) => {
      if (e.target === kidsLb || e.target.hasAttribute('data-klb-stage') || e.target.hasAttribute('data-klb-close')) close();
    });
    kidsLb.querySelector('[data-klb-prev]').addEventListener('click', (e) => { e.stopPropagation(); step(-1); });
    kidsLb.querySelector('[data-klb-next]').addEventListener('click', (e) => { e.stopPropagation(); step(1); });
    document.addEventListener('keydown', (e) => {
      if (!kidsLb || kidsLb.style.display === 'none') return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
    });
    return kidsLb;
  }
  function paintKidsLb() {
    const c = kidsLbItems[kidsLbIdx];
    if (!c || !kidsLb) return;
    const img = kidsLb.querySelector('[data-klb-img]');
    img.src = relCertPath(c.src);
    img.alt = (c.student ? c.student + ' — ' : '') + (c.title || 'Sertifika');
    kidsLb.querySelector('[data-klb-cnt]').textContent = `${kidsLbIdx + 1} / ${kidsLbItems.length}`;
    kidsLb.querySelector('[data-klb-title]').textContent = c.student || c.title || '';
    kidsLb.querySelector('[data-klb-sub]').textContent = [c.title, c.note].filter(Boolean).join(' · ');
  }
  function openKidsLb(items, idx) {
    ensureKidsLightbox();
    kidsLbItems = items;
    kidsLbIdx = idx;
    paintKidsLb();
    kidsLb.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  }

  document.querySelectorAll('[data-certs]').forEach(grid => {
    const allList = CFG.certificates || [];
    if (!allList.length) return;
    let activeCat = 'all';
    const cats = CFG.certificateCategories || [];
    if (cats.length && !grid.hasAttribute('data-certs-nofilter')) {
      const bar = document.createElement('div');
      bar.className = 'flex flex-wrap items-center justify-center gap-2 mb-7';
      cats.forEach(cat => {
        const cnt = cat.id === 'all' ? allList.length : allList.filter(c => c.cat === cat.id).length;
        if (!cnt) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.cat = cat.id;
        const setBtnCls = (on) => {
          btn.className = on
            ? 'px-4 py-2 rounded-full text-xs sm:text-sm font-bold bg-primary text-white shadow-md cursor-pointer transition-all'
            : 'px-4 py-2 rounded-full text-xs sm:text-sm font-bold bg-surface-container-lowest text-on-surface border border-surface-container-high hover:border-primary cursor-pointer transition-all';
        };
        setBtnCls(cat.id === activeCat);
        btn.textContent = `${cat.label} (${cnt})`;
        btn.addEventListener('click', () => {
          activeCat = cat.id;
          bar.querySelectorAll('button').forEach(b => {
            const on = b.dataset.cat === activeCat;
            b.className = on
              ? 'px-4 py-2 rounded-full text-xs sm:text-sm font-bold bg-primary text-white shadow-md cursor-pointer transition-all'
              : 'px-4 py-2 rounded-full text-xs sm:text-sm font-bold bg-surface-container-lowest text-on-surface border border-surface-container-high hover:border-primary cursor-pointer transition-all';
          });
          renderKidsGrid();
        });
        bar.appendChild(btn);
      });
      grid.parentNode.insertBefore(bar, grid);
    }

    function renderKidsGrid() {
      const list = activeCat === 'all' ? allList : allList.filter(c => c.cat === activeCat);
      grid.innerHTML = list.map((c, idx) => {
        const thumbSrc = relCertPath(c.thumb || c.src);
        const heading = c.student || c.title || '';
        return `<div data-kcert-idx="${idx}" tabindex="0" role="button" class="group bg-surface-container-lowest rounded-2xl overflow-hidden shadow-sm hover:shadow-lg border border-surface-container-high hover:border-primary/40 cursor-pointer transition-all hover:-translate-y-1 flex flex-col">
          <div class="aspect-[3/4] bg-[#F5F2FA] p-1.5 overflow-hidden relative flex items-center justify-center">
            <img loading="lazy" decoding="async" src="${thumbSrc}" alt="${heading} — ${c.title || 'Sertifika'}" class="w-full h-full object-contain group-hover:scale-[1.02] transition-transform">
            <span class="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-2.5 right-2.5 bg-black/75 text-white text-[11px] font-bold px-2.5 py-1 rounded-full">Büyüt 🔍</span>
          </div>
          <div class="p-3.5 border-t border-surface-container">
            ${c.badge ? `<span class="inline-block text-[11px] font-extrabold text-primary bg-primary/10 px-2.5 py-0.5 rounded-full mb-1">${c.badge}</span>` : ''}
            <p class="font-extrabold text-on-surface text-sm leading-snug">${heading}</p>
            ${c.student && c.title ? `<p class="text-xs font-bold text-primary mt-0.5">${c.title}</p>` : ''}
            ${c.note ? `<p class="text-xs text-outline mt-0.5">${c.note}</p>` : ''}
          </div>
        </div>`;
      }).join('');
      grid.querySelectorAll('[data-kcert-idx]').forEach(card => {
        const i = parseInt(card.getAttribute('data-kcert-idx'), 10);
        card.addEventListener('click', () => openKidsLb(list, i));
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openKidsLb(list, i); }
        });
      });
    }
    renderKidsGrid();
  });

  // Shareable Link Copy Button
  document.querySelectorAll('[data-copy]').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.getAttribute('data-copy'));
      if (!input) return;
      const old = btn.textContent;
      const done = () => { btn.textContent = 'Kopyalandı ✓'; setTimeout(() => { btn.textContent = old; }, 1800); };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(input.value).then(done, () => { input.select(); document.execCommand('copy'); done(); });
      } else {
        input.select();
        document.execCommand('copy');
        done();
      }
    });
  });

  // Program Filter Tabs (Kids view)
  document.querySelectorAll('[data-kids-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      const cat = btn.getAttribute('data-kids-filter');
      const group = btn.parentElement;
      group.querySelectorAll('[data-kids-filter]').forEach(b => {
        const active = b === btn;
        b.className = active
          ? 'px-space-lg py-space-xs rounded-full bg-primary text-on-primary font-label-lg shadow-sm cursor-pointer transition-all'
          : 'px-space-lg py-space-xs rounded-full text-on-surface-variant hover:text-on-surface font-label-lg transition-colors cursor-pointer';
      });
      document.querySelectorAll('[data-prog-cat]').forEach(card => {
        const cats = card.getAttribute('data-prog-cat').split(' ');
        card.style.display = (cat === 'all' || cats.includes(cat)) ? '' : 'none';
      });
    });
  });
});
