/* Ses laboratuvarı: Kanalolitiazis ve kupulolitiazis (#seslab/kupula, 2026-12-08). 2D canvas, kütüphanesiz.
   Sağ posterior kanal şematik halka olarak çizilir; üstte kanalolitiazis (kristaller kanalda serbest), altta kupulolitiazis
   (kristaller kupulaya yapışık). Aynı zaman çizelgesi: oturuyor → Dix-Hallpike → izle → oturt → tekrar → sonuç.
   Her satırda yanda nistagmus şiddeti grafiği (şematik): kanalolitiaziste latens, 1 dk'dan kısa sürüp sönme, tekrarda yorulma;
   kupulolitiaziste latenssiz, baş pozisyonu sürdükçe devam eden, yorulmayan yanıt.
   Bilgiler uygulamada zaten kaynaklı olan cümlelerden (manevra-veri.js Dix-Hallpike ve supine roll, sözlük t113/t114, BPPV notu):
   ders notları (BPPV, Vestibüler Sistemin Değerlendirilmesi) ve Odyolojide Özel Durumlar s. 458–460. Eğriler ve zaman sıkıştırması şematik.
   Hesaplar (nKanal, nKupula, ilerleme, zamanDurumu) ekrandan bağımsız; test: node testler/kupula-test.js
   Yazılar seslab-veri.js → kupula (yönetici: icerik/sl.kupula). Renkler seslab.css → --sl-kp-*. */
