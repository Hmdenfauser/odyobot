/* Ana sayfa rafları (2026-12-08, proje sahibinin isteği). 2026-12-09: raflar serbest — üç raf, her biri Kaldığın yerden /
   Araçlarım / Ders notları / Gösterme olabilir; eski "Kaldığın yerden" bölümü artık bir raf türü ("son").
   - Kaldığın yerden rafı: son açılan ders notları, vakalar ve araçlar (en yeni önce, en çok 10; odybot:sonGezilen
     [{t:'not'|'vaka'|'arac', k, z}], yalnızca cihazda; vaka için yalnızca kimliği). Kayıt: notlar ve vakalar 'odyo:gezildi'
     olayıyla (app.js notAc, vakalarim.js ayrintiAc), araçlar adres değişince.
   - Ana sayfada iki raf (yana kaydırılan şerit): her raf "Araçlarım" (kısayollar), "Ders notları" ya da "Gösterme" olabilir.
   - Araçlar: Kütüphane, Ses laboratuvarı ve 3D modeller kartları (sayfadaki a.sl-secim-kart'lardan okunur; yeni kart eklenince kendiliğinden
     listeye girer) + Odyo-DETECT (görünürse) + Yeni vaka. Özellikleri gizle'de gizlenen araç görünmez (app.js ozStil a[href] gizler).
   - Her aracın sayfasında başlığın sağında "Ana sayfaya ekle / çıkar" düğmesi (.raf-pin).
   - Ayarlar → "Ana sayfa rafları" (#ayar-raf): raf türleri, araç seçimi ve sırası, Varsayılana dön; yönetici "herkes için varsayılan yap".
   - Kişinin seçimi yalnızca cihazda: odybot:anaRaf { raflar: [tür, tür], araclar: [href, ...] }.
     Herkesin varsayılanı Firestore ayar/anaRaf { raflar, araclar, guncelleme } (kural değişmedi: ayar/{id} herkes okur, yönetici yazar);
     cihaz önbelleği odybot:anaRafVarsayilan. İkisi de yoksa KOD_VARS (Odyo-DETECT + SD/SRT hesaplayıcı; Araçlarım + Ders notları).
   - Yazılar uygulama.html #raf-metinler (data-k, yönetici düzenler). Kişisel veri değil. */
