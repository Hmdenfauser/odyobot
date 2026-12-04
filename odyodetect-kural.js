/* Odyo-DETECT kuralları (2026-12-04, Aşama 2). Ekrandan bağımsız; Node ile test: node testler/odyodetect-test.js
   1) cerceveBul(img): Gazi formunda (ve ona benzer 15 yatay çizgili, -10…130 dB formlarda) grafiğin çerçevesini bulur.
      Girdi {w, h, data: RGBA} (genişlik ≈1000 px önerilir). Bulamazsa ya da emin değilse null döner; o zaman kullanıcı
      çerçeveyi elle ayarlar. Yöntem odyo-detect dalındaki denemeden (sırt süzgeci → eğim → tarak → formun dikey düzeni).
   2) kararmali(kelime): yazı taramasından (Tesseract) gelen bir kelimenin karartılıp karartılmayacağı.
      Karartılır: 11 haneli sayı (TC), 5+ haneli sayılar (protokol, telefon), tarihler, frekans/dB etiketi olmayan
      3–4 haneli sayılar (doğum yılı), harfli kelimeler (isim olabilir) — odyogram terimleri listesindekiler hariç.
      Karartılmaz: frekans etiketleri (125…8000, 0,125…12 kHz), dB etiketleri (-10…140), odyogram terimleri, tek-iki harf. */
