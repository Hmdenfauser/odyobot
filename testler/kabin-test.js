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
    if (K.fonksiyonel(id)) ok(k === 'sag' ? (f <= 5 && f >= -10) : f < -10, id + ' ' + k + ' fonksiyonel: SRT SSO’dan belirgin iyi');
    else ok(f <= 5 && f >= -10, id + ' ' + k + ' SRT-SSO uyumu');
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

// --- ek tuşlar ve özel testler (2026-12-07) ---
ok(K.weberBeklenen('v1') === 'orta' && K.weberBeklenen('v5') === 'orta', 'Weber: normal ve simetrik kayıpta ortada');
ok(K.weberBeklenen('v3') === 'sol', 'Weber: sol iletim kaybında sola (hasta kulağa)');
ok(K.weberBeklenen('v2') === 'sol' && K.weberBeklenen('v7') === 'sol', 'Weber: sağ SNİK\'te sola (iyi kulağa)');
ok(K.weberYanit('v1', 1000, -10) === 'duymuyor', 'Weber: eşik altında duymaz');
ok(K.stengerBeklenen('v6') === 'poz' && K.stengerBeklenen('v2') === 'neg', 'Stenger beklenen');
var s6 = K.stengerYanit('v6', 1000, 20, 60); ok(s6.duydu && s6.kulak === 'sol' && !s6.yanit, 'Stenger: fonksiyonel vakada kötü kulakta duyar ama yanıt vermez (pozitif)');
var s2 = K.stengerYanit('v2', 1000, 70, 15); ok(s2.yanit && s2.kulak === 'sol', 'Stenger: organik kayıpta iyi kulakta duyar, yanıt verir (negatif)');
ok(K.ablbBeklenen('v3') === 'yok' && K.ablbBeklenen('v7') === 'var' && K.ablbBeklenen('v8') === 'decr', 'ABLB: iletim yok, koklear var, retrokoklear decruitment');
ok(K.ablbBeklenen('v2') === 'uyg' && K.ablbBeklenen('v4') === 'uyg' && K.ablbBeklenen('v1') === 'uyg', 'ABLB: fark 25–55 dB değilse ya da normal kulak yoksa uygulanamaz');
ok(K.ablbYanit('v7', 1000, 100, 100) === 'esit', 'ABLB: tam recruitment, 100 dB\'de gürlükler eşit');
ok(K.ablbYanit('v3', 1000, 45, 85) === 'esit', 'ABLB: iletim kaybında eşit duyuluş eşik farkı kadar uzakta (recruitment yok)');
ok(K.ablbYanit('v8', 2000, 60, 60) === 'sag', 'ABLB: decruitment, aynı düzeyde kötü kulak daha hafif');
ok(K.sisiBeklenen('v7', 'sag', 2000) === 'poz' && K.sisiBeklenen('v8', 'sol', 2000) === 'neg' && K.sisiBeklenen('v1', 'sag', 2000) === 'neg', 'SISI beklenen');
ok(K.sisiOlasilik('v1', 'sag', 1000, 25) === 0, 'SISI: normal kulak 20 dB SL\'de 1 dB artımı fark etmez');
ok(K.sisiOlasilik('v7', 'sag', 2000, 65) === 0.9, 'SISI: koklear kulakta 20 dB SL\'de %90');
ok(K.erimeBeklenen('v1', 'sag', 1000) === 'normal' && K.erimeBeklenen('v7', 'sag', 1000) === 'koklear' && K.erimeBeklenen('v8', 'sol', 1000) === 'retro', 'Ton erimesi (Carhart) beklenen');
ok(K.erimeSure('v1', 'sag', 1000, 10) === 60 && K.erimeSure('v8', 'sol', 1000, 30) < 60 && K.erimeSure('v8', 'sol', 1000, 60) === 60, 'Ton erimesi: süre');
ok(K.erimeYorum(15) === 'normal' && K.erimeYorum(20) === 'koklear' && K.erimeYorum(30) === 'retro', 'Carhart sınırları 0–15 / 15–30 / 30+');
var ara5 = K.araGerekli('v5'); ok(ara5.length === 2 && ara5.every(function (x) { return x.f === 3000; }), 'ara frekans: v5\'te 2000–4000 arası 25 dB fark → 3000 Hz');
ok(K.araGerekli('v1').length === 0, 'ara frekans: normal vakada gerekmez');
var ak = K.araKontrol('v5', { sag: { hava: { 3000: { db: 45 } } }, sol: { hava: {} } }); ok(ak[0].durum === 'dogru' && ak[1].durum === 'eksik', 'ara frekans kontrolü');
ok(K.yanlisPozitif('v5', 'sag', 4000, 'ton') > 0 && K.yanlisPozitif('v5', 'sag', 4000, 'warble') < K.yanlisPozitif('v5', 'sag', 4000, 'ton') && K.yanlisPozitif('v5', 'sag', 1000, 'ton') === 0, 'yanlış pozitif: çınlama frekansında, warble ile azalır');
ok(K.serbestAlanMarj('v2', 1000, 20) === 15, 'serbest alan: iyi kulak eşiği');
var yv = K.yanitVakasi('v5'); ok(yv.sag.hava[125] === yv.sag.hava[250] && yv.sag.hava[16000] === 75, 'genişletilmiş odyogram: 125 Hz ve yüksek frekans');
ok(K.gercekVaka('v6').sol.hava[1000] === 10 && K.yanitVakasi('v6').sol.hava[1000] === 70, 'fonksiyonel vaka: gerçek ve beyan eşikler ayrı');
ok(K.sdOlasilik('v8', { kulaklik: 'supra', kulak: 'sol', db: 95, maske: { acik: true, db: 60 } }) < K.sdOlasilik('v8', { kulaklik: 'supra', kulak: 'sol', db: 60, maske: { acik: true, db: 40 } }), 'roll-over: retrokoklear vakada yüksek şiddette SD düşer');
console.log(n - hata + '/' + n + ' geçti'); if (hata) process.exit(1);
