// Sanal kabin (seslab/kabin.js) konuşma hesapları: node testler/kabin-test.js
var K = require('../seslab/kabin.js'), S = require('../seslab/sanal.js');
var n = 0, hata = 0;
function ok(k, ad) { n++; if (!k) { hata++; console.log('HATA:', ad); } }
function yakin(a, b, t) { return Math.abs(a - b) <= t; }
var g1 = K.konusmaGercek('v1'), g2 = K.konusmaGercek('v2'), g3 = K.konusmaGercek('v3');
ok(g1.sag.srt === 5 && g1.sol.srt === 5, 'v1 SRT = SSO (5)');
ok(g2.sag.srt === 80 && g2.sol.srt === 10, 'v2 SRT sağ 80, sol 10');
// SRT–SSO uyumu (ders notu: +5 / −10 dB)
Object.keys(S.VAKALAR).forEach(function (id) {
  var g = K.konusmaGercek(id);
  ['sag', 'sol'].forEach(function (k) {
    var h = S.VAKALAR[id][k].hava, sso = (h[500] + h[1000] + h[2000]) / 3, f = g[k].srt - sso;
    ok(f <= 5 && f >= -10, id + ' ' + k + ' SRT-SSO uyumu');
    ok(g[k].mcl > g[k].srt && g[k].ucl > g[k].mcl, id + ' ' + k + ' SRT < MCL < UCL');
    ok(g[k].sd % 4 === 0 && g[k].sd <= 100, id + ' ' + k + ' SD 25 kelimeyle elde edilebilir');
  });
});
ok(K.VAKA_EK.v1.sag.mcl >= 40 && K.VAKA_EK.v1.sag.mcl <= 60 && K.VAKA_EK.v1.sag.ucl >= 100 && K.VAKA_EK.v1.sag.ucl <= 110 && K.VAKA_EK.v1.sag.sd >= 90, 'v1 normal değerler ders notundaki aralıkta');
ok(yakin(K.srtOlasilik(0), 0.5, 1e-9), 'SRT: marj 0 → %50');
ok(K.srtOlasilik(10) > 0.95 && K.srtOlasilik(-10) < 0.05, 'SRT eğrisi');
// v2: sağ kötü kulak maskesiz 65 dB'de karşıya geçer (gölge), yeterli maskeyle geçmez
var m0 = K.konusmaMarj('v2', { kulaklik: 'supra', kulak: 'sag', db: 65, maske: { acik: false, db: 0 } });
ok(m0.kk > 0 && m0.tk < 0, 'v2 sağ 65 dB maskesiz: karşı kulak duyar');
var m1 = K.konusmaMarj('v2', { kulaklik: 'supra', kulak: 'sag', db: 65, maske: { acik: true, db: 60 } });
ok(m1.marj < -5, 'v2 sağ 65 dB, solda 60 dB maske: duyulmaz');
var m2 = K.konusmaMarj('v2', { kulaklik: 'supra', kulak: 'sag', db: 90, maske: { acik: true, db: 60 } });
ok(m2.tk > 0, 'v2 sağ 90 dB maskeli: test kulağı duyar');
ok(K.sdOlasilik('v1', { kulaklik: 'supra', kulak: 'sag', db: 50, maske: { acik: false, db: 0 } }) > 0.95, 'v1 MCL\'de SD yüksek');
ok(K.sdOlasilik('v2', { kulaklik: 'supra', kulak: 'sag', db: 100, maske: { acik: true, db: 70 } }) < 0.4, 'v2 sağ SD düşük (en çok %40)');
ok(K.yukseklik('v1', 'sag', 50) === 'rahat' && K.yukseklik('v1', 'sag', 105) === 'rahatsiz' && K.yukseklik('v1', 'sag', 0) === 'duymuyor', 'ses yüksekliği kategorileri');
ok(K.yukseklik('v3', 'sol', 120) !== 'rahatsiz', 'v3 sol UCL cihaz sınırının üstünde');
ok(K.gurultuRahatsiz('v1', 'sag', 105) && !K.gurultuRahatsiz('v1', 'sag', 80), 'maske gürültüsü karşı kulağın UCL\'sinde rahatsız eder');
var tam = {}; ['sag', 'sol'].forEach(function (k) { tam[k] = { srt: g3[k].srt, sds: g3[k].sd, mcl: g3[k].mcl, ucl: Math.min(g3[k].ucl, 120) }; });
var kk = K.konusmaKontrol('v3', tam); ok(kk.dogru === 8 && kk.toplam === 8, 'doğru konuşma değerleri 8/8 (UCL > 120 → 120 kabul)');
var bos = K.konusmaKontrol('v3', { sag: {}, sol: {} }); ok(bos.dogru === 0 && bos.liste.every(function (x) { return x.durum === 'eksik'; }), 'ölçülmeyenler eksik');
var yan = K.konusmaKontrol('v1', { sag: { srt: 30 }, sol: {} }); ok(yan.liste[0].durum === 'yanlis', 'SRT 25 dB sapma yanlış');
ok(K.olculenSso({ sag: { hava: { 500: { db: 40 }, 1000: { db: 50 }, 2000: { db: 60 } } } }, 'sag') === 50 && K.olculenSso({ sag: { hava: { 500: { db: 40 } } } }, 'sag') === null, 'ölçülen SSO');
console.log(n - hata + '/' + n + ' geçti'); if (hata) process.exit(1);
