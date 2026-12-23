/* Kütüphane → Alıştırmalar ve araçlar (2026-12-08, dal `alistirmalar`). Dört sayfa:
   #odyoalistirma  Odyogram okuma alıştırması (tip/derece, maskeleme)
   #abralistirma   ABR dalga işaretleme
   #sorubankasi    Soru bankası
   #sdsrt          SD / SRT hesaplayıcı
   Hesaplar alistirma-hesap.js (window.AlistirmaHesap); yazılar alistirma-veri.js (app.js yöneticiye düzenletir: icerik/al.<id>).
   Her sayfa Kütüphane'de bir kart: Yönetim paneli → Özellikleri gizle listesine kendiliğinden girer.
   Kayıt yalnızca cihazda: odybot:soruBankasi (istatistik + tekrar listesi), odybot:sdsrt (kelime sayıları). SD/SRT sonucu yalnızca kullanıcı "Vakalarım'a aktar" deyince bir vakaya yazılır (OdyoVakalar.konusmaEkle / taslakAc). */
(function () {
  'use strict';
  var V = window.ALISTIRMA_VERI, A = window.AlistirmaHesap;
  if (!V || !A) return;
  var U = window.OdyoUI || {};
  function $(id) { return document.getElementById(id); }
  function el(t, a, k) {
    var e = document.createElement(t);
    if (a) Object.keys(a).forEach(function (x) {
      var v = a[x]; if (v == null || v === false) return;
      if (x === 'text') e.textContent = v; else if (x === 'on') Object.keys(v).forEach(function (o) { e.addEventListener(o, v[o]); });
      else e.setAttribute(x, v === true ? '' : v);
    });
    (k || []).forEach(function (c) { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function tus(yazi, sinif, tik, ek) { var a = { type: 'button', 'class': 'btn ' + (sinif || ''), text: yazi, on: { click: tik } }; Object.keys(ek || {}).forEach(function (k) { a[k] = ek[k]; }); return el('button', a); }
  var yaz = A.yaz;
  function sayi(x, b) { return (Math.round(x * Math.pow(10, b || 0)) / Math.pow(10, b || 0)).toFixed(b || 0).replace('.', ','); }
  function oku(k, v) { try { var o = JSON.parse(localStorage.getItem(k) || 'null'); return o == null ? v : o; } catch (e) { return v; } }
  function sakla(k, o) { try { localStorage.setItem(k, JSON.stringify(o)); } catch (e) {} }
  function tohum() { return (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0; }
  function secim(liste, secili, tik, sinif) {   // tek seçimli düğme grubu
    return el('div', { 'class': 'al-secim ' + (sinif || ''), role: 'group' }, liste.map(function (o) {
      return el('button', { type: 'button', 'class': 'al-cip' + (o.sinif ? ' ' + o.sinif : ''), 'aria-pressed': String(o.id === secili), text: o.ad, on: { click: function () { tik(o.id); } } });
    }));
  }

  var SAYFA = {
    odyoalistirma: { v: V.odyo, on: 'al-od', ciz: odyoCiz },
    abralistirma: { v: V.abr, on: 'al-abr', ciz: abrCiz },
    sorubankasi: { v: V.soru, on: 'al-sb', ciz: soruCiz },
    sdsrt: { v: V.sdsrt, on: 'al-sd', ciz: sdCiz }
  };
  function ortak(ad) {
    var S = SAYFA[ad], M = S.v;
    $(S.on + '-baslik').textContent = M.baslik; $(S.on + '-lead').textContent = M.lead;
    $(S.on + '-not').textContent = M.not; $(S.on + '-kaynak').textContent = M.kaynak;
    var adm = $(S.on + '-admin'); adm.replaceChildren();
    if (U.duzenParcasi) { var p = U.duzenParcasi(M.key, M, 'Sayfa yazılarını düzenle'); if (p) adm.appendChild(p); }
  }
  function goster() {
    var ad = (location.hash || '').replace('#', '').split('/')[0];
    if (!SAYFA[ad]) return;
    ortak(ad); SAYFA[ad].ciz();
  }

  /* =====================================================================
     1) Odyogram okuma alıştırması
     ===================================================================== */
  var OD = { mod: 'tip', o: null, cev: { sag: {}, sol: {} }, mask: {}, kontrol: false, skor: { d: 0, t: 0 } };
  function odYeni() {
    OD.o = window.OdyoHesap && window.MaskelemeKural ? A.odyogramUret(window.OdyoHesap, window.MaskelemeKural, OD.mod, tohum()) : null;
    OD.cev = { sag: {}, sol: {} }; OD.mask = {}; OD.kontrol = false; OD.giris = true; OD.acik = 'sag';
  }
  function odyoCiz() {
    var M = V.odyo, kok = $('al-od-kok');
    if (!OD.o) odYeni();
    var parca = [];
    parca.push(secim([{ id: 'tip', ad: M.modTip }, { id: 'mask', ad: M.modMask }], OD.mod, function (m) { if (m === OD.mod) return; OD.mod = m; odYeni(); odyoCiz(); }, 'al-mod'));
    parca.push(el('p', { 'class': 'note', text: OD.mod === 'tip' ? M.modTipAlt : M.modMaskAlt }));
    if (!OD.o || !window.Vakalarim) { kok.replaceChildren.apply(kok, parca.concat([el('p', { 'class': 'msg err', text: 'Odyogram üretilemedi.' })])); return; }
    parca.push(el('div', { 'class': 'al-og' }, [window.Vakalarim.cizOdyogram(OD.o.v)]));
    if (OD.mod === 'tip') parca = parca.concat(odTip(M)); else parca = parca.concat(odMask(M));
    var msj = el('p', { 'class': 'msg', role: 'status', id: 'al-od-msj' });
    var dugmeler = el('div', { 'class': 'al-dugmeler' }, [
      OD.kontrol ? tus(M.sonraki, 'primary', function () { odYeni(); odyoCiz(); kok.scrollIntoView({ block: 'start' }); })
        : tus(M.kontrol, 'primary', function () {
          if (OD.mod === 'tip' && ['sag', 'sol'].some(function (k) { return !OD.cev[k].tip || !OD.cev[k].derece; })) { msj.textContent = M.eksikSecim; msj.className = 'msg err'; return; }
          OD.kontrol = true; odPuanla(); odyoCiz();
        }),
      OD.kontrol ? null : tus(M.yeni, '', function () { odYeni(); odyoCiz(); })
    ]);
    parca.push(dugmeler, msj, el('p', { 'class': 'al-skor', text: yaz(M.skor, { d: OD.skor.d, t: OD.skor.t }) }));
    kok.replaceChildren.apply(kok, parca);
  }
  var TIPLER = [['normal', 'tipNormal'], ['iletim', 'tipIletim'], ['sensorinoral', 'tipSn'], ['mikst', 'tipMikst']];
  // Tip kartlarındaki küçük odyogram simgesi: düz çizgi hava, kesik çizgi kemik yolu (şematik)
  var TIP_SIMGE = {
    normal: [[[4, 9], [44, 9]], [[4, 6], [44, 6]]],
    iletim: [[[4, 25], [44, 25]], [[4, 7], [44, 7]]],
    sensorinoral: [[[4, 14], [24, 19], [44, 30]], [[4, 11], [24, 16], [44, 27]]],
    mikst: [[[4, 22], [24, 26], [44, 33]], [[4, 9], [24, 13], [44, 20]]]
  };
  function tipSimge(id) {
    var s = sv('svg', { viewBox: '0 0 48 38', 'class': 'al-tsimge', 'aria-hidden': 'true' });
    s.appendChild(sv('rect', { x: 1, y: 1, width: 46, height: 36, rx: 6, 'class': 'al-tsimge-z' }));
    TIP_SIMGE[id].forEach(function (c, j) {
      s.appendChild(sv('polyline', { points: c.map(function (p) { return p.join(','); }).join(' '), 'class': j ? 'kemik' : 'hava' }));
    });
    return s;
  }
  function dereceAraliklari() {
    var t = window.OdyoHesap.ESIK_TABLOSU, alt = -10;
    return t.map(function (x, i) { var a = { ad: x.ad, sira: i, metin: x.ust === Infinity ? (alt + '+') : (alt + '–' + x.ust) }; alt = x.ust + 1; return a; });
  }
  function odTip(M) {
    var dereceler = dereceAraliklari(), son = OD.sonTik; OD.sonTik = null;
    var gir = OD.giris; OD.giris = false;
    var kartlar = ['sag', 'sol'].map(function (k, ki) {
      var c = OD.o.cevap[k], s = OD.cev[k];
      function durum(alan, id) {
        if (!OD.kontrol) return son === k + '|' + alan + '|' + id ? ' al-pop' : '';
        if (c[alan] === id) return ' al-dogru al-parla';
        return s[alan] === id ? ' al-yanlis al-titre' : ' al-soluk';
      }
      function sec(alan, id) {
        if (OD.kontrol) return;
        s[alan] = s[alan] === id ? undefined : id; OD.sonTik = k + '|' + alan + '|' + id;
        if (s.tip && s.derece) {   // bu kulak tamam: kartı kapat, diğer kulak eksikse onu aç
          var o = k === 'sag' ? 'sol' : 'sag', oc = OD.cev[o];
          OD.acik = !(oc.tip && oc.derece) ? o : null; OD.gecis = true;
        }
        odyoCiz();
        if (OD.gecis) { OD.gecis = false; var hedef = document.querySelector('.al-kulak-' + (OD.acik || k)); if (hedef && hedef.scrollIntoView) hedef.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      }
      var acik = OD.kontrol || OD.acik === k;
      var tAd = s.tip ? M[TIPLER.filter(function (t) { return t[0] === s.tip; })[0][1]] : null;
      var ozet = tAd || s.derece ? [tAd || '…', s.derece || '…'].join(' · ') : M.secYok;
      var kids = [
        el('button', { type: 'button', 'class': 'al-kb', 'aria-expanded': String(acik), disabled: OD.kontrol ? true : null, on: { click: function () { OD.acik = OD.acik === k ? null : k; odyoCiz(); } } }, [
          el('span', { 'class': 'al-ksembol ' + k, 'aria-hidden': 'true', text: k === 'sag' ? 'O' : 'X' }),
          el('span', { 'class': 'al-kulak-bas ' + k, text: M[k] }),
          el('span', { 'class': 'al-kozet' + (s.tip && s.derece ? ' tam' : ''), text: ozet }),
          OD.kontrol ? null : el('span', { 'class': 'al-kok', 'aria-hidden': 'true' })
        ])];
      if (acik) kids = kids.concat([
        el('p', { 'class': 'al-etiket', text: M.tipSoru }),
        el('div', { 'class': 'al-tipler', role: 'group', 'aria-label': M[k] + ' ' + M.tipSoru }, TIPLER.map(function (t) {
          return el('button', { type: 'button', 'class': 'al-tip t-' + t[0] + durum('tip', t[0]), 'aria-pressed': String(s.tip === t[0]), on: { click: function () { sec('tip', t[0]); } } },
            [tipSimge(t[0]), el('span', { 'class': 'al-tip-ad', text: M[t[1]] }), el('small', { text: M[t[1] + 'Alt'] })]);
        })),
        el('p', { 'class': 'al-etiket', text: M.dereceSoru }),
        el('div', { 'class': 'al-dereceler', role: 'group', 'aria-label': M[k] + ' ' + M.dereceSoru }, dereceler.map(function (d) {
          return el('button', { type: 'button', 'class': 'al-der d' + d.sira + durum('derece', d.ad), 'aria-pressed': String(s.derece === d.ad), style: '--i:' + d.sira, on: { click: function () { sec('derece', d.ad); } } },
            [el('i', { 'aria-hidden': 'true' }), el('span', { text: d.ad }), el('small', { text: d.metin + ' dB' })]);
        }))
      ]);
      if (OD.kontrol) {
        var dt = s.tip === c.tip && s.derece === c.derece;
        var gAd = M[TIPLER.filter(function (t) { return t[0] === c.tip; })[0][1]];
        kids.push(el('p', { 'class': 'al-geri ' + (dt ? 'iyi' : 'kotu') + ' al-sonuc-gir', text: (dt ? '✓ ' + M.dogru : '✕ ' + M.yanlis) + '. ' + yaz(M.dogruCevap, { c: gAd + ', ' + c.derece }) }),
          el('p', { 'class': 'note', text: 'SSO ' + sayi(c.sso, 1) + ' dB HL' + (c.abg != null ? ' · ABG ' + sayi(c.abg, 1) + ' dB' : '') }));
      }
      return el('div', { 'class': 'card al-kulak al-kulak-' + k + (acik ? ' acik' : ' kapali') + (gir ? ' al-gir' : '') + (OD.kontrol ? (s.tip === c.tip && s.derece === c.derece ? ' al-k-iyi' : ' al-k-kotu') : ''), style: '--g:' + ki }, kids);
    });
    return [el('div', { 'class': 'al-kulaklar' }, kartlar), el('p', { 'class': 'note', text: M.ssoNot })];
  }
  function odMask(M) {
    var gerek = {}; OD.o.maske.forEach(function (x) { gerek[x.anahtar] = x; });
    var satirlar = [];
    [['sag', 'hava', A.HAVA_F], ['sol', 'hava', A.HAVA_F], ['sag', 'kemik', A.KEMIK_F], ['sol', 'kemik', A.KEMIK_F]].forEach(function (r) {
      satirlar.push(el('div', { 'class': 'al-mrow' }, [el('span', { 'class': 'al-mad ' + r[0], text: (r[0] === 'sag' ? 'Sağ' : 'Sol') + ' ' + M[r[1] === 'hava' ? 'maskSatirHava' : 'maskSatirKemik'] })].concat(r[2].map(function (f) {
        var a = r[0] + '|' + r[1] + '|' + f, sec = !!OD.mask[a], sinif = 'al-mh';
        if (OD.kontrol) sinif += gerek[a] && sec ? ' al-dogru' : gerek[a] ? ' al-kacan' : sec ? ' al-yanlis' : '';
        return el('button', { type: 'button', 'class': sinif, 'aria-pressed': String(sec), 'aria-label': (r[0] === 'sag' ? 'Sağ' : 'Sol') + ' ' + r[1] + ' ' + f + ' Hz', text: f >= 1000 ? (f / 1000) + 'k' : String(f),
          on: { click: function () { if (OD.kontrol) return; if (sec) delete OD.mask[a]; else OD.mask[a] = true; odyoCiz(); } } });
      }))));
    });
    var l = [el('p', { 'class': 'al-etiket', text: M.maskSoru }), el('div', { 'class': 'al-mtablo' }, satirlar), el('p', { 'class': 'note', text: M.maskNot })];
    if (OD.kontrol) {
      var d = 0, y = 0; Object.keys(gerek).forEach(function (a) { if (OD.mask[a]) d++; else y++; }); Object.keys(OD.mask).forEach(function (a) { if (!gerek[a]) y++; });
      l.push(el('p', { 'class': 'al-geri ' + (y ? 'kotu' : 'iyi'), text: OD.o.maske.length ? yaz(M.maskSonucDogru, { d: d, y: y }) : M.maskYok }));
      if (OD.o.maske.length) l.push(el('div', { 'class': 'card al-aciklama' }, [el('h3', { text: M.aciklamaBaslik }), el('ul', {}, OD.o.maske.map(function (x) {
        var ka = x.kulak === 'sag' ? 'Sağ' : 'Sol';
        return el('li', { text: x.yol === 'hava' ? yaz(M.aciklamaHava, { k: ka, f: x.f, e: x.esik, kk: x.karsi ? x.karsi.db : '?', fark: x.fark, kaa: x.kaa }) : yaz(M.aciklamaKemik, { k: ka, f: x.f, h: x.havaEsik, b: x.kemikRef, abg: x.abg }) });
      }))]));
    }
    return l;
  }
  function odPuanla() {
    var dogru;
    if (OD.mod === 'tip') dogru = ['sag', 'sol'].every(function (k) { return OD.cev[k].tip === OD.o.cevap[k].tip && OD.cev[k].derece === OD.o.cevap[k].derece; });
    else { var g = {}; OD.o.maske.forEach(function (x) { g[x.anahtar] = 1; }); dogru = Object.keys(g).every(function (a) { return OD.mask[a]; }) && Object.keys(OD.mask).every(function (a) { return g[a]; }); }
    OD.skor.t++; if (dogru) OD.skor.d++;
  }

  /* =====================================================================
     2) ABR dalga işaretleme
     ===================================================================== */
  var AB = { v: null, iz: null, aktif: 'I', isaret: {}, kontrol: false, yorum: null, skor: { d: 0, t: 0 } };
  function abYeni() { AB.v = A.abrVaka(tohum()); AB.iz = [A.abrIz(AB.v, 0), A.abrIz(AB.v, 1)]; AB.aktif = 'I'; AB.isaret = {}; AB.kontrol = false; AB.yorum = null; }
  var SVGNS = 'http://www.w3.org/2000/svg';
  function sv(t, a) { var e = document.createElementNS(SVGNS, t); Object.keys(a || {}).forEach(function (k) { if (k === 'text') e.textContent = a[k]; else e.setAttribute(k, a[k]); }); return e; }
  function abrSvg() {
    var W = 360, H = 210, L = 12, R = 12, T = 30, B = 30, v = AB.v;
    function x(t) { return L + t / A.ABR_SURE * (W - L - R); }
    var en = -Infinity, az = Infinity; AB.iz.forEach(function (z) { z.forEach(function (y) { en = Math.max(en, y); az = Math.min(az, y); }); });
    function y(d) { return T + (en - d) / (en - az) * (H - T - B); }
    var s = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, 'class': 'al-abr-svg ' + v.kulak, role: 'img', 'aria-label': 'ABR kaydı, 0–10 ms' });
    for (var i = 0; i <= 10; i++) { s.appendChild(sv('line', { 'class': 'al-abr-izg', x1: x(i), x2: x(i), y1: T - 6, y2: H - B })); s.appendChild(sv('text', { 'class': 'al-abr-yazi', x: x(i), y: H - B + 16, 'text-anchor': 'middle', text: String(i) })); }
    s.appendChild(sv('text', { 'class': 'al-abr-yazi', x: W - R, y: H - 2, 'text-anchor': 'end', text: 'ms' }));
    AB.iz.forEach(function (z, j) {
      var p = z.map(function (d, i) { return (i ? 'L' : 'M') + x(i / (z.length - 1) * A.ABR_SURE).toFixed(1) + ' ' + y(d).toFixed(1); }).join('');
      s.appendChild(sv('path', { 'class': 'al-abr-iz' + (j ? ' ikinci' : ''), d: p }));
    });
    function isaretCiz(d, t, sinif) {
      var n = Math.round(t / A.ABR_SURE * (AB.iz[0].length - 1)), yy = y((AB.iz[0][n] + AB.iz[1][n]) / 2);
      s.appendChild(sv('line', { 'class': 'al-abr-isaret ' + sinif, x1: x(t), x2: x(t), y1: yy - 6, y2: T - 4 }));
      s.appendChild(sv('text', { 'class': 'al-abr-etiket ' + sinif, x: x(t), y: T - 10, 'text-anchor': 'middle', text: d }));
    }
    if (AB.kontrol) ['I', 'III', 'V'].forEach(function (d) { if (v[d] != null) isaretCiz(d, v[d], 'gercek'); });
    ['I', 'III', 'V'].forEach(function (d) { var t = AB.isaret[d]; if (typeof t === 'number') isaretCiz(d, t, 'senin' + (d === AB.aktif && !AB.kontrol ? ' aktif' : '')); });
    s.addEventListener('click', function (e) {
      if (AB.kontrol) return;
      var r = s.getBoundingClientRect(), t = ((e.clientX - r.left) / r.width * W - L) / (W - L - R) * A.ABR_SURE;
      if (!(t >= 0 && t <= A.ABR_SURE)) return;
      AB.isaret[AB.aktif] = A.abrTepeBul(AB.iz, t);
      var sira = ['I', 'III', 'V'], son = sira.filter(function (d) { return AB.isaret[d] == null; })[0];
      if (son) AB.aktif = son;
      abrCiz();
    });
    return s;
  }
  function abrCiz() {
    var M = V.abr, kok = $('al-abr-kok');
    if (!AB.v) abYeni();
    var v = AB.v, ka = v.kulak === 'sag' ? 'Sağ' : 'Sol';
    function ms(x) { return x == null ? '—' : x === 'yok' ? M.yok : sayi(x, 2); }
    var parca = [el('p', { 'class': 'al-abr-bilgi ' + v.kulak, text: yaz(M.kulakBilgi, { k: ka, db: v.db }) })];
    if (!AB.kontrol) {
      parca.push(el('p', { 'class': 'al-etiket', text: M.secDalga }),
        el('div', { 'class': 'al-dugmeler' }, [secim(['I', 'III', 'V'].map(function (d) { return { id: d, ad: M['dalga' + d] + (AB.isaret[d] != null ? ' ✓' : '') }; }), AB.aktif, function (d) { AB.aktif = d; abrCiz(); }, 'al-dalga'),
          tus(M.yok, 'al-yok', function () { AB.isaret[AB.aktif] = 'yok'; var s = ['I', 'III', 'V'].filter(function (d) { return AB.isaret[d] == null; })[0]; if (s) AB.aktif = s; abrCiz(); })]),
        el('div', { 'class': 'al-dugmeler' }, [
          tus(yaz(M.sil, { d: AB.aktif }), 'al-sil', function () { delete AB.isaret[AB.aktif]; abrCiz(); }, { disabled: AB.isaret[AB.aktif] == null }),
          tus(M.tumunuSil, 'al-sil', function () { AB.isaret = {}; AB.aktif = 'I'; abrCiz(); }, { disabled: !Object.keys(AB.isaret).length })]),
        el('p', { 'class': 'note', text: M.dokun }));
    }
    parca.push(el('div', { 'class': 'al-abr-kap' }, [abrSvg()]));
    parca.push(el('p', { 'class': 'note', text: yaz(M.karsiBilgi, { v: sayi(v.karsiV, 2) }) + ' · ' + M.tolerans }));
    // tablo
    var k = AB.kontrol ? A.abrKontrol(v, AB.isaret) : null;
    var bas = [el('th', { text: '' }), el('th', { text: M.senin })].concat(AB.kontrol ? [el('th', { text: M.gercek }), el('th', { text: '' })] : []);
    var satir = ['I', 'III', 'V'].map(function (d) {
      return el('tr', {}, [el('th', { text: d }), el('td', { text: ms(AB.isaret[d]) })].concat(AB.kontrol ? [el('td', { text: ms(v[d] == null ? 'yok' : v[d]) }), el('td', { 'class': k[d].dogru ? 'al-iyi' : 'al-kotu', text: k[d].dogru ? '✓' : '✕' })] : []));
    });
    var ara = A.abrAraSureler(AB.isaret), araG = A.abrAraSureler(v);
    var araSat = Object.keys(ara).map(function (a) { return el('tr', {}, [el('th', { text: a }), el('td', { text: ms(ara[a]) })].concat(AB.kontrol ? [el('td', { text: ms(araG[a]) }), el('td', { text: '' })] : [])); });
    parca.push(el('div', { 'class': 'card' }, [el('h3', { text: M.tablo }), el('table', { 'class': 'al-tablo' }, [el('thead', {}, [el('tr', {}, bas)]), el('tbody', {}, satir)]),
      el('h3', { text: M.araSureler }), el('table', { 'class': 'al-tablo' }, [el('tbody', {}, araSat)])]));
    parca.push(el('details', { 'class': 'card al-norm' }, [el('summary', { text: M.normBaslik }), el('ul', {}, M.norm.split('\n').map(function (s) { return el('li', { text: s }); }))]));
    if (!AB.kontrol) {
      var tamam = ['I', 'III', 'V'].every(function (d) { return AB.isaret[d] != null; });
      parca.push(el('div', { 'class': 'al-dugmeler' }, [tus(M.kontrol, 'primary', function () { AB.kontrol = true; abrCiz(); }, { disabled: !tamam }), tus(M.yeni, '', function () { abYeni(); abrCiz(); })]));
    } else {
      var YOR = [['normal', 'yNormal'], ['iletim', 'yIletim'], ['koklear', 'yKoklear'], ['retro', 'yRetro']];
      parca.push(el('p', { 'class': 'al-etiket', text: M.yorumSoru }),
        secim(YOR.map(function (o) { return { id: o[0], ad: M[o[1]], sinif: AB.yorum ? (o[0] === v.id ? 'al-dogru' : o[0] === AB.yorum ? 'al-yanlis' : '') : '' }; }), AB.yorum, function (id) {
          if (AB.yorum) return; AB.yorum = id; AB.skor.t++; if (id === v.id) AB.skor.d++; abrCiz();
        }, 'al-dikey'));
      if (AB.yorum) parca.push(el('p', { 'class': 'al-geri ' + (AB.yorum === v.id ? 'iyi' : 'kotu'), text: (AB.yorum === v.id ? 'Doğru. ' : 'Yanlış. ') + M['aciklama_' + v.id] }),
        el('div', { 'class': 'al-dugmeler' }, [tus(M.sonraki, 'primary', function () { abYeni(); abrCiz(); })]));
    }
    parca.push(el('p', { 'class': 'al-skor', text: yaz(M.skor, { d: AB.skor.d, t: AB.skor.t }) }));
    kok.replaceChildren.apply(kok, parca);
  }

  /* =====================================================================
     3) Soru bankası
     ===================================================================== */
  var SB_SAKLA = 'odybot:soruBankasi';
  var SB = { kat: '', q: null, secildi: null, tekrarMod: false, oturum: { d: 0, y: 0 }, silEmin: false, ekMesaj: '' };
  function sbGun() {
    var tarih = new Date();
    return [tarih.getFullYear(), tarih.getMonth()+1, tarih.getDate()].join('-');
  }
  function sbDurum() {
    var o = oku(SB_SAKLA, {}), gun = sbGun();
    return { t:o.t || 0, d:o.d || 0, tekrar:Array.isArray(o.tekrar) ? o.tekrar : [],
      konular:o.konular || {}, gun:gun, bugun:o.gun === gun ? o.bugun || 0 : 0,
      hedef:[5,10,20,30].indexOf(o.hedef) >= 0 ? o.hedef : 10 };
  }
  function sbListe(d,kat) {
    return d.tekrar.filter(function (id) { return typeof id === 'string' && (!kat || id.split(':')[0] === kat); });
  }
  function sbBaslat(kat,tekrar) {
    SB.kat = kat; SB.tekrarMod = tekrar; SB.q = null; SB.silEmin = false;
    sbYeni(); soruCiz();
  }
  function sbPanel(d,katlar) {
    var hedef = el('select', { 'aria-label':'Günlük soru hedefi', on:{change:function (e) {
      var son = sbDurum(); son.hedef = Number(e.target.value); sakla(SB_SAKLA,son); soruCiz();
    }}}, [5,10,20,30].map(function (n) { return el('option',{value:n,selected:n===d.hedef,text:n+' soru'}); }));
    var ust = el('div',{class:'sb-gun'},[
      el('div',{class:'sb-satir'},[el('strong',{text:d.bugun>=d.hedef?'Günlük hedef tamamlandı':'Günlük hedef'}),hedef]),
      el('div',{class:'sb-satir'},[el('span',{text:'Bugün '+d.bugun+' / '+d.hedef}),el('span',{text:d.t?'Genel başarı %'+Math.round(100*d.d/d.t):'İlk sorunu çöz'})]),
      el('progress',{max:d.hedef,value:Math.min(d.bugun,d.hedef),'aria-label':'Günlük hedef ilerlemesi'})
    ]);
    var detay = el('details',{class:'sb-detay'},[el('summary',{text:'Konu bazında ilerlemem'})]);
    katlar.slice(1).forEach(function (k) {
      var o = d.konular[k.id] || {t:0,d:0}, n = sbListe(d,k.id).length;
      var oran = o.t ? Math.round(o.d*100/o.t) : 0;
      detay.appendChild(el('div',{class:'sb-konu'},[
        el('div',{class:'sb-satir'},[el('strong',{text:k.ad}),el('span',{text:o.t?'%'+oran:'—'})]),
        el('progress',{value:oran,max:100,'aria-label':k.ad+' doğru oranı'}),
        el('div',{class:'sb-satir'},[el('span',{text:o.t?o.d+' doğru · '+(o.t-o.d)+' yanlış':'Henüz çözülmedi'}),
          tus(n?'Tekrar et ('+n+')':'Çalış','sb-calis',function () { sbBaslat(k.id,!!n); })])
      ]));
    });
    detay.appendChild(el('p',{class:'note',text:'Her yanıt bir deneme sayılır. Konu sonuçları v87 ile başlar. Genel başarı önceki yanıtları da içerir. İlerleme bu tarayıcıda saklanır.'}));
    return el('div',{class:'card sb-panel'},[ust,detay]);
  }
  function sbKaynak() {
    var ter = window.Sozluk && window.Sozluk.terimler ? window.Sozluk.terimler() : [];
    if (!ter.length) ter = window.SOZLUK_TEMEL || [];
    var ek = (U.icerikOnek ? U.icerikOnek('sb.soru.') : []).map(function (x) {
      var a = x.alanlar || {}, l = [];
      ['a', 'b', 'c', 'd'].forEach(function (h) { if (a[h] && String(a[h]).trim()) l.push([h, String(a[h]).trim()]); });
      var di = l.map(function (z) { return z[0]; }).indexOf(a.dogru);
      return { id: x.anahtar.slice('sb.soru.'.length), soru: a.soru, secenekler: l.map(function (z) { return z[1]; }), dogru: di, aciklama: a.aciklama, kaynak: a.kaynak };
    }).filter(function (e) { return e.soru && e.secenekler.length >= 2 && e.dogru >= 0; });
    return { terimler: ter, OH: window.OdyoHesap, MK: window.MaskelemeKural, ek: ek, M: V.soru };
  }
  function sbYeni() {
    var K = sbKaynak(), d = sbDurum(), id = null;
    var tekrar = sbListe(d,SB.kat);
    SB.tekrarBitti = false;
    if (SB.tekrarMod) {
      if (tekrar.length > 1 && tekrar[0] === SB.son) tekrar.push(tekrar.shift());
      SB.secildi = null;
      for (var t = 0; t < tekrar.length; t++) {
        SB.q = A.soruUret(K,tekrar[t]);
        if (SB.q) { SB.son = SB.q.id; return; }
      }
      SB.tekrarMod = false; SB.tekrarBitti = true; return;
    }
    else if (tekrar.length && Math.random() < 0.25) {
      var aday = tekrar[Math.floor(Math.random() * tekrar.length)];
      if (aday !== SB.son) id = aday;
    }
    for (var i = 0; i < 20 && !SB.q; i++) {
      if (!id) { id = A.soruSec(K, SB.kat || null); if (id && id === SB.son && i < 5) { id = null; continue; } }
      SB.q = id ? A.soruUret(K, id) : null;
      if (!SB.q) id = null;
    }
    SB.secildi = null; if (SB.q) SB.son = SB.q.id;
  }
  function sbCevap(i) {
    if (SB.secildi != null) return;
    SB.secildi = i;
    var d = sbDurum(), dogru = i === SB.q.dogru;
    d.t++; d.bugun++; if (dogru) d.d++;
    var konu = d.konular[SB.q.kat] || {t:0,d:0};
    konu.t++; if (dogru) konu.d++;
    d.konular[SB.q.kat] = konu;
    if (dogru) d.tekrar = d.tekrar.filter(function (x) { return x !== SB.q.id; });
    else {
      d.tekrar = d.tekrar.filter(function (id) { return id !== SB.q.id; });
      d.tekrar.push(SB.q.id);
    }
    sakla(SB_SAKLA, d);
    if (dogru) SB.oturum.d++; else SB.oturum.y++;
    soruCiz();
  }
  function soruCiz() {
    var M = V.soru, kok = $('al-sb-kok'), K = sbKaynak(), d = sbDurum();
    var katlar = [{ id: '', ad: M.tumu }].concat(A.KATEGORILER.filter(function (k) { return A.kategoriVar(K, k); }).map(function (k) { return { id: k, ad: M['k_' + k] }; }));
    var kalan = sbListe(d,SB.kat).length;
    var parca = [sbPanel(d,katlar),el('p', { 'class': 'al-etiket', text: M.kategori }),
      secim(katlar, SB.kat, function (k) { sbBaslat(k,false); }, 'al-kaydir'),
      el('div', { 'class': 'al-dugmeler' }, [
        tus(SB.tekrarMod ? 'Tekrardan çık' : SB.q ? M.sonraki : M.basla, 'primary', function () { sbBaslat(SB.kat,false); }),
        tus(yaz(M.tekrar, { n: kalan }), SB.tekrarMod ? 'al-acik' : '', function () { sbBaslat(SB.kat,true); }, { disabled: !kalan || SB.tekrarMod })
      ])];
    if (SB.tekrarBitti) parca.push(el('p', { 'class': 'al-geri iyi', role:'status', text: kalan ? 'Bu sorular şu anda kullanılamıyor.' : 'Seçili konularda tekrar edilecek soru kalmadı.' }));
    if (SB.q) {
      var q = SB.q, bitti = SB.secildi != null;
      var kids = [el('p', { 'class': 'al-sb-kat', text: M['k_' + q.kat] || '' }), el('p', { 'class': 'al-sb-soru', text: q.soru })];
      if (q.alinti) kids.push(el('blockquote', { 'class': 'al-sb-alinti', text: q.alinti }));
      kids.push(el('div', { 'class': 'al-sb-secenekler' }, q.secenekler.map(function (s, i) {
        var sinif = 'al-sb-sec' + (bitti ? (i === q.dogru ? ' al-dogru' : i === SB.secildi ? ' al-yanlis' : '') : '');
        return el('button', { type: 'button', 'class': sinif, disabled: bitti && i !== q.dogru && i !== SB.secildi ? true : null, on: { click: function () { sbCevap(i); } } }, [el('span', { 'class': 'al-sb-harf', text: 'ABCD'.charAt(i) }), el('span', { text: s })]);
      })));
      if (bitti) {
        var dg = SB.secildi === q.dogru;
        kids.push(el('p', { 'class': 'al-geri ' + (dg ? 'iyi' : 'kotu'), text: dg ? M.dogru : M.yanlis + ' ' + yaz(M.dogruCevap, { c: q.secenekler[q.dogru] }) }));
        if (q.aciklama) kids.push(el('p', { text: q.aciklama }));
        if (q.kaynak) kids.push(el('p', { 'class': 'note', text: M.kaynakEtiket + ': ' + q.kaynak }));
        kids.push(el('div', { 'class': 'al-dugmeler' }, [tus(SB.tekrarMod && !kalan ? 'Tekrarı tamamla' : M.sonraki, 'primary', function () { sbBaslat(SB.kat,SB.tekrarMod); })]));
      }
      parca.push(el('div', { 'class': 'card al-sb-kart' }, kids));
    }
    parca.push(el('p', { 'class': 'al-skor', text: yaz(M.oturum, { d: SB.oturum.d, y: SB.oturum.y }) }));
    if (d.t) parca.push(el('div', { 'class': 'al-dugmeler al-sb-ist' }, [el('span', { 'class': 'note', text: yaz(M.istatistik, { t: d.t, y: Math.round(d.d / d.t * 100) }) }),
      tus(SB.silEmin ? M.sifirlaEmin : M.sifirla, 'al-sil', function () { if (!SB.silEmin) { SB.silEmin = true; soruCiz(); return; } SB.silEmin = false; SB.oturum = {d:0,y:0}; SB.tekrarMod = SB.tekrarBitti = false; SB.q = null;
      sakla(SB_SAKLA,{hedef:sbDurum().hedef}); soruCiz(); })]));
    if (U.yonetici) parca.push(sbEkForm(M, K.ek));
    kok.replaceChildren.apply(kok, parca);
  }
  // Yönetici: soru ekle (icerik/sb.soru.<kimlik> → { alanlar: { soru, a, b, c, d, dogru, aciklama, kaynak } })
  function sbEkForm(M, ekler) {
    var g = {}, msj = el('p', { 'class': 'msg', role: 'status', text: SB.ekMesaj || '' });
    function alan(ad, id, cok) { g[id] = el(cok ? 'textarea' : 'input', { id: 'al-sb-ek-' + id, maxlength: '600' }); if (!cok) g[id].setAttribute('type', 'text'); return el('div', { 'class': 'fld' }, [el('label', { 'for': 'al-sb-ek-' + id, text: ad }), g[id]]); }
    var dogru = el('select', { id: 'al-sb-ek-dogru' }, ['a', 'b', 'c', 'd'].map(function (h) { return el('option', { value: h, text: h.toUpperCase() }); }));
    var kids = [el('summary', { text: M.ekBaslik }), alan(M.ekSoru, 'soru', true)];
    ['a', 'b', 'c', 'd'].forEach(function (h) { kids.push(alan(yaz(M.ekSecenek, { h: h.toUpperCase() }), h)); });
    kids.push(el('div', { 'class': 'fld' }, [el('label', { 'for': 'al-sb-ek-dogru', text: M.ekDogru }), dogru]), alan(M.ekAciklama, 'aciklama', true), alan(M.ekKaynak, 'kaynak'));
    kids.push(el('div', { 'class': 'al-dugmeler' }, [tus(M.ekKaydet, 'primary', function () {
      var a = { dogru: dogru.value }; Object.keys(g).forEach(function (k) { var v = g[k].value.trim(); if (v) a[k] = v; });
      var dolu = ['a', 'b', 'c', 'd'].filter(function (h) { return a[h]; });
      if (!a.soru || dolu.length < 2 || !a.kaynak || !a[a.dogru]) { msj.textContent = M.ekEksik; msj.className = 'msg err'; return; }
      if (!U.db) { msj.textContent = M.ekHata; msj.className = 'msg err'; return; }
      U.db.collection('icerik').doc('sb.soru.' + Date.now().toString(36)).set({ alanlar: a, guncelleme: Date.now() })
        .then(function () { SB.ekMesaj = M.ekKaydedildi; soruCiz(); }, function () { msj.textContent = M.ekHata; msj.className = 'msg err'; });
    })]), msj);
    if (ekler.length) kids.push(el('h3', { text: yaz(M.ekListe, { n: ekler.length }) }), el('ul', { 'class': 'al-sb-ekler' }, ekler.map(function (e) {
      var b = tus(M.ekSil, 'al-sil', function () {
        if (b.getAttribute('data-emin') !== '1') { b.setAttribute('data-emin', '1'); b.textContent = M.ekSilEmin; return; }
        if (U.db) U.db.collection('icerik').doc('sb.soru.' + e.id).delete();
      });
      return el('li', {}, [el('span', { text: e.soru }), b]);
    })));
    return el('details', { 'class': 'card al-sb-ek', open: SB.ekMesaj ? true : null }, kids);
  }

  /* =====================================================================
     4) SD / SRT hesaplayıcı
     ===================================================================== */
  var SD_SAKLA = 'odybot:sdsrt';
  var taraflar = ['sag','sol'];
  function yeniKulak(k) {
    var o = oku(SD_SAKLA, {});
    var ayar = o[k] || o;
    return {
      ayar: { sdN:ayar.sdN || 25, srtN:ayar.srtN || 4 },
      sd:{yanitlar:[], sunum:''}, srt:{duzeyler:[], db:40, sso:''},
      mcl:{db:'', kayit:null, iz:[]}, ucl:{db:'', kayit:null, iz:[]}
    };
  }
  var olcum = { sag:yeniKulak('sag'), sol:yeniKulak('sol') };
  var SD = {sek:'sd', kulak:'sag', gecmis:[]}, SDA;
  function sdAyarSakla() { sakla(SD_SAKLA,{sag:olcum.sag.ayar, sol:olcum.sol.ayar}); }
  function konusmaVerisi(o) {
    var v = {}, h = A.sdHesap(o.sd.yanitlar,o.ayar.sdN);
    if (h.bitti) {
      v.sds = h.yuzde;
      v.sdSay = { d:h.dogru, t:h.verilen };
      var db = Number(o.sd.sunum);
      if (o.sd.sunum !== '' && Number.isInteger(db) && db >= -10 && db <= 120) v.sunum = db;
    }
    var srt = A.srtHesap(o.srt.duzeyler,o.ayar.srtN).sonYari;
    if (srt != null) {
      v.srt = srt;
      v.srtDuzey = o.srt.duzeyler.map(function (u) {
        var x = A.sdHesap(u.yanitlar);
        return [u.db,x.dogru,x.verilen];
      });
    }
    if (o.mcl.kayit != null) v.mcl = o.mcl.kayit;
    if (o.ucl.kayit === 'yok') v.uclYok = true;
    else if (o.ucl.kayit != null) v.ucl = o.ucl.kayit;
    return v;
  }
  function degerler(v) {
    function db(x) { return x == null ? '—' : x+' dB'; }
    return { SD:v.sds == null ? '—' : '%'+v.sds, SRT:db(v.srt), MCL:db(v.mcl),
      UCL:v.uclYok ? 'Ulaşılamadı' : db(v.ucl) };
  }
  function kulakPanel(k) {
    var o = olcum[k], v = konusmaVerisi(o), d = degerler(v);
    if (o.sd.yanitlar.length && v.sds == null) d.SD = o.sd.yanitlar.length+'/'+o.ayar.sdN+' kelime';
    if (o.srt.duzeyler.length && v.srt == null) d.SRT = 'Eşik yok';
    var satir = Object.keys(d).map(function (ad) {
      return el('span',{class:SD.sek===ad.toLowerCase()?'ko-aktif':''},[ad,el('b',{text:d[ad]})]);
    });
    satir.unshift(el('strong',{text:kulakAd(k)+' kulak'}));
    return el('button',{type:'button',class:'ko-taraf '+k,'aria-pressed':String(SD.kulak===k),
      on:{click:function () { SD.kulak=k; SD.aktar=null; sdCiz(); }}},satir);
  }
  function kelimeler(yan,n) {
    return el('div',{class:'ko-kelimeler','aria-label':'Yanıtı düzeltmek için kelimeye dokun'},
      Array.from({length:n},function (_,i) {
        var y=yan[i];
        if (!y) return el('span',{text:i+1,'aria-hidden':'true'});
        return el('button',{type:'button',class:y==='d'?'iyi':'kotu',text:(y==='d'?'✓':'×')+(i+1),
          'aria-label':(i+1)+'. kelime, '+(y==='d'?'doğru':'yanlış')+', değiştir',
          on:{click:function () { yan[i]=y==='d'?'c':'d'; SD.aktar=null; sdCiz(); }}});
      }));
  }
  var kilavuz = {
    sd:['Konuşmayı ayırt etme','Uygun sunum düzeyinde standart kelime listesini kullan. “Duyduğunuz kelimeyi tekrar edin.” Her yanıtı işaretle. SD, doğru sayısının sunulan kelime sayısına oranıdır. İşaretlenen bir kelimeye dokunarak düzeltebilirsin.'],
    srt:['Konuşmayı alma eşiği','“Sesi çok hafif duysanız da kelimeyi tekrar edin.” Tanıtılmış, uygun konuşma materyaliyle düzey başına yanıtları kaydet. Bu panelde son tamamlanan ve tam %50 doğru yanıt alınan düzey raporlanır.'],
    mcl:['En rahat dinleme düzeyi','Kalibre odyometrede sürekli konuşma materyali için “Bu ses uzun süre dinlemek için nasıl?” diye sor. Kişinin en rahat bulduğu düzeyi doğrulayıp kaydet. Tek bir SD skorundan MCL çıkarılamaz.'],
    ucl:['Rahatsız edici ses düzeyi','Klinik protokole göre konuşma uyaranı için “Ses rahatsız edici olduğunda hemen işaret verin.” İlk rahatsızlıkta sunumu durdur. Ağrı bekleme. Güvenli sınırda yanıt yoksa Ulaşılamadı seç. Bu panel yalnızca sonuç kaydeder, ses üretmez.']
  };
  function duzeyPaneli() {
    var mcl=SD.sek==='mcl', tur=SD.sek.toUpperCase(), o=olcum[SD.kulak][SD.sek];
    var g=el('input',{type:'number',min:-10,max:120,step:1,inputmode:'numeric',value:o.db,id:'ko-db',placeholder:'dB HL'});
    var hata=el('p',{class:'note',role:'alert'});
    g.addEventListener('input',function () { o.db=g.value; hata.textContent=''; });
    function okuDb() {
      if (!g.value || !g.validity.valid) { hata.textContent='−10 ile 120 arasında tam sayı gir.'; return null; }
      return Number(g.value);
    }
    function kaydet(yok) {
      var db=yok?'yok':okuDb();
      if (db==null) return;
      o.kayit=db;
      if (yok) o.db='';
      SD.aktar=null; sdCiz();
    }
    function adim(n) {
      var x=okuDb();
      if (x!=null) g.value=o.db=String(Math.min(120,Math.max(-10,x+n)));
    }
    var secenekler=mcl?['Çok kısık','Biraz kısık','Rahat','Biraz yüksek','Çok yüksek']:['Rahatsız etmiyor','Yüksek','Rahatsız edici'];
    var parca=[el('label',{for:'ko-db',text:'Ölçülen konuşma düzeyi (dB HL)'}),
      el('div',{class:'ko-db'},[mcl?tus('−5','',function(){adim(-5);}):null,g,mcl?tus('+5','',function(){adim(5);}):null]),
      hata,el('span',{class:'note',text:'İsteğe bağlı yanıt geçmişi · Yalnızca bu oturumda'}),
      el('div',{class:'al-dugmeler'},secenekler.map(function (ad) {
        return tus(ad,'',function () {
          var x=okuDb(); if (x==null) return;
          o.iz.unshift(x+' dB HL · '+ad); sdCiz();
        });
      })),
      el('div',{class:'al-dugmeler'},[
        tus(tur+' kaydet','primary',function () { kaydet(false); }),
        !mcl?tus('Ulaşılamadı','',function () { kaydet(true); }):null,
        tus('Temizle','',function () {
          if (confirm(kulakAd(SD.kulak)+' '+tur+' sonucu ve yanıt geçmişi temizlensin mi?')) {
            olcum[SD.kulak][SD.sek]={db:'',kayit:null,iz:[]}; SD.aktar=null; sdCiz();
          }
        })
      ])];
    if (o.kayit!=null) parca.push(el('p',{class:'al-geri iyi',role:'status',text:'Panele kaydedildi · '+tur+' '+(o.kayit==='yok'?'ulaşılamadı':o.kayit+' dB HL')}));
    if (o.iz.length) parca.push(el('ol',{class:'ko-iz'},o.iz.map(function (x) { return el('li',{text:x}); })));
    return [el('div',{class:'card ko-duzey'},parca)];
  }
  function topluVeri() {
    var veri={}, metin=[];
    taraflar.forEach(function (k) {
      var v=konusmaVerisi(olcum[k]);
      if (!Object.keys(v).length) return;
      veri[k]=v;
      var d=degerler(v);
      var l=Object.keys(d).filter(function (ad) { return d[ad]!=='—'; }).map(function (ad) { return ad+' '+d[ad]; });
      if (v.sunum!=null) l.push('Sunum '+v.sunum+' dB');
      metin.push(kulakAd(k)+' · '+l.join(', '));
    });
    return { paket:veri, ozet:metin.join('\n') };
  }
  function kulakAd(k) { return k === 'sag' ? V.sdsrt.sag : V.sdsrt.sol; }
  function sayiAlan(id, etiket, deger, degisti, ek) {
    var g = el('input', { id: id, type: 'number', inputmode: 'numeric', min: ek && ek.min != null ? ek.min : 1, max: ek && ek.max || 200, step: ek && ek.step || 1, value: deger });
    g.addEventListener('change', function () { degisti(g.value); });
    return el('div', { 'class': 'fld al-sayi' }, [el('label', { 'for': id, text: etiket }), g]);
  }
  var topluAdimlar = new WeakMap(), ipucuGosterildi = false, ipucuIzleyici;
  function yanitEkle(liste, kod, adet) {
    if (adet > 1) {
      var adimlar = topluAdimlar.get(liste) || [];
      adimlar.push({ once: liste.length, son: liste.length + adet });
      topluAdimlar.set(liste, adimlar);
    }
    for (var i = 0; i < adet; i++) liste.push(kod);
    SD.aktar = null;
    sdCiz();
    if (adet > 1) {
      var kok = panelKoku();
      kok.querySelector('.al-sayac').classList.add('al-tamamla');
      var bildirim = el('span', { 'class':'al-hizli-not al-hizli-son', role:'status',
        text: adet + ' yanıt dolduruldu. Geri al ile kaldırabilirsin.' });
      kok.querySelector('.al-yanit').appendChild(bildirim);
      setTimeout(function () { bildirim.remove(); }, 3000);
    }
  }
  function yanitGeri(liste) {
    var adimlar = topluAdimlar.get(liste);
    if (adimlar && adimlar.length && adimlar[adimlar.length-1].son === liste.length) {
      liste.length = adimlar.pop().once;
    } else liste.pop();
    SD.aktar = null;
  }
  function yanitTuslari(M, kalan, ekle) {
    var sure = 1200, gecikme = 350;
    var ipucu = 'Tek yanıt için dokun. Kalanları doldurmak için çizgi dolana kadar basılı tutup bırak.';
    var grup = el('div', { 'class':'al-yanit' });
    function dugme(kod, ad, renk) {
      var b = el('button', { type:'button', 'class':'al-y ' + renk, disabled:kalan <= 0,
        'aria-label':ad, 'aria-description':ipucu, draggable:'false' });
      var baslangic;
      function dur() {
        baslangic = null;
        b.classList.remove('al-basili');
        window.removeEventListener('blur', dur);
        document.removeEventListener('visibilitychange', dur);
      }
      function disarida(e) {
        var r = b.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom ||
          Math.hypot(e.clientX - baslangic.clientX, e.clientY - baslangic.clientY) > 18;
      }
      function engelle(e) { if (e.cancelable) e.preventDefault(); }
      ['contextmenu','selectstart','dragstart'].forEach(function (tip) { b.addEventListener(tip, engelle); });
      b.addEventListener('touchstart', engelle, {passive:false});
      b.addEventListener('pointerdown', function (e) {
        if (!e.isPrimary || e.button !== 0 || b.disabled) return;
        engelle(e);
        var not = grup.querySelector('.al-hizli-not');
        if (not) not.remove();
        baslangic = e;
        b.setPointerCapture(e.pointerId);
        window.addEventListener('blur', dur);
        document.addEventListener('visibilitychange', dur);
        if (kalan > 1) {
          b.style.setProperty('--al-gecikme', gecikme + 'ms');
          b.style.setProperty('--al-sure', (sure - gecikme) + 'ms');
          b.classList.add('al-basili');
        }
      });
      b.addEventListener('pointermove', function (e) {
        if (baslangic && e.pointerId === baslangic.pointerId && disarida(e)) dur();
      });
      b.addEventListener('pointerup', function (e) {
        if (!baslangic || e.pointerId !== baslangic.pointerId) return;
        var iptal = disarida(e) || document.hidden || !b.getClientRects().length;
        var uzun = e.timeStamp - baslangic.timeStamp >= sure;
        dur();
        if (!iptal) ekle(kod, uzun ? kalan : 1);
      });
      b.addEventListener('pointercancel', dur);
      b.addEventListener('lostpointercapture', dur);
      // Klavye ve yardımcı teknoloji tıklamaları tek yanıt ekler.
      b.addEventListener('click', function (e) {
        if (b.isConnected && (e.detail === 0 || !window.PointerEvent)) ekle(kod, 1);
      });
      return b;
    }
    grup.append(dugme('d', M.tekrarEtti, 'iyi'), dugme('c', M.cevapYok, 'kotu'));
    if (ipucuIzleyici) ipucuIzleyici.disconnect();
    if (!ipucuGosterildi && kalan > 1 && window.IntersectionObserver) {
      ipucuIzleyici = new IntersectionObserver(function (kayitlar, izleyici) {
        if (!kayitlar.some(function (k) { return k.isIntersecting; }) || !grup.isConnected || ipucuGosterildi) return;
        izleyici.disconnect();
        ipucuGosterildi = true;
        var not = el('span', { 'class':'al-hizli-not', role:'status', text:ipucu });
        grup.appendChild(not);
        setTimeout(function () { not.remove(); }, 4500);
      }, {rootMargin:'0px 0px -80px 0px'});
      ipucuIzleyici.observe(grup);
    }
    return grup;
  }
  // Vaka formunu yerinde tut. Kütüphanedeki yarım ölçümleri vakaya taşıma.
  var vakaPaneli = null;
  function panelKoku() { return vakaPaneli ? vakaPaneli.kok : $('al-sd-kok'); }
  window.OdyoKonusmaAc = function (oturum, ad, aktar, form) {
    if (vakaPaneli) return;
    var eskiSD = SD, eskiOlcum = olcum;
    SD = oturum.sd || {sek:'sd', kulak:'sag', gecmis:[]};
    olcum = oturum.olcum || {sag:yeniKulak('sag'), sol:yeniKulak('sol')};
    var kok = el('div',{class:'stack'});
    var pencere = el('dialog',{class:'ko-pencere','aria-labelledby':'ko-baslik'},[
      el('div',{class:'ko-ust'},[
        el('div',null,[el('strong',{id:'ko-baslik',text:V.sdsrt.baslik}),el('small',{text:ad})]),
        tus('Kapat','',kapat)
      ]), kok, el('p',{class:'note',text:form?'Sonuçları forma aktardıktan sonra vakayı kaydet.':'Aktardığın sonuçlar bu vakaya kaydedilir.'})
    ]);
    var alanlar = form && $('v-konusma-degerleri');
    if (alanlar) {
      alanlar.open = false;
      alanlar.hidden = false;
      pencere.appendChild(alanlar);
    }
    function kapat() {
      if (!pencere.isConnected) return;
      window.removeEventListener('hashchange',kapat);
      oturum.sd = SD; oturum.olcum = olcum;
      SD = eskiSD; olcum = eskiOlcum; SDA = olcum[SD.kulak].ayar;
      vakaPaneli = null;
      if (alanlar) {
        alanlar.hidden = true;
        alanlar.open = false;
        $('v-ek').before(alanlar);
      }
      pencere.close(); pencere.remove();
    }
    vakaPaneli = {kok:kok, form:form, aktar:aktar, kapat:kapat};
    pencere.addEventListener('cancel',function (e) { e.preventDefault(); kapat(); });
    window.addEventListener('hashchange',kapat);
    document.body.appendChild(pencere);
    sdCiz(); pencere.showModal();
  };
  function vakaAktar(d,tur) {
    var panel = vakaPaneli, paket = d.paket || {};
    if (!d.paket) paket[SD.kulak] = d.alanlar;
    var hata = el('span',{role:'alert'});
    var dugme = tus((d.paket?'Tüm sonuçları':tur.toUpperCase()+' sonucunu')+
      (panel.form?' forma aktar':' bu vakaya kaydet'),'primary',function () {
      dugme.disabled = true;
      Promise.resolve().then(function () { return panel.aktar(paket); }).then(function (ok) {
        if (ok) panel.kapat();
        else dugme.disabled = false;
      },function () {
        dugme.disabled = false;
        hata.textContent = 'Aktarılamadı. Vakanın güncel olduğunu ve depolama alanını kontrol et.';
      });
    });
    return el('div',{class:'stack'},[el('small',{class:'ko-ozet',text:d.ozet}),dugme,hata]);
  }
  function sdCiz() {
    var M=V.sdsrt, kok=panelKoku(), o=olcum[SD.kulak];
    SDA=o.ayar; SD.sd=o.sd; SD.srt=o.srt;
    var bilgi=kilavuz[SD.sek];
    var parca=[el('div',{class:'ko-kulaklar'},taraflar.map(kulakPanel)),
      secim(Object.keys(kilavuz).map(function (id) {return {id:id,ad:id.toUpperCase()};}),SD.sek,function (s) {
        SD.sek=s; SD.aktar=null; sdCiz();
      },'al-mod'),
      el('details',{class:'ko-rehber'},[el('summary',{text:kulakAd(SD.kulak)+' · '+bilgi[0]}),
        el('p',{text:bilgi[1]}),el('small',{text:'Kaynak: Katz ve ark., Handbook of Clinical Audiology, 7. baskı, konuşma odyometrisi.'})])];
    var v=konusmaVerisi(o);
    if (v.srt!=null && v.ucl!=null) parca.push(el('p',{class:'note',text:v.ucl<v.srt?'UCL, SRT’den düşük. Ölçümleri kontrol et.':'Konuşma dinamik aralığı (UCL − SRT) '+(v.ucl-v.srt)+' dB · Aynı uyaran ve koşullarda yorumla.'}));
    if (v.mcl!=null && v.ucl!=null && v.mcl>=v.ucl) parca.push(el('p',{class:'al-geri kotu',text:'MCL, UCL’ye eşit veya daha yüksek. Değerleri kontrol et.'}));
    parca=parca.concat(SD.sek==='sd'?sdParca(M):SD.sek==='srt'?srtParca(M):duzeyPaneli());
    var paket=topluVeri();
    if (paket.ozet) parca.push(aktarParca(M,'hepsi',paket));
    if (!vakaPaneli) parca.push(tus('Yeni hasta','ko-temizle',function () {
      if (!confirm('İki kulağın paneldeki ölçümleri ve oturum geçmişi temizlensin mi? Vakalarım kayıtları korunur.')) return;
      olcum={sag:yeniKulak('sag'),sol:yeniKulak('sol')};
      SD.kulak='sag'; SD.aktar=null; SD.gecmis=[]; sdCiz();
    }));
    if (SD.gecmis.length) parca.push(el('div', { 'class': 'card' }, [el('h3', { text: M.gecmis }), el('ul', { 'class': 'al-gecmis' }, SD.gecmis.map(function (g) { return el('li', { 'class': g.kulak, text: g.metin }); })), el('p', { 'class': 'note', text: M.gecmisNot })]));
    kok.replaceChildren.apply(kok, parca);
  }
  /* ---------- Vakalarım'a aktar (2026-12-08) ----------
     SD.aktar = { tur: 'sd'|'srt', vakalar: [...]|null, ara: '', onay: vaka kimliği|null, sonuc: {id, kimlik}|null, hata }
     Yeni vaka: Vakalarım'ın taslak formu dolu açılır (kimliği kullanıcı yazar). Var olan vaka: OdyoVakalar.konusmaEkle. */
  function aktarParca(M, tur, d) {
    if (vakaPaneli) return vakaAktar(d,tur);
    var ak = SD.aktar && SD.aktar.tur === tur && SD.aktar.kulak === SD.kulak ? SD.aktar : null;
    var vk = window.OdyoVakalar, vka = window.OdyoVaka;
    if (!ak) return el('div', { 'class': 'al-dugmeler' }, [tus(d.paket ? 'Toplu aktar · Vakalarım' : M.aktar+' · '+tur.toUpperCase(), 'al-acik', function () {
      SD.aktar = { tur: tur, kulak: SD.kulak, vakalar: null, ara: '', onay: null, sonuc: null, hata: '' }; sdCiz();
      if (vka && vka.hepsi) vka.hepsi().then(function (l) { if (SD.aktar) { SD.aktar.vakalar = l; sdCiz(); } }, function () { if (SD.aktar) { SD.aktar.vakalar = []; sdCiz(); } });
    }, { disabled: !(vk && vk.konusmaEkle) })]);
    var k = SD.kulak, parca = [el('h3', { text: d.paket ? 'Toplu aktarım · Tamamlanan sonuçlar' : M.aktarBaslik }), el('p', { 'class': 'al-aktar-ozet ' + k, text: d.ozet })];
    if (ak.sonuc) {
      parca.push(el('p', { 'class': 'al-geri iyi', role: 'status', text: yaz(M.aktarTamam, { v: ak.sonuc.kimlik }) }),
        el('div', { 'class': 'al-dugmeler' }, [tus(M.aktarAc, 'primary', function () { var id = ak.sonuc.id; SD.aktar = null; location.hash = '#vakalarim/v/' + id; })]));
      return el('div', { 'class': 'card al-aktar' }, parca);
    }
    parca.push(el('div', { 'class': 'al-dugmeler' }, [
      tus(M.aktarYeni, 'primary', function () {
        var kon = {}; if (!d.paket) kon[k] = JSON.parse(JSON.stringify(d.alanlar));
        var taslak = { baslik: M.aktarTaslakBaslik, notlar: M.aktarTaslakNot, konusma: kon, paket:d.paket };
        SD.aktar = null;
        window.addEventListener('hashchange', function bir() { window.removeEventListener('hashchange', bir); setTimeout(function () { vk.taslakAc(taslak); }, 0); });
        location.hash = '#vakalarim';
      }),
      tus(M.aktarKapat, '', function () { SD.aktar = null; sdCiz(); })
    ]));
    parca.push(el('p', { 'class': 'al-etiket', text: M.aktarVar }));
    if (ak.vakalar == null) parca.push(el('p', { 'class': 'note', text: '…' }));
    else if (!ak.vakalar.length) parca.push(el('p', { 'class': 'note', text: M.aktarBos }));
    else {
      if (ak.vakalar.length > 6) {
        var ara = el('input', { type: 'search', id: 'al-aktar-ara', placeholder: M.aktarAra, value: ak.ara, 'aria-label': M.aktarAra });
        ara.addEventListener('input', function () { ak.ara = ara.value; var p = ara.selectionStart; sdCiz(); var y = $('al-aktar-ara'); if (y) { y.focus(); try { y.setSelectionRange(p, p); } catch (e) {} } });
        parca.push(el('div', { 'class': 'fld' }, [ara]));
      }
      var q = (ak.ara || '').toLocaleLowerCase('tr');
      var liste = ak.vakalar.filter(function (v) { return !q || String(v.kimlik).toLocaleLowerCase('tr').indexOf(q) >= 0; }).slice(0, 40);
      parca.push(el('ul', { 'class': 'al-aktar-liste' }, liste.map(function (v) {
        var kn = v.konusma && v.konusma[k], var_ = d.paket ? vk.cakisanKonusma(v,d.paket) : d.mevcut(kn), onay = ak.onay === v.id;
        return el('li', null, [el('button', { type: 'button', 'class': 'al-aktar-vaka' + (onay ? ' onay' : ''), on: { click: function () {
          if (var_ && !onay) { ak.onay = v.id; sdCiz(); return; }
          (d.paket ? vk.konusmaPaketi(v.id,d.paket,v.guncelleme) : vk.konusmaEkle(v.id, k, d.alanlar)).then(function () {
            ak.sonuc = { id: v.id, kimlik: v.kimlik }; ak.hata = ''; sdCiz();
            if (U.bildirim) U.bildirim(yaz(M.aktarTamam, { v: v.kimlik }), 'tamam');
          }, function () { ak.hata = M.aktarHata; sdCiz(); });
        } } }, [el('b', { text: v.kimlik }), el('span', { text: (v.tarih || '') + (var_ ? ' · ' + (d.paket ? '' : kulakAd(k) + ': ') + var_ : '') }),
          onay ? el('small', { text: d.paket ? "Bu değerler değişecek. Onaylamak için yeniden dokun." : yaz(M.aktarUzerine, { x: var_ }) }) : null])]);
      })));
    }
    if (ak.hata) parca.push(el('p', { 'class': 'al-geri kotu', role: 'alert', text: ak.hata }));
    parca.push(el('p', { 'class': 'note', text: M.aktarNot }));
    return el('div', { 'class': 'card al-aktar' }, parca);
  }
  function sdParca(M) {
    var h = A.sdHesap(SD.sd.yanitlar, SDA.sdN);
    var ayar = el('div', { 'class': 'al-ayarlar' }, [
      sayiAlan('al-sd-n', M.kelimeSayisi, SDA.sdN, function (v) { var n = Math.round(Number(v)); if (n >= Math.max(1,SD.sd.yanitlar.length) && n <= 200) { SDA.sdN = n; sdAyarSakla(); SD.aktar=null; } sdCiz(); }),
      sayiAlan('al-sd-sunum', M.sunum, SD.sd.sunum, function (v) { SD.sd.sunum = v; SD.aktar=null; sdCiz(); }, { min: -10, max: 120, step: 5 })
    ]);
    var sayac = el('div', { 'class': 'card al-sayac ' + SD.kulak }, [
      el('p', { 'class': 'al-buyuk', text: yaz(M.ilerleme, { n: h.verilen, t: SDA.sdN }) }),
      el('div', { 'class': 'al-cubuk', 'aria-hidden': 'true' }, [el('span', { style: 'width:' + Math.min(100, h.verilen / SDA.sdN * 100) + '%' })]),
      el('p', { 'class': 'al-yuzde', text: h.yuzde == null ? ' ' : yaz(M.yuzde, { y: h.yuzde }) }),
      el('p', { 'class': 'note', text: yaz(M.dogruSay, { d: h.dogru, c: h.cevapYok + h.anlasilmadi }) })
    ]);
    var l = [ayar, sayac, yanitTuslari(M, SDA.sdN - h.verilen, function (y, adet) { yanitEkle(SD.sd.yanitlar, y, adet); })];
    l.push(kelimeler(SD.sd.yanitlar,SDA.sdN));
    if (h.bitti) l.push(el('p', { 'class': 'al-geri iyi al-sonuc', text: yaz(M.bitti, { y: h.sonYuzde, d: h.dogru, t: SDA.sdN }) }));
    l.push(el('div', { 'class': 'al-dugmeler' }, [
      tus(M.geriAl, '', function () { yanitGeri(SD.sd.yanitlar); sdCiz(); }, { disabled: !h.verilen }),
      h.bitti ? tus(M.yeni, 'primary', function () {
        SD.gecmis.unshift({ kulak: SD.kulak, metin: yaz(M.gecmisSd, { k: kulakAd(SD.kulak), db: SD.sd.sunum !== '' ? SD.sd.sunum + ' dB HL' : '—', y: h.sonYuzde, d: h.dogru, t: SDA.sdN }) });
        SD.sd.yanitlar = []; SD.aktar = null; sdCiz();
      }) : tus(M.sifirla, '', function () { if (confirm('Bu kulaktaki SD yanıtları temizlensin mi?')) { SD.sd.yanitlar = []; SD.aktar=null; sdCiz(); } }, { disabled: !h.verilen })
    ]));
    if (h.verilen) {
      var sun = Math.round(Number(SD.sd.sunum)), sunOk = SD.sd.sunum !== '' && sun >= -10 && sun <= 120;
      l.push(aktarParca(M, 'sd', {
        ozet: yaz(M.aktarOzetSd, { k: kulakAd(SD.kulak), y: h.yuzde, d: h.dogru, t: h.verilen, db: sunOk ? ' · ' + sun + ' dB HL' : '' }),
        alanlar: (function () { var o = { sds: h.yuzde, sdSay: { d: h.dogru, t: h.verilen } }; if (sunOk) o.sunum = sun; return o; })(),
        mevcut: function (kn) { return kn && kn.sds != null ? '%' + kn.sds : ''; }
      }));
    }
    l.push(el('p', { 'class': 'note', text: M.sdOneri }));
    return l;
  }
  function srtParca(M) {
    var S = SD.srt, N = SDA.srtN;
    var cur = S.duzeyler.filter(function (u) { return u.db === S.db; })[0];
    var yan = cur ? cur.yanitlar : [], h = A.sdHesap(yan, N), tamam = h.verilen >= N;
    var oneri = tamam ? A.srtOneri(S.db, yan) : null, sonuc = A.srtHesap(S.duzeyler, N);
    function ekle(y, adet) {
      // Yarım kalan bir düzeye dönüldüğünde son yanıt sırasını koru.
      if (!cur) cur = { db: S.db, yanitlar: [] };
      else S.duzeyler.splice(S.duzeyler.indexOf(cur), 1);
      S.duzeyler.push(cur);
      yanitEkle(cur.yanitlar, y, adet);
    }
    var l = [el('div', { 'class': 'al-ayarlar' }, [sayiAlan('al-srt-n', M.kelimeSayisiSrt, N, function (v) { var n = Math.round(Number(v)); if (n >= 1 && n <= 50 && S.duzeyler.every(function (u) {return u.yanitlar.length<=n;})) { SDA.srtN = n; sdAyarSakla(); SD.aktar=null; } sdCiz(); })]),
      el('div', { 'class': 'card al-sayac ' + SD.kulak }, [
        el('p', { 'class': 'al-etiket', text: M.duzey }),
        el('div', { 'class': 'al-duzey' }, [
          tus('−5', '', function () { S.db = Math.max(-10, S.db - 5); sdCiz(); }, { 'aria-label': M.azalt }),
          el('span', { 'class': 'al-buyuk', text: yaz(M.duzeyDb, { db: S.db }) }),
          tus('+5', '', function () { S.db = Math.min(120, S.db + 5); sdCiz(); }, { 'aria-label': M.artir })
        ]),
        el('p', { 'class': 'al-yuzde', text: yaz(M.ilerleme, { n: h.verilen, t: N }) + (h.yuzde == null ? '' : ' · ' + yaz(M.yuzde, { y: h.yuzde })) })
      ]),
      yanitTuslari(M, N - h.verilen, ekle), kelimeler(yan,N)];
    if (N % 2) l.unshift(el('p', {class:'note', role:'status', text:'Tam %50 için düzey başına çift sayıda kelime seç.'}));
    if (oneri) l.push(el('div', { 'class': 'al-oneri ' + (oneri.gecti ? 'iyi' : 'kotu') }, [el('span', { text: yaz(oneri.gecti ? M.oneriAzalt : M.oneriArtir, { db: oneri.db }) }),
      tus(yaz(M.duzeyDb, { db: oneri.db }) + ' →', 'primary', function () { S.db = Math.max(-10, Math.min(120, oneri.db)); sdCiz(); })]));
    l.push(el('div', { 'class': 'al-dugmeler' }, [
      tus(M.geriAl, '', function () { if (cur) { yanitGeri(cur.yanitlar); if (!cur.yanitlar.length) S.duzeyler = S.duzeyler.filter(function (u) { return u !== cur; }); } sdCiz(); }, { disabled: !h.verilen }),
      tus(M.sifirla, '', function () { if (confirm('Bu kulaktaki SRT düzeyleri temizlensin mi?')) { S.duzeyler = []; SD.aktar=null; sdCiz(); } }, { disabled: !S.duzeyler.length })
    ]));
    var siralar = S.duzeyler.slice().sort(function (a, b) { return b.db - a.db; });
    if (siralar.length) l.push(el('div', { 'class': 'card' }, [el('h3', { text: M.srtTablo }), el('ul', { 'class': 'al-duzeyler' }, siralar.map(function (u) {
      var x = A.sdHesap(u.yanitlar), gec = x.verilen >= N && x.dogru * 2 >= x.verilen;
      return el('li', { 'class': (x.verilen >= N ? (gec ? 'iyi' : 'kotu') : '') + (u.db === sonuc.sonYari ? ' srt' : '') }, [el('button', { type: 'button', 'class': 'al-duzey-git', text: yaz(M.srtSatir, { db: u.db, d: x.dogru, t: x.verilen, y: x.yuzde == null ? 0 : x.yuzde }), on: { click: function () { S.db = u.db; sdCiz(); } } })]);
    }))]));
    var srtKutu = [el('p', { 'class': 'al-buyuk', text: sonuc.sonYari == null ? M.srtYok : yaz(M.srtSonuc, { db: sonuc.sonYari }) })];
    srtKutu.push(sayiAlan('al-srt-sso', M.ssoGir, S.sso, function (v) { S.sso = v; sdCiz(); }, { min: -10, max: 120, step: 0.1 }));
    var u = sonuc.sonYari != null && S.sso !== '' ? A.srtUyum(sonuc.sonYari, Number(S.sso)) : null;
    if (u) srtKutu.push(el('p', { 'class': 'al-geri ' + (u.uyumlu ? 'iyi' : 'kotu'), text: yaz(u.uyumlu ? M.uyumVar : M.uyumYok, { sso: S.sso, srt: sonuc.sonYari }) }));
    if (sonuc.sonYari != null) srtKutu.push(el('div', { 'class': 'al-dugmeler' }, [tus(M.yeni, 'primary', function () {
      SD.gecmis.unshift({ kulak: SD.kulak, metin: yaz(M.gecmisSrt, { k: kulakAd(SD.kulak), db: sonuc.sonYari }) }); S.duzeyler = []; S.sso = ''; SD.aktar = null; sdCiz();
    })]));
    l.push(el('div', { 'class': 'card al-srt-sonuc ' + SD.kulak }, srtKutu));
    if (sonuc.sonYari != null) l.push(aktarParca(M, 'srt', {
      ozet: yaz(M.aktarOzetSrt, { k: kulakAd(SD.kulak), db: sonuc.sonYari }),
      alanlar: { srt: sonuc.sonYari, srtDuzey: S.duzeyler.map(function (u) { var x = A.sdHesap(u.yanitlar); return [u.db, x.dogru, x.verilen]; }).filter(function (x) { return x[2] > 0; }) },
      mevcut: function (kn) {
        if (!kn || kn.srt == null) return '';
        var db = kn.srtDuzey && kn.srtDuzey.length ? A.sonYari(kn.srtDuzey) : kn.srt;
        return db == null ? 'ölçüm geçmişi' : db + ' dB';
      }
    }));
    l.push(el('p', { 'class': 'note', text: M.srtKural }));
    return l;
  }

  window.addEventListener('hashchange', goster);
  window.addEventListener('odyo:metinler', goster);
  window.addEventListener('odyo:yetki', goster);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', goster); else goster();
  window.Alistirma = { goster: goster };
})();
