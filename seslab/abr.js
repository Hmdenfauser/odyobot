/* Ses laboratuvarı: ABR uyaranları (#seslab/abr, 2026-12-04). 2D canvas, kütüphanesiz.
   Klik, tone burst ve chirp uyaranlarının kokleada (açılmış baziler membran) uyardığı bölgeyi ve sinir liflerinin
   ateşlenme zamanlarını karşılaştırır. Toplam yanıtın yüksekliği ateşlemelerin eşzamanlılığına bağlıdır.
   Kaynak: proje sahibinin ders notları — Elektrofizyolojik Testler (ABR sunumu sl. 16, 45; İUP uyaranları sl. 8–18),
   Odyolojide Enstrümantasyon ABR-1 (sl. 26–29); Dau ve ark. 2000, Shore ve Nuttall 1985 (ders notunda anılır).
   Modeldeki sayılar ŞEMATİKTİR (ekranda sayı gösterilmez): bölge–frekans eşlemesi logaritmik, yürüyen dalga gecikmesi
   tau(f) = 1 + 5·(f/1000)^-0,5 ms (tabandan tepeye uzar), klik/chirp spektrumu 2–4 kHz ağırlıklı (ders notu: klik en çok
   2–4 kHz'i uyarır; CE-Chirp ile klik aynı spektrumda), sinir katkısı 1 kHz altında azalır (ders notu: ABR dalga formu
   ağırlıklı olarak bazal, 1000 Hz ve üzeri bölgeden). Tone burst 5 periyot (Blackman benzeri zarf).
   Hesaplar ekrandan bağımsız; test: node testler/abr-test.js
   Yazılar seslab-veri.js → abr (yönetici: icerik/sl.abr, sl.abr.<klik|tb|chirp|karsilastir>). Renkler seslab.css → --sl-a-*. */
