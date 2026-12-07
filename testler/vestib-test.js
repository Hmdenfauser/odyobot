// Vestibüler testler hesapları (seslab/vestib.js): node testler/vestib-test.js
'use strict';
var h = require('../seslab/vestib.js');
var gecti = 0, kaldi = 0;
function ok(kosul, ad) { if (kosul) gecti++; else { kaldi++; console.log('KALDI: ' + ad); } }
function yakin(a, b, e) { return Math.abs(a - b) <= (e || 0.01); }

// Jongkees (ders notu formülleri)
var j = h.jongkees({ r44: 24, l44: 22, r30: 20, l30: 21 });
ok(yakin(j.ttz, (44 - 43) * 100 / 87), 'TTZ normal örnek');
ok(yakin(j.yu, ((20 + 22) - (24 + 21)) * 100 / 87), 'YÜ normal örnek');
ok(h.yorum(j).ttz.derece === 'normal' && h.yorum(j).yu.derece === 'normal', 'normal örnek sınır içinde');
j = h.jongkees({ r44: 6, l44: 24, r30: 5, l30: 22 });
ok(j.ttz < -25 && h.yorum(j).ttz.taraf === 'sag' && h.yorum(j).ttz.derece === 'patolojik', 'sağda zayıflık');
ok(h.yorum(j).yu.derece === 'normal', 'sağ zayıflık örneğinde YÜ normal');
j = h.jongkees({ r44: 24, l44: 6, r30: 22, l30: 5 });
ok(h.yorum(j).ttz.taraf === 'sol', 'solda zayıflık');
// sınırda: %22
j = h.jongkees({ r44: 30.5, l44: 19.5, r30: 30.5, l30: 19.5 });
ok(yakin(j.ttz, 22) && h.yorum(j).ttz.derece === 'sinirda', 'TTZ %22 sınırda');
// yön üstünlüğü: sola vuran (R30, L44) baskın
j = h.jongkees({ r44: 10, l44: 30, r30: 30, l30: 10 });
ok(yakin(j.ttz, 0) && j.yu > 30 && h.yorum(j).yu.yon === 'sol' && h.yorum(j).yu.derece === 'patolojik', 'sola yön üstünlüğü');
j = h.jongkees({ r44: 30, l44: 10, r30: 10, l30: 30 });
ok(h.yorum(j).yu.yon === 'sag', 'sağa yön üstünlüğü');
// iki taraflı zayıflık ve hiperaktif
j = h.jongkees({ r44: 5, l44: 4, r30: 3, l30: 4 });
ok(h.yorum(j).iki && h.yorum(j).ttz.derece === 'normal', 'iki taraflı zayıflık (≤8) yüzdeyle yorumlanmaz');
ok(!h.yorum(h.jongkees({ r44: 9, l44: 4, r30: 3, l30: 4 })).iki, 'biri 8 üstündeyse iki taraflı değil');
ok(h.yorum(h.jongkees({ r44: 85, l44: 60, r30: 40, l30: 40 })).hiper, 'sıcak > 80 hiperaktif');
ok(h.yorum(h.jongkees({ r44: 40, l44: 40, r30: 55, l30: 40 })).hiper, 'soğuk > 50 hiperaktif');
ok(!h.yorum(h.jongkees({ r44: 80, l44: 40, r30: 50, l30: 40 })).hiper, 'tam sınırda hiperaktif değil');
// eksik / virgüllü giriş
ok(h.jongkees({ r44: '', l44: 1, r30: 1, l30: 1 }) === null, 'eksik değer');
ok(h.jongkees({ r44: '12,5', l44: '12,5', r30: 10, l30: 10 }).ttz === 0, 'virgüllü değer');
ok(h.jongkees({ r44: 0, l44: 0, r30: 0, l30: 0 }).ttz === 0, 'hepsi sıfır bölme hatası vermez');

// COWS: soğuk karşı, sıcak aynı; sıcak ampullopetal
ok(h.uyaran('r44').hizli === 'sag' && h.uyaran('r44').akim === 'petal', 'sağ sıcak → sağa vurur, ampullopetal');
ok(h.uyaran('r30').hizli === 'sol' && h.uyaran('r30').akim === 'fugal', 'sağ soğuk → sola vurur, ampullofugal');
ok(h.uyaran('l44').hizli === 'sol' && h.uyaran('l30').hizli === 'sag', 'sol sıcak sola, sol soğuk sağa');
// YÜ işareti COWS ile tutarlı: R30 ve L44 sola vurur
['r30', 'l44'].forEach(function (k) { ok(h.uyaran(k).hizli === 'sol', k + ' sola vurur (YÜ payında)'); });

