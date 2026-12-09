/* Basit statik site derleyicisi: _src/pages/*.html → kök dizinde .html
   Çalıştırma:  node _src/build.js
   Ortak header/footer, ikonlar ve tekrar eden bloklar burada tanımlıdır. */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const PAGES = path.join(__dirname, 'pages');

const SITE = 'https://wlanguageacademy.com/';
const ADDRESS = 'Üçevler Mah., Bayraktepe Sk. Arslan İş Merkezi No:2 Kat:5 Daire:19, 16120 Nilüfer / Bursa';
const MAPS_LINK = 'https://www.google.com/maps/place//data=!4m2!3m1!1s0x14ca11642c3219d7:0x68ebbfea994c3379?sa=X&ved=1t:8290&ictx=111';
const MAP_EMBED = 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3048.8688409540027!2d28.9501713!3d40.211108!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x14ca11642c3219d7%3A0x68ebbfea994c3379!2sBayraktepe%20Sk.%20No%3A2%2C%2016120%20Nil%C3%BCfer%2FBursa!5e0!3m2!1str!2str!4v1700000000000';
const SHARE_URL = SITE + 'deneyim-paylas.html';

/* ---------------- İkonlar (Lucide tarzı, inline SVG) ---------------- */
const P = {
  'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  'check': '<path d="M20 6 9 17l-5-5"/>',
  'phone': '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  'mail': '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  'map-pin': '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  'clock': '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  'calendar': '<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  'award': '<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>',
  'users': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  'book': '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
  'graduation': '<path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
  'globe': '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  'star': '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
  'message': '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  'menu': '<path d="M4 6h16M4 12h16M4 18h16"/>',
  'x': '<path d="M18 6 6 18M6 6l12 12"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  'target': '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  'list-check': '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  'chart': '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
  'plane': '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
  'mic': '<path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>',
  'shield': '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  'sparkles': '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>',
  'link': '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  'copy': '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  'share': '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98"/>',
  'certificate': '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><path d="M14 2v6h6"/><circle cx="12" cy="14" r="3"/><path d="m10.5 16.5-1 3.5 2.5-1 2.5 1-1-3.5"/>',
  'landmark': '<path d="M3 22h18M6 18v-7M10 18v-7M14 18v-7M18 18v-7M12 2l8 5H4z"/>',
  'languages': '<path d="m5 8 6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6"/>',
  'smile': '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
  'pen': '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  'send': '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  'external': '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h11"/>',
  'bell': '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  'hourglass': '<path d="M5 22h14M5 2h14M17 22v-4.17a2 2 0 0 0-.59-1.42L12 12l-4.41 4.41A2 2 0 0 0 7 17.83V22M7 2v4.17a2 2 0 0 0 .59 1.42L12 12l4.41-4.41A2 2 0 0 0 17 6.17V2"/>',
  'briefcase': '<rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  'refresh': '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  'heart': '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  'home': '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  'info': '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  'eiffel': '<path d="M12 2v3M9 22l2-9h2l2 9M7 22h10M10.2 13 9 9h6l-1.2 4M8.5 9h7M10 5h4l-1 4h-2z"/>'
};
const FILLED = {
  instagram: '<path d="M12 2.16c3.2 0 3.58.01 4.85.07 3.25.15 4.77 1.69 4.92 4.92.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.15 3.23-1.66 4.77-4.92 4.92-1.27.06-1.64.07-4.85.07s-3.58-.01-4.85-.07c-3.26-.15-4.77-1.7-4.92-4.92C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85C2.38 3.92 3.9 2.38 7.15 2.23 8.42 2.17 8.8 2.16 12 2.16zM12 0C8.74 0 8.33.01 7.05.07 2.7.27.27 2.69.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.2 4.36 2.62 6.78 6.98 6.98C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c4.35-.2 6.78-2.62 6.98-6.98.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95C23.73 2.7 21.31.27 16.95.07 15.67.01 15.26 0 12 0zm0 5.84a6.16 6.16 0 1 0 0 12.32 6.16 6.16 0 0 0 0-12.32zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.4-11.85a1.44 1.44 0 1 0 0 2.88 1.44 1.44 0 0 0 0-2.88z"/>',
  whatsapp: '<path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.05 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.51-5.26c0-5.45 4.44-9.88 9.89-9.88a9.82 9.82 0 0 1 6.99 2.9 9.82 9.82 0 0 1 2.89 6.99c0 5.45-4.44 9.88-9.88 9.88zm8.41-18.3A11.81 11.81 0 0 0 12.05 0C5.5 0 .16 5.34.16 11.89c0 2.1.55 4.14 1.59 5.95L.06 24l6.3-1.65a11.88 11.88 0 0 0 5.68 1.45h.01c6.55 0 11.89-5.34 11.89-11.89 0-3.18-1.24-6.16-3.48-8.41z"/>',
  quote: '<path d="M7.5 6C4.46 6 2 8.46 2 11.5V18h6.5v-6.5H5c0-1.38 1.12-2.5 2.5-2.5V6zm11 0c-3.04 0-5.5 2.46-5.5 5.5V18h6.5v-6.5H16c0-1.38 1.12-2.5 2.5-2.5V6z"/>'
};
function icon(name, cls) {
  const c = 'ic' + (cls ? ' ' + cls : '');
  if (FILLED[name]) return `<svg class="${c} ic-fill" viewBox="0 0 24 24" aria-hidden="true">${FILLED[name]}</svg>`;
  if (!P[name]) throw new Error('Unknown icon: ' + name);
  return `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name]}</svg>`;
}

