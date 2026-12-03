/* Tema (açık/koyu görünüm) ve arka plan deseni seçimi: her kullanıcı kendi cihazında seçer.
   Ayarlar sayfasındaki üç düğme (data-gorunum="auto|light|dark"): Otomatik / Açık / Koyu (2026-11-15; önceden ana sayfada tek döngülü düğmeydi).
   "Otomatik" cihazın moduna uyar; "Açık"/"Koyu" <html data-theme="light|dark"> yazar (renkler styles.css'te).
   Seçim yalnızca bu cihazda (localStorage 'odybot:gorunum') saklanır. Sayfa açılırken renk sıçramasın diye <head>'de yüklenir. */
(function () {
  var ANAHTAR = 'odybot:gorunum';
  var RENK = { light: '#F2F5F6', dark: '#0C1A1F' }; // tarayıcı üst çubuğu (theme-color), styles.css --bg ile aynı

  function oku() { try { var d = localStorage.getItem(ANAHTAR); return d === 'light' || d === 'dark' ? d : 'auto'; } catch (e) { return 'auto'; } }
  function kaydet(d) { try { if (d === 'auto') localStorage.removeItem(ANAHTAR); else localStorage.setItem(ANAHTAR, d); } catch (e) { /* kaydedilemezse yalnızca bu açılışta geçerli */ } }

  function uygula(d) {
    var kok = document.documentElement;
    if (d === 'auto') kok.removeAttribute('data-theme'); else kok.setAttribute('data-theme', d);
    var metalar = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metalar.length; i++) {
      var m = metalar[i];
      if (!m.hasAttribute('data-ilk')) m.setAttribute('data-ilk', m.getAttribute('content') || '');
      m.setAttribute('content', d === 'auto' ? m.getAttribute('data-ilk') : RENK[d]);
    }
    var dugmeler = document.querySelectorAll('[data-gorunum]');
    for (var j = 0; j < dugmeler.length; j++) {
      dugmeler[j].setAttribute('aria-pressed', dugmeler[j].getAttribute('data-gorunum') === d ? 'true' : 'false');
    }
  }

  /* Arka plan deseni (2026-12-03): yok | dalga | izgara | nokta.
     Kişinin seçimi 'odybot:desen' (yalnızca bu cihaz); seçmemişse ("Varsayılan") yöneticinin seçtiği desen (Firestore ayar/desen;
     app.js okuyup window.OdyoDesen.varsayilanAyarla ile verir, açılışta sıçramasın diye 'odybot:desenVarsayilan'da saklanır).
     Yönetici de seçmemişse odyogram ızgarası. <html data-desen="..."> yazar, desenin kendisi styles.css'te (body::before). */
  var DESEN_ANAHTAR = 'odybot:desen', DESEN_VARS = 'odybot:desenVarsayilan', DESENLER = ['yok', 'dalga', 'izgara', 'nokta'], KOD_VARSAYILAN = 'izgara';
  function gecerli(d) { return DESENLER.indexOf(d) >= 0; }
  function okuA(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function yazA(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { /* yalnızca bu açılışta */ } }
  function kisiDesen() { var d = okuA(DESEN_ANAHTAR); return gecerli(d) ? d : ''; }
  function varsDesen() { var d = okuA(DESEN_VARS); return gecerli(d) ? d : KOD_VARSAYILAN; }
  function desenUygula() {
    var kisi = kisiDesen(), vars = varsDesen(), d = kisi || vars;
    if (d === 'yok') document.documentElement.removeAttribute('data-desen'); else document.documentElement.setAttribute('data-desen', d);
    var dugmeler = document.querySelectorAll('[data-desen-sec]');
    for (var i = 0; i < dugmeler.length; i++) dugmeler[i].setAttribute('aria-pressed', dugmeler[i].getAttribute('data-desen-sec') === (kisi || 'varsayilan') ? 'true' : 'false');
    var on = document.getElementById('desen-vars-onizleme'); // "Varsayılan" düğmesinde o anki varsayılanın önizlemesi
    if (on) on.className = 'desen-onizleme d-' + vars;
    var yon = document.querySelectorAll('[data-desen-yon]'); // yönetim paneli: herkesin varsayılanı
    for (var j = 0; j < yon.length; j++) yon[j].setAttribute('aria-pressed', yon[j].getAttribute('data-desen-yon') === vars ? 'true' : 'false');
  }
  window.OdyoDesen = {
    varsayilanAyarla: function (d) { yazA(DESEN_VARS, gecerli(d) ? d : ''); desenUygula(); },
    varsayilan: varsDesen
  };

  uygula(oku()); // <head>'de: sayfa çizilmeden önce
  desenUygula();
  document.addEventListener('DOMContentLoaded', function () {
    uygula(oku());
    desenUygula();
    var desenDugmeleri = document.querySelectorAll('[data-desen-sec]');
    for (var k = 0; k < desenDugmeleri.length; k++) {
      desenDugmeleri[k].addEventListener('click', function () {
        var d = this.getAttribute('data-desen-sec');
        yazA(DESEN_ANAHTAR, d === 'varsayilan' ? '' : d);
        desenUygula();
      });
    }
    var dugmeler = document.querySelectorAll('[data-gorunum]');
    for (var i = 0; i < dugmeler.length; i++) {
      dugmeler[i].addEventListener('click', function () {
        var d = this.getAttribute('data-gorunum');
        kaydet(d);
        uygula(d);
      });
    }
  });
})();
