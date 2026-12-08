/* Reklamlar (2026-12-04, proje sahibinin kararı: "onaylı reklam"; 2026-12-08: birimler Yönetim panelinden).
   - Yayıncı kimliği gelir-ayar.js'te. Açık/kapalı ve 4 reklam biriminin numarası Firestore ayar/reklam
     { acik: bool, slotlar: { ana, not, kutuphane, tanitim }, guncelleme } belgesinde (herkes okur, yalnızca yönetici yazar;
     kural ayar/{id} ile zaten var). Firebase kütüphanesi gerekmez: REST ile okunur (tanıtım sayfasında Firebase yok).
     Son okunan ayar cihazda 'odybot:reklamAyar' içinde tutulur, sayfa açılır açılmaz uygulanır.
   - Google'ın reklam betiği YALNIZCA kullanıcı "Kabul et" derse yüklenir (KVKK açık rıza). Reddederse hiç yüklenmez.
   - Reklam alanları yalnızca Ana sayfa, ders notu sayfası, Kütüphane ve tanıtım sayfasında var. Vakalarım ve OdyoBOT'ta reklam ALANI YOKTUR;
     bu kural HTML'de alan konmayarak sağlanır (yeni alan eklerken bu iki bölüme koyma).
   - Tercih yalnızca bu cihazda: localStorage 'odybot:reklamOnay' = 'evet' | 'hayir'. Ayarlar → Reklam çerezleri'nden değiştirilir;
     "evet"ten "hayır"a geçince sayfa yenilenir (yüklenmiş betik başka türlü kaldırılamaz).
   - İnternet yoksa betik yüklenemez; alanlar gizli kalır. Doldurulamayan alan (unfilled) CSS ile gizlenir.
   - Yönetim paneli kartı (#yp-rk, yalnızca uygulama.html): anahtar + 4 kutu. Kutuya yalnızca numara ya da AdSense'in verdiği
     kodun tamamı yapıştırılabilir; numara (data-ad-slot) koddan ayıklanır. */
