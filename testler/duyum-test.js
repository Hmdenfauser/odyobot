// Hasta nasıl duyar? (seslab/duyum.js) hesap testleri: node testler/duyum-test.js
'use strict';
var D = require('../seslab/duyum.js');
var gecen = 0, kalan = 0;
function dene(ad, kosul) { if (kosul) { gecen++; } else { kalan++; console.log('KALDI: ' + ad); } }
function db(a, b) { return 20 * Math.log10(D.rms(a) / D.rms(b)); }
var fs = 22050;
function ton(f, sn, gen) { var n = Math.round(sn * fs), y = new Float32Array(n); for (var i = 0; i < n; i++) y[i] = gen * Math.sin(2 * Math.PI * f * i / fs); return y; }
function topla(a, b) { var y = new Float32Array(a.length); for (var i = 0; i < a.length; i++) y[i] = a[i] + b[i]; return y; }

// Greenwood sınırları: artan, uçlar doğru
var s = D.sinirlar(8, 200, 7000);
dene('sınır sayısı', s.length === 9);
dene('sınırlar artan', s.every(function (v, i) { return i === 0 || v > s[i - 1]; }));
dene('uçlar', Math.abs(s[0] - 200) < 0.5 && Math.abs(s[8] - 7000) < 1);

// Odyogram ara değeri
var od = D.ODYOGRAM.orta;
dene('eşik tam frekansta', D.esik(od, 1000) === 45);
dene('eşik arada (1414 Hz ≈ 50)', Math.abs(D.esik(od, Math.SQRT2 * 1000) - 50) < 0.01);
dene('eşik uçta sabit', D.esik(od, 100) === 30 && D.esik(od, 12000) === 65);

// Rekrütman: T = 0 değişmez; eşik altı sessiz; UCL korunur
dene('algı T=0 kimlik', D.algi(65, 0) === 65);
dene('algı eşik altı 0', D.algi(40, 45) === 0);
dene('algı UCL korunur', Math.abs(D.algi(D.UCL, 60) - D.UCL) < 1e-9);
// Cihaz: T = 0 kazanç yok; kazanç ≤ üst sınır; sessiz seslere daha çok kazanç (WDRC)
dene('cihaz T=0 kazanç 0', D.cihazKazanc(65, 0) === 0);
dene('cihaz kazanç sınırı', D.cihazKazanc(30, 85) <= D.MAKS_KAZANC);
dene('WDRC: sessize daha çok', D.cihazKazanc(45, 50) > D.cihazKazanc(80, 50));

// Otitis media: tam 30 dB kısılma, biçim aynı
var x = topla(ton(500, 0.5, 0.1), ton(3000, 0.5, 0.05));
dene('OM 30 dB', Math.abs(db(D.isle(x, fs, 'om', { i: 1 }), x) + 30) < 0.01);
dene('OM 20/40 dB', Math.abs(db(D.isle(x, fs, 'om', { i: 0 }), x) + 20) < 0.01 && Math.abs(db(D.isle(x, fs, 'om', { i: 2 }), x) + 40) < 0.01);

// Sensörinöral: tiz ton pes tondan çok kısılır; cihaz açıkken tiz ton daha duyulur
var pes = ton(300, 0.6, 0.1), tiz = ton(4000, 0.6, 0.1);
var pesK = db(D.isle(pes, fs, 'ic', { i: 1 }), pes), tizK = db(D.isle(tiz, fs, 'ic', { i: 1 }), tiz);
dene('SNİK: tiz daha çok kısılır', tizK < pesK - 5);
var tizC = db(D.isle(tiz, fs, 'ic', { i: 1, cihaz: true }), tiz);
dene('cihaz tizi yükseltir', tizC > tizK + 10);
dene('ileri kayıp hafiften kötü', db(D.isle(tiz, fs, 'ic', { i: 2 }), tiz) < db(D.isle(tiz, fs, 'ic', { i: 0 }), tiz));

// Vokoder: RMS korunur, belirlenimci, ince yapı bozulur (tonun yerinde gürültü)
var k1 = D.isle(x, fs, 'ki', { i: 1 }), k2 = D.isle(x, fs, 'ki', { i: 1 });
dene('KI RMS korunur', Math.abs(db(k1, x)) < 0.01);
dene('KI belirlenimci', k1.every(function (v, i) { return v === k2[i]; }));
var fark = 0; for (var i = 0; i < x.length; i++) fark += Math.abs(k1[i] - x[i]);
dene('KI sesi değiştirir', fark / x.length > 0.01);
dene('KI ton taşıyıcı RMS', Math.abs(db(D.isle(x, fs, 'ki', { i: 3, ton: true }), x)) < 0.01);

// Nöropati: RMS korunur, belirlenimci, ses değişir
var a1 = D.isle(x, fs, 'an', { i: 2 }), a2 = D.isle(x, fs, 'an', { i: 2 });
dene('AN RMS korunur', Math.abs(db(a1, x)) < 0.01);
dene('AN belirlenimci', a1.every(function (v, i) { return v === a2[i]; }));
var f2 = 0; for (i = 0; i < x.length; i++) f2 += Math.abs(a1[i] - x[i]);
dene('AN sesi değiştirir', f2 / x.length > 0.005);
// Zarf bulanıklaşması: kesik kesik (5 Hz açılıp kapanan) tonun boşlukları dolar
var kes = ton(1000, 1, 0.1); for (i = 0; i < kes.length; i++) if (Math.floor(i / fs * 10) % 2) kes[i] = 0;
function bosluk(y) { var t = 0, n = 0; for (var j = 0; j < y.length; j++) if (Math.floor(j / fs * 10) % 2 && j > fs * 0.2) { t += y[j] * y[j]; n++; } return Math.sqrt(t / n); }
dene('AN ağır boşlukları doldurur', bosluk(D.isle(kes, fs, 'an', { i: 2 })) > bosluk(D.isle(kes, fs, 'an', { i: 0 })));

// Melodi ve spektrogram
var m = D.melodi(fs);
dene('melodi uzunluğu ≈7 sn', m.length > fs * 6 && m.length < fs * 8);
dene('melodi taşmaz', m.every(function (v) { return Math.abs(v) < 1; }));
var sp = D.spektrogram(ton(1000, 0.5, 0.1), fs, 20, 8000), enb = 0, best = -1e9;
for (var k = 0; k < sp.sat; k++) if (sp.db[k * sp.sut + 10] > best) { best = sp.db[k * sp.sut + 10]; enb = k; }
dene('spektrogram 1 kHz tepesi', Math.abs(enb * fs / 512 - 1000) < fs / 512);

console.log(gecen + ' geçti, ' + kalan + ' kaldı');
process.exit(kalan ? 1 : 0);
