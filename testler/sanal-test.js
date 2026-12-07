// Sanal hasta hesapları (seslab/sanal.js): node testler/sanal-test.js
'use strict';
var h = require('../seslab/sanal.js');
var gecti = 0, kaldi = 0;
function ok(k, ad) { if (k) gecti++; else { kaldi++; console.log('KALDI: ' + ad); } }
var V = h.VAKALAR;
function d(o) { return Object.assign({ kulaklik: 'supra', kulak: 'sag', yol: 'hava', f: 1000, db: 30, maske: null }, o); }

// yanıt modeli: eşikte çoğunlukla, 5 dB üstünde her zaman, 10 dB altında hiç
ok(h.olasilik(h.marj(V.v1, d({ db: 5 })).marj) === 0.8, 'normal: eşikte %80');
ok(h.olasilik(h.marj(V.v1, d({ db: 10 })).marj) === 1, 'normal: 5 dB üstünde her zaman');
ok(h.olasilik(h.marj(V.v1, d({ db: -5 })).marj) === 0, 'normal: 10 dB altında yanıt yok');
// gölge eğri: v2 sağ 1000 Hz hava 80 dB; sol kemik 5 + KAA 40 → 45 dB'de karşı kulak duyar
ok(h.gorunur(V.v2, 'supra', 'sag', 'hava', 1000).db === 45, 'v2 supra: sağ maskesiz görünür eşik 45 (gölge)');
ok(h.gorunur(V.v2, 'insert', 'sag', 'hava', 1000).db === 80, 'v2 insert 1000 Hz: KAA 75 → gerçek 80 görünür');
ok(h.gorunur(V.v2, 'insert', 'sag', 'hava', 2000).db === 60, 'v2 insert 2000 Hz: KAA 50 → 60 gölge');
ok(h.gorunur(V.v2, 'supra', 'sag', 'kemik', 1000).db === 5, 'v2: sağ maskesiz kemik sol kemiği ölçer');
// maskeleme ile gerçek eşik: sol kulağa 60 dB EM; sağ hava 80'de duyulur, 70'te duyulmaz
var m = { acik: true, db: 60 };
ok(h.marj(V.v2, d({ db: 80, maske: m })).marj >= 0, 'v2 maskeli: 80 dB duyulur');
ok(h.marj(V.v2, d({ db: 70, maske: m })).marj < 0, 'v2 maskeli: 70 dB duyulmaz');
// aşırı maskeleme: v3 sol kemik ölçerken sağa çok yüksek gürültü → sol kemik eşiği yükselir
var tk = function (M) { for (var L = -10; L <= 70; L += 5) if (h.marj(V.v3, d({ kulak: 'sol', yol: 'kemik', db: L, maske: { acik: true, db: M } })).marj >= 0) return L; return null; };
ok(tk(30) === 5, 'v3 sol kemik yeterli maskeyle 5 dB');
ok(tk(70) > 5, 'v3 aşırı maskelemede eşik yükselir (' + tk(70) + ')');
ok(h.gorunur(V.v3, 'supra', 'sol', 'kemik', 1000).db === 0, 'v3 sol maskesiz kemik sağ kemiği (0) ölçer');
// maskeleme gereken noktalar (Katz)
var g1 = h.gerekenler(V.v1, 'supra'); ok(Object.keys(g1).length === 0, 'v1 maskeleme gerekmez');
var g5 = h.gerekenler(V.v5, 'supra'); ok(Object.keys(g5).length === 0, 'v5 maskeleme gerekmez');
var g2 = h.gerekenler(V.v2, 'supra');
ok(g2['sag.hava.1000'] && g2['sag.kemik.1000'] && !g2['sol.hava.1000'], 'v2: sağ hava ve kemik maskeli');
var g3 = h.gerekenler(V.v3, 'supra');
ok(g3['sol.kemik.500'] && g3['sol.hava.500'] && !g3['sol.hava.2000'] && !Object.keys(g3).some(function (x) { return x.indexOf('sag') === 0; }), 'v3: sol kemik + farkı ≥ 40 dB olan sol hava maskeli, sağ hiç');
var g4 = h.gerekenler(V.v4, 'supra');
ok(g4['sag.kemik.1000'] && g4['sol.kemik.1000'], 'v4: iki kemik maskeli');
// kontrol
var ger = h.gercek(V.v2, 'supra');
var k = h.kontrol(V.v2, 'supra', ger);
ok(k.dogru === k.toplam && k.toplam === 22, 'gerçek odyogram tam puan');
ok(ger.sag.kemik[2000].nr && ger.sag.kemik[2000].db === 70, 'v2 sağ kemik 2000 cihaz sınırında NR');
var y = JSON.parse(JSON.stringify(ger)); y.sag.hava[1000] = { db: 45, maskeli: false };
var r = h.kontrol(V.v2, 'supra', y).liste.filter(function (s) { return s.kulak === 'sag' && s.yol === 'hava' && s.f === 1000; })[0];
ok(r.durum === 'yanlis' && r.neden.indexOf('esik') >= 0 && r.neden.indexOf('maske') >= 0, 'gölge eğri işaretlenirse yanlış (eşik + maske)');
y = JSON.parse(JSON.stringify(ger)); y.sol.hava[1000] = { db: 10, maskeli: true };
r = h.kontrol(V.v2, 'supra', y).liste.filter(function (s) { return s.kulak === 'sol' && s.yol === 'hava' && s.f === 1000; })[0];
ok(r.durum === 'dogru' && r.fazla, 'gereksiz maskeleme yanlış sayılmaz, not düşülür');
ok(h.kontrol(V.v1, 'supra', {}).liste.every(function (s) { return s.durum === 'eksik'; }), 'boş işaret eksik');
// Hughson-Westlake önerisi
ok(h.hwOneri([]).tur === 'ilk', 'ilk ton');
ok(h.hwOneri([{ db: 30, maske: null, yanit: true }]).tur === 'azalt', 'yanıt → azalt');
ok(h.hwOneri([{ db: 30, maske: null, yanit: false }]).tur === 'artir', 'yanıt yok → artır');
var s = [[30, 1], [20, 0], [25, 1], [15, 0], [20, 0], [25, 1]].map(function (x) { return { db: x[0], maske: null, yanit: !!x[1] }; });
var o = h.hwOneri(s); ok(o.tur === 'esik' && o.db === 25, 'çıkışta 25 dB iki kez → eşik 25');
s = [[30, 1], [20, 0], [25, 1], [15, 0], [20, 1], [10, 0], [15, 0], [20, 1]].map(function (x) { return { db: x[0], maske: null, yanit: !!x[1] }; });
o = h.hwOneri(s); ok(o.tur === 'esik' && o.db === 20, 'en düşük aday seçilir (20)');
s = [[30, 1], [20, 0], [25, 1], { db: 25, maske: 40, yanit: true }].map(function (x) { return Array.isArray(x) ? { db: x[0], maske: null, yanit: !!x[1] } : x; });
ok(h.hwOneri(s).tur === 'azalt', 'maske değişince sayım sıfırlanır');
// rastgele aynı tohumla aynı dizi
var a = h.rastgele(5), b = h.rastgele(5); ok(a() === b() && a() === b(), 'tohumlu rastgele');
console.log(gecti + ' geçti, ' + kaldi + ' kaldı'); if (kaldi) process.exit(1);
