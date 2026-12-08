/**
 * ============================================================================
 * W LANGUAGE ACADEMY — E-POSTA ONAYLI DENEYİM / YORUM YAYINLAMA SERVİSİ
 * ============================================================================
 * Bu kod wlanguageacademy@gmail.com Google hesabında ücretsiz çalışır:
 *  1) Sitedeki "Deneyimimi Gönder" formundan gelen yorumu Google E-Tablo'ya kaydeder.
 *  2) wlanguageacademy@gmail.com adresine "✅ Onayla ve Sitede Yayınla" butonlu mail atar.
 *  3) Maildeki "Onayla" butonuna tıklandığı anda yorum wlanguageacademy.com'da yayınlanır!
 *
 * KURULUM (Sadece 1 kez, ~60 saniye):
 *  1. wlanguageacademy@gmail.com hesabıyla https://script.google.com adresini açın.
 *  2. "Yeni Proje" butonuna tıklayın, içindeki kodu silip bu dosyanın tamamını yapıştırın.
 *  3. Üst menüden işlev olarak "kurulumTesti" seçip "Çalıştır"a basın ve izinleri onaylayın.
 *  4. Sağ üstten "Dağıt" (Deploy) -> "Yeni dağıtım" (New deployment) seçin:
 *     - Tür: "Web uygulaması" (Web app)
 *     - Şunun olarak çalıştır (Execute as): "Ben (wlanguageacademy@gmail.com)"
 *     - Erişimi olanlar (Who has access): "Herkes" (Anyone)
 *     - "Dağıt" butonuna basın ve verilen ".../exec" Web Uygulaması URL'sini kopyalayın.
 *  5. Kopyaladığınız URL'yi assets/js/site-config.js içindeki reviewsApiUrl alanına yapıştırın.
 * ============================================================================
 */

var ADMIN_EMAIL = 'wlanguageacademy@gmail.com';
var SITE_URL = 'https://wlanguageacademy.com';

function getSheet_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('REVIEWS_SHEET_ID');
  var ss = null;
  if (id) {
    try { ss = SpreadsheetApp.openById(id); } catch (err) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create('W Language Academy — Deneyim Onay Paneli');
    props.setProperty('REVIEWS_SHEET_ID', ss.getId());
  }
  var sh = ss.getSheets()[0];
  if (sh.getLastRow() === 0) {
    sh.appendRow(['ID', 'Tarih', 'Durum', 'Ad Soyad', 'Baş Harfler', 'Avatar', 'Katılımcı', 'Program', 'Puan', 'Yorum', 'Token']);
    sh.getRange(1, 1, 1, 11).setFontWeight('bold').setBackground('#5B2A86').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
  }
  return sh;
}

function toInitials_(name) {
  var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return { display: 'W. A.', avatar: 'WA' };
  var letters = parts.slice(0, 3).map(function (p) {
    return p.charAt(0).toLocaleUpperCase('tr-TR');
  });
  return {
    display: letters.join('. ') + '.',
    avatar: (letters[0] + (letters[letters.length - 1] || '')).slice(0, 2)
  };
}

