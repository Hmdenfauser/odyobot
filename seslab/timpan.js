/* Ses laboratuvarı → Timpanometri ve östaki testleri (#seslab/timpan, 2026-12-07).
   İki sekme: Timpanogram tipleri (A, As, Ad, B, C; B'de neden seçimi: sıvı / perforasyon / buşon) ve Östaki testleri
   (3 timpanogram, Valsalva, Toynbee, patulöz östaki). Üstte kulak kesiti (prob, kanal, zar, kemikçikler, orta kulak, östaki tüpü),
   altta timpanogram; basınç +200'den −400 daPa'ya taranırken eğri çizilir.
   Yazılar seslab-veri.js → timpan (kaynak listesi orada). Tip sınırları odyo-hesap.js → timpanTipi ile aynı (Vakalarım).
   Hesaplar ekrandan bağımsız: Node'da require('./seslab/timpan.js') (test: testler/timpan-anim-test.js). */
(function (kok) {
  'use strict';

  /* ---------- hesap (ekrandan bağımsız) ---------- */
  var B_UST = 200, B_ALT = -400;
  function sayi(v, y) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : y; }
  // Örnek timpanogram parametreleri: tepe (daPa; boş = tepe yok), sk (statik kompliyans, ml), genis (yarı yükseklikteki genişlik, daPa), hacim (DKK, ml)
  function parametre(o) { return { tepe: o.tepe === '' || o.tepe == null ? null : sayi(o.tepe, 0), sk: sayi(o.sk, 0.7), genis: Math.max(10, sayi(o.genis, 60)), hacim: sayi(o.hacim, 1) }; }
  // Dengelenmiş (kanal hacmi çıkarılmış) kompliyans: tepede sk, tepe ± genis/2'de sk/2. Tepe yoksa düz çizgi.
  function egri(par, p) {
    if (par.tepe == null) return par.sk;
    var x = (p - par.tepe) / (par.genis / 2);
    return par.sk / (1 + x * x);
  }
  function basinc(u) { u = Math.max(0, Math.min(1, u)); return B_UST + (B_ALT - B_UST) * u; }
  // Örneğin hangi tipe düştüğü (Vakalarım'daki kural): odyo-hesap.js → timpanTipi
  function tipBul(par, hesap) {
    hesap = hesap || (typeof window !== 'undefined' ? window.OdyoHesap : null);
    if (!hesap) return null;
    return hesap.timpanTipi(par.tepe == null ? { duz: true } : { basinc: par.tepe, kompliyans: par.sk }).kod;
  }
  // Östaki testleri: her timpanogramın tepe basıncı (şematik). durum: 'normal' | 'bozuk'
  var O_NORMAL = { bas: 0, valsalva: 40, toynbee: -40 }, O_BOZUK = -200;
  function ostakiTepeler(test, durum) {
    var b = durum === 'bozuk';
    if (test === 'uclu') return b ? [O_BOZUK, O_BOZUK, O_BOZUK] : [O_NORMAL.bas, O_NORMAL.valsalva, O_NORMAL.toynbee];
    if (test === 'valsalva') return b ? [O_BOZUK, O_BOZUK] : [O_NORMAL.bas, O_NORMAL.valsalva];
    if (test === 'toynbee') return b ? [O_BOZUK, O_BOZUK] : [O_NORMAL.bas, O_NORMAL.toynbee];
    return [];
  }
  // Patulöz östaki: nefes döngüsünde orta kulak basıncı ve kompliyans izi. t sn, periyot NEFES sn; ilk yarı nefes alma (inspirasyon).
  var NEFES = 3.2;
  function nefesFaz(t) { var f = (t % NEFES) / NEFES; return { al: f < 0.5, s: Math.sin(f * Math.PI * 2) }; }
  function patulos(durum, t) {
    if (durum !== 'patulos') return { orta: 0, komp: 0.7 };
    var s = nefesFaz(t).s;            // alırken + (orta kulak basıncı düşer), verirken −
    return { orta: -60 * s, komp: 0.7 + 0.16 * s };
  }

  var hesap = { B_UST: B_UST, B_ALT: B_ALT, parametre: parametre, egri: egri, basinc: basinc, tipBul: tipBul, ostakiTepeler: ostakiTepeler, patulos: patulos, nefesFaz: nefesFaz, NEFES: NEFES, O_NORMAL: O_NORMAL, O_BOZUK: O_BOZUK };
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
  function yumusak(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
  function ara(a, b, t) { return a + (b - a) * t; }
  function dapa(v) { v = Math.round(v); return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + ' daPa'; }
  function ml(v) { return v.toFixed(2).replace('.', ',') + ' ml'; }

  var TARAMA = 5, BEKLE = 2, MANEVRA = 3.2;   // sn

  function kur(kokEl, ayar) {
    var veri = ayar.veri, T = veri.timpan;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sekme = 'tip', tipId = 'A', bId = 'sivi', testId = 'uclu', durum = 'normal';
    var oynuyor = !reduce, saat = 0, son = 0, kare = null;

    var kap = el('div', { 'class': 'sl sl-timpan' });
    var sekmeler = el('div', { 'class': 'sl-g-sahneler sl-tp-sekmeler', role: 'group' });
    var sTus = ['tip', 'ostaki'].map(function (id) {
      var b = el('button', { type: 'button', 'class': 'sl-g-stus', 'aria-pressed': 'false' });
      b.addEventListener('click', function () { if (sekme !== id) { sekme = id; bastan(); } });
      sekmeler.appendChild(b); return { id: id, b: b };
    });
    var giris = el('p', { 'class': 'sl-tp-giris' });

    /* seçimler */
    var tipEt = el('p', { 'class': 'sl-tp-et' }), tipSira = el('div', { 'class': 'sl-tp-tipler', role: 'group' });
    var tTus = T.tipler.map(function (o) {
      var b = el('button', { type: 'button', 'class': 'sl-d-tus sl-tp-tip', 'aria-pressed': 'false' });
      b.addEventListener('click', function () { if (tipId !== o.id) { tipId = o.id; bastan(); } });
      tipSira.appendChild(b); return { o: o, b: b };
    });
    var bEt = el('p', { 'class': 'sl-tp-et' }), bSira = el('div', { 'class': 'sl-tp-bler', role: 'group' });
    var bTus = T.bNedenler.map(function (o) {
      var b = el('button', { type: 'button', 'class': 'sl-d-tus', 'aria-pressed': 'false' });
      b.addEventListener('click', function () { if (bId !== o.id) { bId = o.id; bastan(); } });
      bSira.appendChild(b); return { o: o, b: b };
    });
    var bKutu = el('div', { 'class': 'sl-tp-bkutu' }, [bEt, bSira]);
    var pTip = el('div', { 'class': 'sl-tp-panel' }, [tipEt, tipSira, bKutu]);

    var testEt = el('p', { 'class': 'sl-tp-et' }), testSira = el('div', { 'class': 'sl-tp-testler', role: 'group' });
    var oTus = T.testler.map(function (o) {
      var b = el('button', { type: 'button', 'class': 'sl-d-tus', 'aria-pressed': 'false' });
      b.addEventListener('click', function () { if (testId !== o.id) { testId = o.id; if (o.id === 'patulos') durum = durum === 'bozuk' ? 'patulos' : durum; else if (durum === 'patulos') durum = 'bozuk'; bastan(); } });
      testSira.appendChild(b); return { o: o, b: b };
    });
    var durEt = el('p', { 'class': 'sl-tp-et' }), durSira = el('div', { 'class': 'sl-tp-durumlar', role: 'group' });
    var dTus = ['normal', 'bozuk'].map(function (k) {
      var b = el('button', { type: 'button', 'class': 'sl-d-tus', 'aria-pressed': 'false' });
      b.addEventListener('click', function () { var y = k === 'bozuk' && testId === 'patulos' ? 'patulos' : k; if (durum !== y) { durum = y; bastan(); } });
      durSira.appendChild(b); return { k: k, b: b };
    });
    var pOst = el('div', { 'class': 'sl-tp-panel' }, [el('p', { 'class': 'sl-tp-ogiris' }), testEt, testSira, durEt, durSira]);
    var oGiris = pOst.firstChild;

    /* sahne */
    var cvK = el('canvas', { 'class': 'sl-tp-kesit', role: 'img' }), cvG = el('canvas', { 'class': 'sl-tp-grafik', role: 'img' });
    var IP = window.SesLabIpucu, oynat = el('button', { type: 'button', 'class': 'sl-yuv' });
    var cerceve = el('div', { 'class': 'sl-g-sahne sl-tp-sahne' }, [cvK, el('div', { 'class': 'sl-sag-alt' }, [oynat])]);
    var grafikK = el('div', { 'class': 'sl-tp-gcerceve' }, [cvG]);
    var anlik = el('p', { 'class': 'sl-tp-anlik' });   // östaki: o anda ne yapıldığı (manevra, nefes, hangi timpanogram)
    var oynatIp = IP ? IP.bagla(oynat, function () { return oynuyor ? T.duraklat : T.oynat; }) : null;
    oynat.addEventListener('click', function () {
      if (oynuyor) oynuyor = false; else { oynuyor = true; if (saat >= sure() - 0.05) saat = 0; }
      oynatYaz(); basla();
    });
    function oynatYaz() {
      if (IP) IP.simge(oynat, oynuyor ? 'duraklat' : 'oynat'); else oynat.textContent = oynuyor ? '❚❚' : '▶';
      oynat.setAttribute('aria-label', oynuyor ? T.duraklat : T.oynat); if (oynatIp) oynatIp.yenile();
    }

    /* kart */
    var kart = el('article', { 'class': 'card sl-tp-kart' });
    var kB = el('h3', { 'class': 'g3d-baslik' }), kOzet = el('p', { 'class': 'sl-tp-ozet' }), kDeger = el('div', { 'class': 'sl-tp-degerler' }), kL = el('dl', { 'class': 'sl-tp-alanlar' });
    var kIp = el('p', { 'class': 'sl-tp-ipucu' }), kNot = el('p', { 'class': 'sl-tp-not' });
    [kB, kOzet, kDeger, kL, kIp, kNot].forEach(function (x) { kart.appendChild(x); });
    var uyari = el('p', { 'class': 'sl-g-uyari' }), kaynak = el('p', { 'class': 'sl-g-kaynak' }), duzen = el('div', { 'class': 'sl-tp-duzen' });
    [sekmeler, giris, pTip, pOst, cerceve, anlik, grafikK, kart, uyari, kaynak, duzen].forEach(function (x) { kap.appendChild(x); });
    kokEl.replaceChildren(kap);

    function tip() { for (var i = 0; i < T.tipler.length; i++) if (T.tipler[i].id === tipId) return T.tipler[i]; return T.tipler[0]; }
    function bNeden() { for (var i = 0; i < T.bNedenler.length; i++) if (T.bNedenler[i].id === bId) return T.bNedenler[i]; return T.bNedenler[0]; }
    function test() { for (var i = 0; i < T.testler.length; i++) if (T.testler[i].id === testId) return T.testler[i]; return T.testler[0]; }
    function sahneAd() { var o = tip(); return o.id === 'B' ? (bId === 'sivi' ? 'sivi' : bId) : o.sahne; }
    function tipPar() { var o = tip(), p = parametre(o); if (o.id === 'B') { p.hacim = sayi(bNeden().hacim, p.hacim); if (bId !== 'sivi') p.sk = 0; } return p; }

    /* zaman çizelgesi: [{tur:'tarama'|'manevra'|'bekle', ...}] */
    function plan() {
      if (sekme === 'tip') return [{ tur: 'tarama', i: 0, s: TARAMA }, { tur: 'bekle', s: BEKLE }];
      if (testId === 'patulos') return [{ tur: 'nefes', s: NEFES * 3 }];
      var l = [{ tur: 'tarama', i: 0, s: TARAMA }];
      if (testId === 'uclu' || testId === 'valsalva') l.push({ tur: 'manevra', m: 'valsalva', s: MANEVRA }, { tur: 'tarama', i: 1, s: TARAMA });
      if (testId === 'uclu' || testId === 'toynbee') l.push({ tur: 'manevra', m: 'toynbee', s: MANEVRA }, { tur: 'tarama', i: testId === 'uclu' ? 2 : 1, s: TARAMA });
      l.push({ tur: 'bekle', s: BEKLE });
      return l;
    }
    function sure() { return plan().reduce(function (a, x) { return a + x.s; }, 0); }
    // Şu anki adım ve adım içindeki ilerleme (0..1)
    function nerede(t) {
      var l = plan(), z = 0;
      for (var i = 0; i < l.length; i++) { if (t < z + l[i].s || i === l.length - 1) return { l: l, i: i, a: l[i], u: Math.min(1, Math.max(0, (t - z) / l[i].s)) }; z += l[i].s; }
    }
    function bastan() { saat = reduce ? sure() - 0.01 : 0; if (reduce) oynuyor = false; yaz(); basla(); }

    /* ---------- yazılar ---------- */
    function dt(et, metin) { return [el('dt', { text: et }), el('dd', { text: metin })]; }
    function yaz() {
      sTus.forEach(function (x) { x.b.textContent = x.id === 'tip' ? T.sekmeTip : T.sekmeOstaki; x.b.setAttribute('aria-pressed', x.id === sekme ? 'true' : 'false'); });
      pTip.hidden = sekme !== 'tip'; pOst.hidden = sekme !== 'ostaki'; giris.hidden = sekme !== 'tip';
      giris.textContent = T.giris; oGiris.textContent = T.oGiris;
      tipEt.textContent = T.tipSec; tipSira.setAttribute('aria-label', T.tipSec); bEt.textContent = T.bSec; bSira.setAttribute('aria-label', T.bSec);
      tTus.forEach(function (x) { x.b.textContent = x.o.ad; x.b.setAttribute('aria-pressed', x.o.id === tipId ? 'true' : 'false'); });
      bKutu.hidden = tipId !== 'B';
      bTus.forEach(function (x) { x.b.textContent = x.o.ad; x.b.setAttribute('aria-pressed', x.o.id === bId ? 'true' : 'false'); });
      testEt.textContent = T.testSec; testSira.setAttribute('aria-label', T.testSec); durEt.textContent = T.durumSec; durSira.setAttribute('aria-label', T.durumSec);
      oTus.forEach(function (x) { x.b.textContent = x.o.ad; x.b.setAttribute('aria-pressed', x.o.id === testId ? 'true' : 'false'); });
      dTus.forEach(function (x) {
        x.b.textContent = x.k === 'normal' ? T.durNormal : testId === 'patulos' ? T.durPatulos : T.durBozuk;
        x.b.setAttribute('aria-pressed', (x.k === 'normal' ? durum === 'normal' : durum !== 'normal') ? 'true' : 'false');
      });
      cvK.setAttribute('aria-label', sekme === 'tip' ? T.canvasKesit : T.canvasOstaki); cvG.setAttribute('aria-label', T.canvasGrafik);
      var kimlik;
      if (sekme === 'tip') {
        var o = tip(), p = tipPar();
        kB.textContent = o.ad; kOzet.textContent = o.ozet;
        kDeger.replaceChildren(
          deger(T.etTepe, p.tepe == null ? T.tepeYok : dapa(p.tepe)), deger(T.etSK, ml(p.sk)), deger(T.etDKK, ml(p.hacim)));
        var l = [].concat(dt(T.etDis, o.dis), dt(T.etOrtaK, o.orta), dt(T.etNeden, o.neden));
        if (o.id === 'B') l = l.concat(dt(bNeden().ad, bNeden().not));
        kL.replaceChildren.apply(kL, l);
        kIp.replaceChildren(el('strong', { text: T.etIpucu + ': ' }), document.createTextNode(o.ipucu)); kNot.textContent = T.ornekNot; kNot.hidden = false;
        kimlik = 'tip.' + o.id + (o.id === 'B' ? ':' + bId : '');
      } else {
        var s = test();
        kB.textContent = s.ad; kOzet.textContent = s.metin; kDeger.replaceChildren();
        kL.replaceChildren.apply(kL, [].concat(dt(T.durNormal, s.normal), dt(s.id === 'patulos' ? T.durPatulos : T.durBozuk, s.bozuk)));
        kIp.replaceChildren(el('strong', { text: T.etIpucu + ': ' }), document.createTextNode(s.ipucu)); kNot.hidden = true;
        kimlik = 'test.' + s.id;
      }
      uyari.textContent = T.uyari; kaynak.textContent = T.kaynakNot;
      duzen.replaceChildren(); if (ayar.kartEki) ayar.kartEki('timpan', kimlik, duzen);
      oynatYaz(); ciz();
    }
    function deger(et, v) { return el('p', { 'class': 'sl-tp-deger' }, [el('span', { text: et }), el('strong', { text: v })]); }

    /* ---------- renkler ve tuval ---------- */
    var R = null;
    function renkOku() {
      var cs = getComputedStyle(kap), g = function (n) { return cs.getPropertyValue(n).trim(); };
      R = { doku: g('--sl-tp-doku'), dokuK: g('--sl-tp-doku-k'), kanal: g('--sl-tp-kanal'), orta: g('--sl-tp-orta'), zar: g('--sl-tp-zar'), kemik: g('--sl-tp-kemikcik'),
        sivi: g('--sl-tp-sivi'), buson: g('--sl-tp-buson'), prob: g('--sl-tp-prob'), ses: g('--sl-tp-ses'), hava: g('--sl-tp-hava'), arti: g('--sl-tp-arti'), eksi: g('--sl-tp-eksi'),
        hacim: g('--sl-tp-hacim'), alan: g('--sl-tp-alan'), e1: g('--sl-tp-e1'), e2: g('--sl-tp-e2'), e3: g('--sl-tp-e3'), kilit: g('--sl-tp-kilit'),
        ink: g('--ink'), muted: g('--muted'), line: g('--line'), yuzey: g('--surface') };
    }
    function hazir(cv, oran) {
      var w = cv.clientWidth || 320, h = Math.round(w * oran), dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); return { c: c, w: w, h: h };
    }
    function yazi(c, s, x, y, renk, boy, hiza, kalin) {
      c.font = (kalin ? '600 ' : '') + boy + 'px "IBM Plex Sans", system-ui, sans-serif'; c.fillStyle = renk; c.textAlign = hiza || 'left'; c.textBaseline = 'middle'; c.fillText(s, x, y);
    }
    function yuvarlakDort(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
    function okCiz(c, x1, y1, x2, y2, renk, kal) {
      var a = Math.atan2(y2 - y1, x2 - x1), u = 6 + kal;
      c.strokeStyle = renk; c.fillStyle = renk; c.lineWidth = kal; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - u * Math.cos(a - 0.45), y2 - u * Math.sin(a - 0.45)); c.lineTo(x2 - u * Math.cos(a + 0.45), y2 - u * Math.sin(a + 0.45)); c.closePath(); c.fill();
    }
    // Basınç işaretleri (+ / −): sayısı basınçla orantılı
    function isaretler(c, x0, y0, x1, y1, p, tohum) {
      var n = Math.min(6, Math.round(Math.abs(p) / 55)); if (!n) return;
      var renk = p > 0 ? R.arti : R.eksi;
      for (var i = 0; i < n; i++) {
        var fx = ((i * 0.618 + tohum) % 1), fy = ((i * 0.37 + tohum * 1.7) % 1);
        var x = ara(x0, x1, 0.12 + fx * 0.76), y = ara(y0, y1, 0.15 + fy * 0.7);
        yazi(c, p > 0 ? '+' : '−', x, y, renk, 15, 'center', true);
      }
    }

    /* ---------- an: kanal ve orta kulak basıncı, zarın konumu, anlık kompliyans ---------- */
    function an() {
      var n = nerede(saat), a = n.a, r = { kanal: 0, orta: 0, egriler: [], suan: null, manevra: null, tupAcik: false, hava: 0, nefes: null };
      if (sekme === 'tip') {
        var par = tipPar(), sh = sahneAd();
        r.orta = sh === 'negatif' ? par.tepe : 0;
        var u = a.tur === 'tarama' ? n.u : 1;
        r.kanal = a.tur === 'tarama' ? basinc(u) : 0;
        r.egriler.push({ par: par, u: u, renk: R.e1 });
        r.suan = { p: basinc(u), y: egri(par, basinc(u)), u: u };
        return r;
      }
      if (testId === 'patulos') {
        var pt = patulos(durum, saat), nf = nefesFaz(saat);
        r.orta = pt.orta; r.nefes = { al: nf.al, s: nf.s }; r.tupAcik = durum === 'patulos'; r.hava = durum === 'patulos' ? nf.s : 0;
        return r;
      }
      var tepeler = ostakiTepeler(testId, durum), renkler = [R.e1, R.e2, R.e3];
      var bitenler = n.l.slice(0, n.i).filter(function (x) { return x.tur === 'tarama'; }).length;
      // orta kulak basıncı: son tamamlanan taramanın tepesi; manevra sırasında bir sonrakine geçer
      var mevcut = tepeler[Math.max(0, bitenler - (a.tur === 'tarama' ? 0 : 1))];
      if (a.tur === 'tarama') mevcut = tepeler[a.i];
      r.orta = mevcut; r.kanal = 0;
      n.l.forEach(function (x, j) {
        if (x.tur !== 'tarama' || j > n.i) return;
        var u = j < n.i ? 1 : n.u, par = { tepe: tepeler[x.i], sk: durum === 'bozuk' ? 0.6 : 0.7, genis: durum === 'bozuk' ? 75 : 60, hacim: 1 };
        r.egriler.push({ par: par, u: u, renk: renkler[x.i], ad: testId === 'uclu' ? [T.eGrafik1, T.eGrafik2, T.eGrafik3][x.i] : [T.eOnce, T.eSonra][x.i], i: x.i });
        if (j === n.i) { r.suan = { p: basinc(u), y: egri(par, basinc(u)), u: u }; r.kanal = basinc(u); }
      });
      if (a.tur === 'manevra') {
        var once = tepeler[bitenler - 1], sonra = tepeler[bitenler], k = yumusak((n.u - 0.25) / 0.55);
        r.manevra = { m: a.m, u: n.u };
        r.tupAcik = durum !== 'bozuk' && n.u > 0.2 && n.u < 0.85;
        r.orta = ara(once, sonra, durum === 'bozuk' ? 0 : k);
        r.kanal = a.m === 'toynbee' ? 200 * yumusak(Math.min(1, n.u / 0.2)) * (1 - yumusak((n.u - 0.85) / 0.15)) : 0;
        r.hava = r.tupAcik ? (a.m === 'valsalva' ? 1 : -1) : 0;
      }
      if (a.tur === 'bekle') r.kanal = 0;
      return r;
    }

    /* ---------- kesit ---------- */
    function cizKesit(c, w, h, s) {
      var sh = sekme === 'tip' ? sahneAd() : 'normal', o = tip();
      var cy = h * 0.4, kh = h * 0.2, zarX = w * 0.44, ortaS = w * 0.76, ortaU = cy - h * 0.27, ortaA = cy + h * 0.2;
      var probU = w * 0.2;
      // doku
      c.fillStyle = R.doku; c.fillRect(0, 0, w, h);
      // orta kulak boşluğu
      yuvarlakDort(c, zarX, ortaU, ortaS - zarX, ortaA - ortaU, 14);
      c.fillStyle = sh === 'sivi' ? R.sivi : R.orta; c.fill();
      if (sh === 'sivi') {   // sıvı kabarcıkları
        c.strokeStyle = R.yuzey; c.lineWidth = 1.2;
        [[0.3, 0.3], [0.62, 0.55], [0.45, 0.78], [0.8, 0.25]].forEach(function (q, i) { c.beginPath(); c.arc(ara(zarX, ortaS, q[0]), ara(ortaU, ortaA, q[1]) + Math.sin(saat * 1.3 + i) * 2, 3 + i % 2, 0, Math.PI * 2); c.stroke(); });
      }
      // östaki tüpü: orta kulağın tabanından aşağı sağa, nazofarenkse
      // (sağ alttaki oynat düğmesinin altında kalmasın diye nazofarenks ortaya yakın)
      var t0 = { x: ortaS - w * 0.07, y: ortaA - 2 }, kt = { x: w * 0.77, y: h * 0.71 }, t1 = { x: w * 0.69, y: h * 0.81 }, nz = { x: w * 0.68, y: h * 0.88 };
      var tupNokta = function (q) { return { x: (1 - q) * (1 - q) * t1.x + 2 * (1 - q) * q * kt.x + q * q * t0.x, y: (1 - q) * (1 - q) * t1.y + 2 * (1 - q) * q * kt.y + q * q * t0.y }; };
      var acik = s.tupAcik, tg = acik ? 7 : 2.2;
      c.lineCap = 'round';
      c.strokeStyle = R.dokuK; c.lineWidth = tg + 6; c.beginPath(); c.moveTo(t0.x, t0.y); c.quadraticCurveTo(kt.x, kt.y, t1.x, t1.y); c.stroke();
      c.strokeStyle = acik ? R.orta : R.dokuK; c.lineWidth = tg; c.beginPath(); c.moveTo(t0.x, t0.y); c.quadraticCurveTo(kt.x, kt.y, t1.x, t1.y); c.stroke();
      c.lineCap = 'butt';
      // nazofarenks
      c.fillStyle = R.orta; c.beginPath(); c.ellipse(nz.x, nz.y, w * 0.12, h * 0.075, 0, 0, Math.PI * 2); c.fill();
      // tüpteki hava akışı
      if (s.hava) {
        for (var k = 0; k < 3; k++) {
          var f = ((saat * 0.9 + k / 3) % 1), q = s.hava > 0 ? f : 1 - f;
          var bn = tupNokta(q);
          c.fillStyle = R.hava; c.globalAlpha = 0.85 * Math.min(1, Math.abs(s.hava) * 1.5); c.beginPath(); c.arc(bn.x, bn.y, 3.2, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
        }
      }
      if (sekme === 'ostaki' && durum === 'bozuk' && s.manevra && s.manevra.u > 0.2 && s.manevra.u < 0.85) {   // tüp açılmıyor
        var mn = tupNokta(0.5), mx = mn.x, my = mn.y, z = 6;
        c.strokeStyle = R.eksi; c.lineWidth = 2.5; c.beginPath(); c.moveTo(mx - z, my - z); c.lineTo(mx + z, my + z); c.moveTo(mx + z, my - z); c.lineTo(mx - z, my + z); c.stroke();
      }
      // kulak kanalı (prob ucundan zara)
      c.fillStyle = R.kanal; c.beginPath(); c.moveTo(0, cy - kh * 0.62); c.lineTo(zarX, cy - kh * 0.5); c.lineTo(zarX, cy + kh * 0.5); c.lineTo(0, cy + kh * 0.62); c.closePath(); c.fill();
      // ölçülen hacim (B'de)
      if (sekme === 'tip' && o.id === 'B') {
        c.fillStyle = R.hacim; c.globalAlpha = 0.35;
        if (bId === 'perf') { c.fillRect(probU, cy - kh * 0.56, zarX - probU, kh * 1.12); yuvarlakDort(c, zarX, ortaU, ortaS - zarX, ortaA - ortaU, 14); c.fill(); }
        else if (bId === 'buson') c.fillRect(probU, cy - kh * 0.6, w * 0.035, kh * 1.2);
        else c.fillRect(probU, cy - kh * 0.56, zarX - probU, kh * 1.12);
        c.globalAlpha = 1;
      }
      // buşon
      if (sh === 'buson') {
        c.fillStyle = R.buson; c.beginPath(); c.moveTo(probU + w * 0.035, cy - kh * 0.58); c.bezierCurveTo(w * 0.34, cy - kh * 0.7, w * 0.36, cy + kh * 0.7, probU + w * 0.035, cy + kh * 0.58); c.closePath(); c.fill();
      }
      // basınç işaretleri
      isaretler(c, probU + 4, cy - kh * 0.45, zarX - 8, cy + kh * 0.45, sh === 'buson' ? 0 : s.kanal, 0.21);
      if (sh !== 'sivi' && sh !== 'perf') isaretler(c, zarX + 10, ortaU + 6, ortaS - 12, ortaA - 8, s.orta, 0.53);
      // zar: basınç farkı zarı iter (kanal > orta → içe, sağa)
      var hare = { normal: 1, sert: 0.35, kopuk: 1.6, sivi: 0.04, negatif: 1, perf: 0, buson: 1 }[sh];
      var fark = (sh === 'perf' ? 0 : s.kanal - s.orta) / 300, d = Math.max(-1, Math.min(1, fark)) * hare;
      var titre = 0;
      if (sekme === 'tip' && s.suan && sh !== 'buson' && sh !== 'perf') titre = Math.sin(saat * 46) * 3.2 * Math.min(1, s.suan.y / 0.7) * (sh === 'kopuk' ? 1.2 : 1);
      if (sekme === 'ostaki' && s.suan) titre = Math.sin(saat * 46) * 3.2 * Math.min(1, s.suan.y / 0.7);
      var umboX = zarX + d * w * 0.05 + titre, zu = cy - kh * 0.78, za = cy + kh * 0.78;
      c.strokeStyle = R.zar; c.lineWidth = sh === 'sert' ? 5 : sh === 'kopuk' ? 2 : 3.2; c.lineCap = 'round';
      if (sh === 'perf') {
        c.beginPath(); c.moveTo(zarX, zu); c.quadraticCurveTo(zarX + 2, cy - kh * 0.4, zarX + 3, cy - kh * 0.22); c.stroke();
        c.beginPath(); c.moveTo(zarX, za); c.quadraticCurveTo(zarX + 2, cy + kh * 0.4, zarX + 3, cy + kh * 0.22); c.stroke();
      } else { c.beginPath(); c.moveTo(zarX, zu); c.quadraticCurveTo(umboX * 2 - zarX, cy, zarX, za); c.stroke(); }
      c.lineCap = 'butt';
      // kemikçikler: malleus sapı umboda, başı yukarıda; inkus; stapes oval pencereye
      var gx = sh === 'sert' ? 0.25 : sh === 'kopuk' ? 1 : 1, kayU = (umboX - zarX) * (sh === 'sert' ? 0.3 : 0.6);
      var umb = { x: zarX + (umboX - zarX) * 0.5 + 2, y: cy }, mBas = { x: zarX + w * 0.05 + kayU * 0.4, y: ortaU + h * 0.07 };
      var inG = { x: zarX + w * 0.11 + kayU * 0.4, y: ortaU + h * 0.075 }, inU = { x: zarX + w * 0.14 + kayU * 0.6, y: cy - h * 0.02 };
      var stK = sh === 'kopuk' ? 0 : kayU * gx * 0.7, stB = { x: inU.x + (sh === 'kopuk' ? w * 0.035 : 3) + (sh === 'kopuk' ? 0 : 0), y: inU.y }, ayak = { x: ortaS - 4 + stK * 0.2, y: cy - h * 0.02 };
      c.strokeStyle = R.kemik; c.fillStyle = R.kemik; c.lineCap = 'round';
      c.lineWidth = 4; c.beginPath(); c.moveTo(umb.x, umb.y); c.lineTo(mBas.x, mBas.y + 4); c.stroke();
      c.beginPath(); c.arc(mBas.x, mBas.y, 6, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(inG.x, inG.y, 7, 6, 0, 0, Math.PI * 2); c.fill();
      c.lineWidth = 3.5; c.beginPath(); c.moveTo(inG.x, inG.y); c.lineTo(inU.x, inU.y); c.stroke();
      // stapes (üzengi)
      c.lineWidth = 2.5; c.beginPath(); c.moveTo(stB.x + stK, stB.y); c.lineTo(ayak.x - 2, ayak.y - 7); c.moveTo(stB.x + stK, stB.y); c.lineTo(ayak.x - 2, ayak.y + 7); c.stroke();
      c.lineWidth = 3; c.beginPath(); c.moveTo(ayak.x, ayak.y - 9); c.lineTo(ayak.x, ayak.y + 9); c.stroke();
      c.lineCap = 'butt';
      if (sh === 'kopuk') {   // kopukluk işareti
        c.strokeStyle = R.eksi; c.lineWidth = 2; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(inU.x + 4, inU.y - 9); c.lineTo(stB.x - 2, inU.y + 9); c.stroke(); c.setLineDash([]);
      }
      if (sh === 'sert') {    // fiksasyon: ayak tabanında kilit taraması
        c.strokeStyle = R.kilit; c.lineWidth = 2;
        for (var i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(ayak.x + 2, ayak.y + i * 5 - 3); c.lineTo(ayak.x + 9, ayak.y + i * 5 + 3); c.stroke(); }
      }
      // prob
      c.fillStyle = R.prob; yuvarlakDort(c, -8, cy - kh * 0.75, probU + 8, kh * 1.5, 8); c.fill();
      c.fillStyle = R.yuzey; c.beginPath(); c.arc(probU - 6, cy, 2.6, 0, Math.PI * 2); c.fill();
      // prob tonu dalgaları
      if (sh !== 'buson' && (sekme === 'tip' ? s.suan && s.suan.u < 1 : s.suan && s.suan.u < 1)) {
        c.strokeStyle = R.ses; c.lineWidth = 1.6;
        for (var j = 0; j < 3; j++) {
          var f2 = ((saat * 1.6 + j / 3) % 1), rr = 6 + f2 * (zarX - probU - 14);
          c.globalAlpha = 1 - f2; c.beginPath(); c.arc(probU, cy, rr, -0.45, 0.45); c.stroke();
        }
        c.globalAlpha = 1;
      }
      // etiketler
      var b = 11, m = R.muted;
      yazi(c, T.etProb, probU * 0.45, cy + kh * 1.05, m, b, 'center');
      yazi(c, T.etKanal, (probU + zarX) / 2, cy - kh * 0.95, m, b, 'center');
      yazi(c, T.etZar, zarX, za + 10, m, b, 'center');
      yazi(c, T.etOrta, (zarX + ortaS) / 2 + 6, ortaA - 10, sh === 'sivi' ? R.ink : m, b, 'center');
      yazi(c, T.etTuba, w * 0.64, h * 0.7, m, b, 'right');
      yazi(c, T.etNazo, nz.x, nz.y + h * 0.005, m, b - 1, 'center');
      // basınç göstergeleri (sol üst)
      var gx0 = 8, gy0 = 13;
      yazi(c, T.etKanal + ': ' + dapa(s.kanal), gx0, gy0, R.ink, 12, 'left', true);
      if (sh !== 'perf' && sh !== 'sivi') yazi(c, T.etOrta + ': ' + dapa(s.orta), gx0, gy0 + 17, R.ink, 12, 'left', true);
    }

    /* ---------- timpanogram ---------- */
    function cizGrafik(c, w, h, s) {
      var sl = 40, sg = 12, su = 24, sa = 30, gw = w - sl - sg, gh = h - su - sa;
      var pat = sekme === 'ostaki' && testId === 'patulos';
      var yMax = sekme === 'tip' && tipId === 'Ad' ? 2.2 : 1.5;
      var X = function (p) { return sl + (p - B_ALT) / (B_UST - B_ALT) * gw; }, Y = function (v) { return su + gh - Math.max(0, Math.min(yMax, v)) / yMax * gh; };
      c.fillStyle = R.yuzey; c.fillRect(0, 0, w, h);
      c.strokeStyle = R.line; c.lineWidth = 1; c.font = '10px "IBM Plex Mono", monospace';
      var ys = yMax > 2 ? [0, 0.5, 1, 1.5, 2] : [0, 0.5, 1, 1.5];
      ys.forEach(function (v) { c.beginPath(); c.moveTo(sl, Y(v)); c.lineTo(sl + gw, Y(v)); c.stroke(); yazi(c, String(v).replace('.', ','), sl - 5, Y(v), R.muted, 10, 'right'); });
      if (pat) {
        yazi(c, T.eZaman, sl + gw / 2, h - 9, R.muted, 10, 'center');
        yazi(c, T.etKomp, 4, 10, R.muted, 10, 'left');
        // son 2 nefesin izi
        var pencere = NEFES * 2, t0 = Math.max(0, saat - pencere);
        c.strokeStyle = R.e1; c.lineWidth = 2.4; c.beginPath();
        for (var i = 0; i <= 120; i++) { var tt = t0 + pencere * i / 120; if (tt > saat) break; var v = patulos(durum, tt).komp; var x = sl + (tt - t0) / pencere * gw; if (i) c.lineTo(x, Y(v)); else c.moveTo(x, Y(v)); }
        c.stroke();
        // nefes alma bölgeleri
        for (var n = Math.floor(t0 / NEFES); n * NEFES < saat; n++) {
          var a0 = Math.max(t0, n * NEFES), a1 = Math.min(saat, n * NEFES + NEFES / 2); if (a1 <= a0) continue;
          c.fillStyle = R.alan; c.globalAlpha = 0.5; c.fillRect(sl + (a0 - t0) / pencere * gw, su, (a1 - a0) / pencere * gw, gh); c.globalAlpha = 1;
          yazi(c, T.eAl, sl + ((a0 + a1) / 2 - t0) / pencere * gw, su + 8, R.muted, 10, 'center');
        }
        return;
      }
      [-400, -300, -200, -100, 0, 100, 200].forEach(function (p) {
        c.strokeStyle = R.line; c.beginPath(); c.moveTo(X(p), su); c.lineTo(X(p), su + gh); c.stroke();
        if (p % 200 === 0 || w > 380) yazi(c, p > 0 ? '+' + p : String(p).replace('-', '−'), X(p), su + gh + 11, R.muted, 10, 'center');
      });
      yazi(c, T.etBasinc + ' (daPa)', sl + gw / 2, h - 7, R.muted, 10, 'center');
      yazi(c, T.etKomp, 4, 10, R.muted, 10, 'left');
      // Tip A alanı
      c.fillStyle = R.alan; c.fillRect(X(-100), Y(1.3), X(50) - X(-100), Y(0.35) - Y(1.3));
      c.strokeStyle = R.muted; c.setLineDash([4, 3]); c.strokeRect(X(-100), Y(1.3), X(50) - X(-100), Y(0.35) - Y(1.3)); c.setLineDash([]);
      yazi(c, T.etAlan, X(-25), Y(1.3) - 7, R.muted, 10, 'center');
      // eğriler
      var etiketY = su + 4;
      s.egriler.forEach(function (e, k) {
        var adimS = 90, u = e.u;
        c.strokeStyle = e.renk; c.lineWidth = 2.6; c.lineJoin = 'round';
        if (sekme === 'ostaki' && k > 0) c.setLineDash(k === 1 ? [7, 4] : [2, 4]);
        c.beginPath();
        for (var i = 0; i <= adimS; i++) { var q = u * i / adimS, p = basinc(q), x = X(p), y = Y(egri(e.par, p)); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
        c.stroke(); c.setLineDash([]);
        // tepe işareti
        if (e.par.tepe != null && basinc(u) <= e.par.tepe) {
          var tx = X(e.par.tepe), ty = Y(e.par.sk);
          c.fillStyle = e.renk; c.beginPath(); c.arc(tx, ty, 3.6, 0, Math.PI * 2); c.fill();
          if (sekme === 'tip') { c.strokeStyle = e.renk; c.setLineDash([3, 3]); c.lineWidth = 1.2; c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx, su + gh); c.stroke(); c.setLineDash([]); }
        }
        if (e.ad) {   // açıklama satırı (östaki)
          c.strokeStyle = e.renk; c.lineWidth = 2.6; if (k > 0) c.setLineDash(k === 1 ? [7, 4] : [2, 4]);
          var lx = sl + 8; c.beginPath(); c.moveTo(lx, etiketY + k * 15); c.lineTo(lx + 18, etiketY + k * 15); c.stroke(); c.setLineDash([]);
          yazi(c, e.ad + (e.par.tepe != null && e.u >= 1 ? ' (' + dapa(e.par.tepe).replace(' daPa', '') + ')' : ''), lx + 23, etiketY + k * 15, R.ink, 10.5, 'left');
        }
      });
      // anlık nokta
      if (s.suan && s.suan.u < 1) {
        var sx = X(s.suan.p), sy = Y(s.suan.y);
        c.strokeStyle = R.muted; c.lineWidth = 1; c.beginPath(); c.moveTo(sx, su); c.lineTo(sx, su + gh); c.stroke();
        c.fillStyle = R.ink; c.beginPath(); c.arc(sx, sy, 4.5, 0, Math.PI * 2); c.fill();
      }
      // tip sekmesinde tepe yazısı
      if (sekme === 'tip' && s.egriler[0]) {
        var par = s.egriler[0].par, tamam = s.egriler[0].u >= 1, yaz2;
        if (tamam || (par.tepe != null && basinc(s.egriler[0].u) <= par.tepe)) {
          yaz2 = par.tepe == null ? T.tepeYok : T.etTepe + ' ' + dapa(par.tepe) + ' · ' + ml(par.sk);
          c.font = '600 11px "IBM Plex Sans", system-ui, sans-serif'; var tw = c.measureText(yaz2).width + 12;
          var bx = Math.min(sl + gw - tw, Math.max(sl, (par.tepe == null ? X(-100) : X(par.tepe)) - tw / 2)), by = par.tepe == null ? Y(par.sk) - 26 : Math.max(su, Y(par.sk) - 26);
          if (by < su) by = su; c.fillStyle = R.yuzey; c.globalAlpha = 0.9; yuvarlakDort(c, bx, by, tw, 18, 9); c.fill(); c.globalAlpha = 1;
          yazi(c, yaz2, bx + 6, by + 9, R.ink, 11, 'left', true);
        }
      }
    }

    function ciz() {
      if (!R) renkOku();
      var s = an(), k = hazir(cvK, 0.62), g = hazir(cvG, 0.58);
      cizKesit(k.c, k.w, k.h, s); cizGrafik(g.c, g.w, g.h, s);
      var y = '';
      if (sekme === 'ostaki') {
        if (s.manevra) y = s.manevra.m === 'valsalva' ? T.eValsalvaYap : T.eToynbeeYap;
        else if (s.nefes) y = T.eNefesYap + ' · ' + (s.nefes.al ? T.eAl : T.eVer);
        else if (s.suan && s.suan.u < 1 && s.egriler.length) y = s.egriler[s.egriler.length - 1].ad || '';
      }
      anlik.hidden = sekme !== 'ostaki';
      if (anlik.textContent !== y) anlik.textContent = y;
    }
    function adim(z) {
      kare = null;
      var d = Math.min(0.05, (z - son) / 1000); son = z;
      if (oynuyor) {
        saat += d;
        if (saat > sure()) { if (reduce) { saat = sure() - 0.01; oynuyor = false; oynatYaz(); } else saat = 0; }
      }
      ciz();
      if (oynuyor && kap.offsetParent !== null) kare = requestAnimationFrame(adim);
    }
    function basla() { if (!kare && oynuyor) { son = performance.now(); kare = requestAnimationFrame(adim); } else ciz(); }
    function dur() { if (kare) cancelAnimationFrame(kare); kare = null; }

    window.addEventListener('resize', function () { if (kap.offsetParent !== null) ciz(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) dur(); else if (kap.offsetParent !== null) basla(); });
    var ortam = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    function temaDegis() { R = null; if (kap.offsetParent !== null) ciz(); }
    if (ortam && ortam.addEventListener) ortam.addEventListener('change', temaDegis);
    if (window.MutationObserver) new MutationObserver(temaDegis).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });

    if (reduce) saat = sure() - 0.01;
    yaz();
    return {
      goster: function () { R = null; yaz(); basla(); },
      durdur: function () { dur(); },
      yenile: function () { R = null; yaz(); }
    };
  }

  hesap.kur = kur;
  kok.SesLabTimpan = hesap;
})(typeof window !== 'undefined' ? window : this);
