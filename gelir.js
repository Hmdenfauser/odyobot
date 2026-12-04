/* Reklamlar (2026-12-04, proje sahibinin kararı: "onaylı reklam").
   - gelir-ayar.js'te yayıncı kimliği yoksa hiçbir şey yapmaz.
   - Google'ın reklam betiği YALNIZCA kullanıcı "Kabul et" derse yüklenir (KVKK açık rıza). Reddederse hiç yüklenmez, reklam alanı görünmez.
   - Reklam alanları yalnızca Ana sayfa, ders notu sayfası, Kütüphane ve tanıtım sayfasında var. Vakalarım ve OdyoBOT'ta reklam ALANI YOKTUR;
     bu kural HTML'de alan konmayarak sağlanır (yeni alan eklerken bu iki bölüme koyma).
   - Tercih yalnızca bu cihazda: localStorage 'odybot:reklamOnay' = 'evet' | 'hayir'. Ayarlar → Reklam çerezleri'nden değiştirilir;
     "evet"ten "hayır"a geçince sayfa yenilenir (yüklenmiş betik başka türlü kaldırılamaz).
   - İnternet yoksa betik yüklenemez; alanlar gizli kalır. Doldurulamayan alan (unfilled) CSS ile gizlenir. */
(function () {
  'use strict';
  var A = window.ODYOBOT_REKLAM || {}, ID = String(A.istemci || '').trim(), SLOT = A.slotlar || {};
  var acik = /^ca-pub-\d{10,20}$/.test(ID);
  var ANAHTAR = 'odybot:reklamOnay', durum = 'kapali';   // kapali | yukleniyor | hazir | hata
  function oku() { try { return localStorage.getItem(ANAHTAR) || ''; } catch (e) { return ''; } }
  function yaz(v) { try { localStorage.setItem(ANAHTAR, v); } catch (e) {} }
  function $(id) { return document.getElementById(id); }

  function gorunurBolum(el) {
    var s = el.closest('section[data-tab]');   // uygulama: yalnızca açık sekmedeki alan doldurulur (gizli alanın genişliği 0 olur)
    return !s || !s.hidden;
  }
  function doldur() {
    if (durum !== 'hazir') return;
    [].forEach.call(document.querySelectorAll('.reklam-alan[data-reklam]'), function (el) {
      if (el.getAttribute('data-dolu')) return;
      var slot = String(SLOT[el.getAttribute('data-reklam')] || '').trim();
      if (!/^\d{5,20}$/.test(slot) || !gorunurBolum(el)) return;
      el.hidden = false; el.setAttribute('data-dolu', '1');
      var ins = document.createElement('ins');
      ins.className = 'adsbygoogle';
      ins.style.display = 'block';
      ins.setAttribute('data-ad-client', ID);
      ins.setAttribute('data-ad-slot', slot);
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

  // Onay penceresi
  function pencere(goster) { var p = $('cerez-onay'); if (p) p.hidden = !goster; }
  function karar(v) {
    var onceki = oku();
    yaz(v); pencere(false); ayarCiz();
    if (v === 'evet') yukle();
    else if (onceki === 'evet' && durum !== 'kapali') location.reload();
  }
  function ayarCiz() {
    var g = $('ayar-reklam'); if (!g) return;
    g.hidden = false;
    var d = $('ayar-reklam-durum'), k = oku();
    if (d) d.textContent = (document.querySelector('#ayar-reklam [data-rd="' + (k || 'yok') + '"]') || {}).textContent || '';
  }

  window.OdyoReklam = { acik: acik, tercih: oku, tercihiDegistir: function () { pencere(true); } };
  if (!acik) return;

  document.documentElement.classList.add('reklam-var');   // gizlilik/KVKK metinlerindeki reklam paragraflarını gösterir
  var kabul = $('cerez-kabul'), red = $('cerez-red'), degis = $('ayar-reklam-degis');
  if (kabul) kabul.addEventListener('click', function () { karar('evet'); });
  if (red) red.addEventListener('click', function () { karar('hayir'); });
  if (degis) degis.addEventListener('click', function () { pencere(true); });
  ayarCiz();
  var k = oku();
  if (k === 'evet') yukle();
  else if (!k) pencere(true);
  // Yasal metni okurken pencere metnin üstünü kapatmasın; karar verilmediyse başka sayfaya geçince yeniden çıkar.
  function yasalda() { return /^#yasal/.test(location.hash || ''); }
  if (!k && yasalda()) pencere(false);
  window.addEventListener('hashchange', function () { setTimeout(doldur, 60); if (!oku()) pencere(!yasalda()); });
})();
