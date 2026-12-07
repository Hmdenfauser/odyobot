/* Ses laboratuvarı: Çocukta işitsel gelişim (#seslab/gelisim, 2026-12-07). Kütüphanesiz, 2D canvas.
   Dört sekme: Yaş yaş (anne karnından 6 yaşa; bebek canlandırması + konuşma balonları), Sesi bulma (lokalizasyon: yan → aşağı → yukarı),
   Refleksler (Moro, durma, irkilme, auropalpebral, yönelme, emme, derin nefes; dB çubukları), Basamaklar (fark etme → anlama; olgunlaşma).
   Bütün yazılar seslab-veri.js → gelisim (yönetici: icerik/sl.gelisim, sl.gelisim.<evre>, sl.gelisim.ref.<id>, sl.gelisim.bas.<id>).
   Renkler seslab.css → --sl-gl-*. Hesaplar (bakış yolu, satır ayrıştırma) ekrandan bağımsız: node testler/gelisim-test.js. */
(function (kok) {
  'use strict';

  /* ---------- ekrandan bağımsız hesaplar ---------- */
  // Sesin yeri → bakış hedefi (bebeğin sağ tarafı; x: yana, y: aşağı +)
  var HEDEF = { yan: { x: 1, y: 0 }, asagi: { x: 0.8, y: 0.8 }, yukari: { x: 0.8, y: -0.8 } };
  var DURUMLAR = ['d', 'i', 'y', 'r'];
  function yumusak(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  // durum: d doğrudan, i dolaylı (önce yana, sonra hedefe), y yalnızca yana döner, r aramaz. t: 0..1 → bakış {x, y}
  function bakis(durum, konum, t) {
    var h = HEDEF[konum] || HEDEF.yan, k;
    if (durum === 'r') return { x: 0, y: 0 };
    if (durum === 'y') { k = yumusak(t); return { x: h.x * k, y: 0 }; }
    if (durum === 'i') {
      if (t < 0.5) { k = yumusak(t / 0.5); return { x: h.x * k, y: 0 }; }
      k = yumusak((t - 0.5) / 0.5); return { x: h.x, y: h.y * k };
    }
    k = yumusak(t); return { x: h.x * k, y: h.y * k };
  }
  function satirlar(metin) {
    return String(metin || '').split('\n').map(function (s) { return s.split('|').map(function (x) { return x.trim(); }); })
      .filter(function (p) { return p.length >= 2 && p[0]; });
  }
  function bulTablo(metin) {
    return satirlar(metin).map(function (p) {
      function d(x) { return DURUMLAR.indexOf(x) >= 0 ? x : 'r'; }
      return { yas: p[0], yan: d(p[1]), asagi: d(p[2]), yukari: d(p[3]), db: p[4] || '' };
    });
  }
  function dbAralik(s) {
    var m = /^(\d+)\s*[-–]\s*(\d+)$/.exec(String(s || '').trim());
    if (m) return [+m[1], +m[2]];
    if (String(s) === 'esik') return 'esik';
    return null;
  }
  var hesap = { bakis: bakis, bulTablo: bulTablo, satirlar: satirlar, dbAralik: dbAralik, HEDEF: HEDEF, DURUMLAR: DURUMLAR };
  if (typeof module !== 'undefined' && module.exports) { module.exports = hesap; return; }

  /* ---------- ekran ---------- */
  function el(ad, oz, cocuklar) {
    var e = document.createElement(ad);
    if (oz) Object.keys(oz).forEach(function (k) {
      if (k === 'text') e.textContent = oz[k]; else if (k === 'class') e.className = oz[k]; else e.setAttribute(k, oz[k]);
    });
    (cocuklar || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function ara(a, b, t) { return a + (b - a) * t; }
  // t ∈ [a, b] aralığında 0→1, sonra c'ye kadar 1, d'de 0'a iner
  function zarf(t, a, b, c, d) { if (t < a || t > d) return 0; if (t < b) return yumusak((t - a) / (b - a)); if (t <= c) return 1; return 1 - yumusak((t - c) / (d - c)); }

  function kur(kokEl, ayar) {
    var veri = ayar.veri, G = veri.gelisim;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sekme = 'yas', evreId = 'a0', bulYas = 1, bulKonum = 'yan', refId = 'moro', basId = 'fark';
    var oynuyor = !reduce, saat = 0, son = 0, kare = null;

    var kap = el('div', { 'class': 'sl sl-gelisim' });
    var sekmeler = el('div', { 'class': 'sl-g-sahneler sl-gl-sekmeler', role: 'group' });
    var sTus = ['yas', 'bul', 'refleks', 'basamak'].map(function (id) {
      var b = el('button', { type: 'button', 'class': 'sl-g-stus', 'aria-pressed': 'false' });
      b.addEventListener('click', function () { if (sekme !== id) { sekme = id; saat = 0; yaz(); basla(); } });
      sekmeler.appendChild(b); return { id: id, b: b };
    });

    /* ortak sahne: tek tuval, üstünde balonlar ve oynat düğmesi */
    var cv = el('canvas', { 'class': 'sl-gl-tuval', role: 'img' });
    var balonC = el('p', { 'class': 'sl-gl-balon sl-gl-balon-c', 'aria-hidden': 'true' }), balonY = el('p', { 'class': 'sl-gl-balon sl-gl-balon-y', 'aria-hidden': 'true' });
    var soru = el('p', { 'class': 'sl-gl-soru', 'aria-hidden': 'true', text: '?' });
    var IP = window.SesLabIpucu, oynat = el('button', { type: 'button', 'class': 'sl-yuv' });
    var cerceve = el('div', { 'class': 'sl-g-sahne sl-gl-sahne' }, [cv, balonY, balonC, soru, el('div', { 'class': 'sl-sag-alt' }, [oynat])]);
    var oynatIp = IP ? IP.bagla(oynat, function () { return oynuyor ? G.duraklat : G.oynat; }) : null;
    oynat.addEventListener('click', function () {
      if (oynuyor) { oynuyor = false; } else { oynuyor = true; if (saat >= sure() - 0.05) saat = 0; }
      oynatYaz(); basla();
    });
    function oynatYaz() {
      if (IP) IP.simge(oynat, oynuyor ? 'duraklat' : 'oynat'); else oynat.textContent = oynuyor ? '❚❚' : '▶';
      oynat.setAttribute('aria-label', oynuyor ? G.duraklat : G.oynat); if (oynatIp) oynatIp.yenile();
    }
    var durumP = el('p', { 'class': 'sl-g-durum sl-gl-durum', 'aria-live': 'polite' });

    /* --- Yaş yaş --- */
    var pYas = el('div', { 'class': 'sl-gl-panel' });
    var yasGiris = el('p', { 'class': 'sl-gl-giris' });
    var yasIzgara = el('div', { 'class': 'sl-gl-yaslar', role: 'group' });
    var yTus = G.evreler.map(function (e) {
      var b = el('button', { type: 'button', 'class': 'sl-d-tus sl-gl-yas', 'aria-pressed': 'false' });
      b.addEventListener('click', function () { if (evreId !== e.id) { evreId = e.id; saat = 0; oynuyor = !reduce || oynuyor; yaz(); basla(); } });
      yasIzgara.appendChild(b); return { e: e, b: b };
    });
    var yasKart = el('article', { 'class': 'card sl-gl-kart' }), yasB = el('h3', { 'class': 'g3d-baslik' }), yasL = el('dl', { 'class': 'sl-gl-alanlar' }), yasIp = el('p', { 'class': 'sl-gl-ipucu' });
    [yasB, yasL, yasIp].forEach(function (x) { yasKart.appendChild(x); });
    [yasGiris, yasIzgara].forEach(function (x) { pYas.appendChild(x); });

    /* --- Sesi bulma --- */
    var pBul = el('div', { 'class': 'sl-gl-panel' });
    var bulB = el('h3', { 'class': 'g3d-baslik' }), bulG = el('p', { 'class': 'sl-gl-giris' });
    var bulYasEt = el('p', { 'class': 'sl-gl-et' }), bulYasIz = el('div', { 'class': 'sl-gl-bulyas', role: 'group' });
    var bulKonEt = el('p', { 'class': 'sl-gl-et' }), bulKonIz = el('div', { 'class': 'sl-gl-konum', role: 'group' });
    var kTus = ['yan', 'asagi', 'yukari'].map(function (k) {
      var b = el('button', { type: 'button', 'class': 'sl-d-tus', 'aria-pressed': 'false' });
      b.addEventListener('click', function () { bulKonum = k; saat = 0; oynuyor = true; yaz(); basla(); });
      bulKonIz.appendChild(b); return { k: k, b: b };
    });
    var bulYasTus = [];
    [bulB, bulG, bulYasEt, bulYasIz, bulKonEt, bulKonIz].forEach(function (x) { pBul.appendChild(x); });
    var tabloKart = el('article', { 'class': 'card sl-gl-kart' }), tabloB = el('h3', { 'class': 'g3d-baslik' }), tablo = el('table', { 'class': 'sl-gl-tablo' }), tabloN = el('p', { 'class': 'note' }), bulIp = el('p', { 'class': 'sl-gl-ipucu' });
    [tabloB, tablo, tabloN, bulIp].forEach(function (x) { tabloKart.appendChild(x); });

    /* --- Refleksler --- */
    var pRef = el('div', { 'class': 'sl-gl-panel' });
    var refB = el('h3', { 'class': 'g3d-baslik' }), refG = el('p', { 'class': 'sl-gl-giris' });
    var refL = el('div', { 'class': 'sl-gl-refler', role: 'group' }), refEt = el('p', { 'class': 'sl-gl-et' });
    [refB, refG].forEach(function (x) { pRef.appendChild(x); });
    var refKart = el('article', { 'class': 'card sl-gl-kart' }), refKB = el('h3', { 'class': 'g3d-baslik' }), refKY = el('p', { 'class': 'sl-gl-rozet' }), refKM = el('p'), refIp = el('p', { 'class': 'sl-gl-ipucu' }), refN = el('p', { 'class': 'note' });
    [refKB, refKY, refKM].forEach(function (x) { refKart.appendChild(x); });
    var skalaKart = el('article', { 'class': 'card sl-gl-kart' });
    [refEt, refL, refIp, refN].forEach(function (x) { skalaKart.appendChild(x); });
    var SMIN = 60, SMAX = 120;
    function yuzde(db) { return Math.max(0, Math.min(100, (db - SMIN) / (SMAX - SMIN) * 100)); }

    /* --- Basamaklar --- */
    var pBas = el('div', { 'class': 'sl-gl-panel' });
    var basKart = el('article', { 'class': 'card sl-gl-kart' }), basB = el('h3', { 'class': 'g3d-baslik' }), basG = el('p'), merdiven = el('div', { 'class': 'sl-gl-merdiven', role: 'group' }),
      basSecK = el('div', { 'class': 'sl-gl-bassec', 'aria-live': 'polite' }), basIp = el('p', { 'class': 'sl-gl-ipucu' });
    [basB, basG, merdiven, basSecK, basIp].forEach(function (x) { basKart.appendChild(x); });
    var mTus = G.basamaklar.map(function (b, i) {
      var t = el('button', { type: 'button', 'class': 'sl-gl-basamak sl-gl-bs' + i, 'aria-pressed': 'false' });
      t.addEventListener('click', function () { basId = b.id; yaz(); });
      merdiven.appendChild(t); return { b: b, t: t };
    });
    var olgKart = el('article', { 'class': 'card sl-gl-kart' }), olgB = el('h3', { 'class': 'g3d-baslik' }), olgG = el('p'), olgL = el('ol', { 'class': 'sl-gl-olg' }), olgIp = el('p', { 'class': 'sl-gl-ipucu' });
    [olgB, olgG, olgL, olgIp].forEach(function (x) { olgKart.appendChild(x); });
    [basKart, olgKart].forEach(function (x) { pBas.appendChild(x); });

    var uyari = el('p', { 'class': 'note' }), kaynak = el('p', { 'class': 'note' }), duzen = el('div', { 'class': 'sl-g-duzen' });
    [sekmeler, pYas, pBul, pRef, cerceve, durumP, yasKart, tabloKart, refKart, skalaKart, pBas, uyari, kaynak, duzen].forEach(function (x) { kap.appendChild(x); });
    kokEl.appendChild(kap);

    function evre() { for (var i = 0; i < G.evreler.length; i++) if (G.evreler[i].id === evreId) return G.evreler[i]; return G.evreler[0]; }
    function refleks() { for (var i = 0; i < G.refleksler.length; i++) if (G.refleksler[i].id === refId) return G.refleksler[i]; return G.refleksler[0]; }
    function basamak() { for (var i = 0; i < G.basamaklar.length; i++) if (G.basamaklar[i].id === basId) return G.basamaklar[i]; return G.basamaklar[0]; }
    function tabloSatir() { var t = bulTablo(G.bulSatirlar); return t[Math.min(bulYas, t.length - 1)] || { yas: '', yan: 'r', asagi: 'r', yukari: 'r', db: '' }; }
    var SIMGE = { d: '✓', i: '↳', y: '↔', r: '–' };
    function durumAd(d) { return { d: G.bulD, i: G.bulI, y: G.bulY, r: G.bulR }[d] || ''; }
    function konumAd(k) { return { yan: G.bulYan, asagi: G.bulAsagi, yukari: G.bulYukari }[k]; }

    /* ---------- yazılar ---------- */
    function yaz() {
      sTus.forEach(function (s) { s.b.textContent = G[{ yas: 'sekmeYas', bul: 'sekmeBul', refleks: 'sekmeRefleks', basamak: 'sekmeBasamak' }[s.id]]; s.b.setAttribute('aria-pressed', s.id === sekme ? 'true' : 'false'); });
      pYas.hidden = sekme !== 'yas'; yasKart.hidden = sekme !== 'yas';
      pBul.hidden = sekme !== 'bul'; tabloKart.hidden = sekme !== 'bul';
      pRef.hidden = sekme !== 'refleks'; refKart.hidden = sekme !== 'refleks'; skalaKart.hidden = sekme !== 'refleks';
      pBas.hidden = sekme !== 'basamak'; cerceve.hidden = sekme === 'basamak'; durumP.hidden = sekme === 'basamak' || sekme === 'yas';
      var kimlik = 'ortak';

      if (sekme === 'yas') {
        var e = evre(); kimlik = e.id;
        yasGiris.textContent = G.giris; yasIzgara.setAttribute('aria-label', G.yasSec);
        yTus.forEach(function (x) { x.b.textContent = x.e.ad; x.b.setAttribute('aria-pressed', x.e.id === evreId ? 'true' : 'false'); });
        yasB.textContent = e.yas;
        var alan = [['etTepki', 'tepki'], ['etSoyler', 'soyler'], ['etAnlar', 'anlar'], ['etEsik', 'esik'], ['etTest', 'test'], ['etNot', 'not']];
        yasL.replaceChildren();
        alan.forEach(function (a) { if (!e[a[1]]) return; yasL.appendChild(el('dt', { text: G[a[0]] })); yasL.appendChild(el('dd', { text: e[a[1]] })); });
        yasIp.textContent = G.etIpucu + ': ' + e.ipucu; yasIp.hidden = !e.ipucu;
        cv.setAttribute('aria-label', G.canvasYas + ': ' + e.yas);
        durumP.textContent = e.yas;
        balonC.textContent = e.balon || ''; balonY.textContent = e.yetiskin || '';
      }
      if (sekme === 'bul') {
        bulB.textContent = G.bulBaslik; bulG.textContent = G.bulGiris; bulYasEt.textContent = G.bulYas; bulKonEt.textContent = G.bulKonum;
        var tab = bulTablo(G.bulSatirlar); if (bulYas >= tab.length) bulYas = tab.length - 1;
        if (bulYasTus.length !== tab.length) {
          bulYasIz.replaceChildren(); bulYasTus = tab.map(function (r, i) {
            var b = el('button', { type: 'button', 'class': 'sl-d-tus', 'aria-pressed': 'false' });
            b.addEventListener('click', function () { bulYas = i; saat = 0; oynuyor = true; yaz(); basla(); });
            bulYasIz.appendChild(b); return b;
          });
        }
        bulYasTus.forEach(function (b, i) { b.textContent = tab[i].yas; b.setAttribute('aria-pressed', i === bulYas ? 'true' : 'false'); });
        bulYasIz.setAttribute('aria-label', G.bulYas); bulKonIz.setAttribute('aria-label', G.bulKonum);
        kTus.forEach(function (x) { x.b.textContent = konumAd(x.k); x.b.setAttribute('aria-pressed', x.k === bulKonum ? 'true' : 'false'); });
        var s = tabloSatir();
        durumP.textContent = s.yas + ' · ' + konumAd(bulKonum) + ': ' + durumAd(s[bulKonum]) + (s.db ? ' (' + s.db + ')' : '');
        cv.setAttribute('aria-label', G.canvasBul + '. ' + durumP.textContent);
        tabloB.textContent = G.bulTabloBaslik; tabloN.textContent = G.bulTabloNot; bulIp.textContent = G.bulIpucu;
        tablo.replaceChildren(el('thead', null, [el('tr', null, [el('th', { text: G.bulYas }), el('th', { text: G.bulYan }), el('th', { text: G.bulAsagi }), el('th', { text: G.bulYukari })])]),
          el('tbody', null, tab.map(function (r, i) {
            return el('tr', { 'class': i === bulYas ? 'sl-gl-secili' : '' }, [el('th', { scope: 'row', text: r.yas })].concat(['yan', 'asagi', 'yukari'].map(function (k) {
              var b = el('button', { type: 'button', 'class': 'sl-gl-hucre sl-gl-h-' + r[k] + (i === bulYas && k === bulKonum ? ' sl-gl-hucre-sec' : ''), text: SIMGE[r[k]], 'aria-label': r.yas + ', ' + konumAd(k) + ': ' + durumAd(r[k]) });
              b.addEventListener('click', function () { bulYas = i; bulKonum = k; saat = 0; oynuyor = true; yaz(); basla(); });
              return el('td', null, [b]);
            })));
          })));
        balonC.textContent = ''; balonY.textContent = '';
      }
      if (sekme === 'refleks') {
        var r = refleks(); kimlik = 'ref.' + r.id;
        refB.textContent = G.refBaslik; refG.textContent = G.refGiris; refEt.textContent = G.refSkala; refL.setAttribute('aria-label', G.refBaslik);
        refL.replaceChildren();
        G.refleksler.forEach(function (x) {
          var ar = dbAralik(x.db), cub = el('span', { 'class': 'sl-gl-rcubuk', 'aria-hidden': 'true' }), dolu = el('span', { 'class': 'sl-gl-rdolu' }), deg = el('span', { 'class': 'sl-gl-rdeg' });
          cub.appendChild(el('span', { 'class': 'sl-gl-r72', style: 'left:' + yuzde(72) + '%' }));
          if (ar && ar !== 'esik') { dolu.style.left = yuzde(ar[0]) + '%'; dolu.style.width = Math.max(2, yuzde(ar[1]) - yuzde(ar[0])) + '%'; cub.appendChild(dolu); deg.textContent = ar[0] + '–' + ar[1] + ' dB'; }
          else if (ar === 'esik') { deg.textContent = G.refEsikYazi; }
          var b = el('button', { type: 'button', 'class': 'sl-gl-ref', 'aria-pressed': x.id === refId ? 'true' : 'false' }, [el('span', { 'class': 'sl-gl-rad', text: x.ad }), deg, cub]);
          b.addEventListener('click', function () { refId = x.id; saat = 0; oynuyor = true; yaz(); basla(); });
          refL.appendChild(b);
        });
        refL.appendChild(el('div', { 'class': 'sl-gl-rolcek', 'aria-hidden': 'true' }, [60, 72, 80, 90, 100, 110, 120].map(function (v) { return el('span', { style: 'left:' + yuzde(v) + '%', text: String(v) }); })));
        refKB.textContent = r.ad; refKY.textContent = r.yas || ''; refKY.hidden = !r.yas; refKM.textContent = r.metin;
        refIp.textContent = G.refIpucu; refN.textContent = G.refNot;
        durumP.textContent = r.ad + (dbAralik(r.db) && dbAralik(r.db) !== 'esik' ? ' · ' + r.db.replace('-', '–') + ' dB' : '');
        cv.setAttribute('aria-label', G.canvasRef + ': ' + r.ad);
        balonC.textContent = ''; balonY.textContent = '';
      }
      if (sekme === 'basamak') {
        var bs = basamak(); kimlik = 'bas.' + bs.id;
        basB.textContent = G.basBaslik; basG.textContent = G.basGiris; merdiven.setAttribute('aria-label', G.basBaslik);
        mTus.forEach(function (x) {
          x.t.replaceChildren(el('span', { 'class': 'sl-gl-bsoru', text: x.b.soru }), el('span', { 'class': 'sl-gl-bad', text: x.b.ad }), el('span', { 'class': 'sl-gl-ben', text: x.b.en }));
          x.t.setAttribute('aria-pressed', x.b.id === basId ? 'true' : 'false');
        });
        basSecK.replaceChildren(el('h4', { 'class': 'sl-gl-bsb', text: bs.ad + ' · ' + bs.soru }), el('p', { text: bs.metin }), el('p', { 'class': 'sl-gl-ornek', text: bs.ornek }));
        basIp.textContent = G.basIpucu;
        olgB.textContent = G.olgBaslik; olgG.textContent = G.olgGiris; olgIp.textContent = G.olgIpucu;
        olgL.replaceChildren.apply(olgL, satirlar(G.olgunlasma).map(function (p) { return el('li', null, [el('span', { 'class': 'sl-gl-oyas', text: p[0] }), el('span', { text: p[1] })]); }));
      }
      uyari.textContent = G.uyari; kaynak.textContent = G.kaynakNot;
      duzen.replaceChildren(); if (ayar.kartEki) ayar.kartEki('gelisim', kimlik, duzen);
      oynatYaz(); ciz();
    }

    /* ---------- renkler ---------- */
    var R = null;
    function renkOku() {
      var cs = getComputedStyle(kap), g = function (n) { return cs.getPropertyValue(n).trim(); };
      R = { ten: g('--sl-gl-ten'), tenK: g('--sl-gl-ten-k'), sac: g('--sl-gl-sac'), yanak: g('--sl-gl-yanak'), giysi: g('--sl-gl-giysi'), giysiC: g('--sl-gl-giysi-c'),
        ses: g('--sl-gl-ses'), yol: g('--sl-gl-yol'), oyuncak: g('--sl-gl-oyuncak'), oyuncak2: g('--sl-gl-oyuncak2'), rahim: g('--sl-gl-rahim'), kalp: g('--sl-gl-kalp'),
        emzik: g('--sl-gl-emzik'), gozyasi: g('--sl-gl-gozyasi'), yetiskin: g('--sl-gl-yetiskin'), ink: g('--ink'), muted: g('--muted'), line: g('--line'), yuzey: g('--surface') };
    }
    function hazirTuval() {
      var w = cv.clientWidth || 320, h = Math.round(w * 0.6), dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); return { c: c, w: w, h: h };
    }

    /* ---------- çizim parçaları ---------- */
    // p: bx, by (bakış -1..1), goz (0 açık..1 kapalı), genis (0..1 gözler büyür), agiz ('kapali'|'acik'|'aglama'|'emzik'|'konus'), emme (0..1),
    //    kol (0 aşağıda..1 açık), kucak (0..1), irk (0..1 büzülme), nefes (0..1), yas (0 bebek..1 çocuk), gozyasi (0..1)
    function bebek(c, x, y, r, p) {
      var irk = p.irk || 0, nef = p.nefes || 0, buy = p.yas || 0;
      var gov = r * (1.05 + 0.25 * buy), bw = r * (0.95 + 0.1 * buy) * (1 + 0.06 * nef), bh = gov * (1 - 0.12 * irk);
      var by0 = y + r * 0.75 + irk * r * 0.08;
      // gövde
      c.fillStyle = R.giysi; c.strokeStyle = R.giysiC; c.lineWidth = 2;
      c.beginPath(); c.ellipse(x, by0 + bh * 0.55, bw, bh * 0.6, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      // kollar: omuzdan
      var kol = p.kol || 0, kucak = p.kucak || 0;
      [-1, 1].forEach(function (s) {
        var ox = x + s * bw * 0.78, oy = by0 + bh * 0.25;
        var a = ara(Math.PI / 2 - s * 0.35, s > 0 ? -0.35 : Math.PI + 0.35, kol);   // aşağıdan yana-yukarı
        a = ara(a, s > 0 ? Math.PI * 0.85 : Math.PI * 0.15, kucak * 0.9);           // kucaklama: içe
        a = ara(a, s > 0 ? Math.PI * 0.75 : Math.PI * 0.25, irk * 0.8);             // irkilme: göğse büzülür
        var L = r * (0.95 + 0.2 * buy), ex = ox + Math.cos(a) * L, ey = oy + Math.sin(a) * L;
        c.strokeStyle = R.giysi; c.lineWidth = r * 0.32; c.lineCap = 'round';
        c.beginPath(); c.moveTo(ox, oy); c.lineTo(ex, ey); c.stroke();
        c.fillStyle = R.ten; c.strokeStyle = R.tenK; c.lineWidth = 1.5;
        c.beginPath(); c.arc(ex, ey, r * 0.17, 0, Math.PI * 2); c.fill(); c.stroke();
      });
      // baş
      var hy = y - irk * r * 0.06, fx = (p.bx || 0) * r * 0.46, fy = (p.by || 0) * r * 0.36;
      // kulaklar (baş dönünce dönülen taraftaki kulak arkaya kayar)
      c.fillStyle = R.ten; c.strokeStyle = R.tenK; c.lineWidth = 2;
      [-1, 1].forEach(function (s) {
        var kx = x + s * r * 0.98 - (p.bx || 0) * r * 0.3, ky = hy + r * 0.05 - fy * 0.4;
        c.beginPath(); c.ellipse(kx, ky, r * 0.17, r * 0.24, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      });
      c.beginPath(); c.arc(x, hy, r, 0, Math.PI * 2); c.fill(); c.stroke();
      // saç: üstte küçük perçem (çocukta daha çok)
      c.strokeStyle = R.sac; c.lineWidth = Math.max(2, r * 0.07); c.lineCap = 'round';
      c.beginPath(); c.moveTo(x + fx * 0.4 - r * 0.15, hy - r * 0.92); c.quadraticCurveTo(x + fx * 0.4 + r * 0.1, hy - r * 1.25, x + fx * 0.4 + r * 0.22, hy - r * 0.9); c.stroke();
      if (buy > 0.5) { c.fillStyle = R.sac; c.beginPath(); c.arc(x, hy, r * 1.01, Math.PI * 1.08, Math.PI * 1.92); c.lineTo(x + r * 0.6, hy - r * 0.55); c.quadraticCurveTo(x, hy - r * 0.75, x - r * 0.6, hy - r * 0.55); c.closePath(); c.fill(); }
      // yanaklar
      c.fillStyle = R.yanak; [-1, 1].forEach(function (s) { c.beginPath(); c.arc(x + fx + s * r * 0.5, hy + fy + r * 0.22, r * 0.13, 0, Math.PI * 2); c.fill(); });
      // gözler
      var goz = Math.max(0, Math.min(1, p.goz || 0)), gr = r * (0.1 + 0.05 * (p.genis || 0));
      [-1, 1].forEach(function (s) {
        var ex = x + fx + s * r * 0.32, ey = hy + fy - r * 0.08;
        if (goz > 0.7) { c.strokeStyle = R.ink; c.lineWidth = Math.max(1.5, r * 0.05); c.beginPath(); c.arc(ex, ey - r * 0.02, gr, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); }
        else {
          c.fillStyle = R.ink; c.beginPath(); c.ellipse(ex, ey, gr, gr * (1 - goz), 0, 0, Math.PI * 2); c.fill();
          c.fillStyle = '#FFFFFF'; c.beginPath(); c.arc(ex + gr * 0.3, ey - gr * 0.3 * (1 - goz), gr * 0.3, 0, Math.PI * 2); c.fill();
        }
      });
      // gözyaşı
      if (p.gozyasi) { c.fillStyle = R.gozyasi; c.globalAlpha = p.gozyasi; [-1, 1].forEach(function (s) { c.beginPath(); c.ellipse(x + fx + s * r * 0.36, hy + fy + r * 0.12, r * 0.05, r * 0.09, 0, 0, Math.PI * 2); c.fill(); }); c.globalAlpha = 1; }
      // ağız
      var mx = x + fx, my = hy + fy + r * 0.4;
      c.strokeStyle = R.ink; c.fillStyle = R.ink; c.lineWidth = Math.max(1.5, r * 0.05);
      if (p.agiz === 'aglama') { c.beginPath(); c.ellipse(mx, my + r * 0.02, r * 0.2, r * 0.14, 0, 0, Math.PI * 2); c.fill(); }
      else if (p.agiz === 'acik' || p.agiz === 'konus') { var ac = p.agiz === 'konus' ? 0.05 + 0.07 * Math.abs(Math.sin((p.konusFaz || 0) * 9)) : 0.1; c.beginPath(); c.ellipse(mx, my, r * 0.1, r * ac, 0, 0, Math.PI * 2); c.fill(); }
      else if (p.agiz === 'emzik') {
        var e = (p.emme || 0) * r * 0.06;
        c.fillStyle = R.emzik; c.beginPath(); c.ellipse(mx, my + e, r * 0.24, r * 0.14, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = R.emzik; c.lineWidth = Math.max(2, r * 0.06); c.beginPath(); c.arc(mx, my + r * 0.2 + e, r * 0.11, 0, Math.PI * 2); c.stroke();
      }
      else { c.beginPath(); c.arc(mx, my - r * 0.08, r * 0.16, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke(); }
    }
    function cingirak(c, x, y, s, salla) {
      c.save(); c.translate(x, y); c.rotate(Math.sin(salla * 30) * 0.35 * Math.min(1, salla * 8));
      c.strokeStyle = R.oyuncak2; c.lineWidth = s * 0.22; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0, s * 0.3); c.lineTo(0, s * 1.3); c.stroke();
      c.fillStyle = R.oyuncak; c.beginPath(); c.arc(0, 0, s * 0.55, 0, Math.PI * 2); c.fill();
      c.fillStyle = R.oyuncak2; c.beginPath(); c.arc(-s * 0.18, -s * 0.12, s * 0.13, 0, Math.PI * 2); c.arc(s * 0.2, s * 0.1, s * 0.1, 0, Math.PI * 2); c.fill();
      c.restore();
    }
    // Ses dalgaları: kaynaktan bebeğe doğru (yon açısı), faz 0..1
    function dalga(c, x, y, yon, faz, s, guc) {
      c.strokeStyle = R.ses; c.lineCap = 'round';
      for (var i = 0; i < 3; i++) {
        var f = (faz + i / 3) % 1, rr = s * (0.9 + f * 2.2);
        c.globalAlpha = (1 - f) * (guc === undefined ? 1 : guc); c.lineWidth = Math.max(1.5, s * 0.14);
        c.beginPath(); c.arc(x, y, rr, yon - 0.6, yon + 0.6); c.stroke();
      }
      c.globalAlpha = 1;
    }
    function yetiskin(c, x, y, r) {
      c.fillStyle = R.yetiskin;
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(x, y + r * 2.3, r * 1.5, r * 1.3, 0, Math.PI, 0); c.fill();
    }
    function kesik(c, pts) {
      c.save(); c.strokeStyle = R.yol; c.lineWidth = 2; c.setLineDash([5, 5]);
      c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p.x, p.y); else c.moveTo(p.x, p.y); }); c.stroke(); c.restore();
    }
    function ok(c, x1, y1, x2, y2) {
      var a = Math.atan2(y2 - y1, x2 - x1), u = 8;
      c.fillStyle = R.yol; c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - u * Math.cos(a - 0.45), y2 - u * Math.sin(a - 0.45)); c.lineTo(x2 - u * Math.cos(a + 0.45), y2 - u * Math.sin(a + 0.45)); c.closePath(); c.fill();
    }
    // Bakış izini ekranda çizer: başlangıç (yüzün önü) → kaynak; dolaylıda önce yatay, sonra dikey
    function iz(c, durum, konum, ilerle, sx, sy, ex, ey) {
      var h = HEDEF[konum], pts = [], n = 20;
      for (var i = 0; i <= n; i++) { var q = bakis(durum, konum, ilerle * i / n); pts.push({ x: sx + (q.x / h.x) * (ex - sx), y: sy + (h.y ? (q.y / h.y) * (ey - sy) : 0) }); }
      kesik(c, pts); var a = pts[n], z = pts[n - 2]; if (ilerle > 0.12 && (Math.abs(a.x - z.x) + Math.abs(a.y - z.y)) > 0.5) ok(c, z.x, z.y, a.x, a.y);
    }
    function balonGoster(b, gor, x, y) { b.classList.toggle('sl-gl-gor', !!gor && !!b.textContent); if (x !== undefined) { b.style.left = x + '%'; b.style.top = y + '%'; } }

    /* ---------- sahneler ---------- */
    function sure() { return sekme === 'yas' ? (evre().sahne === 'karin' ? 4 : 5.2) : sekme === 'bul' ? 4.2 : 3.4; }
    // Hareket azaltma açıkken oynatılmıyorsa her sahnenin en öğretici karesi gösterilir
    var DONUK_REF = { moro: 1.0, irkilme: 0.9, apr: 0.8, durma: 2, yonelme: 1.5, emme: 1.5, nefes: 1.6 };
    function an() { if (!reduce || oynuyor) return saat; return sekme === 'yas' ? 4.2 : sekme === 'bul' ? 3.3 : (DONUK_REF[refId] || 1); }

    function cizYas(c, w, h, t) {
      var e = evre(), sh = e.sahne, bx = w * 0.3, by = h * 0.42, r = h * 0.2, yasK = sh === 'cocuk' ? 1 : (sh === 'yukari' ? 0.45 : 0);
      if (sh === 'karin') {
        // rahim ve kalp atışı (≈72 dB)
        var cx = w * 0.42, cy = h * 0.5;
        c.fillStyle = R.rahim; c.beginPath(); c.ellipse(cx, cy, w * 0.26, h * 0.4, 0, 0, Math.PI * 2); c.fill();
        c.save(); c.translate(cx, cy + h * 0.04); c.rotate(-0.35);
        c.fillStyle = R.ten; c.strokeStyle = R.tenK; c.lineWidth = 2;
        c.beginPath(); c.ellipse(h * 0.07, h * 0.08, h * 0.13, h * 0.17, 0.4, 0, Math.PI * 2); c.fill(); c.stroke();
        c.beginPath(); c.arc(-h * 0.07, -h * 0.12, h * 0.12, 0, Math.PI * 2); c.fill(); c.stroke();
        c.fillStyle = R.ink; c.beginPath(); c.arc(-h * 0.1, -h * 0.12, h * 0.012, 0, Math.PI * 2); c.fill();
        c.restore();
        var atis = (t * 1.2) % 1, kx = w * 0.76, ky = h * 0.3, kb = 1 + 0.18 * Math.max(0, 1 - atis * 4);
        c.save(); c.translate(kx, ky); c.scale(kb, kb); c.fillStyle = R.kalp;
        c.beginPath(); c.moveTo(0, h * 0.06); c.bezierCurveTo(-h * 0.11, -h * 0.02, -h * 0.05, -h * 0.1, 0, -h * 0.04); c.bezierCurveTo(h * 0.05, -h * 0.1, h * 0.11, -h * 0.02, 0, h * 0.06); c.fill(); c.restore();
        dalga(c, kx, ky + h * 0.02, Math.PI * 0.85, atis, h * 0.06, 0.8);
        c.fillStyle = R.ink; c.font = '600 ' + Math.round(h * 0.07) + 'px system-ui, sans-serif'; c.textAlign = 'center';
        c.fillText(G.refKarin, kx, ky + h * 0.2);
        balonGoster(balonC, false); balonGoster(balonY, false); soru.classList.remove('sl-gl-gor');
        return;
      }
      if (sh === 'cocuk') { bx = w * 0.28; r = h * 0.17; by = h * 0.4; }
      var konum = sh === 'asagi' || sh === 'dogru' ? 'asagi' : sh === 'yukari' ? 'yukari' : 'yan';
      var durum = sh === 'refleks' ? 'r' : sh === 'asagi' ? 'i' : 'd';
      var kaynakX = w * 0.74, kaynakY = konum === 'yan' ? by : konum === 'asagi' ? h * 0.84 : h * 0.16;
      var ses = zarf(t, 0.35, 0.45, 1.5, 1.7);
      var p = { yas: yasK, agiz: 'kapali' };
      if (sh === 'cocuk') {
        yetiskin(c, w * 0.8, h * 0.5, h * 0.11);
        var bk = zarf(t, 0.3, 0.9, 4.8, 5.2) * 0.75; p.bx = bk; p.by = -bk * 0.25;
        if (e.balon && t > 2.6 && t < 4.9) { p.agiz = 'konus'; p.konusFaz = t; }
      } else {
        cingirak(c, kaynakX, kaynakY - h * 0.05, h * 0.09, ses ? t : 0);
        if (ses) dalga(c, kaynakX, kaynakY - h * 0.05, Math.atan2(by - kaynakY + h * 0.05, bx - kaynakX), (t * 1.6) % 1, h * 0.06, ses);
        var ilerle = durum === 'i' ? yumusak((t - 0.8) / 1.5) : yumusak((t - 0.8) / 0.8);
        if (durum !== 'r' && t > 0.8) { var b = bakis(durum, konum, ilerle), geri = 1 - zarf(t, 4.4, 4.9, 9, 9); p.bx = b.x * geri; p.by = b.y * geri; }
        if (durum === 'r') { var k = zarf(t, 0.5, 0.58, 0.72, 0.85); p.goz = k; p.irk = k * 0.6; }
        if (durum === 'i' && t > 0.8 && t < 4.4) {   // dolaylı yol: önce yana, sonra aşağı
          iz(c, 'i', konum, Math.min(1, ilerle), bx + r * 1.25, by, kaynakX - h * 0.12, kaynakY - h * 0.05);
        }
        if (e.balon && t > (e.yetiskin ? 3.3 : 2.4) && t < 4.9) { p.agiz = 'konus'; p.konusFaz = t; }
      }
      bebek(c, bx, by, r, p);
      var yGor = !!e.yetiskin && t > (sh === 'cocuk' ? 0.3 : 2.1) && t < 4.95, cGor = !!e.balon && t > (e.yetiskin ? (sh === 'cocuk' ? 2.4 : 3.3) : 2.4) && t < 4.95;
      balonGoster(balonY, yGor, sh === 'cocuk' ? 50 : 50, 3); balonGoster(balonC, cGor, 3, 3);
      soru.classList.remove('sl-gl-gor');
    }

    function cizBul(c, w, h, t) {
      var s = tabloSatir(), durum = s[bulKonum], bx = w * 0.3, by = h * 0.44, r = h * 0.2;
      // üç olası konumun silik işaretleri
      ['yan', 'asagi', 'yukari'].forEach(function (k) {
        var ky = k === 'yan' ? by : k === 'asagi' ? h * 0.84 : h * 0.14;
        c.strokeStyle = R.line; c.lineWidth = 2; c.setLineDash([3, 4]); c.beginPath(); c.arc(w * 0.76, ky - h * 0.04, h * 0.1, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
      });
      var kx = w * 0.76, ky = (bulKonum === 'yan' ? by : bulKonum === 'asagi' ? h * 0.84 : h * 0.14) - h * 0.04;
      var ses = zarf(t, 0.25, 0.35, 1.3, 1.5);
      cingirak(c, kx, ky - h * 0.02, h * 0.085, ses ? t : 0);
      if (ses) dalga(c, kx, ky, Math.atan2(by - ky, bx - kx), (t * 1.6) % 1, h * 0.06, ses);
      var p = { agiz: 'kapali', yas: bulYas >= 4 ? 0.45 : 0 };
      var dur = durum === 'i' ? 1.6 : 0.9, ilerle = yumusak((t - 0.7) / dur);
      if (durum !== 'r' && t > 0.7) { var b = bakis(durum, bulKonum, ilerle); p.bx = b.x; p.by = b.y; }
      if (durum === 'r') { var k = zarf(t, 0.45, 0.55, 0.7, 0.85); p.goz = k; p.irk = k * 0.5; }
      // bakış çizgisi (iz)
      if (durum !== 'r' && t > 0.7) {
        iz(c, durum, bulKonum, ilerle, bx + r * 1.25, by, kx - h * 0.13, ky);
      }
      bebek(c, bx, by, r, p);
      var soruGor = durum === 'y' && bulKonum !== 'yan' && t > 1.8;
      soru.classList.toggle('sl-gl-gor', soruGor);
      balonGoster(balonC, false); balonGoster(balonY, false);
    }

    function cizRef(c, w, h, t) {
      var x = w * 0.42, y = h * 0.4, r = h * 0.2, id = refId, p = { agiz: 'kapali' };
      var sx = w * 0.84, sy = h * 0.26, ses = zarf(t, 0.45, 0.5, 0.85, 1.0);
      cingirak(c, sx, sy, h * 0.085, ses ? t : 0);
      if (ses) dalga(c, sx, sy, Math.atan2(y - sy, x - sx), (t * 2) % 1, h * (id === 'emme' ? 0.04 : 0.07), ses);
      if (id === 'moro') { p.kol = zarf(t, 0.6, 0.85, 1.05, 1.5); p.kucak = zarf(t, 1.2, 1.55, 2.2, 2.7); p.goz = zarf(t, 0.6, 0.7, 0.75, 0.85) * 0.5; }
      if (id === 'irkilme') { var k = zarf(t, 0.6, 0.68, 1.1, 1.5); p.irk = k; p.goz = k; }
      if (id === 'apr') { p.goz = zarf(t, 0.58, 0.64, 0.9, 1.05); }
      if (id === 'durma') { var ag = 1 - zarf(t, 0.75, 1.0, 9, 9); p.agiz = ag > 0.5 ? 'aglama' : 'kapali'; p.gozyasi = ag; p.goz = ag * 0.8; if (ag > 0.5) p.bx = Math.sin(t * 18) * 0.05; }
      if (id === 'yonelme') { var o = zarf(t, 0.6, 0.8, 2.4, 2.9); p.genis = o; var hare = 1 - zarf(t, 0.6, 0.7, 9, 9); p.bx = Math.sin(t * 5) * 0.45 * hare; p.kol = (0.3 + 0.3 * Math.sin(t * 7)) * hare; }
      if (id === 'emme') { var dur = zarf(t, 0.7, 0.8, 2.0, 2.2); p.agiz = 'emzik'; p.emme = (0.5 + 0.5 * Math.sin(t * 14)) * (1 - dur); }
      if (id === 'nefes') { var d = zarf(t, 0.7, 1.4, 1.8, 2.8); p.nefes = d > 0.02 ? d : 0.25 + 0.25 * Math.sin(t * 6); }
      bebek(c, x, y, r, p);
      soru.classList.remove('sl-gl-gor'); balonGoster(balonC, false); balonGoster(balonY, false);
    }

    function ciz() {
      if (sekme === 'basamak' || kap.offsetParent === null) return;
      if (!R) renkOku();
      var tv = hazirTuval(), t = an();
      if (sekme === 'yas') cizYas(tv.c, tv.w, tv.h, t);
      else if (sekme === 'bul') cizBul(tv.c, tv.w, tv.h, t);
      else cizRef(tv.c, tv.w, tv.h, t);
    }
    function adim(z) {
      kare = null;
      var dt = Math.min(0.05, (z - son) / 1000); son = z;
      if (oynuyor) {
        saat += dt;
        if (saat > sure()) { if (reduce) { saat = sure(); oynuyor = false; oynatYaz(); } else saat = 0; }
      }
      ciz();
      if (oynuyor && kap.offsetParent !== null && sekme !== 'basamak') kare = requestAnimationFrame(adim);
    }
    function basla() { if (!kare && oynuyor && sekme !== 'basamak') { son = performance.now(); kare = requestAnimationFrame(adim); } else ciz(); }
    function dur() { if (kare) cancelAnimationFrame(kare); kare = null; }

    window.addEventListener('resize', function () { if (kap.offsetParent !== null) ciz(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) dur(); else if (kap.offsetParent !== null) basla(); });
    var ortam = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    function temaDegis() { R = null; if (kap.offsetParent !== null) ciz(); }
    if (ortam && ortam.addEventListener) ortam.addEventListener('change', temaDegis);
    if (window.MutationObserver) new MutationObserver(temaDegis).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });

    yaz();
    return {
      goster: function () { R = null; yaz(); basla(); },
      durdur: function () { dur(); },
      yenile: function () { R = null; bulYasTus = []; yaz(); }
    };
  }

  hesap.kur = kur;
  kok.SesLabGelisim = hesap;
})(typeof window !== 'undefined' ? window : this);