/* ---------------- Navigasyon ---------------- */
const NAV = [
  { key: 'index', href: 'index.html', label: 'Anasayfa' },
  { key: 'hakkimizda', href: 'hakkimizda.html', label: 'Hakkımızda' },
  { key: 'programlar', href: 'programlar.html', label: 'Eğitim Programları', dd: true },
  { key: 'nasil', href: 'nasil-calisiyoruz.html', label: 'Nasıl Çalışıyoruz' },
  { key: 'basarilar', href: 'basarilar.html', label: 'Başarılar' },
  { key: 'duyurular', href: 'duyurular.html', label: 'Duyurular' },
  { key: 'iletisim', href: 'iletisim.html', label: 'İletişim' }
];
const PROGRAM_MENU = [
  { href: 'programlar.html#ingilizce', t: 'İngilizce Programları', s: 'Young Learners · Teen & Exam · Cambridge', ic: 'languages', c: 'c-lav' },
  { href: 'programlar.html#cambridge', t: 'Cambridge Sınavları', s: 'Starters\'tan C2 Proficiency\'ye', ic: 'award', c: 'c-sun', sub: true },
  { href: 'programlar.html#fransizca', t: 'Fransızca Programları', s: 'Genel Fransızca · YDS · DELF-DALF', ic: 'eiffel', c: 'c-sky', sep: true },
  { href: 'programlar.html#yds-fransizca', t: 'YDS Fransızca', sub: true },
  { href: 'programlar.html#delf-dalf', t: 'DELF-DALF (72 saat · 3 ay)', sub: true }
];

function header(active, kidsHref) {
  const links = NAV.map(n => {
    const cls = n.key === active ? ' class="is-active" aria-current="page"' : '';
    if (!n.dd) return `<a href="${n.href}"${cls}>${n.label}</a>`;
    const items = PROGRAM_MENU.map(m => {
      if (m.sub) return `<a class="dd-sub" href="${m.href}"><span><strong>${m.t}</strong>${m.s ? `<small>${m.s}</small>` : ''}</span></a>`;
      return `${m.sep ? '<div class="dd-sep"></div>' : ''}<a href="${m.href}"><span class="dd-ic ${m.c}" style="background:var(--c-bg);color:var(--c-ink)">${icon(m.ic)}</span><span><strong>${m.t}</strong><small>${m.s}</small></span></a>`;
    }).join('');
    return `<div class="dd${n.key === active ? ' is-active' : ''}"><button type="button" aria-haspopup="true" onclick="location.href='${n.href}'">${n.label} ${icon('chevron-down')}</button><div class="dd-menu">${items}</div></div>`;
  }).join('\n        ');
  const drawerLinks = NAV.map(n => {
    const cls = n.key === active ? ' class="is-active"' : '';
    let s = `<a href="${n.href}"${cls}>${n.label}</a>`;
    if (n.dd) s += `\n        <a class="dr-sub" href="programlar.html#ingilizce">İngilizce Programları</a>\n        <a class="dr-sub" href="programlar.html#fransizca">Fransızca · YDS · DELF-DALF</a>`;
    return s;
  }).join('\n        ');
  return `<header class="hdr">
  <div class="container hdr-in">
    <a class="brand" href="index.html" aria-label="W Language Academy Anasayfa"><img src="assets/pro/img/logo-pro.png" alt="W Language Academy" width="330" height="258"></a>
    <nav class="nav" aria-label="Ana menü">
        ${links}
    </nav>
    <div class="hdr-actions">
      <a class="kids-btn" href="${kidsHref}" title="W Language for Kids görünümüne geç">
        <img src="assets/pro/img/cat-head.png" alt="" width="40" height="40">
        <span class="kb-txt"><small>W LANGUAGE</small><span class="kb-long">for Kids</span><span class="kb-short">Kids</span></span>
      </a>
      <a class="btn btn-primary btn-sm hdr-cta" href="iletisim.html#on-kayit">Ön Kayıt ${icon('arrow-right')}</a>
      <button class="burger" type="button" aria-label="Menüyü aç" aria-expanded="false" data-open='${icon('menu')}' data-close='${icon('x')}'>${icon('menu')}</button>
    </div>
  </div>
  <div class="drawer">
    <nav aria-label="Mobil menü">
        ${drawerLinks}
        <div class="dr-actions">
          <a class="btn btn-primary" href="iletisim.html#on-kayit">Ön Kayıt</a>
          <a class="btn btn-wa" href="https://wa.me/905444737693" target="_blank" rel="noopener">${icon('whatsapp')} WhatsApp</a>
        </div>
    </nav>
  </div>
</header>`;
}