(function (kok) {
  'use strict';
  var LATENS = 4;                 // sn (şematik: "birkaç saniye")
  var KANAL_SON = [40, 28];       // sn: 1. ve 2. denemede kanalolitiazis nistagmusunun bittiği an (ikisi de 60 sn'den kısa)
  var KANAL_GENLIK = [1, 0.45];   // 2. denemede yorulma
  var KUPULA_GENLIK = 0.85;
  var EKSEN_SN = 90;              // grafik ekseni: baş sarkıtıldıktan sonraki 90 sn
  var HIZ = 10;                   // bekleme evresinde 1 gerçek saniye = 10 sn
  var TETA = -1.9;                // rad: baş sarkıtılınca kanalın yerçekimine göre dönüşü (şematik)
  // Evreler (gerçek saniye): adim = ekranda gösterilen adım (1..6)
  var FAZ = [
    { id: 'otur', sure: 2, adim: 1 }, { id: 'yatir', sure: 1.2, adim: 2 }, { id: 'bekle', sure: EKSEN_SN / HIZ, adim: 3 },
    { id: 'kaldir', sure: 1.4, adim: 4 }, { id: 'yatir2', sure: 1.2, adim: 5 }, { id: 'bekle2', sure: EKSEN_SN / HIZ, adim: 5 },
    { id: 'son', sure: 3.5, adim: 6 }
  ];
  var TOPLAM = FAZ.reduce(function (a, f) { return a + f.sure; }, 0);

  function yumusak(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
  // Kanalolitiazis nistagmus şiddeti (0..1); s = baş sarkıtıldıktan sonra geçen sn, d = 0 (1. deneme) / 1 (2. deneme)
  function nKanal(s, d) {
    var son = KANAL_SON[d || 0], A = KANAL_GENLIK[d || 0];
    if (s < LATENS || s >= son) return 0;
    var u = (s - LATENS) / (son - LATENS);
    return A * (u < 0.2 ? Math.sin(u / 0.2 * Math.PI / 2) : Math.pow(Math.cos((u - 0.2) / 0.8 * Math.PI / 2), 2));
  }
  // Kupulolitiazis: hemen başlar, baş pozisyonu sürdükçe devam eder, yorulmaz
  function nKupula(s) { return s <= 0 ? 0 : KUPULA_GENLIK * (1 - Math.exp(-s / 0.4)); }
  // Kristallerin kanal boyunca yol alması (0..1): nistagmus şiddetinin birikimi
  var BIRIKIM = [0, 1].map(function (d) {
    var t = [0], top = 0; for (var i = 1; i <= EKSEN_SN * 4; i++) { top += nKanal(i / 4, d); t.push(top); }
    return t.map(function (x) { return x / top; });
  });
  function ilerleme(s, d) { var i = Math.max(0, Math.min(EKSEN_SN * 4, Math.round(s * 4))); return BIRIKIM[d || 0][i]; }

  // t (gerçek sn, 0..TOPLAM) → o anın durumu
  function zamanDurumu(t) {
    t = ((t % TOPLAM) + TOPLAM) % TOPLAM;
    var bas = 0, i = 0;
    while (i < FAZ.length - 1 && t >= bas + FAZ[i].sure) { bas += FAZ[i].sure; i++; }
    var f = FAZ[i], u = (t - bas) / f.sure, r = { faz: f.id, adim: f.adim, teta: 0, s: 0, deneme: 0, nK: 0, nC: 0, pK: 0, iz: [] };
    if (f.id === 'yatir' || f.id === 'yatir2') { r.teta = TETA * yumusak(u); r.deneme = f.id === 'yatir2' ? 1 : 0; }
    else if (f.id === 'bekle' || f.id === 'bekle2') {
      r.deneme = f.id === 'bekle2' ? 1 : 0; r.teta = TETA; r.s = u * EKSEN_SN;
      r.nK = nKanal(r.s, r.deneme); r.nC = nKupula(r.s); r.pK = ilerleme(r.s, r.deneme);
    } else if (f.id === 'kaldir') {
      r.teta = TETA * (1 - yumusak(u)); r.pK = 1 - yumusak(u); r.nC = nKupula(EKSEN_SN) * (1 - yumusak(u * 1.6)); r.s = EKSEN_SN;
    } else if (f.id === 'son') { r.deneme = 1; r.teta = TETA; r.s = EKSEN_SN; r.pK = 1; r.nC = nKupula(EKSEN_SN); }
    // grafikte görünen eğriler: hangi denemeler, nereye kadar
    if (f.id === 'bekle') r.iz = [{ d: 0, kadar: r.s }];
    else if (f.id === 'kaldir' || f.id === 'yatir2') r.iz = [{ d: 0, kadar: EKSEN_SN }];
    else if (f.id === 'bekle2') r.iz = [{ d: 0, kadar: EKSEN_SN, soluk: true }, { d: 1, kadar: r.s }];
    else if (f.id === 'son') r.iz = [{ d: 0, kadar: EKSEN_SN, soluk: true }, { d: 1, kadar: EKSEN_SN }];
    return r;
  }
  function adimBaslangic(n) { var bas = 0; for (var i = 0; i < FAZ.length; i++) { if (FAZ[i].adim === n) return bas + (n === 6 ? 0.01 : 0); bas += FAZ[i].sure; } return 0; }

  var hesap = { nKanal: nKanal, nKupula: nKupula, ilerleme: ilerleme, zamanDurumu: zamanDurumu, adimBaslangic: adimBaslangic,
    LATENS: LATENS, KANAL_SON: KANAL_SON, EKSEN_SN: EKSEN_SN, TOPLAM: TOPLAM, FAZ: FAZ };
  if (typeof module !== 'undefined' && module.exports) { module.exports = hesap; return; }

  function el(ad, oz, cocuklar) {
    var e = document.createElement(ad);
    Object.keys(oz || {}).forEach(function (k) { if (k === 'text') e.textContent = oz[k]; else if (oz[k] != null) e.setAttribute(k, oz[k]); });
    (cocuklar || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function yaz(m, d) { return String(m || '').replace(/\{(\w+)\}/g, function (_, k) { return d[k] != null ? d[k] : ''; }); }

  var W = 360, SATIR = 205, H = SATIR * 2 + 58;   // altta 48 px: sağ alttaki düğmeler yazının üstüne binmesin
  // Kristallerin halkadaki yeri (kanal ekseninde açı) ve yarıçap sapması: aynı tohum, her çizimde aynı
  var KRISTAL = [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return { a: (i % 4) * 0.075 + (i > 3 ? 0.04 : 0), r: (i > 3 ? 2.6 : -2.6) + ((i * 37) % 5 - 2) * 0.5 }; });

  function kur(kokEl, ayar) {
    var veri = ayar.veri, O = veri.kupula;
    var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var zaman = reduce ? adimBaslangic(6) : 0, oynuyor = !reduce, calisiyor = false, son = 0, kare = null, renk = null;

    var kap = el('div', { 'class': 'sl sl-kp' });
    var giris = el('p', { 'class': 'sl-kp-giris' });
    var adimKutu = el('div', { 'class': 'sl-kp-adim', 'aria-live': 'polite' });
    var aNo = el('span', { 'class': 'sl-kp-adim-no' }), aAd = el('strong', { 'class': 'sl-kp-adim-ad' }), aMetin = el('span', { 'class': 'sl-kp-adim-metin' });
    [aNo, aAd, aMetin].forEach(function (x) { adimKutu.appendChild(x); });
    var cv = el('canvas', { 'class': 'sl-kp-tuval', role: 'img' });
    var IP = window.SesLabIpucu, oynat = el('button', { type: 'button', 'class': 'sl-yuv' }), basa = el('button', { type: 'button', 'class': 'sl-yuv' });
    var cerceve = el('div', { 'class': 'sl-kp-sahne' }, [cv, el('div', { 'class': 'sl-sag-alt' }, [basa, oynat])]);
    var oynatIp = IP ? IP.bagla(oynat, function () { return oynuyor ? O.duraklat : O.oynat; }) : null;
    if (IP) IP.bagla(basa, function () { return O.basaDon; });
    var adimlar = el('div', { 'class': 'sl-kp-adimlar', role: 'group' });
    var tablo = el('table', { 'class': 'sl-kp-tablo' });
    var tabloB = el('h3', { 'class': 'g3d-baslik' });
    var kart = el('article', { 'class': 'card sl-kp-kart' }, [tabloB, el('div', { 'class': 'sl-kp-tablo-kap' }, [tablo])]);
    var akil = el('p', { 'class': 'sl-kp-akil' }), uyari = el('p', { 'class': 'note' }), kaynak = el('p', { 'class': 'note' });
    var duzen = el('div', {});
    [giris, adimKutu, cerceve, adimlar, kart, akil, uyari, kaynak, duzen].forEach(function (x) { kap.appendChild(x); });
    kokEl.appendChild(kap);

    var aTus = [1, 2, 3, 4, 5, 6].map(function (n) {
      var b = el('button', { type: 'button', 'class': 'sl-kp-atus', 'aria-pressed': 'false' });
      b.addEventListener('click', function () { zaman = adimBaslangic(n); if (n === 6) zaman += 0.01; ciz(); });
      adimlar.appendChild(b); return b;
    });
    oynat.addEventListener('click', function () { oynuyor = !oynuyor; simgeler(); if (oynuyor) basla(); });
    basa.addEventListener('click', function () { zaman = 0; ciz(); if (!oynuyor) { oynuyor = true; simgeler(); basla(); } });
    function simgeler() {
      if (IP) { IP.simge(oynat, oynuyor ? 'duraklat' : 'oynat'); IP.simge(basa, 'vestibuler'); if (oynatIp) oynatIp.yenile(); }
      else { oynat.textContent = oynuyor ? '❚❚' : '▶'; basa.textContent = '↺'; }
    }

    function renkOku() {
      var st = getComputedStyle(kap), v = function (n) { return st.getPropertyValue(n).trim(); };
      renk = { zemin: v('--surface'), yazi: v('--ink'), soluk: v('--muted'), cizgi: v('--line'), kanal: v('--sl-kp-kanal'), kupula: v('--sl-kp-kupula'),
        oto: v('--sl-kp-oto'), endo: v('--sl-kp-endo'), duvar: v('--sl-kp-duvar'), zar: v('--sl-kp-zar') };
    }

    // Halka kanal: merkez (cx, cy), yarıçap R, tüp kalınlığı; ampulla açısı AMP (kanal ekseninde, y aşağı: π/2 = alt)
    var R = 54, TUP = 15, AMP = Math.PI / 2, OTO0 = AMP + 0.5, OTO_YOL = 1.25;
    function kanalCiz(x, cx, cy, teta, tip, d, pK, deneme, akim) {
      x.save(); x.translate(cx, cy); x.rotate(teta);
      // tüp (endolenf) + ampulla şişkinliği
      x.lineWidth = TUP; x.strokeStyle = renk.endo; x.beginPath(); x.arc(0, 0, R, 0, Math.PI * 2); x.stroke();
      x.lineWidth = 1.6; x.strokeStyle = renk.duvar;
      x.beginPath(); x.arc(0, 0, R + TUP / 2, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.arc(0, 0, R - TUP / 2, 0, Math.PI * 2); x.stroke();
      x.fillStyle = renk.endo; x.beginPath(); x.ellipse(Math.cos(AMP) * (R + 3), Math.sin(AMP) * (R + 3), 15, 13, AMP, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.ellipse(Math.cos(AMP) * (R + 3), Math.sin(AMP) * (R + 3), 15, 13, AMP, 0, Math.PI * 2); x.stroke();
      // endolenf akımı oku (yalnızca kristaller kayarken)
      if (akim > 0.02) {
        x.save(); x.globalAlpha = Math.min(1, akim * 1.4); x.strokeStyle = renk.kanal; x.lineWidth = 2.2; x.lineCap = 'round';
        var a1 = AMP + 2.2, a2 = AMP + 2.9;
        x.beginPath(); x.arc(0, 0, R, a1, a2); x.stroke();
        var ux = Math.cos(a2), uy = Math.sin(a2), tx = -uy, ty = ux;
        x.beginPath(); x.moveTo(ux * R + tx * 2, uy * R + ty * 2); x.lineTo(ux * R - tx * 5 + ux * 4, uy * R - ty * 5 + uy * 4);
        x.moveTo(ux * R + tx * 2, uy * R + ty * 2); x.lineTo(ux * R - tx * 5 - ux * 4, uy * R - ty * 5 - uy * 4); x.stroke();
        x.restore();
      }
      // kupula: ampullada tüpü enine kesen zar; d (0..1) kadar kanal yönünde (açı artan yönde) bükülür
      var ri = R - TUP / 2 - 5, ro = R + TUP / 2 + 9, rm = (ri + ro) / 2, bk = d * 13;
      function nokta(r, kay) { var a = AMP + kay / r; return [Math.cos(a) * r, Math.sin(a) * r]; }
      var p0 = nokta(ri, 0), p1 = nokta(ro, 0), c = nokta(rm, bk * 2), c2 = nokta(rm, bk * 2 + 5);
      x.fillStyle = renk.zar; x.strokeStyle = tip === 'kupula' ? renk.kupula : renk.duvar; x.lineWidth = 1.4;
      x.beginPath(); x.moveTo(p0[0], p0[1]); x.quadraticCurveTo(c[0], c[1], p1[0], p1[1]); x.quadraticCurveTo(c2[0], c2[1], p0[0], p0[1]); x.fill(); x.stroke();
      // kristaller
      x.fillStyle = renk.oto; x.strokeStyle = renk.yazi; x.lineWidth = 0.6;
      KRISTAL.forEach(function (k, i) {
        var px, py;
        if (tip === 'kanal') {
          var yay = deneme ? 1.8 : 1;   // 2. denemede kristaller dağılmış
          var a = OTO0 + k.a * yay + pK * OTO_YOL * (1 - i * 0.03), r = R + k.r * (deneme ? 1.25 : 1);
          px = Math.cos(a) * r; py = Math.sin(a) * r;
        } else {   // kupulanın kanal tarafındaki yüzeyine yapışık
          var u = 0.15 + (i % 4) * 0.22, rr = ri + (ro - ri) * u, kay = bk * 2 * 4 * u * (1 - u) + 4 + (i > 3 ? 3 : 0);
          var q = nokta(rr, kay); px = q[0]; py = q[1];
        }
        x.beginPath(); x.arc(px, py, 3, 0, Math.PI * 2); x.fill(); x.stroke();
      });
      x.restore();
    }
    function grafikCiz(x, gx, gy, gw, gh, tip, iz, durum) {
      x.strokeStyle = renk.cizgi; x.lineWidth = 1; x.strokeRect(gx, gy, gw, gh);
      x.fillStyle = renk.soluk; x.font = '500 11px ' + getComputedStyle(kap).fontFamily;
      x.textAlign = 'left'; x.fillText(O.grafikY, gx + 4, gy + 13);
      var dkX = gx + gw * 60 / EKSEN_SN;
      x.save(); x.setLineDash([3, 3]); x.beginPath(); x.moveTo(dkX, gy); x.lineTo(dkX, gy + gh); x.stroke(); x.restore();
      x.textAlign = 'center'; x.fillText(O.dk, dkX, gy + gh + 13);
      x.textAlign = 'left'; x.fillText('0', gx, gy + gh + 13);
      var rk = tip === 'kanal' ? renk.kanal : renk.kupula;
      iz.forEach(function (z) {
        x.save(); x.strokeStyle = rk; x.lineWidth = z.soluk ? 1.6 : 2.6; x.globalAlpha = z.soluk ? 0.4 : 1;
        if (z.soluk) x.setLineDash([4, 3]);
        x.beginPath();
        for (var s = 0; s <= z.kadar + 0.01; s += 0.5) {
          var n = tip === 'kanal' ? nKanal(s, z.d) : nKupula(s);
          var px = gx + gw * s / EKSEN_SN, py = gy + gh - 4 - n * (gh - 22);
          if (s === 0) x.moveTo(px, py); else x.lineTo(px, py);
        }
        x.stroke(); x.restore();
      });
      // latens işareti (kanalolitiazis, 1. deneme latens geçince)
      if (tip === 'kanal' && iz.length && iz[iz.length - 1].kadar >= LATENS) {
        var lx = gx + gw * LATENS / EKSEN_SN, by = gy + gh - 10;
        x.strokeStyle = renk.yazi; x.lineWidth = 1.2; x.beginPath(); x.moveTo(gx + 1, by); x.lineTo(lx, by); x.moveTo(lx, by - 4); x.lineTo(lx, by + 4); x.stroke();
        x.fillStyle = renk.yazi; x.textAlign = 'left'; x.fillText(O.latens, lx + 3, by - 4);
      }
      if (durum) { x.fillStyle = renk.yazi; x.textAlign = 'left'; x.font = '600 11.5px ' + getComputedStyle(kap).fontFamily; satirKir(x, durum, gx, gy + gh + 30, gw, 14); }
    }
    function satirKir(x, t, px, py, gen, ara) {
      var kel = String(t).split(' '), s = '';
      kel.forEach(function (k) { var d = s ? s + ' ' + k : k; if (x.measureText(d).width > gen && s) { x.fillText(s, px, py); py += ara; s = k; } else s = d; });
      if (s) x.fillText(s, px, py);
    }
    function durumYazi(tip, z) {
      if (z.faz === 'otur' || z.faz === 'yatir' || z.faz === 'yatir2') return tip === 'kanal' ? O.dKanalDinlenim : O.dKupulaDuz;
      if (z.faz === 'kaldir') return tip === 'kanal' ? O.dKanalGeri : O.dKupulaDuzlesir;
      if (tip === 'kupula') return O.dKupulaBukuk;
      if (z.faz === 'son') return O.dKanalYoruldu;
      if (z.s < LATENS) return O.dKanalLatens;
      if (z.nK > 0.005) return z.deneme ? O.dKanalYoruluyor : O.dKanalKayiyor;
      return z.deneme ? O.dKanalYoruldu : O.dKanalDurdu;
    }

    function ciz() {
      if (!renk) renkOku();
      var z = zamanDurumu(zaman), gen = cv.clientWidth || W, dpr = Math.min(window.devicePixelRatio || 1, 2), olc = gen / W;
      cv.width = Math.round(gen * dpr); cv.height = Math.round(H * olc * dpr);
      var x = cv.getContext('2d'); x.setTransform(dpr * olc, 0, 0, dpr * olc, 0, 0);
      x.fillStyle = renk.zemin; x.fillRect(0, 0, W, H);
      var aile = getComputedStyle(kap).fontFamily;
      [['kanal', 0], ['kupula', 1]].forEach(function (s) {
        var tip = s[0], y = 8 + s[1] * SATIR;
        if (s[1]) { x.strokeStyle = renk.cizgi; x.lineWidth = 1; x.beginPath(); x.moveTo(10, y - 6); x.lineTo(W - 10, y - 6); x.stroke(); }
        x.fillStyle = tip === 'kanal' ? renk.kanal : renk.kupula; x.font = '700 14px ' + aile; x.textAlign = 'left';
        x.fillText(tip === 'kanal' ? O.kanalAd : O.kupulaAd, 12, y + 14);
        x.fillStyle = renk.soluk; x.font = '500 11px ' + aile; x.fillText(tip === 'kanal' ? O.kanalAlt : O.kupulaAlt, 12, y + 29);
        var d = tip === 'kanal' ? z.nK : z.nC;
        kanalCiz(x, 88, y + 112, z.teta, tip, d, z.pK, z.deneme, tip === 'kanal' ? z.nK : 0);
        // yerçekimi oku (dönmez)
        x.strokeStyle = renk.soluk; x.fillStyle = renk.soluk; x.lineWidth = 1.6;
        x.beginPath(); x.moveTo(160, y + 58); x.lineTo(160, y + 84); x.stroke();
        x.beginPath(); x.moveTo(155, y + 78); x.lineTo(160, y + 86); x.lineTo(165, y + 78); x.fill();
        x.textAlign = 'center'; x.font = '500 10px ' + aile; x.fillText('g', 160, y + 52);
        grafikCiz(x, 180, y + 40, 168, 100, tip, z.iz, durumYazi(tip, z));
      });
      // etiketler (yalnızca ilk satırda, oturur pozisyonda okunaklı)
      if (z.teta === 0) {
        x.fillStyle = renk.soluk; x.font = '500 10.5px ' + aile; x.textAlign = 'center';
        x.fillText(O.ampulla, 88, 8 + 112 + R + 26);
      }
      // adım kutusu ve düğmeler
      var a = z.adim, A = O['a' + a] || {};
      aNo.textContent = yaz(O.adimNo, { n: a, t: 6 }); aAd.textContent = O['a' + a + 'Ad']; aMetin.textContent = O['a' + a];
      if (adimKutu.getAttribute('data-adim') !== String(a)) {
        adimKutu.setAttribute('data-adim', String(a)); adimKutu.classList.remove('yeni'); void adimKutu.offsetWidth; adimKutu.classList.add('yeni');
      }
      aTus.forEach(function (b, i) { b.setAttribute('aria-pressed', String(i + 1 === a)); });
      cv.setAttribute('aria-label', O.canvasEtiketi + ' ' + aAd.textContent + ': ' + aMetin.textContent);
    }

    function tabloYaz() {
      tablo.replaceChildren();
      String(O.tablo || '').split('\n').filter(function (s) { return s.trim(); }).forEach(function (s, i) {
        var h = s.split('|'), tr = el('tr');
        h.forEach(function (c, j) { tr.appendChild(el(i === 0 || j === 0 ? 'th' : 'td', { 'class': j === 1 ? 'k' : j === 2 ? 'c' : null, scope: i === 0 ? 'col' : j === 0 ? 'row' : null, text: c.trim() })); });
        tablo.appendChild(i === 0 ? el('thead', {}, [tr]) : tr);
      });
    }
    function yazilar() {
      giris.textContent = O.giris; tabloB.textContent = O.tabloBaslik; tabloYaz();
      akil.textContent = O.akil; uyari.textContent = O.uyari; kaynak.textContent = O.kaynak;
      aTus.forEach(function (b, i) { b.textContent = (i + 1) + '. ' + O['a' + (i + 1) + 'Ad']; });
      adimlar.setAttribute('aria-label', O.adimlarEtiketi);
      simgeler();
      duzen.replaceChildren(); if (ayar.kartEki) ayar.kartEki('kupula', 'kupula', duzen);
    }

    function adim(t) {
      if (!calisiyor) return;
      if (oynuyor) { zaman = (zaman + Math.min(0.05, (t - son) / 1000)) % TOPLAM; ciz(); }
      son = t;
      if (oynuyor) kare = requestAnimationFrame(adim); else calisiyor = false;
    }
    function basla() {
      if (calisiyor || !oynuyor || kap.offsetParent === null) return;
      calisiyor = true; son = performance.now(); kare = requestAnimationFrame(adim);
    }
    function durdur() { calisiyor = false; if (kare) cancelAnimationFrame(kare); kare = null; }
    window.addEventListener('resize', function () { if (kap.offsetParent !== null) ciz(); });

    yazilar();
    return {
      goster: function () { renk = null; yazilar(); ciz(); basla(); },
      durdur: durdur,
      yenile: function () { renk = null; yazilar(); if (kap.offsetParent !== null) ciz(); }
    };
  }

  hesap.kur = kur;
  kok.SesLabKupula = hesap;
})(typeof window !== 'undefined' ? window : this);
