/* Vakalarımı hesabımla eşitle (2026-12-05, proje sahibinin isteği).
   Vakalarım'daki anahtar açıkken ve üye giriş yapmışken vakalar (kimlik, notlar, bütün testler) sunucuya yedeklenir;
   aynı hesapla başka cihazda (ya da telefon sıfırlandıktan sonra) giriş yapıp anahtarı açınca geri gelir.
   İsteğe bağlı, varsayılan kapalı. Sunucuda Supabase vaka_yedek tablosunda, Edge Function'da AES-GCM ile şifreli durur;
   Odyo-DETECT araştırma arşivinden ayrıdır, model eğitiminde kullanılmaz, hesap silinince silinir.
   Diğer test görüntüleri (fotoğraf, PDF) eşitlenmez (yalnızca cihazda ve JSON yedekte). Odyogram fotoğrafı arşivdeyse bağı taşınır, görsel arşivden iner.
   Birleştirme: her vakada son değişen kazanır (guncelleme); silinen vaka izi (VakaDeposu.silinenler) sunucudakini de siler.
   Tercih cihazda: odybot:vakaEsitle = { acik, uid, son }. Anahtarı açan hesap dışında biri girerse eşitleme durur
   (aynı cihazı kullanan başka birinin vakaları yanlış hesaba gitmesin). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var KUTU = $('v-esit-acik'); if (!KUTU || !window.VakaDeposu) return;
  var ANAHTAR = 'odybot:vakaEsitle', PARTI = 40;
  var calisiyor = false, yeniden = false, zamanlayici = null, sonHata = '';

  function ayar() { try { return JSON.parse(localStorage.getItem(ANAHTAR) || '{}') || {}; } catch (e) { return {}; } }
  function ayarYaz(o) { try { localStorage.setItem(ANAHTAR, JSON.stringify(o)); } catch (e) {} }
  function kullanici() { try { return window.firebase && window.firebase.auth ? window.firebase.auth().currentUser : null; } catch (e) { return null; } }
  function M(k) { var el = document.querySelector('#v-esit-metinler [data-k="vakalarim.esit.' + k + '"]'); return el ? el.textContent : k; }
  function sunucu(g) { return window.OdyoDetect && window.OdyoDetect.sunucu ? window.OdyoDetect.sunucu(g) : Promise.reject({ kod: 'AG' }); }
  function arsiv() { return window.OdyoDetect && window.OdyoDetect.arsiv; }

  function saatYaz(t) { var d = new Date(t); return d.toLocaleDateString('tr-TR') + ' ' + d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }); }
  function durumCiz() {
    var a = ayar(), k = kullanici(), el = $('v-esit-durum');
    KUTU.checked = !!a.acik;
    var metin, uyari = false;
    if (!a.acik) metin = M('kapali');
    else if (!k) { metin = M('giris'); uyari = true; }
    else if (a.uid && a.uid !== k.uid) { metin = M('baskaHesap'); uyari = true; }
    else if (calisiyor) metin = M('suruyor');
    else if (sonHata) { metin = M('hata') + ' ' + (arsiv() ? arsiv().hata(sonHata) : sonHata); uyari = true; }
    else metin = a.son ? M('son').replace('{zaman}', saatYaz(a.son)) : M('bekliyor');
    el.textContent = metin; el.classList.toggle('od-uyari', uyari);
  }

  function kayitHali(v) {   // sunucuya giden: vaka + varsa arşiv bağı (görsel özeti)
    var A = arsiv(), b = A && A.bilgi ? A.bilgi(v.id) : null;
    return { id: v.id, guncelleme: v.guncelleme || v.olusturma || Date.now(), veri: { vaka: v, arsiv: b } };
  }
  function esitle() {
    var a = ayar(), k = kullanici();
    if (!a.acik || !k || (a.uid && a.uid !== k.uid)) { durumCiz(); return Promise.resolve(); }
    if (calisiyor) { yeniden = true; return Promise.resolve(); }
    calisiyor = true; sonHata = ''; durumCiz();
    if (!a.uid) { a.uid = k.uid; ayarYaz(a); }
    return Promise.all([sunucu({ islem: 'vakaCek' }), VakaDeposu.hepsi()]).then(function (r) {
      var uzak = r[0].kayitlar || [], yerel = {}, silinen = VakaDeposu.silinenler();
      r[1].forEach(function (v) { yerel[v.id] = v; });
      var sonuc = {}, degisti = false, gonder = [], uzakVar = {}, arsivBag = [];
      Object.keys(yerel).forEach(function (id) { sonuc[id] = yerel[id]; });
      uzak.forEach(function (u) {
        uzakVar[u.id] = true;
        var l = yerel[u.id], lz = l ? (l.guncelleme || 0) : 0, sz = silinen[u.id] || 0;
        if (u.silindi) {
          if (l && lz <= u.guncelleme) { delete sonuc[u.id]; degisti = true; }
          else if (l) gonder.push(kayitHali(l));
          return;
        }
        if (sz && sz >= u.guncelleme && !l) { gonder.push({ id: u.id, guncelleme: sz, silindi: true }); return; }
        var uv = u.veri && u.veri.vaka;
        if (!uv) return;
        if (!l || u.guncelleme > lz) {
          uv.id = u.id; uv.guncelleme = u.guncelleme; sonuc[u.id] = uv; degisti = true;
          if (u.veri.arsiv) arsivBag.push([u.id, u.veri.arsiv, uv]);
        } else if (lz > u.guncelleme) gonder.push(kayitHali(l));
      });
      Object.keys(yerel).forEach(function (id) { if (!uzakVar[id]) gonder.push(kayitHali(yerel[id])); });
      Object.keys(silinen).forEach(function (id) {   // sunucuda hiç olmamış vakanın izi gereksiz
        if (!uzakVar[id]) VakaDeposu.silinenTemizle([id]);
      });
      var is = Promise.resolve();
      if (degisti) is = is.then(function () {
        return VakaDeposu.hepsiniYaz(Object.keys(sonuc).map(function (id) { return sonuc[id]; }), true);
      });
      arsivBag.forEach(function (x) { is = is.then(function () { var A = arsiv(); return A && A.uzaktan ? A.uzaktan(x[0], x[1], x[2]) : null; }); });
      for (var i = 0; i < gonder.length; i += PARTI) (function (parca) {
        is = is.then(function () { return sunucu({ islem: 'vakaYaz', kayitlar: parca }); }).then(function () {
          VakaDeposu.silinenTemizle(parca.filter(function (x) { return x.silindi; }).map(function (x) { return x.id; }));
        });
      })(gonder.slice(i, i + PARTI));
      return is;
    }).then(function () {
      var a2 = ayar(); a2.son = Date.now(); ayarYaz(a2);
    }, function (e) { sonHata = (e && e.kod) || 'AG'; }).then(function () {
      calisiyor = false; durumCiz();
      if (yeniden) { yeniden = false; esitle(); }
    });
  }
  function birazSonra() { clearTimeout(zamanlayici); zamanlayici = setTimeout(esitle, 3000); }

  KUTU.addEventListener('change', function () {
    var a = ayar(), k = kullanici();
    if (KUTU.checked) {
      if (!k) { KUTU.checked = false; durumCiz(); if (window.OdyoUI && OdyoUI.bildirim) OdyoUI.bildirim(M('giris'), 'hata'); return; }
      ayarYaz({ acik: true, uid: k.uid, son: 0 }); esitle();
    } else {
      var sil = k && (!a.uid || a.uid === k.uid) && window.confirm(M('silSor'));
      ayarYaz({ acik: false });
      if (sil) sunucu({ islem: 'vakaSilHepsi' }).then(function () {
        if (window.OdyoUI && OdyoUI.bildirim) OdyoUI.bildirim(M('silindi'));
      }, function (e) { if (window.OdyoUI && OdyoUI.bildirim) OdyoUI.bildirim(M('silHata'), 'hata'); });
      durumCiz();
    }
  });
  VakaDeposu.degisince(function (esitleme) { if (!esitleme && ayar().acik) birazSonra(); });
  window.addEventListener('online', function () { if (ayar().acik) birazSonra(); });
  document.addEventListener('visibilitychange', function () {
    var a = ayar(); if (document.visibilityState === 'visible' && a.acik && Date.now() - (a.son || 0) > 5 * 60 * 1000) birazSonra();
  });
  function authBagla() {
    try { window.firebase.auth().onAuthStateChanged(function () { durumCiz(); if (ayar().acik) birazSonra(); }); return true; } catch (e) { return false; }
  }
  if (!authBagla()) window.addEventListener('odyo:db', function bir() { window.removeEventListener('odyo:db', bir); authBagla(); });
  window.addEventListener('odyo:yetki', durumCiz);
  durumCiz();
  window.OdyoVakaEsitle = { esitle: esitle };
})();