function footer() {
  return `<footer class="ftr">
  <div class="container">
    <div class="ftr-grid">
      <div>
        <a class="ftr-logo" href="index.html"><img src="assets/pro/img/logo-pro.png" alt="W Language Academy" width="330" height="258" loading="lazy"></a>
        <p class="ftr-slogan" lang="en">We Teach Languages</p>
        <p>2023'ten bu yana Bursa Nilüfer'de Cambridge English hazırlık ve sınav merkezi olarak İngilizce ve Fransızca eğitimi veriyoruz.</p>
        <div class="socials">
          <a href="https://www.instagram.com/wlanguageacademy/" target="_blank" rel="noopener" aria-label="Instagram">${icon('instagram')}</a>
          <a href="https://wa.me/905444737693" target="_blank" rel="noopener" aria-label="WhatsApp">${icon('whatsapp')}</a>
          <a href="mailto:wlanguageacademy@gmail.com" aria-label="E-posta">${icon('mail')}</a>
        </div>
      </div>
      <div>
        <h4>Kurumsal</h4>
        <ul>
          <li><a href="hakkimizda.html">Hakkımızda</a></li>
          <li><a href="nasil-calisiyoruz.html">Nasıl Çalışıyoruz</a></li>
          <li><a href="basarilar.html">Başarılar & Sertifikalar</a></li>
          <li><a href="duyurular.html">Duyurular</a></li>
          <li><a href="deneyim-paylas.html">Deneyiminizi Paylaşın</a></li>
        </ul>
      </div>
      <div>
        <h4>Programlar</h4>
        <ul>
          <li><a href="programlar.html#young-learners">Cambridge Young Learners</a></li>
          <li><a href="programlar.html#teen-exam">Teen & Exam</a></li>
          <li><a href="programlar.html#cambridge">Cambridge Sınavları</a></li>
          <li><a href="programlar.html#fransizca">Genel Fransızca</a></li>
          <li><a href="programlar.html#delf-dalf">DELF-DALF · YDS Fransızca</a></li>
        </ul>
      </div>
      <div>
        <h4>İletişim</h4>
        <a class="fc" href="${MAPS_LINK}" target="_blank" rel="noopener">${icon('map-pin')}<span>${ADDRESS}</span></a>
        <a class="fc" href="tel:+905444737693">${icon('phone')}<span>0544 473 76 93</span></a>
        <a class="fc" href="tel:+905444025079">${icon('phone')}<span>0544 402 50 79</span></a>
        <a class="fc" href="mailto:wlanguageacademy@gmail.com">${icon('mail')}<span>wlanguageacademy@gmail.com</span></a>
      </div>
    </div>
    <div class="ftr-bottom">
      <span>© <span data-year>2026</span> W Language Academy · Tüm hakları saklıdır.</span>
      <span><a href="kids/index.html">W Language for Kids görünümü</a></span>
    </div>
  </div>
</footer>
<div class="float-socials" aria-label="Hızlı sosyal medya ve iletişim">
  <a class="ig-float" href="https://www.instagram.com/wlanguageacademy/" target="_blank" rel="noopener" aria-label="Instagram'da takip edin" title="Instagram'da takip edin">${icon('instagram')}</a>
  <a class="wa-float" href="https://wa.me/905444737693" target="_blank" rel="noopener" aria-label="WhatsApp ile yazın" title="WhatsApp ile yazın">${icon('whatsapp')}</a>
</div>`;
}

