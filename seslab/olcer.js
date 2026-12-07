/* Ses laboratuvarı: Ses düzeyi ölçer (#seslab/olcer, 2026-12-07). Kütüphanesiz, Web Audio.
   - Mikrofon getUserMedia ile alınır (yankı giderme, gürültü bastırma, otomatik kazanç kapalı istenir). Ses kaydedilmez, gönderilmez.
   - Frekans ağırlıklamaları A, B, C (IEC 61672-1 / IEC 651 analog formülleri) FFT spektrumunun her kutusuna doğrudan uygulanır
     (AnalyserNode, 4096 nokta); Z ağırlıksız (10 Hz–Nyquist). Oktav bantları 63–8000 Hz aynı spektrumdan.
   - Zaman ağırlığı: üstel ortalama, Hızlı 125 ms, Yavaş 1 sn (IEC 61672-1; ders notunda Slow 1 sn).
   - Düzey = 10·log10(ortalama kare) + düzeltme (telefona göre; varsayılan VARSAYILAN_OFSET, kullanıcı ayarlar: odybot:olcerAyar).
   - Leq (enerji ortalaması), Lmax/Lmin (hızlı), L10/L50/L90 (100 ms örneklerden).
   - Doz: LEX,8saat = 10·log10(Σ (Ti/8 sa)·10^(Li/10)) (eşit enerji, TS 2607 ISO 1999; yönetmelik md. 5).
   Hesaplar ekrandan bağımsız: node testler/olcer-test.js. Yazılar seslab-veri.js → olcer (yönetici: icerik/sl.olcer). Renkler seslab.css → --sl-o-*. */