function esc_(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function jsonOut_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function htmlPage_(title, badgeColor, heading, bodyHtml) {
  var html = '<!doctype html><html lang="tr"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + esc_(title) + '</title>' +
    '<style>body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#F6F3FC;color:#1D1430;display:grid;place-items:center;min-height:100vh;padding:20px}' +
    '.box{max-width:540px;width:100%;background:#fff;border-radius:22px;padding:32px 28px;box-shadow:0 18px 45px -15px rgba(58,21,97,.22);border:1px solid #ECE7F4;text-align:center}' +
    '.pill{display:inline-block;padding:6px 14px;border-radius:999px;font-weight:700;font-size:13px;color:#fff;background:' + badgeColor + ';margin-bottom:14px}' +
    'h1{font-size:24px;margin:0 0 12px}p{color:#5A5370;line-height:1.6;margin:0 0 18px}' +
    '.quote{background:#F8F6FC;border-left:4px solid #5B2A86;padding:14px 16px;border-radius:12px;text-align:left;margin:18px 0;font-size:15px;color:#2E2740}' +
    '.btns{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:20px}' +
    'a.btn{text-decoration:none;padding:12px 20px;border-radius:12px;font-weight:700;font-size:14px;display:inline-block}' +
    '.pri{background:#5B2A86;color:#fff}.sec{background:#F1EAFA;color:#5B2A86}</style></head>' +
    '<body><div class="box">' + bodyHtml + '</div></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle(title);
}

/**
 * Sitedeki formdan yeni deneyim geldiğinde çalışır (POST)
 */
function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var data = JSON.parse(raw);
    if (data._honey) return jsonOut_({ ok: true });

    var fullName = String(data.name || data.ad_soyad || '').trim().slice(0, 120);
    var role = String(data.role || data.katilimci || 'Veli').trim().slice(0, 60);
    var program = String(data.program || '').trim().slice(0, 140);
    var comment = String(data.comment || data.yorum || '').trim().slice(0, 2000);
    var starsNum = parseInt(String(data.stars || data.puan || '5'), 10);
    if (isNaN(starsNum) || starsNum < 1 || starsNum > 5) starsNum = 5;

    if (!fullName || !comment) {
      return jsonOut_({ ok: false, error: 'Ad soyad ve yorum alanları zorunludur.' });
    }

    var sh = getSheet_();
    var id = 'RV-' + new Date().getTime() + '-' + Math.floor(100 + Math.random() * 900);
    var token = Utilities.getUuid().replace(/-/g, '');
    var init = toInitials_(fullName);
    var nowStr = Utilities.formatDate(new Date(), 'Europe/Istanbul', 'dd.MM.yyyy HH:mm');

    sh.appendRow([id, nowStr, 'BEKLIYOR', fullName, init.display, init.avatar, role, program, starsNum, comment, token]);

    var webAppUrl = ScriptApp.getService().getUrl();
    var approveUrl = webAppUrl + '?action=approve&id=' + encodeURIComponent(id) + '&token=' + encodeURIComponent(token);
    var rejectUrl = webAppUrl + '?action=reject&id=' + encodeURIComponent(id) + '&token=' + encodeURIComponent(token);
    var starStr = '★★★★★'.slice(0, starsNum) + '☆☆☆☆☆'.slice(0, 5 - starsNum);

    var emailHtml =
      '<div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #E8E2F4;border-radius:18px;overflow:hidden">' +
        '<div style="background:linear-gradient(120deg,#3A1561,#5B2A86);color:#fff;padding:24px 28px">' +
          '<div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#FFD9B3;font-weight:700">W Language Academy · Yeni Deneyim Onayı</div>' +
          '<h2 style="margin:6px 0 0;font-size:21px;color:#fff">Siteden Yeni Bir Görüş Gönderildi</h2>' +
        '</div>' +
        '<div style="padding:26px 28px;color:#2B2340">' +
          '<table style="width:100%;border-collapse:collapse;font-size:14.5px;margin-bottom:18px">' +
            '<tr><td style="padding:7px 0;color:#7A7391;width:150px">Gönderen:</td><td style="padding:7px 0;font-weight:700">' + esc_(fullName) + ' <span style="color:#5B2A86">(Sitede: ' + esc_(init.display) + ')</span></td></tr>' +
            '<tr><td style="padding:7px 0;color:#7A7391">Katılımcı / Program:</td><td style="padding:7px 0;font-weight:600">' + esc_(role) + (program ? ' · ' + esc_(program) : '') + '</td></tr>' +
            '<tr><td style="padding:7px 0;color:#7A7391">Puan:</td><td style="padding:7px 0;color:#F28C28;font-size:17px">' + starStr + ' (' + starsNum + '/5)</td></tr>' +
            '<tr><td style="padding:7px 0;color:#7A7391">Tarih:</td><td style="padding:7px 0">' + esc_(nowStr) + '</td></tr>' +
          '</table>' +
          '<div style="background:#F8F6FC;border-left:4px solid #F28C28;padding:16px 18px;border-radius:10px;font-size:15.5px;line-height:1.65;margin-bottom:24px">“' + esc_(comment) + '”</div>' +
          '<div style="text-align:center;margin:26px 0 14px">' +
            '<a href="' + approveUrl + '" style="display:inline-block;background:#1E8C68;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 26px;border-radius:12px;margin:4px">✅ Onayla ve Sitede Yayınla</a> ' +
            '<a href="' + rejectUrl + '" style="display:inline-block;background:#FCE8EC;color:#B42343;text-decoration:none;font-weight:700;font-size:14px;padding:14px 20px;border-radius:12px;margin:4px">❌ Reddet</a>' +
          '</div>' +
          '<p style="font-size:12.5px;color:#8A83A0;text-align:center;margin:16px 0 0">Onayla butonuna bastığınız anda yorum <b>wlanguageacademy.com</b> üzerinde otomatik olarak yayına girer.<br>' +
          '<a href="' + sh.getParent().getUrl() + '" style="color:#5B2A86">Tüm yorumları Google E-Tablo panelinde görüntüle</a></p>' +
        '</div>' +
      '</div>';

    MailApp.sendEmail({
      to: ADMIN_EMAIL,
      subject: '⏳ [Onay Bekliyor] Yeni Deneyim: ' + fullName + (program ? ' (' + program + ')' : ''),
      htmlBody: emailHtml
    });

    return jsonOut_({ ok: true, id: id });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/**
 * 1) ?action=list -> Onaylanmış yorumları siteye JSON olarak döner
 * 2) ?action=approve&id=...&token=... -> E-postadaki onay butonunu işler
 * 3) ?action=reject&id=...&token=...  -> E-postadaki ret / kaldırma butonunu işler
 */
function doGet(e) {
  var p = (e && e.parameter) ? e.parameter : {};
  var action = p.action || 'list';
  var sh = getSheet_();
  var rows = sh.getDataRange().getValues();

  if (action === 'approve' || action === 'reject') {
    var targetId = String(p.id || '');
    var token = String(p.token || '');
    for (var i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === targetId && String(rows[i][10]) === token && token.length > 10) {
        var newStatus = (action === 'approve') ? 'ONAYLANDI' : 'REDDEDILDI';
        sh.getRange(i + 1, 3).setValue(newStatus);
        var webAppUrl = ScriptApp.getService().getUrl();
        var toggleUrl = webAppUrl + '?action=' + (action === 'approve' ? 'reject' : 'approve') +
          '&id=' + encodeURIComponent(targetId) + '&token=' + encodeURIComponent(token);

        if (action === 'approve') {
          return htmlPage_(
            'Yorum Onaylandı — W Language Academy',
            '#1E8C68',
            'Yorum Yayına Alındı!',
            '<span class="pill">✅ YAYINDA</span>' +
            '<h1>Deneyim Yorumu Onaylandı!</h1>' +
            '<p><b>' + esc_(rows[i][4]) + '</b> (' + esc_(rows[i][6]) + (rows[i][7] ? ' · ' + esc_(rows[i][7]) : '') + ') yorumu artık <b>wlanguageacademy.com</b> üzerinde yayında.</p>' +
            '<div class="quote">“' + esc_(rows[i][9]) + '”</div>' +
            '<div class="btns">' +
              '<a class="btn pri" href="' + SITE_URL + '/basarilar.html">Sitede Görüntüle</a>' +
              '<a class="btn sec" href="' + toggleUrl + '">Yayından Kaldır</a>' +
            '</div>'
          );
        } else {
          return htmlPage_(
            'Yorum Gizlendi — W Language Academy',
            '#C23D5E',
            'Yorum Reddedildi / Gizlendi',
            '<span class="pill">GİZLENDİ</span>' +
            '<h1>Yorum Sitede Yayınlanmayacak</h1>' +
            '<p>Bu yorum reddedildi veya yayından kaldırıldı. Yanlışlıkla bastıysanız aşağıdan tekrar onaylayabilirsiniz.</p>' +
            '<div class="btns">' +
              '<a class="btn pri" href="' + toggleUrl + '">Tekrar Onayla ve Yayınla</a>' +
              '<a class="btn sec" href="' + SITE_URL + '">Ana Sayfaya Dön</a>' +
            '</div>'
          );
        }
      }
    }
    return htmlPage_('Geçersiz Bağlantı', '#C23D5E', 'Bağlantı Bulunamadı',
      '<span class="pill">HATA</span><h1>Geçersiz veya Süresi Dolmuş Bağlantı</h1><p>Yorum kaydı bulunamadı.</p>');
  }

  // Varsayılan: Onaylanmış yorumları listele (en yeni en üstte)
  var approved = [];
  for (var r = rows.length - 1; r >= 1; r--) {
    if (String(rows[r][2]).toUpperCase() === 'ONAYLANDI') {
      approved.push({
        id: String(rows[r][0]),
        date: String(rows[r][1]),
        initials: String(rows[r][4] || 'W. A.'),
        avatar: String(rows[r][5] || 'WA'),
        role: String(rows[r][6] || 'Veli'),
        program: String(rows[r][7] || ''),
        stars: Number(rows[r][8]) || 5,
        comment: String(rows[r][9] || '')
      });
    }
  }
  return jsonOut_({ ok: true, reviews: approved });
}

/**
 * Kurulum sırasında 1 kez çalıştırıp Gmail & E-Tablo izinlerini onaylamak içindir.
 */
function kurulumTesti() {
  var sh = getSheet_();
  MailApp.sendEmail({
    to: ADMIN_EMAIL,
    subject: '✅ W Language Academy — Deneyim Onay Sistemi Hazır!',
    htmlBody: '<p>Merhaba,</p><p>W Language Academy deneyim onay sistemi başarıyla kuruldu.</p>' +
      '<p>Yorum yönetim tablonuz: <a href="' + sh.getParent().getUrl() + '">Google E-Tablo\'yu Aç</a></p>' +
      '<p>Şimdi sağ üstten <b>Dağıt → Yeni dağıtım → Web uygulaması (Erişim: Herkes)</b> adımıyla oluşan URL\'yi site ayarlarına ekleyebilirsiniz.</p>'
  });
  Logger.log('Kurulum tamam! Tablo URL: ' + sh.getParent().getUrl());
}