// kalorik zarf: tepe 60–70 sn penceresinde, 200 sn'de sönmüş
var enY = 0, enT = 0; for (var t = 0; t <= 200; t++) { var z = h.zarf(t); if (z > enY) { enY = z; enT = t; } }
ok(enT >= h.KAL_TEPE[0] && enT <= h.KAL_TEPE[1] && yakin(enY, 1, 0.001), 'zarfın tepesi en şiddetli 10 sn içinde');
ok(h.zarf(5) === 0 && h.zarf(200) < 0.25, 'zarf başta sıfır, sonda düşük');

// vHIT
var pn = h.vhitPlan('sag', 'normal'), pg = h.vhitPlan('sag', 'gizli'), pa = h.vhitPlan('sag', 'acik'), ps = h.vhitPlan('sol', 'gizli');
ok(pn.g > 0.8 && !pn.sakkad, 'normalde kazanç > 0,80, sakkad yok');
ok(pg.g < 0.76 && pg.sakkad.t0 + pg.sakkad.sure <= h.ITME_SURE, 'gizli sakkad baş hareketi bitmeden biter');
ok(pa.sakkad.t0 > h.ITME_SURE, 'açık sakkad baş durduktan sonra başlar');
ok(ps.g > 0.8 && !ps.sakkad, 'sola itme (sağlam taraf) normal');
ok(yakin(h.bas(h.ITME_SURE), h.ITME) && h.bas(0) === 0, 'baş 150 ms içinde 15°');
var tepeHiz = 0; for (var m = 0; m <= 150; m++) tepeHiz = Math.max(tepeHiz, h.hiz(h.bas, m));
ok(tepeHiz > 70, 'baş hızı geçerli itme için 70°/sn üstü (' + Math.round(tepeHiz) + ')');
ok(yakin(h.goz(400, pg), -h.bas(400), 0.01) && yakin(h.goz(400, pa), -h.bas(400), 0.01), 'sakkaddan sonra bakış hedefte');
ok(yakin(h.goz(100, pn), -0.97 * h.bas(100)), 'göz başın tersine döner');
ok(yakin(h.asimetri(0.35, 0.95), 46.15, 0.05), 'kazanç asimetrisi');

// VEMP
ok(h.vempEsik('normal', 'sag') === 90 && h.vempEsik('sscd', 'sag') === 70 && h.vempEsik('sscd', 'sol') === 90, 'eşikler (SSCD düşük)');
ok(h.vempEsik('yok', 'sag') === null && h.vempGenlik('c', 'yok', 'sag', 105) === 0, 'sağda yanıt yok');
ok(h.vempGenlik('c', 'normal', 'sag', 105) >= 40, 'cVEMP genliği ≥ 40 µV (105 dB)');
ok(h.vempGenlik('c', 'normal', 'sag', 85) === 0 && h.vempGenlik('c', 'normal', 'sag', 95) > 0, '85 dB altı eşik, 95 dB yanıt');
ok(h.vempGenlik('c', 'sscd', 'sag', 75) > 0 && h.vempGenlik('c', 'sscd', 'sol', 75) === 0, 'SSCD tarafında 75 dB yanıt');
ok(yakin(h.VEMP.o.gen.sag + h.VEMP.o.gen.sol, 6.8, 0.01), 'oVEMP genliği ~3,4 µV');
var a = h.asimetri(h.vempGenlik('c', 'normal', 'sag', 105), h.vempGenlik('c', 'normal', 'sol', 105));
ok(a >= 0 && a < 23, 'normal örnekte asimetri sınır içinde (%' + a.toFixed(1) + ')');
ok(h.asimetri(100, 0) === 100 && h.asimetri(0, 0) === 0, 'asimetri uç değerler');
ok(h.dalga('c', 14.7) > 0 && h.dalga('c', 22.5) < 0, 'cVEMP: P13 pozitif, N23 negatif');
ok(h.dalga('o', 9.6) < 0 && h.dalga('o', 14.9) > 0, 'oVEMP: N1 negatif, P1 pozitif');

console.log(gecti + ' geçti, ' + kaldi + ' kaldı');
if (kaldi) process.exit(1);