(function () {
  'use strict';
  var SAKLA = 'odybot:anaRaf', VARS_SAKLA = 'odybot:anaRafVarsayilan';
  var KOD_VARS = { raflar: ['son', 'arac', 'not'], araclar: ['#odyodetect', '#sdsrt', '#odyoalistirma', '#sorubankasi'] };
  var TURLER = ['son', 'arac', 'not', 'fav', 'yok'], RAF_SAYI = 3, GEZ = 'odybot:sonGezilen', GEZ_EN_COK = 10;
  var NS = 'http://www.w3.org/2000/svg';
  var SVG_VAKA = '<svg viewBox="0 0 24 24"><path d="M4 4v16h16"/><path d="M8 9l4 5 3-3 4 5"/><path d="M17 3v6M14 6h6"/></svg>';
  var SVG_VAKA_AC = '<svg viewBox="0 0 24 24"><path d="M4 4v16h16"/><path d="M8 9l4 5 3-3 4 5"/></svg>';
  var SVG_EV = '<path d="M3.5 11.2L12 4l8.5 7.2"/><path d="M5.8 9.6V20h12.4V9.6"/>';

  function $(id) { return document.getElementById(id); }
  function h(ad, oz, cocuk) {
    var e = document.createElement(ad);
    Object.keys(oz || {}).forEach(function (k) { if (k === 'text') e.textContent = oz[k]; else if (k === 'html') e.innerHTML = oz[k]; else if (oz[k] != null) e.setAttribute(k, oz[k]); });
    (cocuk || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function M(ad) { var e = document.querySelector('#raf-metinler [data-k="raf.' + ad + '"]'); return e ? e.textContent.trim() : ad; }
  function oku(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function yaz(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function temiz(o) {
    if (!o || typeof o !== 'object' || !Array.isArray(o.raflar) || !Array.isArray(o.araclar)) return null;
    var r = o.raflar.slice(0, RAF_SAYI).map(String);
    if (r.length === 2) r.unshift('son');   // eski iki raflı kayıt: başa Kaldığın yerden (önceden ayrı bölümdü)
    if (r.length !== RAF_SAYI || r.some(function (x) { return TURLER.indexOf(x) < 0; })) return null;
    var a = []; o.araclar.forEach(function (x) { if (typeof x === 'string' && x.charAt(0) === '#' && x.length <= 80 && a.indexOf(x) < 0 && a.length < 30) a.push(x); });
    return { raflar: r, araclar: a };
  }
  function varsayilan() { return temiz(oku(VARS_SAKLA)) || { raflar: KOD_VARS.raflar.slice(), araclar: KOD_VARS.araclar.slice() }; }
  function kisisel() { return temiz(oku(SAKLA)); }
  function ayar() { return kisisel() || varsayilan(); }
  function UI() { return window.OdyoUI || {}; }
  function yonetici() { return !!UI().yonetici; }
  function gizli(git) { return !yonetici() && UI().ozellikGizli && UI().ozellikGizli(git); }
  // Özellikleri gizle (2026-12-09): gizlenen raf türü ne ana sayfada ne Ayarlar'da çıkar (yönetici görür)
  var TUR_OZ = { son: '#oz/sonraf', fav: '#oz/favori', not: '#notlar' };
  function turAcik(t) { return !TUR_OZ[t] || !gizli(TUR_OZ[t]); }
  function bildirim(m) { if (UI().bildirim) UI().bildirim(m); }

  // ---- araç listesi (sayfadaki kartlardan)
  function odGorunur() { var b = $('od-giris'); return !!(b && !b.hidden); }
  function katalog() {
    var l = [], gor = {};
    function ekle(o) { if (!gor[o.git]) { gor[o.git] = 1; l.push(o); } }
    if (odGorunur()) {
      var oi = document.querySelector('#od-giris .vk-islem-simge');
      ekle({ git: '#odyodetect', ad: 'Odyo-DETECT', ik: oi ? oi.innerHTML : '', sinif: 'raf-k-od', grup: M('grupVaka') });
    }
    ekle({ git: '#vakalarim/yeni', ad: M('yeniVaka'), ik: SVG_VAKA, sinif: 'raf-k-vaka', grup: M('grupVaka') });
    [['#kutuphane .kp-kartlar a.sl-secim-kart', M('grupKutuphane')], ['#sl-secim > a.sl-secim-kart', M('grupSeslab')],
      ['#uc-liste-kutu .uc-liste > a.sl-secim-kart', M('grup3d')]].forEach(function (g) {
      document.querySelectorAll(g[0]).forEach(function (a) {
        var st = a.querySelector('strong, b'), ik = a.querySelector('.sl-secim-ik');
        ekle({ git: a.getAttribute('href'), ad: st ? st.textContent.trim() : a.getAttribute('href'), ik: ik ? ik.innerHTML : '',
          sinif: Array.prototype.filter.call(a.classList, function (c) { return c !== 'sl-secim-kart'; }).join(' '), grup: g[1] });
      });
    });
    return l.filter(function (x) { return !gizli(x.git); });
  }
  function haritala(kat) { var m = {}; kat.forEach(function (x) { m[x.git] = x; }); return m; }

  // ---- Kaldığın yerden: gezilenler
  function gezilen() {
    var l = oku(GEZ); if (!Array.isArray(l)) l = [];
    l = l.filter(function (x) { return x && /^(not|vaka|arac)$/.test(x.t) && typeof x.k === 'string' && x.k.length <= 120; });
    if (!l.length) {   // ilk açılış: eski "Kaldığın yerden" kayıtlarından başla
      var sv = null, sn = null; try { sv = localStorage.getItem('odybot:sonVaka'); sn = localStorage.getItem('odybot:sonNot'); } catch (e) {}
      if (typeof sv === 'string') l.push({ t: 'vaka', k: sv, z: 1 });
      if (typeof sn === 'string') l.push({ t: 'not', k: sn, z: 0 });
    }
    return l;
  }
  function gez(t, k) {
    if (!k) return;
    var l = gezilen().filter(function (x) { return !(x.t === t && x.k === k); });
    l.unshift({ t: t, k: k, z: Date.now() }); yaz(GEZ, l.slice(0, GEZ_EN_COK));
  }
  window.addEventListener('odyo:gezildi', function (e) { var d = e.detail || {}; gez(d.t, d.k); });
  function vakaKarti(id) {   // simge: vakanın kendi küçük odyogramı
    var V = window.OdyoVakalar, o = V && V.ozet ? V.ozet(id) : null; if (!o) return null;
    var g = V.miniGrafik ? V.miniGrafik(id) : null;
    return h('a', { 'class': 'raf-oge raf-arac raf-vaka', href: '#vakalarim/v/' + encodeURIComponent(id) }, [
      g ? h('span', { 'class': 'raf-ik raf-ik-odyo', 'aria-hidden': 'true' }, [g]) : h('span', { 'class': 'raf-ik raf-k-vaka', 'aria-hidden': 'true', html: SVG_VAKA_AC }),
      h('span', { 'class': 'raf-ad', text: o.kimlik || M('kimliksiz') })]);
  }

  // ---- ana sayfa
  function ayaraGit(e) {
    if (e) e.preventDefault();
    location.hash = '#ayarlar';
    setTimeout(function () { var k = $('ayar-raf'); if (k) { k.open = true; k.scrollIntoView({ block: 'start' }); } }, 60);
  }
  function aracKarti(x) {
    return h('a', { 'class': 'raf-oge raf-arac ' + x.sinif, href: x.git }, [
      h('span', { 'class': 'raf-ik', 'aria-hidden': 'true', html: x.ik }), h('span', { 'class': 'raf-ad', text: x.ad === 'Odyogram okuma alıştırması' ? 'Odyogram okuma' : x.ad })]);
  }
  function notKarti(n, i, fav) {
    return h('a', { 'class': 'raf-oge raf-kitap k' + (i % 5), href: '#not/' + encodeURIComponent(n.key) }, [
      h('span', { 'class': 'raf-kitap-sirt', 'aria-hidden': 'true' }),
      h('span', { 'class': 'raf-kitap-ad', text: n.t }),
      fav ? h('span', { 'class': 'raf-yildiz', 'aria-hidden': 'true', text: '★' }) : null]);
  }
  function rafKutu(tur, baslik, ogeler, link, linkYazi, linkFn) {
    var a = link ? h('a', { 'class': 'linkbtn bolum-link', href: link, text: linkYazi }) : null;
    if (a && linkFn) a.addEventListener('click', linkFn);
    return h('div', { 'class': 'stack ana-bolum raf raf-tur-' + tur }, [
      h('div', { 'class': 'row bolum-bas' }, [h('h2', { text: baslik }), a]),
      h('div', { 'class': 'raf-serit', role: 'list' }, ogeler.map(function (o) { o.setAttribute('role', 'listitem'); return o; })),
      h('div', { 'class': 'raf-tahta', 'aria-hidden': 'true' })]);
  }
  function ciz() {
    var kap = $('ana-raflar'); if (!kap) return;
    var a = ayar(), m = haritala(katalog()), parca = [];
    a.raflar.forEach(function (tur, i) {
      if (a.raflar.indexOf(tur) < i) return;   // aynı türden iki raf varsa bir kez göster
      if (!turAcik(tur)) return;
      if (tur === 'son') {
        var NB0 = UI().notBilgi ? UI().notBilgi() : { notlar: [] }, nm0 = {}; NB0.notlar.forEach(function (n) { nm0[n.key] = n; });
        var sira = 0, so = gezilen().map(function (x) {
          if (x.t === 'not') return nm0[x.k] ? notKarti(nm0[x.k], sira++, false) : null;
          if (x.t === 'vaka') return vakaKarti(x.k);
          return m[x.k] ? aracKarti(m[x.k]) : null;
        }).filter(Boolean);
        if (so.length) parca.push(rafKutu('son', M('rafSon'), so));
      } else if (tur === 'fav') {   // Favori vakalarım (vakada yıldız; 2026-12-09)
        var V = window.OdyoVakalar, fl = V && V.favoriler ? V.favoriler().map(vakaKarti).filter(Boolean) : [];
        var fe = h('a', { 'class': 'raf-oge raf-ekle', href: '#vakalarim' }, [h('span', { 'class': 'raf-ik', 'aria-hidden': 'true', text: '★' }), h('span', { 'class': 'raf-ad', text: M('favEkle') })]);
        parca.push(rafKutu('fav', M('rafFav'), fl.length ? fl : [fe], '#vakalarim', M('tumVakalar')));
      } else if (tur === 'arac') {
        var og = a.araclar.map(function (g) { return m[g]; }).filter(Boolean).map(aracKarti);
        var ekle = h('a', { 'class': 'raf-oge raf-ekle', href: '#ayarlar' }, [h('span', { 'class': 'raf-ik', 'aria-hidden': 'true', text: '+' }), h('span', { 'class': 'raf-ad', text: M('ekle') })]);
        ekle.addEventListener('click', ayaraGit);
        parca.push(rafKutu('arac', M('rafArac'), og.concat([ekle]), '#ayarlar', M('duzenle'), ayaraGit));
      } else if (tur === 'not') {
        var NB = UI().notBilgi ? UI().notBilgi() : { fav: [], notlar: [] };
        var nm = {}; NB.notlar.forEach(function (n) { nm[n.key] = n; });
        var fav = NB.fav.map(function (k) { return nm[k]; }).filter(Boolean);
        var liste = fav.length ? fav : NB.notlar.slice(0, 10);
        if (liste.length) parca.push(rafKutu('not', fav.length ? M('rafNotFav') : M('rafNot'), liste.map(function (n, i) { return notKarti(n, i, !!fav.length); }), '#notlar', M('tumNotlar')));
      }
    });
    kap.replaceChildren.apply(kap, parca); kap.hidden = !parca.length;
  }

  // ---- sayfalarda "Ana sayfaya ekle"
  function pinGuncelle() {
    document.querySelectorAll('.raf-pin').forEach(function (b) { b.remove(); });
    var git = location.hash || '', x = haritala(katalog())[git];
    if (!x) return;
    var bas = document.querySelector('section[data-tab]:not([hidden]) .alt-bas'); if (!bas) return;
    var var_ = ayar().araclar.indexOf(git) >= 0;
    var b = h('button', { type: 'button', 'class': 'raf-pin' + (var_ ? ' ekli' : ''), 'aria-pressed': String(var_), title: var_ ? M('pinCikar') : M('pinEkle'), 'aria-label': var_ ? M('pinCikar') : M('pinEkle') });
    var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = SVG_EV + (var_ ? '<path d="M9 14.5l2.2 2.2 4-4.4"/>' : '<path d="M12 12v6M9 15h6"/>');
    b.appendChild(s);
    b.addEventListener('click', function () {
      var a = ayar(), i = a.araclar.indexOf(git);
      if (i >= 0) { a.araclar.splice(i, 1); bildirim(M('cikarildi')); }
      else { a.araclar.push(git); bildirim(a.raflar.indexOf('arac') >= 0 ? M('eklendi') : M('eklendiKapali')); }
      kaydet(a);
    });
    bas.appendChild(b);
  }

  // ---- Ayarlar
  function segment(secili, fn) {
    var k = h('div', { 'class': 'seg raf-seg', role: 'group' });
    TURLER.filter(function (t) { return t === secili || turAcik(t); }).forEach(function (t) {
      var b = h('button', { type: 'button', 'aria-pressed': String(secili === t), text: M('tur_' + t) });
      b.addEventListener('click', function () { fn(t); });
      k.appendChild(b);
    });
    return k;
  }
  function ayarCiz() {
    var kap = $('ayar-raf-icerik'); if (!kap) return;
    var a = ayar(), kat = katalog(), m = haritala(kat), parca = [];
    [0, 1, 2].forEach(function (i) {
      parca.push(h('p', { 'class': 'raf-ay-etiket', text: M('raf' + (i + 1)) }));
      parca.push(segment(a.raflar[i], function (t) { var y = ayar(); y.raflar[i] = t; kaydet(y); }));
    });
    parca.push(h('h4', { 'class': 'raf-ay-bas', text: M('seciliBaslik') }));
    var secili = a.araclar.filter(function (g) { return m[g]; });
    if (!secili.length) parca.push(h('p', { 'class': 'note', text: M('seciliYok') }));
    var sl = h('ol', { 'class': 'raf-ay-secili' });
    secili.forEach(function (g, i) {
      var x = m[g];
      function tasi(d) { var y = ayar(), l = y.araclar.filter(function (q) { return m[q]; }), j = i + d; if (j < 0 || j >= l.length) return; var t = l[i]; l[i] = l[j]; l[j] = t; y.araclar = l; kaydet(y); }
      var yuk = h('button', { type: 'button', 'class': 'raf-ay-tus', 'aria-label': M('yukari') + ': ' + x.ad, text: '↑' }), as = h('button', { type: 'button', 'class': 'raf-ay-tus', 'aria-label': M('asagi') + ': ' + x.ad, text: '↓' });
      var cik = h('button', { type: 'button', 'class': 'raf-ay-tus', 'aria-label': M('pinCikar') + ': ' + x.ad, text: '✕' });
      if (i === 0) yuk.disabled = true; if (i === secili.length - 1) as.disabled = true;
      yuk.addEventListener('click', function () { tasi(-1); }); as.addEventListener('click', function () { tasi(1); });
      cik.addEventListener('click', function () { var y = ayar(); y.araclar = y.araclar.filter(function (q) { return q !== g; }); kaydet(y); });
      sl.appendChild(h('li', { 'class': 'raf-ay-satir' }, [h('span', { 'class': 'raf-ik kucuk ' + x.sinif, 'aria-hidden': 'true', html: x.ik }), h('span', { 'class': 'raf-ay-ad', text: x.ad }), yuk, as, cik]));
    });
    parca.push(sl);
    var acik = h('details', { 'class': 'raf-ay-ekle' }, [h('summary', { text: M('ekleBaslik') })]);
    var grup = '';
    kat.forEach(function (x, i) {
      if (x.grup !== grup) { grup = x.grup; acik.appendChild(h('p', { 'class': 'yp-oz-grup', text: grup })); }
      var kutu = h('input', { type: 'checkbox', role: 'switch', id: 'raf-ay-' + i }); kutu.checked = a.araclar.indexOf(x.git) >= 0;
      kutu.addEventListener('change', function () {
        var y = ayar(); y.araclar = y.araclar.filter(function (q) { return q !== x.git; }); if (kutu.checked) y.araclar.push(x.git);
        kaydet(y, true);
      });
      acik.appendChild(h('label', { 'class': 'yp-anahtar' }, [kutu, h('span', { text: x.ad })]));
    });
    parca.push(acik);
    var dugmeler = h('div', { 'class': 'row raf-ay-dugmeler' });
    var vars = h('button', { type: 'button', 'class': 'btn', text: M('varsayilanaDon') });
    vars.disabled = !kisisel();
    vars.addEventListener('click', function () { yaz(SAKLA, null); ciz(); ayarCiz(); pinGuncelle(); bildirim(M('varsayilanaDondu')); });
    dugmeler.appendChild(vars);
    if (yonetici()) {
      var hep = h('button', { type: 'button', 'class': 'btn', text: M('herkesIcin') });
      hep.addEventListener('click', function () {
        var db = UI().db, y = ayar(); if (!db) return;
        hep.disabled = true;
        db.collection('ayar').doc('anaRaf').set({ raflar: y.raflar, araclar: y.araclar, guncelleme: Date.now() }).then(function () {
          bildirim(M('herkesKaydedildi')); hep.disabled = false;
        }, function () { bildirim(M('kaydedilemedi'), true); hep.disabled = false; });
      });
      dugmeler.appendChild(hep);
    }
    parca.push(dugmeler);
    kap.replaceChildren.apply(kap, parca);
  }
  function kaydet(a, ayarYenileme) {
    yaz(SAKLA, { raflar: a.raflar, araclar: a.araclar }); ciz(); pinGuncelle();
    if (!ayarYenileme) ayarCiz(); else { var v = document.querySelector('#ayar-raf-icerik .raf-ay-ekle'), acik = v && v.open; ayarCiz(); var y = document.querySelector('#ayar-raf-icerik .raf-ay-ekle'); if (y && acik) y.open = true; }
  }

  // ---- olaylar
  function hepsi() { ciz(); ayarCiz(); pinGuncelle(); }
  window.addEventListener('hashchange', function () { setTimeout(function () { if (haritala(katalog())[location.hash]) gez('arac', location.hash); pinGuncelle(); if (location.hash === '#ayarlar') ayarCiz(); if (!location.hash || location.hash === '#anasayfa') ciz(); }, 0); });
  ['odyo:odyodetect', 'odyo:yetki', 'odyo:ozellik-gizli', 'odyo:metinler'].forEach(function (o) { window.addEventListener(o, function () { setTimeout(hepsi, 0); }); });
  var dbBagli = false;
  function dbBagla(db) {
    if (!db || dbBagli) return; dbBagli = true;
    db.collection('ayar').doc('anaRaf').onSnapshot(function (s) {
      if (!s.exists && s.metadata && s.metadata.fromCache) return;
      var v = s.exists ? temiz(s.data()) : null;
      yaz(VARS_SAKLA, v); hepsi();
    }, function () {});
  }
  window.addEventListener('odyo:db', function (e) { dbBagla(e.detail); });
  if (UI().db) dbBagla(UI().db);   // raf.js Firebase'den sonra yüklendiyse
  window.OdyoRaf = { ciz: ciz, ayarCiz: ayarCiz, pin: pinGuncelle, ayar: ayar, katalog: katalog };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hepsi); else setTimeout(hepsi, 0);
})();