(function (kok) {
  'use strict';

  /* ---------- 1) Çerçeve bulma ---------- */
  var SABLON = [0, 0.114, 0.234, 0.338, 0.433, 0.532, 0.625, 0.720, 0.812, 0.907, 1];   // Gazi formu dikey çizgileri

  function hazirla(img) {
    var W = img.w, H = img.h, d = img.data, n = W * H, i, x, y;
    var L = new Float32Array(n), S = new Float32Array(n);
    for (i = 0; i < n; i++) {
      var r = d[4 * i], g = d[4 * i + 1], b = d[4 * i + 2], mx = Math.max(r, g, b);
      L[i] = (r + g + b) / 3; S[i] = (mx - Math.min(r, g, b)) / (mx + 1);
    }
    var I = new Float64Array((W + 1) * (H + 1)), BG = new Float32Array(n), k = 20;   // yerel zemin: 41×41 ortalama
    for (y = 0; y < H; y++) { var s = 0; for (x = 0; x < W; x++) { s += L[y * W + x]; I[(y + 1) * (W + 1) + x + 1] = I[y * (W + 1) + x + 1] + s; } }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var x0 = Math.max(0, x - k), x1 = Math.min(W, x + k + 1), y0 = Math.max(0, y - k), y1 = Math.min(H, y + k + 1);
      BG[y * W + x] = (I[y1 * (W + 1) + x1] - I[y0 * (W + 1) + x1] - I[y1 * (W + 1) + x0] + I[y0 * (W + 1) + x0]) / ((x1 - x0) * (y1 - y0));
    }
    var RH = new Uint8Array(n), RV = new Uint8Array(n), K = new Uint8Array(n);
    for (y = 3; y < H - 3; y++) for (x = 3; x < W - 3; x++) {
      i = y * W + x; if (S[i] > 0.3) continue; var l = L[i];
      if (Math.min(L[i - 3 * W], L[i + 3 * W]) - l > 14) RH[i] = 1;
      if (Math.min(L[i - 3], L[i + 3]) - l > 14) RV[i] = 1;
      if (l < BG[i] * 0.78) K[i] = 1;
    }
    return { W: W, H: H, RH: RH, RV: RV, K: K };
  }

  function aciBul(P) {
    var W = P.W, H = P.H, K = P.K, en = null;
    for (var a = -5; a <= 5.001; a += 0.1) {
      var t = Math.tan(a * Math.PI / 180), h = new Float64Array(H * 2);
      for (var y = 0; y < H * 0.75; y++) for (var x = 0; x < W; x += 2) if (K[y * W + x]) { var yy = Math.round(y - x * t + H / 2); if (yy >= 0 && yy < 2 * H) h[yy]++; }
      var s = 0; for (var j = 0; j < h.length; j++) s += h[j] * h[j];
      if (!en || s > en.s) en = { a: a, s: s };
    }
    return en.a;
  }

  function izgaraBul(P, a) {
    var W = P.W, H = P.H, RH = P.RH, RV = P.RV, t = Math.tan(a * Math.PI / 180), k, d, x, y;
    function yatayKap(v, x0, x1) { var s = 0; for (var x = x0; x <= x1; x++) { var y = Math.round(v + x * t); if (y > 0 && y < H - 1 && (RH[y * W + x] || RH[(y - 1) * W + x] || RH[(y + 1) * W + x])) s++; } return s / (x1 - x0 + 1); }
    var c = []; for (var v = 0; v < H; v++) c.push(yatayKap(v, Math.round(W * 0.12), Math.round(W * 0.6)));
    var en = null;
    for (var s = W * 0.02; s <= W * 0.045; s += 0.25) for (var v0 = 0; v0 + 14 * s < H * 0.85; v0++) {
      var top = 0; for (k = 0; k < 15; k++) { var vv = Math.round(v0 + k * s); top += Math.max(c[vv] || 0, c[vv - 1] || 0, c[vv + 1] || 0); }
      if (!en || top > en.top) en = { top: top, v0: v0, s: s };
    }
    if (!en) return null;
    var yat = []; for (k = 0; k < 15; k++) { var m = Math.round(en.v0 + k * en.s), bm = m; for (d = -3; d <= 3; d++) if ((c[m + d] || 0) > (c[bm] || 0)) bm = m + d; yat.push(bm); }
    var ya = yat[0], yb = yat[14], dc = [];
    for (x = 0; x < W; x++) { var sn = 0, nn = 0; for (y = ya; y <= yb; y++) { var xx = Math.round(x - y * t); if (xx > 0 && xx < W - 1) { nn++; if (RV[y * W + xx] || RV[y * W + xx - 1] || RV[y * W + xx + 1]) sn++; } } dc.push(nn ? sn / nn : 0); }
    var tep = []; for (x = 1; x < W - 1; x++) if (dc[x] > 0.25 && dc[x] >= dc[x - 1] && dc[x] > dc[x + 1]) tep.push(x);
    var eniyi = null;
    tep.forEach(function (Lx) { tep.forEach(function (Rx) {
      var gen = Rx - Lx; if (gen < W * 0.35 || gen > W * 0.75) return;
      var top = 0; SABLON.forEach(function (r) { var p = Math.round(Lx + r * gen); top += Math.max(dc[p] || 0, dc[p - 1] || 0, dc[p + 1] || 0, dc[p - 2] || 0, dc[p + 2] || 0); });
      if (!eniyi || top > eniyi.top) eniyi = { top: top, L: Lx, R: Rx };
    }); });
    if (!eniyi) return null;
    return { yat: yat, sol: eniyi.L, sag: eniyi.R, adim: (yat[14] - yat[0]) / 14, guven: { yatay: en.top / 15, dikey: eniyi.top / SABLON.length } };
  }

  // Döner: { x, y, w, h } (0–1 arası, görüntüye göre) ya da null. Pay: üstte frekans etiketleri, solda dB etiketleri kalsın;
  // sağdaki tablo (SSO, ad vb.) ve üstteki form başlığı dışarıda kalsın.
  function cerceveBul(img) {
    var P = hazirla(img), G = izgaraBul(P, aciBul(P));
    if (!G || G.guven.yatay < 0.7 || G.guven.dikey < 0.65) return null;
    var oran = (G.sag - G.sol) / (G.yat[14] - G.yat[0]);   // Gazi ızgarası ≈1,3 (genişlik/yükseklik)
    if (oran < 1.15 || oran > 1.45) return null;
    var W = img.w, H = img.h, x0 = G.sol - W * 0.045, x1 = G.sag + W * 0.022, y0 = G.yat[0] - G.adim * 1.6, y1 = G.yat[14] + W * 0.04;
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W, x1); y1 = Math.min(H, y1);
    return { x: x0 / W, y: y0 / H, w: (x1 - x0) / W, h: (y1 - y0) / H, guven: G.guven, oran: oran };
  }

  /* ---------- 2) Karartma kararı ---------- */
  function kucuk(s) { return String(s).replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase(); }
  // Odyogram formlarında geçen ve kişisel bilgi olmayan sözcükler (Türkçe, İngilizce, Almanca). Küçük harf, Türkçe kurala göre.
  var TERIM = ('frekans frequency frequenz hz khz db dbhl hl spl işitme isitme düzeyi duzeyi düzey seviye seviyesi hearing level ' +
    'hörverlust horverlust kulak ear ohr sağ sag sol right left rechts links hava kemik air bone luft knochen yolu ' +
    'maskeli maskesiz masked unmasked maskierung ansi iso iec odyogram audiogram audiogramm tonaudiogramm saf ses pure tone ' +
    'eşik esik threshold schwelle yanıt yanit yok response geräusch gerausch weber rinne med ortalama ortalaması average ' +
    'işitme düzeyi kayıp kaybı loss normal hafif orta ileri çok total').split(/\s+/);
  var FREK_ETIKET = [125, 250, 500, 750, 1000, 1500, 2000, 3000, 4000, 6000, 8000, 10000, 12000, 16000];
  var KHZ_ETIKET = [0.125, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8, 10, 12, 16];
  function etiketSayi(s) {
    var n = Number(s.replace(',', '.'));
    if (!isFinite(n)) return false;
    if (FREK_ETIKET.indexOf(n) !== -1 || KHZ_ETIKET.indexOf(n) !== -1) return true;
    return n >= -20 && n <= 140 && Number.isInteger(n) && n % 5 === 0;   // dB etiketleri (-10, 0, 10 … 130)
  }
  // Döner: { karart: true/false, neden }. kelime: { metin, guven (0–100) }.
  function kararmali(kelime) {
    var ham = String(kelime.metin || '').trim(), guven = kelime.guven == null ? 100 : kelime.guven;
    var s = ham.replace(/^[\s"'“”‘’(\[{:;,.]+|[\s"'“”‘’)\]}:;,.]+$/g, '');
    if (!s) return { karart: false };
    var rakam = (s.match(/\d/g) || []).length, harf = (s.match(/[A-Za-zÇĞİÖŞÜçğıöşüÄäß]/g) || []).length;
    if (/\d{1,2}[./-]\d{1,2}[./-]\d{2,4}/.test(s) || /\d{4}[./-]\d{1,2}[./-]\d{1,2}/.test(s)) return { karart: true, neden: 'tarih' };
    if (rakam >= 11) return { karart: true, neden: 'kimlik' };
    if (rakam >= 5) return { karart: true, neden: 'uzun sayı' };
    if (!harf && rakam) {
      if (/^[-−]?\d+([.,]\d+)?$/.test(s) && etiketSayi(s.replace('−', '-'))) return { karart: false };
      if (rakam >= 3) return { karart: true, neden: 'sayı' };   // ör. doğum yılı, dosya numarası
      return { karart: false };
    }
    if (harf >= 3) {
      var harfler = s.replace(/[^A-Za-zÇĞİÖŞÜçğıöşüÄäß]/g, '');
      if (TERIM.indexOf(kucuk(harfler)) !== -1 || TERIM.indexOf(harfler.toLowerCase()) !== -1) return { karart: false };   // Türkçe ve İngilizce küçük harf (I → ı / i)
      if (guven < 55) return { karart: false };   // düşük güven: büyük olasılıkla sembol ya da çizgi (X, O, <)
      return { karart: true, neden: rakam ? 'kod' : 'yazı' };
    }
    return { karart: false };
  }

  var api = { cerceveBul: cerceveBul, kararmali: kararmali };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else kok.OdyoDetectKural = api;
})(this);
