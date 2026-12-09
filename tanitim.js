/* OdyoBOT tanıtım sayfası (index.html, 2026-12-03).
   - Yönetici yazıları: Firestore icerik/metin.tn.* belgeleri (uygulamadaki Yönetim paneli → İçerik'ten düzenlenir).
     Firebase kütüphanesi yüklenmez; Firestore'un REST adresi kullanılır (sayfa hafif kalsın diye). Son okunan
     değişiklikler 'odybot:tanitimMetin' içinde saklanır, sayfa açılır açılmaz uygulanır.
   - Geri bildirim formu: geribildirim/{rastgele} belgesi (giriş gerekmez; alanlar ve sınırlar firestore.rules'ta).
     Aynı cihazdan iki mesaj arası 60 sn; görünmez "tuzak" alanı doluysa (otomatik gönderici) gönderilmez.
   - Kurulum sekmeleri cihaza göre seçilir; tarayıcı destekliyorsa "Şimdi yükle" düğmesi çıkar. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var AYAR = window.ODYOBOT_FIREBASE || {};
  var PROJE = AYAR.projectId || 'odyobot-c7a30';
  var KOK = 'https://firestore.googleapis.com/v1/projects/' + PROJE + '/databases/(default)/documents';
  var ANAHTAR = AYAR.apiKey ? '?key=' + encodeURIComponent(AYAR.apiKey) : '';
  function oku(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function yaz(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* ---------- üst menü: kaydırınca alt çizgi ---------- */
  var ust = $('ust');
  function ustGolge() { ust.classList.toggle('golgeli', window.scrollY > 8); }
  window.addEventListener('scroll', ustGolge, { passive: true }); ustGolge();

  /* ---------- yönetici yazıları ---------- */
  var ozel = {};   // data-k → yazı (yalnızca değiştirilenler)
  function yaziUygula() {
    document.querySelectorAll('[data-k]').forEach(function (el) {
      var k = el.getAttribute('data-k');
      if (!el.hasAttribute('data-ilk')) el.setAttribute('data-ilk', el.textContent);
      var v = Object.prototype.hasOwnProperty.call(ozel, k) ? ozel[k] : el.getAttribute('data-ilk');
      if (el.textContent !== v) el.textContent = v;
    });
    // E-posta bağlantısı yazıyla aynı adrese gitsin
    var ep = $('il-eposta'), adres = (ep.textContent || '').trim();
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(adres)) ep.href = 'mailto:' + adres;
    // Instagram: kullanıcı adı yazılıysa görünür
    var ig = ($('il-instagram-ad').textContent || '').trim().replace(/^@/, '');
    var gecerli = /^[A-Za-z0-9._]{1,30}$/.test(ig);
    $('il-instagram-satir').hidden = !gecerli;
    if (gecerli) { $('il-instagram').href = 'https://www.instagram.com/' + ig + '/'; $('il-instagram').textContent = '@' + ig; }
  }
  try { ozel = JSON.parse(oku('odybot:tanitimMetin') || '{}') || {}; } catch (e) { ozel = {}; }
  yaziUygula();
  if (window.fetch) {
    var ad = 'projects/' + PROJE + '/databases/(default)/documents/icerik/';
    fetch(KOK + ':runQuery' + ANAHTAR, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ structuredQuery: {
        from: [{ collectionId: 'icerik' }],
        where: { compositeFilter: { op: 'AND', filters: [
          { fieldFilter: { field: { fieldPath: '__name__' }, op: 'GREATER_THAN_OR_EQUAL', value: { referenceValue: ad + 'metin.tn.' } } },
          { fieldFilter: { field: { fieldPath: '__name__' }, op: 'LESS_THAN', value: { referenceValue: ad + 'metin.tn.' } } }
        ] } },
        limit: 300
      } })
    }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (satirlar) {
      var yeni = {};
      (satirlar || []).forEach(function (s) {
        var d = s.document; if (!d || !d.name) return;
        var k = d.name.split('/').pop().replace(/^metin\./, '');
        var alan = d.fields && d.fields.alanlar && d.fields.alanlar.mapValue && d.fields.alanlar.mapValue.fields;
        var m = alan && alan.metin && alan.metin.stringValue;
        if (typeof m === 'string') yeni[k] = m;
      });
      ozel = yeni; yaz('odybot:tanitimMetin', JSON.stringify(yeni)); yaziUygula();
    }).catch(function () { /* internet yoksa son kayıtlı yazılar kalır */ });
  }

  /* ---------- kurulum sekmeleri ---------- */
  var sekmeler = document.querySelectorAll('[data-kr]');
  function kurSec(id, odak) {
    sekmeler.forEach(function (b) {
      var acik = b.getAttribute('data-kr') === id;
      b.setAttribute('aria-selected', acik ? 'true' : 'false');
      b.tabIndex = acik ? 0 : -1;
      $('kr-' + b.getAttribute('data-kr')).hidden = !acik;
      if (acik && odak) b.focus();
    });
  }
  sekmeler.forEach(function (b, i) {
    b.addEventListener('click', function () { kurSec(b.getAttribute('data-kr')); });
    b.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var n = (i + (e.key === 'ArrowRight' ? 1 : sekmeler.length - 1)) % sekmeler.length;
      kurSec(sekmeler[n].getAttribute('data-kr'), true);
    });
  });
  var ua = navigator.userAgent || '';
  var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  kurSec(ios ? 'ios' : /Android/.test(ua) ? 'android' : (/Mobi/.test(ua) ? 'android' : 'pc'));

  var bekleyenKurulum = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); bekleyenKurulum = e; $('kur-hemen').hidden = false;
  });
  $('kur-dugme').addEventListener('click', function () {
    if (!bekleyenKurulum) return;
    bekleyenKurulum.prompt();
    bekleyenKurulum.userChoice.then(function () { bekleyenKurulum = null; $('kur-hemen').hidden = true; }, function () {});
  });
  window.addEventListener('appinstalled', function () { $('kur-hemen').hidden = true; });

  /* ---------- görseller sürüklenmez, sağ tık / uzun basma menüsü açılmaz ---------- */
  document.addEventListener('dragstart', function (e) { if (e.target && e.target.tagName === 'IMG') e.preventDefault(); });
  document.addEventListener('contextmenu', function (e) { if (e.target && e.target.tagName === 'IMG') e.preventDefault(); });

  /* ---------- geri bildirim ---------- */
  var form = $('gb-form'), metin = $('gb-metin'), eposta = $('gb-eposta'), durum = $('gb-durum'), gonder = $('gb-gonder');
  function m(id) { return ($(id).textContent || '').trim(); }
  function durumYaz(t, tur) { durum.textContent = t; durum.className = 'durum' + (tur ? ' ' + tur : ''); }
  function sayac() { $('gb-sayac').textContent = metin.value.length + ' / 2000'; }
  metin.addEventListener('input', sayac); sayac();
  function rastgeleId() {
    var h = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', s = '';
    var a = new Uint8Array(20); (window.crypto || window.msCrypto).getRandomValues(a);
    for (var i = 0; i < 20; i++) s += h[a[i] % h.length];
    return s;
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if ($('gb-site').value) { durumYaz(m('gb-m-tamam'), 'tamam'); form.reset(); sayac(); return; }   // tuzak: sessizce geç
    var t = metin.value.trim(), ep = eposta.value.trim();
    var tur = (form.querySelector('input[name="tur"]:checked') || {}).value || 'diger';
    if (t.length < 5) { durumYaz(m('gb-m-kisa'), 'hata'); metin.focus(); return; }
    if (ep && !/^[^@ ]+@[^@ ]+[.][^@ ]+$/.test(ep)) { durumYaz(m('gb-m-eposta'), 'hata'); eposta.focus(); return; }
    var son = +oku('odybot:gbSon') || 0;
    if (Date.now() - son < 60000) { durumYaz(m('gb-m-bekle'), 'hata'); return; }
    var alanlar = { tur: { stringValue: tur }, metin: { stringValue: t.slice(0, 2000) }, okundu: { booleanValue: false } };
    if (ep) alanlar.eposta = { stringValue: ep.slice(0, 120) };
    gonder.disabled = true; durumYaz(m('gb-m-gonderiliyor'));
    fetch(KOK + ':commit' + ANAHTAR, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ writes: [{
        update: { name: 'projects/' + PROJE + '/databases/(default)/documents/geribildirim/' + rastgeleId(), fields: alanlar },
        currentDocument: { exists: false },
        updateTransforms: [{ fieldPath: 'olusturma', setToServerValue: 'REQUEST_TIME' }]
      }] })
    }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      yaz('odybot:gbSon', String(Date.now()));
      form.reset(); sayac(); durumYaz(m('gb-m-tamam'), 'tamam');
    }).catch(function () { durumYaz(m('gb-m-hata'), 'hata'); }).then(function () { gonder.disabled = false; });
  });

  /* ---------- Ana sayfanın tamamı: telefonun içinde yavaşça kayar (2026-12-09) ----------
     Hareket azaltma açıksa kaymaz (elle kaydırılır). Görünür olduğunda başlar; dokunma, tekerlek ya da klavyeyle durur.
     Sona gelince kısa bekleyip başa döner. */
  (function () {
    var ek = document.getElementById('kayan-ekran');
    if (!ek || !window.requestAnimationFrame) return;
    var azalt = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (azalt) return;
    var durdu = false, gorunur = false, son = 0, bekle = 1200, konum = 0, HIZ = 0.045; // piksel / ms
    function dur() { durdu = true; }
    ['pointerdown', 'wheel', 'touchstart', 'keydown'].forEach(function (o) { ek.addEventListener(o, dur, { passive: true }); });
    function adim(t) {
      if (durdu) return;
      var dt = son ? Math.min(t - son, 50) : 0; son = t;
      if (gorunur) {
        var en = ek.scrollHeight - ek.clientHeight;
        if (bekle > 0) bekle -= dt;
        else if (konum >= en) { konum = 0; ek.scrollTop = 0; bekle = 1800; }
        else { konum = Math.min(en, konum + dt * HIZ); ek.scrollTop = konum; if (konum >= en) bekle = 2200; }
      }
      requestAnimationFrame(adim);
    }
    if ('IntersectionObserver' in window) new IntersectionObserver(function (g) { gorunur = g[0].isIntersecting; }, { threshold: 0.3 }).observe(ek);
    else gorunur = true;
    requestAnimationFrame(adim);
  })();

  /* ---------- servis çalışanı: tanıtım sayfası ve uygulama internetsiz de açılsın ---------- */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