(function (kok) {
  'use strict';
  var VARSAYILAN_OFSET = 100;   // dBFS → dB SPL kaba tahmin (telefona göre değişir; kullanıcı ayarlar)
  var TAU = { F: 0.125, S: 1 };
  var EYLEM = [80, 85, 87];      // dB(A): en düşük eylem, en yüksek eylem, maruziyet sınır değeri (yönetmelik md. 5)
  var F1 = 20.598997, F2 = 107.65265, F3 = 737.86223, F4 = 12194.217, F5 = 158.5;

  /* ---------- ağırlıklama eğrileri (analog, dB) ---------- */
  function agirlik(tur, f) {
    var f2 = f * f, r;
    if (tur === 'Z') return 0;
    if (tur === 'A') { r = F4 * F4 * f2 * f2 / ((f2 + F1 * F1) * Math.sqrt((f2 + F2 * F2) * (f2 + F3 * F3)) * (f2 + F4 * F4)); return 20 * Math.log10(r) + 2.0; }
    if (tur === 'B') { r = F4 * F4 * f2 * f / ((f2 + F1 * F1) * Math.sqrt(f2 + F5 * F5) * (f2 + F4 * F4)); return 20 * Math.log10(r) + 0.17; }
    if (tur === 'C') { r = F4 * F4 * f2 / ((f2 + F1 * F1) * (f2 + F4 * F4)); return 20 * Math.log10(r) + 0.06; }
    return 0;
  }
  /* ---------- spektrumdan ağırlıklı düzey ----------
     AnalyserNode.getFloatFrequencyData: Blackman pencereli FFT, |X[k]|/N, dB. Parseval: pencereli sinyalin ortalama karesi
     ≈ 2·Σ|X[k]|²; pencerenin ortalama karesine (Blackman ≈ 0,3046) bölünce asıl ortalama kare bulunur.
     Ağırlıklama her FFT kutusuna analog formülle uygulanır (süzgeç yaklaşımı yok). 10 Hz altı ve Nyquist dahil edilmez. */
  var PENCERE_GUC = 0.42 * 0.42 + 0.5 * 0.5 / 2 + 0.08 * 0.08 / 2;
  var OKTAV = [63, 125, 250, 500, 1000, 2000, 4000, 8000];
  var tabloBellek = {};
  function agirlikTablo(fs, N) {
    var a = fs + '/' + N; if (tabloBellek[a]) return tabloBellek[a];
    var t = { A: new Float64Array(N / 2), B: new Float64Array(N / 2), C: new Float64Array(N / 2), bant: new Int8Array(N / 2) };
    for (var k = 1; k < N / 2; k++) {
      var f = k * fs / N; t.bant[k] = -1;
      if (f < 10) continue;
      t.A[k] = Math.pow(10, agirlik('A', f) / 10); t.B[k] = Math.pow(10, agirlik('B', f) / 10); t.C[k] = Math.pow(10, agirlik('C', f) / 10);
      for (var j = 0; j < OKTAV.length; j++) if (f >= OKTAV[j] / Math.SQRT2 && f < OKTAV[j] * Math.SQRT2) t.bant[k] = j;
    }
    return (tabloBellek[a] = t);
  }
  // db: getFloatFrequencyData çıktısı (uzunluk N/2) → ortalama kareler { A, B, C, Z, bant: [8] }
  function spektrumGucu(db, fs) {
    var N = db.length * 2, t = agirlikTablo(fs, N), s = { A: 0, B: 0, C: 0, Z: 0, bant: OKTAV.map(function () { return 0; }) };
    for (var k = 1; k < N / 2; k++) {
      var v = db[k]; if (!(v > -400) || t.A[k] === 0) continue;
      var p = 2 * Math.pow(10, v / 10) / PENCERE_GUC;
      s.Z += p; s.A += p * t.A[k]; s.B += p * t.B[k]; s.C += p * t.C[k]; if (t.bant[k] >= 0) s.bant[t.bant[k]] += p;
    }
    return s;
  }

  /* ---------- desibel hesapları ---------- */
  function topla(l) { var e = 0; l.forEach(function (x) { e += Math.pow(10, x / 10); }); return 10 * Math.log10(e); }
  function mesafe(L, r1, r2) { return L - 20 * Math.log10(r2 / r1); }
  // Arka plan düzeltmesi (ders notu sl. 86): fark ≥10 → düzeltme yok; 3–10 → logaritmik çıkarma; <3 → önerilmez
  function arkaPlan(Lt, Lb) {
    var f = Lt - Lb;
    if (!(f > 0)) return { durum: 'gecersiz' };
    if (f > 10) return { durum: 'gerekYok', L: Lt };
    if (f < 3) return { durum: 'belirsiz' };
    return { durum: 'duzelt', L: 10 * Math.log10(Math.pow(10, Lt / 10) - Math.pow(10, Lb / 10)) };
  }
  // satirlar: [{ L: dB(A), saat: sa }] → LEX,8saat
  function lex8(satirlar) {
    var e = 0, t = 0;
    satirlar.forEach(function (s) { if (isFinite(s.L) && s.saat > 0) { e += s.saat / 8 * Math.pow(10, s.L / 10); t += s.saat; } });
    return t > 0 ? { L: 10 * Math.log10(e), saat: t } : null;
  }
  function izinSaat(L, ref) { return 8 * Math.pow(10, ((ref || 85) - L) / 10); }
  function eylemSeviye(L) { return L >= EYLEM[2] ? 3 : L >= EYLEM[1] ? 2 : L >= EYLEM[0] ? 1 : 0; }
  function yuzdelik(dizi, p) {   // zamanın p %'sinde aşılan düzey (L10 → p=10)
    if (!dizi.length) return NaN;
    var s = dizi.slice().sort(function (a, b) { return a - b; }), i = Math.min(s.length - 1, Math.max(0, Math.round((1 - p / 100) * (s.length - 1))));
    return s[i];
  }
  function ornekAyir(metin) {
    return String(metin || '').split('\n').map(function (s) { var p = s.split('|'); return { db: parseFloat(p[0]), ad: (p[1] || '').trim() }; })
      .filter(function (o) { return isFinite(o.db) && o.ad; }).sort(function (a, b) { return a.db - b.db; });
  }
  function benzerOrnek(L, ornekler) { var o = null; ornekler.forEach(function (x) { if (L >= x.db - 5) o = x; }); return o; }

  var hesap = { agirlik: agirlik, spektrumGucu: spektrumGucu, PENCERE_GUC: PENCERE_GUC, OKTAV: OKTAV, topla: topla, mesafe: mesafe, arkaPlan: arkaPlan, lex8: lex8,
    izinSaat: izinSaat, eylemSeviye: eylemSeviye, yuzdelik: yuzdelik, ornekAyir: ornekAyir, benzerOrnek: benzerOrnek, EYLEM: EYLEM, TAU: TAU,
    VARSAYILAN_OFSET: VARSAYILAN_OFSET };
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
  function bicim(x, b) { return isFinite(x) ? x.toFixed(b === undefined ? 1 : b).replace('.', ',') : '–'; }
  function sureYaz(sn) {
    sn = Math.round(sn); var s = Math.floor(sn / 3600), d = Math.floor(sn % 3600 / 60), n = sn % 60;
    return (s ? s + ' sa ' : '') + (s || d ? d + ' dk ' : '') + (s ? '' : n + ' sn');
  }
  function saatYaz(sa) {
    if (sa >= 24) return '24 saatten fazla';
    var dk = sa * 60; if (dk < 1) return Math.max(1, Math.round(dk * 60)) + ' sn';
    if (dk >= 60) dk = Math.round(dk / 5) * 5;
    var s = Math.floor(dk / 60), d = Math.round(dk % 60); if (d === 60) { s++; d = 0; }
    return (s ? s + ' sa' : '') + (s && d ? ' ' : '') + (d || !s ? d + ' dk' : '');
  }
  var AYAR_ANAHTAR = 'odybot:olcerAyar';
  function ayarOku() { try { var o = JSON.parse(localStorage.getItem(AYAR_ANAHTAR)); return o && isFinite(o.ofset) ? o.ofset : null; } catch (e) { return null; } }
  function ayarYaz(v) { try { if (v === null) localStorage.removeItem(AYAR_ANAHTAR); else localStorage.setItem(AYAR_ANAHTAR, JSON.stringify({ ofset: v })); } catch (e) {} }
  var TURLER = ['A', 'B', 'C', 'Z'];

  function kur(kokEl, ayar) {
    var veri = ayar.veri, O = veri.olcer;
    var sekme = 'olc', secTur = 'A', zaman = 'F', ofsetAyar = ayarOku();
    function ofset() { return ofsetAyar === null ? VARSAYILAN_OFSET : ofsetAyar; }
    var FFT = 4096, ilkKare = true, ctx = null, akim = null, analiz = null, tampon = null, bantMs = OKTAV.map(function () { return 0; }), kare = null, son = 0, olcuyor = false;
    var ms = {}, enerji = {}, sure = 0, gecmis = [], ornekler = {}, ornekSaat = 0, lmax = {}, lmin = {}, isinma = 0, sonLeq = null;
    function sifirla() {
      TURLER.forEach(function (t) { ms[t] = 0; enerji[t] = 0; ornekler[t] = []; lmax[t] = -Infinity; lmin[t] = Infinity; });
      sure = 0; gecmis = []; ornekSaat = 0; isinma = 0;
    }
    sifirla();

    var kap = el('div', { 'class': 'sl sl-olcer' });
    var sekmeler = el('div', { 'class': 'sl-g-sahneler sl-o-sekmeler', role: 'group' });
    var sTus = ['olc', 'doz', 'db'].map(function (id) {
      var b = el('button', { type: 'button', 'class': 'sl-g-stus', 'aria-pressed': 'false' });
      b.addEventListener('click', function () { if (sekme !== id) { sekme = id; yaz(); if (id === 'olc') cizGrafik(); } });
      sekmeler.appendChild(b); return { id: id, b: b };
    });

    /* --- Ölç paneli --- */
    var pOlc = el('div', { 'class': 'sl-o-panel' });
    var gosterge = el('div', { 'class': 'card sl-o-gosterge' });
    var gEt = el('p', { 'class': 'sl-o-get' }), gSayi = el('p', { 'class': 'sl-o-sayi', 'aria-live': 'off' }), gBirim = el('span', { 'class': 'sl-o-birim' });
    var gSayiYazi = el('span');
    gSayi.appendChild(gSayiYazi); gSayi.appendChild(gBirim);
    var olcek = el('div', { 'class': 'sl-o-olcek', 'aria-hidden': 'true' }), ibre = el('div', { 'class': 'sl-o-ibre' });
    [0, 1, 2, 3].forEach(function (i) { olcek.appendChild(el('span', { 'class': 'sl-o-bolge sl-o-b' + i })); });
    olcek.appendChild(ibre);
    var olcekYazi = el('div', { 'class': 'sl-o-olcekyazi', 'aria-hidden': 'true' });
    [20, 80, 130].forEach(function (v) { olcekYazi.appendChild(el('span', { text: String(v) })); });
    var gBenzer = el('p', { 'class': 'sl-o-benzer' });
    var cipler = el('div', { 'class': 'sl-o-cipler', role: 'group' });
    var cip = TURLER.map(function (t) {
      var b = el('button', { type: 'button', 'class': 'sl-o-cip', 'aria-pressed': 'false' }), ad = el('span', { 'class': 'sl-o-cipad', text: 'dB(' + t + ')' }), d = el('span', { 'class': 'sl-o-cipdeger', text: '–' });
      b.appendChild(ad); b.appendChild(d); b.addEventListener('click', function () { secTur = t; yaz(); goster(); cizGrafik(); });
      cipler.appendChild(b); return { t: t, b: b, d: d };
    });
    var zamanTus = el('div', { 'class': 'sl-d-ikili' });
    var zTus = ['F', 'S'].map(function (z) {
      var b = el('button', { type: 'button', 'class': 'sl-d-tus', 'aria-pressed': 'false' });
      b.addEventListener('click', function () { zaman = z; yaz(); });
      zamanTus.appendChild(b); return { z: z, b: b };
    });
    var basBtn = el('button', { type: 'button', 'class': 'btn primary sl-o-bas' }), sifBtn = el('button', { type: 'button', 'class': 'btn' });
    var durum = el('p', { 'class': 'sl-d-bilgi', 'aria-live': 'polite' });
    [gEt, gSayi, olcek, olcekYazi, gBenzer, cipler, zamanTus, el('div', { 'class': 'sl-d-calsatir' }, [basBtn, sifBtn]), durum].forEach(function (x) { gosterge.appendChild(x); });

    var grafikKart = el('article', { 'class': 'card sl-o-kart' });
    var grB = el('h3', { 'class': 'g3d-baslik' }), grafik = el('canvas', { 'class': 'sl-o-grafik', role: 'img' }), bolgeL = el('ul', { 'class': 'sl-o-bolgeler' }), bolgeN = el('p', { 'class': 'note' });
    [grB, grafik, bolgeL, bolgeN].forEach(function (x) { grafikKart.appendChild(x); });
    var istKart = el('article', { 'class': 'card sl-o-kart' }), istB = el('h3', { 'class': 'g3d-baslik' }), istL = el('dl', { 'class': 'sl-o-ist' }), istN = el('p', { 'class': 'note' });
    [istB, istL, istN].forEach(function (x) { istKart.appendChild(x); });
    var bantKart = el('article', { 'class': 'card sl-o-kart' }), bantB = el('h3', { 'class': 'g3d-baslik' }), bantIz = el('div', { 'class': 'sl-o-bantlar', role: 'img' }), bantN = el('p', { 'class': 'note' });
    var bantSut = OKTAV.map(function (f) {
      var dolu = el('span', { 'class': 'sl-o-bantdolu' }), deg = el('span', { 'class': 'sl-o-bantdeg', text: '–' });
      bantIz.appendChild(el('div', { 'class': 'sl-o-bant' }, [deg, el('span', { 'class': 'sl-o-bantcubuk' }, [dolu]), el('span', { 'class': 'sl-o-bantf', text: f >= 1000 ? (f / 1000) + 'k' : String(f) })]));
      return { dolu: dolu, deg: deg };
    });
    [bantB, bantIz, bantN].forEach(function (x) { bantKart.appendChild(x); });
    var ornKart = el('article', { 'class': 'card sl-o-kart' }), ornB = el('h3', { 'class': 'g3d-baslik' }), ornL = el('ul', { 'class': 'sl-o-ornekler' });
    [ornB, ornL].forEach(function (x) { ornKart.appendChild(x); });
    var agKart = el('article', { 'class': 'card sl-o-kart' }), agB = el('h3', { 'class': 'g3d-baslik' }), agG = el('p'), egri = el('canvas', { 'class': 'sl-o-egri', role: 'img' }),
      agL = el('dl', { 'class': 'sl-g-durumlar sl-o-agl' }), agIp = el('p', { 'class': 'sl-o-ipucu' });
    [agB, agG, egri, agL, agIp].forEach(function (x) { agKart.appendChild(x); });
    var zKart = el('article', { 'class': 'card sl-o-kart' }), zB = el('h3', { 'class': 'g3d-baslik' }), zM = el('p');
    [zB, zM].forEach(function (x) { zKart.appendChild(x); });
    var dKart = el('article', { 'class': 'card sl-o-kart' }), dB = el('h3', { 'class': 'g3d-baslik' }), dM = el('p'), aB = el('h3', { 'class': 'sl-d-alt' }), aM = el('p'),
      aSatir = el('div', { 'class': 'sl-o-ayar' }), aEksi = el('button', { type: 'button', 'class': 'btn sl-o-kucuk', text: '−1' }), aDeger = el('output', { 'class': 'sl-o-ayardeger' }),
      aArti = el('button', { type: 'button', 'class': 'btn sl-o-kucuk', text: '+1' }), aDurum = el('p', { 'class': 'sl-d-bilgi' }), aSif = el('button', { type: 'button', 'class': 'btn' });
    [aEksi, aDeger, aArti].forEach(function (x) { aSatir.appendChild(x); });
    [dB, dM, aB, aM, aSatir, aDurum, aSif].forEach(function (x) { dKart.appendChild(x); });
    function ayarDegis(d) { ofsetAyar = d === null ? null : Math.max(60, Math.min(140, ofset() + d)); ayarYaz(ofsetAyar); yaz(); goster(); }
    aEksi.addEventListener('click', function () { ayarDegis(-1); });
    aArti.addEventListener('click', function () { ayarDegis(1); });
    aSif.addEventListener('click', function () { ayarDegis(null); });
    [gosterge, grafikKart, bantKart, istKart, ornKart, agKart, zKart, dKart].forEach(function (x) { pOlc.appendChild(x); });

    /* --- Doz paneli --- */
    var pDoz = el('div', { 'class': 'sl-o-panel' });
    var dozKart = el('article', { 'class': 'card sl-o-kart' }), dozG = el('p'), dozBas = el('div', { 'class': 'sl-o-dozbas', 'aria-hidden': 'true' }),
      dozSatirlar = el('div', { 'class': 'sl-o-dozsatirlar' }), dozEkle = el('button', { type: 'button', 'class': 'btn' }), dozOlc = el('button', { type: 'button', 'class': 'btn' }),
      dozSon = el('div', { 'class': 'sl-o-sonuc', 'aria-live': 'polite' });
    [dozG, dozBas, dozSatirlar, el('div', { 'class': 'sl-o-tuslar' }, [dozEkle, dozOlc]), dozSon].forEach(function (x) { dozKart.appendChild(x); });
    var izKart = el('article', { 'class': 'card sl-o-kart' }), izB = el('h3', { 'class': 'g3d-baslik' }), izM = el('p'), izT = el('table', { 'class': 'sl-o-tablo' });
    [izB, izM, izT].forEach(function (x) { izKart.appendChild(x); });
    [dozKart, izKart].forEach(function (x) { pDoz.appendChild(x); });
    var dozVeri = [{ L: '', sa: '', dk: '' }];
    function sayi(v) { var x = parseFloat(String(v).replace(',', '.')); return isFinite(x) ? x : NaN; }
    function giris(deger, etiket, dinle) {
      var i = el('input', { 'class': 'db', type: 'text', inputmode: 'decimal', 'aria-label': etiket, value: deger });
      i.addEventListener('input', function () { dinle(i.value); }); return i;
    }
    function dozCiz() {
      dozSatirlar.replaceChildren();
      dozVeri.forEach(function (r, i) {
        var sil = el('button', { type: 'button', 'class': 'btn sl-o-kucuk sl-o-sil', 'aria-label': O.dozSil, text: '×' });
        sil.addEventListener('click', function () { dozVeri.splice(i, 1); if (!dozVeri.length) dozVeri.push({ L: '', sa: '', dk: '' }); dozCiz(); });
        dozSatirlar.appendChild(el('div', { 'class': 'sl-o-dozsatir' }, [
          giris(r.L, O.dozDuzey, function (v) { r.L = v; dozHesap(); }), giris(r.sa, O.dozSaat, function (v) { r.sa = v; dozHesap(); }),
          giris(r.dk, O.dozDakika, function (v) { r.dk = v; dozHesap(); }), sil]));
      });
      dozHesap();
    }
    function dozHesap() {
      var s = dozVeri.map(function (r) { var sa = (sayi(r.sa) || 0) + (sayi(r.dk) || 0) / 60; return { L: sayi(r.L), saat: sa }; }), x = lex8(s);
      dozSon.replaceChildren();
      if (!x) return;
      var sev = eylemSeviye(x.L), metin = [O.dozAlt, O.doz80, O.doz85, O.doz87][sev];
      dozSon.className = 'sl-o-sonuc sl-o-s' + sev;
      dozSon.appendChild(el('p', { 'class': 'sl-o-sonucb', text: O.dozSonuc + ': ' + bicim(x.L) + ' dB(A)' }));
      dozSon.appendChild(el('p', { text: O.dozToplamSure + ': ' + saatYaz(x.saat) }));
      dozSon.appendChild(el('p', { text: metin }));
    }
    dozEkle.addEventListener('click', function () { if (dozVeri.length < 8) { dozVeri.push({ L: '', sa: '', dk: '' }); dozCiz(); } });
    dozOlc.addEventListener('click', function () {
      if (!sonLeq) return;
      var dk = sonLeq.sure / 60, bos = dozVeri.length === 1 && !dozVeri[0].L && !dozVeri[0].sa && !dozVeri[0].dk;
      var r = { L: bicim(sonLeq.L), sa: String(Math.floor(dk / 60)), dk: String(Math.round(dk % 60)) };
      if (bos) dozVeri[0] = r; else if (dozVeri.length < 8) dozVeri.push(r);
      dozCiz();
    });

    /* --- dB paneli --- */
    var pDb = el('div', { 'class': 'sl-o-panel' }), dbG = el('p', { 'class': 'sl-o-ipucu' });
    function hesapKart(baslik, metin, alanlar, hesapla) {
      var k = el('article', { 'class': 'card sl-o-kart' }), b = el('h3', { 'class': 'g3d-baslik' }), m = el('p'), izgara = el('div', { 'class': 'sl-o-izgara' }), s = el('p', { 'class': 'sl-o-sonucb', 'aria-live': 'polite' });
      var deg = alanlar.map(function (a) { return a.v; }), et = [];
      alanlar.forEach(function (a, i) {
        var lab = el('label', { 'class': 'sl-o-alan' }), sp = el('span'), inp = giris(a.v, '', function (v) { deg[i] = v; s.textContent = hesapla(deg.map(sayi)); });
        lab.appendChild(sp); lab.appendChild(inp); izgara.appendChild(lab); et.push({ sp: sp, inp: inp, a: a });
      });
      [b, m, izgara, s].forEach(function (x) { k.appendChild(x); });
      return { k: k, yaz: function () { b.textContent = O[baslik]; m.textContent = O[metin]; et.forEach(function (e) { e.sp.textContent = O[e.a.k]; e.inp.setAttribute('aria-label', O[e.a.k]); }); s.textContent = hesapla(deg.map(sayi)); } };
    }
    var hTop = hesapKart('topBaslik', 'topMetin', [{ k: 'kaynak1', v: '100' }, { k: 'kaynak2', v: '100' }], function (v) {
      return isFinite(v[0]) && isFinite(v[1]) ? O.toplam + ': ' + bicim(topla([v[0], v[1]])) + ' dB' : '';
    });
    var hMes = hesapKart('mesafeBaslik', 'mesafeMetin', [{ k: 'mesafeDuzey', v: '90' }, { k: 'mesafe1', v: '1' }, { k: 'mesafe2', v: '2' }], function (v) {
      return isFinite(v[0]) && v[1] > 0 && v[2] > 0 ? O.mesafeSonuc + ': ' + bicim(mesafe(v[0], v[1], v[2])) + ' dB' : '';
    });
    var hArk = hesapKart('arkaBaslik', 'arkaMetin', [{ k: 'arkaToplam', v: '75' }, { k: 'arkaPlan', v: '70' }], function (v) {
      if (!isFinite(v[0]) || !isFinite(v[1])) return '';
      var r = arkaPlan(v[0], v[1]);
      return r.durum === 'gecersiz' ? O.arkaGecersiz : r.durum === 'belirsiz' ? O.arkaBelirsiz : r.durum === 'gerekYok' ? O.arkaGerekYok + ' ' + O.arkaSonuc + ': ' + bicim(r.L) + ' dB' : O.arkaSonuc + ': ' + bicim(r.L) + ' dB';
    });
    [dbG, hTop.k, hMes.k, hArk.k].forEach(function (x) { pDb.appendChild(x); });

    var uyari = el('p', { 'class': 'note' }), kaynak = el('p', { 'class': 'note' }), duzen = el('div', { 'class': 'sl-g-duzen' });
    [sekmeler, pOlc, pDoz, pDb, uyari, kaynak, duzen].forEach(function (x) { kap.appendChild(x); });
    kokEl.appendChild(kap);

    /* --- renkler --- */
    var renk = null;
    function renkOku() {
      var cs = getComputedStyle(kap), g = function (n) { return cs.getPropertyValue(n).trim(); };
      renk = { A: g('--sl-o-a'), B: g('--sl-o-b'), C: g('--sl-o-c'), Z: g('--sl-o-z'), ink: g('--ink'), muted: g('--muted'), line: g('--line'),
        b1: g('--sl-o-80'), b2: g('--sl-o-85'), b3: g('--sl-o-87'), yuzey: g('--surface') };
    }
    function hazirTuval(cv, oran) {
      var w = cv.clientWidth || 320, h = Math.round(w * oran), dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); return { c: c, w: w, h: h };
    }
    var GMIN = 20, GMAX = 130;
    function cizGrafik() {
      if (sekme !== 'olc' || kap.offsetParent === null) return;
      if (!renk) renkOku();
      var t = hazirTuval(grafik, 0.5), c = t.c, w = t.w, h = t.h, L = 30, R = w - 6, U = 6, A = h - 18;
      function y(v) { return A - (A - U) * (Math.max(GMIN, Math.min(GMAX, v)) - GMIN) / (GMAX - GMIN); }
      c.font = '11px "IBM Plex Mono", monospace'; c.fillStyle = renk.muted; c.textAlign = 'right'; c.textBaseline = 'middle';
      [20, 40, 60, 80, 100, 120].forEach(function (v) { c.strokeStyle = renk.line; c.lineWidth = 1; c.beginPath(); c.moveTo(L, y(v)); c.lineTo(R, y(v)); c.stroke(); c.fillText(String(v), L - 4, y(v)); });
      [[EYLEM[0], renk.b1], [EYLEM[1], renk.b2], [EYLEM[2], renk.b3]].forEach(function (e) { c.strokeStyle = e[1]; c.lineWidth = 1.5; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(L, y(e[0])); c.lineTo(R, y(e[0])); c.stroke(); });
      c.setLineDash([]);
      c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText('−60 sn', L + 18, h - 4); c.fillText('şimdi', R - 16, h - 4);
      var n = gecmis.length; if (n < 2) return;
      c.strokeStyle = renk[secTur]; c.lineWidth = 2; c.beginPath();
      gecmis.forEach(function (g, i) { var x = R - (R - L) * (gecmis[n - 1].t - g.t) / 60; if (x < L) return; var v = g[secTur]; if (i === 0 || x <= L + 0.5) c.moveTo(x, y(v)); else c.lineTo(x, y(v)); });
      c.stroke();
    }
    function cizEgri() {
      if (sekme !== 'olc' || kap.offsetParent === null) return;
      if (!renk) renkOku();
      var t = hazirTuval(egri, 0.6), c = t.c, w = t.w, h = t.h, L = 32, R = w - 8, U = 8, A = h - 20, LO = Math.log10(20), HI = Math.log10(20000);
      function x(f) { return L + (R - L) * (Math.log10(f) - LO) / (HI - LO); }
      function y(d) { return U + (A - U) * (5 - Math.max(-50, Math.min(5, d))) / 55; }
      c.font = '11px "IBM Plex Mono", monospace'; c.fillStyle = renk.muted; c.strokeStyle = renk.line; c.lineWidth = 1;
      c.textAlign = 'right'; c.textBaseline = 'middle';
      [0, -10, -20, -30, -40, -50].forEach(function (d) { c.beginPath(); c.moveTo(L, y(d)); c.lineTo(R, y(d)); c.stroke(); c.fillText(String(d), L - 4, y(d)); });
      c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      [[31.5, '31,5'], [125, '125'], [500, '500'], [1000, '1k'], [2000, '2k'], [8000, '8k']].forEach(function (f) { c.beginPath(); c.moveTo(x(f[0]), U); c.lineTo(x(f[0]), A); c.stroke(); c.fillText(f[1], x(f[0]), h - 4); });
      ['C', 'B', 'A'].forEach(function (tur) {
        c.strokeStyle = renk[tur]; c.lineWidth = tur === secTur ? 3 : 1.8; c.setLineDash(tur === 'B' ? [6, 4] : []); c.beginPath();
        for (var i = 0; i <= 120; i++) { var f = Math.pow(10, LO + (HI - LO) * i / 120), d = agirlik(tur, f); if (i) c.lineTo(x(f), y(d)); else c.moveTo(x(f), y(d)); }
        c.stroke();
        var fe = tur === 'A' ? 50 : tur === 'B' ? 32 : 22; c.setLineDash([]); c.fillStyle = renk[tur]; c.font = '600 12px "IBM Plex Sans", sans-serif';
        c.textAlign = 'left'; c.fillText(tur, x(fe) + 4, Math.min(A - 2, y(agirlik(tur, fe)) + (tur === 'C' ? -4 : 12)));
      });
      c.setLineDash([]);
    }

    /* --- yazılar --- */
    function satir(dt, dd, sinif) { return [el('dt', { text: dt, 'class': sinif || '' }), el('dd', { text: dd, 'class': sinif || '' })]; }
    function yaz() {
      sTus.forEach(function (s) { s.b.textContent = O[{ olc: 'sekmeOlc', doz: 'sekmeDoz', db: 'sekmeDb' }[s.id]]; s.b.setAttribute('aria-pressed', s.id === sekme ? 'true' : 'false'); });
      pOlc.hidden = sekme !== 'olc'; pDoz.hidden = sekme !== 'doz'; pDb.hidden = sekme !== 'db';
      gEt.textContent = O.anlik + ' · ' + (zaman === 'F' ? O.hizli : O.yavas);
      gBirim.textContent = ' dB(' + secTur + ')';
      cip.forEach(function (x) { x.b.setAttribute('aria-pressed', x.t === secTur ? 'true' : 'false'); x.b.classList.toggle('sl-o-cip-' + x.t, true); });
      cipler.setAttribute('aria-label', O.agirlikBaslik); zamanTus.setAttribute('aria-label', O.zamanBaslik);
      zTus.forEach(function (x) { x.b.textContent = x.z === 'F' ? O.hizli : O.yavas; x.b.setAttribute('aria-pressed', x.z === zaman ? 'true' : 'false'); });
      basBtn.textContent = olcuyor ? O.durdur : O.baslat; sifBtn.textContent = O.sifirla;
      if (!olcuyor && !durum.dataset.hata) durum.textContent = O.hazir;
      grB.textContent = O.grafikBaslik + ' · dB(' + secTur + ')'; grafik.setAttribute('aria-label', O.canvasGrafik);
      bolgeL.replaceChildren.apply(bolgeL, [O.bolgeAlt, O.bolge80, O.bolge85, O.bolge87].map(function (m, i) { return el('li', { 'class': 'sl-o-li' + i, text: m }); }));
      bolgeN.textContent = O.bolgeNot;
      istB.textContent = O.istatistikBaslik + ' · dB(' + secTur + ')'; istN.textContent = O.istatistikNot;
      bantB.textContent = O.bantBaslik; bantN.textContent = O.bantNot; bantIz.setAttribute('aria-label', O.bantBaslik);
      ornB.textContent = O.orneklerBaslik;
      ornL.replaceChildren.apply(ornL, ornekAyir(O.ornekler).map(function (o) { var li = el('li', null, [el('span', { 'class': 'sl-o-odb', text: o.db + ' dB' }), el('span', { text: o.ad })]); li.dataset.db = o.db; return li; }));
      agB.textContent = O.agirlikKartBaslik; agG.textContent = O.agirlikGiris; egri.setAttribute('aria-label', O.canvasEgri);
      agL.replaceChildren.apply(agL, [].concat(satir('dB(A)', O.agirlikA, 'sl-o-ag-A'), satir('dB(B)', O.agirlikB, 'sl-o-ag-B'), satir('dB(C)', O.agirlikC, 'sl-o-ag-C'), satir('dB(Z)', O.agirlikZ, 'sl-o-ag-Z'), satir('dB(D)', O.agirlikD)));
      agIp.textContent = O.agirlikIpucu;
      zB.textContent = O.zamanKartBaslik; zM.textContent = O.zamanMetin;
      dB.textContent = O.dogrulukBaslik; dM.textContent = O.dogrulukMetin; aB.textContent = O.ayarBaslik; aM.textContent = O.ayarMetin;
      var fark = ofset() - VARSAYILAN_OFSET; aDeger.textContent = O.ayarDuzeltme + ': ' + (fark > 0 ? '+' : fark < 0 ? '−' : '') + Math.abs(fark) + ' dB';
      aDurum.textContent = ofsetAyar === null ? O.ayarYok : O.ayarVar; aSif.textContent = O.ayarSifirla; aSif.hidden = ofsetAyar === null;
      aEksi.setAttribute('aria-label', O.ayarDuzeltme + ' −1 dB'); aArti.setAttribute('aria-label', O.ayarDuzeltme + ' +1 dB');
      dozG.textContent = O.dozGiris;
      dozBas.replaceChildren(el('span', { text: O.dozDuzey }), el('span', { text: O.dozSaat }), el('span', { text: O.dozDakika }), el('span'));
      dozEkle.textContent = O.dozEkle; dozEkle.disabled = dozVeri.length >= 8;
      dozOlc.hidden = !sonLeq; if (sonLeq) dozOlc.textContent = O.dozOlcumEkle.replace('{leq}', bicim(sonLeq.L)).replace('{sure}', sureYaz(sonLeq.sure));
      dozHesap();
      izB.textContent = O.izinBaslik; izM.textContent = O.izinMetin;
      izT.replaceChildren(el('thead', null, [el('tr', null, [el('th', { text: O.izinDuzey }), el('th', { text: O.izinSure })])]),
        el('tbody', null, [85, 88, 91, 94, 97, 100, 103, 106].map(function (L) { return el('tr', { 'class': 'sl-o-tr' + eylemSeviye(L) }, [el('td', { text: L + ' dB(A)' }), el('td', { text: saatYaz(izinSaat(L)) })]); })));
      dbG.textContent = O.dbGiris; hTop.yaz(); hMes.yaz(); hArk.yaz();
      uyari.textContent = O.uyari; kaynak.textContent = O.kaynakNot;
      duzen.replaceChildren(); if (ayar.kartEki) ayar.kartEki('olcer', 'olcer', duzen);
      goster(); if (kap.offsetParent !== null) { cizGrafik(); cizEgri(); }
    }

    /* --- ölçüm --- */
    function duzey(t, d) { var v = d === undefined ? ms[t] : d; return v > 0 ? 10 * Math.log10(v) + ofset() : -Infinity; }
    function goster() {
      var L = olcuyor && isinma > 0.3 ? duzey(secTur) : NaN;
      gSayiYazi.textContent = isFinite(L) ? bicim(L) : '–';
      var oran = isFinite(L) ? (Math.max(GMIN, Math.min(GMAX, L)) - GMIN) / (GMAX - GMIN) : 0;
      ibre.style.left = (oran * 100).toFixed(2) + '%'; ibre.hidden = !isFinite(L);
      var o = isFinite(L) ? benzerOrnek(L, ornekAyir(O.ornekler)) : null;
      gBenzer.textContent = !isFinite(L) ? '' : o ? O.benzer.replace('{ses}', o.ad) : O.altinda;
      Array.prototype.forEach.call(ornL.children, function (li) { li.classList.toggle('sl-o-simdi', !!o && +li.dataset.db === o.db); });
      cip.forEach(function (x) { var v = olcuyor && isinma > 0.3 ? duzey(x.t) : NaN; x.d.textContent = isFinite(v) ? bicim(v) : '–'; });
      bantSut.forEach(function (b, j) {
        var v = olcuyor && isinma > 0.3 ? duzey('Z', bantMs[j]) : NaN, o = isFinite(v) ? (Math.max(GMIN, Math.min(110, v)) - GMIN) / (110 - GMIN) : 0;
        b.dolu.style.height = (o * 100).toFixed(1) + '%'; b.deg.textContent = isFinite(v) ? Math.round(v) : '–';
      });
      var sev = isFinite(L) && secTur === 'A' ? eylemSeviye(L) : -1;
      gosterge.dataset.seviye = sev;
      var lq = sure > 0 ? duzey(secTur, enerji[secTur] / sure) : NaN;
      istL.replaceChildren.apply(istL, [].concat(
        satir(O.sure, sureYaz(sure)), satir(O.leq, bicim(lq) + ' dB'), satir(O.lmax, bicim(lmax[secTur]) + ' dB'), satir(O.lmin, bicim(lmin[secTur]) + ' dB'),
        satir(O.l10, bicim(yuzdelik(ornekler[secTur], 10)) + ' dB'), satir(O.l50, bicim(yuzdelik(ornekler[secTur], 50)) + ' dB'), satir(O.l90, bicim(yuzdelik(ornekler[secTur], 90)) + ' dB')));
    }
    function adim(t) {
      if (!olcuyor) return;
      var dt = Math.min(0.25, (t - son) / 1000); son = t;
      analiz.getFloatFrequencyData(tampon);
      var sp = spektrumGucu(tampon, ctx.sampleRate), k = 1 - Math.exp(-dt / TAU[zaman]);
      sp.bant.forEach(function (e, j) { bantMs[j] = ilkKare ? e : bantMs[j] + (e - bantMs[j]) * k; });
      TURLER.forEach(function (tur) {
        var e = sp[tur]; if (ilkKare) ms[tur] = e; else ms[tur] += (e - ms[tur]) * k;
        if (isinma > 0.3) { enerji[tur] += e * dt; var hf = duzey(tur); if (isFinite(hf)) { if (hf > lmax[tur]) lmax[tur] = hf; if (hf < lmin[tur]) lmin[tur] = hf; } }
      });
      ilkKare = false; isinma += dt;
      if (isinma > 0.3) {
        sure += dt; ornekSaat += dt;
        if (ornekSaat >= 0.1) { ornekSaat = 0; var g = { t: sure }; TURLER.forEach(function (tur) { var v = duzey(tur); g[tur] = v; if (isFinite(v) && ornekler[tur].length < 36000) ornekler[tur].push(v); }); gecmis.push(g); while (gecmis.length && sure - gecmis[0].t > 61) gecmis.shift(); }
        if (enerji.A > 0) sonLeq = { L: duzey('A', enerji.A / sure), sure: sure };
      }
      goster(); cizGrafik();
      kare = requestAnimationFrame(adim);
    }
    function baslat() {
      if (olcuyor) return;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !AC) { durum.dataset.hata = '1'; durum.textContent = O.desteklenmiyor; return; }
      durum.dataset.hata = ''; durum.textContent = O.izinBekle;
      try { ctx = new AC(); } catch (e) { durum.dataset.hata = '1'; durum.textContent = O.desteklenmiyor; return; }
      if (ctx.resume) ctx.resume();
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, video: false }).then(function (s) {
        if (!ctx) { s.getTracks().forEach(function (tr) { tr.stop(); }); return; }
        akim = s; var kaynakN = ctx.createMediaStreamSource(s);
        analiz = ctx.createAnalyser(); analiz.fftSize = FFT; analiz.smoothingTimeConstant = 0; kaynakN.connect(analiz);
        tampon = new Float32Array(FFT / 2); bantMs = OKTAV.map(function () { return 0; });
        olcuyor = true; isinma = 0; ilkKare = true; durum.textContent = O.olcuyor; yaz();
        son = performance.now(); kare = requestAnimationFrame(adim);
      }).catch(function () { kapat(); durum.dataset.hata = '1'; durum.textContent = O.izinYok; yaz(); });
    }
    function kapat() {
      olcuyor = false; if (kare) cancelAnimationFrame(kare); kare = null;
      if (akim) akim.getTracks().forEach(function (tr) { tr.stop(); }); akim = null;
      if (ctx && ctx.close) { try { ctx.close(); } catch (e) {} } ctx = null; analiz = null; bantMs = OKTAV.map(function () { return 0; });
      TURLER.forEach(function (t) { ms[t] = 0; });
    }
    basBtn.addEventListener('click', function () { if (olcuyor) { kapat(); durum.dataset.hata = ''; yaz(); } else baslat(); });
    sifBtn.addEventListener('click', function () { sifirla(); TURLER.forEach(function (t) { ms[t] = 0; }); sonLeq = null; yaz(); });
    window.addEventListener('resize', function () { if (kap.offsetParent !== null) { cizGrafik(); cizEgri(); } });
    // Sayfa arka plana giderse mikrofon kapanır (gizlilik)
    document.addEventListener('visibilitychange', function () { if (document.hidden && olcuyor) { kapat(); yaz(); } });
    var ortam = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    function temaDegis() { renk = null; if (kap.offsetParent !== null) { cizGrafik(); cizEgri(); } }
    if (ortam && ortam.addEventListener) ortam.addEventListener('change', temaDegis);
    if (window.MutationObserver) new MutationObserver(temaDegis).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });

    dozCiz(); yaz();
    return {
      goster: function () { renk = null; yaz(); },
      durdur: function () { if (olcuyor) { kapat(); yaz(); } },
      yenile: function () { renk = null; yaz(); }
    };
  }

  hesap.kur = kur;
  kok.SesLabOlcer = hesap;
})(typeof window !== 'undefined' ? window : this);