/* ---------------- Tekrar kullanılan bloklar ---------------- */
const COUNTDOWN = `<div class="countdown-card" data-countdown>
      <div>
        <span class="cd-label">${icon('hourglass')} SINAV GERİ SAYIMI</span>
        <h2 class="cd-title"><span data-exam-title>Wimble School English — Cambridge Sınavı</span></h2>
        <p class="cd-meta"><span>${icon('calendar')} Sınav: <b data-exam-date>29 Mayıs 2027</b></span><span>${icon('clock')} Son başvuru: <b data-deadline-label>Ocak ayının 3. haftası</b></span></p>
        <span class="cd-deadline" data-deadline>Son başvuru: Ocak ayının 3. haftası</span>
      </div>
      <div class="cd-timer" aria-live="off">
        <div class="cd-unit"><b data-cd="d">–</b><small>GÜN</small></div>
        <div class="cd-unit"><b data-cd="h">–</b><small>SAAT</small></div>
        <div class="cd-unit"><b data-cd="m">–</b><small>DAKİKA</small></div>
        <div class="cd-unit"><b data-cd="s">–</b><small>SANİYE</small></div>
      </div>
      <div class="cd-actions">
        <a class="btn btn-accent" href="iletisim.html#on-kayit">Sınav Başvurusu ${icon('arrow-right')}</a>
        <a class="btn btn-ghost-light" href="duyurular.html#sinav-takvimi">Sınav Takvimi</a>
      </div>
    </div>`;

const MAP = `<div class="map-card">
      <iframe src="${MAP_EMBED}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen title="W Language Academy konumu — Bayraktepe Sk., Nilüfer / Bursa"></iframe>
      <div class="map-pill">
        <div><strong>W Language Academy</strong><small>Bayraktepe Sk. Arslan İş Merkezi No:2 K:5 D:19, Üçevler – Nilüfer / Bursa</small></div>
        <a class="btn btn-primary btn-sm" href="${MAPS_LINK}" target="_blank" rel="noopener">Yol Tarifi ${icon('external')}</a>
      </div>
    </div>`;

const SHARE_BOX = (id, light) => `<div class="share-box${light ? ' light' : ''}">
          <input id="${id}" type="text" readonly value="${SHARE_URL}" aria-label="Deneyim paylaşım linki" onclick="this.select()">
          <button class="btn ${light ? 'btn-primary' : 'btn-light'} btn-sm" type="button" data-copy="${id}">${icon('copy')} Linki Kopyala</button>
        </div>`;

/* ---------------- Sayfa derleme ---------------- */
const GOOGLE_SITE_VERIFICATION = ''; // Google Search Console meta doğrulama kodu geldiğinde buraya yazılır

const ORG_LD_JSON = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': ['EducationalOrganization', 'LocalBusiness'],
  '@id': SITE + '#organization',
  name: 'W Language Academy',
  alternateName: 'W Language Academy Bursa',
  url: SITE,
  logo: SITE + 'assets/pro/img/logo-pro.png',
  image: SITE + 'assets/pro/img/hero-student.jpg',
  description: 'Bursa Nilüfer Bayraktepe Sokak\'ta Cambridge English hazırlık ve sınav merkezi; çocuklar, gençler ve yetişkinler için İngilizce ve Fransızca (YDS · DELF-DALF) dil eğitimi.',
  telephone: '+905444737693',
  email: 'wlanguageacademy@gmail.com',
  foundingDate: '2023',
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Üçevler Mah., Bayraktepe Sk. Arslan İş Merkezi No:2 Kat:5 Daire:19',
    addressLocality: 'Nilüfer',
    addressRegion: 'Bursa',
    postalCode: '16120',
    addressCountry: 'TR'
  },
  geo: {
    '@type': 'GeoCoordinates',
    latitude: 40.211108,
    longitude: 28.9501713
  },
  openingHoursSpecification: [
    { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'], opens: '09:00', closes: '19:30' },
    { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Saturday'], opens: '09:00', closes: '18:30' }
  ],
  sameAs: ['https://www.instagram.com/wlanguageacademy/']
});

