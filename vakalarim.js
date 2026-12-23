/* Vakalarım: odyometri vaka kayıtları.
   Kayıtlar yalnızca bu cihazda (tarayıcının yerel deposunda) tutulur, sunucuya gönderilmez; istisna isteğe bağlı eşitleme (vaka-esitle.js) ve Odyo-DETECT arşivi (CLAUDE.md §5, §8).
   Bölümler: sabitler → veri temizleme → veri katmanı (VakaDeposu) → form → liste ve ayrıntı → yedekleme. */
(function () {
  'use strict';
  var U = window.OdyoUI;
  if (!U || !document.getElementById('vakalarim')) return;
  var h = U.h, $ = U.$;
  var Hesap = window.OdyoHesap;   // hesaplama kuralları: odyo-hesap.js
  var TESTLER = window.VakaTestleri || [];   // 2. adımın ek testleri (vaka-testler.js): timpanometri, ...

  /* ---------- sabitler ---------- */
  var ANA_FREKANSLAR = [125, 250, 500, 1000, 2000, 4000, 8000];
  var ARA_FREKANSLAR = [750, 1500, 3000, 6000];
  var TUM_FREKANSLAR = ANA_FREKANSLAR.concat(ARA_FREKANSLAR).sort(function (a, b) { return a - b; });
  var DB_EN_AZ = -10, DB_EN_COK = 120;          // dB HL giriş aralığı (tam sayı, 1'er dB)
  var KULAKLAR = ['sag', 'sol'], YOLLAR = ['hava', 'kemik'];
  var KULAK_AD = { sag: 'Sağ', sol: 'Sol' }, YOL_AD = { hava: 'Hava', kemik: 'Kemik' };
  var HATIRLATMA_ARALIGI = 10;                  // her 10 yeni kayıtta bir "yedek al" hatırlatması
  var SAYAC_ANAHTAR = 'odybot:yedekSayac', KAPALI_ANAHTAR = 'odybot:hatirlatmaKapali';

  // Ek ölçümler (hepsi isteğe bağlı). Konuşma alanları v.konusma[kulak], MCL/UCL v.mcl[kulak] / v.ucl[kulak] içinde.
  var EK_ALANLAR = [
    { ad: 'srt', baslik: 'SRT', enAz: -10, enCok: 120, birim: 'dB' },
    { ad: 'sds', baslik: 'SDS / WRS', enAz: 0, enCok: 100, birim: '%' },
    { ad: 'sunum', baslik: 'Sunum düzeyi', enAz: -10, enCok: 120, birim: 'dB' },
    { ad: 'mcl', baslik: 'MCL', enAz: -10, enCok: 120, birim: 'dB' },
    { ad: 'ucl', baslik: 'UCL', enAz: -10, enCok: 120, birim: 'dB' }
  ];
  var KONUSMA_ALANLARI = ['srt', 'sds', 'sunum', 'maskeli', 'uclYok'];
  var WEBER_AD = { orta: 'Orta', sag: 'Sağ', sol: 'Sol', yapilmadi: 'Yapılmadı' };
  var RINNE_AD = { pozitif: 'Pozitif', negatif: 'Negatif', yapilmadi: 'Yapılmadı' };
  function ekDeger(v, alan, k) {
    if (KONUSMA_ALANLARI.indexOf(alan) !== -1) return v.konusma && v.konusma[k] ? v.konusma[k][alan] : undefined;
    return v[alan] && typeof v[alan] === 'object' ? v[alan][k] : undefined;
  }
  function ekYaz(v, alan, k, x) {
    if (KONUSMA_ALANLARI.indexOf(alan) !== -1) {
      v.konusma = v.konusma || {}; v.konusma[k] = v.konusma[k] || {}; v.konusma[k][alan] = x;
    } else { v[alan] = v[alan] || {}; v[alan][k] = x; }
  }
  function ekVarMi(v) {
    if (v.weber) return true;
    return KULAKLAR.some(function (k) {
      return (v.rinne && v.rinne[k]) || ekDeger(v,'uclYok',k) || ekDeger(v, 'maskeli', k) || EK_ALANLAR.some(function (a) { return ekDeger(v, a.ad, k) != null; });
    });
  }
  function ekMetni(a, x) { return x == null ? '' : (a.birim === '%' ? '%' + x : x + ' dB'); }

  function araMi(f) { return ARA_FREKANSLAR.indexOf(+f) !== -1; }
  function yeniId() { return 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function ayarOku(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function ayarYaz(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, String(v)); } catch (e) { /* önemsiz ayar */ } }

  /* ---------- dB değeri okuma ----------
     Boş → { bos: true } (hata değil). Geçerli tam sayı → { deger }. Değilse → { hata: 'kısa uyarı' }. */
  function sayiOku(metin, enAz, enCok) {
    var s = String(metin == null ? '' : metin).trim().replace('−', '-');
    if (s === '') return { bos: true };
    if (!/^-?\d+$/.test(s)) return { hata: 'Tam sayı gir.' };
    var n = parseInt(s, 10);
    if (n < enAz || n > enCok) return { hata: enAz + ' ile ' + enCok + ' arasında olmalı.' };
    return { deger: n };
  }
  function alanOku(el, enAz, enCok) {
    if (el.validity && el.validity.badInput) return { hata: 'Geçerli bir sayı gir.' };
    return sayiOku(el.value, enAz, enCok);
  }

  /* ---------- veri temizleme ----------
     Her kayıt yazılmadan ve okunmadan önce buradan geçer. Eski "Geçmiş" kayıtlarını (etiket, not) yeni biçime taşır.
     kati = true (yedekten geri yükleme): en küçük sorunda hata fırlatır, hiçbir şey yazılmaz.
     kati = false (cihazdaki kayıtlar): bozuk parçayı atlar, kaydın geri kalanını korur. */
  function metinAl(x, max) { return typeof x === 'string' ? x.trim().slice(0, max) : ''; }
  function tarihAl(x) { return typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : ''; }
  function zamanAl(x) { return typeof x === 'number' && isFinite(x) && x > 0 ? x : 0; }
  function tamSayiMi(n, a, b) { return typeof n === 'number' && Math.floor(n) === n && n >= a && n <= b; }

  function temizle(v, idVarsayilan, kati) {
    function sorun(m) { if (kati) throw new Error(m); }
    if (!v || typeof v !== 'object' || Array.isArray(v)) { sorun('kayıt biçimi yanlış'); return null; }
    var kimlik = metinAl(v.kimlik != null ? v.kimlik : v.etiket, 40);
    if (!kimlik) { sorun('vaka kimliği yok'); kimlik = 'Adsız vaka'; }
    var id = typeof v.id === 'string' && /^[\w-]{1,64}$/.test(v.id) ? v.id : (idVarsayilan || yeniId());
    var simdi = Date.now();
    var out = {
      id: id, surum: 1, kimlik: kimlik,
      tarih: tarihAl(v.tarih),
      notlar: metinAl(v.notlar != null ? v.notlar : v.not, 2000),
      olusturma: zamanAl(v.olusturma) || simdi,
      guncelleme: zamanAl(v.guncelleme) || zamanAl(v.olusturma) || simdi,
      esik: { sag: { hava: {}, kemik: {} }, sol: { hava: {}, kemik: {} } }
    };
    if (v.tarih != null && v.tarih !== '' && !out.tarih) sorun('tarih okunamadı');
    var esik = v.esik;
    if (esik != null && (typeof esik !== 'object' || Array.isArray(esik))) { sorun('eşik verisi okunamadı'); esik = null; }
    esik = esik || {};
    KULAKLAR.forEach(function (k) {
      YOLLAR.forEach(function (y) {
        var kaynak = esik[k] && esik[k][y];
        if (kaynak == null) return;
        if (typeof kaynak !== 'object' || Array.isArray(kaynak)) { sorun(KULAK_AD[k] + ' ' + YOL_AD[y].toLowerCase() + ' yolu okunamadı'); return; }
        Object.keys(kaynak).forEach(function (f) {
          var ad = KULAK_AD[k] + ' ' + YOL_AD[y].toLowerCase() + ' yolu ' + f + ' Hz';
          if (TUM_FREKANSLAR.indexOf(+f) === -1) { sorun(ad + ': tanınmayan frekans'); return; }
          var e = kaynak[f];
          if (!e || typeof e !== 'object' || !tamSayiMi(e.db, DB_EN_AZ, DB_EN_COK)) { sorun(ad + ': değer geçersiz'); return; }
          var t = { db: e.db };
          if (e.maskeli === true) {
            t.maskeli = true;
            if (e.maskDb != null) {
              if (tamSayiMi(e.maskDb, DB_EN_AZ, DB_EN_COK)) t.maskDb = e.maskDb;
              else sorun(ad + ': maskeleme düzeyi geçersiz');
            }
          }
          if (e.nr === true) t.nr = true;
          out.esik[k][y][String(+f)] = t;
        });
      });
    });
    // ek ölçümler
    KULAKLAR.forEach(function (k) {
      EK_ALANLAR.forEach(function (a) {
        var x = ekDeger(v, a.ad, k);
        if (x == null || x === '') return;
        if (!tamSayiMi(x, a.enAz, a.enCok)) { sorun(KULAK_AD[k] + ' ' + a.baslik + ' değeri geçersiz'); return; }
        ekYaz(out, a.ad, k, x);
      });
      if (ekDeger(v,'uclYok',k) === true && ekDeger(out,'ucl',k)==null) ekYaz(out,'uclYok',k,true);
      if (ekDeger(v, 'maskeli', k) === true) ekYaz(out, 'maskeli', k, true);
      // SD / SRT hesaplayıcıdan aktarılan ayrıntılar (2026-12-08): sdSay {d, t} (doğru / verilen kelime), srtDuzey [[dB, doğru, verilen], ...] (sunuş sırasıyla)
      var kn = v.konusma && v.konusma[k];
      if (kn && kn.sdSay != null && out.konusma && out.konusma[k] && out.konusma[k].sds != null) {
        var sy = kn.sdSay;
        if (sy && tamSayiMi(sy.t, 1, 200) && tamSayiMi(sy.d, 0, sy.t)) out.konusma[k].sdSay = { d: sy.d, t: sy.t };
        else sorun(KULAK_AD[k] + ' SD kelime sayıları geçersiz');
      }
      if (kn && kn.srtDuzey != null && out.konusma && out.konusma[k] && out.konusma[k].srt != null) {
        if (!Array.isArray(kn.srtDuzey)) sorun(KULAK_AD[k] + ' SRT düzeyleri geçersiz');
        else {
          var dl = kn.srtDuzey.filter(function (x) { return Array.isArray(x) && tamSayiMi(x[0], DB_EN_AZ, DB_EN_COK) && tamSayiMi(x[2], 1, 200) && tamSayiMi(x[1], 0, x[2]); })
            .slice(0, 30).map(function (x) { return [x[0], x[1], x[2]]; });
          if (dl.length) out.konusma[k].srtDuzey = dl;
        }
      }
      var r = v.rinne && v.rinne[k];
      if (r != null && r !== '') {
        if (RINNE_AD[r]) { out.rinne = out.rinne || {}; out.rinne[k] = r; } else sorun(KULAK_AD[k] + ' Rinne değeri geçersiz');
      }
    });
    if (v.weber != null && v.weber !== '') {
      if (WEBER_AD[v.weber]) out.weber = v.weber; else sorun('Weber değeri geçersiz');
    }
    // Eski kayıt: ABR kayıt fotoğrafları (abr.fotolar) 2026-12-05'ten beri "Diğer test görüntüleri" (ekler) alanında
    if (v.ekler == null && v.abr && typeof v.abr === 'object' && Array.isArray(v.abr.fotolar)) v = Object.assign({}, v, { ekler: v.abr.fotolar });
    // ek testler (her biri kendi alanını doğrular; yoksa kayda yazılmaz)
    TESTLER.forEach(function (m) { var x = m.temizle(v[m.alan], sorun); if (x !== undefined) out[m.alan] = x; });
    if (v.sanal === true) out.sanal = true;   // Sanal kabinden kaydedilen kurgusal vaka (2026-12-07; kişisel veri değil)
    if (v.favori === true) out.favori = true;   // Favori vaka (2026-12-09; kişisel veri değil): listede yıldız, ana sayfada "Favori vakalarım" rafı
    return out;
  }

  /* ---------- veri katmanı ----------
     Ekran kodu yalnızca bu arayüzü kullanır: hepsi(), kaydet(v), sil(id), hepsiniYaz(liste), degisince(fn).
     Hepsi Promise döner. Şimdilik içi localStorage ("odybot:vakalar"). Fotoğraf eklenince yalnızca bu bölümün içi
     IndexedDB'ye çevrilir; ekran kodu değişmez. */
  var VakaDeposu = (function () {
    var ANAHTAR = 'odybot:vakalar';
    var dinleyiciler = [];
    function hamOku() {
      var ham = localStorage.getItem(ANAHTAR);
      if (!ham) return {};
      var o;
      try { o = JSON.parse(ham); } catch (e) {
        // Bozuk veri: üzerine yazmadan önce bir kopyasını sakla, yazmayı engelle.
        try { if (!localStorage.getItem(ANAHTAR + '-bozuk')) localStorage.setItem(ANAHTAR + '-bozuk', ham); } catch (e2) {}
        throw new Error('Kayıtlı veri okunamadı.');
      }
      return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
    }
    function listeOku() {
      var o = hamOku();
      return Object.keys(o).map(function (id) { return temizle(o[id], id, false); }).filter(Boolean);
    }
    function yaz(liste) {
      var o = {};
      liste.forEach(function (v) { o[v.id] = v; });
      // Tek bir yazma işlemi: başarısız olursa (depolama dolu) eski veri olduğu gibi kalır.
      localStorage.setItem(ANAHTAR, JSON.stringify(o));
    }
    function bildir(esitleme) { dinleyiciler.forEach(function (f) { try { f(!!esitleme); } catch (e) {} }); }
    // Silinen vakaların izi (vaka-esitle.js hesapla eşitlerken sunucudaki kopyayı da siler): { kimlik: zaman }
    var SILINEN = 'odybot:vakaSilinen';
    function silinenEkle(idler) {
      if (!idler.length) return;
      try { var o = JSON.parse(localStorage.getItem(SILINEN) || '{}'); var t = Date.now(); idler.forEach(function (id) { o[id] = t; }); localStorage.setItem(SILINEN, JSON.stringify(o)); } catch (e) {}
    }
    function dene(fn) { try { return Promise.resolve(fn()); } catch (e) { return Promise.reject(e); } }
    window.addEventListener('storage', function (e) { if (e.key === ANAHTAR) bildir(); });
    return {
      hepsi: function () { return dene(listeOku); },
      kaydet: function (v) {
        return dene(function () {
          var l = listeOku().filter(function (x) { return x.id !== v.id; });
          l.push(temizle(v, v.id, false)); yaz(l); bildir(); return v;
        });
      },
      sil: function (id) {
        return dene(function () { yaz(listeOku().filter(function (x) { return x.id !== id; })); silinenEkle([id]); bildir(); });
      },
      silCoklu: function (idler) {   // listede seçilen vakalar tek yazmada silinir
        return dene(function () { yaz(listeOku().filter(function (x) { return idler.indexOf(x.id) === -1; })); silinenEkle(idler); bildir(); });
      },
      // esitleme = true: hesapla eşitlemeden gelen yazma (silinme izi bırakmaz, eşitlemeyi yeniden tetiklemez)
      hepsiniYaz: function (liste, esitleme) {
        return dene(function () {
          var yeni = liste.map(function (v) { return temizle(v, v.id, false); });
          if (!esitleme) { var kalan = {}; yeni.forEach(function (v) { kalan[v.id] = 1; }); silinenEkle(listeOku().map(function (v) { return v.id; }).filter(function (id) { return !kalan[id]; })); }
          yaz(yeni); bildir(esitleme);
        });
      },
      silinenler: function () { try { return JSON.parse(localStorage.getItem(SILINEN) || '{}'); } catch (e) { return {}; } },
      silinenTemizle: function (idler) {
        try { var o = JSON.parse(localStorage.getItem(SILINEN) || '{}'); idler.forEach(function (id) { delete o[id]; }); localStorage.setItem(SILINEN, JSON.stringify(o)); } catch (e) {}
      },
      degisince: function (fn) { dinleyiciler.push(fn); }
    };
  })();
  window.VakaDeposu = VakaDeposu;

  function siralaVakalar(l) {
    return l.slice().sort(function (a, b) {
      if (a.tarih !== b.tarih) return (b.tarih || '') < (a.tarih || '') ? -1 : 1;
      return (b.olusturma || 0) - (a.olusturma || 0);
    });
  }
  function esikSayisi(v, k) {
    var n = 0;
    YOLLAR.forEach(function (y) { n += Object.keys((v.esik && v.esik[k] && v.esik[k][y]) || {}).length; });
    return n;
  }
  function esikMetni(e) {
    if (!e) return '';
    return e.db + (e.nr ? ' NR' : '') + (e.maskeli ? ' M' + (e.maskDb != null ? '(' + e.maskDb + ')' : '') : '');
  }

  /* ---------- odyogram çizimi (SVG) ----------
     Yatay eksen frekans (logaritmik, oktav aralıklı), dikey eksen dB HL (ters: küçük değerler üstte).
     Renkler CSS değişkenlerinden gelir (sağ kırmızı --right, sol mavi --left).
     Çizgiler (proje sahibinin kuralı, 2026-11-09): hava yolu DÜZ, kemik yolu KESİKLİ çizgi; iki kulakta da aynı.
     Çizgi yalnızca komşu dolu noktaları birleştirir:
     - Arada boş bırakılmış bir ANA frekans varsa çizgi kopar (boş frekans atlanmaz).
     - Ara frekanslar (750, 1500, 3000, 6000) isteğe bağlı ölçüldüğü için boş olmaları çizgiyi koparmaz.
     - NR (yanıt yok) noktaları çizgiye bağlanmaz (yaygın odyogram kuralı); NR_CIZGIYE_BAGLA ile değiştirilebilir. */
  var NR_CIZGIYE_BAGLA = false;
  var NORMAL_BANT = [-10, 25];
  var SVGNS = 'http://www.w3.org/2000/svg';
  function s(tag, attrs, kids) {
    var e = document.createElementNS(SVGNS, tag);
    if (attrs) for (var k in attrs) { if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function yuvarla(n) { return Math.round(n * 10) / 10; }
  function nokta(dizi) { return dizi.map(function (p) { return yuvarla(p[0]) + ',' + yuvarla(p[1]); }).join(' '); }

  // Tek bir odyogram sembolü. x, y: frekans çizgisi ve dB konumu; r: boyut.
  function sembolCiz(g, x, y, kulak, yol, maskeli, nr, r) {
    var c = 'os ' + kulak, d = kulak === 'sag' ? -1 : 1;
    var sx = x;
    if (yol === 'hava') {
      if (kulak === 'sag' && !maskeli) g.appendChild(s('circle', { 'class': c, cx: yuvarla(x), cy: yuvarla(y), r: yuvarla(r) }));
      else if (kulak === 'sag') g.appendChild(s('polygon', { 'class': c, points: nokta([[x, y - r * 1.15], [x - r * 1.1, y + r * 0.8], [x + r * 1.1, y + r * 0.8]]) }));
      else if (!maskeli) {
        g.appendChild(s('line', { 'class': c, x1: yuvarla(x - r * 0.85), y1: yuvarla(y - r * 0.85), x2: yuvarla(x + r * 0.85), y2: yuvarla(y + r * 0.85) }));
        g.appendChild(s('line', { 'class': c, x1: yuvarla(x - r * 0.85), y1: yuvarla(y + r * 0.85), x2: yuvarla(x + r * 0.85), y2: yuvarla(y - r * 0.85) }));
      } else g.appendChild(s('rect', { 'class': c, x: yuvarla(x - r * 0.9), y: yuvarla(y - r * 0.9), width: yuvarla(r * 1.8), height: yuvarla(r * 1.8) }));
    } else {
      // Kemik yolu: sağ "<" / "[" çizginin solunda, sol ">" / "]" sağında.
      sx = x + d * r * 1.3;
      var acik = sx - d * r * 0.5, uc = sx + d * r * 0.5;     // açık uç ve sivri uç
      if (!maskeli) g.appendChild(s('polyline', { 'class': c, points: nokta([[acik, y - r], [uc, y], [acik, y + r]]) }));
      else g.appendChild(s('polyline', { 'class': c, points: nokta([[acik, y - r * 1.1], [uc, y - r * 1.1], [uc, y + r * 1.1], [acik, y + r * 1.1]]) }));
    }
    if (nr) {
      // Yanıt yok: sembolden aşağı eğik ok (sağ kulakta sola, sol kulakta sağa).
      var x1 = sx + d * r * 0.7, y1 = y + r * 0.7, tx = sx + d * r * 2, ty = y + r * 2.3;
      g.appendChild(s('polyline', { 'class': c, points: nokta([[x1, y1], [tx, ty]]) }));
      g.appendChild(s('polyline', { 'class': c, points: nokta([[tx - d * r * 0.9, ty], [tx, ty], [tx, ty - r * 0.9]]) }));
    }
  }

  // vaka: { esik }, secenek: { kulaklar: ['sag','sol'], kucuk: true/false }
  function cizOdyogram(v, secenek) {
    secenek = secenek || {};
    var kucuk = !!secenek.kucuk, kulaklar = secenek.kulaklar || KULAKLAR;
    var W = kucuk ? 180 : 360, H = kucuk ? 158 : 324;
    var L = kucuk ? 4 : 32, R = kucuk ? 4 : 8, T = kucuk ? 4 : 22, B = kucuk ? 12 : 22, pad = kucuk ? 8 : 14;   // altta NR okları için boşluk
    var r = kucuk ? 4.2 : 5.5;
    function xK(f) { return L + pad + (Math.log(f / 125) / Math.LN2) / 6 * (W - L - R - 2 * pad); }
    function yK(db) { return T + (db - DB_EN_AZ) / (DB_EN_COK - DB_EN_AZ) * (H - T - B); }
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, 'class': 'odyogram' + (kucuk ? ' kucuk' : ''), role: 'img' });
    svg.setAttribute('aria-label', kucuk ? 'Küçük odyogram' : 'Odyogram' + (kulaklar.length === 1 ? ' (' + KULAK_AD[kulaklar[0]] + ' kulak)' : ''));
    // normal işitme bandı ve çerçeve
    svg.appendChild(s('rect', { 'class': 'og-bant', x: L, y: yuvarla(yK(NORMAL_BANT[0])), width: W - L - R, height: yuvarla(yK(NORMAL_BANT[1]) - yK(NORMAL_BANT[0])) }));
    // yatay çizgiler (her 10 dB) ve dB yazıları
    for (var db = DB_EN_AZ; db <= DB_EN_COK; db += 10) {
      if (kucuk && db % 20 !== 0) continue;
      svg.appendChild(s('line', { 'class': 'og-cizgi' + (db === 0 ? ' og-sifir' : ''), x1: L, x2: W - R, y1: yuvarla(yK(db)), y2: yuvarla(yK(db)) }));
      if (!kucuk) svg.appendChild(s('text', { 'class': 'og-yazi', x: L - 4, y: yuvarla(yK(db) + 3), 'text-anchor': 'end', text: String(db) }));
    }
    // dikey çizgiler: ana frekanslar düz, ara frekanslar kesikli
    TUM_FREKANSLAR.forEach(function (f) {
      if (kucuk && araMi(f)) return;
      svg.appendChild(s('line', { 'class': 'og-cizgi' + (araMi(f) ? ' og-ara' : ''), x1: yuvarla(xK(f)), x2: yuvarla(xK(f)), y1: T, y2: H - B }));
      if (!kucuk && !araMi(f)) svg.appendChild(s('text', { 'class': 'og-yazi', x: yuvarla(xK(f)), y: T - 8, 'text-anchor': 'middle', text: String(f) }));
    });
    if (!kucuk) svg.appendChild(s('text', { 'class': 'og-yazi og-birim', x: 2, y: T - 8, text: 'dB HL' }));
    svg.appendChild(s('rect', { 'class': 'og-cerceve', x: L, y: T, width: W - L - R, height: H - T - B }));
    if (!kucuk) {   // dokunarak giriş için ters dönüşüm: SVG koordinatı → en yakın görünen frekans ve 5 dB'ye yuvarlanmış düzey
      svg.odyoKulak = kulaklar.length === 1 ? kulaklar[0] : null;
      svg.odyoTers = function (x, y) {
        if (x < L - 6 || x > W - R + 6 || y < T - 12 || y > H - B + 12) return null;
        var oktav = (x - L - pad) / (W - L - R - 2 * pad) * 6, ara = !!($('v-ara') && $('v-ara').checked), en = null, fark = 1e9;
        TUM_FREKANSLAR.forEach(function (f) {
          if (araMi(f) && !ara) return;
          var d = Math.abs(Math.log(f / 125) / Math.LN2 - oktav); if (d < fark) { fark = d; en = f; }
        });
        var db = DB_EN_AZ + (y - T) / (H - T - B) * (DB_EN_COK - DB_EN_AZ);
        db = Math.max(DB_EN_AZ, Math.min(DB_EN_COK, Math.round(db / 5) * 5));
        return { f: en, db: db };
      };
    }

    var esik = (v && v.esik) || {};
    // Dokunma modunda tuşlar bütün çizgilerin üstünde, bütün sembollerin altında (üst üste binen tuş sembolü örtmesin).
    var tusG = secenek.tus ? s('g', { 'class': 'og-tuslar' }) : null, semG = [];
    kulaklar.forEach(function (k) {
      var g = s('g', { 'class': 'og-kulak ' + k }), gs = tusG ? s('g', { 'class': 'og-kulak ' + k }) : g;
      // çizgiler: hava yolu düz, kemik yolu kesikli (iki kulakta da; renk kulağı gösterir).
      // Kemik çizgisi, sembollerin kaydırıldığı konumdan geçer (sağ solda, sol sağda).
      YOLLAR.forEach(function (y) {
        var yolV = (esik[k] && esik[k][y]) || {};
        var kayma = y === 'kemik' ? (k === 'sag' ? -1 : 1) * r * 1.3 : 0;
        var parca = [], parcalar = [parca];
        TUM_FREKANSLAR.forEach(function (f) {
          var e = yolV[String(f)];
          if (!e) { if (!araMi(f)) { parca = []; parcalar.push(parca); } return; }   // boş ana frekans: çizgi kopar
          if (e.nr && !NR_CIZGIYE_BAGLA) { parca = []; parcalar.push(parca); return; }
          parca.push([xK(f) + kayma, yK(e.db)]);
        });
        parcalar.forEach(function (p) {
          if (p.length > 1) g.appendChild(s('polyline', { 'class': 'og-hat ' + k + ' ' + y, points: nokta(p) }));
        });
      });
      // semboller
      YOLLAR.forEach(function (y) {
        var yolV = (esik[k] && esik[k][y]) || {};
        TUM_FREKANSLAR.forEach(function (f) {
          var e = yolV[String(f)];
          if (!e) return;
          if (tusG) {   // dokunma modu: sembol yuvarlak bir tuşun üstünde (sürüklenebildiği belli olsun)
            var tx = y === 'kemik' ? xK(f) + (k === 'sag' ? -1 : 1) * r * 1.3 : xK(f);
            tusG.appendChild(s('circle', { 'class': 'og-tus ' + k, cx: yuvarla(tx), cy: yuvarla(yK(e.db)), r: yuvarla(r * 1.85) }));
          }
          sembolCiz(gs, xK(f), yK(e.db), k, y, !!e.maskeli, !!e.nr, r);
        });
      });
      svg.appendChild(g);
      if (gs !== g) semG.push(gs);
    });
    if (tusG) { svg.appendChild(tusG); semG.forEach(function (x) { svg.appendChild(x); }); }
    return svg;
  }

  // Lejanttaki küçük semboller (index.html'deki data-sembol yer tutucularına çizilir).
  // Aynı çizim çıktı dosyasında da kullanılır (cikti.js); bu yüzden sembol tanımı ve yazısı LEJANT listesinde tutulur.
  function lejantSembol(tanim) {
    var p = tanim.split(' ');
    var svg = s('svg', { viewBox: '0 0 28 22', 'class': 'lj-svg', 'aria-hidden': 'true' });
    if (p[0] === 'hat') svg.appendChild(s('line', { 'class': 'og-hat notr ' + p[1], x1: 2, y1: 11, x2: 26, y2: 11 }));
    else if (p[0] === 'bant') svg.appendChild(s('rect', { 'class': 'og-bant og-bant-lj', x: 2, y: 4, width: 24, height: 14 }));
    else if (p[0] === 'nr') { var g1 = s('g'); sembolCiz(g1, 14, 6, 'sag', 'hava', false, true, 4.5); g1.setAttribute('class', 'og-kulak notr'); svg.appendChild(g1); }
    else { var g2 = s('g'); sembolCiz(g2, p[1] === 'kemik' ? 14 - (p[0] === 'sag' ? -1 : 1) * 6 : 14, 11, p[0], p[1], p[2] === '1', false, 5.5); svg.appendChild(g2); }
    return svg;
  }
  var LEJANT = [];
  document.querySelectorAll('#v-grafik [data-sembol]').forEach(function (yer) {
    var tanim = yer.getAttribute('data-sembol');
    LEJANT.push({ tanim: tanim, yazi: yer.nextElementSibling });   // yazı canlı okunur (yönetici düzenleyebilir)
    yer.replaceWith(lejantSembol(tanim));
  });

  /* ---------- form: eşik satırları ---------- */
  var alanlar = { sag: { hava: {}, kemik: {} }, sol: { hava: {}, kemik: {} } };
  var seciliKulak = 'sag', duzenlenen = null, formDegisti = false;

  function basili(b) { return b.getAttribute('aria-pressed') === 'true'; }
  function bas(b, on) { b.setAttribute('aria-pressed', on ? 'true' : 'false'); }

  /* Eşik tablosu (2026-11-17): kulak başına bir tablo; sütunlar frekans, satırlar hava ve kemik.
     Her hücre bir sayı kutusu. "Maskeli" ve "Yanıt yok" düğmeleri seçili hücreye uygulanır; maskeleme düzeyi
     (isteğe bağlı) seçili maskeli hücre için tablonun altındaki tek kutuya yazılır. "Sonraki" sıradaki frekansa geçer.
     Kayıt biçimi değişmedi: esik.{kulak}.{yol}.{Hz} = { db, maskeli, maskDb, nr }. */
  var secili = null;   // seçili hücre (alan nesnesi)
  function frekansYazi(f) { return f >= 1000 ? String(f / 1000).replace('.', ',') + 'k' : String(f); }
  function hucreOlustur(k, y, f) {
    var id = 'v-' + k + '-' + y + '-' + f;
    var ad = KULAK_AD[k] + ' kulak ' + YOL_AD[y].toLowerCase() + ' yolu ' + f + ' Hz';
    var giris = h('input', { id: id, 'class': 'db hucre-giris', type: 'number', step: '1', min: String(DB_EN_AZ), max: String(DB_EN_COK), enterkeyhint: 'next', 'aria-label': ad + ' (dB HL)' });
    var isaret = h('span', { 'class': 'hucre-isaret', 'aria-hidden': 'true' });
    var td = h('td', { 'class': 'hucre' + (araMi(f) ? ' ara' : '') }, [giris, isaret]);
    var a = { giris: giris, td: td, isaret: isaret, ad: ad, maskeli: false, nr: false, maskMetin: '', hata: '', k: k, y: y, f: f };
    // Hücre odaklanınca, dokununca ya da yazılınca seçili olur.
    giris.addEventListener('focus', function () { if (secili !== a) hucreSec(a); });
    giris.addEventListener('pointerdown', function () { if (secili !== a) hucreSec(a); });
    giris.addEventListener('input', function () { if (secili !== a) hucreSec(a); alanDogrula(a); formDegisti = true; formdanCiz(); araclariCiz(); });
    giris.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); sonraki(); } });
    alanlar[k][y][f] = a;
    return td;
  }
  document.querySelectorAll('#v-form .esik-blok').forEach(function (blok) {
    var k = blok.getAttribute('data-kulak');
    var ust = h('tr', null, [h('th', { 'class': 'kose', scope: 'col', text: 'Hz' })].concat(TUM_FREKANSLAR.map(function (f) {
      return h('th', { scope: 'col', 'class': araMi(f) ? 'ara' : '', 'aria-label': f + ' Hz', text: frekansYazi(f) });
    })));
    var govde = YOLLAR.map(function (y) {
      return h('tr', null, [h('th', { scope: 'row', text: YOL_AD[y] })].concat(TUM_FREKANSLAR.map(function (f) { return hucreOlustur(k, y, f); })));
    });
    blok.appendChild(h('div', { 'class': 'esik-kaydir' }, [
      h('table', { 'class': 'esik-giris ' + k, 'aria-label': KULAK_AD[k] + ' kulak eşikleri (dB HL)' }, [h('thead', null, [ust]), h('tbody', null, govde)])
    ]));
  });
  function herAlan(fn) { KULAKLAR.forEach(function (k) { YOLLAR.forEach(function (y) { TUM_FREKANSLAR.forEach(function (f) { fn(alanlar[k][y][f]); }); }); }); }

  // Hücrenin işaretleri: maskeli (M) ve yanıt yok (NR, aşağı ok) hücrenin köşesinde görünür.
  function hucreIsaret(a) {
    a.td.classList.toggle('m', a.maskeli);
    a.td.classList.toggle('nr', a.nr);
    a.isaret.textContent = (a.maskeli ? 'M' : '') + (a.maskeli && a.nr ? ' ' : '') + (a.nr ? 'NR' : '');
    a.giris.setAttribute('aria-label', a.ad + ' (dB HL)' + (a.maskeli ? ', maskeli' : '') + (a.nr ? ', yanıt yok' : ''));
  }
  function hucreSec(a) {
    if (secili) secili.td.classList.remove('secili');
    secili = a; a.td.classList.add('secili');
    araclariCiz();
  }
  // Tablonun altındaki düğmeler ve maskeleme düzeyi kutusu seçili hücreyi gösterir.
  function araclariCiz() {
    var a = secili && secili.k === seciliKulak ? secili : null;
    $('v-maskeli').disabled = $('v-nr').disabled = !a;
    bas($('v-maskeli'), !!(a && a.maskeli)); bas($('v-nr'), !!(a && a.nr));
    $('v-secili').textContent = a ? 'Seçili: ' + YOL_AD[a.y] + ' yolu, ' + a.f + ' Hz' : 'Bir hücreye dokun.';
    $('v-mask-kutu').hidden = !(a && a.maskeli);
    if (a && document.activeElement !== $('v-mask')) $('v-mask').value = a.maskMetin;
    $('v-mask').setAttribute('aria-label', a ? a.ad + ': maskeleme düzeyi (dB)' : 'Maskeleme düzeyi');
    // Görünen kulağın hatalı hücreleri: kısa liste
    var hatalar = [];
    YOLLAR.forEach(function (y) { TUM_FREKANSLAR.forEach(function (f) { var x = alanlar[seciliKulak][y][f]; if (x.hata) hatalar.push(YOL_AD[x.y] + ' ' + x.f + ' Hz: ' + x.hata); }); });
    $('v-esik-uyari').textContent = hatalar.join(' · ');
  }
  // Düğmeler odağı hücreden almasın (telefonda klavye kapanmasın).
  ['v-maskeli', 'v-nr', 'v-sonraki'].forEach(function (id) { $(id).addEventListener('mousedown', function (e) { e.preventDefault(); }); });
  function hucreyeDon() { if (secili) { try { secili.giris.focus({ preventScroll: true }); } catch (e) {} } }
  $('v-maskeli').addEventListener('click', function () {
    if (!secili) return;
    secili.maskeli = !secili.maskeli; hucreIsaret(secili); alanDogrula(secili);
    formDegisti = true; formdanCiz(); araclariCiz();
    if (!secili.maskeli) hucreyeDon();
  });
  $('v-nr').addEventListener('click', function () {
    if (!secili) return;
    secili.nr = !secili.nr; hucreIsaret(secili); alanDogrula(secili);
    formDegisti = true; formdanCiz(); araclariCiz(); hucreyeDon();
  });
  $('v-mask').addEventListener('input', function () {
    if (!secili) return;
    secili.maskMetin = $('v-mask').value; alanDogrula(secili); formDegisti = true; formdanCiz(); araclariCiz();
  });
  // Sıradaki görünür frekans: aynı satırda sağa; satır bitince kemik satırının başına.
  function gorunurFrekanslar() { return TUM_FREKANSLAR.filter(function (f) { return !araMi(f) || $('v-ara').checked; }); }
  function sonraki() {
    var l = gorunurFrekanslar(), a = secili && secili.k === seciliKulak ? secili : null;
    var y = a ? a.y : 'hava', i = a ? l.indexOf(a.f) + 1 : 0;
    if (i >= l.length) { if (y === 'hava') { y = 'kemik'; i = 0; } else i = l.length - 1; }
    var b = alanlar[seciliKulak][y][l[i]];
    b.giris.focus();
    if (secili !== b) hucreSec(b);
    try { b.td.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) {}
  }
  $('v-sonraki').addEventListener('click', sonraki);

  // Tek hücreyi doğrular; sonucu döndürür ve hücreyi kırmızı yapar ya da düzeltir.
  function alanDogrula(a) {
    var r = alanOku(a.giris, DB_EN_AZ, DB_EN_COK), hata = r.hata || '';
    var mr = a.maskeli ? sayiOku(a.maskMetin, DB_EN_AZ, DB_EN_COK) : { bos: true };
    if (!hata && r.bos && a.nr) hata = 'yanıt yok için cihazın en yüksek düzeyini gir.';
    if (!hata && mr.hata) hata = 'maskeleme düzeyi ' + mr.hata.charAt(0).toLocaleLowerCase('tr') + mr.hata.slice(1);
    a.hata = hata;
    a.giris.classList.toggle('hatali', !!hata);
    a.giris.setAttribute('aria-invalid', hata ? 'true' : 'false');
    return { hata: !!hata, deger: r.deger, maskDb: mr.deger };
  }

  function araGoster(on) {
    $('v-ara').checked = on;
    document.querySelectorAll('#v-form .esik-giris .ara').forEach(function (s) { s.hidden = !on; });
    ayarYaz('odybot:araFrekans', on ? '1' : '0');
  }
  $('v-ara').addEventListener('change', function () { araGoster($('v-ara').checked); });

  function kulakSec(k) {
    seciliKulak = k;
    bas($('v-kulak-sag'), k === 'sag'); bas($('v-kulak-sol'), k === 'sol');
    if ($('v-dokun-durum') && !dokun) { dokunPaletCiz(); if (dokunYol) dokunDurum(); }
    document.querySelectorAll('#v-form .esik-blok').forEach(function (b) { b.hidden = b.getAttribute('data-kulak') !== k; });
    araclariCiz();
  }
  $('v-kulak-sag').addEventListener('click', function () { kulakSec('sag'); });
  $('v-kulak-sol').addEventListener('click', function () { kulakSec('sol'); });

  /* ---------- form: ek ölçümler ---------- */
  document.getElementById("v-konusma-degerleri").addEventListener('change', function () { formDegisti = true; });
  function ekGiris(a, k) { return $('v-ek-' + a.ad + '-' + k); }
  function ekDogrula(a, k) {
    var el = ekGiris(a, k), r = alanOku(el, a.enAz, a.enCok);
    el.classList.toggle('hatali', !!r.hata);
    el.setAttribute('aria-invalid', r.hata ? 'true' : 'false');
    el.nextElementSibling.textContent = r.hata || '';
    return r;
  }
  KULAKLAR.forEach(function (k) {
    EK_ALANLAR.forEach(function (a) {
      var el = ekGiris(a, k);
      el.min = String(a.enAz); el.max = String(a.enCok);
      el.addEventListener('input', function () { ekDogrula(a, k); formDegisti = true; });
    });
  });
  // Tek seçimli düğme grupları (Weber, Rinne). Seçili düğmeye yeniden dokunmak seçimi kaldırır.
  document.querySelectorAll('#v-ek .secim').forEach(function (grp) {
    grp.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var on = !basili(b);
      grp.querySelectorAll('button').forEach(function (x) { bas(x, false); });
      if (on) bas(b, true);
      formDegisti = true;
    });
  });
  function secimOku(id) { var b = $(id).querySelector('button[aria-pressed="true"]'); return b ? b.getAttribute('data-deger') : ''; }
  function secimYaz(id, deger) { $(id).querySelectorAll('button').forEach(function (b) { bas(b, b.getAttribute('data-deger') === deger); }); }
  KULAKLAR.forEach(function (k) {
    var yok=$('v-ucl-yok-'+k), alan=ekGiris({ad:'ucl'},k);
    yok.addEventListener('change',function () { if (yok.checked) { alan.value=''; ekDogrula({ad:'ucl',enAz:-10,enCok:120},k); } });
    alan.addEventListener('input',function () { if (alan.value) yok.checked=false; });
  });
  function ekleriOku(v, hatalar) {
    KULAKLAR.forEach(function (k) {
      EK_ALANLAR.forEach(function (a) {
        var r = ekDogrula(a, k);
        if (r.hata) hatalar.push({ giris: ekGiris(a, k), k: k, f: null, ek: true });
        else if (r.deger != null) ekYaz(v, a.ad, k, r.deger);
      });
      if ($('v-ucl-yok-'+k).checked && ekDeger(v,'ucl',k)==null) ekYaz(v,'uclYok',k,true);
      if ($('v-ek-km-' + k).checked) ekYaz(v, 'maskeli', k, true);
      var ay = formKonusmaEk && formKonusmaEk[k];   // hesaplayıcı ayrıntısı: SDS / SRT değeri formda değişmediyse kalır
      if (ay && ay.sdSay && ay.sds != null && ekDeger(v, 'sds', k) === ay.sds) v.konusma[k].sdSay = ay.sdSay;
      if (ay && ay.srtDuzey && ay.srt != null) {
        // Eski kayıtta raporlanan değer farklı olabilir. İlgisiz düzenlemede ham kaydı koru.
        var rapor = window.AlistirmaHesap.sonYari(ay.srtDuzey);
        var girilen = ekDeger(v, 'srt', k);
        if (girilen === rapor || (girilen == null && rapor == null)) {
          ekYaz(v, 'srt', k, ay.srt);
          v.konusma[k].srtDuzey = ay.srtDuzey;
        }
      }
      var rn = secimOku('v-ek-rinne-' + k);
      if (rn) { v.rinne = v.rinne || {}; v.rinne[k] = rn; }
    });
    var w = secimOku('v-ek-weber');
    if (w) v.weber = w;
  }
  var formKonusmaEk = null;
  function ekleriDoldur(v) {
    formKonusmaEk = {};
    KULAKLAR.forEach(function (k) {
      var kn = v && v.konusma && v.konusma[k];
      if (kn && (kn.sdSay || kn.srtDuzey)) formKonusmaEk[k] = { sds: kn.sds, sdSay: kn.sdSay, srt: kn.srt, srtDuzey: kn.srtDuzey };
    });
    KULAKLAR.forEach(function (k) {
      EK_ALANLAR.forEach(function (a) {
        var el = ekGiris(a, k), x = v ? vakaDegeri(v, a.ad, k) : null;
        el.value = x != null ? String(x) : '';
        el.classList.remove('hatali'); el.nextElementSibling.textContent = '';
      });
      $('v-ucl-yok-'+k).checked = !!(v && ekDeger(v,'uclYok',k));
      $('v-ek-km-' + k).checked = !!(v && ekDeger(v, 'maskeli', k));
      secimYaz('v-ek-rinne-' + k, v && v.rinne ? v.rinne[k] : '');
    });
    secimYaz('v-ek-weber', v ? v.weber : '');
    $('v-ek').open = false;
  }

  // Formdaki değerlerden vaka nesnesi üretir. Hatalı alan varsa listesini de döndürür.
  function formuOku() {
    var v = {
      kimlik: $('v-kimlik').value.trim().slice(0, 40),
      tarih: $('v-tarih').value || U.todayISO(),
      notlar: $('v-notlar').value.trim().slice(0, 2000),
      esik: { sag: { hava: {}, kemik: {} }, sol: { hava: {}, kemik: {} } }
    };
    if (duzenlenen && duzenlenen.sanal) v.sanal = true;   // düzenlemede sanal hasta işareti korunur
    if (duzenlenen && duzenlenen.favori) v.favori = true;   // favori işareti de korunur
    var hatalar = [];
    herAlan(function (a) {
      var r = alanDogrula(a);
      if (r.hata) { hatalar.push(a); return; }
      if (r.deger == null) return;            // boş frekans: kaydedilmez, hiçbir yere girmez
      var e = { db: r.deger };
      if (a.maskeli) { e.maskeli = true; if (r.maskDb != null) e.maskDb = r.maskDb; }
      if (a.nr) e.nr = true;
      v.esik[a.k][a.y][String(a.f)] = e;
    });
    ekleriOku(v, hatalar);
    TESTLER.forEach(function (m) { var x = m.formOku(hatalar); if (x !== undefined) v[m.alan] = x; });
    return { vaka: v, hatalar: hatalar };
  }

  var taslakGeri = null;   // Odyo-DETECT taslağı kaydedilince çağrılır (arşiv katkısı); başka forma geçince silinir
  var formOturumu;
  $('v-konusma').addEventListener('click', function () {
    window.OdyoKonusmaAc(formOturumu, $('v-kimlik').value || 'Yeni vaka', function (paket) {
      var mevcut = {};
      ekleriOku(mevcut, []);
      var eski = window.OdyoVakalar.cakisanKonusma(mevcut, paket);
      if (eski && !confirm('Formdaki bu sonuçlar değiştirilsin mi?\n' + eski)) return false;
      // Yalnızca seçilen alanları güncelle. Diğer girişleri olduğu gibi bırak.
      KULAKLAR.forEach(function (k) {
        var a = paket[k];
        if (!a) return;
        EK_ALANLAR.forEach(function (alan) {
          var yok = alan.ad === 'ucl' && a.uclYok;
          if (!yok && a[alan.ad] == null) return;
          ekGiris(alan,k).value = yok ? '' : a[alan.ad];
          ekDogrula(alan,k);
          if (alan.ad === 'ucl') $('v-ucl-yok-'+k).checked = !!yok;
        });
        var ek = formKonusmaEk[k] || (formKonusmaEk[k] = {});
        if (a.sdSay) { ek.sdSay = a.sdSay; ek.sds = a.sds; }
        if (a.srtDuzey) { ek.srtDuzey = a.srtDuzey; ek.srt = a.srt; }
      });
      formDegisti = true;
      if (U.bildirim) U.bildirim('Sonuçlar forma aktarıldı. Vakayı kaydetmeyi unutma.', 'tamam');
      return true;
    }, true);
  });
  function formuDoldur(v) {
    formOturumu = {};
    taslakGeri = null;
    duzenlenen = v || null;
    $('v-sayfa-ad').textContent = v ? 'Vakayı düzenle' : 'Yeni vaka';
    $('v-kimlik').value = v ? v.kimlik : '';
    $('v-tarih').value = (v && v.tarih) || U.todayISO();
    $('v-notlar').value = v ? v.notlar : '';
    var araVar = false;
    herAlan(function (a) {
      var e = v && v.esik[a.k][a.y][String(a.f)];
      a.giris.value = e ? String(e.db) : '';
      a.maskeli = !!(e && e.maskeli); a.nr = !!(e && e.nr);
      a.maskMetin = e && e.maskDb != null ? String(e.maskDb) : '';
      a.hata = ''; a.giris.classList.remove('hatali'); a.giris.removeAttribute('aria-invalid');
      hucreIsaret(a);
      if (e && araMi(a.f)) araVar = true;
    });
    araGoster(araVar || ayarOku('odybot:araFrekans') === '1');
    ekleriDoldur(v);
    TESTLER.forEach(function (m) { m.formDoldur(v ? v[m.alan] : undefined); });
    if (secili) secili.td.classList.remove('secili');
    secili = null;
    kulakSec('sag');
    $('v-form-msg').textContent = ''; $('v-form-msg').className = 'msg';
    formDegisti = false;
    formdanCiz();
  }

  // Formdaki canlı önizlemeler (odyogram ve sonuç): her girişte formdaki geçerli değerlerle yeniden çizilir.
  function formdanCiz() {
    if (ekran !== 'form') return;
    var v = formuOku().vaka;
    grafikCiz(v); sonucCiz(v);
  }

  /* ---------- sonuç kartı (hesaplar odyo-hesap.js'te) ---------- */
  var ptaTur = ayarOku('odybot:ptaTur') === '3' ? 3 : 4;   // varsayılan 4 frekans (500-1000-2000-4000), proje sahibi 2026-12-04
  function kulakBos(v, k) { return esikSayisi(v, k) === 0; }
  function sonucCiz(v) {
    bas($('v-pta3'), ptaTur === 3); bas($('v-pta4'), ptaTur === 4);
    $('v-pta-frek').textContent = 'Ortalama frekansları: ' + Hesap.PTA_FREKANSLARI[ptaTur].join(', ') + ' Hz';
    var kap = $('v-sonuc-icerik');
    kap.replaceChildren.apply(kap, KULAKLAR.map(function (k) {
      var bas_ = h('div', { 'class': 'og-baslik ' + k, text: KULAK_AD[k] + ' kulak' });
      var satirlar = v ? sonucSatirlari(v, k) : null;
      if (!satirlar) return h('div', { 'class': 'sonuc-kulak ' + k }, [bas_, h('div', { 'class': 'meta', text: 'Bu kulak için değer girilmedi.' })]);
      var dl = h('dl', { 'class': 'sonuc-dl' });
      satirlar.forEach(function (x) { dl.appendChild(h('dt', { text: x[0] })); dl.appendChild(h('dd', { text: x[1], 'class': x[0] === 'Dikkat' ? 'vk-esik-uyari' : '' })); });
      return h('div', { 'class': 'sonuc-kulak ' + k }, [bas_, dl]);
    }));
  }
  // Bir kulağın sonuç satırları [[başlık, değer], ...]; eşik yoksa null. Ekran ve çıktı (cikti.js) ortak kullanır.
  function sonucSatirlari(v, k) {
    if (kulakBos(v, k)) return null;
    var r = Hesap.degerlendir(v.esik[k], ptaTur);
    var satirlar = [
      ['Hava yolu ortalaması', Hesap.ptaMetni(r.hava)],
      ['Kemik yolu ortalaması', Hesap.ptaMetni(r.kemik)]
    ];
    if (r.tip.abg != null) satirlar.push(['Hava-kemik farkı (ABG)', Hesap.sayiYaz(r.tip.abg) + ' dB']);
    satirlar.push(['Derece', r.dereceMetni || '–']);
    satirlar.push(['Tip', r.tip.metin]);
    if (r.uyarilar.length) satirlar.push(['Dikkat', r.uyarilar.join(' ')]);
    return satirlar;
  }
  function ptaSec(n) {
    ptaTur = n; ayarYaz('odybot:ptaTur', n);
    if (ekran === 'form') formdanCiz(); else if (ekran === 'detay' && bul(acikId)) sonucCiz(bul(acikId));
  }
  $('v-pta3').addEventListener('click', function () { ptaSec(3); });
  $('v-pta4').addEventListener('click', function () { ptaSec(4); });

  /* ---------- odyogram paneli: tek / ayrı grafik ---------- */
  var grafikAyri = ayarOku('odybot:grafik') === 'ayri';
  /* ---------- grafiğe dokunarak eşik girme (2026-12-05) ----------
     Formda, anahtar açıkken: dokunulan noktanın en yakın (görünen) frekansı ve 5 dB'ye yuvarlanmış düzeyi tablodaki
     hücreye yazılır; basılı tutup kaydırınca güncellenir; aynı değere dokunup kaldırınca silinir. Kulak tek grafikte
     tablonun seçili kulağı, ayrı grafiklerde dokunulan grafik. Tablo esas kalır (kayıt biçimi aynı). SVG her çizimde
     yenilendiği için dinleyiciler kalıcı kapta (#v-grafik-cizim). */
  // Seçili sembol: kulak + yol + maskeli; ayrıca "yanıt yok" anahtarı. Üstteki sembol tuşlarıyla seçilir.
  var dokunYol = 'hava', dokunMaske = false, dokunNr = false, dokun = null, dokunCizim = 0;
  function dokunAcik() { return ekran === 'form' && $('v-dokun-acik').checked; }
  function DM(k) { var el = document.querySelector('#v-dokun-metinler [data-k="vakalarim.dokun.' + k + '"]'); return el ? el.textContent : k; }
  function dokunTusu(k) { return document.querySelector('#v-dokun-ust [data-tus="' + k + ' ' + dokunYol + ' ' + (dokunMaske ? 1 : 0) + '"]'); }
  function dokunSembolAd() {
    var b = dokunTusu(seciliKulak), ad = b ? b.querySelector('[data-k]').textContent : '';
    if (dokunMaske) ad += ' ' + DM('maskeliEk');
    if (dokunNr) ad += ', ' + DM('nrEk');
    return ad;
  }
  function dokunDurum(t) { dokunPaletCiz(); $('v-dokun-durum').textContent = t || DM(grafikAyri ? 'seciliAyri' : 'secili').replace('{sembol}', dokunSembolAd()); }
  function dokunPaletCiz() {
    if (!dokunYol) return;   // ilk yüklemede (kulakSec erken çağrılır)
    var sec = dokunTusu(seciliKulak);
    document.querySelectorAll('#v-dokun-ust .og-stus').forEach(function (b) { bas(b, b === sec); });
    bas($('v-dokun-nr'), dokunNr);
  }
  function dokunAyarCiz() {
    var acik = $('v-dokun-acik').checked;
    $('v-dokun-ayar').hidden = !acik;
    $('v-dokun-ust').hidden = !acik;
    $('v-grafik-cizim').classList.toggle('dokun-acik', acik);
    dokunPaletCiz(); dokunDurum();
  }
  $('v-dokun-acik').checked = ayarOku('odybot:dokunGiris') === '1';
  $('v-dokun-acik').addEventListener('change', function () { ayarYaz('odybot:dokunGiris', $('v-dokun-acik').checked ? '1' : '0'); dokunAyarCiz(); formdanCiz(); });
  document.querySelectorAll('#v-dokun-ust [data-tus-sembol]').forEach(function (yer) {
    var tn = yer.getAttribute('data-tus-sembol'), svg;
    if (tn === 'nr') {   // yanıt yok: gri daire + aşağı eğik ok, kutuya sığacak biçimde
      svg = s('svg', { viewBox: '0 0 28 22', 'aria-hidden': 'true' });
      var gn = s('g', { 'class': 'og-kulak notr' }); sembolCiz(gn, 10, 7, 'sol', 'hava', false, true, 4); svg.appendChild(gn);
      gn.firstChild && gn.replaceChild(s('circle', { 'class': 'os sol', cx: 10, cy: 7, r: 4 }), gn.firstChild);
      if (gn.childNodes[1] && gn.childNodes[1].tagName === 'line') gn.removeChild(gn.childNodes[1]);
    } else svg = lejantSembol(tn);
    svg.setAttribute('class', 'lj-svg og-stus-svg');
    yer.replaceWith(svg);
  });
  document.querySelectorAll('#v-dokun-ust .og-stus').forEach(function (b) {
    b.addEventListener('click', function () {
      var p = b.getAttribute('data-tus').split(' ');
      dokunYol = p[1]; dokunMaske = p[2] === '1';
      if (p[0] !== seciliKulak) kulakSec(p[0]);   // tablo da o kulağa geçer
      dokunPaletCiz(); dokunDurum();
    });
  });
  $('v-dokun-nr').addEventListener('click', function () { dokunNr = !dokunNr; dokunPaletCiz(); dokunDurum(); });
  // Ekrandaki noktayı (istemci koordinatı) {kulak, frekans, dB}'ye çevirir; grafiğin dışındaysa null.
  function dokunNokta(e, sabitSvg) {
    var svgs = $('v-grafik-cizim').querySelectorAll('svg.odyogram'), svg = null, i;
    if (sabitSvg != null) svg = svgs[sabitSvg];
    else for (i = 0; i < svgs.length; i++) { var r = svgs[i].getBoundingClientRect(); if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) { svg = svgs[i]; break; } }
    if (!svg || !svg.odyoTers) return null;
    var m = svg.getScreenCTM(); if (!m) return null;
    var p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; p = p.matrixTransform(m.inverse());
    var t = svg.odyoTers(p.x, p.y);
    if (!t) return null;
    t.svg = Array.prototype.indexOf.call(svgs, svg);
    t.k = svg.odyoKulak || seciliKulak;
    return t;
  }
  function hucreYaz(a, db) {
    if (db == null) { a.giris.value = ''; a.maskeli = false; a.nr = false; a.maskMetin = ''; }
    else { a.giris.value = String(db); a.maskeli = dokunMaske; a.nr = dokunNr; if (!a.maskeli) a.maskMetin = ''; }
    hucreIsaret(a);
    alanDogrula(a); formDegisti = true;
    if (a.k !== seciliKulak) kulakSec(a.k);
    if (secili !== a) hucreSec(a); else araclariCiz();
    if (!dokunCizim) dokunCizim = requestAnimationFrame(function () { dokunCizim = 0; formdanCiz(); });
  }
  function dokunMetin(a, db) {
    var t = DM(db == null ? 'silindi' : 'eklendi');
    t = t.replace('{kulak}', KULAK_AD[a.k]).replace('{yol}', YOL_AD[a.y].toLowerCase()).replace('{f}', a.f).replace('{db}', db);
    if (db != null) t += (a.maskeli ? ' · ' + DM('maskeliEk') : '') + (a.nr ? ' · ' + DM('nrEk') : '');
    return t;
  }
  var kap_ = $('v-grafik-cizim');
  kap_.addEventListener('pointerdown', function (e) {
    if (!dokunAcik() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    var t = dokunNokta(e); if (!t) return;
    e.preventDefault();
    try { kap_.setPointerCapture(e.pointerId); } catch (x) {}
    var a = alanlar[t.k][dokunYol][t.f], eski = a.giris.value.trim();
    dokun = { id: e.pointerId, svg: t.svg, k: t.k, a: a, sil: eski !== '' && +eski === t.db, oynadi: false, son: t.f + ':' + t.db };
    if (!dokun.sil) { hucreYaz(a, t.db); dokunDurum(dokunMetin(a, t.db)); }
  });
  kap_.addEventListener('pointermove', function (e) {
    if (!dokun || e.pointerId !== dokun.id) return;
    var t = dokunNokta(e, dokun.svg); if (!t) return;
    var anahtar = t.f + ':' + t.db; if (anahtar === dokun.son) return;
    dokun.son = anahtar; dokun.oynadi = true;
    var a = alanlar[dokun.k][dokunYol][t.f];
    dokun.a = a; dokun.sil = false;
    hucreYaz(a, t.db); dokunDurum(dokunMetin(a, t.db));
  });
  function dokunBitir(e) {
    if (!dokun || e.pointerId !== dokun.id) return;
    if (dokun.sil && !dokun.oynadi && e.type === 'pointerup') { hucreYaz(dokun.a, null); dokunDurum(dokunMetin(dokun.a, null)); }
    dokun = null;
  }
  kap_.addEventListener('pointerup', dokunBitir);
  kap_.addEventListener('pointercancel', dokunBitir);

  function grafikCiz(v) {
    bas($('v-tek'), !grafikAyri); bas($('v-ayri'), grafikAyri);
    var kap = $('v-grafik-cizim');
    if (!grafikAyri) { kap.replaceChildren(cizOdyogram(v, { tus: dokunAcik() })); return; }
    kap.replaceChildren.apply(kap, KULAKLAR.map(function (k) {
      return h('div', { 'class': 'og-tek' }, [h('div', { 'class': 'og-baslik ' + k, text: KULAK_AD[k] + ' kulak' }), cizOdyogram(v, { kulaklar: [k], tus: dokunAcik() })]);
    }));
  }
  function grafikDuzeni(ayri) {
    grafikAyri = ayri; ayarYaz('odybot:grafik', ayri ? 'ayri' : 'tek');
    if (ekran === 'form') dokunDurum();
    if (ekran === 'form') formdanCiz(); else if (ekran === 'detay' && bul(acikId)) grafikCiz(bul(acikId));
  }
  $('v-tek').addEventListener('click', function () { grafikDuzeni(false); });
  $('v-ayri').addEventListener('click', function () { grafikDuzeni(true); });

  $('v-form').addEventListener('input', function (e) { if (!e.target.classList.contains('db')) formDegisti = true; });
  // Kaydetme bildirimi: ekranın üstünde kısa süre görünür (app.js OdyoUI.bildirim). Yazılar index.html #v-metinler (yönetici düzenler).
  function BM(ad) { var el = document.querySelector('#v-metinler [data-m="' + ad + '"]'); return el ? el.textContent.trim() : ad; }
  function bildirimGoster(metin, hata) { if (U.bildirim) U.bildirim(metin, hata ? 'hata' : 'tamam'); }
  $('v-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = $('v-form-msg'); msg.className = 'msg'; msg.textContent = '';
    var r = formuOku();
    if (r.hatalar.length) {
      var ilk = r.hatalar[0];
      if (ilk.k !== seciliKulak) kulakSec(ilk.k);
      if (ilk.f != null && araMi(ilk.f) && !$('v-ara').checked) araGoster(true);
      if (ilk.ek) {
        $('v-konusma').click();
        $('v-konusma-degerleri').open = true;
      }
      if (ilk.panel) $(ilk.panel).open = true;
      msg.textContent = 'Kırmızı alanları düzelt (' + r.hatalar.length + ' alan).'; msg.className = 'msg err';
      bildirimGoster(BM('hataAlan').replace('{n}', r.hatalar.length), true);
      ilk.giris.focus();
      araclariCiz();
      return;
    }
    if (!r.vaka.kimlik) {
      msg.textContent = 'Vaka kimliği gerekli.'; msg.className = 'msg err';
      bildirimGoster(BM('hataKimlik'), true);
      $('v-kimlik').focus(); return;
    }
    var yeni = !duzenlenen, simdi = Date.now(), v = r.vaka;
    v.id = yeni ? yeniId() : duzenlenen.id;
    v.olusturma = yeni ? simdi : duzenlenen.olusturma;
    v.guncelleme = simdi;
    // Form vakanın tüm alanlarını içerir; formda boşaltılan alan kayıttan da çıkar.
    $('v-kaydet').disabled = true;
    VakaDeposu.kaydet(v).then(function () {
      if (yeni) ayarYaz(SAYAC_ANAHTAR, sayacOku() + 1);
      formDegisti = false;
      if (yeni && taslakGeri) { var g = taslakGeri; taslakGeri = null; try { g(v); } catch (x) {} }
      bildirimGoster(BM(yeni ? 'kaydedildi' : 'guncellendi'), false);   // kayıt yazıldı: ekranın üstünde kısa bildirim
      return yenile().then(function () { ayrintiAc(v.id); });
    }, function () {
      msg.textContent = 'Kaydedilemedi. Tarayıcının depolama alanı dolu ya da kapalı olabilir (örneğin gizli sekmede).'; msg.className = 'msg err';
      bildirimGoster(BM('hataDepo'), true);
    }).then(function () { $('v-kaydet').disabled = false; });
  });

  /* ---------- ekranlar: liste, ayrıntı, form ---------- */
  var vakalar = [], acikId = null, ekran = 'liste';
  function goster(e) {
    ekran = e;
    $('v-liste-ekran').hidden = e !== 'liste';
    $('v-ust').hidden = e !== 'liste';   // alt sayfalarda sekme başlığı ve açıklaması tekrar etmez; yalnızca geri oku ve sayfa adı
    $('v-vaka-ekran').hidden = e === 'liste';
    $('v-form').hidden = e !== 'form';
    $('v-detay').hidden = e !== 'detay';
    $('v-dokun').hidden = e !== 'form';
    if (e !== 'detay') {
      $('v-grafik-sonuclari').hidden = true;
      $('v-grafik-sonuclari').replaceChildren();
    }
    if (e !== 'form') { $('v-dokun-ust').hidden = true; $('v-grafik-cizim').classList.remove('dokun-acik'); }
    if (e === 'form') {   // grafik paneli formda kulak seçiminin hemen üstünde durur
      var seg = document.querySelector('#v-form .seg2');
      seg.parentNode.insertBefore($('v-grafik'), seg);
      var notFld = $('v-notlar').closest('.fld');      // sonuç kartı eşiklerin hemen altında
      notFld.parentNode.insertBefore($('v-sonuc'), notFld);
      formdanCiz(); dokunAyarCiz();
    }
    try { window.scrollTo(0, 0); } catch (x) {}
  }
  function ayrilabilir() {
    return ekran !== 'form' || !formDegisti || window.confirm('Kaydedilmemiş değişiklikler silinsin mi?');
  }
  function listeyeDon() { if (!ayrilabilir()) return; acikId = null; formDegisti = false; taslakGeri = null; goster('liste'); listeCiz(); }
  $('v-geri').addEventListener('click', listeyeDon);
  $('v-vazgec').addEventListener('click', function () {
    if (!ayrilabilir()) return;
    formDegisti = false;
    if (duzenlenen) ayrintiAc(duzenlenen.id); else listeyeDon();
  });
  $('v-yeni').addEventListener('click', function () { formuDoldur(null); goster('form'); $('v-kimlik').focus(); });

  function bul(id) { for (var i = 0; i < vakalar.length; i++) if (vakalar[i].id === id) return vakalar[i]; return null; }

  // Liste kartındaki kısa sonuç özeti: her kulak için tip + derece.
  function ozetMetni(v) {
    return KULAKLAR.map(function (k) {
      return KULAK_AD[k] + ': ' + (kulakBos(v, k) ? 'eşik yok' : Hesap.kisaOzet(Hesap.degerlendir(v.esik[k], ptaTur)));
    }).join(' · ');
  }
  // Sanal hasta işareti (Sanal kabinden kaydedilen kurgusal vakalar): Ses laboratuvarındaki Sanal hasta kartının simgesi
  // Favori vakalar (2026-12-09, proje sahibinin isteği): kayıtta favori: true; değiştirince güncelleme zamanı da yenilenir (eşitleme için)
  var SVG_YILDIZ = 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z';
  function yildizSvg() { var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', SVG_YILDIZ); s.appendChild(p); return s; }
  function favRozet(v) {
    if (!v || !v.favori) return null;
    var r = h('span', { 'class': 'v-fav-rozet', title: BM('favRozet') }); r.appendChild(yildizSvg());
    r.appendChild(h('span', { text: BM('favRozet') })); return r;
  }
  function favoriDegistir(v) {
    var y = Object.assign({}, v, { guncelleme: Date.now() });
    if (v.favori) delete y.favori; else y.favori = true;
    return VakaDeposu.kaydet(y).then(function () { bildirimGoster(BM(y.favori ? 'favEklendi' : 'favCikarildi')); },
      function () { bildirimGoster(BM('favHata'), true); });
  }
  var favSuzgec = false;
  function sanalRozet(v) {
    if (!v || !v.sanal) return null;
    var r = h('span', { 'class': 'v-sanal-rozet', title: BM('sanalRozet') });
    r.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="7" r="3"/><path d="M2.5 20v-2a5 5 0 0 1 5-5h1a5 5 0 0 1 5 5v2"/><rect x="15" y="4" width="7" height="9" rx="1.5"/><path d="M17 7h3M17 10h1.5"/><path d="M18.5 13v3l-3 2"/></svg>';
    r.appendChild(h('span', { text: BM('sanalRozet') }));
    return r;
  }
  // Liste kartındaki küçük odyogram (iki kulak bir arada, yazısız).
  function kucukGrafik(v) {
    var svg = cizOdyogram(v, { kucuk: true });
    svg.setAttribute('aria-hidden', 'true');
    return h('div', { 'class': 'vmini' }, [svg]);
  }

  // Seçim modu: listede birden çok vaka seçilip OdyoBOT'a gönderilir ya da silinir (2026-12-04).
  // Silme iki dokunuşla: ilkinde düğme "Emin misin?" olur, 4 sn içinde ikinci dokunuş siler.
  var secimModu = false, secilen = [], cokluSilOnay = false, cokluSilZaman = null;
  function secimCiz() {
    $('v-sec').hidden = !vakalar.length;
    bas($('v-sec'), secimModu);
    $('v-sec').textContent = secimModu ? 'Seçimi kapat' : 'Seç';
    $('v-secim-bar').hidden = !secimModu;
    secilen = secilen.filter(function (id) { return !!bul(id); });
    $('v-bota').disabled = !secilen.length;
    $('v-bota').textContent = 'OdyoBOT\'a gönder' + (secilen.length ? ' (' + secilen.length + ')' : '');
    if (!secilen.length) cokluSilOnay = false;
    cokluSilDugme();
  }
  function cokluSilDugme() {
    var b = $('v-coklu-sil'), n = secilen.length;
    b.disabled = !n;
    b.classList.toggle('tehlike', cokluSilOnay);
    b.textContent = cokluSilOnay ? 'Emin misin? ' + n + ' vakayı sil' : 'Sil' + (n ? ' (' + n + ')' : '');
  }
  function secimKapat() { secimModu = false; secilen = []; cokluSilOnay = false; clearTimeout(cokluSilZaman); listeCiz(); }
  $('v-coklu-sil').addEventListener('click', function () {
    if (!secilen.length) return;
    if (!cokluSilOnay) {
      cokluSilOnay = true; clearTimeout(cokluSilZaman);
      cokluSilZaman = setTimeout(function () { cokluSilOnay = false; cokluSilDugme(); }, 4000);
      cokluSilDugme(); return;
    }
    var l = secilen.slice(), n = l.length;
    cokluSilOnay = false; clearTimeout(cokluSilZaman);
    VakaDeposu.silCoklu(l).then(function () {
      secimKapat();
      bildirimGoster(n + ' vaka silindi.', false);
    }, function () { bildirimGoster('Silinemedi.', true); cokluSilDugme(); });
  });
  $('v-sec').addEventListener('click', function () { secimModu = !secimModu; secilen = []; listeCiz(); });
  $('v-secim-vazgec').addEventListener('click', secimKapat);
  $('v-bota').addEventListener('click', function () { var l = secilen.slice(); secimKapat(); botaGonder(l); });

  /* Odyo-DETECT arşiv durumu (2026-12-05): durum ve senkron odyodetect.js'te (OdyoDetect.arsiv); burada yalnızca gösterim. */
  function arsivApi() { return window.OdyoDetect && window.OdyoDetect.arsiv; }
  function arsivSatiri(v) {
    var A = arsivApi(), d = A && A.durum(v.id, v);
    if (!d && A && A.izinli()) return h('div', { 'class': 'meta varsiv yok', text: A.metin('as.yok') });   // fotoğrafsız (elle girilmiş) vaka
    return d ? h('div', { 'class': 'meta varsiv ' + d.durum, text: d.metin }) : null;
  }
  function senkronCiz() {
    var A = arsivApi(), b = $('v-senkron');
    var var_ = !!A && vakalar.some(function (v) { return !!A.durum(v.id); });
    b.hidden = !var_ || secimModu;
    if (!A) return;
    b.disabled = A.mesgul(); b.textContent = A.metin(A.mesgul() ? 'sn.suruyor' : 'sn.dugme');
  }
  $('v-senkron').addEventListener('click', function () {
    var A = arsivApi(); if (!A) return;
    if (window.OdyoVakaEsitle) window.OdyoVakaEsitle.esitle();   // vakalar da (anahtar açıksa)
    var p = A.senkron(); senkronCiz();
    p.then(function (s) {
      if (s.hata) bildirimGoster(A.metin('sn.hata').replace('{h}', s.hata).replace('{neden}', A.hata(s.sonKod)), true);
      else bildirimGoster(A.metin('sn.tamam').replace('{g}', s.gonderilen).replace('{u}', s.guncel), false);
    }, function (e) { bildirimGoster(A.hata(e && e.kod), true); });
  });
  // Vaka sayfasındaki "Odyogram fotoğrafı" kartı: uygulamanın odyogramı esas, fotoğraf yalnızca teyit (2026-12-05).
  var fotoUrl = null;
  function arsivKarti(v) {
    var A = arsivApi(); if (!A) return null;
    var d = A.durum(v.id, v);
    if (!d && !A.izinli()) return null;
    var parca = [h('h4', { text: A.metin('as.baslik') })], dug = [];
    function fotoGit() { location.hash = '#odyodetect/foto/' + encodeURIComponent(v.id); }
    if (d) {
      var img = h('img', { 'class': 'varsiv-foto', alt: A.metin('as.fotoAlt') });
      var kap = h('button', { 'class': 'varsiv-foto-kap', type: 'button', 'aria-label': A.metin('as.fotoAlt') }, [img]);
      A.gorsel(v.id).then(function (b) {
        if (!b) { kap.hidden = true; return; }
        if (fotoUrl) URL.revokeObjectURL(fotoUrl);
        fotoUrl = URL.createObjectURL(b); img.src = fotoUrl;
      });
      kap.addEventListener('click', function () {
        if (img.src && window.Goruntuleyici) window.Goruntuleyici.ac({ src: img.src, alt: img.alt, baslik: v.kimlik, geri: kap });
      });
      parca.push(kap, h('p', { 'class': 'note', text: A.metin('as.teyitNot') }),
        h('div', { 'class': 'varsiv ' + d.durum, text: d.metin }), h('p', { text: d.aciklama }));
      if (d.durum !== 'tamam') {
        var b = h('button', { 'class': 'btn', type: 'button', text: A.metin('sn.yedekle') });
        b.addEventListener('click', function () {
          b.disabled = true;
          A.yedekle(v.id).then(function () { bildirimGoster(A.metin('sn.yedeklendi'), false); },
            function (e) { b.disabled = false; bildirimGoster(A.hata(e && e.kod), true); });
        });
        dug.push(b);
      }
      if (d.kaynak === 'elle' && A.izinli()) {
        var deg = h('button', { 'class': 'btn', type: 'button', text: A.metin('as.degistir') });
        deg.addEventListener('click', fotoGit); dug.push(deg);
      }
    } else {
      var ekle = h('button', { 'class': 'btn', type: 'button', text: A.metin('as.ekleDugme') });
      ekle.addEventListener('click', fotoGit);
      parca.push(h('p', { text: A.metin('as.ekleNot') })); dug.push(ekle);
    }
    if (dug.length) parca.push(h('div', { 'class': 'admin-bar' }, dug));
    return h('div', { 'class': 'varsiv-kart', id: 'v-arsiv' }, parca);
  }
  window.addEventListener('odyo:odyodetect', function () { if (ekran === 'liste') listeCiz(); });   // aç/kapa değişince kırmızı noktalar
  window.addEventListener('odyo:arsiv', function () {
    if (ekran === 'liste') listeCiz();
    else if (ekran === 'detay') { var eski = $('v-arsiv'), v = bul(acikId), yeni = v && arsivKarti(v); if (eski && yeni) eski.replaceWith(yeni); else if (!eski && yeni) ayrintiCiz(); }
  });

  /* ---------- liste ekranı (yeniden tasarım 2026-12-05) ---------- */
  var araMetin = '';
  function kucuk(t) { return String(t || '').toLocaleLowerCase('tr'); }
  function buyukBas(t) { t = String(t || ''); return t.charAt(0).toLocaleUpperCase('tr') + t.slice(1); }
  var AYLAR = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  function kisaTarih(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? (+m[3]) + ' ' + AYLAR[+m[2] - 1] : '–'; }
  function esitAcik() { try { return !!(JSON.parse(localStorage.getItem('odybot:vakaEsitle') || '{}') || {}).acik; } catch (e) { return false; } }
  function ustCiz() {
    var simdi = U.todayISO().slice(0, 7), son = '';
    vakalar.forEach(function (v) { if (v.tarih && v.tarih > son) son = v.tarih; });
    $('v-ist-toplam').textContent = vakalar.length;
    $('v-ist-ay').textContent = vakalar.filter(function (v) { return (v.tarih || '').slice(0, 7) === simdi; }).length;
    $('v-ist-son').textContent = son ? kisaTarih(son) : '–';
    var cip = $('v-durum-cip'), acik = esitAcik();
    cip.hidden = false; cip.classList.toggle('acik', acik);
    cip.textContent = BM(acik ? 'durumEsit' : 'durumYerel');
  }
  $('v-durum-cip').addEventListener('click', function () { var el = $('v-esit'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  $('v-esit-acik').addEventListener('change', function () { setTimeout(ustCiz, 0); });
  $('v-arama').addEventListener('input', function () { araMetin = kucuk($('v-arama').value.trim()); listeCiz(); });
  // Kartta yapılan testlerin kısa adları (çip)
  function testCipleri(v) {
    var c = [];
    if (ekVarMi(v)) c.push(BM('konusma'));
    TESTLER.forEach(function (m) {
      var x = v[m.alan]; if (!x || !(m.ozet && m.ozet(x))) return;
      c.push(m.alan === 'ekler' ? BM('gorselSayi').replace('{n}', x.length) : m.baslik());
    });
    return c;
  }
  // Vaka ekranında son tam %50 düzeyini göster. Elle girilmiş SRT’yi koru.
  function vakaDegeri(v, ad, k) {
    var kn = v.konusma && v.konusma[k];
    if (ad !== 'srt' || !kn || !kn.srtDuzey || !kn.srtDuzey.length) return ekDeger(v, ad, k);
    return window.AlistirmaHesap.sonYari(kn.srtDuzey);
  }
  function kulakSatiri(v, k) {
    var ozet = EK_ALANLAR.filter(function (a) { return a.ad!=='sunum' && vakaDegeri(v,a.ad,k)!=null; }).map(function (a) {
      return (a.ad==='sds'?'SD':a.baslik)+' '+ekMetni(a,vakaDegeri(v,a.ad,k));
    });
    if (ekDeger(v,'uclYok',k)) ozet.push('UCL ulaşılamadı');
    var t = kulakBos(v, k) ? (ozet.join(' · ') || 'eşik yok') : Hesap.kisaOzet(Hesap.degerlendir(v.esik[k], ptaTur));
    return h('div', { 'class': 'vkart-kulak ' + k }, [h('b', { text: KULAK_AD[k] }), h('span', { text: buyukBas(t) })]);
  }
  function suzgecCiz(favSay) {   // "Tümü / Favoriler" (en az bir favori varsa)
    var k = $('v-suzgec'); if (!k) return;
    k.hidden = !favSay;
    if (!favSay) return;
    function tus(fav, yazi) {
      var b = h('button', { type: 'button', 'class': 'v-suz' + (fav ? ' v-suz-fav' : ''), 'aria-pressed': String(favSuzgec === fav) });
      if (fav) b.appendChild(yildizSvg());
      b.appendChild(h('span', { text: yazi }));
      b.addEventListener('click', function () { if (favSuzgec !== fav) { favSuzgec = fav; listeCiz(); } });
      return b;
    }
    k.replaceChildren(tus(false, BM('suzTumu') + ' (' + vakalar.length + ')'), tus(true, BM('suzFav') + ' (' + favSay + ')'));
  }
  // Karşılaştırma, kayıtları değiştirmeyen bir liste görünümüdür.
  var karsPanel = $('v-kars'), ornekAcik = false;
  var secA = $('vk-a'), secB = $('vk-b');
  function ornekYol(degerler) {
    var sonuc = {};
    degerler.forEach(function (db, i) { sonuc[ANA_FREKANSLAR[i]] = { db: db }; });
    return sonuc;
  }
  function karsHazirla() {
    if (!karsPanel.open) return;
    var az = vakalar.length < 2;
    $('vk-ornek').hidden = az;
    $('vk-ornek').textContent = ornekAcik ? 'Kayıtlarıma dön' : 'Örnekle dene';
    $('vk-kayitlar').hidden = az || ornekAcik;
    $('vk-kilavuz').textContent = az || ornekAcik
      ? 'Örnek ölçümler · A ilk, B ikinci ölçüm. Bu veriler kaydedilmez.' + (az ? ' Kendi ölçümlerini karşılaştırmak için iki kayıt gerekir.' : '')
      : 'Aynı kişiye ait iki ayrı ölçüm seç. Tarihleri ve ölçüm koşullarını kontrol et.';
    [secA, secB].forEach(function (sec) {
      var once = sec.value;
      sec.replaceChildren(h('option', { value: '', text: 'Kayıt seç' }));
      vakalar.forEach(function (v,i) {
        sec.appendChild(h('option', { value: v.id, text: (i+1) + '. ' + v.kimlik + ' · ' + (v.tarih || 'Tarihsiz') }));
      });
      sec.value = once;
      if (sec.selectedIndex < 0) sec.selectedIndex = 0;
    });
    karsCiz();
  }
  function karsGrafik(satirlar) {
    var svg = s('svg', { viewBox: '0 0 340 250', 'aria-hidden': 'true' });
    function x(f) { return 38 + 46 * Math.log2(f / 125); }
    function y(db) { return 26 + (db - DB_EN_AZ) * 1.6; }
    function etiket(px, py, metin) {
      svg.appendChild(s('text', { x:px, y:py, fill:'currentColor', 'text-anchor':'middle', 'font-size':12, text:metin }));
    }
    etiket(13,14,'dB');
    for (var db = DB_EN_AZ; db <= DB_EN_COK; db += 10) {
      svg.appendChild(s('path',{ d:'M38 '+y(db)+'h276', stroke:'var(--line)' }));
      etiket(14,y(db)+4,db);
    }
    ANA_FREKANSLAR.forEach(function (f) {
      svg.appendChild(s('path',{ d:'M'+x(f)+' 26v208', stroke:'var(--line)' }));
      etiket(x(f),14,f);
    });
    ['a','b'].forEach(function (ad) {
      var ilk = ad === 'a', renk = ilk ? 'var(--accent)' : 'var(--vk-ikinci)';
      var once = null, grup = s('g',{ stroke:renk, 'stroke-width':2.4, fill:'none' });
      satirlar.forEach(function (r) {
        var e = r[ad];
        if (!e || e.nr) { once = null; return; }
        // Atlanan ana frekansların üzerinden çizgi geçirme.
        if (once && ANA_FREKANSLAR.some(function (f) { return f > once.f && f < r.f; })) once = null;
        var px = x(r.f), py = y(e.db);
        if (once) grup.appendChild(s('line',{x1:once.x,y1:once.y,x2:px,y2:py,'stroke-dasharray':ilk?'6 4':'none'}));
        grup.appendChild(ilk ? s('circle',{cx:px,cy:py,r:5}) : s('rect',{x:px-3,y:py-3,width:6,height:6,fill:renk,stroke:'none'}));
        once = {x:px,y:py,f:r.f};
      });
      svg.appendChild(grup);
    });
    return svg;
  }
  function karsCiz() {
    var kutu = $('vk-fark'), taraf = $('vk-taraf').value, yol = $('vk-yol').value;
    kutu.replaceChildren();
    var a, b;
    if (ornekAcik || vakalar.length < 2) {
      var ek = (taraf === 'sol' ? 5 : 0) - (yol === 'kemik' ? 10 : 0);
      a = ornekYol([20,25,25,30,40,55,45].map(function (d) { return d+ek; }));
      b = ornekYol([20,20,30,35,55,70,60].map(function (d) { return d+ek; }));
      if (yol === 'kemik') { delete a[125]; delete b[125]; delete a[8000]; delete b[8000]; }
      else { b[8000] = {db:100, nr:true}; delete b[125]; }
    } else {
      var va = vakalar.find(function (v) { return v.id === secA.value; });
      var vb = vakalar.find(function (v) { return v.id === secB.value; });
      if (!va || !vb) return;
      if (va === vb) { kutu.textContent = 'İki farklı kayıt seç.'; return; }
      a = va.esik[taraf][yol]; b = vb.esik[taraf][yol];
    }
    var satirlar = Hesap.karsilastir(a,b,TUM_FREKANSLAR);
    if (!satirlar.length) { kutu.textContent = 'Bu kulak ve yol için ölçüm yok.'; return; }
    var ortak = satirlar.filter(function (r) { return r.fark != null; });
    var en = ortak.reduce(function (m,r) { return Math.max(m, Math.abs(r.fark)); }, 0);
    var bilgi = !ortak.length ? 'Karşılaştırılabilir ortak eşik yok.' : ortak.length + ' ortak frekans · ' +
      (en ? 'En büyük mutlak fark ' + en + ' dB' : 'Eşikler aynı');
    kutu.appendChild(h('p',{class:'vk-oz',text:bilgi}));
    kutu.appendChild(h('div',{class:'vk-lejant'},[h('span',{text:'○ A · Kesikli'}),h('span',{text:'■ B · Düz'})]));
    kutu.appendChild(karsGrafik(satirlar));
    var tablo = h('table',{'aria-label':'Frekansa göre eşikler ve fark'});
    var bas = tablo.createTHead().insertRow();
    ['Hz','A','B','B − A'].forEach(function (ad) { bas.appendChild(h('th',{scope:'col',text:ad})); });
    var govde = tablo.createTBody();
    function yaz(e) { return e ? e.db + (e.nr ? ' NR' : '') + (e.maskeli ? ' M' : '') : '—'; }
    satirlar.forEach(function (r) {
      var tr = govde.insertRow();
      tr.appendChild(h('th',{scope:'row',text:r.f}));
      tr.insertCell().textContent = yaz(r.a);
      tr.insertCell().textContent = yaz(r.b);
      tr.insertCell().textContent = r.fark == null ? '—' : (r.fark > 0 ? '+' : '') + r.fark;
      if (en && Math.abs(r.fark) === en) tr.className = 'vk-en';
    });
    kutu.appendChild(tablo);
    kutu.appendChild(h('p',{class:'meta',text:'Eşikler dB HL, fark dB. + daha yüksek, − daha düşük eşik. M maskeli ölçüm, NR yanıt yok. Eksik veya NR olan ölçümlerde fark hesaplanmaz. Fark tek başına klinik değişim göstermez.'}));
  }
  karsPanel.addEventListener('toggle', karsHazirla);
  karsPanel.addEventListener('change', karsCiz);
  $('vk-ornek').addEventListener('click', function () { ornekAcik = !ornekAcik; karsHazirla(); });

  function listeCiz() {
    karsHazirla();
    var box = $('v-liste');
    $('v-sayi').textContent = vakalar.length ? vakalar.length + ' vaka' : '';
    ustCiz();
    hatirlatmaGoster();
    if (!vakalar.length) secimModu = false;
    secimCiz();
    senkronCiz();
    $('v-ara-kap').hidden = vakalar.length < 4;
    if (vakalar.length < 4 && araMetin) { araMetin = ''; $('v-arama').value = ''; }
    if (!vakalar.length) {
      box.replaceChildren(h('div', { 'class': 'vk-bos' }, [
        h('span', { 'class': 'vk-bos-simge', 'aria-hidden': 'true' }, [kucukGrafik({ esik: { sag: { hava: {}, kemik: {} }, sol: { hava: {}, kemik: {} } } })]),
        h('b', { text: BM('bos') }), h('p', { text: BM('bosAlt') })]));
      return;
    }
    var favSay = vakalar.filter(function (v) { return v.favori; }).length;
    if (!favSay) favSuzgec = false;
    suzgecCiz(favSay);
    var gorunen = araMetin ? vakalar.filter(function (v) { return kucuk(v.kimlik).indexOf(araMetin) !== -1; }) : vakalar;
    if (favSuzgec) gorunen = gorunen.filter(function (v) { return v.favori; });
    if (!gorunen.length) { box.replaceChildren(h('div', { 'class': 'empty', text: BM('araBos') })); return; }
    box.replaceChildren.apply(box, gorunen.map(function (v) {
      var secili = secimModu && secilen.indexOf(v.id) !== -1;
      var cipler = testCipleri(v);
      var bilgi = h('div', { 'class': 'vkart-bilgi' }, [
        (v.favori || v.sanal) ? h('div', { 'class': 'v-rozetler' }, [favRozet(v), sanalRozet(v)]) : null,
        h('div', { 'class': 'vkart-ust' }, [h('span', { 'class': 'vkart-ad', text: v.kimlik }), h('span', { 'class': 'vkart-tarih', text: U.fmtDate(v.tarih) || 'tarihsiz' })]),
        kulakSatiri(v, 'sag'), kulakSatiri(v, 'sol'),
        cipler.length ? h('div', { 'class': 'vkart-cipler' }, cipler.map(function (t) { return h('span', { 'class': 'vkart-cip', text: t }); })) : null,
        arsivSatiri(v)
      ]);
      // Kartın açılan/seçilen bölümü (alan) ile "OdyoBOT'a gönder" düğmesi ayrı öğelerdir; iç içe düğme olmasın diye.
      var alan = h('div', { 'class': 'vkart-ac', role: 'button', tabindex: '0',
        'aria-label': secimModu ? v.kimlik + ' vakasını seç' : v.kimlik + ' vakasını aç' }, [
        secimModu ? h('span', { 'class': 'vsec-kutu', 'aria-hidden': 'true', text: secili ? '✓' : '' }) : null,
        kucukGrafik(v), bilgi]);
      if (secimModu) alan.setAttribute('aria-pressed', secili ? 'true' : 'false');
      var kart = h('div', { 'class': 'vkart' + (secimModu ? ' secimde' : '') + (secili ? ' secili' : '') }, [alan]);
      if (!secimModu) {
        var gonder = h('button', { 'class': 'kart-gonder', type: 'button', title: BM('gonder'), 'aria-label': v.kimlik + ' vakasını OdyoBOT\'a gönder' }, [
          h('img', { 'class': 'kart-gonder-logo', src: 'icons/logo.png', alt: '', width: '26', height: '26' })
        ]);
        gonder.addEventListener('click', function () { botaGonder([v.id]); });
        kart.appendChild(gonder);
        // Favori yıldızı (2026-12-09, proje sahibinin isteği): kartın üstünde, OdyoBOT düğmesinin altında
        var yil = h('button', { 'class': 'kart-yildiz' + (v.favori ? ' secili' : ''), type: 'button', 'aria-pressed': String(!!v.favori),
          title: BM(v.favori ? 'favCikar' : 'favEkle'), 'aria-label': v.kimlik + ': ' + BM(v.favori ? 'favCikar' : 'favEkle') }, [yildizSvg()]);
        yil.addEventListener('click', function () { yil.disabled = true; favoriDegistir(v); });
        kart.appendChild(yil);
      }
      function ac() {
        if (!secimModu) { ayrintiAc(v.id); return; }
        var i = secilen.indexOf(v.id);
        if (i === -1) secilen.push(v.id); else secilen.splice(i, 1);
        listeCiz();
        var yeni = box.children[gorunen.indexOf(v)];   // klavyeyle seçerken odak kartta kalsın
        if (yeni) yeni = yeni.querySelector('.vkart-ac');
        if (yeni) yeni.focus();
      }
      alan.addEventListener('click', ac);
      alan.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ac(); } });
      return kart;
    }));
  }

  function esikTablosu(v) {
    var frek = TUM_FREKANSLAR.filter(function (f) {
      return KULAKLAR.some(function (k) { return YOLLAR.some(function (y) { return v.esik[k][y][String(f)]; }); });
    });
    if (!frek.length) return h('div', { 'class': 'empty', text: 'Eşik değeri girilmemiş.' });
    var bas = h('tr', null, [h('th', { text: 'Hz' })].concat(
      KULAKLAR.reduce(function (acc, k) {
        return acc.concat(YOLLAR.map(function (y) { return h('th', { 'class': k, text: KULAK_AD[k] + ' ' + YOL_AD[y].toLowerCase() }); }));
      }, [])));
    var satirlar = frek.map(function (f) {
      return h('tr', null, [h('th', { text: String(f) })].concat(
        KULAKLAR.reduce(function (acc, k) {
          return acc.concat(YOLLAR.map(function (y) { return h('td', { text: esikMetni(v.esik[k][y][String(f)]) || '–' }); }));
        }, [])));
    });
    return h('div', { 'class': 'tablo-kap' }, [
      h('table', { 'class': 'esik-tablo' }, [h('thead', null, [bas]), h('tbody', null, satirlar)]),
      h('p', { 'class': 'note', text: 'Değerler dB HL. M: maskeli (parantezde maskeleme düzeyi). NR: yanıt yok.' })
    ]);
  }

  // Ek ölçümlerin kısa özeti (liste kartı). "Yapılmadı" seçimleri ve boş alanlar yazılmaz.
  function ekOzet(v) {
    var p = [];
    function ikiKulak(baslik, fn) {
      var x = KULAKLAR.map(function (k) { var m = fn(k); return m ? KULAK_AD[k].toLowerCase() + ' ' + m : ''; }).filter(Boolean);
      if (x.length) p.push(baslik + ': ' + x.join(', '));
    }
    EK_ALANLAR.forEach(function (a) {
      if (a.ad === 'sunum') return;
      ikiKulak(a.baslik, function (k) { return ekMetni(a, vakaDegeri(v, a.ad, k)); });
    });
    ikiKulak('Rinne', function (k) { var r = v.rinne && v.rinne[k]; return r && r !== 'yapilmadi' ? RINNE_AD[r].toLowerCase() : ''; });
    if (v.weber && v.weber !== 'yapilmadi') p.push('Weber: ' + WEBER_AD[v.weber].toLowerCase());
    TESTLER.forEach(function (m) { var o = m.ozet && m.ozet(v[m.alan]); if (o) p.push(o); });
    return p.join(' · ');
  }
  // Ek ölçümler: [[başlık, sağ, sol], ...] (boş satırlar yok). Ekran ve çıktı (cikti.js) ortak kullanır.
  function ekSatirlari(v) {
    var satirlar = [];
    function satir(baslik, fn) {
      var d = KULAKLAR.map(fn);
      if (d.some(Boolean)) satirlar.push([baslik, d[0] || '–', d[1] || '–']);
    }
    EK_ALANLAR.forEach(function (a) { satir(a.baslik, function (k) {
      var m = ekMetni(a, vakaDegeri(v, a.ad, k)), kn = v.konusma && v.konusma[k];
      if (a.ad === 'srt' && !m && kn && kn.srt != null) return '–';
      if (a.ad==='ucl' && ekDeger(v,'uclYok',k)) return 'Ulaşılamadı';
      if (m && a.ad === 'sds' && kn && kn.sdSay) m += ' (' + kn.sdSay.d + '/' + kn.sdSay.t + ')';
      return m;
    }); });
    satir('Konuşmada maskeli', function (k) { return ekDeger(v, 'maskeli', k) ? 'Evet' : ''; });
    satir('Rinne', function (k) { return v.rinne && v.rinne[k] ? RINNE_AD[v.rinne[k]] : ''; });
    return satirlar;
  }
  var detayOturumlari = new WeakMap();
  function ekTablosu(v) {
    var ac = h('button', { type:'button', 'class':'btn ko-ac', 'aria-haspopup':'dialog', text:'Konuşma testi ekle' });
    ac.addEventListener('click', function () {
      if (!detayOturumlari.has(v)) detayOturumlari.set(v, {});
      window.OdyoKonusmaAc(detayOturumlari.get(v), v.kimlik, function (paket) {
        var eski = window.OdyoVakalar.cakisanKonusma(v, paket);
        if (eski && !confirm('Bu sonuçlar değiştirilsin mi?\n' + eski)) return false;
        return window.OdyoVakalar.konusmaPaketi(v.id, paket, v.guncelleme).then(function () {
          if (U.bildirim) U.bildirim('Sonuçlar vakaya kaydedildi.', 'tamam');
          return true;
        });
      }, false);
    });
    if (!ekVarMi(v)) return ac;
    var satirlar = ekSatirlari(v).map(function (x) {
      return h('tr', null, [h('th', { text: x[0] }), h('td', { text: x[1] }), h('td', { text: x[2] })]);
    });
    var parca = [];
    var aralik = KULAKLAR.map(function (k) {
      var u=ekDeger(v,'ucl',k), t=vakaDegeri(v,'srt',k);
      return u==null || t==null ? '–' : u<t ? 'Kontrol et' : (u-t)+' dB';
    });
    if (aralik.some(function (x) {return x!=='–';})) {
      satirlar.push(h('tr',null,[h('th',{text:'UCL − SRT'})].concat(aralik.map(function (x) {return h('td',{text:x});}))));
      parca.push(h('small',{text:'UCL − SRT farkı yalnızca uyumlu konuşma ölçümlerinde yorumlanır.'}));
    }
    if (satirlar.length) parca.unshift(h('table', { 'class': 'esik-tablo ek-tablo', 'aria-label': 'Sağ ve sol kulak sonuçları' }, [
      h('thead', null, [h('tr', null, [h('th', { text: 'Test' }), h('th', { 'class': 'sag', text: 'Sağ' }), h('th', { 'class': 'sol', text: 'Sol' })])]),
      h('tbody', null, satirlar)]));
    if (v.weber) parca.push(h('p', { text: 'Weber: ' + WEBER_AD[v.weber] }));
    if (KULAKLAR.some(function (k) {
      return ekDeger(v, 'uclYok', k) || EK_ALANLAR.some(function (a) { return ekDeger(v, a.ad, k) != null; });
    })) ac.textContent = 'Konuşma testini aç';
    parca.push(ac);
    return h('div', { 'class': 'tablo-kap' }, parca);
  }

  var silOnay = null, silZaman = null;
  function ayrintiCiz() {
    var v = bul(acikId);
    if (!v) { goster('liste'); listeCiz(); return; }
    $('v-sayfa-ad').textContent = v.kimlik;
    var duzenle = h('button', { 'class': 'btn vd-duzenle', type: 'button', text: BM('duzenle') });
    duzenle.addEventListener('click', function () { formuDoldur(v); goster('form'); });
    var sil = h('button', { 'class': 'btn vd-sil', type: 'button', text: 'Sil' });
    var msg = h('div', { 'class': 'msg', role: 'status' });
    // 2026-12-04: onay durumu yalnızca düğmenin kendisinde değişir; ayrıntı yeniden çizilmez (eskiden sayfa en üste kayıyordu).
    function silDurum(onay) { silOnay = onay ? v.id : null; sil.classList.toggle('tehlike', !!onay); sil.textContent = onay ? 'Emin misin? Sil' : 'Sil'; }
    silDurum(silOnay === v.id);
    sil.addEventListener('click', function () {
      if (silOnay !== v.id) {
        silDurum(true); clearTimeout(silZaman);
        silZaman = setTimeout(function () { if (silOnay === v.id) silDurum(false); }, 4000);
        return;
      }
      silOnay = null; clearTimeout(silZaman);
      VakaDeposu.sil(v.id).then(function () { acikId = null; goster('liste'); }, function () {
        msg.textContent = 'Silinemedi.'; msg.className = 'msg err';
      });
    });
    // Yeniden tasarım (2026-12-05): üstte tarih, kulak özetleri ve iki işlem; her bölüm ayrı kart.
    var bota = h('button', { 'class': 'btn bot-gonder vd-bota', type: 'button' }, [
      h('img', { src: 'icons/logo.png', alt: '', width: '22', height: '22' }), h('span', { text: BM('gonder') })]);
    bota.addEventListener('click', function () { botaGonder([v.id]); });
    function kart(baslik, icerik) {
      if (!icerik) return null;
      return h('section', { 'class': 'vd-kart' }, baslik ? [h('h4', { text: baslik }), icerik] : [icerik]);
    }
    var yildiz = h('button', { 'class': 'btn vd-yildiz' + (v.favori ? ' secili' : ''), type: 'button', 'aria-pressed': String(!!v.favori),
      'aria-label': BM(v.favori ? 'favCikar' : 'favEkle'), title: BM(v.favori ? 'favCikar' : 'favEkle') }, [yildizSvg()]);
    yildiz.addEventListener('click', function () { yildiz.disabled = true; favoriDegistir(v); });
    var ust = h('div', { 'class': 'vd-ust' }, [
      (v.favori || v.sanal) ? h('div', { 'class': 'v-rozetler' }, [favRozet(v), sanalRozet(v)]) : null,
      h('div', { 'class': 'vd-tarih', text: U.fmtDate(v.tarih) || 'Tarih yok' }),
      h('div', { 'class': 'vd-kulaklar' }, [kulakSatiri(v, 'sag'), kulakSatiri(v, 'sol')]),
      h('div', { 'class': 'vd-islem' }, [bota, duzenle, yildiz])
    ]);
    var parca = [
      ust,
      buyukGrafik(v),
      sonucKarti(v),
      kart('Eşikler', esikTablosu(v))
    ].concat(TESTLER.map(function (m) { return kart('', m.ayrinti(v[m.alan])); }));
    if (v.notlar) parca.push(kart('Notlar', h('p', { 'class': 'vnot', text: v.notlar })));
    parca.push(arsivKarti(v));
    parca.push($('v-cikti'), h('div', { 'class': 'vd-alt' }, [sil]), msg);
    $('v-detay').replaceChildren.apply($('v-detay'), parca.filter(Boolean));
  }
  // Ayrıntıdaki odyogram: ortak panel (tek/ayrı düğmesi ve lejant ile) buraya taşınır.
  function buyukGrafik(v) {
    grafikCiz(v);
    var sonuclar = $('v-grafik-sonuclari');
    sonuclar.replaceChildren(ekTablosu(v));
    sonuclar.hidden = false;
    return $('v-grafik');
  }
  function sonucKarti(v) { sonucCiz(v); return $('v-sonuc'); }

  // Son açılan vaka ana sayfadaki "Kaldığın yerden" kartı içindir; yalnızca kimliği (değerleri değil) bu cihazda tutulur.
  function ayrintiAc(id) { acikId = id; silOnay = null; ayarYaz('odybot:sonVaka', id); try { window.dispatchEvent(new CustomEvent('odyo:gezildi', { detail: { t: 'vaka', k: id } })); } catch (e) {} goster('detay'); ayrintiCiz(); }

  // Ana sayfa (app.js) için: son vakanın kısa bilgisi ve adresle açma (#vakalarim/yeni, #vakalarim/v/<kimlik>).
  // İki kulağın sonuçlarını tek kayıtta birleştir. Girilmeyen testleri koru.
  function paketYaz(v,paket) {
    KULAKLAR.forEach(function (k) {
      var a=paket[k]; if (!a) return;
      EK_ALANLAR.forEach(function (alan) {
        if (a[alan.ad]!=null) ekYaz(v,alan.ad,k,a[alan.ad]);
      });
      if (a.uclYok) {
        if (v.ucl) delete v.ucl[k];
        ekYaz(v,'uclYok',k,true);
      } else if (a.ucl!=null && v.konusma && v.konusma[k]) delete v.konusma[k].uclYok;
      if (a.sdSay) v.konusma[k].sdSay=a.sdSay;
      if (a.srtDuzey) v.konusma[k].srtDuzey=a.srtDuzey;
    });
  }
  window.OdyoVakalar = {
    ozet: function (id) { var v = bul(id); return v ? { kimlik: v.kimlik, tarih: v.tarih } : null; },
    // Ana sayfa rafı (raf.js, 2026-12-09): vakanın küçük odyogramı (yazısız SVG)
    favoriler: function () { return vakalar.filter(function (v) { return v.favori; }).slice().sort(function (a, b) { return (b.guncelleme || 0) - (a.guncelleme || 0); }).map(function (v) { return v.id; }); },
    miniGrafik: function (id) { var v = bul(id); if (!v) return null; var g = cizOdyogram(v, { kucuk: true }); g.setAttribute('aria-hidden', 'true'); return g; },
    // Odyo-DETECT (2026-12-05): okunan eşikler yeni vaka formuna dolu gelir; kullanıcı canlı odyogramla kontrol edip
    // düzeltir, kimliği yazar ve kaydeder. Kayıt biçimi değişmez; kaynağı notlar satırında yazar.
    taslakAc: function (taslak) {
      if (!ayrilabilir()) return false;
      var v = temizle({ kimlik: '-', tarih: U.todayISO(), notlar: taslak.notlar || '', esik: taslak.esik || {}, konusma: taslak.konusma }, null, false);
      if (!v) return false;
      if (taslak.paket) paketYaz(v,taslak.paket);
      v.kimlik = '';
      formuDoldur(v);
      duzenlenen = null;
      $('v-sayfa-ad').textContent = taslak.baslik || 'Yeni vaka';
      goster('form'); formDegisti = true;
      ptaSec(4);   // Odyo-DETECT vakası: SSO 4 frekansla (500-1000-2000-4000) seçili gelir; kullanıcı formda 3'e çevirebilir
      taslakGeri = typeof taslak.kaydedilince === 'function' ? taslak.kaydedilince : null;
      $('v-kimlik').focus();
      return true;
    },
    // SD / SRT hesaplayıcı (2026-12-08): var olan vakanın bir kulağına konuşma sonucunu yazar.
    // alanlar: { srt, sds, sunum, sdSay, srtDuzey } (verilmeyenler değişmez). Promise → kaydedilen vaka.
    cakisanKonusma: function (v,paket) {
      var liste=[];
      KULAKLAR.forEach(function (k) {
        var a=paket[k]; if (!a) return;
        EK_ALANLAR.forEach(function (alan) {
          var x=alan.ad, eski=vakaDegeri(v,x,k);
          if (a[x]==null && !(x==='ucl' && a.uclYok)) return;
          var deger=ekMetni(alan,eski) || (x==='ucl' && ekDeger(v,'uclYok',k) ? 'Ulaşılamadı':'');
          if (x==='srt' && !deger && ekDeger(v,x,k)!=null) deger='ölçüm geçmişi';
          if (deger) liste.push(KULAK_AD[k]+' '+alan.baslik+' '+deger);
        });
      });
      return liste.join(', ');
    },
    konusmaPaketi: function (id,paket,zaman) {
      return VakaDeposu.hepsi().then(function (l) {
        var v=l.find(function (x) {return x.id===id;});
        if (!v || v.guncelleme!==zaman) throw new Error('Vaka değişti');
        v=JSON.parse(JSON.stringify(v));
        paketYaz(v,paket);
        v.guncelleme=Date.now();
        return VakaDeposu.kaydet(v);
      });
    },
    konusmaEkle: function (id, kulak, alanlar) {
      if (KULAKLAR.indexOf(kulak) === -1) return Promise.reject(new Error('kulak'));
      return VakaDeposu.hepsi().then(function (l) {
        var v = l.filter(function (x) { return x.id === id; })[0];
        if (!v) throw new Error('vaka yok');
        v = JSON.parse(JSON.stringify(v));
        v.konusma = v.konusma || {}; v.konusma[kulak] = v.konusma[kulak] || {};
        var kn = v.konusma[kulak];
        if (alanlar.sds != null) { kn.sds = alanlar.sds; delete kn.sdSay; }
        if (alanlar.srt != null) { kn.srt = alanlar.srt; delete kn.srtDuzey; }
        ['sunum', 'sdSay', 'srtDuzey'].forEach(function (a) { if (alanlar[a] != null) kn[a] = alanlar[a]; });
        v.guncelleme = Date.now();
        return VakaDeposu.kaydet(v);
      });
    }
  };
  window.addEventListener('odyo:vaka-ac', function (e) {
    var d = e.detail || {};
    if (ekran === 'form' && formDegisti) return;   // yarım kalmış formun üstüne açma
    if (d.yeni) {
      formuDoldur(null);
      goster('form');
      if (location.hostname.endsWith('.preview.chatgpt.site') &&
          /^diyapazon88(-guncel)?$/.test(new URLSearchParams(location.search).get('onizleme'))) {
        requestAnimationFrame(function () { $('v-ek').scrollIntoView({block:'center'}); });
      } else $('v-kimlik').focus();
      return;
    }
    if (d.id) hazir.then(function () { if (bul(d.id)) ayrintiAc(d.id); });
  });

  function yenile() {
    return VakaDeposu.hepsi().then(function (l) {
      vakalar = siralaVakalar(l);
      if (ekran === 'liste') listeCiz();
      else if (ekran === 'detay') ayrintiCiz();
      try { window.dispatchEvent(new CustomEvent('odyo:vakalar')); } catch (e) {}
    }, function () {
      $('v-liste').replaceChildren(h('div', { 'class': 'empty', text: 'Kayıtlı vakalar okunamadı. Tarayıcının depolama alanı kapalı olabilir (örneğin gizli sekmede).' }));
    });
  }
  VakaDeposu.degisince(yenile);

  /* ---------- yedekleme hatırlatması ---------- */
  function sayacOku() { return parseInt(ayarOku(SAYAC_ANAHTAR) || '0', 10) || 0; }
  function sayacSifirla() { ayarYaz(SAYAC_ANAHTAR, 0); ayarYaz(KAPALI_ANAHTAR, null); hatirlatmaGoster(); }
  function hatirlatmaGoster() {
    var n = sayacOku();
    var goster = n > 0 && n % HATIRLATMA_ARALIGI === 0 && ayarOku(KAPALI_ANAHTAR) !== String(n);
    $('v-hatirlatma').hidden = !goster;
    if (goster) $('v-hatirlatma-metin').textContent = 'Son yedekten bu yana ' + n + ' yeni vaka kaydettin. Yedek almayı unutma; aşağıdaki "Yedek ve eşitleme" bölümünden alabilirsin.';
  }
  $('v-hatirlatma-kapat').addEventListener('click', function () { ayarYaz(KAPALI_ANAHTAR, sayacOku()); hatirlatmaGoster(); });

  /* ---------- yedekleme: JSON, CSV, geri yükleme ---------- */
  function yedekMsg(t, hata) { $('v-yedek-msg').textContent = t; $('v-yedek-msg').className = 'msg' + (hata ? ' err' : ''); }
  function dosyaIndir(ad, icerik, tur) {
    var url = URL.createObjectURL(new Blob([icerik], { type: tur }));
    var a = h('a', { href: url, download: ad, hidden: '' });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
  }
  function yedekAdi() { return 'odyobot-yedek-' + U.todayISO() + '.json'; }
  // fotolar: { id: { veri, w, h } } (ABR kayıt fotoğrafları; vaka-testler.js → VakaFoto). Boşsa yazılmaz.
  // 2026-12-05: fotolar artık "Diğer test görüntüleri" (görsel ve PDF); odyogramlar = vakaların odyogram fotoğrafları
  // (Odyo-DETECT / elle eklenen; odyodetect.js → OdyoDetect.arsiv.yedekAl), arşiv bağı ve okuma makbuzuyla.
  function yedekIcerik(l, fotolar) {
    var o = { uygulama: 'OdyoBOT', tur: 'vaka-yedegi', surum: 1, alinma: new Date().toISOString(), vakalar: l };
    if (fotolar && fotolar.ekler && Object.keys(fotolar.ekler).length) o.fotolar = fotolar.ekler;
    if (fotolar && fotolar.odyogram && Object.keys(fotolar.odyogram).length) o.odyogramlar = fotolar.odyogram;
    return JSON.stringify(o, null, 1);
  }
  function fotoTopla(l) {
    var A = window.OdyoDetect && window.OdyoDetect.arsiv;
    return Promise.all([
      window.VakaFoto ? window.VakaFoto.topla(l).catch(function () { return {}; }) : {},
      A && A.yedekAl ? A.yedekAl(l.map(function (v) { return v.id; })) : {}
    ]).then(function (r) { return { ekler: r[0], odyogram: r[1] }; });
  }
  function fotoSayisi(f) { return Object.keys(f.ekler || {}).length + Object.keys(f.odyogram || {}).length; }
  // Paylaşma, dokunuştan hemen sonra çağrılmalı (iPhone); fotoğraflar yedek paneli açılınca önceden toplanır.
  var yedekOnbellek = null;
  // 2026-12-05: yedek kartı artık hep açık; fotoğraflar kart ekrana gelince (ya da dokunulunca) önceden toplanır.
  function yedekOnTopla() {
    yedekOnbellek = null;
    VakaDeposu.hepsi().then(function (l) { return fotoTopla(l).then(function (f) { yedekOnbellek = { l: l, f: f }; }); }).catch(function () {});
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (g) { if (g.some(function (x) { return x.isIntersecting; })) yedekOnTopla(); }).observe($('v-yedek'));
  }
  $('v-yedek').addEventListener('pointerenter', function () { if (!yedekOnbellek) yedekOnTopla(); });
  VakaDeposu.degisince(function () { yedekOnTopla(); });
  function yedekHazirla() {
    return VakaDeposu.hepsi().then(function (l) {
      if (!l.length) throw new Error('bos');
      return l;
    });
  }
  function yedekHata(e) { yedekMsg(e && e.message === 'bos' ? 'Yedeklenecek vaka yok.' : 'Yedek hazırlanamadı.', true); }

  $('v-yedek-al').addEventListener('click', function () {
    yedekHazirla().then(function (l) {
      return fotoTopla(l).then(function (f) {
        dosyaIndir(yedekAdi(), yedekIcerik(l, f), 'application/json');
        sayacSifirla();
        var fs = fotoSayisi(f);
        yedekMsg(l.length + ' vaka' + (fs ? ' ve ' + fs + ' görüntü' : '') + ' yedeklendi: ' + yedekAdi());
      });
    }).catch(yedekHata);
  });

  // Telefonun paylaşma menüsü dosya paylaşmayı destekliyorsa "Yedeği paylaş" düğmesi görünür.
  var paylasilabilir = false;
  try {
    paylasilabilir = !!(navigator.canShare && window.File &&
      navigator.canShare({ files: [new File(['{}'], 'deneme.json', { type: 'application/json' })] }));
  } catch (e) { paylasilabilir = false; }
  $('v-yedek-paylas').hidden = !paylasilabilir;
  $('v-yedek-paylas').addEventListener('click', function () {
    var hazir = yedekOnbellek;
    (hazir ? Promise.resolve(hazir.l) : yedekHazirla()).then(function (l) {
      if (!l.length) throw new Error('bos');
      var dosya = new File([yedekIcerik(l, hazir ? hazir.f : null)], yedekAdi(), { type: 'application/json' });
      return navigator.share({ files: [dosya], title: 'OdyoBOT vaka yedeği' }).then(function () {
        sayacSifirla(); yedekMsg(l.length + ' vaka paylaşıldı.');
      }, function (e) {
        if (e && e.name === 'AbortError') return;
        yedekMsg('Paylaşılamadı. "Yedek al (JSON)" düğmesini dene.', true);
      });
    }).catch(yedekHata);
  });

  // CSV: Excel'de Türkçe karakterler doğru görünsün diye başta UTF-8 BOM; Türkçe Excel için ayraç noktalı virgül.
  function csvHucre(x) {
    var s = x == null ? '' : String(x);
    if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(,\d+)?$/.test(s)) s = "'" + s;   // formül olarak çalışmasın
    if (/[;"\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  // Sütun listesi; sonraki aşamalar bu diziye ekleme yapar.
  var CSV_SUTUNLARI = [
    { ad: 'Kimlik', al: function (v) { return v.kimlik; } },
    { ad: 'Tarih', al: function (v) { return v.tarih; } }
  ];
  KULAKLAR.forEach(function (k) {
    YOLLAR.forEach(function (y) {
      TUM_FREKANSLAR.forEach(function (f) {
        CSV_SUTUNLARI.push({ ad: KULAK_AD[k] + ' ' + YOL_AD[y].toLowerCase() + ' ' + f, al: function (v) { return esikMetni(v.esik[k][y][String(f)]); } });
      });
    });
  });
  // Hesap sütunları (seçili ortalama türüyle). Ondalık ayırıcı virgül (Türkçe Excel).
  CSV_SUTUNLARI.push({ ad: 'Ortalama frekansları', al: function () { return Hesap.PTA_FREKANSLARI[ptaTur].join('-'); } });
  KULAKLAR.forEach(function (k) {
    function r(v) { return Hesap.degerlendir(v.esik[k], ptaTur); }
    function p(x) { return x.hesaplandi ? (x.enAz ? 'en az ' : '') + Hesap.sayiYaz(x.deger) : ''; }
    CSV_SUTUNLARI.push(
      { ad: KULAK_AD[k] + ' hava PTA', al: function (v) { return p(r(v).hava); } },
      { ad: KULAK_AD[k] + ' kemik PTA', al: function (v) { return p(r(v).kemik); } },
      { ad: KULAK_AD[k] + ' ABG', al: function (v) { var t = r(v).tip; return t.abg != null ? Hesap.sayiYaz(t.abg) : ''; } },
      { ad: KULAK_AD[k] + ' derece', al: function (v) { return r(v).dereceMetni; } },
      { ad: KULAK_AD[k] + ' tip', al: function (v) { return kulakBos(v, k) ? '' : [r(v).tip.metin].concat(r(v).uyarilar).join(' '); } }
    );
  });
  // Ek ölçüm sütunları.
  KULAKLAR.forEach(function (k) {
    EK_ALANLAR.forEach(function (a) {
      CSV_SUTUNLARI.push({ ad: KULAK_AD[k] + ' ' + a.baslik + ' (' + a.birim + ')', al: function (v) { var x = vakaDegeri(v, a.ad, k); if (a.ad === 'ucl' && ekDeger(v, 'uclYok', k)) return 'Ulaşılamadı'; return x == null ? '' : x; } });
    });
    CSV_SUTUNLARI.push(
      { ad: KULAK_AD[k] + ' konuşmada maskeli', al: function (v) { return ekDeger(v, 'maskeli', k) ? 'evet' : ''; } },
      { ad: KULAK_AD[k] + ' Rinne', al: function (v) { return v.rinne && v.rinne[k] ? RINNE_AD[v.rinne[k]] : ''; } }
    );
  });
  CSV_SUTUNLARI.push({ ad: 'Weber', al: function (v) { return v.weber ? WEBER_AD[v.weber] : ''; } });
  TESTLER.forEach(function (m) {
    (m.csv || []).forEach(function (c) { CSV_SUTUNLARI.push({ ad: c.ad, al: function (v) { return c.al(v[m.alan]); } }); });
  });
  var CSV_SON = [{ ad: 'Notlar', al: function (v) { return v.notlar; } }];
  function csvIcerik(l) {
    var sut = CSV_SUTUNLARI.concat(CSV_SON);
    var satirlar = [sut.map(function (s) { return csvHucre(s.ad); }).join(';')];
    siralaVakalar(l).forEach(function (v) { satirlar.push(sut.map(function (s) { return csvHucre(s.al(v)); }).join(';')); });
    return '﻿' + satirlar.join('\r\n') + '\r\n';
  }
  $('v-csv').addEventListener('click', function () {
    yedekHazirla().then(function (l) {
      dosyaIndir('odyobot-tablo-' + U.todayISO() + '.csv', csvIcerik(l), 'text/csv;charset=utf-8');
      yedekMsg(l.length + ' vaka tabloya yazıldı. Bu bir yedek değildir; geri yükleme için JSON yedeği kullan.');
    }).catch(yedekHata);
  });

  // Geri yükleme: önce dosyanın tamamı doğrulanır, sonra kullanıcıya birleştir / üzerine yaz sorulur.
  var bekleyen = null;
  function geriSorKapat() { bekleyen = null; $('v-geri-sor').hidden = true; }
  $('v-geri-yukle').addEventListener('click', function () { geriSorKapat(); yedekMsg(''); $('v-dosya').value = ''; $('v-dosya').click(); });
  function dosyaMetni(dosya) {
    if (dosya.text) return dosya.text();
    return new Promise(function (ok, red) {
      var r = new FileReader();
      r.onload = function () { ok(r.result); }; r.onerror = function () { red(r.error); };
      r.readAsText(dosya);
    });
  }
  // Yedek dosyasını çözer. Sorun varsa anlaşılır Türkçe bir hata fırlatır.
  function yedekCoz(metin) {
    var veri;
    try { veri = JSON.parse(String(metin).replace(/^﻿/, '')); }
    catch (e) { throw new Error('Dosya okunamadı: geçerli bir yedek dosyası (JSON) değil.'); }
    if (!veri || typeof veri !== 'object' || veri.tur !== 'vaka-yedegi' || !Array.isArray(veri.vakalar))
      throw new Error('Bu dosya bir OdyoBOT vaka yedeği değil.');
    if (typeof veri.surum === 'number' && veri.surum > 1)
      throw new Error('Bu yedek uygulamanın daha yeni bir sürümüyle alınmış. Önce uygulamayı güncelle (sayfayı yenile).');
    var l = veri.vakalar.map(function (v, i) {
      try { return temizle(v, null, true); }
      catch (e) { throw new Error('Dosyadaki ' + (i + 1) + '. vaka okunamadı (' + e.message + ').'); }
    });
    // ABR kayıt fotoğrafları (varsa): dizinin ek özelliği olarak taşınır, geri yüklemede önce bunlar yazılır.
    try {
      l.fotolar = window.VakaFoto ? window.VakaFoto.dogrula(veri.fotolar) : {};
      var A = window.OdyoDetect && window.OdyoDetect.arsiv;
      l.odyogramlar = A && A.yedekGecerli ? A.yedekGecerli(veri.odyogramlar) : {};
    } catch (e) { throw new Error('Dosya okunamadı (' + e.message + ').'); }
    return l;
  }
  $('v-dosya').addEventListener('change', function () {
    var dosya = $('v-dosya').files && $('v-dosya').files[0];
    if (!dosya) return;
    if (dosya.size > 200 * 1024 * 1024) { yedekMsg('Dosya çok büyük. Bir OdyoBOT yedeği seçtiğinden emin ol.', true); return; }
    dosyaMetni(dosya).then(function (metin) {
      var gelen = yedekCoz(metin);
      if (!gelen.length) throw new Error('Yedek dosyasında hiç vaka yok.');
      return VakaDeposu.hepsi().then(function (mevcut) {
        bekleyen = gelen;
        $('v-geri-metin').textContent = 'Dosyada ' + gelen.length + ' vaka var, bu cihazda ' + mevcut.length + ' vaka var. ' +
          'Birleştir: ikisini bir araya getirir; aynı vaka iki yerde de varsa en son düzenlenen kalır. ' +
          'Üzerine yaz: bu cihazdaki vakalar silinir, yalnızca dosyadakiler kalır.';
        $('v-geri-sor').hidden = false;
        yedekMsg('');
      });
    }).catch(function (e) {
      geriSorKapat();
      yedekMsg((e && e.message ? e.message : 'Dosya okunamadı.') + ' Mevcut vakalarına dokunulmadı.', true);
    });
  });
  function geriYukle(birlestir) {
    if (!bekleyen) return;
    var gelen = bekleyen;
    VakaDeposu.hepsi().then(function (mevcut) {
      var harita = {};
      if (birlestir) mevcut.forEach(function (v) { harita[v.id] = v; });
      gelen.forEach(function (v) {
        var eski = harita[v.id];
        if (!eski || (v.guncelleme || 0) >= (eski.guncelleme || 0)) harita[v.id] = v;
      });
      var son = Object.keys(harita).map(function (id) { return harita[id]; });
      var fotoYaz = gelen.fotolar && Object.keys(gelen.fotolar).length && window.VakaFoto ? window.VakaFoto.yukle(gelen.fotolar) : Promise.resolve();
      var A = window.OdyoDetect && window.OdyoDetect.arsiv;
      var odyYaz = gelen.odyogramlar && Object.keys(gelen.odyogramlar).length && A && A.yedekYukle ? A.yedekYukle(gelen.odyogramlar) : Promise.resolve();
      return fotoYaz.then(function () { return odyYaz; }).then(function () { return VakaDeposu.hepsiniYaz(son); }).then(function () {
        geriSorKapat();
        yedekMsg((birlestir ? 'Birleştirildi. ' : 'Yedek yüklendi. ') + 'Şu an ' + son.length + ' vaka var.');
      });
    }).catch(function () {
      yedekMsg('Geri yüklenemedi. Depolama alanı dolu olabilir. Mevcut vakalarına dokunulmadı.', true);
    });
  }
  $('v-birlestir').addEventListener('click', function () { geriYukle(true); });
  $('v-uzerine').addEventListener('click', function () { geriYukle(false); });
  $('v-geri-vazgec').addEventListener('click', function () { geriSorKapat(); yedekMsg('Geri yükleme iptal edildi.'); });

  /* ---------- OdyoBOT'a gönderme ----------
     Yalnızca vaka kimlikleri (id) oturum belleğine yazılır; değerler OdyoBOT'ta yine bu cihazdaki VakaDeposu'ndan okunur. */
  var GONDERILEN_ANAHTAR = 'odybot:gonderilen';
  function botaGonder(idler) {
    if (!idler.length) return;
    try { sessionStorage.setItem(GONDERILEN_ANAHTAR, JSON.stringify(idler)); } catch (e) { /* aşağıdaki olay yine taşır */ }
    window.dispatchEvent(new CustomEvent('odyobot:vakalar', { detail: idler }));
    location.hash = '#odybot';
  }

  /* ---------- başlat ---------- */
  goster('liste');
  var hazir = yenile();
  // Test ve sonraki aşamalar için (tarayıcı konsolundan denenebilir).
  window.Vakalarim = { cizOdyogram: cizOdyogram, temizle: temizle, yedekCoz: yedekCoz, csvIcerik: csvIcerik, sayiOku: sayiOku };

  // Diğer dosyaların (cikti.js, odybot.js) kullandığı ortak arayüz. Vaka verisi bu cihazdan çıkmaz.
  window.OdyoVaka = {
    KULAKLAR: KULAKLAR, YOLLAR: YOLLAR, KULAK_AD: KULAK_AD, YOL_AD: YOL_AD,
    ANA_FREKANSLAR: ANA_FREKANSLAR, TUM_FREKANSLAR: TUM_FREKANSLAR,
    hepsi: function () { return VakaDeposu.hepsi().then(siralaVakalar); },
    acik: function () { return ekran === 'detay' ? bul(acikId) : null; },
    cizOdyogram: cizOdyogram, lejantSembol: lejantSembol,
    lejant: function () { return LEJANT.map(function (x) { return { tanim: x.tanim, metin: x.yazi ? x.yazi.textContent : '' }; }); },
    grafikAyri: function () { return grafikAyri; },
    ptaFrekanslari: function () { return Hesap.PTA_FREKANSLARI[ptaTur]; },
    sonucSatirlari: sonucSatirlari, ekSatirlari: ekSatirlari, ekVarMi: ekVarMi, esikMetni: esikMetni,
    weberMetni: function (v) { return v.weber ? WEBER_AD[v.weber] : ''; },
    testler: TESTLER,
    ozetMetni: ozetMetni, kucukGrafik: kucukGrafik, botaGonder: botaGonder, GONDERILEN_ANAHTAR: GONDERILEN_ANAHTAR
  };
})();
