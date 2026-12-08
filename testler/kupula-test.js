/* Kanalolitiazis/kupulolitiazis animasyonu hesap testi. Çalıştır: node testler/kupula-test.js */
'use strict';
var K = require('../seslab/kupula.js'), g = 0, k = 0;
function ok(c, ad) { if (c) g++; else { k++; console.log('KALDI: ' + ad); } }
ok(K.nKanal(K.LATENS - 0.5, 0) === 0, 'kanal: latens içinde nistagmus yok');
ok(K.nKanal(K.LATENS + 3, 0) > 0.5, 'kanal: latenstan sonra başlar');
ok(K.nKanal(59, 0) === 0 && K.KANAL_SON[0] < 60, 'kanal: 1 dakikadan önce söner');
ok(K.nKupula(0.5) > 0.5, 'kupula: latens yok');
ok(K.nKupula(80) > 0.8, 'kupula: 60 sn sonra da sürer');
var p1 = 0, p2 = 0; for (var s = 0; s < 90; s += 0.5) { p1 = Math.max(p1, K.nKanal(s, 0)); p2 = Math.max(p2, K.nKanal(s, 1)); }
ok(p2 < p1 * 0.6 && K.KANAL_SON[1] < K.KANAL_SON[0], 'kanal: 2. denemede yorulma (daha zayıf, daha kısa)');
ok(K.ilerleme(0, 0) === 0 && K.ilerleme(K.KANAL_SON[0] + 1, 0) > 0.999, 'kristaller nistagmus bitince yerine oturur');
var onceki = -1, sira = [];
for (var t = 0; t < K.TOPLAM; t += 0.05) { var z = K.zamanDurumu(t); if (z.adim !== onceki) { sira.push(z.adim); onceki = z.adim; } ok(z.nK >= 0 && z.nK <= 1 && z.nC >= 0 && z.nC <= 1, 'şiddet 0..1'); }
ok(sira.join(',') === '1,2,3,4,5,6', 'adım sırası ' + sira.join(','));
for (var n = 1; n <= 6; n++) ok(K.zamanDurumu(K.adimBaslangic(n) + 0.02).adim === n, 'adım başlangıcı ' + n);
console.log(g + ' geçti, ' + k + ' kaldı'); process.exit(k ? 1 : 0);
