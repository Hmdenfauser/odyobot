// ABR uyaranları hesapları (seslab/abr.js). Çalıştırma: node testler/abr-test.js
// Beklenenler ders notlarından (Elektrofizyolojik Testler, Odyolojide Enstrümantasyon ABR-1):
// yürüyen dalga tabandan tepeye yavaşlar; klik önce tabanı uyarır, en çok 2–4 kHz'i; tone burst frekansa özgüdür ve
// frekans düştükçe latans uzar; chirp alçak frekansı önce gönderir, bütün bölgeler aynı anda uyarılır, V. dalga daha yüksek.
var A = require('../seslab/abr.js');
var gecen = 0, kalan = 0;
function bak(ad, kosul) { if (kosul) gecen++; else { kalan++; console.log('KALDI: ' + ad); } }

bak('taban 8 kHz, tepe 250 Hz', Math.abs(A.frek(0) - 8000) < 1e-6 && Math.abs(A.frek(1) - 250) < 1e-6);
bak('yer ve frekans birbirinin tersi', Math.abs(A.yer(A.frek(0.37)) - 0.37) < 1e-9);
bak('gecikme tepeye doğru uzar', A.tau(8000) < A.tau(2000) && A.tau(2000) < A.tau(500) && A.tau(500) < A.tau(250));

var klik = A.bolgeler('klik'), chirp = A.bolgeler('chirp');
bak('klik: taban tepeden önce uyarılır', klik[0].t < klik[klik.length - 1].t);
bak('klik: varış zamanı tabandan tepeye hep artar', klik.every(function (b, i) { return i === 0 || b.t > klik[i - 1].t; }));
var en = klik.reduce(function (a, b) { return b.w > a.w ? b : a; });
bak('klik: en çok 2–4 kHz bölgesini uyarır', en.f >= 2000 && en.f <= 4000);
bak('chirp: klikle aynı spektrum', chirp.every(function (b, i) { return Math.abs(b.w - klik[i].w) < 1e-12; }));
bak('chirp: bütün bölgeler aynı anda', chirp.every(function (b) { return Math.abs(b.t - chirp[0].t) < 1e-9; }));
bak('chirp: alçak frekans önce gönderilir', A.chirpGonder(250) === 0 && A.chirpGonder(8000) > A.chirpGonder(1000));

var tK = A.toplam(klik), tC = A.toplam(chirp);
bak('chirp yanıtı klikten büyük', tC.tepe > tK.tepe);
bak('chirp/klik oranı şematik olarak 1,5–2,2 arasında', tC.tepe / tK.tepe > 1.5 && tC.tepe / tK.tepe < 2.2);
bak('chirp yanıtı klikten geç (zaman uyaranın başından)', tC.tepeZaman > tK.tepeZaman);

var onceki = 0;
A.TB_FREK.slice().reverse().forEach(function (F) {   // 4000 → 500
  var b = A.bolgeler('tb', F), m = b.reduce(function (a, c) { return c.w > a.w ? c : a; }), tp = A.toplam(b);
  bak('tone burst ' + F + ' Hz: en çok kendi bölgesi uyarılır', Math.abs(Math.log(m.f / F) / Math.LN2) < 0.15);
  bak('tone burst ' + F + ' Hz: uzak bölgeler neredeyse uyarılmaz', b.filter(function (c) { return Math.abs(Math.log(c.f / F) / Math.LN2) > 1.5; }).every(function (c) { return c.w < 0.01; }));
  bak('tone burst ' + F + ' Hz: yanıt klikten küçük', tp.tepe < tK.tepe);
  bak('tone burst ' + F + ' Hz: frekans düştükçe latans uzar', tp.tepeZaman > onceki);
  onceki = tp.tepeZaman;
});
bak('tone burst 500 Hz: 5 periyot = 10 ms', Math.abs(A.tbSure(500) - 10) < 1e-9);
bak('uyaran biçimi: klik kısa ve ani', A.uyaran('klik', 0, A.T0 + 0.1) === 1 && A.uyaran('klik', 0, A.T0 + 1) === 0);
bak('uyaran biçimi: tone burst süresi dışında sessiz', A.uyaran('tb', 1000, A.T0 + 6) === 0);
bak('aynı girdi aynı sonuç', A.toplam(A.bolgeler('tb', 1000)).tepe === A.toplam(A.bolgeler('tb', 1000)).tepe);

console.log(gecen + '/' + (gecen + kalan) + ' geçti');
if (kalan) process.exit(1);
