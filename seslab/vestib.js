/* Ses laboratuvarı → Vestibüler testler (#seslab/vestibuler, 2026-12-07).
   Üç sekme: Kalorik (yukarıdan baş, lateral kanalda endolenf akışı, gözde nistagmus, YFH eğrisi, Jongkees hesaplayıcısı),
   vHIT (baş itmesi, bakışın hedefte kalıp kalmadığı, gizli/açık sakkad, baş ve göz hızı, kazanç), VEMP (cVEMP/oVEMP refleks yolu, dalgalar, eşik, asimetri).
   Yazılar seslab-veri.js → vestib (cümle–kaynak listesi orada). Sayılar şematik.
   Hesaplar ekrandan bağımsız: Node'da require('./seslab/vestib.js') (test: testler/vestib-test.js). */
(function (kok) {
  'use strict';

  /* ---------- hesap (ekrandan bağımsız) ---------- */
  function sayi(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : null; }
  // Jongkees: ttz > 0 → sağ yanıtlar güçlü (solda zayıflık); yu > 0 → sola vuran nistagmus baskın (R30 ve L44 sola vurur)
  function jongkees(v) {
    var r44 = sayi(v.r44), l44 = sayi(v.l44), r30 = sayi(v.r30), l30 = sayi(v.l30);
    if ([r44, l44, r30, l30].some(function (x) { return x == null || x < 0; })) return null;
    var top = r44 + l44 + r30 + l30;
    if (!top) return { ttz: 0, yu: 0, top: 0, r44: r44, l44: l44, r30: r30, l30: l30 };
    return { ttz: ((r30 + r44) - (l30 + l44)) * 100 / top, yu: ((r30 + l44) - (r44 + l30)) * 100 / top, top: top, r44: r44, l44: l44, r30: r30, l30: l30 };
  }
  // Ders notu sınırları: TTZ %20–25, YÜ %25–30 (alt sınırın altı normal, aralık "sınırda", üstü patolojik); iki taraflı: hepsi ≤ 8°/sn; hiperaktif: sıcak > 80, soğuk > 50
  var SINIR = { ttz: [20, 25], yu: [25, 30], iki: 8, sicakUst: 80, sogukUst: 50 };
  function derece(x, s) { x = Math.abs(x); return x > s[1] ? 'patolojik' : x > s[0] ? 'sinirda' : 'normal'; }
  function yorum(j) {
    if (!j) return null;
    var iki = [j.r44, j.l44, j.r30, j.l30].every(function (x) { return x <= SINIR.iki; });
    return {
      ttz: { derece: iki ? 'normal' : derece(j.ttz, SINIR.ttz), taraf: j.ttz > 0 ? 'sol' : j.ttz < 0 ? 'sag' : '' },   // zayıf taraf
      yu: { derece: iki ? 'normal' : derece(j.yu, SINIR.yu), yon: j.yu > 0 ? 'sol' : j.yu < 0 ? 'sag' : '' },         // baskın hızlı faz yönü
      iki: iki,
      hiper: j.r44 > SINIR.sicakUst || j.l44 > SINIR.sicakUst || j.r30 > SINIR.sogukUst || j.l30 > SINIR.sogukUst
    };
  }
  // Uyaran: 'r44' | 'l44' | 'r30' | 'l30' → kulak, sıcak mı, hızlı faz yönü (COWS), endolenf akımı
  function uyaran(id) {
    var kulak = id.charAt(0) === 'r' ? 'sag' : 'sol', sicak = id.slice(1) === '44', karsi = kulak === 'sag' ? 'sol' : 'sag';
    return { kulak: kulak, sicak: sicak, hizli: sicak ? kulak : karsi, akim: sicak ? 'petal' : 'fugal' };
  }
  // Kalorik yanıt zarfı (0..1): 10. sn'den sonra başlar, ~65. sn'de en yüksek, 200. sn'ye doğru söner (şematik)
  var KAL_KAYIT = 200, KAL_UYARIM = 40, KAL_TEPE = [60, 70];
  function zarf(t) {
    if (t <= 10) return 0;
    var x = (t - 10) / 55;
    return x * x * Math.exp(2 * (1 - x));
  }
  // vHIT: baş açısı (°), göz-kafa açısı; dir +1 sağa itme. g: kazanç; sakkad: null | {t0, sure} (ms)
  var ITME = 15, ITME_SURE = 150;
  function yum(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
  function bas(t) { return t <= 0 ? 0 : ITME * yum(t / ITME_SURE); }
  function vhitPlan(yon, durum) {
    var zayif = yon === 'sag' && durum !== 'normal';
    return { g: zayif ? 0.35 : yon === 'sag' ? 0.97 : 0.95, sakkad: !zayif ? null : durum === 'gizli' ? { t0: 85, sure: 38 } : { t0: 215, sure: 45 } };
  }
  function goz(t, p) {
    var b = bas(t);
    if (!p.sakkad) return -p.g * b;
    var s = p.sakkad;
    if (t < s.t0) return -p.g * b;
    if (t >= s.t0 + s.sure) return -b;
    if (!s.sure) return -b;
    // sakkad, eksik kalan açıyı (1 − kazanç) yumuşakça ekler; hız eğrisinde çukur oluşmaz
    return -p.g * b - (1 - p.g) * b * yum((t - s.t0) / s.sure);
  }
  function hiz(f, t) { return (f(t + 0.5) - f(t - 0.5)) * 1000; }   // °/sn (t ms)
  function asimetri(a, b) { return a + b > 0 ? Math.abs(a - b) * 100 / (a + b) : 0; }
  // VEMP: eşik (dB nHL) ve genlik; durum 'yok' / 'sscd' yalnızca sağ kulağı etkiler
  var VEMP = {
    c: { gen: { sag: 120, sol: 108 }, lat: [14.7, 22.5], ad: ['P13', 'N23'], birim: 'µV' },
    o: { gen: { sag: 3.6, sol: 3.2 }, lat: [9.6, 14.9], ad: ['N1', 'P1'], birim: 'µV' }
  };
  function vempEsik(durum, kulak) { if (kulak === 'sag' && durum === 'yok') return null; return kulak === 'sag' && durum === 'sscd' ? 70 : 90; }
  function vempGenlik(tip, durum, kulak, siddet) {
    var e = vempEsik(durum, kulak); if (e == null || siddet < e) return 0;
    return VEMP[tip].gen[kulak] * Math.min(1, (siddet - e + 5) / (105 - 90 + 5));
  }
  function gauss(t, m, s) { var x = (t - m) / s; return Math.exp(-x * x / 2); }
  // Dalga biçimi (−1..1 ölçekli): cVEMP önce pozitif (P13) sonra negatif (N23); oVEMP önce negatif (N1) sonra pozitif (P1)
  function dalga(tip, t) {
    var L = VEMP[tip].lat, ilk = tip === 'c' ? 1 : -1;
    return ilk * 0.5 * (gauss(t, L[0], tip === 'c' ? 2.1 : 1.6) - gauss(t, L[1], tip === 'c' ? 2.8 : 2));
  }
  function gurultu(t, tohum) { return 0.05 * Math.sin(t * 2.3 + tohum) + 0.035 * Math.sin(t * 5.7 + tohum * 2.1) + 0.02 * Math.sin(t * 11.1 + tohum * 0.7); }

  var hesap = { jongkees: jongkees, yorum: yorum, SINIR: SINIR, uyaran: uyaran, zarf: zarf, KAL_KAYIT: KAL_KAYIT, KAL_UYARIM: KAL_UYARIM, KAL_TEPE: KAL_TEPE,
    bas: bas, goz: goz, hiz: hiz, vhitPlan: vhitPlan, ITME: ITME, ITME_SURE: ITME_SURE, asimetri: asimetri,
    VEMP: VEMP, vempEsik: vempEsik, vempGenlik: vempGenlik, dalga: dalga };
  if (typeof module !== 'undefined' && module.exports) { module.exports = hesap; return; }

  /* ---------- ekran ---------- */
  function el(ad, oz, cocuklar) {
    var e = document.createElement(ad);
    if (oz) Object.keys(oz).forEach(function (k) {
      if (k === 'text') e.textContent = oz[k]; else if (k === 'class') e.className = oz[k]; else e.setAttribute(k, oz[k]);
    });
    (cocuklar || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function ara(a, b, t) { return a + (b - a) * t; }
  function virgul(v, n) { return v.toFixed(n == null ? 0 : n).replace('.', ','); }
  function buyuk(t) { return t ? t.charAt(0).toLocaleUpperCase('tr-TR') + t.slice(1) : t; }
  function bul(l, id) { for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return l[0]; }

  var SVG = 'http://www.w3.org/2000/svg';
  var SIMGE = {
    sicak: 'M12 3v10M9 16a3 3 0 1 0 6 0c0-1.2-.7-2.2-1.5-2.7V5.5a1.5 1.5 0 0 0-3 0v7.8C9.7 13.8 9 14.8 9 16zM17 6h3M17 9.5h2',
    soguk: 'M12 2v20M4.5 6.5l15 11M19.5 6.5l-15 11M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5',
    normal: 'M4 12.5l5 5 11-11',
    ttz: 'M4 18V9M9 18V6M15 18v-3M20 18v-2',
    iki: 'M4 18v-3M9 18v-2M15 18v-3M20 18v-2M3 21h18',
    sag: 'M5 12h13M13 7l5 5-5 5',
    sol: 'M19 12H6M11 7l-5 5 5 5',
    gizli: 'M2 14c3 0 4-8 7-8s3 8 5 8M13 9l2-5 2 5',
    acik: 'M2 14c3 0 4-8 7-8s3 8 5 8M17 14l2-8 2 8',
    c: 'M9 3c-1 4 0 8 2 11s2 6 1 7M15 3c1 3 0 6-1 8',
    o: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
    yok: 'M4 12h16M7 8l10 8M17 8L7 16',
    sscd: 'M3 17c3-1 4-10 9-10s6 9 9 10M10 9.5l4-2'
  };
  function simge(ad) {
    var v = document.createElementNS(SVG, 'svg'); v.setAttribute('viewBox', '0 0 24 24'); v.setAttribute('aria-hidden', 'true');
    var y = document.createElementNS(SVG, 'path'); y.setAttribute('d', SIMGE[ad] || SIMGE.normal); v.appendChild(y); return v;
  }
  function ikonluTus(sinif, ad, renk) {
    var ik = el('span', { 'class': 'sl-vs-ik' }); ik.appendChild(simge(ad));
    var b = el('button', { type: 'button', 'class': 'sl-vs-tus ' + (sinif || ''), 'aria-pressed': 'false' }, [ik, el('span', { 'class': 'sl-vs-tyazi' }, [el('strong'), el('small')])]);
    if (renk) b.style.setProperty('--t-renk', 'var(' + renk + ')');
    b.ik = ik; b.ad = b.querySelector('strong'); b.alt = b.querySelector('small'); return b;
  }

  // Animasyon süreleri (sn)
  var KAL_ANIM = 18, VHIT_HAZIR = 0.9, VHIT_AGIR = 8, VHIT_PENCERE = 400, VHIT_SON = 1.4, VEMP_SES = 0.9, VEMP_YOL = 2.2, VEMP_DALGA = 2, VEMP_BEKLE = 1.4;

  function kur(kokEl, ayar) {
    var T = ayar.veri.vestib;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sekme = 'kal', kUyaran = 'r44', kDurum = 'normal', vYon = 'sag', vDurum = 'normal', eTip = 'c', eDurum = 'normal', eSiddet = 105;
    var hesapDeger = null;   // kullanıcının yazdığı değerler (null: seçili durumun örneği)
    var oynuyor = !reduce, saat = 0, son = 0, kare = null;
    var gz = { pos: 0, iz: [], zaman: 0 };   // kalorik: canlı göz izi

    var kap = el('div', { 'class': 'sl sl-vestib' });
    var sekmeler = el('div', { 'class': 'sl-g-sahneler sl-vs-sekmeler', role: 'group' });
    var sTus = ['kal', 'vhit', 'vemp'].map(function (id) {
      var b = el('button', { type: 'button', 'class': 'sl-g-stus', 'aria-pressed': 'false' });
      b.addEventListener('click', function () { if (sekme !== id) { sekme = id; bastan(); } });
      sekmeler.appendChild(b); return { id: id, b: b };
    });
    var giris = el('p', { 'class': 'sl-vs-giris' });

    function secimGrubu(sinif) { var et = el('p', { 'class': 'sl-vs-et' }), sira = el('div', { 'class': 'sl-vs-sira ' + sinif, role: 'group' }); return { et: et, sira: sira }; }
    // Kalorik seçimleri: uyaran rengi kulak (sağ kırmızı, sol mavi), simge sıcak/soğuk
    var gKu = secimGrubu('sl-vs-iki'), kuTus = T.kalUyaranlar.map(function (o) {
      var u = uyaran(o.id), b = ikonluTus('', u.sicak ? 'sicak' : 'soguk', u.kulak === 'sag' ? '--right' : '--left');
      b.addEventListener('click', function () { if (kUyaran !== o.id) { kUyaran = o.id; bastan(); } });
      gKu.sira.appendChild(b); return { o: o, b: b };
    });
    var DUR_RENK = { normal: '--akis-gecti', ttz: '--akis-kaldi', iki: '--akis-sevk', gizli: '--akis-kaldi', acik: '--sl-vs-sakkad', yok: '--akis-sevk', sscd: '--akis-kaldi' };
    var gKd = secimGrubu('sl-vs-uc'), kdTus = T.kalDurumlar.map(function (o) {
      var b = ikonluTus('sl-vs-dik', o.id, DUR_RENK[o.id]);
      b.addEventListener('click', function () { if (kDurum !== o.id) { kDurum = o.id; hesapDeger = null; bastan(); } });
      gKd.sira.appendChild(b); return { o: o, b: b };
    });
    var pKal = el('div', { 'class': 'sl-vs-panel' }, [gKu.et, gKu.sira, gKd.et, gKd.sira]);

    var gVy = secimGrubu('sl-vs-iki'), vyTus = T.vhitYonler.map(function (o) {
      var b = ikonluTus('', o.id, o.id === 'sag' ? '--right' : '--left');
      b.addEventListener('click', function () { if (vYon !== o.id) { vYon = o.id; bastan(); } });
      gVy.sira.appendChild(b); return { o: o, b: b };
    });
    var gVd = secimGrubu('sl-vs-uc'), vdTus = T.vhitDurumlar.map(function (o) {
      var b = ikonluTus('sl-vs-dik', o.id, DUR_RENK[o.id]);
      b.addEventListener('click', function () { if (vDurum !== o.id) { vDurum = o.id; bastan(); } });
      gVd.sira.appendChild(b); return { o: o, b: b };
    });
    var pVhit = el('div', { 'class': 'sl-vs-panel' }, [gVy.et, gVy.sira, gVd.et, gVd.sira]);

    var gEt = secimGrubu('sl-vs-iki'), etTus = T.vempTipler.map(function (o) {
      var b = ikonluTus('', o.id, o.id === 'c' ? '--sl-vs-c' : '--sl-vs-o');
      b.addEventListener('click', function () { if (eTip !== o.id) { eTip = o.id; bastan(); } });
      gEt.sira.appendChild(b); return { o: o, b: b };
    });
    var gEd = secimGrubu('sl-vs-uc'), edTus = T.vempDurumlar.map(function (o) {
      var b = ikonluTus('sl-vs-dik', o.id, DUR_RENK[o.id]);
      b.addEventListener('click', function () { if (eDurum !== o.id) { eDurum = o.id; bastan(); } });
      gEd.sira.appendChild(b); return { o: o, b: b };
    });
    var gEs = secimGrubu('sl-vs-siddet'), esTus = [105, 95, 85, 75].map(function (db) {
      var b = el('button', { type: 'button', 'class': 'sl-vs-db', 'aria-pressed': 'false', text: String(db) });
      b.addEventListener('click', function () { if (eSiddet !== db) { eSiddet = db; bastan(); } });
      gEs.sira.appendChild(b); return { db: db, b: b };
    });
    var esNot = el('p', { 'class': 'sl-vs-not' });
    var pVemp = el('div', { 'class': 'sl-vs-panel' }, [gEt.et, gEt.sira, gEd.et, gEd.sira, gEs.et, gEs.sira, esNot]);

    /* sahne */
    var aNo = el('span', { 'class': 'sl-vs-adim-no' }), aAd = el('strong', { 'class': 'sl-vs-adim-ad' }), aAlt = el('span', { 'class': 'sl-vs-adim-alt' });
    var anlik = el('div', { 'class': 'sl-vs-adim', 'aria-live': 'polite' }, [aNo, aAd, aAlt]), anlikAnahtar = '';
    var cvS = el('canvas', { 'class': 'sl-vs-sahne', role: 'img' }), cvG = el('canvas', { 'class': 'sl-vs-grafik', role: 'img' });
    var IP = window.SesLabIpucu, oynat = el('button', { type: 'button', 'class': 'sl-yuv' });
    var cerceve = el('div', { 'class': 'sl-g-sahne sl-vs-cerceve' }, [cvS, el('div', { 'class': 'sl-sag-alt' }, [oynat])]);
    var grafikK = el('div', { 'class': 'sl-vs-gcerceve' }, [cvG]);
    var oynatIp = IP ? IP.bagla(oynat, function () { return oynuyor ? T.duraklat : T.oynat; }) : null;
    oynat.addEventListener('click', function () {
      if (oynuyor) oynuyor = false; else { oynuyor = true; if (saat >= sure() - 0.05) saat = 0; }
      oynatYaz(); basla();
    });
    function oynatYaz() {
      if (IP) IP.simge(oynat, oynuyor ? 'duraklat' : 'oynat'); else oynat.textContent = oynuyor ? '❚❚' : '▶';
      oynat.setAttribute('aria-label', oynuyor ? T.duraklat : T.oynat); if (oynatIp) oynatIp.yenile();
    }

    /* Jongkees hesaplayıcısı (yalnızca kalorik) */
    var hk = el('section', { 'class': 'card sl-vs-hesap' });
    var hB = el('h3', { 'class': 'g3d-baslik' }), hA = el('p', { 'class': 'sl-vs-not' }), hIzgara = el('div', { 'class': 'sl-vs-hizgara' });
    var hGir = {};
    ['r44', 'l44', 'r30', 'l30'].forEach(function (k) {
      var id = 'sl-vs-h-' + k, g = el('input', { id: id, type: 'text', inputmode: 'decimal', autocomplete: 'off', maxlength: '5' });
      var et = el('label', { 'for': id });
      g.addEventListener('input', function () {
        if (!hesapDeger) { hesapDeger = {}; ['r44', 'l44', 'r30', 'l30'].forEach(function (x) { hesapDeger[x] = hGir[x].g.value; }); }
        hesapDeger[k] = g.value; hesapYaz(); ciz();
      });
      var kutu = el('div', { 'class': 'sl-vs-hgir sl-vs-h-' + k.charAt(0) }, [et, g]);
      hIzgara.appendChild(kutu); hGir[k] = { g: g, et: et };
    });
    var hSonuc = el('div', { 'class': 'sl-vs-hsonuc', 'aria-live': 'polite' }), hF = el('p', { 'class': 'sl-vs-formul' }), hS = el('p', { 'class': 'sl-vs-not' });
    var hSifirla = el('button', { type: 'button', 'class': 'btn sl-vs-sifirla' });
    hSifirla.addEventListener('click', function () { hesapDeger = null; yaz(); });
    [hB, hA, hIzgara, hSonuc, hF, hS, hSifirla].forEach(function (x) { hk.appendChild(x); });

    /* kart */
    var kart = el('article', { 'class': 'card sl-vs-kart' });
    var kB = el('h3', { 'class': 'g3d-baslik' }), kOzet = el('p', { 'class': 'sl-vs-ozet' }), kDeger = el('div', { 'class': 'sl-vs-degerler' }), kL = el('dl', { 'class': 'sl-vs-alanlar' });
    var kIp = el('p', { 'class': 'sl-vs-ipucu' });
    [kB, kOzet, kDeger, kL, kIp].forEach(function (x) { kart.appendChild(x); });
    var uyari = el('p', { 'class': 'sl-g-uyari' }), kaynak = el('p', { 'class': 'sl-g-kaynak' }), duzen = el('div', { 'class': 'sl-vs-duzen' });
    [sekmeler, giris, pKal, pVhit, pVemp, anlik, cerceve, grafikK, hk, kart, uyari, kaynak, duzen].forEach(function (x) { kap.appendChild(x); });
    kokEl.replaceChildren(kap);

    /* ---------- zaman ---------- */
    function vhitSure() { return VHIT_HAZIR + VHIT_PENCERE / 1000 * VHIT_AGIR + VHIT_SON; }
    function sure() { return sekme === 'kal' ? KAL_ANIM : sekme === 'vhit' ? vhitSure() : VEMP_SES + VEMP_YOL + VEMP_DALGA + VEMP_BEKLE; }
    function kalKayit() { return Math.min(KAL_KAYIT, saat / KAL_ANIM * KAL_KAYIT); }
    function vhitMs() { return (saat - VHIT_HAZIR) / VHIT_AGIR * 1000; }   // < 0 hazırlık, > 400 son
    // Hareket azaltma açıksa kendiliğinden oynamaz: kalorik en şiddetli anda, vHIT ve VEMP sonda bekler (Oynat ile izlenir)
    function bastan() {
      if (reduce) { oynuyor = false; saat = sekme === 'kal' ? 65 / KAL_KAYIT * KAL_ANIM : sure() - 0.01; } else saat = 0;
      gz.pos = 0; gz.iz = []; yaz(); basla();
    }

    function kalDurum() { return bul(T.kalDurumlar, kDurum); }
    function kalDeger() { var d = kalDurum(); return hesapDeger || { r44: d.r44, l44: d.l44, r30: d.r30, l30: d.l30 }; }
    function kalTepe() { var v = sayi(kalDeger()[kUyaran]); return v == null ? 0 : Math.max(0, v); }

    /* ---------- yazılar ---------- */
    function dt(et, metin) { return metin ? [el('dt', { text: et }), el('dd', { text: metin })] : []; }
    function deger(et, v, renk) { var p = el('p', { 'class': 'sl-vs-deger' }, [el('span', { text: et }), el('strong', { text: v })]); if (renk) p.style.setProperty('--d-renk', 'var(' + renk + ')'); return p; }
    function secimYaz(g, et, liste, secili, adi) {
      g.et.textContent = et; g.sira.setAttribute('aria-label', et);
      liste.forEach(function (x) { x.b.ad.textContent = x.o.ad; x.b.alt.textContent = x.o.kisa || ''; x.b.setAttribute('aria-pressed', x.o.id === secili ? 'true' : 'false'); if (adi) x.b.setAttribute('aria-label', x.o.ad + ', ' + (x.o.kisa || '')); });
    }
    function yonAd(k) { return k === 'sag' ? T.etSaga : T.etSola; }
    function yaz() {
      sTus.forEach(function (x) { x.b.textContent = x.id === 'kal' ? T.sekmeKal : x.id === 'vhit' ? T.sekmeVhit : T.sekmeVemp; x.b.setAttribute('aria-pressed', x.id === sekme ? 'true' : 'false'); });
      pKal.hidden = sekme !== 'kal'; pVhit.hidden = sekme !== 'vhit'; pVemp.hidden = sekme !== 'vemp'; hk.hidden = sekme !== 'kal';
      giris.textContent = sekme === 'kal' ? T.kalGiris : sekme === 'vhit' ? T.vhitGiris : T.vempGiris;
      secimYaz(gKu, T.kalUyaranSec, kuTus, kUyaran); secimYaz(gKd, T.kalDurumSec, kdTus, kDurum);
      secimYaz(gVy, T.vhitYonSec, vyTus, vYon); secimYaz(gVd, T.vhitDurumSec, vdTus, vDurum);
      secimYaz(gEt, T.vempTipSec, etTus, eTip); secimYaz(gEd, T.vempDurumSec, edTus, eDurum);
      gEs.et.textContent = T.vempSiddetSec; gEs.sira.setAttribute('aria-label', T.vempSiddetSec);
      esTus.forEach(function (x) { x.b.setAttribute('aria-pressed', x.db === eSiddet ? 'true' : 'false'); x.b.setAttribute('aria-label', x.db + ' dB nHL'); });
      esNot.textContent = T.vempSiddetNot;
      var kimlik = sekme;
      if (sekme === 'kal') {
        var u = uyaran(kUyaran), uo = bul(T.kalUyaranlar, kUyaran), d = kalDurum(), tp = kalTepe();
        kB.textContent = uo.ad + ' (' + uo.kisa + ')'; kOzet.textContent = u.sicak ? T.kalSicak : T.kalSoguk;
        kDeger.replaceChildren(
          deger(T.kalHizli, tp > 0 ? buyuk(yonAd(u.hizli)) : T.etYok, u.hizli === 'sag' ? '--right' : '--left'),
          deger(T.etAkim, u.akim === 'petal' ? T.etPetal : T.etFugal),
          deger(T.etTepe, virgul(tp) + ' °/sn'));
        kL.replaceChildren.apply(kL, [].concat(dt(T.etNasil, T.kalNasil + ' ' + T.kalOnce), dt(T.etOlcum, T.kalYfh), dt(T.etDurumda + ': ' + d.ad, d.ozet), dt(T.etKlinik, d.klinik)));
        kIp.replaceChildren(el('strong', { text: T.etIpucu + ': ' }), document.createTextNode(T.kalCows));
        kimlik = 'kal:' + kDurum;
        hesapYaz();
      } else if (sekme === 'vhit') {
        var vd = bul(T.vhitDurumlar, vDurum), p = vhitPlan(vYon, vDurum), pSag = vhitPlan('sag', vDurum), pSol = vhitPlan('sol', vDurum);
        var saglam = vYon === 'sol' && vDurum !== 'normal';
        kB.textContent = bul(T.vhitYonler, vYon).ad + ' · ' + vd.ad; kOzet.textContent = saglam ? T.vhitSolSaglam : vd.ozet;
        kDeger.replaceChildren(
          deger(T.etKazanc, virgul(p.g, 2), p.g < 0.76 ? '--akis-kaldi' : '--akis-gecti'),
          deger(T.etSakkad, !p.sakkad ? T.etSakkadYok : vDurum === 'gizli' ? T.etGizli : T.etAcik),
          deger(T.etAsimetri, '%' + virgul(asimetri(pSag.g, pSol.g))));
        kL.replaceChildren.apply(kL, [].concat(dt(T.etNasil, T.vhitNasil), dt(T.etOlcum, T.vhitKazanc), dt(T.etKlinik, vd.klinik)));
        kIp.replaceChildren(el('strong', { text: T.etIpucu + ': ' }), document.createTextNode(T.vhitIpucu));
        kimlik = 'vhit:' + vDurum;
      } else {
        var to = bul(T.vempTipler, eTip), ed = bul(T.vempDurumlar, eDurum), V = VEMP[eTip];
        var gs = vempGenlik(eTip, eDurum, 'sag', eSiddet), gl = vempGenlik(eTip, eDurum, 'sol', eSiddet), es = vempEsik(eDurum, 'sag'), el2 = vempEsik(eDurum, 'sol');
        var gy = function (g) { return g > 0 ? virgul(g, eTip === 'o' ? 1 : 0) + ' ' + V.birim : T.etDalgaYok; };
        kB.textContent = to.ad + ' · ' + ed.ad; kOzet.textContent = to.ne;
        kDeger.replaceChildren(
          deger(T.etSag, gy(gs) + ' · ' + T.etEsik + ' ' + (es == null ? T.etYokS : es), '--right'),
          deger(T.etSol, gy(gl) + ' · ' + T.etEsik + ' ' + el2, '--left'),
          // Asimetri: iki tarafta dalga varsa ya da bir tarafta hiç yanıt yoksa; bir taraf yalnızca şiddet eşiğinin altındaysa hesaplanmaz
          (function () { var an = (gs > 0 && gl > 0) || (es == null && gl > 0); var as = asimetri(gs, gl);
            return deger(T.etAsimetri, an ? '%' + virgul(as) : '—', an && as > 50 ? '--akis-kaldi' : null); })());
        kL.replaceChildren.apply(kL, [].concat(dt(T.etNasil, to.nasil), dt(T.etYol, to.yol), dt(T.etNormalD, to.dalga + ': ' + to.normal),
          dt(T.etDurumda + ': ' + ed.ad, ed.ozet), dt(T.etKlinik, ed.klinik), dt(T.etAsimetri, T.vempAsimetriF)));
        kIp.replaceChildren(el('strong', { text: T.etIpucu + ': ' }), document.createTextNode(T.vempIpucu));
        kimlik = 'vemp:' + eTip + ':' + eDurum;
      }
      cvS.setAttribute('aria-label', sekme === 'kal' ? T.canvasKal : sekme === 'vhit' ? T.canvasVhit : T.canvasVemp);
      cvG.setAttribute('aria-label', sekme === 'kal' ? T.canvasKalG : sekme === 'vhit' ? T.canvasVhitG : T.canvasVempG);
      uyari.textContent = T.uyari; kaynak.textContent = T.kaynakNot;
      duzen.replaceChildren(); if (ayar.kartEki) ayar.kartEki('vestib', kimlik, duzen);
      oynatYaz(); ciz();
    }
    function hesapYaz() {
      hB.textContent = T.hesapBaslik; hA.textContent = T.hesapAciklama; hF.textContent = T.hesapTtzF + '\n' + T.hesapYuF; hS.textContent = T.hesapSinir;
      hSifirla.textContent = T.hesapSifirla; hSifirla.hidden = !hesapDeger;
      var v = kalDeger();
      ['r44', 'l44', 'r30', 'l30'].forEach(function (k) {
        var x = hGir[k]; x.et.textContent = T['hesap' + k.toUpperCase()];
        if (document.activeElement !== x.g) x.g.value = v[k] == null ? '' : String(v[k]);
      });
      var j = jongkees(v), y = yorum(j);
      if (!j) { hSonuc.replaceChildren(el('p', { 'class': 'sl-vs-not', text: T.yEksik })); return; }
      function satir(et, deger2, der, metin) {
        var renk = der === 'patolojik' ? '--akis-kaldi' : der === 'sinirda' ? '--sl-vs-sinir' : '--akis-gecti';
        var s = el('div', { 'class': 'sl-vs-hsatir' }, [el('span', { text: et }), el('strong', { text: '%' + virgul(Math.abs(deger2)) }), el('em', { text: metin })]);
        s.style.setProperty('--d-renk', 'var(' + renk + ')'); return s;
      }
      var ttzM = y.ttz.derece === 'normal' ? T.yNormal : (y.ttz.derece === 'sinirda' ? T.ySinirda + ' · ' : '') + (y.ttz.taraf === 'sag' ? T.ySagZayif : T.ySolZayif);
      var yuM = y.yu.derece === 'normal' ? T.yNormal : (y.yu.derece === 'sinirda' ? T.ySinirda + ' · ' : '') + (y.yu.yon === 'sag' ? T.ySagaYu : T.ySolaYu);
      var l = [satir(T.hesapTtz, j.ttz, y.ttz.derece, ttzM), satir(T.hesapYu, j.yu, y.yu.derece, yuM)];
      if (y.iki) l.push(el('p', { 'class': 'sl-vs-uyar', text: T.yIki }));
      if (y.hiper) l.push(el('p', { 'class': 'sl-vs-uyar', text: T.yHiper }));
      hSonuc.replaceChildren.apply(hSonuc, l);
    }

    /* ---------- renkler ve tuval ---------- */
    var R = null;
    function renkOku() {
      var cs = getComputedStyle(kap), g = function (n) { return cs.getPropertyValue(n).trim(); };
      R = { ten: g('--sl-vs-ten'), tenK: g('--sl-vs-ten-k'), goz: g('--sl-vs-goz'), iris: g('--sl-vs-iris'), kanal: g('--sl-vs-kanal'), endo: g('--sl-vs-endo'),
        sicak: g('--sl-vs-sicak'), soguk: g('--sl-vs-soguk'), hedef: g('--sl-vs-hedef'), basC: g('--sl-vs-bas'), gozC: g('--sl-vs-gozc'), sakkad: g('--sl-vs-sakkad'),
        yol: g('--sl-vs-yol'), darbe: g('--sl-vs-darbe'), c: g('--sl-vs-c'), o: g('--sl-vs-o'), bant: g('--sl-vs-bant'),
        sag: g('--right'), sol: g('--left'), iyi: g('--akis-gecti'), kotu: g('--akis-kaldi'), ink: g('--ink'), muted: g('--muted'), line: g('--line'), yuzey: g('--surface'), bg: g('--bg') };
    }
    function hazir(cv, oran) {
      var w = cv.clientWidth || 320, h = Math.round(w * oran), dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h); return { c: c, w: w, h: h };
    }
    function yazi(c, s, x, y, renk, boy, hiza, kalin) {
      c.font = (kalin ? '600 ' : '') + boy + 'px "IBM Plex Sans", system-ui, sans-serif'; c.fillStyle = renk; c.textAlign = hiza || 'left'; c.textBaseline = 'middle'; c.fillText(s, x, y);
    }
    function etiket(c, s, x, y, renk, boy, hiza) {   // zeminli küçük yazı
      c.font = '600 ' + boy + 'px "IBM Plex Sans", system-ui, sans-serif'; var w = c.measureText(s).width + 10, hh = boy + 7;
      var x0 = hiza === 'right' ? x - w : hiza === 'center' ? x - w / 2 : x;
      c.fillStyle = R.yuzey; c.globalAlpha = 0.88; yd(c, x0, y - hh / 2, w, hh, hh / 2); c.fill(); c.globalAlpha = 1;
      yazi(c, s, x0 + 5, y, renk, boy, 'left', true);
    }
    function yd(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
    function ok(c, x1, y1, x2, y2, renk, kal) {
      var a = Math.atan2(y2 - y1, x2 - x1), u = 5 + kal * 1.5;
      c.strokeStyle = renk; c.fillStyle = renk; c.lineWidth = kal; c.lineCap = 'round'; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2 - Math.cos(a) * u * 0.6, y2 - Math.sin(a) * u * 0.6); c.stroke();
      c.beginPath(); c.moveTo(x2, y2); c.lineTo(x2 - u * Math.cos(a - 0.5), y2 - u * Math.sin(a - 0.5)); c.lineTo(x2 - u * Math.cos(a + 0.5), y2 - u * Math.sin(a + 0.5)); c.closePath(); c.fill();
    }
    // Yukarıdan bakılan baş (burun yukarıda; hastanın sağı ekranın sağında). aci: radyan (pozitif = sağa döner). Döndürülmüş koordinat sistemine geçer.
    function basCiz(c, cx, cy, r, aci) {
      c.save(); c.translate(cx, cy); c.rotate(aci);
      c.fillStyle = R.ten; c.strokeStyle = R.tenK; c.lineWidth = 2;
      // kulaklar
      [-1, 1].forEach(function (s) { c.beginPath(); c.ellipse(s * r * 0.98, r * 0.05, r * 0.12, r * 0.24, 0, 0, Math.PI * 2); c.fill(); c.stroke(); });
      c.beginPath(); c.ellipse(0, 0, r * 0.88, r, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      // burun
      c.beginPath(); c.moveTo(-r * 0.13, -r * 0.95); c.quadraticCurveTo(0, -r * 1.22, r * 0.13, -r * 0.95); c.fill(); c.stroke();
    }
    function gozCiz(c, x, y, r, kayma, kalin) {   // kayma: -1..1 (sağa +)
      c.fillStyle = R.goz; c.strokeStyle = R.tenK; c.lineWidth = 1.5;
      c.beginPath(); c.ellipse(x, y, r * 1.5, r, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = R.iris; c.beginPath(); c.arc(x + kayma * r * 0.85, y - r * 0.15, r * 0.62, 0, Math.PI * 2); c.fill();
      if (kalin) { c.strokeStyle = kalin; c.lineWidth = 2.5; c.beginPath(); c.ellipse(x, y, r * 1.5 + 3, r + 3, 0, 0, Math.PI * 2); c.stroke(); }
    }

    /* ---------- KALORİK ---------- */
    function kalGozGuncelle(dt) {
      var u = uyaran(kUyaran), tr = kalKayit(), yfh = kalTepe() * zarf(tr), dir = u.hizli === 'sag' ? 1 : -1, A = 9;
      gz.zaman += dt;
      if (yfh > 0.3) {
        gz.pos -= dir * yfh * 0.55 * dt;                       // yavaş faz: hızlı fazın tersine kayar
        if (gz.pos * dir <= -A) gz.pos = dir * A * 0.35;       // hızlı faz: ani düzeltme
      } else gz.pos *= Math.max(0, 1 - dt * 3);
      gz.iz.push({ t: gz.zaman, p: gz.pos });
      while (gz.iz.length && gz.iz[0].t < gz.zaman - 2) gz.iz.shift();
    }
    function cizKal(c, w, h) {
      var u = uyaran(kUyaran), tr = kalKayit(), suda = tr < KAL_UYARIM, yfh = kalTepe() * zarf(tr), dir = u.hizli === 'sag' ? 1 : -1;
      c.fillStyle = R.bg; c.fillRect(0, 0, w, h);
      var cx = w / 2, cy = h * 0.4, r = Math.min(w * 0.2, h * 0.25);
      yazi(c, T.etUstten, 10, 14, R.muted, 11, 'left', true);
      basCiz(c, cx, cy, r, 0);
      // gözler
      var gk = Math.max(-1, Math.min(1, gz.pos / 10));
      [-1, 1].forEach(function (s) { gozCiz(c, s * r * 0.34, -r * 0.62, r * 0.13, gk, null); });
      // lateral kanal (uyarılan kulak tarafında, şematik halka) ve ampulla (öne/içe)
      var s = u.kulak === 'sag' ? 1 : -1, kx = s * r * 0.56, ky = r * 0.02, kr = r * 0.2;
      c.strokeStyle = R.kanal; c.lineWidth = 5; c.beginPath(); c.arc(kx, ky, kr, 0, Math.PI * 2); c.stroke();
      // Şematik halka: ampulla öne-içe; ampullanın yanındaki kısa parça utrikülle birleşme (U), uzun yay kanalın kendisi.
      var ampA = -Math.PI / 2 - s * 0.6, ax = kx + Math.cos(ampA) * kr, ay = ky + Math.sin(ampA) * kr, UA = ampA + s * 1.2, L = Math.PI * 2 - 1.2;
      c.fillStyle = R.kanal; c.beginPath(); c.arc(ax, ay, 6.5, 0, Math.PI * 2); c.fill();
      // endolenf akımı: noktalar uzun yay boyunca; petal → ampullaya doğru, fugal → ampulladan uzağa
      var akis = Math.min(1, zarf(tr) * 1.3), petal = u.akim === 'petal';
      if (akis > 0.05) {
        c.fillStyle = R.endo;
        for (var i = 0; i < 6; i++) {
          var f = (gz.zaman * 0.35 * akis + i / 6) % 1, th = (petal ? f : 1 - f) * L, a = UA + s * th;
          c.globalAlpha = (0.35 + 0.65 * akis) * Math.min(1, Math.min(f, 1 - f) * 6); c.beginPath(); c.arc(kx + Math.cos(a) * kr, ky + Math.sin(a) * kr, 2.8, 0, Math.PI * 2); c.fill();
        }
        c.globalAlpha = 1;
        // ampulladaki ok: akımın yönü
        var ta = ampA - s * 0.5, tx = kx + Math.cos(ta) * kr, ty = ky + Math.sin(ta) * kr;
        if (petal) ok(c, tx, ty, ax + (tx - ax) * 0.25, ay + (ty - ay) * 0.25, R.endo, 2.5);
        else ok(c, ax + (tx - ax) * 0.2, ay + (ty - ay) * 0.2, tx + (tx - ax) * 0.4, ty + (ty - ay) * 0.4, R.endo, 2.5);
      }
      // dış kulak yoluna su
      var renkSu = u.sicak ? R.sicak : R.soguk, ex = s * r * 1.12;
      if (suda) {
        c.strokeStyle = R.muted; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(ex + s * r * 0.55, r * 0.05); c.lineTo(ex + s * r * 0.14, r * 0.05); c.stroke();
        c.fillStyle = renkSu;
        for (var d = 0; d < 4; d++) { var f = ((gz.zaman * 1.4 + d / 4) % 1); c.globalAlpha = 1 - f; c.beginPath(); c.arc(ex + s * r * (0.12 - f * 0.18), r * 0.05 + Math.sin(d * 2) * 3, 3, 0, Math.PI * 2); c.fill(); }
        c.globalAlpha = 1;
      }
      c.restore();
      // yazılar (döndürülmemiş)
      etiket(c, T.etSag, cx + r * 1.02, cy - r * 0.62, R.sag, 12, 'left');
      etiket(c, T.etSol, cx - r * 1.02, cy - r * 0.62, R.sol, 12, 'right');
      var kxS = cx + s * r * 0.56;
      etiket(c, T.etKanal, kxS, cy + r * 0.5, R.ink, 10, 'center');
      if (suda) etiket(c, (u.sicak ? T.etSicak : T.etSoguk) + ' · ' + (u.sicak ? '44' : '30') + ' °C', cx + s * r * 1.25, cy - r * 0.42, renkSu, 11, s > 0 ? 'right' : 'left');
      // hızlı faz oku
      if (yfh > 0.3) {
        var oy = cy - r * 1.05 + 4, ox = cx;
        ok(c, ox - dir * 18, oy - 16, ox + dir * 26, oy - 16, u.hizli === 'sag' ? R.sag : R.sol, 3);
        etiket(c, T.kalHizli + ': ' + yonAd(u.hizli), ox + dir * 32, oy - 16, u.hizli === 'sag' ? R.sag : R.sol, 11, dir > 0 ? 'left' : 'right');
      }
      // canlı göz izi (son 2 sn)
      var sy = h * 0.8, sh = h * 0.15, sx0 = 12, sx1 = w - 62;
      c.fillStyle = R.yuzey; yd(c, sx0, sy - sh / 2 - 12, sx1 - sx0, sh + 24, 10); c.fill();
      yazi(c, T.etGozIzi, sx0 + 8, sy - sh / 2 - 2, R.muted, 10, 'left', true);
      yazi(c, T.etSag + ' ↑', sx1 - 8, sy - sh / 2 - 2, R.sag, 10, 'right', true);
      c.strokeStyle = R.line; c.lineWidth = 1; c.beginPath(); c.moveTo(sx0 + 8, sy + 4); c.lineTo(sx1 - 8, sy + 4); c.stroke();
      if (gz.iz.length > 1) {
        c.strokeStyle = R.ink; c.lineWidth = 1.8; c.beginPath();
        gz.iz.forEach(function (q, i) { var x = sx1 - 8 - (gz.zaman - q.t) / 2 * (sx1 - sx0 - 16), y = sy + 4 - q.p / 10 * sh * 0.45; if (i) c.lineTo(x, y); else c.moveTo(x, y); });
        c.stroke();
      }
    }
    function cizKalGrafik(c, w, h) {
      var tp = kalTepe(), u = uyaran(kUyaran), tr = kalKayit(), renk = u.kulak === 'sag' ? R.sag : R.sol;
      var sl = 44, sr = w - 12, su = 16, sa = h - 34, ymax = Math.max(30, Math.ceil(tp * 1.25 / 10) * 10);
      function X(t) { return sl + t / KAL_KAYIT * (sr - sl); } function Y(v) { return sa - v / ymax * (sa - su); }
      c.fillStyle = R.yuzey; c.fillRect(0, 0, w, h);
      // eksenler, ızgara
      c.strokeStyle = R.line; c.lineWidth = 1;
      for (var v = 0; v <= ymax; v += ymax / 3) { c.beginPath(); c.moveTo(sl, Y(v)); c.lineTo(sr, Y(v)); c.stroke(); yazi(c, virgul(v), sl - 6, Y(v), R.muted, 10, 'right'); }
      [0, 40, 100, 150, 200].forEach(function (t) { yazi(c, String(t), X(t), sa + 12, R.muted, 10, 'center'); });
      yazi(c, T.etSure, (sl + sr) / 2, h - 8, R.muted, 10, 'center');
      c.save(); c.translate(11, (su + sa) / 2); c.rotate(-Math.PI / 2); yazi(c, T.etYfh, 0, 0, R.muted, 10, 'center'); c.restore();
      // uyarım ve en şiddetli 10 sn bantları
      c.fillStyle = u.sicak ? R.sicak : R.soguk; c.globalAlpha = 0.12; c.fillRect(X(0), su, X(KAL_UYARIM) - X(0), sa - su); c.globalAlpha = 1;
      c.fillStyle = R.bant; c.fillRect(X(KAL_TEPE[0]), su, X(KAL_TEPE[1]) - X(KAL_TEPE[0]), sa - su);
      // tam eğri (silik), çizilen kısım
      function egri(bit, kal, alfa) {
        c.strokeStyle = renk; c.lineWidth = kal; c.globalAlpha = alfa; c.beginPath();
        for (var t = 0; t <= bit; t += 1) { var y = Y(tp * zarf(t)); if (t) c.lineTo(X(t), y); else c.moveTo(X(t), y); }
        c.stroke(); c.globalAlpha = 1;
      }
      egri(KAL_KAYIT, 1.5, 0.25); egri(tr, 2.5, 1);
      c.fillStyle = renk; c.beginPath(); c.arc(X(tr), Y(tp * zarf(tr)), 4, 0, Math.PI * 2); c.fill();
      if (tr >= KAL_TEPE[0]) etiket(c, T.etTepe + ' ' + virgul(tp) + ' °/sn', Math.min(sr - 4, X(KAL_TEPE[1]) + 6), Math.max(su + 10, Y(tp) - 4), R.ink, 11, X(KAL_TEPE[1]) + 130 > sr ? 'right' : 'left');
    }

    /* ---------- vHIT ---------- */
    var GOR = 2.2;   // çizimde açılar görünür olsun diye büyütülür (şematik)
    function cizVhit(c, w, h) {
      var p = vhitPlan(vYon, vDurum), dir = vYon === 'sag' ? 1 : -1, t = vhitMs(), tt = Math.max(0, Math.min(VHIT_PENCERE, t));
      var bAci = bas(tt), gAci = goz(tt, p);
      if (t > VHIT_PENCERE) { var geri = Math.min(1, (t - VHIT_PENCERE) / (VHIT_SON * 1000 / VHIT_AGIR)); bAci = ITME * (1 - yum(geri)); gAci = -bAci; }
      var bakis = (bAci + gAci) * dir;   // dünya koordinatında bakış (°; sağ +)
      c.fillStyle = R.bg; c.fillRect(0, 0, w, h);
      var cx = w / 2, cy = h * 0.66, r = Math.min(w * 0.2, h * 0.24), hy = h * 0.1;
      yazi(c, T.etUstten, 10, 14, R.muted, 11, 'left', true);
      if (t >= 0 && t <= VHIT_PENCERE) etiket(c, T.etAgir, w - 10, 14, R.muted, 10, 'right');
      // hedef
      c.fillStyle = R.hedef; c.beginPath(); c.arc(cx, hy, 7, 0, Math.PI * 2); c.fill();
      c.strokeStyle = R.hedef; c.lineWidth = 2; c.beginPath(); c.arc(cx, hy, 12, 0, Math.PI * 2); c.stroke();
      etiket(c, T.etHedef, cx + 18, hy, R.muted, 10, 'left');
      // bakış çizgisi (gözlerin ortasından)
      var ba = bAci * dir * GOR * Math.PI / 180, gx = cx + Math.sin(ba) * (-r * 0.62) * -1, gy = cy + Math.cos(ba) * (-r * 0.62);
      // hedefe giden doğrultu + bakış hatası (bakış hedefteyse çizgi tam hedefe varır)
      var bakA = Math.atan2(cx - gx, gy - hy) + bakis * GOR * Math.PI / 180, uz = (gy - hy) / Math.cos(bakA), bx = gx + Math.sin(bakA) * uz, by = hy;
      var tam = Math.abs(bakis) < 1;
      c.strokeStyle = tam ? R.iyi : R.kotu; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(gx, gy); c.lineTo(bx, by); c.stroke(); c.setLineDash([]);
      if (!tam) { c.strokeStyle = R.kotu; c.lineWidth = 2.5; c.beginPath(); c.moveTo(bx - 6, by - 6); c.lineTo(bx + 6, by + 6); c.moveTo(bx + 6, by - 6); c.lineTo(bx - 6, by + 6); c.stroke(); }
      // baş ve gözler
      basCiz(c, cx, cy, r, ba);
      var gozK = Math.max(-1, Math.min(1, gAci * dir * GOR / 30));
      var sakkadda = p.sakkad && tt >= p.sakkad.t0 && tt < p.sakkad.t0 + p.sakkad.sure && t <= VHIT_PENCERE;
      [-1, 1].forEach(function (s) { gozCiz(c, s * r * 0.34, -r * 0.62, r * 0.14, gozK, sakkadda ? R.sakkad : null); });
      c.restore();
      // baş dönüş oku
      if (t >= 0 && t <= ITME_SURE) ok(c, cx - dir * r * 0.5, cy + r * 1.25, cx + dir * r * 0.7, cy + r * 1.25, vYon === 'sag' ? R.sag : R.sol, 3.5);
      etiket(c, T.etBakis, gx + (bx - gx) * 0.45 + 8, gy + (by - gy) * 0.45, tam ? R.iyi : R.kotu, 10, 'left');
    }
    function cizVhitGrafik(c, w, h) {
      var p = vhitPlan(vYon, vDurum), t = Math.min(VHIT_PENCERE, vhitMs());
      var fb = function (m) { return hiz(bas, m); }, fg = function (m) { return -hiz(function (x) { return goz(x, p); }, m); };
      var enC = 0; for (var q = 0; q <= VHIT_PENCERE; q += 4) enC = Math.max(enC, fg(q), fb(q));
      var sl = 42, sr = w - 12, su = 18, sa = h - 34, ymin = -40, ymax = Math.max(300, Math.ceil(enC / 100) * 100);
      function X(m) { return sl + m / VHIT_PENCERE * (sr - sl); } function Y(v) { return sa - (v - ymin) / (ymax - ymin) * (sa - su); }
      c.fillStyle = R.yuzey; c.fillRect(0, 0, w, h);
      c.strokeStyle = R.line; c.lineWidth = 1;
      for (var v0 = 0; v0 <= ymax; v0 += 100) (function (v) { c.beginPath(); c.moveTo(sl, Y(v)); c.lineTo(sr, Y(v)); c.stroke(); yazi(c, String(v), sl - 6, Y(v), R.muted, 10, 'right'); })(v0);
      [0, 100, 200, 300, 400].forEach(function (m) { yazi(c, String(m), X(m), sa + 12, R.muted, 10, 'center'); });
      yazi(c, T.etZaman, (sl + sr) / 2, h - 8, R.muted, 10, 'center');
      c.save(); c.translate(11, (su + sa) / 2); c.rotate(-Math.PI / 2); yazi(c, T.etHiz, 0, 0, R.muted, 10, 'center'); c.restore();
      function egri(f, renk, kal, bit) {
        c.strokeStyle = renk; c.lineWidth = kal; c.beginPath();
        for (var m = 0; m <= bit; m += 2) { var y = Y(f(m)); if (m) c.lineTo(X(m), y); else c.moveTo(X(m), y); }
        c.stroke();
      }
      egri(fb, R.basC, 1, VHIT_PENCERE); c.globalAlpha = 0.25; egri(fg, R.gozC, 1, VHIT_PENCERE); c.globalAlpha = 1;
      if (t > 0) { egri(fb, R.basC, 2.5, t); egri(fg, R.gozC, 2.5, t); }
      // gösterge
      var lx = sr - 6;
      etiket(c, T.etBasHizi, lx, su + 2, R.basC, 10, 'right'); etiket(c, T.etGozHizi, lx, su + 22, R.gozC, 10, 'right');
      if (p.sakkad && t > p.sakkad.t0 + p.sakkad.sure / 2) {
        var sm = p.sakkad.t0 + p.sakkad.sure / 2;
        etiket(c, (vDurum === 'gizli' ? T.etGizli : T.etAcik), X(sm) + 10, Math.max(su + 44, Math.min(sa - 10, Y(fg(sm) * 0.6))), R.sakkad, 10, 'left');
      }
      etiket(c, T.etKazanc + ' ' + virgul(p.g, 2), sl + 6, su + 2, p.g < 0.76 ? R.kotu : R.iyi, 11, 'left');
    }

    /* ---------- VEMP ---------- */
    function vempDugumler() {
      var to = bul(T.vempTipler, eTip);
      return [T.etKulaklik].concat(to.yol.split(/\s*→\s*/));
    }
    function sar(c, s, maxW) {
      var k = s.split(' '), l = [], sat = '';
      k.forEach(function (x) { var d = sat ? sat + ' ' + x : x; if (c.measureText(d).width > maxW && sat) { l.push(sat); sat = x; } else sat = d; });
      if (sat) l.push(sat); return l;
    }
    function vempEvre() {
      var t = saat;
      if (t < VEMP_SES) return { ad: 'ses', u: t / VEMP_SES };
      t -= VEMP_SES; if (t < VEMP_YOL) return { ad: 'yol', u: t / VEMP_YOL };
      t -= VEMP_YOL; if (t < VEMP_DALGA) return { ad: 'dalga', u: t / VEMP_DALGA };
      return { ad: 'son', u: 1 };
    }
    function cizVemp(c, w, h) {
      c.fillStyle = R.bg; c.fillRect(0, 0, w, h);
      var d = vempDugumler(), n = d.length, ev = vempEvre(), varMi = vempGenlik(eTip, eDurum, 'sag', eSiddet) > 0;
      var dur = varMi ? n - 1 : 1;   // yanıt yoksa sinyal uç organda kalır
      var kolon = 3, satir = Math.ceil(n / kolon), pad = 10, bw = (w - pad * (kolon + 1)) / kolon, bh = Math.min(64, (h - 40 - pad * (satir + 1)) / satir);
      var y0 = 30;
      yazi(c, T.etUyarilan + ': ' + T.etSag, 10, 14, R.sag, 11, 'left', true);
      var mer = [];
      for (var i = 0; i < n; i++) {
        var sr2 = Math.floor(i / kolon), k = i % kolon; if (sr2 % 2) k = kolon - 1 - k;   // yılan düzeni
        var x = pad + k * (bw + pad), y = y0 + pad + sr2 * (bh + pad + 6);
        mer.push({ x: x + bw / 2, y: y + bh / 2, x0: x, y0: y });
      }
      // oklar
      for (var j = 0; j < n - 1; j++) {
        var a = mer[j], b = mer[j + 1], ayniSatir = Math.abs(a.y - b.y) < 2;
        var x1 = ayniSatir ? a.x + Math.sign(b.x - a.x) * bw / 2 : a.x, y1 = ayniSatir ? a.y : a.y + bh / 2, x2 = ayniSatir ? b.x - Math.sign(b.x - a.x) * bw / 2 : b.x, y2 = ayniSatir ? b.y : b.y - bh / 2;
        ok(c, x1, y1, x2, y2, R.yol, 2);
      }
      // kutular
      var renkT = eTip === 'c' ? R.c : R.o, ilerle = ev.ad === 'ses' ? 0 : ev.ad === 'yol' ? ev.u * dur : dur;
      c.font = '600 11px "IBM Plex Sans", system-ui, sans-serif';
      mer.forEach(function (m, i) {
        var aktif = i <= ilerle + 0.01 && (ev.ad !== 'ses' || i === 0);
        c.fillStyle = aktif ? R.yuzey : R.bg; c.strokeStyle = aktif ? (i === n - 1 ? renkT : R.darbe) : R.line; c.lineWidth = aktif ? 2 : 1.2;
        yd(c, m.x0, m.y - bh / 2, bw, bh, 10); c.fill(); c.stroke();
        var sat = sar(c, d[i].charAt(0).toLocaleUpperCase('tr-TR') + d[i].slice(1), bw - 10);
        sat.slice(0, 3).forEach(function (s, q) { yazi(c, s, m.x, m.y + (q - (Math.min(3, sat.length) - 1) / 2) * 13, aktif ? R.ink : R.muted, 11, 'center', true); });
      });
      // ses dalgaları
      if (ev.ad === 'ses') {
        var m0 = mer[0];
        c.strokeStyle = R.darbe; c.lineWidth = 2;
        for (var q = 0; q < 3; q++) { var rr = 8 + ((ev.u * 3 + q / 3) % 1) * 22; c.globalAlpha = 1 - ((ev.u * 3 + q / 3) % 1); c.beginPath(); c.arc(m0.x0 + bw - 4, m0.y, rr, -0.7, 0.7); c.stroke(); }
        c.globalAlpha = 1;
      }
      // darbe
      if (ev.ad === 'yol') {
        var konum = ev.u * dur, i0 = Math.min(n - 2, Math.floor(konum)), f = konum - i0, A = mer[i0], B = mer[Math.min(n - 1, i0 + 1)];
        var px = ara(A.x, B.x, f), py = ara(A.y, B.y, f);
        c.fillStyle = R.darbe; c.beginPath(); c.arc(px, py, 7, 0, Math.PI * 2); c.fill();
        c.globalAlpha = 0.3; c.beginPath(); c.arc(px, py, 13, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
      }
      if (!varMi && ev.ad !== 'ses') {
        var mm = mer[dur];
        c.strokeStyle = R.kotu; c.lineWidth = 3; c.beginPath(); c.moveTo(mm.x0 + bw - 16, mm.y - bh / 2 + 4); c.lineTo(mm.x0 + bw - 4, mm.y - bh / 2 + 16); c.moveTo(mm.x0 + bw - 4, mm.y - bh / 2 + 4); c.lineTo(mm.x0 + bw - 16, mm.y - bh / 2 + 16); c.stroke();
      }
    }
    function cizVempGrafik(c, w, h) {
      var V = VEMP[eTip], ev = vempEvre(), bit = ev.ad === 'dalga' ? ev.u : ev.ad === 'son' ? 1 : 0;
      var sl = 44, sr = w - 12, tmax = eTip === 'c' ? 40 : 30;
      c.fillStyle = R.yuzey; c.fillRect(0, 0, w, h);
      var izler = [{ k: 'sag', renk: R.sag, y: h * 0.3 }, { k: 'sol', renk: R.sol, y: h * 0.66 }], olcek = h * 0.16;
      function X(t) { return sl + t / tmax * (sr - sl); }
      c.strokeStyle = R.line; c.lineWidth = 1;
      for (var t = 0; t <= tmax; t += 10) { c.beginPath(); c.moveTo(X(t), 14); c.lineTo(X(t), h - 26); c.stroke(); yazi(c, String(t), X(t), h - 16, R.muted, 10, 'center'); }
      yazi(c, 'ms', sr, h - 5, R.muted, 10, 'right');
      izler.forEach(function (iz, n) {
        var g = vempGenlik(eTip, eDurum, iz.k, eSiddet), gOran = g / V.gen.sag;
        yazi(c, iz.k === 'sag' ? T.etSag : T.etSol, 8, iz.y, iz.renk, 11, 'left', true);
        c.strokeStyle = iz.renk; c.lineWidth = 2; c.beginPath();
        var tSon = tmax * bit;
        for (var q = 0; q <= tSon; q += 0.2) {
          var v = dalga(eTip, q) * gOran + gurultu(q, n * 3.1 + eSiddet * 0.07);
          var y = iz.y - v * olcek * 2; if (q) c.lineTo(X(q), y); else c.moveTo(X(q), y);
        }
        c.stroke();
        if (bit >= 1) {
          if (g > 0) {
            V.lat.forEach(function (L, i) {
              var v = dalga(eTip, L) * gOran, y = iz.y - v * olcek * 2;
              c.fillStyle = iz.renk; c.beginPath(); c.arc(X(L), y, 3, 0, Math.PI * 2); c.fill();
              etiket(c, V.ad[i], X(L), y + (v > 0 ? -12 : 12), iz.renk, 10, 'center');
            });
            etiket(c, virgul(g, eTip === 'o' ? 1 : 0) + ' ' + V.birim, sr - 2, iz.y - olcek * 1.1, R.ink, 10, 'right');
          } else etiket(c, T.etDalgaYok, sr - 2, iz.y - olcek * 1.1, R.kotu, 10, 'right');
        }
      });
      etiket(c, eSiddet + ' dB nHL', sl + 4, 12, R.muted, 10, 'left');
    }

    /* ---------- ortak ---------- */
    function ciz() {
      if (!R) renkOku();
      var s = hazir(cvS, sekme === 'vemp' ? 0.72 : 0.78), g = hazir(cvG, 0.56);
      if (sekme === 'kal') { cizKal(s.c, s.w, s.h); cizKalGrafik(g.c, g.w, g.h); }
      else if (sekme === 'vhit') { cizVhit(s.c, s.w, s.h); cizVhitGrafik(g.c, g.w, g.h); }
      else { cizVemp(s.c, s.w, s.h); cizVempGrafik(g.c, g.w, g.h); }
      sahneYaz();
    }
    function sahneYaz() {
      var no = '', ad = '', alt = '', renk = '--sl-vs-bas';
      if (sekme === 'kal') {
        var tr = kalKayit(), u = uyaran(kUyaran);
        no = T.kalSaniye + ' · ' + Math.round(tr) + ' / ' + KAL_KAYIT + ' sn';
        if (tr < KAL_UYARIM) { ad = T.kalSahneUyarim; alt = T.kalSahneUyarimAlt; renk = u.sicak ? '--sl-vs-sicak' : '--sl-vs-soguk'; }
        else if (tr < KAL_TEPE[0]) { ad = T.kalSahneArtis; alt = T.kalSahneArtisAlt; renk = u.kulak === 'sag' ? '--right' : '--left'; }
        else if (tr < KAL_TEPE[1]) { ad = T.kalSahneTepe; alt = T.kalSahneTepeAlt; renk = '--akis-gecti'; }
        else { ad = T.kalSahneSonme; alt = T.kalSahneSonmeAlt; renk = '--akis-sevk'; }
        if (kalTepe() <= 0.3 && tr >= KAL_UYARIM) { ad = T.etYok; alt = T.kalSahneSonmeAlt; renk = '--akis-sevk'; }
      } else if (sekme === 'vhit') {
        var m = vhitMs(), p = vhitPlan(vYon, vDurum), z = 0;
        if (m < 0) { z = 1; ad = T.vhitSahneHazir; alt = T.vhitSahneHazirAlt; renk = '--sl-vs-hedef'; }
        else if (p.sakkad && m >= p.sakkad.t0 && m < p.sakkad.t0 + p.sakkad.sure + 60) { z = 3; ad = vDurum === 'gizli' ? T.vhitSahneGizli : T.vhitSahneAcik; alt = vDurum === 'gizli' ? T.vhitSahneGizliAlt : T.vhitSahneAcikAlt; renk = '--sl-vs-sakkad'; }
        else if (m <= ITME_SURE + 40) { z = 2; ad = T.vhitSahneItme; alt = T.vhitSahneItmeAlt; renk = vYon === 'sag' ? '--right' : '--left'; }
        else { z = 4; ad = T.vhitSahneSon; alt = T.vhitSahneSonAlt; renk = '--akis-gecti'; }
        no = (m >= 0 && m <= VHIT_PENCERE ? Math.round(m) + ' ms · ' : '') + T.etAgir;
        if (z === 1 || z === 4) no = '';
      } else {
        var ev = vempEvre(), var2 = vempGenlik(eTip, eDurum, 'sag', eSiddet) > 0;
        no = eSiddet + ' dB nHL';
        if (ev.ad === 'ses') { ad = T.vempSahneSes; alt = T.vempSahneSesAlt; renk = '--sl-vs-darbe'; }
        else if (ev.ad === 'yol') { ad = T.vempSahneYol; alt = T.vempSahneYolAlt; renk = eTip === 'c' ? '--sl-vs-c' : '--sl-vs-o'; }
        else if (var2) { ad = T.vempSahneDalga; alt = T.vempSahneDalgaAlt; renk = '--akis-gecti'; }
        else { ad = T.vempSahneYok; alt = T.vempSahneYokAlt; renk = '--akis-kaldi'; }
      }
      var anahtar = sekme + '|' + ad + '|' + alt + '|' + no;
      if (anahtar === anlikAnahtar) return;
      var yeniSahne = anlikAnahtar.split('|').slice(0, 2).join('|') !== anahtar.split('|').slice(0, 2).join('|');
      anlikAnahtar = anahtar;
      aNo.textContent = no; aNo.hidden = !no; aAd.textContent = ad; aAlt.textContent = alt;
      anlik.style.setProperty('--adim-renk', 'var(' + renk + ')');
      if (yeniSahne && !reduce) { anlik.classList.remove('sl-vs-adim-yeni'); void anlik.offsetWidth; anlik.classList.add('sl-vs-adim-yeni'); }
    }
    function adim(z) {
      kare = null;
      var d = Math.min(0.05, (z - son) / 1000); son = z;
      if (oynuyor) {
        saat += d;
        if (saat > sure()) { saat = 0; gz.iz = []; }
      }
      if (sekme === 'kal') kalGozGuncelle(oynuyor ? d : 0);
      ciz();
      if (oynuyor && kap.offsetParent !== null) kare = requestAnimationFrame(adim);
    }
    function basla() { if (!kare && oynuyor) { son = performance.now(); kare = requestAnimationFrame(adim); } else ciz(); }
    function dur() { if (kare) cancelAnimationFrame(kare); kare = null; }

    window.addEventListener('resize', function () { if (kap.offsetParent !== null) ciz(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) dur(); else if (kap.offsetParent !== null) basla(); });
    var ortam = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    function temaDegis() { R = null; if (kap.offsetParent !== null) ciz(); }
    if (ortam && ortam.addEventListener) ortam.addEventListener('change', temaDegis);
    if (window.MutationObserver) new MutationObserver(temaDegis).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });

    if (reduce) saat = 65 / KAL_KAYIT * KAL_ANIM;
    yaz();
    return {
      goster: function () { R = null; yaz(); basla(); },
      durdur: function () { dur(); },
      yenile: function () { R = null; yaz(); }
    };
  }

  hesap.kur = kur;
  kok.SesLabVestib = hesap;
})(typeof window !== 'undefined' ? window : this);
