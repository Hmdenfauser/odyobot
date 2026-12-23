/* Alıştırmalar ve araçlar: hesap testleri. Çalıştır: node testler/alistirma-test.js */
'use strict';
var A = require('../alistirma/alistirma-hesap.js');
var OH = require('../odyo-hesap.js');
var MK = require('../maskeleme-kural.js');
var gecti = 0, kaldi = 0;
function ok(k, ad) { if (k) gecti++; else { kaldi++; console.log('KALDI: ' + ad); } }

// ---------- SD ----------
var s = A.sdHesap(['d', 'd', 'a', 'c'], 25);
ok(s.verilen === 4 && s.dogru === 2 && s.anlasilmadi === 1 && s.cevapYok === 1, 'SD sayım');
ok(s.yuzde === 50 && !s.bitti, 'SD anlık yüzde');
var tam = []; for (var i = 0; i < 25; i++) tam.push(i < 22 ? 'd' : 'c');
s = A.sdHesap(tam, 25); ok(s.bitti && s.sonYuzde === 88 && s.yuzde === 88, 'SD 22/25 = %88');
ok(A.sdHesap([], 25).yuzde === null, 'SD boş');

// ---------- SRT ----------
var r = A.srtHesap([{ db: 40, yanitlar: ['d', 'd', 'd', 'd'] }, { db: 30, yanitlar: ['d', 'd', 'a', 'c'] }, { db: 20, yanitlar: ['d', 'a', 'c', 'c'] }, { db: 25, yanitlar: ['d', 'd', 'd', 'a'] }], 4);
ok(r.srt === 25, 'SRT en düşük ≥%50 düzey (25)');
ok(r.sonYari === 30, 'Rapor tam %50 düzeyini seçer, %75 sayılmaz');
ok(A.sonYari([[20,2,4],[35,2,4],[15,1,2],[25,3,4]]) === 35, 'Son tamamlanan %50, yarım ve yüksek skordan önce');
ok(A.sonYari([[20,2,4],[0,2,4]]) === 0, 'Sıfır dB geçerli');
ok(A.sonYari([[10,1,2]],4) === null && A.sonYari([[10,3,4]]) === null, 'Yarım veya tam %50 olmayan ölçüm raporlanmaz');
r = A.srtHesap([{ db: 20, yanitlar: ['d', 'd'] }], 4); ok(r.srt === null, 'SRT: 4 kelimeden az düzey sayılmaz');
ok(A.srtOneri(40, ['d', 'd', 'a', 'c']).db === 30, 'öneri: yarısı doğru → −10');
ok(A.srtOneri(40, ['d', 'a', 'c', 'c']).db === 45, 'öneri: yarıdan az → +5');
ok(A.srtUyum(25, 30).uyumlu && A.srtUyum(35, 30).uyumlu && !A.srtUyum(36, 30).uyumlu && !A.srtUyum(19, 30).uyumlu && A.srtUyum(20, 30).uyumlu, 'SRT-SSO uyumu +5/−10');