function layout(meta, body) {
  const title = meta.title;
  const url = SITE + (meta.file === 'index.html' ? '' : meta.file);
  const verTag = GOOGLE_SITE_VERIFICATION ? `\n  <meta name="google-site-verification" content="${GOOGLE_SITE_VERIFICATION}">` : '';
  const ldTag = meta.noindex ? '' : `\n  <script type="application/ld+json">${ORG_LD_JSON}</script>`;
  return `<!DOCTYPE html>
<html lang="tr" class="no-js">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${meta.desc}">${meta.noindex ? '\n  <meta name="robots" content="noindex, nofollow">' : '\n  <meta name="robots" content="index, follow">'}${verTag}
  <link rel="canonical" href="${url}">
  <link rel="icon" type="image/png" href="assets/pro/img/favicon.png">
  <link rel="apple-touch-icon" href="assets/pro/img/logo-pro.png">
  <meta name="theme-color" content="#5B2A86">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="W Language Academy">
  <meta property="og:locale" content="tr_TR">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${meta.desc}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${SITE}assets/pro/img/${meta.ogImage || 'hero-student.jpg'}">
  <meta name="twitter:card" content="summary_large_image">${ldTag}
  <script>document.documentElement.className=document.documentElement.className.replace('no-js','js');</script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700;1,9..40,400&family=Playfair+Display:ital,wght@1,600;1,700&family=Baloo+2:wght@700;800&display=swap">
  <link rel="stylesheet" href="assets/pro/pro.css?v=3">
  <script src="assets/js/site-config.js?v=3" defer></script>
  <script src="assets/js/countdown.js?v=3" defer></script>
  <script src="assets/js/reviews.js?v=4" defer></script>
  <script src="assets/pro/pro.js?v=3" defer></script>
</head>
<body>
${header(meta.nav, 'kids/' + (meta.kids || meta.file))}
<main id="icerik">
${body}
</main>
${footer()}
</body>
</html>
`;
}

function render(src) {
  return src
    .replace(/\{\{COUNTDOWN\}\}/g, COUNTDOWN)
    .replace(/\{\{MAP\}\}/g, MAP)
    .replace(/\{\{SHARE_BOX:([\w-]+)(:light)?\}\}/g, (m, id, light) => SHARE_BOX(id, !!light))
    .replace(/\{\{SHARE_URL\}\}/g, SHARE_URL)
    .replace(/\{\{ADDRESS\}\}/g, ADDRESS)
    .replace(/\{\{MAPS_LINK\}\}/g, MAPS_LINK)
    .replace(/\[\[i:([\w-]+)(?:\s+([\w-]+))?\]\]/g, (m, n, c) => icon(n, c));
}

const sitemapEntries = [];
const today = new Date().toISOString().slice(0, 10);
const PRIORITY = { 'index.html': '1.0', 'programlar.html': '0.9', 'iletisim.html': '0.9', 'hakkimizda.html': '0.8', 'nasil-calisiyoruz.html': '0.8', 'basarilar.html': '0.8', 'duyurular.html': '0.8', 'deneyim-paylas.html': '0.7' };

for (const f of fs.readdirSync(PAGES).filter(f => f.endsWith('.html'))) {
  const raw = fs.readFileSync(path.join(PAGES, f), 'utf8');
  const m = raw.match(/^<!--(\{[\s\S]*?\})-->\s*/);
  if (!m) throw new Error('Meta eksik: ' + f);
  const meta = JSON.parse(m[1]);
  meta.file = f;
  const html = layout(meta, render(raw.slice(m[0].length)));
  fs.writeFileSync(path.join(ROOT, f), html, 'utf8');
  console.log('built', f, html.length);
  if (!meta.noindex) {
    sitemapEntries.push({
      loc: SITE + (f === 'index.html' ? '' : f),
      priority: PRIORITY[f] || '0.7',
      freq: (f === 'index.html' || f === 'duyurular.html' || f === 'basarilar.html') ? 'weekly' : 'monthly'
    });
  }
}

for (const kf of fs.readdirSync(path.join(ROOT, 'kids')).filter(f => f.endsWith('.html'))) {
  sitemapEntries.push({
    loc: SITE + 'kids/' + (kf === 'index.html' ? '' : kf),
    priority: kf === 'index.html' ? '0.7' : '0.6',
    freq: 'monthly'
  });
}

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  sitemapEntries.map(e => `  <url>\n    <loc>${e.loc}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${e.freq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`).join('\n') +
  `\n</urlset>\n`;
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemapXml, 'utf8');
console.log('built sitemap.xml with', sitemapEntries.length, 'URLs');
