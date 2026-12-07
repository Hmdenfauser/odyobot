// Ses düzeyi ölçer hesapları (seslab/olcer.js). Çalıştırma: node testler/olcer-test.js
// Beklenenler: IEC 61672-1 A/C ağırlıklama tablosu değerleri (ör. A: 31,5 Hz −39,4; 125 Hz −16,1; 1 kHz 0; 4 kHz +1,0; 8 kHz −1,1),
// ders notları (100 dB + 100 dB = 103 dB; mesafe iki katı → −6 dB; arka plan düzeltmesi 3–10 dB kuralı) ve
// yönetmelik (LEX,8saat eşit enerji; 80 / 85 / 87 dB(A)).
var O = require('../seslab/olcer.js');
var gecen = 0, kalan = 0;
function bak(ad, kosul) { if (kosul) gecen++; else { kalan++; console.log('KALDI: ' + ad); } }
function yakin(a, b, t) { return Math.abs(a - b) <= t; }

// IEC 61672-1 Tablo 3 (yuvarlanmış) — analog formül
var TAB = { A: { 31.62: -39.4, 63: -26.2, 125: -16.1, 250: -8.6, 500: -3.2, 1000: 0, 2000: 1.2, 4000: 1.0, 8000: -1.1, 15849: -6.6 },
  C: { 31.62: -3.0, 63: -0.8, 125: -0.2, 250: 0, 500: 0, 1000: 0, 2000: -0.2, 4000: -0.8, 8000: -3.0, 15849: -8.5 } };
['A', 'C'].forEach(function (t) { Object.keys(TAB[t]).forEach(function (f) { bak(t + ' formülü ' + f + ' Hz', yakin(O.agirlik(t, +f), TAB[t][f], 0.11)); }); });
bak('B formülü 1 kHz 0 dB', yakin(O.agirlik('B', 1000), 0, 0.05));
bak('B formülü 125 Hz ≈ −4,2 dB (IEC 651)', yakin(O.agirlik('B', 125), -4.2, 0.2));
bak('Z her yerde 0', O.agirlik('Z', 50) === 0);

// Spektrumdan düzey: AnalyserNode'un yaptığını taklit et (Blackman pencere, |X|/N, dB) ve sinüsün düzeyini geri bul
function spektrum(x) {
  var N = x.length, out = new Float64Array(N / 2);
  for (var k = 0; k < N / 2; k++) {
    var re = 0, im = 0;
    for (var n = 0; n < N; n++) { var w = 0.42 - 0.5 * Math.cos(2 * Math.PI * n / N) + 0.08 * Math.cos(4 * Math.PI * n / N), v = x[n] * w, f = 2 * Math.PI * k * n / N; re += v * Math.cos(f); im -= v * Math.sin(f); }
    out[k] = 20 * Math.log10(Math.sqrt(re * re + im * im) / N);
  }
  return out;
}
function sinus(f, a, fs, N) { var x = new Float64Array(N); for (var n = 0; n < N; n++) x[n] = a * Math.sin(2 * Math.PI * f * n / fs + 0.3); return x; }
var FS = 48000, NN = 2048;   // test hızlı olsun diye 2048 nokta (uygulama 4096 kullanır)
function db(ms) { return 10 * Math.log10(ms); }
[125, 1000, 4000].forEach(function (f) {
  var s = O.spektrumGucu(spektrum(sinus(f, 0.1, FS, NN)), FS), beklenen = db(0.1 * 0.1 / 2);
  bak('sinüs ' + f + ' Hz: Z düzeyi ±0,3 dB', yakin(db(s.Z), beklenen, 0.3));
  bak('sinüs ' + f + ' Hz: A = Z + A(f) ±0,3 dB', yakin(db(s.A) - db(s.Z), O.agirlik('A', f), 0.3));
  bak('sinüs ' + f + ' Hz: C = Z + C(f) ±0,3 dB', yakin(db(s.C) - db(s.Z), O.agirlik('C', f), 0.3));
  var j = O.OKTAV.indexOf(f);
  bak('sinüs ' + f + ' Hz: enerji kendi oktav bandında', db(s.bant[j]) > db(s.Z) - 0.5);
});
var iki = sinus(1000, 0.1, FS, NN).map(function (v, n) { return v + 0.1 * Math.sin(2 * Math.PI * 3000 * n / FS); });
bak('iki eşit sinüs: düzey 3 dB artar', yakin(db(O.spektrumGucu(spektrum(iki), FS).Z) - db(0.005), 3.01, 0.3));
bak('sessizlik (−Infinity) hata vermez', O.spektrumGucu(new Float64Array(1024).fill(-Infinity), FS).Z === 0);

// dB hesapları (ders notu)
bak('100 + 100 = 103 dB', yakin(O.topla([100, 100]), 103.01, 0.01));
bak('10 dB fark: toplama ≈ 0,4 dB katkı', yakin(O.topla([90, 80]), 90.41, 0.01));
bak('mesafe iki katı → −6 dB', yakin(O.mesafe(90, 1, 2), 83.98, 0.01));
bak('arka plan: fark > 10 → düzeltme yok', O.arkaPlan(80, 65).durum === 'gerekYok');
bak('arka plan: fark 5 → logaritmik çıkarma (75−70 → 73,3)', O.arkaPlan(75, 70).durum === 'duzelt' && yakin(O.arkaPlan(75, 70).L, 73.35, 0.02));
bak('arka plan: fark < 3 → önerilmez', O.arkaPlan(72, 70).durum === 'belirsiz');
bak('arka plan: arka plan daha büyükse geçersiz', O.arkaPlan(70, 72).durum === 'gecersiz');

// Doz (eşit enerji)
bak('8 saat 85 → LEX 85', yakin(O.lex8([{ L: 85, saat: 8 }]).L, 85, 1e-9));
bak('4 saat 88 → LEX 85 (3 dB kuralı)', yakin(O.lex8([{ L: 88, saat: 4 }]).L, 85, 0.02));
bak('2 sa 90 + 6 sa 80 → 85,1', yakin(O.lex8([{ L: 90, saat: 2 }, { L: 80, saat: 6 }]).L, 85.12, 0.02));
bak('süre yoksa sonuç yok', O.lex8([{ L: 90, saat: 0 }]) === null);
bak('izin: 85 → 8 sa, 88 → 4 sa, 100 → 15 dk', yakin(O.izinSaat(85), 8, 1e-9) && yakin(O.izinSaat(88), 4, 0.02) && yakin(O.izinSaat(100) * 60, 15.2, 0.1));
bak('eylem seviyeleri', O.eylemSeviye(79.9) === 0 && O.eylemSeviye(80) === 1 && O.eylemSeviye(85) === 2 && O.eylemSeviye(87) === 3);

// İstatistik
var d = []; for (var i = 1; i <= 100; i++) d.push(i);
bak('L10 = zamanın %10’unda aşılan (≈90)', yakin(O.yuzdelik(d, 10), 90, 1));
bak('L90 ≈ 10', yakin(O.yuzdelik(d, 90), 11, 1));
var orn = O.ornekAyir('80|Çalar saat\n30|Fısıltı\nbozuk');
bak('örnek listesi ayrılır ve sıralanır', orn.length === 2 && orn[0].db === 30);
bak('benzer örnek: 78 dB → 80 (±5)', O.benzerOrnek(78, orn).db === 80 && O.benzerOrnek(20, orn) === null);

console.log(gecen + ' geçti, ' + kalan + ' kaldı');
if (kalan) process.exit(1);
