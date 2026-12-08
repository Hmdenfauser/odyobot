// Kendi işitme testim (seslab/kendi.js) hesap testleri: node testler/kendi-test.js
var K = require('../seslab/kendi.js');
var gecti = 0, kaldi = 0;
function esit(a, b, ad) { if (JSON.stringify(a) === JSON.stringify(b)) gecti++; else { kaldi++; console.log('KALDI: ' + ad + ' → ' + JSON.stringify(a) + ' (beklenen ' + JSON.stringify(b) + ')'); } }
function dogru(x, ad) { esit(!!x, true, ad); }

// belirlenimci dinleyici: düzey ≥ eşik ise duyar
function calistir(esik, bas, dinle) {
  var s = K.hwBasla(bas == null ? {} : { bas: bas }), n = 0;
  while (!s.bitti && n++ < 100) K.hwYanit(s, dinle ? dinle(s.L) : s.L >= esik);
  return s;
}
[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85].forEach(function (e) {
  var s = calistir(e);
  if (e === 0) { esit(s.esik, 0, 'eşik 0 (taban)'); dogru(s.alt, 'tabanda alt işareti'); }
  else esit(s.esik, e, 'eşik ' + e);
  dogru(!s.guvensiz, 'güvenilir ' + e);
});
// 5'in katı olmayan gerçek eşik → bir üstteki 5'lik düzey
esit(calistir(23).esik, 25, 'eşik 23 → 25');
esit(calistir(31).esik, 35, 'eşik 31 → 35');
// farklı başlangıçlar aynı eşiği bulur
[10, 30, 60].forEach(function (b) { esit(calistir(45, b).esik, 45, 'başlangıç ' + b); });
// hiç duymayan: yanıt yok
var nr = calistir(999); dogru(nr.nr, 'yanıt yok'); esit(nr.esik, null, 'yanıt yokta eşik yok');
dogru(nr.sunumlar.every(function (p) { return p.L <= K.SINIR.max; }), 'en yüksek düzey aşılmaz');
// tanıtma: ilk yanıta kadar 15 dB artırılır, sonra 10 dB azaltılır
var s = K.hwBasla(); K.hwYanit(s, false); esit(s.L, 55, '+15'); K.hwYanit(s, true); esit(s.L, 45, '−10'); K.hwYanit(s, false); esit(s.L, 50, '+5');
// çıkış sayımı: yalnızca yanıtsız sunumdan sonra artan sunumlar
var c = K.hwBasla({ bas: 40 }); [true, false, true, false, true].forEach(function (y) { K.hwYanit(c, y); });
// 40 y → 30 n → 35 y(çıkış) → 25 n → 30 y(çıkış, 30'da 1 çıkış) ... henüz eşik yok
dogru(!c.bitti, 'tek çıkış yanıtı eşik için yetmez');
// tutarsız dinleyici: sınırda %50, en çok sunum sınırına takılınca güvensiz
var r = 0, tohum = 7; function rnd() { tohum = (tohum * 16807) % 2147483647; return tohum / 2147483647; }
var g = calistir(null, 40, function (L) { return L >= 50 ? true : L >= 35 ? rnd() < 0.5 : false; });
dogru(g.bitti, 'tutarsız dinleyicide test biter');
dogru(g.esik == null || (g.esik >= 35 && g.esik <= 50), 'tutarsız dinleyicide eşik sınır bölgesinde: ' + g.esik);
dogru(g.sunumlar.length <= K.EN_COK_SUNUM, 'en çok sunum');
// yanlış pozitif dinleyici (her zaman basar): taban
var hep = calistir(-100); esit(hep.esik, 0, 'her zaman basan → taban'); dogru(hep.alt, 'her zaman basan → alt');

// sıra
var t = K.sira({ ilk: 'sag' });
esit(t.map(function (o) { return (o.tekrar ? 'r' : '') + o.kulak[1] + o.f; }), ['a1000', 'a2000', 'a4000', 'a8000', 'ra1000', 'a500', 'a250', 'o1000', 'o2000', 'o4000', 'o8000', 'o500', 'o250'], 'tam sıra (sağdan)');
var k = K.sira({ ilk: 'sol', kisa: true });
esit(k.map(function (o) { return (o.tekrar ? 'r' : '') + o.kulak[1] + o.f; }), ['o1000', 'o2000', 'o4000', 'ro1000', 'o500', 'a1000', 'a2000', 'a4000', 'a500'], 'kısa sıra (soldan)');

// düzey → genlik
esit(K.sesGucu(100), 1, '100 göreli = 0 dBFS');
esit(+K.sesGucu(80).toFixed(6), 0.1, '80 göreli = −20 dBFS');

// farklar ve kulak farkı
var son = { sag: { 1000: { esik: 30 }, 2000: { esik: 40 }, 4000: { nr: true } }, sol: { 1000: { esik: 20 }, 2000: { esik: 25, alt: false } } };
var ref = { sag: { 1000: { esik: 20 }, 2000: { esik: 20 } }, sol: { 1000: { esik: 15 } } };
var d0 = K.farklar(son, null); esit(d0.sag[1000].goreli, 30, 'göreli'); esit(d0.sag[4000].nr, true, 'nr');
esit(K.kulakFarki(d0, false), { 1000: 10, 2000: 15 }, 'kulak farkı göreli');
var d1 = K.farklar(son, ref); esit(d1.sag[1000].fark, 10, 'referans farkı'); esit(d1.sol[2000].fark, null, 'referans yoksa fark yok');
esit(K.kulakFarki(d1, true), { 1000: 5 }, 'kulak farkı referansla');

console.log(gecti + '/' + (gecti + kaldi) + ' geçti');
if (kaldi) process.exit(1);