(function (kok) {
  'use strict';
  var F_TABAN = 8000, F_TEPE = 250, N = 64, T = 17, T0 = 0.2;   // ms; T: çizilen zaman aralığı, T0: uyaranın başlangıcı
  var TB_FREK = [500, 1000, 2000, 4000];

  function frek(x) { return F_TABAN * Math.pow(F_TEPE / F_TABAN, x); }            // x: 0 taban … 1 tepe
  function yer(f) { return Math.log(f / F_TABAN) / Math.log(F_TEPE / F_TABAN); }
  function tau(f) { return 1 + 5 * Math.pow(f / 1000, -0.5); }                     // yürüyen dalga gecikmesi (ms, şematik)
  function genislik(f) { return 0.25 + 0.6 * Math.pow(1000 / f, 0.5); }             // bölgenin salınım süresi (ms): tepede uzun
  function sinir(f) { return f >= 1000 ? 1 : 0.35 + 0.65 * Math.log(f / 250) / Math.LN2 / 2; }
  function genisBant(f) { var o = Math.log(f / 2830) / Math.LN2; return 0.5 + 0.5 * Math.exp(-o * o / (2 * 0.8 * 0.8)); }
  function tbSure(F) { return 5000 / F; }                                            // 5 periyot (ms)
  function chirpGonder(f) { return tau(F_TEPE) - tau(f); }                           // alçak frekans önce gönderilir

  // Bir uyaran için her bölgenin ağırlığı (w), varış zamanı (t), salınım genişliği (s) ve sinir katkısı (n)
  function bolgeler(tur, F) {
    var l = [];
    for (var i = 0; i < N; i++) {
      var x = i / (N - 1), f = frek(x), w, t, s = genislik(f);
      if (tur === 'klik') { w = genisBant(f); t = T0 + tau(f); }
      else if (tur === 'chirp') { w = genisBant(f); t = T0 + chirpGonder(f) + tau(f); }
      else {
        var o = Math.log(f / F) / Math.LN2, D = tbSure(F);
        w = Math.exp(-o * o / (2 * 0.28 * 0.28)); t = T0 + D / 2 + tau(f); s = Math.sqrt(s * s + D * D / 16);
      }
      l.push({ x: x, f: f, w: w, t: t, s: s, n: sinir(f) });
    }
    return l;
  }
  // Toplam yanıt: her bölgenin ateşlemesi alanı sabit bir tepe; eşzamanlı ateşlemeler üst üste biner (şematik)
  function toplam(l, adim) {
    adim = adim || 0.05;
    var y = [], n = Math.round(T / adim) + 1;
    for (var k = 0; k < n; k++) {
      var t = k * adim, top = 0;
      for (var i = 0; i < l.length; i++) {
        var b = l[i], sg = 0.6 + 0.35 * b.s, d = (t - b.t) / sg;
        if (d > -5 && d < 5) top += b.w * b.n * Math.exp(-d * d / 2) / sg;
      }
      y.push(top);
    }
    return { adim: adim, y: y, tepe: Math.max.apply(null, y), tepeZaman: y.indexOf(Math.max.apply(null, y)) * adim };
  }
  // Uyaranın dalga biçimi (yalnızca çizim için, -1…1). Chirpte taşıyıcı görünür olsun diye yavaşlatıldı.
  function uyaran(tur, F, t) {
    if (tur === 'klik') return t >= T0 && t < T0 + 0.25 ? 1 : 0;
    if (tur === 'tb') {
      var D = tbSure(F), u = (t - T0) / D;
      if (u < 0 || u > 1) return 0;
      return (0.42 - 0.5 * Math.cos(2 * Math.PI * u) + 0.08 * Math.cos(4 * Math.PI * u)) * Math.sin(2 * Math.PI * 5 * u);
    }
    var L = chirpGonder(F_TABAN), v = (t - T0) / L;
    if (v < 0 || v > 1) return 0;
    var z = v < 1 / 12 ? Math.sin(Math.PI / 2 * v * 12) : v > 0.9 ? Math.cos((v - 0.9) / 0.1 * Math.PI / 2) : 1;
    return z * Math.sin(2 * Math.PI * L * (0.3 * v + 1.1 * v * v * v));
  }

  var hesap = { frek: frek, yer: yer, tau: tau, sinir: sinir, genisBant: genisBant, tbSure: tbSure, chirpGonder: chirpGonder,
    bolgeler: bolgeler, toplam: toplam, uyaran: uyaran, T: T, T0: T0, N: N, TB_FREK: TB_FREK, F_TABAN: F_TABAN, F_TEPE: F_TEPE };
  if (typeof module !== 'undefined' && module.exports) { module.exports = hesap; return; }

  function el(ad, ozellik, cocuklar) {
    var e = document.createElement(ad);
    if (ozellik) Object.keys(ozellik).forEach(function (k) {
      if (k === 'text') e.textContent = ozellik[k]; else if (k === 'class') e.className = ozellik[k]; else e.setAttribute(k, ozellik[k]);
    });
    (cocuklar || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }

  var W = 360, H = 404, L = 40, R = 350;   // mantıksal çizim alanı; zaman ekseni L…R
  var HIZ = 3.2, BEKLE = 1.6;              // model ms / gerçek sn (yavaşlatılmış); sonda bekleme (sn)
  var TURLER = ['klik', 'tb', 'chirp'];
  // Sarmal koklea (2026-12-04, proje sahibinin isteği): kıvrık koklea üstten; taban dışta (oval pencere), tepe ortada.
  // Yer x (0 taban … 1 tepe) sarmal boyunca 2,5 tura yayılır; yarıçap tabandan tepeye 1 → 0,2 (logaritmik sarmal, şematik).
  var SW = 360, SH = 230, TUR = 2.5, TMAX = TUR * 2 * Math.PI, SK = Math.log(5) / TMAX, FI0 = 0.3 * Math.PI;
  function sarmal(x, cx, cy, Rb) { var th = x * TMAX, r = Rb * Math.exp(-SK * th), fi = FI0 - th; return [cx + r * Math.cos(fi), cy + r * Math.sin(fi), r]; }
  function tx(t) { return L + (R - L) * t / T; }
  function px(x) { return L + (R - L) * x; }

  function kur(kokEl, ayar) {
    var veri = ayar.veri, O = veri.abr;
    var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var sekme = 'klik', F = 1000, oynuyor = !reduce, calisiyor = false, saat = 0, son = 0, kare = null, renk = null, yakin = false;
    var veriler = null;
    function hazirla() {
      veriler = {};
      TURLER.forEach(function (tur) { var b = bolgeler(tur, F); veriler[tur] = { b: b, top: toplam(b) }; });
      veriler.olcek = Math.max(veriler.klik.top.tepe, veriler.tb.top.tepe, veriler.chirp.top.tepe);
    }
    function an() { if (!oynuyor && !calisiyor && reduce) return T; var d = (saat * HIZ) % (T + BEKLE * HIZ); return Math.min(T, d); }

    var kap = el('div', { 'class': 'sl sl-abr' });
    var sekmeler = el('div', { 'class': 'sl-g-sahneler sl-a-sekmeler', role: 'group' });
    var frBaslik = el('h3', { 'class': 'g3d-baslik' }), frTus = el('div', { 'class': 'sl-a-frek', role: 'group' });
    var cv = el('canvas', { 'class': 'sl-a-tuval', role: 'img' }), cvS = el('canvas', { 'class': 'sl-a-sarmal', role: 'img' });
    var IP = window.SesLabIpucu, oynat = el('button', { type: 'button', 'class': 'sl-yuv' }), buyBtn = el('button', { type: 'button', 'class': 'sl-yuv' });
    var cerceve = el('div', { 'class': 'sl-g-sahne' }, [cvS, el('div', { 'class': 'sl-a-ayrac' }), cv, el('div', { 'class': 'sl-sag-alt' }, [buyBtn, oynat])]);
    if (IP) IP.buyutec(buyBtn, { yakinMi: function () { return yakin; }, degistir: function () { yakin = !yakin; ciz(); },
      yakinlastir: function () { return veri.metinler.yakinlastir || 'Yakınlaştır'; }, uzaklastir: function () { return veri.metinler.basiGoster || 'Uzaklaştır'; } });
    else { buyBtn.textContent = '⌕'; buyBtn.addEventListener('click', function () { yakin = !yakin; ciz(); }); }
    var oynatIp = IP ? IP.bagla(oynat, function () { return oynuyor ? veri.metinler.duraklat : veri.metinler.oynat; }) : null;
    var durum = el('p', { 'class': 'sl-g-durum', 'aria-live': 'polite' });
    var kart = el('article', { 'class': 'card sl-g-kart' });
    var kB = el('h3', { 'class': 'g3d-baslik' }), kA = el('p', { 'class': 'sl-g-aciklama' }), kL = el('dl', { 'class': 'sl-g-durumlar' });
    [kB, kA, kL].forEach(function (x) { kart.appendChild(x); });
    var uyari = el('p', { 'class': 'note' }), kaynak = el('p', { 'class': 'note' }), duzen = el('div', { 'class': 'sl-g-duzen' });
    [sekmeler, frBaslik, frTus, cerceve, durum, kart, uyari, kaynak, duzen].forEach(function (x) { kap.appendChild(x); });
    kokEl.appendChild(kap);

    var sTus = ['klik', 'tb', 'chirp', 'karsilastir'].map(function (id) {
      var b = el('button', { type: 'button', 'class': 'sl-g-stus', 'aria-pressed': 'false' });
      b.addEventListener('click', function () { if (sekme !== id) { sekme = id; saat = 0; yaz(); ciz(); basla(); } });
      sekmeler.appendChild(b); return { id: id, b: b };
    });
    var fTus = TB_FREK.map(function (fr) {
      var b = el('button', { type: 'button', 'class': 'sl-d-tus', 'aria-pressed': 'false', text: fr >= 1000 ? (fr / 1000) + ' kHz' : fr + ' Hz' });
      b.addEventListener('click', function () { if (F !== fr) { F = fr; hazirla(); saat = 0; yaz(); ciz(); basla(); } });
      frTus.appendChild(b); return { f: fr, b: b };
    });
    oynat.addEventListener('click', function () { oynuyor = !oynuyor; yaz(); if (oynuyor) basla(); else ciz(); });

    var olcu = document.createElement('canvas').getContext('2d');
    function renkOku() {
      var st = getComputedStyle(kap), v = function (n) { return st.getPropertyValue(n).trim(); };
      renk = { yazi: v('--ink'), soluk: v('--muted'), cizgi: v('--line'), zemin: v('--surface'), bm: v('--sl-a-bm'), uyaran: v('--sl-a-uyaran'),
        klik: v('--sl-a-klik'), tb: v('--sl-a-tb'), chirp: v('--sl-a-chirp'), imlec: v('--sl-a-imlec') };
    }
    function yazi(x, t, a, b) { x.save(); x.lineJoin = 'round'; x.lineWidth = 4; x.strokeStyle = renk.zemin; x.strokeText(t, a, b); x.restore(); x.fillText(t, a, b); }
    function frYaz(f) { return f >= 1000 ? (f / 1000) + 'k' : String(f); }
    function etiket(x, t, a, b) { x.font = '600 12px "IBM Plex Sans", sans-serif'; x.fillStyle = renk.yazi; x.textAlign = 'left'; yazi(x, t, a, b); x.font = '500 11px "IBM Plex Sans", sans-serif'; }
    function imlec(x, t, y0, y1) { if (t >= T) return; x.strokeStyle = renk.imlec; x.lineWidth = 1; x.setLineDash([3, 3]); x.beginPath(); x.moveTo(tx(t), y0); x.lineTo(tx(t), y1); x.stroke(); x.setLineDash([]); }

    // Açılmış koklea: soldan sağa taban → tepe; üstte o anki uyarılma (yürüyen dalga), altta ateşleyen sinir lifleri
    function koklea(x, tur, t, y, boy, ad) {
      var b = veriler[tur].b, ort = y + boy * 0.62, gen = boy * 0.5;
      x.fillStyle = renk.bm; x.globalAlpha = 0.35;
      x.beginPath(); x.moveTo(px(0), ort - 2); x.lineTo(px(1), ort - 6); x.lineTo(px(1), ort + 6); x.lineTo(px(0), ort + 2); x.closePath(); x.fill(); x.globalAlpha = 1;
      // İz: o ana kadar her bölgenin ulaştığı en büyük uyarılma (silik dolgu); animasyon bitince hangi bölgelerin uyarıldığı görünür
      x.fillStyle = renk[tur]; x.globalAlpha = 0.18; x.beginPath(); x.moveTo(px(0), ort);
      for (var q = 0; q < b.length; q++) { var bq = b[q], dq = Math.min(0, t - bq.t); x.lineTo(px(bq.x), ort - gen * bq.w * Math.exp(-dq * dq / (2 * bq.s * bq.s))); }
      x.lineTo(px(1), ort); x.closePath(); x.fill(); x.globalAlpha = 1;
      x.strokeStyle = renk[tur]; x.lineWidth = 2; x.beginPath();
      for (var i = 0; i < b.length; i++) {
        var o = b[i], d = t - o.t, e = o.w * Math.exp(-d * d / (2 * o.s * o.s)), yy = ort - gen * e * Math.cos(2 * Math.PI * d / (2.4 * o.s));
        if (i === 0) x.moveTo(px(o.x), yy); else x.lineTo(px(o.x), yy);
      }
      x.stroke();
      for (var j = 0; j < b.length; j += 2) {
        var p = b[j], dd = t - p.t, a = p.w * p.n * Math.exp(-dd * dd / (2 * 0.3 * 0.3));
        if (a < 0.04) continue;
        x.globalAlpha = Math.min(1, a * 1.3); x.fillStyle = renk[tur]; x.beginPath(); x.arc(px(p.x), ort + 11, 2.6, 0, 2 * Math.PI); x.fill();
      }
      x.globalAlpha = 1; x.fillStyle = renk.soluk; x.textAlign = 'center';
      if (ad) [8000, 4000, 2000, 1000, 500, 250].forEach(function (f) { x.textAlign = f === 8000 ? 'left' : f === 250 ? 'right' : 'center'; yazi(x, frYaz(f), px(yer(f)), y + boy + 6); });
    }
    function toplamCiz(x, tur, t, y, boy) {
      var tp = veriler[tur].top, olc = boy / veriler.olcek, n = Math.min(tp.y.length, Math.floor(t / tp.adim) + 1);
      x.strokeStyle = renk.cizgi; x.lineWidth = 1; x.beginPath(); x.moveTo(L, y + boy); x.lineTo(R, y + boy); x.stroke();
      x.strokeStyle = renk[tur]; x.lineWidth = 2; x.beginPath();
      for (var k = 0; k < n; k++) { var xx = tx(k * tp.adim), yy = y + boy - tp.y[k] * olc; if (k === 0) x.moveTo(xx, yy); else x.lineTo(xx, yy); }
      x.stroke();
    }
    function uyaranCiz(x, tur, t, y, boy) {
      x.strokeStyle = renk.cizgi; x.lineWidth = 1; x.beginPath(); x.moveTo(L, y + boy / 2); x.lineTo(R, y + boy / 2); x.stroke();
      x.strokeStyle = renk[tur]; x.lineWidth = 1.6; x.beginPath();
      for (var k = 0; k <= 640; k++) { var tt = k * T / 640, yy = y + boy / 2 - uyaran(tur, F, tt) * boy * 0.45; if (k === 0) x.moveTo(tx(tt), yy); else x.lineTo(tx(tt), yy); }
      x.stroke();
    }
    function ateslemeCiz(x, tur, t, y, boy) {
      var b = veriler[tur].b;
      x.strokeStyle = renk.cizgi; x.lineWidth = 1; x.strokeRect(L, y, R - L, boy);
      x.fillStyle = renk.soluk; x.textAlign = 'right'; yazi(x, frYaz(F_TABAN), L - 4, y + 5); yazi(x, frYaz(F_TEPE), L - 4, y + boy - 5);
      x.fillStyle = renk[tur];
      for (var i = 0; i < b.length; i++) {
        var o = b[i], a = o.w * o.n;
        if (a < 0.08 || o.t > t || o.t > T) continue;
        x.globalAlpha = Math.min(1, 0.2 + a); x.beginPath(); x.arc(tx(o.t), y + 3 + (boy - 6) * o.x, 2.2, 0, 2 * Math.PI); x.fill();
      }
      x.globalAlpha = 1;
    }

    // Tek sarmal: gri kanal, o ana kadarki iz (silik), o anki uyarılma (parlak, kalın), ateşleyen sinir lifleri (modiolusa doğru çizgiler)
    function sarmalTek(x, tur, t, cx, cy, Rb, etiketli) {
      var b = veriler[tur].b, n = b.length, kal = Rb * 0.16, ALT = 4, M = (n - 1) * ALT;
      // İnce örnekleme: her bölge arası ALT parçaya bölünür; kanal kenarları (iç/dış) önceden hesaplanır, dörtgen şeritle boyanır
      var kn = [];
      for (var m = 0; m <= M; m++) {
        var xx = m / M, h = 0.0004, p0 = sarmal(xx, cx, cy, Rb), p1 = sarmal(Math.min(1, xx + h), cx, cy, Rb), p2 = sarmal(Math.max(0, xx - h), cx, cy, Rb);
        var tx_ = p1[0] - p2[0], ty_ = p1[1] - p2[1], l = Math.sqrt(tx_ * tx_ + ty_ * ty_) || 1, nx = -ty_ / l, ny = tx_ / l, w = kal * (1 - 0.55 * xx) / 2;
        kn.push({ p: p0, nx: nx, ny: ny, w: w, i: Math.min(n - 1, Math.floor(m / ALT)) });
      }
      function serit(m0, m1, kalin, renkS, alfa) {
        var A_ = kn[m0], B_ = kn[m1], wa = A_.w * kalin, wb = B_.w * kalin;
        x.fillStyle = renkS; x.globalAlpha = alfa; x.beginPath();
        x.moveTo(A_.p[0] + A_.nx * wa, A_.p[1] + A_.ny * wa); x.lineTo(B_.p[0] + B_.nx * wb, B_.p[1] + B_.ny * wb);
        x.lineTo(B_.p[0] - B_.nx * wb, B_.p[1] - B_.ny * wb); x.lineTo(A_.p[0] - A_.nx * wa, A_.p[1] - A_.ny * wa); x.closePath(); x.fill();
      }
      // kanal: tek parça şerit (iç ve dış kenar)
      x.fillStyle = renk.bm; x.globalAlpha = 0.35; x.beginPath();
      kn.forEach(function (k, j) { var px_ = k.p[0] + k.nx * k.w, py_ = k.p[1] + k.ny * k.w; if (j === 0) x.moveTo(px_, py_); else x.lineTo(px_, py_); });
      for (var r = kn.length - 1; r >= 0; r--) x.lineTo(kn[r].p[0] - kn[r].nx * kn[r].w, kn[r].p[1] - kn[r].ny * kn[r].w);
      x.closePath(); x.fill(); x.globalAlpha = 1;
      // sinir lifleri: kanaldan merkeze (modiolus) doğru; bölge ateşlerken yanar
      for (var j = 0; j < n; j += 2) {
        var o = b[j], d = t - o.t, at = o.w * o.n * Math.exp(-d * d / (2 * 0.35 * 0.35));
        if (at < 0.05) continue;
        var q = sarmal(o.x, cx, cy, Rb), ic = 0.45; x.strokeStyle = renk[tur]; x.globalAlpha = Math.min(1, at * 1.2); x.lineWidth = 1.4; x.lineCap = 'round';
        x.beginPath(); x.moveTo(q[0], q[1]); x.lineTo(q[0] + (cx - q[0]) * ic, q[1] + (cy - q[1]) * ic); x.stroke();
      }
      // iz (silik) ve o anki uyarılma (parlak, kalınlaşır)
      for (var k2 = 0; k2 < M; k2++) {
        var bo = b[kn[k2].i], dd = t - bo.t, e = bo.w * Math.exp(-dd * dd / (2 * bo.s * bo.s)), dz = Math.min(0, dd), iz = bo.w * Math.exp(-dz * dz / (2 * bo.s * bo.s));
        if (iz > 0.03) serit(k2, k2 + 1, 1, renk[tur], 0.25 * iz);
        if (e > 0.03) serit(k2, k2 + 1, 1 + 0.8 * e, renk[tur], Math.min(1, e));
      }
      x.globalAlpha = 1;
      // oval pencere (taban) ve ses girişi: uyaran çalarken nabız gibi atar
      var tb0 = sarmal(0, cx, cy, Rb), ses = Math.abs(uyaran(tur, F, t)) > 0.02 || (tur === 'klik' && t >= T0 && t < T0 + 0.6);
      x.fillStyle = ses ? renk[tur] : renk.soluk; x.beginPath(); x.arc(tb0[0] + kal * 0.9, tb0[1], kal * (ses ? 0.55 : 0.4), 0, 2 * Math.PI); x.fill();
      x.fillStyle = renk.soluk; x.beginPath(); x.arc(cx, cy, Rb * 0.07, 0, 2 * Math.PI); x.fill();
      if (!etiketli) return;
      x.font = '500 11px "IBM Plex Sans", sans-serif'; x.fillStyle = renk.yazi;
      x.textAlign = 'left'; yazi(x, O.ovalPencere, tb0[0] + kal * 1.7, tb0[1]);
      if (ses) { x.fillStyle = renk[tur]; yazi(x, O.sesGiriyor, tb0[0] + kal * 1.7, tb0[1] + 14); }
      // frekans yerleri: sarmalın dışına küçük yazı
      x.fillStyle = renk.soluk;
      [8000, 2000, 500, 250].forEach(function (f) {
        var xx = yer(f), q2 = sarmal(xx, cx, cy, Rb), ux = (q2[0] - cx) / (q2[2] || 1), uy = (q2[1] - cy) / (q2[2] || 1), u = f === 250 ? -1.4 : 1;
        x.textAlign = 'center'; yazi(x, f >= 1000 ? (f / 1000) + ' kHz' : f + ' Hz', q2[0] + ux * kal * 1.6 * u, q2[1] + uy * kal * 1.6 * u);
      });
    }
    function sarmalCiz() {
      var gen = cvS.clientWidth || SW, dpr = Math.min(window.devicePixelRatio || 1, 2), olc = gen / SW;
      if (cvS.width !== Math.round(gen * dpr)) { cvS.width = Math.round(gen * dpr); cvS.height = Math.round(gen * SH / SW * dpr); }
      var x = cvS.getContext('2d'), t = an();
      x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = renk.zemin; x.fillRect(0, 0, cvS.width, cvS.height);
      var Z = yakin && sekme !== 'karsilastir' ? 1.5 : 1, oz = { x: 170, y: 120 };
      var ox = Math.min(0, Math.max(SW - SW * Z, SW / 2 - oz.x * Z)), oy = Math.min(0, Math.max(SH - SH * Z, SH / 2 - oz.y * Z));
      x.setTransform(olc * dpr * Z, 0, 0, olc * dpr * Z, ox * olc * dpr, oy * olc * dpr);
      x.textBaseline = 'middle';
      if (sekme !== 'karsilastir') {
        etiket(x, O.sarmalBaslik, 6, 12);
        sarmalTek(x, sekme, t, 160, 124, 96, true);
      } else {
        TURLER.forEach(function (tur, k) {
          var cx = 62 + k * 118;
          x.font = '700 12px "IBM Plex Sans", sans-serif'; x.fillStyle = renk[tur]; x.textAlign = 'center';
          yazi(x, O[tur].baslik + (tur === 'tb' ? ' · ' + frYaz(F) : ''), cx, 14);
          sarmalTek(x, tur, t, cx - 4, 122, 54, false);
        });
        x.font = '500 11px "IBM Plex Sans", sans-serif'; x.fillStyle = renk.soluk; x.textAlign = 'center'; yazi(x, O.sarmalNot, SW / 2, SH - 10);
      }
      cvS.setAttribute('aria-label', O.sarmalBaslik + '. ' + O[sekme].ozet);
    }

    function ciz() {
      if (!renk) renkOku();
      if (!veriler) hazirla();
      sarmalCiz();
      var gen = cv.clientWidth || W, dpr = Math.min(window.devicePixelRatio || 1, 2), olc = gen / W;
      if (cv.width !== Math.round(gen * dpr)) { cv.width = Math.round(gen * dpr); cv.height = Math.round(gen * H / W * dpr); }
      var x = cv.getContext('2d'), t = an();
      x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = renk.zemin; x.fillRect(0, 0, cv.width, cv.height);
      var Z = yakin ? 1.6 : 1, od = sekme === 'karsilastir' ? { x: W / 2, y: H / 2 } : { x: W / 2, y: 112 };
      var ox = Math.min(0, Math.max(W - W * Z, W / 2 - od.x * Z)), oy = Math.min(0, Math.max(H - H * Z, H / 2 - od.y * Z));
      x.setTransform(olc * dpr * Z, 0, 0, olc * dpr * Z, ox * olc * dpr, oy * olc * dpr);
      x.textBaseline = 'middle'; x.font = '500 11px "IBM Plex Sans", sans-serif';
      if (sekme !== 'karsilastir') {
        var tur = sekme;
        etiket(x, O.etiketUyaran, 6, 12); uyaranCiz(x, tur, t, 20, 44); imlec(x, t, 20, 64);
        etiket(x, O.etiketKoklea, 6, 82);
        x.fillStyle = renk.soluk; x.textAlign = 'left'; yazi(x, O.taban, L, 98); x.textAlign = 'right'; yazi(x, O.tepe, R, 98);
        koklea(x, tur, t, 96, 48, true);
        etiket(x, O.etiketAtesleme, 6, 176); ateslemeCiz(x, tur, t, 186, 96); imlec(x, t, 186, 282);
        etiket(x, O.etiketToplam, 6, 298); toplamCiz(x, tur, t, 306, 50); imlec(x, t, 306, 356);
        x.fillStyle = renk.soluk; x.textAlign = 'left'; yazi(x, O.zaman, L, 365);
      } else {
        TURLER.forEach(function (tur, k) {
          var y = 6 + k * 120;
          x.font = '700 12px "IBM Plex Sans", sans-serif'; x.fillStyle = renk[tur]; x.textAlign = 'left';
          yazi(x, O[tur].baslik + (tur === 'tb' ? ' · ' + (F >= 1000 ? (F / 1000) + ' kHz' : F + ' Hz') : ''), 6, y + 8);
          x.font = '500 11px "IBM Plex Sans", sans-serif';
          koklea(x, tur, t, y + 10, 40, k === 2);
          toplamCiz(x, tur, t, y + 66, 42); imlec(x, t, y + 66, y + 108);
          x.fillStyle = renk.soluk; x.textAlign = 'right'; yazi(x, O.toplamKisa, L - 4, y + 96);
        });
        x.fillStyle = renk.soluk; x.textAlign = 'left'; yazi(x, O.zaman, L, 368 - 4);
      }
    }

    function satir(ad, metin) { return [el('dt', { text: ad }), el('dd', { text: metin })]; }
    function yaz() {
      var m = O[sekme];
      sTus.forEach(function (s) { s.b.textContent = O[s.id].sekme; s.b.setAttribute('aria-pressed', s.id === sekme ? 'true' : 'false'); });
      var tbVar = sekme === 'tb' || sekme === 'karsilastir';
      frBaslik.hidden = frTus.hidden = !tbVar; frBaslik.textContent = O.frekansBasligi;
      fTus.forEach(function (t) { t.b.setAttribute('aria-pressed', t.f === F ? 'true' : 'false'); });
      if (IP) IP.simge(oynat, oynuyor ? 'duraklat' : 'oynat'); else oynat.textContent = oynuyor ? '❚❚' : '▶';
      if (oynatIp) oynatIp.yenile(); else oynat.setAttribute('aria-label', oynuyor ? veri.metinler.duraklat : veri.metinler.oynat);
      durum.textContent = m.ozet;
      cv.setAttribute('aria-label', O.canvasEtiketi + ' ' + m.ozet);
      kB.textContent = m.baslik; kA.textContent = m.aciklama;
      var l = [];
      if (m.kokleada) l = l.concat(satir(O.baslikKoklea, m.kokleada));
      if (m.klinik) l = l.concat(satir(O.baslikKlinik, m.klinik));
      kL.replaceChildren.apply(kL, l);
      uyari.textContent = O.uyari; kaynak.textContent = O.kaynakNot;
      duzen.replaceChildren(); if (ayar.kartEki) ayar.kartEki('abr', sekme, duzen);
    }

    function adim(t) {
      if (!calisiyor) return;
      if (oynuyor) { saat += Math.min(0.05, (t - son) / 1000); ciz(); }
      son = t;
      if (oynuyor) kare = requestAnimationFrame(adim); else calisiyor = false;
    }
    function basla() {
      if (calisiyor || !oynuyor || kap.offsetParent === null) return;
      calisiyor = true; son = performance.now(); kare = requestAnimationFrame(adim);
    }
    function durdur() { calisiyor = false; if (kare) cancelAnimationFrame(kare); kare = null; }
    window.addEventListener('resize', function () { if (kap.offsetParent !== null) ciz(); });

    hazirla(); yaz();
    return {
      goster: function () { renk = null; yaz(); ciz(); basla(); },
      durdur: durdur,
      yenile: function () { renk = null; yaz(); if (kap.offsetParent !== null) ciz(); }
    };
  }

  hesap.kur = kur;
  kok.SesLabAbr = hesap;
})(typeof window !== 'undefined' ? window : this);
