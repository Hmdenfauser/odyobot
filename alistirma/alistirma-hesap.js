/* Alıştırmalar ve araçlar: ekrandan bağımsız hesaplar (2026-12-08, dal `alistirmalar`).
   Tarayıcıda window.AlistirmaHesap, Node'da require('./alistirma/alistirma-hesap.js'). Test: node testler/alistirma-test.js
   Klinik kurallar burada yeniden yazılmaz: odyogram tipi/derecesi OdyoHesap'tan, maskeleme MaskelemeKural'dan gelir (parametre olarak verilir).
   Kaynaklar alistirma-veri.js başındaki listede. Sayılar şematiktir. */
(function (kok) {
  'use strict';

  /* ---------- tohumlu rastgele (aynı tohum → aynı sonuç) ---------- */
  function rastgele(tohum) {
    var a = (tohum >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function sec(r, l) { return l[Math.floor(r() * l.length)]; }
  function karistir(r, l) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), x = l[i]; l[i] = l[j]; l[j] = x; } return l; }
  function bes(x) { return Math.round(x / 5) * 5; }
  function sinir(x, a, b) { return Math.max(a, Math.min(b, x)); }

  /* =====================================================================
     1) SD / SRT sayımı
     yanıt: 'd' (tekrar etti), 'a' (anlaşılmadı), 'c' (cevap yok)
     ===================================================================== */
  function sdHesap(yanitlar, toplam) {
    yanitlar = yanitlar || [];
    var d = 0, a = 0, c = 0;
    yanitlar.forEach(function (y) { if (y === 'd') d++; else if (y === 'a') a++; else if (y === 'c') c++; });
    var n = d + a + c;
    return { verilen: n, dogru: d, anlasilmadi: a, cevapYok: c, toplam: toplam || 0,
      yuzde: n ? Math.round(d / n * 100) : null, bitti: !!toplam && n >= toplam,
      sonYuzde: toplam ? Math.round(d / toplam * 100) : null };
  }
  // Panel ve rapor için sunuş sırasındaki son tam %50. Kayıtlar [dB, doğru, verilen].
  function sonYari(duzeyler, hedef) {
    // Eski vaka kayıtlarında hedef saklanmıyor. Aktarım için en az bir düzey tamamlanmış olmalı.
    var n = hedef || duzeyler.reduce(function (max, x) { return Math.max(max, x[2]); }, 0);
    for (var i = duzeyler.length - 1; i >= 0; i--) {
      var x = duzeyler[i];
      if (n > 0 && x[2] === n && x[1] * 2 === n) return x[0];
    }
    return null;
  }
  // duzeyler: [{ db, yanitlar: [...] }]; enAz: bir düzeyin sayılması için gereken kelime sayısı (ders notu: en az 4)
  // SRT = en az enAz kelime verilmiş ve en az yarısı doğru olan en düşük düzey (ODY 104).
  function srtHesap(duzeyler, enAz) {
    enAz = enAz || 4;
    var tamam = (duzeyler || []).map(function (u) { var h = sdHesap(u.yanitlar); return { db: u.db, n: h.verilen, d: h.dogru, yuzde: h.yuzde, tamam: h.verilen >= enAz }; })
      .filter(function (u) { return u.tamam; });
    var gecen = tamam.filter(function (u) { return u.d * 2 >= u.n; }).map(function (u) { return u.db; });
    return { srt: gecen.length ? Math.min.apply(null, gecen) : null, duzeyler: tamam,
      sonYari: sonYari(tamam.map(function (u) { return [u.db, u.d, u.n]; }), enAz) };
  }
  // Bir düzey bitince önerilen sonraki düzey: en az yarısı doğruysa −10, değilse +5 dB (ODY 104)
  function srtOneri(db, yanitlar) {
    var h = sdHesap(yanitlar);
    if (!h.verilen) return null;
    var gecti = h.dogru * 2 >= h.verilen;
    return { gecti: gecti, db: gecti ? db - 10 : db + 5 };
  }
  // SRT ile SSO uyumu: SRT − SSO, −10 ile +5 arasında (ODY 104; sanal kabinle aynı)
  function srtUyum(srt, sso) {
    if (srt == null || sso == null || isNaN(srt) || isNaN(sso)) return null;
    var f = srt - sso; return { fark: f, uyumlu: f <= 5 && f >= -10 };
  }

  /* =====================================================================
     2) ABR kaydı (şematik). Latanslar ms, 80 dB nHL klik.
     Değerler ders notundaki aralıklara göre seçildi (alistirma-veri.js [ABR]).
     ===================================================================== */
  var ABR_SENARYO = {
    normal:  { I: 1.6, III: 3.7, V: 5.65, karsiV: 5.65, genlik: 1 },
    iletim:  { I: 2.6, III: 4.7, V: 6.65, karsiV: 5.65, genlik: 0.8 },
    koklear: { I: null, III: 4.25, V: 6.3, karsiV: 5.65, genlik: 0.65 },
    retro:   { I: 1.6, III: 4.3, V: 6.5, karsiV: 5.65, genlik: 0.85 }
  };
  var ABR_TOLERANS = 0.2, ABR_SURE = 10, ABR_ORNEK = 400;
  function abrVaka(tohum) {
    var r = rastgele(tohum), id = sec(r, Object.keys(ABR_SENARYO)), s = ABR_SENARYO[id];
    var kay = (r() - 0.5) * 0.12;   // küçük kişisel kayma (±0,06 ms)
    function k(x) { return x == null ? null : Math.round((x + kay) * 100) / 100; }
    return { id: id, tohum: tohum, kulak: r() < 0.5 ? 'sag' : 'sol', db: 80,
      I: k(s.I), III: k(s.III), V: k(s.V), karsiV: Math.round((s.karsiV + (r() - 0.5) * 0.08) * 100) / 100, genlik: s.genlik };
  }
  // İki trase (çift trase): her biri ABR_ORNEK nokta, 0–10 ms. Tepeler gauss; arkalarında çukur; küçük gürültü.
  function abrIz(v, trase) {
    var r = rastgele((v.tohum * 7 + (trase || 0) * 131) >>> 0), y = [];
    var tepeler = [];
    function ekle(t, a, gen) { if (t != null) tepeler.push({ t: t, a: a * v.genlik, g: gen || 0.18 }); }
    ekle(v.I, 0.28); if (v.I != null && v.III != null) ekle((v.I + v.III) / 2 + 0.05, 0.12);
    ekle(v.III, v.id === 'koklear' ? 0.17 : 0.3);
    if (v.III != null && v.V != null) ekle(v.V - 0.55, 0.2, 0.16);
    ekle(v.V, 0.48, 0.22);
    var fazlar = [r() * 6, r() * 6, r() * 6];
    for (var i = 0; i < ABR_ORNEK; i++) {
      var t = i / (ABR_ORNEK - 1) * ABR_SURE, deger = 0;
      tepeler.forEach(function (p) {
        deger += p.a * Math.exp(-Math.pow((t - p.t) / p.g, 2));
        deger -= p.a * 0.55 * Math.exp(-Math.pow((t - p.t - p.g * 2.6) / (p.g * 1.3), 2));   // tepeden sonraki çukur
      });
      if (v.V != null) deger -= 0.35 * v.genlik * Math.exp(-Math.pow((t - v.V - 1.0) / 0.55, 2));   // V'den sonraki geniş çukur (SN10)
      deger += 0.025 * Math.sin(t * 9.1 + fazlar[0]) + 0.02 * Math.sin(t * 15.7 + fazlar[1]) + 0.018 * Math.sin(t * 23.3 + fazlar[2]) + (r() - 0.5) * 0.02;
      y.push(deger);
    }
    return y;
  }
  // Dokunulan zamana (ms) en yakın yerel tepe (±0,35 ms içinde; iki trasenin ortalamasında)
  function abrTepeBul(izler, t) {
    var n = izler[0].length, dt = ABR_SURE / (n - 1);
    var i0 = Math.max(1, Math.round((t - 0.35) / dt)), i1 = Math.min(n - 2, Math.round((t + 0.35) / dt));
    var en = -1, enY = -Infinity;
    for (var i = i0; i <= i1; i++) {
      var y = 0; izler.forEach(function (z) { y += z[i]; }); y /= izler.length;
      if (y > enY) { enY = y; en = i; }
    }
    return en < 0 ? Math.round(t * 100) / 100 : Math.round(en * dt * 100) / 100;
  }
  // isaret: { I: ms | 'yok' | null, III, V }
  function abrKontrol(v, isaret) {
    var sonuc = {};
    ['I', 'III', 'V'].forEach(function (d) {
      var g = v[d], s = isaret[d];
      if (s == null) sonuc[d] = { dogru: false, bos: true };
      else if (s === 'yok') sonuc[d] = { dogru: g == null };
      else sonuc[d] = { dogru: g != null && Math.abs(s - g) <= ABR_TOLERANS + 1e-9, fark: g == null ? null : Math.round((s - g) * 100) / 100 };
    });
    return sonuc;
  }
  function abrAraSureler(l) {
    function f(a, b) { return l[a] != null && l[b] != null && l[a] !== 'yok' && l[b] !== 'yok' ? Math.round((l[b] - l[a]) * 100) / 100 : null; }
    return { 'I–III': f('I', 'III'), 'III–V': f('III', 'V'), 'I–V': f('I', 'V') };
  }

  /* =====================================================================
     3) Odyogram üretimi (kurgusal). Hava 250–8000, kemik 500–4000 Hz.
     Tip/derece cevabı OdyoHesap.degerlendir (SSO 4 frekans) ile, maskeleme MaskelemeKural.degerlendir ('supra') ile bulunur.
     Sınırlara yakın (belirsiz) odyogramlar atılır, yeniden üretilir.
     ===================================================================== */
  var HAVA_F = [250, 500, 1000, 2000, 4000, 8000], KEMIK_F = [500, 1000, 2000, 4000];
  var KAA_SUPRA = 40;
  function kulakUret(r, tip) {
    var h = {}, b = {};
    var sekil = tip === 'sensorinoral' ? sec(r, ['duz', 'egimli', 'egimli', 'centik']) : sec(r, ['duz', 'egimli']);
    if (tip === 'normal') {
      HAVA_F.forEach(function (f) { h[f] = sec(r, [0, 5, 5, 10]); });
      KEMIK_F.forEach(function (f) { b[f] = h[f] - sec(r, [0, 0, 5]); });
    } else if (tip === 'iletim') {
      var bk = sec(r, [0, 5, 10]), ab = sec(r, [25, 30, 35, 40]);
      HAVA_F.forEach(function (f, i) { var e = sekil === 'egimli' ? -i * 3 : 0; h[f] = bes(bk + ab + e + (r() - 0.5) * 8); });
      KEMIK_F.forEach(function (f) { b[f] = bes(sinir(bk + (r() - 0.5) * 8, -5, 10)); });
    } else if (tip === 'sensorinoral') {
      var L = sec(r, [30, 35, 40, 45, 50, 55, 60, 65]);
      HAVA_F.forEach(function (f, i) {
        var v = sekil === 'duz' ? L + (r() - 0.5) * 9 : sekil === 'egimli' ? L - 18 + i * 9 + (r() - 0.5) * 6 : (f === 4000 ? L : f === 2000 ? 25 : f === 8000 ? 30 : 10);
        h[f] = bes(sinir(v, 0, 70));
      });
      KEMIK_F.forEach(function (f) { b[f] = sinir(h[f] - sec(r, [0, 0, 5]), -5, 65); });
    } else {   // mikst
      var bm = sec(r, [25, 30, 35, 40, 45]), am = sec(r, [20, 25, 30, 35]);
      HAVA_F.forEach(function (f, i) { var e = sekil === 'egimli' ? i * 5 : 0; h[f] = bes(sinir(bm + am + e + (r() - 0.5) * 8, 0, 100)); });
      KEMIK_F.forEach(function (f, i) { var e = sekil === 'egimli' ? (i + 1) * 5 : 0; b[f] = bes(sinir(Math.min(bm + e + (r() - 0.5) * 6, h[f] - 15), 20, 65)); });
    }
    return { hava: h, kemik: b, sekil: sekil };
  }
  function yolNesne(o, maskeli) { var y = {}; Object.keys(o).forEach(function (f) { y[f] = { db: o[f], maskeli: !!(maskeli && maskeli[f]), nr: false }; }); return y; }
  var SINIRLAR = [15, 25, 40, 55, 70, 90];
  function belirsizMi(s) {
    if (!s.hava.hesaplandi || !s.kemik.hesaplandi) return true;
    var p = s.hava.deger, k = s.kemik.deger, abg = p - k;
    if (SINIRLAR.some(function (x) { return Math.abs(p - x) < 2; })) return true;
    if (abg > 5 && abg < 15) return true;
    if (Math.abs(k - 15) < 3 && abg >= 10) return true;
    return false;
  }
  // Karşı kulaktan duyulma ile maskesiz görünen eşikler (şematik): hava = min(gerçek, karşı kemik + 40); kemik = iki kulağın en iyisi
  function enYakinKemik(kemik, f) { return kemik[f] != null ? kemik[f] : kemik[f < 500 ? 500 : 4000]; }
  function maskesizGorunum(g) {
    var v = { esik: { sag: { hava: {}, kemik: {} }, sol: { hava: {}, kemik: {} } } };
    ['sag', 'sol'].forEach(function (k) {
      var kk = k === 'sag' ? 'sol' : 'sag';
      HAVA_F.forEach(function (f) { v.esik[k].hava[f] = { db: Math.min(g[k].hava[f], enYakinKemik(g[kk].kemik, f) + KAA_SUPRA), maskeli: false, nr: false }; });
      KEMIK_F.forEach(function (f) { v.esik[k].kemik[f] = { db: Math.min(g.sag.kemik[f], g.sol.kemik[f]), maskeli: false, nr: false }; });
    });
    return v;
  }
  function maskeGerekenler(MK, v) {
    var s = MK.degerlendir(v, 'supra'), l = [];
    s.hava.concat(s.kemik).forEach(function (x) { if (x.gerekli) l.push({ anahtar: x.kulak + '|' + x.yol + '|' + x.f, kulak: x.kulak, yol: x.yol, f: x.f, esik: x.esik, karsi: x.karsi, fark: x.fark, kaa: x.kaa, abg: x.abg, havaEsik: x.havaEsik, kemikRef: x.kemikRef }); });
    return l;
  }
  // mod: 'tip' | 'mask'. Dönüş: { gercek: {sag, sol}, cevap: {sag:{tip, derece}, sol}, v (çizilecek vaka), maske: [...] }
  function odyogramUret(OH, MK, mod, tohum) {
    var r = rastgele(tohum), TIPLER = ['normal', 'iletim', 'sensorinoral', 'mikst'];
    for (var deneme = 0; deneme < 400; deneme++) {
      var ts;
      if (mod === 'mask') { var kotu = sec(r, ['sensorinoral', 'sensorinoral', 'iletim', 'mikst']), iyi = sec(r, ['normal', 'normal', 'sensorinoral']); ts = r() < 0.5 ? [kotu, iyi] : [iyi, kotu]; }
      else ts = [sec(r, TIPLER), sec(r, TIPLER)];
      var g = { sag: kulakUret(r, ts[0]), sol: kulakUret(r, ts[1]) };
      if (mod === 'mask' && ts[0] !== 'normal' && ts[1] !== 'normal' && ts[0] === ts[1]) continue;
      var cevap = {}, tamam = true;
      ['sag', 'sol'].forEach(function (k) {
        var s = OH.degerlendir({ hava: yolNesne(g[k].hava), kemik: yolNesne(g[k].kemik) }, 4);
        if (belirsizMi(s) || s.tip.kod !== ts[k === 'sag' ? 0 : 1]) tamam = false;
        cevap[k] = { tip: s.tip.kod, derece: s.derece ? s.derece.ad : null, sso: s.hava.hesaplandi ? s.hava.deger : null, abg: s.tip.abg };
      });
      if (!tamam) continue;
      var gor = maskesizGorunum(g), maske = maskeGerekenler(MK, gor);
      if (mod === 'mask') {
        if (!maske.length && r() < 0.85) continue;   // çoğunlukla maskeleme gereken odyogram
        return { mod: mod, tohum: tohum, gercek: g, cevap: cevap, v: gor, maske: maske };
      }
      // Tip/derece: gerçek eşikler; maskeleme gereken noktalar maskeli sembolle
      var mk = { sag: { hava: {}, kemik: {} }, sol: { hava: {}, kemik: {} } };
      maske.forEach(function (x) { mk[x.kulak][x.yol][x.f] = true; });
      var v = { esik: {} };
      ['sag', 'sol'].forEach(function (k) { v.esik[k] = { hava: yolNesne(g[k].hava, mk[k].hava), kemik: yolNesne(g[k].kemik, mk[k].kemik) }; });
      return { mod: mod, tohum: tohum, gercek: g, cevap: cevap, v: v, maske: maske };
    }
    return null;
  }

  /* =====================================================================
     4) Soru bankası: uygulamanın kaynaklı içeriğinden soru üretir.
     kaynaklar: { terimler: [{id,tr,en,kisaltma,aciklama}], OH: OdyoHesap, MK: MaskelemeKural, ek: [{id,soru,secenekler,dogru,aciklama,kaynak}], M: yazılar }
     Soru: { id, kat, soru, secenekler: [metin], dogru: indeks, aciklama, kaynak }
     id'den aynı soru yeniden üretilebilir (tekrar listesi bu yüzden yalnızca id saklar); seçeneklerin sırası her seferinde değişebilir.
     ===================================================================== */
  var KATEGORILER = ['terim', 'kisaltma', 'ingilizce', 'derece', 'timpan', 'maske', 'oae', 'abr', 'ek'];
  function yaz(s, o) { return String(s || '').replace(/\{(\w+)\}/g, function (m, k) { return o[k] != null ? o[k] : m; }); }
  function sayiTr(x) { return String(x).replace('.', ','); }
  function secenekKur(r, dogru, yanlislar) {
    var l = [dogru]; karistir(r, yanlislar).forEach(function (y) { if (l.length < 4 && l.indexOf(y) < 0) l.push(y); });
    l = karistir(r, l); return { secenekler: l, dogru: l.indexOf(dogru) };
  }
  function gizle(metin, t) {
    var m = String(metin || '');
    [t.tr].concat(t.tr.split(/[\s()]+/).filter(function (w) { return w.length >= 5; })).concat(t.kisaltma && t.kisaltma.length >= 2 ? [t.kisaltma] : []).forEach(function (w) {
      if (!w) return; var re = new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'); m = m.replace(re, '…');
    });
    return m;
  }
  function uygunTerimler(K, kat) {
    var l = (K.terimler || []).filter(function (t) { return t && t.id && t.tr; });
    if (kat === 'terim') return l.filter(function (t) { return t.aciklama && t.aciklama.length > 20; });
    if (kat === 'kisaltma') return l.filter(function (t) { return t.kisaltma && t.kisaltma.length >= 2 && /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(t.kisaltma) && t.tr.toLowerCase().indexOf(t.kisaltma.toLowerCase()) < 0; });
    if (kat === 'ingilizce') return l.filter(function (t) { return t.en && t.tr.toLowerCase().indexOf(t.en.toLowerCase()) < 0 && t.en.toLowerCase().indexOf(t.tr.toLowerCase()) < 0; });
    return l;
  }
  var DERECE_ARALIK = { 'normal': [-10, 15], 'çok hafif': [16, 25], 'hafif': [26, 40], 'orta': [41, 55], 'orta-ileri': [56, 70], 'ileri': [71, 90], 'çok ileri': [91, 120] };
  var TIMPAN_ORNEK = { A: [[-20, 0.7], [0, 0.9], [-50, 0.6], [10, 1.0]], As: [[-10, 0.2], [-30, 0.25], [0, 0.15]], Ad: [[0, 2.1], [-20, 1.8], [10, 2.5]], C: [[-200, 0.6], [-250, 0.8], [-180, 0.5]] };
  var SABIT = {   // değişmeyen bilgi soruları: [soru anahtarı, doğru, yanlışlar, kategori, açıklama, kaynak]
    kaaSupra: ['s_kaaSupra', '40 dB', ['20 dB', '60 dB', '75 dB', '0 dB'], 'maske', 'Kulak üstü kulaklıkta hava yolu KAA\'sı 40 dB alınır (Katz s. 79).', 'Katz, Temel Klinik Odyoloji 7. baskı, Bölüm 6'],
    kaaInsert500: ['s_kaaInsert', '75 dB', ['40 dB', '50 dB', '60 dB'], 'maske', 'Insert kulaklıkta 1000 Hz ve altında 75 dB, üstünde 50 dB alınır (Katz s. 80).', 'Katz, Temel Klinik Odyoloji 7. baskı, Bölüm 6', { f: 500 }],
    kaaInsert4000: ['s_kaaInsert', '50 dB', ['40 dB', '75 dB', '60 dB'], 'maske', 'Insert kulaklıkta 1000 Hz ve altında 75 dB, üstünde 50 dB alınır (Katz s. 80).', 'Katz, Temel Klinik Odyoloji 7. baskı, Bölüm 6', { f: 4000 }],
    kemikKaa: ['s_kemikKaa', '0 dB', ['10 dB', '40 dB', '60 dB'], 'maske', 'Kemik yolu kararında KAA 0 dB alınır: maskesiz kemik yanıtı iki kulaktan da gelebilir (Katz s. 82–83).', 'Katz, Temel Klinik Odyoloji 7. baskı, Bölüm 6'],
    kemikAbg: ['s_kemikAbg', '15 dB', ['5 dB', '10 dB', '25 dB'], 'maske', 'Test kulağında ABG 15 dB ya da daha fazlaysa kemik yolunda maskeleme yapılır (Katz s. 84–85).', 'Katz, Temel Klinik Odyoloji 7. baskı, Bölüm 6'],
    baslangic: ['s_baslangic', 'Karşı kulağın hava eşiği + 10 dB', ['Karşı kulağın kemik eşiği + 10 dB', 'Test kulağının hava eşiği + 10 dB', 'Karşı kulağın hava eşiği + 40 dB'], 'maske', 'Başlangıç maskeleme düzeyi: karşı (maskelenen) kulağın hava eşiği + 10 dB güvenlik payı (Katz s. 93).', 'Katz, Temel Klinik Odyoloji 7. baskı, Bölüm 6'],
    oaeSnr: ['s_oaeSnr', '6 dB', ['3 dB', '10 dB', '15 dB'], 'oae', 'Ders slaytında sinyal ile gürültü arasındaki fark en az 6 dB olmalı.', 'Odyolojide Enstrümantasyon, OAE 2. ders'],
    oaeFrek: ['s_oaeFrek', '3', ['1', '2', '5'], 'oae', 'Uygulamada kullanılan ölçüt: en az 3 frekansta emisyon.', 'Odyolojide Enstrümantasyon, OAE 2. ders'],
    abrI: ['s_abrI', '1,5–2 ms', ['0,5 ms', '3–4 ms', '5–6 ms'], 'abr', 'I. dalga uyaran başlangıcından 1,5–2 ms sonra meydana gelir.', 'ABRSONT ders notu, sl. 26'],
    abrIV: ['s_abrIV', '4 ms', ['2 ms', '6 ms', '8 ms'], 'abr', 'I–III ve III–V aralıkları yaklaşık 2 ms; I–V 4 ms olarak hesaplanır.', 'ABRSONT ders notu, sl. 26'],
    abrV: ['s_abrV', '≈ 6 ms', ['≈ 2 ms', '≈ 4 ms', '≈ 10 ms'], 'abr', 'Uyarandan V. dalganın tepesine kadar geçen süre normal kişilerde 6 ms civarındadır.', 'ABRSONT ders notu, sl. 27'],
    abrIletim: ['s_abrIletim', 'Bütün dalgalarda eşit gecikme, dalgalar arası süreler normal', ['Yalnızca III–V uzar', 'I–V uzar, I. dalga normal', 'Bütün dalgalar daha erken görülür'], 'abr', 'İletim tipi kayıpta gecikme ABR\'nin bütün komponentlerinde eşittir; dalgalar arası süreler değişmez.', 'ABRSONT ders notu, sl. 37'],
    abrIIIV: ['s_abrIII_V', 'Beyin sapı lezyonu', ['Orta kulak patolojisi', 'Dış kulak yolu tıkanıklığı', 'Normal varyasyon'], 'abr', 'III–V dalgalar arası sürenin uzaması beyin sapı lezyonunu gösterir.', 'ABRSONT ders notu, sl. 27'],
    abrSiddet: ['s_abrSiddet', 'Latans uzar, amplitüd azalır', ['Latans kısalır, amplitüd artar', 'Latans değişmez, amplitüd artar', 'Yalnızca I. dalga kaybolur'], 'abr', 'Uyaran şiddeti azaldıkça dalga latansı uzar, amplitüd azalır ve morfoloji bozulur.', 'ABRSONT ders notu, sl. 8']
  };
  function soruUret(K, id, r) {
    r = r || Math.random;
    var p = String(id).split(':'), kat = p[0], M = K.M || {}, q;
    if (kat === 'terim' || kat === 'kisaltma' || kat === 'ingilizce') {
      var hav = uygunTerimler(K, kat), t = hav.filter(function (x) { return x.id === p[1]; })[0];
      if (!t || hav.length < 4) return null;
      var digerleri = hav.filter(function (x) { return x.id !== t.id && x.tr !== t.tr; }).map(function (x) { return x.tr; });
      q = secenekKur(r, t.tr, karistir(r, digerleri).slice(0, 8));
      q.soru = kat === 'terim' ? M.s_terim : kat === 'kisaltma' ? yaz(M.s_kisaltma, { k: t.kisaltma }) : yaz(M.s_ingilizce, { e: t.en });
      if (kat === 'terim') q.alinti = gizle(t.aciklama, t);
      q.aciklama = t.tr + (t.en ? ' (' + t.en + (t.kisaltma ? ', ' + t.kisaltma : '') + ')' : '') + ': ' + t.aciklama;
      q.kaynak = 'Terimler sözlüğü (ders notları)';
    } else if (kat === 'derece') {
      var pta = Number(p[1]); if (isNaN(pta) || !K.OH) return null;
      var d = K.OH.derece(pta).ad, adlar = K.OH.ESIK_TABLOSU.map(function (x) { return x.ad; });
      var i = adlar.indexOf(d), yakin = adlar.filter(function (x, j) { return j !== i && Math.abs(j - i) <= 2; });
      q = secenekKur(r, d, yakin.concat(adlar.filter(function (x) { return x !== d; })));
      q.soru = yaz(M.s_derece, { p: pta }); var ar = DERECE_ARALIK[d];
      q.aciklama = 'Clark sınıflaması: ' + (ar ? (d === 'normal' ? '15 dB ve altı' : d === 'çok ileri' ? '90 dB üstü' : ar[0] + '–' + ar[1] + ' dB') : '') + ' → ' + d + '.';
      q.kaynak = 'Clark derece tablosu (Vakalarım hesabı)';
    } else if (kat === 'timpan') {
      var b = Number(p[1]), c = Number(p[2]); if (isNaN(b) || isNaN(c) || !K.OH) return null;
      var tip = K.OH.timpanTipi({ basinc: b, kompliyans: c }).kod; if (!tip) return null;
      q = secenekKur(r, 'Tip ' + tip, ['Tip A', 'Tip As', 'Tip Ad', 'Tip B', 'Tip C'].filter(function (x) { return x !== 'Tip ' + tip; }));
      q.soru = yaz(M.s_timpan, { b: b, c: sayiTr(c) });
      var S = K.OH.TIMPAN_SINIR;
      q.aciklama = 'Tepe ' + S.tepeEnAz + ' daPa\'dan negatifse Tip C; değilse kompliyans ' + sayiTr(S.kompEnAz) + ' ml altı As, ' + sayiTr(S.kompEnCok) + ' ml üstü Ad, arası A. Tepe yoksa Tip B.';
      q.kaynak = 'Timpanometri ders slaytı (Vakalarım hesabı)';
    } else if (SABIT[p[1]] && (kat === 'maske' || kat === 'oae' || kat === 'abr')) {
      var s = SABIT[p[1]];
      q = secenekKur(r, s[1], s[2].slice()); q.soru = yaz(M[s[0]], s[6] || {}); q.aciklama = s[4]; q.kaynak = s[5];
    } else if (kat === 'ek') {
      var e = (K.ek || []).filter(function (x) { return x.id === p.slice(1).join(':'); })[0];
      if (!e || !e.secenekler || e.secenekler.length < 2) return null;
      var dog = e.secenekler[e.dogru]; if (dog == null) return null;
      q = secenekKur(r, dog, e.secenekler.filter(function (x, j) { return j !== e.dogru; }));
      q.soru = e.soru; q.aciklama = e.aciklama || ''; q.kaynak = e.kaynak || '';
    } else return null;
    if (!q || !q.soru || q.secenekler.length < 2) return null;
    q.id = id; q.kat = kat;
    return q;
  }
  // Bir kategoriden rastgele soru kimliği (kat boşsa bütün kategorilerden)
  function soruSec(K, kat, r) {
    r = r || Math.random;
    var katlar = kat ? [kat] : KATEGORILER.filter(function (k) { return kategoriVar(K, k); });
    if (!katlar.length) return null;
    var k = sec(r, katlar);
    if (k === 'terim' || k === 'kisaltma' || k === 'ingilizce') { var l = uygunTerimler(K, k); return l.length >= 4 ? k + ':' + sec(r, l).id : null; }
    if (k === 'derece') { var ad = sec(r, Object.keys(DERECE_ARALIK)), a = DERECE_ARALIK[ad], lo = a[0] + 1, hi = Math.min(a[1], 110) - 1; return 'derece:' + (lo + Math.floor(r() * (hi - lo + 1))); }
    if (k === 'timpan') { var tip = sec(r, Object.keys(TIMPAN_ORNEK)), o = sec(r, TIMPAN_ORNEK[tip]); return 'timpan:' + o[0] + ':' + o[1]; }
    if (k === 'ek') { return (K.ek || []).length ? 'ek:' + sec(r, K.ek).id : null; }
    var anah = Object.keys(SABIT).filter(function (x) { return SABIT[x][3] === k; });
    return anah.length ? k + ':' + sec(r, anah) : null;
  }
  function kategoriVar(K, k) {
    if (k === 'terim' || k === 'kisaltma' || k === 'ingilizce') return uygunTerimler(K, k).length >= 4;
    if (k === 'derece' || k === 'timpan') return !!K.OH;
    if (k === 'ek') return !!(K.ek && K.ek.length);
    return Object.keys(SABIT).some(function (x) { return SABIT[x][3] === k; });
  }

  var api = {
    rastgele: rastgele, sdHesap: sdHesap, srtHesap: srtHesap, sonYari: sonYari, srtOneri: srtOneri, srtUyum: srtUyum,
    ABR_SENARYO: ABR_SENARYO, ABR_TOLERANS: ABR_TOLERANS, ABR_SURE: ABR_SURE, abrVaka: abrVaka, abrIz: abrIz, abrTepeBul: abrTepeBul, abrKontrol: abrKontrol, abrAraSureler: abrAraSureler,
    HAVA_F: HAVA_F, KEMIK_F: KEMIK_F, odyogramUret: odyogramUret, maskesizGorunum: maskesizGorunum, maskeGerekenler: maskeGerekenler,
    KATEGORILER: KATEGORILER, soruUret: soruUret, soruSec: soruSec, kategoriVar: kategoriVar, yaz: yaz
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else kok.AlistirmaHesap = api;
})(this);