(function () {
  'use strict';
  var A = window.ODYOBOT_REKLAM || {}, ID = String(A.istemci || '').trim();
  var KIMLIK_GECERLI = /^ca-pub-\d{10,20}$/.test(ID);
  var YERLER = ['ana', 'not', 'kutuphane', 'tanitim'];
  var FB = window.ODYOBOT_FIREBASE || {};
  var BELGE = 'https://firestore.googleapis.com/v1/projects/' + (FB.projectId || 'odyobot-c7a30') + '/databases/(default)/documents/ayar/reklam' +
    (FB.apiKey ? '?key=' + encodeURIComponent(FB.apiKey) : '');
  var ANAHTAR = 'odybot:reklamOnay', AYAR_ANAHTAR = 'odybot:reklamAyar';
  var durum = 'kapali';   // kapali | yukleniyor | hazir | hata (betiğin durumu)
  var ayar = { acik: false, slotlar: {} }, etkin = false;
  function oku(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function yaz(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function $(id) { return document.getElementById(id); }
  function slotGecerli(s) { return /^\d{5,20}$/.test(String(s || '').trim()); }
  function temizAyar(v) {
    var o = { acik: !!(v && v.acik), slotlar: {} };
    YERLER.forEach(function (y) { var s = v && v.slotlar && v.slotlar[y]; o.slotlar[y] = slotGecerli(s) ? String(s).trim() : ''; });
    return o;
  }
  function slot(y) { return ayar.slotlar[y] || String((A.slotlar || {})[y] || '').trim(); }

  function gorunurBolum(el) {
    var s = el.closest('section[data-tab]');   // uygulama: yalnızca açık sekmedeki alan doldurulur (gizli alanın genişliği 0 olur)
    return !s || !s.hidden;
  }
  function doldur() {
    if (durum !== 'hazir' || !etkin) return;
    [].forEach.call(document.querySelectorAll('.reklam-alan[data-reklam]'), function (el) {
      if (el.getAttribute('data-dolu')) return;
      var s = slot(el.getAttribute('data-reklam'));
      if (!slotGecerli(s) || !gorunurBolum(el)) return;
      el.hidden = false; el.setAttribute('data-dolu', '1');
      var ins = document.createElement('ins');
      ins.className = 'adsbygoogle';
      ins.style.display = 'block';
      ins.setAttribute('data-ad-client', ID);
      ins.setAttribute('data-ad-slot', s);
      ins.setAttribute('data-ad-format', 'auto');
      ins.setAttribute('data-full-width-responsive', 'true');
      el.appendChild(ins);
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
    });
  }
  function yukle() {
    if (durum !== 'kapali') return;
    durum = 'yukleniyor';
    var s = document.createElement('script');
    s.async = true; s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(ID);
    s.onload = function () { durum = 'hazir'; doldur(); };
    s.onerror = function () { durum = 'hata'; };
    document.head.appendChild(s);
  }

  /* ---------- onay penceresi ---------- */
  function yasalda() { return /^#yasal/.test(location.hash || ''); }
  function pencere(goster) { var p = $('cerez-onay'); if (p) p.hidden = !goster; }
  function karar(v) {
    var onceki = oku(ANAHTAR);
    yaz(ANAHTAR, v); pencere(false); ayarCiz();
    if (v === 'evet') yukle();
    else if (onceki === 'evet' && durum !== 'kapali') location.reload();
  }
  function ayarCiz() {
    var g = $('ayar-reklam'); if (!g) return;
    g.hidden = !etkin;
    var d = $('ayar-reklam-durum'), k = oku(ANAHTAR);
    if (d) d.textContent = (document.querySelector('#ayar-reklam [data-rd="' + (k || 'yok') + '"]') || {}).textContent || '';
  }

  /* ---------- ayarı uygula (açılış, sunucudan yeni ayar, panelden kayıt) ---------- */
  function uygula() {
    var birim = YERLER.some(function (y) { return slotGecerli(slot(y)); });
    var yeni = KIMLIK_GECERLI && ayar.acik && birim;
    etkin = yeni;
    document.documentElement.classList.toggle('reklam-var', etkin);   // gizlilik/KVKK metinlerindeki reklam paragrafları
    ayarCiz();
    if (!etkin) {   // kapatıldı: alanlar ve pencere gizlenir (yüklenmiş betik sayfa yenilenince gider)
      pencere(false);
      [].forEach.call(document.querySelectorAll('.reklam-alan[data-reklam]'), function (el) { el.hidden = true; });
      return;
    }
    var k = oku(ANAHTAR);
    if (k === 'evet') { yukle(); doldur(); }
    else if (!k) pencere(!yasalda());
  }
  function sunucudanOku() {
    if (!KIMLIK_GECERLI || !window.fetch) return;
    fetch(BELGE, { cache: 'no-store' }).then(function (r) {
      if (r.status === 404) return { acik: false, slotlar: {} };
      if (!r.ok) throw new Error(r.status);
      return r.json().then(function (j) {
        var f = j.fields || {}, sl = ((f.slotlar || {}).mapValue || {}).fields || {}, o = { acik: !!(f.acik && f.acik.booleanValue), slotlar: {} };
        YERLER.forEach(function (y) { o.slotlar[y] = sl[y] && sl[y].stringValue || ''; });
        return o;
      });
    }).then(function (o) {
      o = temizAyar(o);
      var eski = JSON.stringify(ayar);
      ayar = o; yaz(AYAR_ANAHTAR, JSON.stringify(o));
      if (JSON.stringify(o) !== eski) { uygula(); panelDoldur(); }
    }).catch(function () {});   // internet yoksa son bilinen ayar geçerli
  }

  /* ---------- Yönetim paneli kartı (yalnızca yönetici görür; panel zaten yalnızca yöneticiye açılır) ---------- */
  function slotAyikla(metin) {
    var t = String(metin || '').trim();
    if (!t) return { slot: '' };
    var istemci = t.match(/data-ad-client\s*=\s*["']?(ca-pub-\d+)/i) || t.match(/client=(ca-pub-\d+)/i);
    if (istemci && istemci[1] !== ID) return { hata: 'Bu kod başka bir yayıncı kimliğine ait (' + istemci[1] + ').' };
    var m = t.match(/data-ad-slot\s*=\s*["']?(\d{5,20})/i);
    if (m) return { slot: m[1] };
    if (/^\d{5,20}$/.test(t.replace(/\s+/g, ''))) return { slot: t.replace(/\s+/g, '') };
    return { hata: 'Reklam birimi numarası bulunamadı. Yalnızca rakamlardan oluşan numarayı ya da AdSense\'in verdiği kodun tamamını yapıştır.' };
  }
  function panelDoldur() {
    var k = $('yp-rk'); if (!k) return;
    if (k.contains(document.activeElement) && document.activeElement.tagName === 'TEXTAREA') return;   // yazarken silinmesin
    $('rk-acik').checked = ayar.acik;
    YERLER.forEach(function (y) { var a = $('rk-' + y); if (a) a.value = ayar.slotlar[y] || ''; });
    panelDurum();
  }
  function panelDurum() {
    var d = $('rk-durum'); if (!d) return;
    var n = YERLER.filter(function (y) { return slotGecerli(ayar.slotlar[y]); }).length;
    d.textContent = !ayar.acik ? 'Durum: KAPALI. Kimse reklam görmez, onay penceresi çıkmaz.'
      : n ? 'Durum: AÇIK. ' + n + ' yerde reklam gösterilir (yalnızca reklam çerezlerine izin verenlere).'
        : 'Durum: anahtar açık ama hiç reklam birimi girilmedi; reklam gösterilmez.';
  }
  function panelKur() {
    var k = $('yp-rk'); if (!k) return;
    $('rk-kimlik').textContent = ID || '(yok)';
    panelDoldur();
    $('rk-kaydet').addEventListener('click', function () {
      var msg = $('rk-msg'), yeni = { acik: $('rk-acik').checked, slotlar: {} }, hata = '';
      YERLER.forEach(function (y) {
        var a = $('rk-' + y), r = slotAyikla(a.value);
        if (r.hata && !hata) hata = (a.getAttribute('data-ad') || y) + ': ' + r.hata;
        yeni.slotlar[y] = r.slot || '';
      });
      if (hata) { msg.textContent = hata; msg.className = 'msg err'; return; }
      var db = (window.OdyoUI || {}).db;
      if (!db) { msg.textContent = 'Veritabanına bağlanılamadı. İnternet bağlantını kontrol et.'; msg.className = 'msg err'; return; }
      var b = $('rk-kaydet'); b.disabled = true;
      db.collection('ayar').doc('reklam').set({ acik: yeni.acik, slotlar: yeni.slotlar, guncelleme: Date.now() }).then(function () {
        b.disabled = false;
        ayar = temizAyar(yeni); yaz(AYAR_ANAHTAR, JSON.stringify(ayar));
        YERLER.forEach(function (y) { $('rk-' + y).value = ayar.slotlar[y]; });
        msg.textContent = 'Kaydedildi. Herkese birkaç dakika içinde yansır.'; msg.className = 'msg ok';
        panelDurum(); uygula();
      }, function (e) {
        b.disabled = false;
        msg.textContent = 'Kaydedilemedi' + (e && e.code === 'permission-denied' ? ' (yetki yok).' : '.'); msg.className = 'msg err';
      });
    });
    $('rk-acik').addEventListener('change', function () { $('rk-msg').textContent = 'Değişikliğin geçerli olması için Kaydet\'e bas.'; $('rk-msg').className = 'msg'; });
  }

  window.OdyoReklam = { acik: function () { return etkin; }, tercih: function () { return oku(ANAHTAR); }, tercihiDegistir: function () { if (etkin) pencere(true); } };

  var kabul = $('cerez-kabul'), red = $('cerez-red'), degis = $('ayar-reklam-degis');
  if (kabul) kabul.addEventListener('click', function () { karar('evet'); });
  if (red) red.addEventListener('click', function () { karar('hayir'); });
  if (degis) degis.addEventListener('click', function () { pencere(true); });
  try { var c = JSON.parse(oku(AYAR_ANAHTAR) || 'null'); if (c) ayar = temizAyar(c); } catch (e) {}
  uygula();
  panelKur();
  sunucudanOku();
  // Yasal metni okurken pencere metnin üstünü kapatmasın; karar verilmediyse başka sayfaya geçince yeniden çıkar.
  window.addEventListener('hashchange', function () {
    if (!etkin) return;
    setTimeout(doldur, 60);
    if (!oku(ANAHTAR)) pencere(!yasalda());
    if (/^#yonetim\/ayarlar/.test(location.hash)) sunucudanOku();
  });
})();
