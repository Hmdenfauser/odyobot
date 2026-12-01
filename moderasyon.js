/* Topluluk moderasyonu: küfür süzgeci ve bağlantı sayımı (2026-12-01). Ekrandan bağımsız; Node ile test:
   node testler/moderasyon-test.js
   - Küfür listesi Firestore ayar/moderasyon.kufurler (yönetici, Yönetim paneli → Topluluk). Belge yoksa VARSAYILAN_KUFUR.
     Yazım: "kelime" = yalnızca tam sözcük; "kök*" = bununla başlayan her sözcük (ekleri de yakalar).
     Masum sözcükleri yakalamamak için kısa kökler (ör. "sik") yıldızsız yazılır: "sikke", "siklus", "sikatris" yakalanmaz.
   - Süzgeç uygulamanın içinde çalışır (liste herkesin cihazına iner); teknik bilgisi olan biri atlatabilir. Asıl koruma
     sunucu kurallarındaki hız sınırı, bağlantı sınırı, şikâyet eşiği ve askıya almadır (firestore.rules).
   - Bağlantı kuralı firestore.rules ile aynı: bir yazıda en çok 1 bağlantı; üyeliğin ilk 24 saatinde hiç bağlantı yok. */
(function (kok) {
  'use strict';

  // Başlangıç listesi (proje sahibinin onayıyla, 2026-12-01). Yönetici panelden değiştirir.
  var VARSAYILAN_KUFUR = [
    'amk', 'aq', 'amq', 'mk', 'amına*', 'amina*', 'amcık*', 'amcik*',
    'orospu*', 'orosbu*', 'orspu*', 'oç', 'piç*',
    'sik', 'siktir*', 'sikerim*', 'sikeyim*', 'sikik*', 'sikiş*', 'sikis*', 'siktiğim*', 'siktigim*', 'sikim', 'sikini*',
    'yarrak*', 'yarrağ*', 'yarak', 'dalyarak*', 'yavşak*', 'yavsak*', 'göt', 'götveren*', 'götoş*',
    'pezevenk*', 'kahpe*', 'kaltak*', 'sürtük*', 'surtuk*', 'ibne*', 'puşt*', 'pust', 'gavat*', 'şerefsiz*', 'serefsiz*'
  ];

  // Rakam ve simgeyle yazılan harfler (s1k, 0rospu, @mk)
  var LEET = { '0': 'o', '1': 'i', '!': 'i', '3': 'e', '4': 'a', '@': 'a', '$': 's', '5': 's', '7': 't', '€': 'e' };
  var HARF = /[a-zçğıöşü]/;

  function kucuk(s) {
    s = String(s || '');
    try { return s.toLocaleLowerCase('tr-TR'); } catch (e) { return s.replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase(); }
  }
  // Sözcüklere ayırır: küçük harf, rakam/simge harfe, tekrar eden harfler teke ("siiiik" → "sik").
  // Tek harflerle aralıklı yazılan sözcükler de birleştirilir ("s i k", "s.i.k" → "sik").
  function sozcukler(metin) {
    var s = kucuk(metin), d = '';
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      // simge ancak bir harfin yanındaysa harf sayılır ("$" tek başına harf değil)
      if (LEET[c] && ((i > 0 && HARF.test(s[i - 1])) || (i + 1 < s.length && (HARF.test(s[i + 1]) || LEET[s[i + 1]])))) c = LEET[c];
      d += c;
    }
    var parca = d.split(/[^a-zçğıöşü]+/).filter(Boolean).map(function (w) { return w.replace(/(.)\1+/g, '$1'); });
    var sonuc = parca.slice(), tek = [];
    function bosalt() { if (tek.length >= 2) sonuc.push(tek.join('').replace(/(.)\1+/g, '$1')); tek = []; }
    parca.forEach(function (w) { if (w.length === 1) tek.push(w); else bosalt(); });
    bosalt();
    return sonuc;
  }
  function kalip(giris) {
    var g = String(giris || '').trim(); if (!g) return null;
    var onek = g.slice(-1) === '*';
    var w = sozcukler(onek ? g.slice(0, -1) : g).join('');
    return w ? { w: w, onek: onek } : null;
  }
  // Metinde listeden bir sözcük varsa onu (metindeki hâliyle normalleştirilmiş) döndürür, yoksa null.
  function kufurBul(metin, liste) {
    var k = (liste || []).map(kalip).filter(Boolean);
    if (!k.length) return null;
    var w = sozcukler(metin);
    for (var i = 0; i < w.length; i++) for (var j = 0; j < k.length; j++) {
      if (k[j].onek ? w[i].indexOf(k[j].w) === 0 : w[i] === k[j].w) return w[i];
    }
    return null;
  }
  // Bağlantı sayısı (http://, https://, www.) — firestore.rules'taki düzenli ifadeyle aynı ölçüt
  function baglantiSay(metin) {
    var m = String(metin || '').match(/https?:\/\/|www\./gi);
    return m ? m.length : 0;
  }
  // Liste düzenleme: satır/virgülle ayrılmış metni temiz diziye çevirir (en çok 500, her biri en çok 40 harf)
  function listeAyir(metin) {
    var g = {}, l = [];
    String(metin || '').split(/[\n,]+/).forEach(function (x) {
      x = kucuk(x).trim().slice(0, 40); if (x && !g[x]) { g[x] = 1; l.push(x); }
    });
    return l.slice(0, 500);
  }

  var api = { VARSAYILAN_KUFUR: VARSAYILAN_KUFUR, sozcukler: sozcukler, kufurBul: kufurBul, baglantiSay: baglantiSay, listeAyir: listeAyir,
    HIZ_SN: 30, YENI_UYE_SAAT: 24, ESIK_VARSAYILAN: 3 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  kok.OdyoModerasyon = api;
})(typeof window !== 'undefined' ? window : this);
