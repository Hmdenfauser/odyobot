// Ses laboratuvarı → Timpanometri animasyonunun hesapları: node testler/timpan-anim-test.js
global.window = {};
require('../seslab/seslab-veri.js');
var T = window.SESLAB_VERI.timpan, H = require('../seslab/timpan.js'), O = require('../odyo-hesap.js');
var gecti = 0, kaldi = 0;
function ok(k, ad) { if (k) gecti++; else { kaldi++; console.log('KALDI:', ad); } }
function yakin(a, b, e) { return Math.abs(a - b) <= (e || 1e-9); }

// 1) Her örnek, Vakalarım'daki kurala göre kendi tipine düşer
T.tipler.forEach(function (o) { ok(H.tipBul(H.parametre(o), O) === o.id, 'örnek tip ' + o.id + ' → ' + H.tipBul(H.parametre(o), O)); });
// 2) Eğri: tepede sk, tepe ± genis/2'de yarısı; tepe yoksa düz
T.tipler.forEach(function (o) {
  var p = H.parametre(o);
  if (p.tepe == null) { ok(H.egri(p, 200) === H.egri(p, -400), 'B düz'); return; }
  ok(yakin(H.egri(p, p.tepe), p.sk), o.id + ' tepe değeri');
  ok(yakin(H.egri(p, p.tepe + p.genis / 2), p.sk / 2), o.id + ' yarı yükseklik +');
  ok(yakin(H.egri(p, p.tepe - p.genis / 2), p.sk / 2), o.id + ' yarı yükseklik −');
  ok(H.egri(p, 200) < 0.1 * p.sk && H.egri(p, -400) < 0.1 * p.sk, o.id + ' uçlarda küçük');
});
// 3) Otosklerozda (As) genişlik A'dan dar (ders notu: daralır)
ok(+T.tipler[1].genis < +T.tipler[0].genis, 'As daha dar');
// 4) Tarama +200 → −400
ok(H.basinc(0) === 200 && H.basinc(1) === -400 && H.basinc(0.5) === -100, 'tarama');
// 5) B nedenleri DKK ölçütleri: perforasyon > 2,5; sıvı 1,0–1,5; buşon < 1
var bn = {}; T.bNedenler.forEach(function (o) { bn[o.id] = +o.hacim; });
ok(bn.perf > 2.5, 'perforasyon hacmi'); ok(bn.sivi >= 1 && bn.sivi <= 1.5, 'sıvı hacmi'); ok(bn.buson < 1, 'buşon hacmi');
// 6) Östaki: normal Valsalva pozitife ≥ 15–20 daPa, Toynbee negatife; disfonksiyonda hepsi aynı ve negatif alanda
var v = H.ostakiTepeler('valsalva', 'normal'); ok(v[1] - v[0] >= 20, 'Valsalva pozitife');
var t = H.ostakiTepeler('toynbee', 'normal'); ok(t[1] < t[0], 'Toynbee negatife');
var u = H.ostakiTepeler('uclu', 'normal'); ok(u[1] > u[0] && u[2] < u[1] && u[2] < u[0], 'üçlü normal sıra');
['uclu', 'valsalva', 'toynbee'].forEach(function (k) { var b = H.ostakiTepeler(k, 'bozuk'); ok(b.every(function (x) { return x === b[0]; }) && b[0] < -100, k + ' disfonksiyon çakışır, negatif'); });
// 7) Patulöz: normalde dalgalanma yok; patulözde nefesle dalgalanır, alırken orta kulak basıncı düşer (zar içe)
var n0 = [], n1 = []; for (var i = 0; i < 40; i++) { n0.push(H.patulos('normal', i * 0.1).komp); n1.push(H.patulos('patulos', i * 0.1).komp); }
ok(Math.max.apply(null, n0) === Math.min.apply(null, n0), 'normal düz');
ok(Math.max.apply(null, n1) - Math.min.apply(null, n1) > 0.2, 'patulöz dalgalı');
ok(H.nefesFaz(H.NEFES * 0.25).al && H.patulos('patulos', H.NEFES * 0.25).orta < 0, 'inspirasyonda orta kulak negatif');
ok(!H.nefesFaz(H.NEFES * 0.75).al && H.patulos('patulos', H.NEFES * 0.75).orta > 0, 'ekspirasyonda pozitif');
console.log(gecti + ' geçti, ' + kaldi + ' kaldı'); if (kaldi) process.exit(1);
