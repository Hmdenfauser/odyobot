/* Ses laboratuvarı: Hasta nasıl duyar? (#seslab/duyum, 2026-11-28). Kütüphanesiz, Web Audio ile çalar.
   Dört benzetim (hepsi yaklaşık, öğretim içindir):
   - Otitis media: düz iletim tipi kayıp (bütün frekanslar aynı miktarda kısılır). Ders notu: Ayırıcı Tanı (EOM);
     kayıp aralığı: Otitis media with effusion in children, PLoS ONE 2019 (PMC6705822): 500–2000 Hz ortalaması 18–35 dB HL, yaklaşık düz.
   - İşitme cihazı: sensörinöral kayıp (duyulabilirlik + rekrütman, çok bantlı genişleme) ve cihaz (çok kanallı WDRC).
     Ders notu: İşitme Cihazları giriş (işitme kaybının etkileri) ve sinyal işleme (WDRC, kırılma noktası, oran ≤4:1).
     Frekans ve zaman çözümlemesindeki bozulma benzetilmedi.
   - Koklear implant: kanal vokoderi (Shannon ve ark. 1995, Science 270:303–304: bant süzgeci → yarım dalga doğrultma +
     alçak geçiren süzgeçle zarf → aynı banttaki gürültüyü biçimlendirme). Kanal sınırları Greenwood eşitliğiyle.
     Etkin kanal sayısı: Friesen ve ark. 2001, JASA 110:1150–1163 (çoğu kullanıcıda ≈7–8).
   - İşitsel nöropati: 1,2 kHz altında zamansal titreşim (Pichora-Fuller ve ark. 2007, Hear Res 223:114–121) +
     bant zarflarının bulanıklaştırılması (Zeng ve ark. 1999, NeuroReport yaklaşımı). Sayısal dereceler şematiktir.
   Hesaplar ekrandan bağımsız ve belirlenimci (aynı girdi → aynı çıktı; gürültü tohumlu): node testler/duyum-test.js
   Mikrofon kaydı yalnızca bellekte tutulur; hiçbir yere gönderilmez, kaydedilmez, sayfadan çıkınca silinir.
   Yazılar seslab-veri.js → duyum (yönetici: icerik/sl.duyum, sl.duyum.<om|ic|ki|an>). Renkler seslab.css → --sl-d-*. */