// ---------- ABR ----------
var tur = {};
for (var t = 1; t <= 200; t++) {
  var v = A.abrVaka(t); tur[v.id] = 1;
  var iz = [A.abrIz(v, 0), A.abrIz(v, 1)];
  ['I', 'III', 'V'].forEach(function (d) {
    if (v[d] == null) return;
    var tp = A.abrTepeBul(iz, v[d] + 0.15);
    ok(Math.abs(tp - v[d]) <= A.ABR_TOLERANS, 'ABR tepe bulma ' + v.id + ' ' + d + ' (' + tp + ' / ' + v[d] + ')');
  });
  var k = A.abrKontrol(v, { I: v.I == null ? 'yok' : v.I + 0.1, III: v.III, V: v.V - 0.15 });
  ok(k.I.dogru && k.III.dogru && k.V.dogru, 'ABR kontrol doğru işaret ' + v.id);
  ok(!A.abrKontrol(v, { I: 'yok', III: v.III + 0.5, V: v.V }).III.dogru, 'ABR kontrol uzak işaret yanlış');
}
ok(Object.keys(tur).length === 4, 'dört senaryo da üretiliyor');
var S = A.ABR_SENARYO;
ok(S.normal.I >= 1.5 && S.normal.I <= 2 && Math.abs((S.normal.V - S.normal.I) - 4) <= 0.2, 'normal: I 1,5–2, I–V ≈4');
ok(Math.abs((S.iletim.V - S.iletim.I) - (S.normal.V - S.normal.I)) < 0.01 && S.iletim.I > 2, 'iletim: eşit gecikme');
ok(S.retro.V - S.retro.I > 4.2 && S.retro.V - S.retro.karsiV > 0.2, 'retro: I–V > 4,2, kulaklar arası > 0,2');
ok(S.koklear.I === null && S.koklear.V > S.normal.V, 'koklear: I yok, V gecikmiş');
var ara = A.abrAraSureler({ I: 1.6, III: 3.7, V: 5.6 }); ok(ara['I–V'] === 4 && ara['I–III'] === 2.1, 'ara süreler');

// ---------- Odyogram ----------
var tipSay = {}, derSay = {}, maskVar = 0;
for (t = 1; t <= 150; t++) {
  var o = A.odyogramUret(OH, MK, 'tip', t);
  ok(!!o, 'odyogram üretildi ' + t);
  if (!o) continue;
  ['sag', 'sol'].forEach(function (k) {
    tipSay[o.cevap[k].tip] = 1; derSay[o.cevap[k].derece] = 1;
    var e = OH.degerlendir({ hava: o.v.esik[k].hava, kemik: o.v.esik[k].kemik }, 4);
    ok(e.tip.kod === o.cevap[k].tip && e.derece.ad === o.cevap[k].derece, 'çizilen odyogram cevapla aynı ' + t + k);
    Object.keys(o.v.esik[k].kemik).forEach(function (f) { ok(o.v.esik[k].kemik[f].db <= o.v.esik[k].hava[f].db, 'kemik ≤ hava ' + t + k + f); });
  });
  var m = A.odyogramUret(OH, MK, 'mask', t + 1000);
  ok(!!m, 'maskeleme odyogramı üretildi');
  if (m && m.maske.length) maskVar++;
  if (m) m.maske.forEach(function (x) {
    if (x.yol === 'hava') ok(x.fark >= x.kaa, 'hava maskeleme gerekçesi ' + x.anahtar);
    else ok(x.abg >= 15, 'kemik maskeleme gerekçesi ' + x.anahtar);
  });
}
ok(Object.keys(tipSay).length === 4, 'dört tip de çıkıyor: ' + Object.keys(tipSay));
ok(Object.keys(derSay).length >= 5, 'en az beş derece çıkıyor: ' + Object.keys(derSay));
ok(maskVar >= 120, 'maskeleme odyogramlarının çoğunda gereken nokta var (' + maskVar + '/150)');
// maskesiz görünüm: kötü kulak karşı kemik + 40'tan kötü görünmez
var g = { sag: { hava: { 250: 70, 500: 70, 1000: 70, 2000: 70, 4000: 70, 8000: 70 }, kemik: { 500: 65, 1000: 65, 2000: 65, 4000: 65 } },
  sol: { hava: { 250: 5, 500: 5, 1000: 5, 2000: 5, 4000: 5, 8000: 5 }, kemik: { 500: 0, 1000: 0, 2000: 0, 4000: 0 } } };
var gor = A.maskesizGorunum(g);
ok(gor.esik.sag.hava[1000].db === 40 && gor.esik.sag.kemik[1000].db === 0, 'çapraz işitme: sağ hava 40, sağ kemik 0 görünür');
var mg = A.maskeGerekenler(MK, gor).map(function (x) { return x.anahtar; });
ok(mg.indexOf('sag|hava|1000') >= 0 && mg.indexOf('sag|kemik|1000') >= 0 && mg.indexOf('sol|hava|1000') < 0, 'maskeleme: sağ hava ve kemik gerekli, sol değil');

