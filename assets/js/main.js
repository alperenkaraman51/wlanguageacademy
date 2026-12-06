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

  // Real Certificates Gallery (auto-populates when W_CONFIG.certificates has items)
  document.querySelectorAll('[data-certs]').forEach(grid => {
    const list = CFG.certificates || [];
    if (!list.length) return;
    grid.innerHTML = list.map(c => {
      const imgSrc = c.src.startsWith('http') || c.src.startsWith('../') ? c.src : '../' + c.src;
      return `<div class="bg-surface-container-lowest rounded-2xl overflow-hidden shadow-sm border border-surface-container-high">
        <div class="aspect-[4/3] bg-surface-container overflow-hidden"><img loading="lazy" src="${imgSrc}" alt="${c.title || 'Sertifika'}" class="w-full h-full object-cover"></div>
        <div class="p-4"><p class="font-bold text-on-surface text-sm">${c.title || ''}</p>${c.note ? `<p class="text-xs text-outline mt-0.5">${c.note}</p>` : ''}</div>
      </div>`;
    }).join('');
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