(function (kok) {
  'use strict';
  var REF_DB = 65;            // giriş sesinin bütün RMS'i 65 dB kabul edilir (olağan konuşma düzeyi; şematik ölçek)
  var UCL = 100;              // rahatsızlık düzeyi (şematik): rekrütman ve WDRC bu düzeye göre
  var WDRC_ALT = 20;          // WDRC: bu düzeyin altındaki girişler eşiğe yerleşir (şematik)
  var MAKS_KAZANC = 50;       // cihaz kazancının üst sınırı (dB, şematik)
  var KI_ALT = 200, KI_UST = 7000, KI_ZARF = 160;   // vokoder frekans aralığı ve zarf süzgeci (Shannon 1995: 50–500 Hz arası fark yok)
  var SQ = Math.SQRT1_2;      // Butterworth Q

  // Örnek odyogramlar (dB HL; tizlere doğru eğimli, şematik)
  var ODYOGRAM = {
    hafif: { 250: 15, 500: 20, 1000: 25, 2000: 35, 4000: 40, 8000: 45 },
    orta: { 250: 30, 500: 35, 1000: 45, 2000: 55, 4000: 60, 8000: 65 },
    ileri: { 250: 50, 500: 55, 1000: 65, 2000: 75, 4000: 80, 8000: 85 }
  };
  var OM_DB = [20, 30, 40];
  var KI_KANAL = [4, 8, 12, 22];
  // İşitsel nöropati: titreşim (ms, RMS) ve zarf süzgeci (Hz). Şematik dereceler.
  var AN = { hafif: { ms: 0.15, zarf: 32 }, orta: { ms: 0.3, zarf: 16 }, agir: { ms: 0.6, zarf: 8 } };

  /* ---------- temel sinyal işleme ---------- */
  function tohumlu(t) { var s = (t >>> 0) || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  // RBJ biquad katsayıları: [b0, b1, b2, a1, a2]
  function bq(tur, f, fs, Q) {
    var w = 2 * Math.PI * Math.min(f, fs * 0.49) / fs, c = Math.cos(w), s = Math.sin(w), a = s / (2 * Q), b0, b1, b2;
    if (tur === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
    var a0 = 1 + a; return [b0 / a0, b1 / a0, b2 / a0, -2 * c / a0, (1 - a) / a0];
  }
  function suz(x, k) {
    var n = x.length, y = new Float32Array(n), x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (var i = 0; i < n; i++) { var v = k[0] * x[i] + k[1] * x1 + k[2] * x2 - k[3] * y1 - k[4] * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
    return y;
  }
  // Sıfır fazlı alçak geçiren (ileri + geri süzme; sesin tamamı elde olduğu için kullanılabilir). Faz kayması yok:
  // bantlar art arda iki alçak geçirenin farkı olunca toplamları girişi birebir verir (bantlar birbirini söndürmez).
  function lpz(x, f, fs) {
    var k = bq('lp', f, fs, SQ), y = suz(x, k); y.reverse(); y = suz(y, k); y.reverse(); return y;
  }
  function fark(a, b) { var y = new Float32Array(a.length); for (var i = 0; i < a.length; i++) y[i] = a[i] - b[i]; return y; }
  // s sınırlarıyla bantlar; uclar = true ise ilk bant 0 Hz'den, son bant en üst frekansa kadar uzanır (toplam = giriş)
  function bantlar(x, s, fs, uclar) {
    var lp = s.map(function (f, i) { return (uclar && i === s.length - 1) ? x : (uclar && i === 0) ? null : lpz(x, f, fs); }), b = [];
    for (var i = 0; i < s.length - 1; i++) b.push(lp[i] ? fark(lp[i + 1], lp[i]) : lp[i + 1]);
    return b;
  }
  function bant(x, f1, f2, fs) { return fark(lpz(x, f2, fs), lpz(x, f1, fs)); }
  function rms(x) { var t = 0; for (var i = 0; i < x.length; i++) t += x[i] * x[i]; return Math.sqrt(t / Math.max(1, x.length)); }
  function olcekle(x, k) { var y = new Float32Array(x.length); for (var i = 0; i < x.length; i++) y[i] = x[i] * k; return y; }
  function rmsEsitle(y, hedef) { var r = rms(y); return r > 1e-9 ? olcekle(y, hedef / r) : y; }
  // Gücün yumuşatılmış hâli: b² ileri ve geri tek kutuplu süzgeçten geçer (simetrik üstel çekirdek; hiç eksiye düşmez,
  // zarf sinyalle aynı anda kalır). f: yaklaşık kesim frekansı (Hz).
  function gucZarf(b, f, fs) {
    var a = Math.exp(-2 * Math.PI * f / fs), n = b.length, p = new Float32Array(n), v = 0, i;
    for (i = 0; i < n; i++) { v = a * v + (1 - a) * b[i] * b[i]; p[i] = v; }
    for (v = 0, i = n - 1; i >= 0; i--) { v = a * v + (1 - a) * p[i]; p[i] = v; }
    return p;
  }

  // Greenwood (1990) insan koklea eşitliği: konum (0–1, apeksten) ↔ frekans
  function gwFrek(x) { return 165.4 * (Math.pow(10, 2.1 * x) - 0.88); }
  function gwKonum(f) { return Math.log(f / 165.4 + 0.88) / Math.LN10 / 2.1; }
  function sinirlar(n, fAlt, fUst) {
    var a = gwKonum(fAlt), b = gwKonum(fUst), s = [];
    for (var i = 0; i <= n; i++) s.push(gwFrek(a + (b - a) * i / n));
    return s;
  }
  // Odyogramdan frekansa göre eşik (log frekansta doğrusal ara değer; uçlarda sabit)
  function esik(od, f) {
    var fr = Object.keys(od).map(Number).sort(function (a, b) { return a - b; });
    if (f <= fr[0]) return od[fr[0]];
    if (f >= fr[fr.length - 1]) return od[fr[fr.length - 1]];
    for (var i = 1; i < fr.length; i++) if (f <= fr[i]) {
      var t = Math.log(f / fr[i - 1]) / Math.log(fr[i] / fr[i - 1]); return od[fr[i - 1]] + (od[fr[i]] - od[fr[i - 1]]) * t;
    }
    return 0;
  }

  /* ---------- benzetimler ---------- */
  // Otitis media: düz zayıflama (dB). Ses biçimi değişmez, yalnızca kısılır.
  function iletim(x, db) { return olcekle(x, Math.pow(10, -db / 20)); }

  // Algılanan düzey (rekrütman, çok bantlı genişleme): eşik T 0'a, UCL kendine eşlenir. T = 0 ise değişmez.
  function algi(L, T) { return L <= T ? 0 : (L - T) * UCL / (UCL - T); }
  // Cihaz (WDRC): giriş [WDRC_ALT, UCL] aralığı hastanın [T, UCL] dinamik aralığına yerleştirilir; kazanç en çok MAKS_KAZANC.
  // Oran = (UCL − WDRC_ALT) / (UCL − T): T = 50 → 1,6:1, T = 80 → 4:1 (ders notu: WDRC oranı neredeyse her zaman ≤4:1).
  function cihazKazanc(L, T) { var c = T + (Math.max(L, WDRC_ALT) - WDRC_ALT) * (UCL - T) / (UCL - WDRC_ALT); return Math.max(0, Math.min(MAKS_KAZANC, c - L)); }
  // Sensörinöral kayıp (+ isteğe bağlı cihaz). Çıkış düzeyi mutlaktır (girişle aynı ölçek), RMS eşitlenmez.
  function sensorinoral(x, fs, od, cihaz) {
    var xr = rms(x) || 1e-9, s = sinirlar(16, 80, Math.min(10000, fs * 0.45)), y = new Float32Array(x.length), B = bantlar(x, s, fs, true);
    for (var b = 0; b < 16; b++) {
      var fc = Math.sqrt(s[b] * s[b + 1]), T = esik(od, fc), bb = B[b], p = gucZarf(bb, 30, fs);
      for (var i = 0; i < bb.length; i++) {
        var L = REF_DB + 10 * Math.log10(p[i] / (xr * xr) + 1e-12), G = cihaz ? cihazKazanc(L, T) : 0;
        var Lp = algi(L + G, T);   // eşiğin altında kalan ses duyulmaz (sessiz bantlar asla yükseltilmez)
        y[i] += Lp > 0 ? bb[i] * Math.pow(10, (Lp - L) / 20) : 0;
      }
    }
    return y;
  }

  // Koklear implant: kanal vokoderi. tasiyici 'gurultu' (Shannon 1995) ya da 'ton' (kanal ortasında sinüs).
  function vokoder(x, fs, n, tasiyici, tohum) {
    var s = sinirlar(n, KI_ALT, Math.min(KI_UST, fs * 0.45)), y = new Float32Array(x.length), r = tohumlu(tohum || 7);
    var B = bantlar(x, s, fs, false);
    for (var b = 0; b < n; b++) {
      var bb = B[b], e = new Float32Array(bb.length), m = new Float32Array(bb.length);
      for (var i = 0; i < bb.length; i++) e[i] = bb[i] > 0 ? bb[i] : 0;   // yarım dalga doğrultma
      e = lpz(e, KI_ZARF, fs);
      if (tasiyici === 'ton') {
        var w = 2 * Math.PI * Math.sqrt(s[b] * s[b + 1]) / fs;
        for (i = 0; i < m.length; i++) m[i] = Math.max(0, e[i]) * Math.sin(w * i);
      } else {
        for (i = 0; i < m.length; i++) m[i] = Math.max(0, e[i]) * (r() * 2 - 1);
        m = bant(m, s[b], s[b + 1], fs);
      }
      m = rmsEsitle(m, rms(bb));   // her kanal kendi bandının gücünü taşır
      for (i = 0; i < m.length; i++) y[i] += m[i];
    }
    return rmsEsitle(y, rms(x));
  }

  // İşitsel nöropati: (1) 1,2 kHz altında zamansal titreşim (alçak geçiren gürültüyle değişen gecikme),
  // (2) 8 bantta zarfın bulanıklaştırılması (hızlı güç değişimleri yumuşar). RMS girişe eşitlenir.
  function noropati(x, fs, derece, tohum) {
    var a = AN[derece] || AN.orta, r = tohumlu(tohum || 11), n = x.length;
    var d = new Float32Array(n); for (var i = 0; i < n; i++) d[i] = r() * 2 - 1;
    d = lpz(d, 100, fs); d = rmsEsitle(d, a.ms / 1000 * fs);   // örnek cinsinden gecikme
    var dusuk = lpz(x, 1200, fs), ust = fark(x, dusuk), j = new Float32Array(n);
    for (i = 0; i < n; i++) {
      var t = i - d[i], k = Math.floor(t), f = t - k;
      j[i] = (k >= 0 && k + 1 < n) ? dusuk[k] * (1 - f) + dusuk[k + 1] * f : 0;
    }
    var z = new Float32Array(n); for (i = 0; i < n; i++) z[i] = j[i] + ust[i];
    var s = sinirlar(8, 100, Math.min(8000, fs * 0.45)), y = new Float32Array(n), B = bantlar(z, s, fs, true);
    for (var b = 0; b < 8; b++) {
      var bb = B[b], hizli = gucZarf(bb, 64, fs), yavas = gucZarf(bb, a.zarf, fs);
      for (i = 0; i < n; i++) y[i] += bb[i] * Math.sqrt((yavas[i] + 1e-12) / (hizli[i] + 1e-12));
    }
    return rmsEsitle(y, rms(x));
  }

  // Tek giriş noktası: durum (om, ic, ki, an) ve ayar → işlenmiş ses
  function isle(x, fs, durum, ayar) {
    ayar = ayar || {};
    if (durum === 'om') return iletim(x, OM_DB[ayar.i] != null ? OM_DB[ayar.i] : 30);
    if (durum === 'ic') return sensorinoral(x, fs, ODYOGRAM[['hafif', 'orta', 'ileri'][ayar.i] || 'orta'], !!ayar.cihaz);
    if (durum === 'ki') return vokoder(x, fs, KI_KANAL[ayar.i] || 8, ayar.ton ? 'ton' : 'gurultu');
    if (durum === 'an') return noropati(x, fs, ['hafif', 'orta', 'agir'][ayar.i] || 'orta');
    return x;
  }

  /* ---------- kodla üretilen melodi (özgün, kısa) ---------- */
  function melodi(fs) {
    // [MIDI nota, başlangıç (vuruş), süre (vuruş)]; 1 vuruş = 0,42 sn
    var V = 0.42, ust = [[72, 0, 1], [76, 1, 1], [79, 2, 1], [77, 3, 0.5], [76, 3.5, 0.5], [74, 4, 2], [71, 6, 1], [74, 7, 1], [77, 8, 1], [76, 9, 0.5], [74, 9.5, 0.5], [72, 10, 2],
      [76, 12, 1], [79, 13, 1], [84, 14, 2]];
    var alt = [[48, 0, 4], [55, 4, 2], [43, 6, 2], [53, 8, 2], [55, 10, 2], [48, 12, 4]];
    var sure = 16.5 * V, n = Math.round(sure * fs), y = new Float32Array(n);
    function nota(m, bas, su, gen) {
      var f = 440 * Math.pow(2, (m - 69) / 12), i0 = Math.round(bas * V * fs), i1 = Math.min(n, i0 + Math.round((su * V + 0.6) * fs));
      for (var i = i0; i < i1; i++) {
        var t = (i - i0) / fs, s = 0;
        for (var h = 1; h <= 8; h++) if (f * h < fs * 0.45) s += Math.sin(2 * Math.PI * f * h * t) / (h * h * 0.6 + 0.4) * Math.exp(-t * (1.2 + 0.7 * h));
        var acil = Math.min(1, t / 0.006), birak = t > su * V ? Math.exp(-(t - su * V) * 10) : 1;
        y[i] += s * gen * acil * birak;
      }
    }
    ust.forEach(function (a) { nota(a[0], a[1], a[2], 0.5); });
    alt.forEach(function (a) { nota(a[0], a[1], a[2], 0.35); nota(a[0] + 7, a[1], a[2], 0.2); });
    return rmsEsitle(y, 0.08);
  }

  /* ---------- spektrogram (FFT, radix-2) ---------- */
  function fft(re, im) {
    var n = re.length, i, j = 0, k;
    for (i = 1; i < n; i++) { k = n >> 1; while (j & k) { j ^= k; k >>= 1; } j |= k; if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (var u = 2; u <= n; u <<= 1) {
      var a = -2 * Math.PI / u, wr = Math.cos(a), wi = Math.sin(a);
      for (i = 0; i < n; i += u) {
        var cr = 1, ci = 0;
        for (j = 0; j < u / 2; j++) {
          var p = i + j, q = p + u / 2, tr = re[q] * cr - im[q] * ci, ti = re[q] * ci + im[q] * cr;
          re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
          var nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
        }
      }
    }
  }
  // dB matrisi: sütun = zaman, satır = frekans (0–fUst); { sut, sat, db: Float32Array }
  function spektrogram(x, fs, sutun, fUst) {
    var N = fs > 30000 ? 1024 : 512, sat = Math.floor(fUst / (fs / N)), sut = Math.max(1, sutun), db = new Float32Array(sut * sat);
    var re = new Float64Array(N), im = new Float64Array(N), adim = Math.max(1, (x.length - N) / sut);
    for (var c = 0; c < sut; c++) {
      var b = Math.floor(c * adim);
      for (var i = 0; i < N; i++) { var w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N); re[i] = (x[b + i] || 0) * w; im[i] = 0; }
      fft(re, im);
      for (var k = 0; k < sat; k++) db[k * sut + c] = 10 * Math.log10(re[k] * re[k] + im[k] * im[k] + 1e-12);
    }
    return { sut: sut, sat: sat, db: db };
  }

  var hesap = { isle: isle, iletim: iletim, sensorinoral: sensorinoral, vokoder: vokoder, noropati: noropati, melodi: melodi,
    sinirlar: sinirlar, esik: esik, algi: algi, cihazKazanc: cihazKazanc, rms: rms, bant: bant, spektrogram: spektrogram,
    ODYOGRAM: ODYOGRAM, OM_DB: OM_DB, KI_KANAL: KI_KANAL, AN: AN, REF_DB: REF_DB, UCL: UCL, MAKS_KAZANC: MAKS_KAZANC };
  if (typeof module !== 'undefined' && module.exports) { module.exports = hesap; return; }

  /* ---------- ekran ---------- */
  function el(ad, oz, cocuklar) {
    var e = document.createElement(ad);
    if (oz) Object.keys(oz).forEach(function (k) { if (k === 'text') e.textContent = oz[k]; else if (k === 'class') e.className = oz[k]; else e.setAttribute(k, oz[k]); });
    (cocuklar || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  var DURUMLAR = ['om', 'ic', 'ki', 'an'], AD_ALAN = { om: 'durumOM', ic: 'durumIC', ki: 'durumKI', an: 'durumAN' };
  var MAKS_KAYIT = 10;   // sn

  function kur(kokEl, ayarlar) {
    var O = ayarlar.veri.duyum;
    var durum = 'ki', kaynak = 'melodi', secim = { om: 1, ic: 1, ki: 1, an: 1 }, cihaz = false, ton = false;
    var ctx = null, fs = 0, kaynaklar = { melodi: null, mikrofon: null }, onbellek = {}, calan = null, calanTur = null;
    var kayit = null, renk = null;

    var kap = el('div', { 'class': 'sl sl-duyum' });
    var durumTus = el('div', { 'class': 'sl-d-durumlar', role: 'group' });
    var kaynakB = el('h3', { 'class': 'g3d-baslik' }), kaynakTus = el('div', { 'class': 'sl-d-ikili', role: 'group' });
    var kaydetBtn = el('button', { type: 'button', 'class': 'btn sl-d-kaydet' }), kayitYazi = el('p', { 'class': 'sl-d-kayit', 'aria-live': 'polite' });
    var mikNot = el('p', { 'class': 'note' }), mikSatir = el('div', { 'class': 'sl-d-mik' }, [kaydetBtn, kayitYazi, mikNot]);
    var ayarB = el('h3', { 'class': 'g3d-baslik' }), ayarDeger = el('span', { 'class': 'sl-frdeger' });
    var kaydir = el('input', { type: 'range', 'class': 'sl-frkaydir', min: '0', step: '1' }), olcek = el('div', { 'class': 'sl-frolcek' });
    var ayarCizgi = el('div', { 'class': 'sl-frust' }, [ayarB, el('div', { 'class': 'sl-frcizgi' }, [kaydir, olcek])]);
    var ekTus = el('div', { 'class': 'sl-d-ikili', role: 'group' });
    var calN = el('button', { type: 'button', 'class': 'btn sl-d-cal' }), calB = el('button', { type: 'button', 'class': 'btn primary sl-d-cal' });
    var calSatir = el('div', { 'class': 'sl-d-calsatir' }, [calN, calB]), bilgi = el('p', { 'class': 'sl-d-bilgi', 'aria-live': 'polite' });
    var cvN = el('canvas', { 'class': 'sl-d-spektro', role: 'img' }), cvB = el('canvas', { 'class': 'sl-d-spektro', role: 'img' });
    var etN = el('span', { 'class': 'sl-d-spad' }), etB = el('span', { 'class': 'sl-d-spad' }), spNot = el('p', { 'class': 'note' });
    var spektro = el('div', { 'class': 'sl-d-spektrolar' }, [el('div', { 'class': 'sl-d-sp' }, [etN, cvN]), el('div', { 'class': 'sl-d-sp' }, [etB, cvB])]);
    var kart = el('article', { 'class': 'card sl-d-kart' }), kBaslik = el('h3', { 'class': 'g3d-baslik' }), kAciklama = el('p', { 'class': 'sl-g-aciklama' });
    var kDuyB = el('h4', { 'class': 'sl-d-alt' }), kDuy = el('p', { 'class': 'sl-g-aciklama' }), kNot = el('p', { 'class': 'note' });
    [kBaslik, kAciklama, kDuyB, kDuy, kNot].forEach(function (x) { kart.appendChild(x); });
    var uyari = el('p', { 'class': 'note sl-d-uyari' }), kaynakNot = el('p', { 'class': 'note' }), duzen = el('div', { 'class': 'sl-g-duzen' });
    [durumTus, kaynakB, kaynakTus, mikSatir, ayarCizgi, ekTus, calSatir, bilgi, spektro, spNot, kart, uyari, kaynakNot, duzen].forEach(function (x) { kap.appendChild(x); });
    kokEl.appendChild(kap);

    function ikiliTus(kapsayici, liste, secili, sec) {
      kapsayici.replaceChildren();
      liste.forEach(function (o) {
        var b = el('button', { type: 'button', 'class': 'sl-d-tus', 'aria-pressed': o.id === secili ? 'true' : 'false', text: o.ad });
        b.addEventListener('click', function () { if (o.id !== secili) sec(o.id); });
        kapsayici.appendChild(b);
      });
    }

    function secenekler() {
      if (durum === 'om') return OM_DB.map(function (d) { return d + ' dB'; });
      if (durum === 'ic') return [O.hafif, O.orta, O.ileri];
      if (durum === 'ki') return KI_KANAL.map(String);
      return [O.hafif, O.orta, O.agir];
    }
    function anahtar() { return kaynak + '|' + durum + '|' + secim[durum] + '|' + (durum === 'ic' ? cihaz : '') + '|' + (durum === 'ki' ? ton : ''); }

    kaydir.addEventListener('input', function () { secim[durum] = +kaydir.value; degisti(); });
    kaydetBtn.addEventListener('click', function () { if (kayit) kayitBitir(); else kayitBasla(); });
    calN.addEventListener('click', function () { cal('normal'); });
    calB.addEventListener('click', function () { cal('benzetim'); });

    function degisti() { sesDur(); yaz(); spektroCiz(); }

    function yaz() {
      var m = O[durum];
      ikiliTus(durumTus, DURUMLAR.map(function (id) { return { id: id, ad: O[AD_ALAN[id]] }; }), durum, function (id) { durum = id; degisti(); });
      kaynakB.textContent = O.kaynakBasligi;
      ikiliTus(kaynakTus, [{ id: 'melodi', ad: O.kaynakMelodi }, { id: 'mikrofon', ad: O.kaynakMikrofon }], kaynak, function (id) { kaynak = id; degisti(); });
      mikSatir.hidden = kaynak !== 'mikrofon';
      kaydetBtn.textContent = kayit ? O.kaydiBitir : O.kaydet;
      if (!kayit) kayitYazi.textContent = kaynaklar.mikrofon ? O.kayitHazir.replace('{s}', (kaynaklar.mikrofon.length / fs).toFixed(1).replace('.', ',')) : (kayitYazi.dataset.hata || O.kayitYok);
      mikNot.textContent = O.mikrofonNot;
      var sl = secenekler(), i = Math.min(secim[durum], sl.length - 1);
      kaydir.max = String(sl.length - 1); kaydir.value = String(i);
      olcek.replaceChildren();
      sl.forEach(function (ad, k) {
        var e = el('span', { text: ad }); e.style.setProperty('--k', sl.length > 1 ? k / (sl.length - 1) : 0);
        if (k === i) e.className = 'sl-fr-secili';
        e.addEventListener('click', function () { secim[durum] = k; degisti(); });
        olcek.appendChild(e);
      });
      ayarDeger.textContent = sl[i]; ayarB.textContent = m.ayarAdi + ': '; ayarB.appendChild(ayarDeger);
      kaydir.setAttribute('aria-label', m.ayarAdi); kaydir.setAttribute('aria-valuetext', sl[i]);
      ekTus.hidden = durum !== 'ic' && durum !== 'ki';
      if (durum === 'ic') ikiliTus(ekTus, [{ id: 'kapali', ad: O.cihazKapali }, { id: 'acik', ad: O.cihazAcik }], cihaz ? 'acik' : 'kapali', function (id) { cihaz = id === 'acik'; degisti(); });
      if (durum === 'ki') ikiliTus(ekTus, [{ id: 'gurultu', ad: O.tasiyiciGurultu }, { id: 'ton', ad: O.tasiyiciTon }], ton ? 'ton' : 'gurultu', function (id) { ton = id === 'ton'; degisti(); });
      calN.textContent = calanTur === 'normal' ? '■ ' + O.durdur : '▶ ' + O.calNormal;
      calB.textContent = calanTur === 'benzetim' ? '■ ' + O.durdur : '▶ ' + O.calBenzetim;
      var yok = kaynak === 'mikrofon' && !kaynaklar.mikrofon; calN.disabled = calB.disabled = yok || !!kayit;
      etN.textContent = O.spektroNormal; etB.textContent = O.spektroBenzetim + ': ' + O[AD_ALAN[durum]];
      spNot.textContent = O.spektroAciklama;
      kBaslik.textContent = m.baslik; kAciklama.textContent = m.aciklama; kDuyB.textContent = O.neDuyarsin; kDuy.textContent = m.duyulan;
      var not = m.not || '';
      if (durum === 'ic') {
        var od = ODYOGRAM[['hafif', 'orta', 'ileri'][secim.ic]];
        not = not.replace('{odyogram}', Object.keys(od).map(function (f) { return (f >= 1000 ? f / 1000 + 'k' : f) + ': ' + od[f]; }).join(', ') + ' dB HL');
      }
      kNot.textContent = not;
      uyari.textContent = O.uyari; kaynakNot.textContent = O.kaynakNot;
      duzen.replaceChildren(); if (ayarlar.kartEki) ayarlar.kartEki('duyum', durum, duzen);
    }

    /* ---- ses ---- */
    function baglam() {
      if (ctx) return ctx;
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      ctx = new AC(); fs = ctx.sampleRate; return ctx;
    }
    function kaynakSes() {
      if (kaynak === 'melodi') { if (!kaynaklar.melodi) kaynaklar.melodi = melodi(fs); return kaynaklar.melodi; }
      return kaynaklar.mikrofon;
    }
    function islenmis() {
      var k = anahtar(); if (!onbellek[k]) onbellek[k] = isle(kaynakSes(), fs, durum, { i: secim[durum], cihaz: cihaz, ton: ton });
      return onbellek[k];
    }
    function sesDur() {
      if (calan) { try { calan.onended = null; calan.stop(); } catch (e) { /* zaten durdu */ } }
      calan = null; calanTur = null;
    }
    function cal(tur) {
      if (calanTur === tur) { sesDur(); yaz(); return; }
      sesDur();
      if (!baglam()) { bilgi.textContent = O.sesYok; return; }
      if (ctx.state === 'suspended') ctx.resume();
      var x = kaynakSes(); if (!x) return;
      bilgi.textContent = O.hazirlaniyor;
      setTimeout(function () {   // uzun hesap: önce "Hazırlanıyor…" yazısı görünsün
        var y = tur === 'normal' ? x : islenmis();
        // Bütün sürümler aynı kazançla çalınır (kısılma duyulsun); yalnızca taşma (>1) olursa kısılır
        var tepe = 0; for (var i = 0; i < y.length; i++) { var a = Math.abs(y[i]); if (a > tepe) tepe = a; }
        var buf = ctx.createBuffer(1, y.length, fs), d = buf.getChannelData(0), k = tepe > 0.98 ? 0.98 / tepe : 1;
        for (i = 0; i < y.length; i++) d[i] = y[i] * k;
        var src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination);
        src.onended = function () { if (calan === src) { calan = null; calanTur = null; yaz(); } };
        src.start(); calan = src; calanTur = tur; bilgi.textContent = ''; yaz(); spektroCiz();
      }, 30);
    }

    /* ---- mikrofon: ScriptProcessor ile ham örnekler (yalnızca bellekte) ---- */
    function kayitBasla() {
      sesDur();
      if (!baglam() || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { kayitYazi.dataset.hata = O.mikrofonYok; yaz(); return; }
      if (ctx.state === 'suspended') ctx.resume();
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (akis) {
        var src = ctx.createMediaStreamSource(akis), sp = ctx.createScriptProcessor(4096, 1, 1), parcalar = [], toplam = 0, bas = Date.now();
        sp.onaudioprocess = function (e) {
          if (!kayit) return;
          var c = new Float32Array(e.inputBuffer.getChannelData(0)); parcalar.push(c); toplam += c.length;
          var sn = toplam / fs; kayitYazi.textContent = O.kaydediliyor.replace('{s}', Math.min(MAKS_KAYIT, Math.ceil(sn)));
          if (sn >= MAKS_KAYIT) kayitBitir();
        };
        src.connect(sp); sp.connect(ctx.destination);
        kayit = { akis: akis, src: src, sp: sp, parcalar: parcalar, toplam: function () { return toplam; }, bas: bas };
        delete kayitYazi.dataset.hata; kayitYazi.textContent = O.kaydediliyor.replace('{s}', 0); yaz();
      }).catch(function () { kayitYazi.dataset.hata = O.mikrofonYok; yaz(); });
    }
    function kayitBitir() {
      var k = kayit; if (!k) return; kayit = null;
      try { k.sp.disconnect(); k.src.disconnect(); } catch (e) { /* zaten ayrıldı */ }
      k.akis.getTracks().forEach(function (t) { t.stop(); });   // mikrofon hemen kapanır
      var n = k.toplam(), x = new Float32Array(n), o = 0; k.parcalar.forEach(function (c) { x.set(c, o); o += c.length; });
      // baştaki ve sondaki sessizliği kırp
      var es = 0; for (var i = 0; i < n; i++) es = Math.max(es, Math.abs(x[i]));
      var sinir = es * 0.05, a = 0, b = n - 1; while (a < n && Math.abs(x[a]) < sinir) a++; while (b > a && Math.abs(x[b]) < sinir) b--;
      a = Math.max(0, a - Math.round(0.1 * fs)); b = Math.min(n, b + Math.round(0.2 * fs));
      var y = x.subarray(a, b);
      if (y.length < fs * 0.3 || rms(y) < 0.002) { kaynaklar.mikrofon = null; kayitYazi.dataset.hata = O.sesAlinamadi; }
      else { kaynaklar.mikrofon = rmsEsitle(new Float32Array(y), 0.08); delete kayitYazi.dataset.hata; }
      Object.keys(onbellek).forEach(function (key) { if (key.indexOf('mikrofon|') === 0) delete onbellek[key]; });
      yaz(); spektroCiz();
    }

    /* ---- spektrogram çizimi (renkler CSS değişkenlerinden) ---- */
    var olcu = document.createElement('canvas').getContext('2d');
    function rgb(css) { olcu.fillStyle = '#000'; olcu.fillStyle = css || '#000'; var s = olcu.fillStyle, m;
      if (s[0] === '#') return [parseInt(s.substr(1, 2), 16), parseInt(s.substr(3, 2), 16), parseInt(s.substr(5, 2), 16)];
      m = s.match(/\d+(\.\d+)?/g); return m ? [+m[0], +m[1], +m[2]] : [0, 0, 0]; }
    function renkOku() { var st = getComputedStyle(kap); renk = { zemin: rgb(st.getPropertyValue('--surface').trim()), sp: rgb(st.getPropertyValue('--sl-d-sp').trim()), yazi: st.getPropertyValue('--muted').trim() }; }
    var spOnbellek = {};
    function spektroCiz() {
      if (kap.offsetParent === null) return;
      if (!renk) renkOku();
      var x = baglam() ? kaynakSes() : null;
      [cvN, cvB].forEach(function (cv) { var c = cv.getContext('2d'); cv.width = cv.clientWidth || 300; cv.height = Math.round(cv.width * 0.3); c.fillStyle = 'rgb(' + renk.zemin.join(',') + ')'; c.fillRect(0, 0, cv.width, cv.height); });
      cvN.setAttribute('aria-label', O.spektroNormal); cvB.setAttribute('aria-label', O.spektroBenzetim);
      if (!x) return;
      var sut = Math.min(400, cvN.width), kN = kaynak + '|normal|' + sut;
      if (!spOnbellek[kN] || kaynak === 'mikrofon') spOnbellek[kN] = spektrogram(x, fs, sut, 8000);
      var sN = spOnbellek[kN], tepe = -Infinity; for (var i = 0; i < sN.db.length; i++) if (sN.db[i] > tepe) tepe = sN.db[i];
      boya(cvN, sN, tepe);
      // Benzetim spektrogramı yalnızca işlenmiş ses hazırsa (hesap ağır; çalınca hazırlanır)
      var y = onbellek[anahtar()];
      if (y) boya(cvB, spektrogram(y, fs, sut, 8000), tepe);
      else { var c = cvB.getContext('2d'); c.fillStyle = renk.yazi; c.font = '500 12px "IBM Plex Sans", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(O.spektroBekle, cvB.width / 2, cvB.height / 2); }
    }
    function boya(cv, s, tepe) {
      var t = document.createElement('canvas'); t.width = s.sut; t.height = s.sat;
      var tc = t.getContext('2d'), img = tc.createImageData(s.sut, s.sat), d = img.data, z = renk.zemin, p = renk.sp, ARALIK = 60;
      for (var k = 0; k < s.sat; k++) for (var c = 0; c < s.sut; c++) {
        var v = Math.max(0, Math.min(1, (s.db[k * s.sut + c] - tepe + ARALIK) / ARALIK)), o = ((s.sat - 1 - k) * s.sut + c) * 4;
        d[o] = z[0] + (p[0] - z[0]) * v; d[o + 1] = z[1] + (p[1] - z[1]) * v; d[o + 2] = z[2] + (p[2] - z[2]) * v; d[o + 3] = 255;
      }
      tc.putImageData(img, 0, 0);
      var g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.drawImage(t, 0, 0, cv.width, cv.height);
    }
    // Benzetim spektrogramı: çalmadan da görülebilsin diye ayar değişince boşta hesaplanır
    var bosta = null;
    function onHesap() {
      if (bosta) clearTimeout(bosta);
      bosta = setTimeout(function () { if (kap.offsetParent === null || kayit || !baglam()) return; var x = kaynakSes(); if (!x) return; islenmis(); spektroCiz(); }, 250);
    }
    var eskiDegisti = degisti; degisti = function () { eskiDegisti(); onHesap(); };
    window.addEventListener('resize', function () { if (kap.offsetParent !== null) spektroCiz(); });

    yaz();
    return {
      goster: function () { renk = null; yaz(); spektroCiz(); onHesap(); },
      durdur: function () {
        sesDur(); if (kayit) kayitBitir();
        kaynaklar.mikrofon = null; Object.keys(onbellek).forEach(function (key) { if (key.indexOf('mikrofon|') === 0) delete onbellek[key]; });   // kayıt sayfadan çıkınca silinir
        if (calanTur === null) yaz();
      },
      yenile: function () { renk = null; yaz(); spektroCiz(); }
    };
  }

  hesap.kur = kur;
  kok.SesLabDuyum = hesap;
})(typeof window !== 'undefined' ? window : this);