// ---------- Soru bankası ----------
var TER = [
  { id: 't1', tr: 'Frekans', en: 'Frequency', kisaltma: 'Hz', aciklama: 'Bir saniyedeki titreşim sayısıdır; frekans arttıkça perde yükselir.' },
  { id: 't2', tr: 'Konuşmayı alma eşiği', en: 'Speech recognition threshold', kisaltma: 'SRT', aciklama: 'Kelimelerin yarısının doğru tekrarlandığı en düşük düzeydir.' },
  { id: 't3', tr: 'Otoakustik emisyon', en: 'Otoacoustic emission', kisaltma: 'OAE', aciklama: 'Dış tüylü hücrelerin ürettiği ve dış kulak yolunda ölçülen sestir.' },
  { id: 't4', tr: 'İşitsel beyin sapı yanıtı', en: 'Auditory brainstem response', kisaltma: 'ABR', aciklama: 'Akustik uyaranı takiben beyin sapından kaydedilen elektriksel yanıttır.' },
  { id: 't5', tr: 'Timpanometri', en: 'Tympanometry', kisaltma: '', aciklama: 'Dış kulak yolundaki basınç değiştirilirken orta kulağın hareketliliğinin ölçülmesidir.' }
];
var M = require('../alistirma/alistirma-veri.js');
var K = { terimler: TER, OH: OH, MK: MK, ek: [{ id: 'x1', soru: 'Deneme?', secenekler: ['a', 'b', 'c'], dogru: 1, aciklama: '', kaynak: 'k' }], M: M.soru };
var rr = A.rastgele(5), katGor = {};
for (i = 0; i < 600; i++) {
  var id = A.soruSec(K, null, rr); ok(!!id, 'soru kimliği');
  var q = A.soruUret(K, id, rr); ok(!!q, 'soru üretildi ' + id);
  if (!q) continue;
  katGor[q.kat] = 1;
  ok(q.secenekler.length >= 2 && q.dogru >= 0 && q.dogru < q.secenekler.length, 'seçenekler ' + id);
  ok(new Set(q.secenekler).size === q.secenekler.length, 'seçenekler tekrarsız ' + id);
  ok(q.soru.indexOf('{') < 0, 'soru metni dolu ' + id);
  if (q.kat === 'derece') ok(q.secenekler[q.dogru] === OH.derece(Number(id.split(':')[1])).ad, 'derece cevabı OdyoHesap ile aynı');
  if (q.kat === 'timpan') { var pp = id.split(':'); ok(q.secenekler[q.dogru] === 'Tip ' + OH.timpanTipi({ basinc: +pp[1], kompliyans: +pp[2] }).kod, 'timpan cevabı'); }
  if (q.kat === 'terim') ok(q.alinti.indexOf(q.secenekler[q.dogru]) < 0, 'terim açıklamada gizli');
}
ok(Object.keys(katGor).length === A.KATEGORILER.length, 'bütün kategoriler: ' + Object.keys(katGor));
ok(A.soruUret(K, 'maske:kaaSupra').secenekler.indexOf('40 dB') >= 0, 'KAA supra 40');
ok(MK.KULAKLIKLAR.supra.kaaHava(1000) === 40 && MK.KULAKLIKLAR.insert.kaaHava(500) === 75 && MK.KULAKLIKLAR.insert.kaaHava(4000) === 50 && MK.KEMIK_ABG_ESIGI === 15 && MK.GUVENLIK_PAYI === 10, 'sabit sorular maskeleme kurallarıyla aynı');
ok(OH.OAE_KURAL.snr === 6 && OH.OAE_KURAL.enAzFrekans === 3, 'OAE soruları kuralla aynı');
ok(A.soruUret(K, 'yok:1') === null && A.soruUret(K, 'terim:t999') === null, 'bilinmeyen kimlik null');

console.log(gecti + ' geçti, ' + kaldi + ' kaldı');
process.exit(kaldi ? 1 : 0);
