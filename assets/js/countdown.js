/* Sınav geri sayım sayacı — profesyonel ve kids görünümünde ortak kullanılır.
   Kullanım:
   <div data-countdown> ... <b data-cd="d"></b> <b data-cd="h"></b> <b data-cd="m"></b> <b data-cd="s"></b> ...
   <span data-deadline></span>  (son başvuru durumu)
   <span data-exam-title></span> <span data-exam-date></span> <span data-deadline-label></span> */
(function () {
  var cfg = (window.W_CONFIG && window.W_CONFIG.exam) || {};
  if (!cfg.date) return;
  var examAt = new Date(cfg.date).getTime();
  var deadlineAt = cfg.deadline ? new Date(cfg.deadline).getTime() : null;

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function fill(sel, text) {
    var els = document.querySelectorAll(sel);
    for (var i = 0; i < els.length; i++) els[i].textContent = text;
  }

  function tick() {
    var now = Date.now();
    var diff = Math.max(0, examAt - now);
    var d = Math.floor(diff / 86400000);
    var h = Math.floor((diff % 86400000) / 3600000);
    var m = Math.floor((diff % 3600000) / 60000);
    var s = Math.floor((diff % 60000) / 1000);
    fill('[data-cd="d"]', d);
    fill('[data-cd="h"]', pad(h));
    fill('[data-cd="m"]', pad(m));
    fill('[data-cd="s"]', pad(s));

    var dl = document.querySelectorAll('[data-deadline]');
    for (var i = 0; i < dl.length; i++) {
      var el = dl[i];
      if (!deadlineAt) { el.style.display = 'none'; continue; }
      var left = deadlineAt - now;
      if (left > 0) {
        var days = Math.ceil(left / 86400000);
        el.textContent = 'Son başvuruya ' + days + ' gün kaldı · ' + (cfg.deadlineLabel || '');
        el.classList.remove('is-closed');
      } else {
        el.textContent = 'Başvurular kapandı · Bir sonraki dönem için ön kayıt alıyoruz';
        el.classList.add('is-closed');
      }
    }
    if (diff === 0) {
      fill('[data-cd-status]', 'Sınav günü geldi — tüm öğrencilerimize başarılar!');
    }
  }

  function init() {
    if (window.W_CONFIG && window.W_CONFIG.sloganFont) {
      document.documentElement.style.setProperty('--font-slogan', window.W_CONFIG.sloganFont);
    }
    fill('[data-exam-title]', cfg.title || '');
    fill('[data-exam-date]', cfg.dateLabel || '');
    fill('[data-deadline-label]', cfg.deadlineLabel || '');
    tick();
    setInterval(tick, 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
