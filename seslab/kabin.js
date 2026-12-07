/* Ses laboratuvarı → Sanal hasta → Kabin modu (2026-12-07). Tam ekran: üstte kabin (hastanın başı), solda odyometre ekranı (canlı odyogram),
   sağda özgün iki kanallı odyometre paneli (hiçbir gerçek cihazın kopyası değil). Sonunda test sonuç formu; tanıyı öğrenci yazar.
   Saf ses yanıt modeli ve maskeleme seslab/sanal.js'ten (SesLabSanal). Yazılar seslab-veri.js → kabin.
   Konuşma testleri kaynağı: Odyolojide Laboratuvar Uygulamaları ders notu "Konuşma Odyometrisi" (ODY 104):
     SRT = iki/üç heceli kelimelerin en az %50'sinin tekrarlandığı en düşük düzey; her düzeyde en az 4 kelime; azalan yöntemde doğru tekrarda 10 dB azalt, tekrar edemezse 5 dB artır;
     SSO (500-1000-2000 Hz hava) ile SRT arasında +5/−10 dB uyum; SD 25 tek heceli kelimeyle, sıklıkla MCL'de; MCL konuşma sürerken en rahat düzey;
     UCL konuşma sürerken yavaşça artırılır, rahatsız olduğunu söylediği düzey; normalde SRT ≈ 20, MCL 40–60, SD %90–100, UCL 100–110 dB.
   Ek tuşlar ve özel testler (2026-12-07), kaynaklar:
     Aynı dersin saf ses notu: önce yönerge verilir; uyaran süresi 300 ms–3 sn; kesikli uyaran sürekliye göre daha kolay fark edilir; iki frekans arasında
       25 dB ya da daha fazla fark varsa ara frekanslara (750, 1500, 3000 Hz) bakılır; 8000–18000 Hz yüksek frekans odyometrisi; tinnitus frekansı yakınında
       yanlış pozitif yanıt olabilir, warble ton kullanılır; test kişisi uyarı gelmeden yanıt verebilir.
     Davranışsal Testler ders notu (ABLB, SISI, Tone decay, fonksiyonel kayıp): ABLB'de test frekansında bir kulak normal, iki kulak farkı 25–55 dB, normal kulağa
       20 dB SL ile başlanır, 20 dB artırılır; + recruitment koklear, decruitment retrokoklear. SISI 20 dB SL'de, 1 dB'lik 20 artım, %0–70 negatif, %70 üstü pozitif,
       koklear komponenti olmayan retrokoklear patolojide %0. Tone decay eşik + 5 dB, 60 sn; Carhart: 0–15 dB normal, 15–30 koklear, 30 ve üstü retrokoklear (ya da koklear).
       Fonksiyonel kayıp: gecikmeli, kararsız yanıtlar; SSO ile SRT uyumsuz (SRT daha iyi).
     Odyolojide Ayırıcı Tanı ders notu (Weber): tek taraflı SNİK'te iyi kulağa, tek taraflı iletim kaybında hasta kulağa lateralize; simetrikte ortada.
     Stenger: Interacoustics Academy "Stenger test": iki kulak farkı en az 20 dB; kötü kulağa eşiğin 10–20 dB altı, iyi kulağa 10–20 dB üstü aynı anda; yanıt yoksa pozitif.
   Vakaların konuşma ve eşik üstü değerleri, yüksek frekans eşikleri, ara frekanslar (komşu frekansların ortalaması) kurgusal ve şematiktir.
   Hesaplar ekrandan bağımsız (test: testler/kabin-test.js). */
(function (kok) {
  'use strict';
  var S = (typeof module !== 'undefined' && module.exports) ? require('./sanal.js') : kok.SesLabSanal;

  /* ---------- vakaların ek değerleri (kurgusal) ---------- */
  // yanit: 'buton' = iş birliği iyi, düğmeye basar (ekranda yanıt simgesi); 'el' = elini kaldırıp "Duydum" der
  // ust[kulak] = eşik üstü bulgular (kulağın koklear/nöral tutulumu olan frekanslarında): rek (var/yok/decr), sisi (%), erime (dB)
  // yf = 10000, 12500, 14000, 16000 Hz hava yolu eşikleri; tin = çınlama (yanlış pozitif yanıt frekansları); srt = SSO'dan farklı SRT
  var NORMAL_UST = { rek: 'yok', sisi: 0, erime: 5 };
  var VAKA_EK = {
    v1: { yanit: 'buton', sag: { sd: 100, mcl: 50, ucl: 105 }, sol: { sd: 100, mcl: 50, ucl: 105 }, yf: { sag: [10, 15, 20, 25], sol: [15, 15, 20, 30] } },
    v2: { yanit: 'buton', sag: { sd: 40, mcl: 100, ucl: 110 }, sol: { sd: 100, mcl: 50, ucl: 105 }, ust: { sag: { rek: 'var', sisi: 90, erime: 20 } }, yf: { sag: [105, 115, 125, 125], sol: [20, 25, 30, 35] } },
    v3: { yanit: 'el', sag: { sd: 100, mcl: 50, ucl: 105 }, sol: { sd: 100, mcl: 85, ucl: 125 }, yf: { sag: [15, 20, 25, 30], sol: [45, 50, 55, 60] } },
    v4: { yanit: 'el', sag: { sd: 80, mcl: 95, ucl: 115 }, sol: { sd: 84, mcl: 90, ucl: 115 }, ust: { sag: { rek: 'var', sisi: 75, erime: 20 }, sol: { rek: 'var', sisi: 75, erime: 20 } }, yf: { sag: [90, 100, 110, 125], sol: [85, 95, 105, 125] } },
    v5: { yanit: 'buton', sag: { sd: 92, mcl: 55, ucl: 105 }, sol: { sd: 88, mcl: 55, ucl: 100 }, ust: { sag: { rek: 'var', sisi: 90, erime: 20 }, sol: { rek: 'var', sisi: 90, erime: 20 } },
      yf: { sag: [45, 55, 65, 75], sol: [50, 60, 70, 80] }, tin: { kulak: ['sag', 'sol'], f: [3000, 4000, 6000] } },
    v6: { yanit: 'buton', gecikme: 2.2, sag: { sd: 100, mcl: 50, ucl: 105 }, sol: { sd: 92, mcl: 55, ucl: 105 }, srt: { sol: 30 },
      yf: { sag: [15, 20, 25, 30], sol: [70, 75, 80, 85] }, yfGercek: { sag: [15, 20, 25, 30], sol: [15, 20, 25, 30] } },
    v7: { yanit: 'buton', sag: { sd: 56, mcl: 80, ucl: 100 }, sol: { sd: 100, mcl: 50, ucl: 105 }, ust: { sag: { rek: 'var', sisi: 90, erime: 20 } }, yf: { sag: [55, 60, 70, 80], sol: [15, 20, 25, 30] } },
    v8: { yanit: 'el', sag: { sd: 100, mcl: 50, ucl: 105 }, sol: { sd: 48, mcl: 60, ucl: 105, rollover: true }, ust: { sol: { rek: 'decr', sisi: 10, erime: 35 } },
      yf: { sag: [15, 20, 25, 30], sol: [65, 75, 85, 95] }, tin: { kulak: ['sol'], f: [3000, 4000, 6000] } }
  };
  var SINIR = { hava: 120, kemik: 70, maske: 110, enAz: -10 };
  function r5(x) { return Math.round(x / 5) * 5; }
  function sso(e, k) { var h = e[k].hava; return (h[500] + h[1000] + h[2000]) / 3; }
  function abgOrt(e, k) { return [500, 1000, 2000].reduce(function (t, f) { return t + e[k].hava[f] - e[k].kemik[f]; }, 0) / 3; }
  // Gerçek konuşma değerleri: SRT = SSO (5'e yuvarlanır); diğerleri vakadan
  function konusmaGercek(id) {
    var e = S.VAKALAR[id], x = VAKA_EK[id], o = {};
    ['sag', 'sol'].forEach(function (k) { o[k] = { srt: x.srt && x.srt[k] != null ? x.srt[k] : r5(sso(e, k)), sd: x[k].sd, mcl: x[k].mcl, ucl: x[k].ucl, abg: r5(abgOrt(e, k)) }; });
    return o;
  }
  // Konuşma için sözde vaka: 1000 Hz'de "eşik" SRT, kemik SRT − ortalama hava-kemik aralığı. Karşıya geçiş ve maskeleme sanal.js'teki marj() ile hesaplanır.
  function sozdeVaka(g) {
    var o = {};
    ['sag', 'sol'].forEach(function (k) { o[k] = { hava: { 1000: g[k].srt }, kemik: { 1000: g[k].srt - g[k].abg } }; });
    return o;
  }
  function konusmaMarj(id, d) {
    return S.marj(sozdeVaka(konusmaGercek(id)), { kulaklik: d.kulaklik, kulak: d.kulak, yol: 'hava', f: 1000, db: d.db, maske: d.maske });
  }
  function lojistik(x) { return 1 / (1 + Math.exp(-x)); }
  // SRT: marj 0'da %50 (iki/üç heceli kelime)
  function srtOlasilik(m) { return lojistik(m / 2.5); }
  // SD: kelimeyi duyan kulağın SRT'sinin üstündeki düzeye göre; SRT+30'da en yüksek skorun ≈ %97'si (şematik)
  function sdOlasilik(id, d) {
    var g = konusmaGercek(id), r = konusmaMarj(id, d), kul = r.tk >= r.kk ? d.kulak : (d.kulak === 'sag' ? 'sol' : 'sag'), m = Math.max(r.tk, r.kk);
    var ro = VAKA_EK[id][kul].rollover ? Math.max(0.35, 1 - Math.max(0, m - 35) * 0.025) : 1;   // roll-over: şiddet artınca skor düşer (şematik)
    return g[kul].sd / 100 * lojistik((m - 12) / 5) * ro;
  }
  // Ses yüksekliği (MCL / UCL): test kulağına gelen düzeye göre
  function yukseklik(id, kulak, L) {
    var g = konusmaGercek(id)[kulak];
    if (L < g.srt) return 'duymuyor';
    if (L >= g.ucl) return 'rahatsiz';
    if (L < g.mcl - 15) return 'cokHafif';
    if (L < g.mcl - 5) return 'hafif';
    if (L <= g.mcl + 5) return 'rahat';
    if (L < g.ucl - 5) return 'yuksek';
    return 'cokYuksek';
  }
  // Maskeleme gürültüsü karşı kulakta rahatsızlık sınırına ulaştı mı
  function gurultuRahatsiz(id, kulak, M) { var kk = kulak === 'sag' ? 'sol' : 'sag'; return M >= konusmaGercek(id)[kk].ucl; }
  // Konuşma sonuçlarının karşılaştırılması. olcum[k] = {srt, sds, sunum, mcl, ucl}
  var TOLERANS = { srt: 5, sds: 12, mcl: 10, ucl: 5 };
  function konusmaKontrol(id, olcum) {
    var g = konusmaGercek(id), l = [], dogru = 0;
    ['sag', 'sol'].forEach(function (k) {
      [['srt', 'srt'], ['sds', 'sd'], ['mcl', 'mcl'], ['ucl', 'ucl']].forEach(function (a) {
        var o = olcum && olcum[k] ? olcum[k][a[0]] : null, t = g[k][a[1]], s = { kulak: k, alan: a[0], gercek: t, olcum: o == null ? null : o, durum: 'eksik' };
        if (o != null) {
          if (a[0] === 'ucl' && t > SINIR.hava) s.durum = o >= SINIR.hava - 5 ? 'dogru' : 'yanlis';
          else s.durum = Math.abs(o - t) <= TOLERANS[a[0]] ? 'dogru' : 'yanlis';
        }
        if (s.durum === 'dogru') dogru++;
        l.push(s);
      });
    });
    return { liste: l, dogru: dogru, toplam: l.length };
  }
  // Saf ses ortalaması (ölçülen): 500-1000-2000 Hz hava yolu; eksik ya da NR varsa null
  function olculenSso(isaret, k) {
    var t = 0;
    for (var i = 0, F = [500, 1000, 2000]; i < 3; i++) { var x = isaret[k] && isaret[k].hava && isaret[k].hava[F[i]]; if (!x || x.nr) return null; t += x.db; }
    return Math.round(t / 3);
  }


  /* ---------- genişletilmiş odyogram: 125 Hz, ara frekanslar, yüksek frekans (şematik) ---------- */
  var YF = [10000, 12500, 14000, 16000], ARA = { 750: [500, 1000], 1500: [1000, 2000], 3000: [2000, 4000], 6000: [4000, 8000] };
  var FREKANS = [125, 250, 500, 750, 1000, 1500, 2000, 3000, 4000, 6000, 8000].concat(YF), KEMIK_FR = [250, 500, 750, 1000, 1500, 2000, 3000, 4000];
  SINIR.yf = 100;   // yüksek frekansta cihazın en yüksek çıkışı (şematik)
  function genislet(v, yf) {
    var o = {};
    ['sag', 'sol'].forEach(function (k) {
      var h = Object.assign({}, v[k].hava), b = Object.assign({}, v[k].kemik);
      h[125] = h[250];
      Object.keys(ARA).forEach(function (f) { var a = ARA[f]; h[f] = r5((h[a[0]] + h[a[1]]) / 2); if (a[0] in b && a[1] in b) b[f] = r5((b[a[0]] + b[a[1]]) / 2); });
      YF.forEach(function (f, i) { h[f] = yf && yf[k] ? yf[k][i] : h[8000]; });
      o[k] = { hava: h, kemik: b };
    });
    return o;
  }
  var onbellek = {};
  // Hastanın davranışsal yanıtlarında kullanılan eşikler (fonksiyonel vakada beyan edilen)
  function yanitVakasi(id) { return onbellek['y' + id] || (onbellek['y' + id] = genislet(S.VAKALAR[id], VAKA_EK[id].yf)); }
  // Gerçek işitme (Stenger, ABLB, SISI, ton erimesi)
  function gercekVaka(id) { return onbellek['g' + id] || (onbellek['g' + id] = genislet((S.GERCEK && S.GERCEK[id]) || S.VAKALAR[id], VAKA_EK[id].yfGercek || VAKA_EK[id].yf)); }
  function kemikE(v, k, f) { return f in v[k].kemik ? v[k].kemik[f] : v[k].hava[f]; }
  function fonksiyonel(id) { return !!(S.GERCEK && S.GERCEK[id]); }

  // Ara frekans gerekliliği: komşu iki frekans arasında ≥ 25 dB fark (hastanın ölçülmesi gereken, yani davranışsal eşiklere göre)
  function araGerekli(id) {
    var v = yanitVakasi(id), l = [];
    ['sag', 'sol'].forEach(function (k) { Object.keys(ARA).forEach(function (f) { var a = ARA[f]; if (Math.abs(v[k].hava[a[0]] - v[k].hava[a[1]]) >= 25) l.push({ kulak: k, f: +f, gercek: v[k].hava[f] }); }); });
    return l;
  }
  function araKontrol(id, isaret) {
    return araGerekli(id).map(function (x) {
      var m = isaret && isaret[x.kulak] && isaret[x.kulak].hava && isaret[x.kulak].hava[x.f];
      return Object.assign({ olcum: m ? m.db : null, durum: !m ? 'eksik' : (!m.nr && Math.abs(m.db - x.gercek) <= 5 ? 'dogru' : 'yanlis') }, x);
    });
  }
  // Serbest alan: iki kulak birlikte, iyi kulağın hava yolu eşiği
  function serbestAlanMarj(id, f, L) { var v = yanitVakasi(id); return L - Math.min(v.sag.hava[f], v.sol.hava[f]); }
  // Yanlış pozitif (çınlama frekansı yakınında saf tonda; warble ile azalır)
  function yanlisPozitif(id, kulak, f, uyaran) {
    var t = VAKA_EK[id].tin; if (!t || t.kulak.indexOf(kulak) < 0 || t.f.indexOf(f) < 0) return 0;
    return uyaran === 'warble' ? 0.05 : 0.3;
  }
  // Weber (kemik vibratörü alında): iletim farkı ≥ 10 dB ise hava-kemik aralığı büyük kulağa; değilse koklea farkı ≥ 10 dB ise iyi kokleaya; yoksa ortada
  function weberYanit(id, f, L) {
    var v = yanitVakasi(id), bs = kemikE(v, 'sag', f), bl = kemikE(v, 'sol', f);
    if (L < Math.min(bs, bl)) return 'duymuyor';
    var as = v.sag.hava[f] - bs, al = v.sol.hava[f] - bl;
    if (Math.abs(as - al) >= 10) return as > al ? 'sag' : 'sol';
    if (Math.abs(bs - bl) >= 10) return bs < bl ? 'sag' : 'sol';
    return 'orta';
  }
  function weberBeklenen(id) { return weberYanit(id, 500, SINIR.kemik); }
  // Stenger: iki kulağa aynı anda ton. Ses, eşiğin daha çok üstünde kaldığı kulakta duyulur. Fonksiyonel kayıpta o kulak "duymadığını söylediği"
  // kulaksa ve düzey beyan ettiği eşiğin altındaysa hasta yanıt vermez (pozitif Stenger).
  function stengerYanit(id, f, Ls, Ll) {
    var g = gercekVaka(id), b = yanitVakasi(id), sl = { sag: Ls == null ? -Infinity : Ls - g.sag.hava[f], sol: Ll == null ? -Infinity : Ll - g.sol.hava[f] };
    var m = Math.max(sl.sag, sl.sol); if (m < 0) return { duydu: false, yanit: false };
    var kulak = sl.sag >= sl.sol ? 'sag' : 'sol', L = kulak === 'sag' ? Ls : Ll;
    var beyanli = b[kulak].hava[f] - g[kulak].hava[f] >= 20;
    return { duydu: true, kulak: kulak, yanit: !(beyanli && L < b[kulak].hava[f]) };
  }
  function stengerBeklenen(id) { return fonksiyonel(id) ? 'poz' : 'neg'; }
  // Eşik üstü bulgular: koklear tutulumu (kemik ≥ 25 dB) olan frekansta vakanın değerleri; retrokoklear (decr) her frekansta
  function ust(id, k, f) {
    var p = VAKA_EK[id].ust && VAKA_EK[id].ust[k]; if (!p) return NORMAL_UST;
    if (p.rek === 'decr') return p;
    return kemikE(gercekVaka(id), k, f) >= 25 ? p : NORMAL_UST;
  }
  // ABLB: gürlük (şematik). Recruitment'ta gürlük 100 dB HL'de normal kulağa yetişir; decruitment'ta yavaş artar.
  function gurluk(id, k, f, L) {
    var g = gercekVaka(id), T = g[k].hava[f]; if (L < T) return null;
    var p = ust(id, k, f), Tn = g[k === 'sag' ? 'sol' : 'sag'].hava[f];
    if (p.rek === 'var' && T < 100 && Tn < T) return (L - T) * (100 - Tn) / (100 - T);
    if (p.rek === 'decr') return (L - T) * 0.7;
    return L - T;
  }
  function ablbYanit(id, f, Ls, Ll) {
    var a = Ls == null ? null : gurluk(id, 'sag', f, Ls), b = Ll == null ? null : gurluk(id, 'sol', f, Ll);
    if (a == null && b == null) return 'duymuyor';
    if (a == null || b == null) return 'tek';
    return Math.abs(a - b) < 5 ? 'esit' : a > b ? 'sag' : 'sol';
  }
  function ablbBeklenen(id) {
    if (fonksiyonel(id)) return null;
    var g = gercekVaka(id), F = [500, 1000, 2000, 4000];
    for (var i = 0; i < F.length; i++) {
      var f = F[i], s = g.sag.hava[f], l = g.sol.hava[f], kotu = s > l ? 'sag' : 'sol', fark = Math.abs(s - l);
      if (Math.min(s, l) <= 20 && fark >= 25 && fark <= 55) return ust(id, kotu, f).rek;
    }
    return 'uyg';
  }
  // SISI: 20 dB SL'de 1 dB'lik artımı fark etme olasılığı; çok yüksek düzeyde normal kulak da fark etmeye başlar (şematik)
  function sisiOlasilik(id, k, f, L) {
    var sl = L - gercekVaka(id)[k].hava[f]; if (sl < 5) return 0;
    var p = ust(id, k, f).sisi / 100;
    return Math.min(1, sl > 25 ? p + (sl - 25) * 0.04 : p);
  }
  function sisiBeklenen(id, k, f) { return ust(id, k, f).sisi > 70 ? 'poz' : 'neg'; }
  // Ton erimesi: bu düzeyde sürekli tonu kaç saniye duyar (60 = tamamı)
  function erimeSure(id, k, f, L) {
    var sl = L - gercekVaka(id)[k].hava[f], e = ust(id, k, f).erime;
    if (sl <= 0) return 0; if (sl >= e) return 60;
    return 8 + 40 * sl / e;
  }
  function erimeYorum(db) { return db <= 15 ? 'normal' : db < 30 ? 'koklear' : 'retro'; }
  function erimeBeklenen(id, k, f) { return erimeYorum(Math.max(5, Math.ceil(ust(id, k, f).erime / 5) * 5)); }

  var hesap = { VAKA_EK: VAKA_EK, SINIR: SINIR, FREKANS: FREKANS, KEMIK_FR: KEMIK_FR, YF: YF, konusmaGercek: konusmaGercek, konusmaMarj: konusmaMarj, srtOlasilik: srtOlasilik, sdOlasilik: sdOlasilik,
    yukseklik: yukseklik, gurultuRahatsiz: gurultuRahatsiz, konusmaKontrol: konusmaKontrol, olculenSso: olculenSso,
    yanitVakasi: yanitVakasi, gercekVaka: gercekVaka, fonksiyonel: fonksiyonel, araGerekli: araGerekli, araKontrol: araKontrol, serbestAlanMarj: serbestAlanMarj,
    yanlisPozitif: yanlisPozitif, weberYanit: weberYanit, weberBeklenen: weberBeklenen, stengerYanit: stengerYanit, stengerBeklenen: stengerBeklenen,
    ust: ust, ablbYanit: ablbYanit, ablbBeklenen: ablbBeklenen, sisiOlasilik: sisiOlasilik, sisiBeklenen: sisiBeklenen,
    erimeSure: erimeSure, erimeYorum: erimeYorum, erimeBeklenen: erimeBeklenen };
  if (typeof module !== 'undefined' && module.exports) { module.exports = hesap; return; }

  /* ---------- ekran ---------- */
  var SRT_KELIME = ['kitap', 'kalem', 'masa', 'kapı', 'araba', 'elma', 'bardak', 'çanta', 'pencere', 'telefon', 'kaşık', 'tabak', 'sandalye', 'şemsiye', 'kelebek', 'balık', 'çiçek', 'limon', 'yastık', 'tencere'];
  var SD_KELIME = ['kol', 'göz', 'süt', 'taş', 'ev', 'kuş', 'top', 'yol', 'saç', 'diş', 'gül', 'kar', 'buz', 'bal', 'kum', 'ses', 'ip', 'dal', 'at', 'iş', 'ok', 'kaz', 'çay', 'tuz', 'kız', 'baş', 'dağ', 'el', 'tel', 'yaz'];
  var MODLAR = ['esik', 'srt', 'sd', 'mcl', 'ucl'], OZEL = ['weber', 'stenger', 'ablb', 'sisi', 'erime'];
  var HIZ = 6;   // ton erimesi: 60 sn 10 sn'de geçer (hızlandırılmış)

  function el(ad, oz, c) {
    var e = document.createElement(ad);
    if (oz) Object.keys(oz).forEach(function (k) { if (k === 'text') e.textContent = oz[k]; else if (k === 'class') e.className = oz[k]; else e.setAttribute(k, oz[k]); });
    (c || []).forEach(function (x) { if (x != null) e.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); }); return e;
  }
  function yer(s, o) { return String(s || '').replace(/\{(\w+)\}/g, function (a, k) { return k in o ? o[k] : a; }); }
  function karsi(k) { return k === 'sag' ? 'sol' : 'sag'; }
  function sinirla(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function svgIc(s) { var sp = el('span', { 'aria-hidden': 'true', 'class': 'kb-ik' }); sp.innerHTML = '<svg viewBox="0 0 24 24">' + s + '</svg>'; return sp; }
  var BAS_SVG = '<svg viewBox="0 0 160 80" aria-hidden="true">' +
    '<path d="M38 80 q4-16 42-16 q38 0 42 16z" class="kb-govde"/><rect x="72" y="54" width="16" height="14" class="kb-ten"/>' +
    '<circle cx="80" cy="36" r="21" class="kb-ten"/><path d="M59 32 q2-25 22-25 q20 0 19 23 q-8-11-20-11 q-12 0-21 13z" class="kb-sac"/>' +
    '<g class="kb-yuz-normal"><circle cx="73" cy="38" r="1.9"/><circle cx="87" cy="38" r="1.9"/><path d="M74 47 q6 4 12 0" class="kb-agiz"/></g>' +
    '<g class="kb-yuz-rahatsiz"><path d="M70 35l5 2M90 35l-5 2"/><circle cx="73" cy="39" r="1.7"/><circle cx="87" cy="39" r="1.7"/><path d="M74 49 q6 -4 12 0" class="kb-agiz"/></g>' +
    '<path d="M57 36 q0-31 23-31 q23 0 23 31" class="kb-bant"/><rect x="52" y="29" width="9" height="19" rx="4" class="kb-kul-sag"/><rect x="99" y="29" width="9" height="19" rx="4" class="kb-kul-sol"/>' +
    '<g class="kb-el"><path d="M42 80 q-6-26 -2-44" class="kb-kol"/><circle cx="40" cy="32" r="7" class="kb-ten"/></g>' +
    '<g class="kb-dalga kb-dalga-sag"><path d="M45 34 q-5 5 0 10M39 30 q-9 9 0 18"/></g><g class="kb-dalga kb-dalga-sol"><path d="M115 34 q5 5 0 10M121 30 q9 9 0 18"/></g></svg>';

  var bekleyenGeri = 0, aktifGeri = null;   // kapatırken yapılan history.back() açık olan (ya da sonraki) kabini kapatmasın
  if (typeof window !== 'undefined') window.addEventListener('popstate', function () { if (bekleyenGeri > 0) { bekleyenGeri--; return; } if (aktifGeri) aktifGeri(); });
  function ac(ayar) {
    var T = ayar.veri.kabin, TS = ayar.veri.sanal, vakaId = ayar.vakaId || 'v1', kulaklik = ayar.kulaklik || 'supra';
    var vo = TS.vakalar.filter(function (x) { return x.id === vakaId; })[0] || TS.vakalar[0], ek = VAKA_EK[vakaId];
    var rnd = S.rastgele(+vakaId.slice(1) * 104729 + 7), YV = yanitVakasi(vakaId);
    // yol: hava (kulaklık), kemik (vibratör), sa (serbest alan, hoparlör)
    var st = { mod: 'esik', uyaran: 'ton', kulak: 'sag', yol: 'hava', fi: FREKANS.indexOf(1000), db: 30, gur: 'dar', mAcik: false, mDb: 40, surekli: false, sync: false, ozelAcik: false };
    var isaret = { sag: { hava: {}, kemik: {} }, sol: { hava: {}, kemik: {} } }, konusma = { sag: {}, sol: {} }, yf = { sag: {}, sol: {} }, sa = {};
    var ozel = { weber: [], stenger: [], ablb: [], sisi: [], erime: [] }, secim = { weber: '', stenger: '', ablb: '', sisi: { sag: '', sol: '' }, erime: { sag: '', sol: '' } };
    var sunum = 0, mesgul = false, yanitGoster = null, balon = null, yuz = 'normal', mesaj = '', sayac = {}, sdBlok = null, sonucAcik = false, karsilastir = false, tani = '';
    var tf = false, tb = false, yonergesiz = 0, tutuluyor = null, kosu = null;
    var baslangic = Date.now(), gecen = 0, saatId = null;
    function f() { return FREKANS[st.fi]; }
    function konusmaMod() { return st.mod === 'srt' || st.mod === 'sd' || st.mod === 'mcl' || st.mod === 'ucl'; }
    function ozelMod() { return OZEL.indexOf(st.mod) >= 0; }
    function k2Ton() { return st.mod === 'stenger' || st.mod === 'ablb'; }
    function ustSinir() { return st.yol === 'kemik' ? SINIR.kemik : f() >= 10000 ? SINIR.yf : SINIR.hava; }
    function izinli(fr) {
      if (konusmaMod()) return true;
      if (st.yol === 'kemik') return KEMIK_FR.indexOf(fr) >= 0;
      if (st.mod === 'esik' && st.yol === 'hava') return true;
      return fr >= 250 && fr <= 8000;
    }
    function frekDuzelt() { if (!izinli(f())) st.fi = FREKANS.indexOf(1000); st.db = sinirla(st.db, SINIR.enAz, ustSinir()); }

    var kok = el('div', { 'class': 'kb', role: 'dialog', 'aria-modal': 'true', 'aria-label': T.baslik });
    var dondur = el('p', { 'class': 'kb-dondur', text: '' });
    // kabin şeridi
    var sure = el('span', { 'class': 'kb-sure', 'aria-live': 'off' }), vAd = el('span', { 'class': 'kb-vad' });
    var cam = el('div', { 'class': 'kb-cam' }); cam.innerHTML = BAS_SVG;
    var balonEl = el('div', { 'class': 'kb-balon', 'aria-live': 'polite' }); cam.appendChild(balonEl);
    var bitirT = el('button', { type: 'button', 'class': 'kb-ust-tus kb-bitir' }), cikT = el('button', { type: 'button', 'class': 'kb-ust-tus kb-cik' });
    var tfT = el('button', { type: 'button', 'class': 'kb-ust-tus kb-iletisim' }), tbT = el('button', { type: 'button', 'class': 'kb-ust-tus kb-iletisim', 'aria-pressed': 'false' });
    var kulT = el('button', { type: 'button', 'class': 'kb-ust-tus kb-kulaklik' });
    var serit = el('div', { 'class': 'kb-serit' }, [el('div', { 'class': 'kb-bilgi' }, [vAd, sure]), cam,
      el('div', { 'class': 'kb-ust-tuslar' }, [tfT, tbT, kulT, bitirT, cikT])]);
    // ekran
    var dK1 = el('div'), dF = el('div', { 'class': 'kb-d-orta' }), dK2 = el('div', { 'class': 'kb-d-sag' });
    var lamba = el('span', { 'class': 'kb-lamba', 'aria-hidden': 'true' });
    var yIk = el('div', { 'class': 'kb-yanit-ik', 'aria-live': 'polite' });
    var ogKap = el('div', { 'class': 'kb-og' }), kIs = el('div', { 'class': 'kb-konusma' }), satir = el('p', { 'class': 'kb-mesaj', 'aria-live': 'polite' });
    var ekran = el('div', { 'class': 'kb-ekran' }, [el('div', { 'class': 'kb-durum' }, [dK1, dF, dK2]), el('div', { 'class': 'kb-og-kap' }, [ogKap, yIk, lamba]), kIs, satir]);
    // panel
    function tus(sinif) { return el('button', { type: 'button', 'class': 'kb-tus ' + (sinif || ''), 'aria-pressed': 'false' }); }
    var modT = MODLAR.concat(OZEL).map(function (m) { var b = tus('kb-mod'); b.addEventListener('click', function () { modDegistir(m); }); return { m: m, b: b }; });
    var ozelAcT = tus('kb-mod kb-mod-gec'), ozelKapT = tus('kb-mod kb-mod-gec kb-mod-geri');
    ozelAcT.addEventListener('click', function () { st.ozelAcik = true; yaz(); }); ozelKapT.addEventListener('click', function () { st.ozelAcik = false; if (ozelMod()) modDegistir('esik'); else yaz(); });
    var modSira1 = el('div', { 'class': 'kb-modlar', role: 'group' }, modT.slice(0, 5).map(function (x) { return x.b; }).concat([ozelAcT]));
    var modSira2 = el('div', { 'class': 'kb-modlar', role: 'group' }, [ozelKapT].concat(modT.slice(5).map(function (x) { return x.b; })));
    var uyT = ['ton', 'warble', 'konusma'].map(function (u) { var b = tus(); b.addEventListener('click', function () { if (!b.disabled) { st.uyaran = u; yaz(); } }); return { u: u, b: b }; });
    var kesT = tus('kb-kes'); kesT.addEventListener('click', function () { if (kesT.disabled) return; st.surekli = !st.surekli; yaz(); });
    var kuT = ['sag', 'sol'].map(function (k) { var b = tus('kb-' + k); b.addEventListener('click', function () { if (b.disabled) return; kosuBitir(); st.kulak = k; sdBlok = null; yaz(); }); return { k: k, b: b }; });
    var yoT = ['hava', 'kemik', 'sa'].map(function (y) { var b = tus(); b.addEventListener('click', function () { if (b.disabled) return; st.yol = y; if (y === 'sa') st.mAcik = false; frekDuzelt(); yaz(); }); return { y: y, b: b }; });
    var gT = ['dar', 'beyaz', 'konusma'].map(function (g) { var b = tus(); b.addEventListener('click', function () { if (b.disabled) return; st.gur = g; yaz(); }); return { g: g, b: b }; });
    var mAcT = tus('kb-macik'); mAcT.addEventListener('click', function () { if (mAcT.disabled) return; st.mAcik = !st.mAcik; sdBlok = null; yaz(); });
    var syncT = tus('kb-sync'); syncT.addEventListener('click', function () { st.sync = !st.sync; yaz(); });
    var mKul = el('span', { 'class': 'kb-mkul' });
    function dugme(hedef) {
      var deger = el('output', { 'class': 'kb-deger' });
      var knob = el('div', { 'class': 'kb-knob', role: 'slider', tabindex: '0', 'aria-valuemin': '-10', 'aria-valuemax': '120' });
      var eksi = el('button', { type: 'button', 'class': 'kb-tus kb-adim', text: '−5' }), arti = el('button', { type: 'button', 'class': 'kb-tus kb-adim', text: '+5' });
      function degis(d) {
        if (hedef === 'k1') {
          var once = st.db; st.db = sinirla(st.db + d, SINIR.enAz, ustSinir());
          if (st.sync && st.mAcik && st.db !== once) st.mDb = sinirla(st.mDb + (st.db - once), 0, k2Ton() ? SINIR.hava : SINIR.maske);
          if (st.db !== once) seviyeDegisti();
        } else { if (!st.mAcik && st.yol !== 'sa') st.mAcik = true; st.mDb = sinirla(st.mDb + d, 0, k2Ton() ? SINIR.hava : SINIR.maske); sdBlok = null; }
        yaz();
      }
      eksi.addEventListener('click', function () { degis(-5); }); arti.addEventListener('click', function () { degis(5); });
      knob.addEventListener('keydown', function (e) { if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { degis(5); e.preventDefault(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { degis(-5); e.preventDefault(); } });
      knob.addEventListener('wheel', function (e) { e.preventDefault(); degis(e.deltaY < 0 ? 5 : -5); }, { passive: false });
      var y0 = null, birikim = 0;
      knob.addEventListener('pointerdown', function (e) { y0 = e.clientY; birikim = 0; try { knob.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault(); });
      knob.addEventListener('pointermove', function (e) { if (y0 == null) return; birikim += y0 - e.clientY; y0 = e.clientY; while (birikim >= 14) { birikim -= 14; degis(5); } while (birikim <= -14) { birikim += 14; degis(-5); } });
      function birak() { y0 = null; } knob.addEventListener('pointerup', birak); knob.addEventListener('pointercancel', birak);
      return { kap: el('div', { 'class': 'kb-dugmeler' }, [eksi, knob, arti, deger]), knob: knob, deger: deger };
    }
    var d1 = dugme('k1'), d2 = dugme('k2');
    var k1B = el('span', { 'class': 'kb-kbas' }), k2B = el('span', { 'class': 'kb-kbas' });
    var k1 = el('div', { 'class': 'kb-kanal' }, [k1B, el('div', { 'class': 'kb-satir' }, uyT.map(function (x) { return x.b; }).concat([kesT])),
      el('div', { 'class': 'kb-satir' }, kuT.map(function (x) { return x.b; }).concat(yoT.map(function (x) { return x.b; }))), d1.kap]);
    var k2 = el('div', { 'class': 'kb-kanal kb-k2' }, [k2B, el('div', { 'class': 'kb-satir' }, gT.map(function (x) { return x.b; })),
      el('div', { 'class': 'kb-satir' }, [mAcT, syncT, mKul]), d2.kap]);
    var fGeri = el('button', { type: 'button', 'class': 'kb-tus kb-ok', 'aria-label': '' }), fIleri = el('button', { type: 'button', 'class': 'kb-tus kb-ok', 'aria-label': '' });
    fGeri.appendChild(svgIc('<path d="M15 5l-7 7 7 7"/>')); fIleri.appendChild(svgIc('<path d="M9 5l7 7-7 7"/>'));
    var fYaz = el('output', { 'class': 'kb-frek' });
    function frekGit(d) { var i = st.fi; do { i += d; } while (i >= 0 && i < FREKANS.length && !izinli(FREKANS[i])); if (i >= 0 && i < FREKANS.length) { kosuBitir(); st.fi = i; st.db = sinirla(st.db, SINIR.enAz, ustSinir()); yaz(); } }
    fGeri.addEventListener('click', function () { frekGit(-1); }); fIleri.addEventListener('click', function () { frekGit(1); });
    var nrT = el('button', { type: 'button', 'class': 'kb-tus kb-k kb-nr', text: 'NR' }), delT = el('button', { type: 'button', 'class': 'kb-tus kb-k kb-del', text: 'DELETE' });
    var bosT = el('button', { type: 'button', 'class': 'kb-tus kb-k kb-bos' });
    var stoT = el('button', { type: 'button', 'class': 'kb-tus kb-k kb-store', text: 'STORE' }), tonT = el('button', { type: 'button', 'class': 'kb-tus kb-ton' });
    var panel = el('div', { 'class': 'kb-panel' }, [modSira1, modSira2,
      el('div', { 'class': 'kb-kanallar' }, [k1, k2]),
      el('div', { 'class': 'kb-alt-sira' }, [fGeri, fYaz, fIleri, nrT, bosT, delT, stoT, tonT])]);
    var test = el('div', { 'class': 'kb-test' }, [ekran, panel]);
    var form = el('div', { 'class': 'kb-form', hidden: '' });
    kok.appendChild(dondur); kok.appendChild(serit); kok.appendChild(test); kok.appendChild(form);

    function modDegistir(m) {
      kosuBitir();
      st.mod = m; sdBlok = null; if (OZEL.indexOf(m) >= 0) st.ozelAcik = true;
      if (m === 'esik') { if (st.uyaran === 'konusma') st.uyaran = 'ton'; if (st.gur === 'konusma') st.gur = 'dar'; }
      else if (konusmaMod()) { st.uyaran = 'konusma'; st.yol = 'hava'; st.gur = 'konusma'; }
      else {
        if (st.uyaran === 'konusma') st.uyaran = 'ton'; if (st.gur === 'konusma') st.gur = 'dar';
        st.yol = m === 'weber' ? 'kemik' : 'hava';
        if (m === 'weber') st.mAcik = false;
        if (k2Ton()) { st.mAcik = true; st.mDb = sinirla(st.db, 0, SINIR.hava); }
        if (m === 'sisi' || m === 'erime') { st.surekli = true; st.mAcik = false; }
      }
      frekDuzelt(); yaz();
    }
    function anahtar() { return st.mod + '|' + st.kulak + '|' + st.db + '|' + (st.mAcik ? st.mDb : '-'); }
    function balonYaz(metin, sure2) { balon = metin; yaz(); clearTimeout(balonYaz.t); balonYaz.t = setTimeout(function () { balon = null; yuz = 'normal'; yaz(); }, sure2 || 1600); }
    // Hastanın sözlü yanıtı: Talk back kapalıysa duyulmaz
    function konus(metin, sure2) { if (tb) balonYaz(metin, sure2); else { mesaj = T.tbIpucu; balonYaz(T.tbBalon, sure2); } }
    function calBasla(kulak) { cam.classList.add(kulak === 'iki' ? 'kb-cal-sag' : 'kb-cal-' + kulak); if (kulak === 'iki') cam.classList.add('kb-cal-sol'); }
    function calBitir() { cam.classList.remove('kb-cal-sag', 'kb-cal-sol'); }
    function gecikmeMs() { return Math.round((300 + rnd() * 400) * (ek.gecikme || 1)); }
    function Lsag() { return st.kulak === 'sag' ? st.db : (st.mAcik ? st.mDb : null); }
    function Lsol() { return st.kulak === 'sol' ? st.db : (st.mAcik ? st.mDb : null); }
    function esikKayitli(k, fr) { var x = isaret[k].hava[fr]; return x && !x.nr ? x.db : null; }

    /* --- yönerge ve talk back --- */
    tfT.addEventListener('click', function () { tf = true; mesaj = T.yonergeVerildi; if (tb) balonYaz(T.tamam, 1400); else yaz(); });
    tbT.addEventListener('click', function () { tb = !tb; yaz(); });
    kulT.addEventListener('click', function () { kulaklik = kulaklik === 'supra' ? 'insert' : 'supra'; yaz(); });

    /* --- TON: eşik ve Stenger'de basılı tutulur (süre = ton süresi); diğerlerinde bir kez basılır --- */
    function tutmaMod() { return st.mod === 'esik' || st.mod === 'stenger'; }
    function basildi() { if (tonT.disabled) return; if (tutmaMod()) tonBasla(); else tikla(); }
    function birakildi() { if (tutuluyor) tonBitir(); }
    tonT.addEventListener('pointerdown', function (e) { if (e.button > 0) return; e.preventDefault(); try { tonT.setPointerCapture(e.pointerId); } catch (x) {} basildi(); });
    tonT.addEventListener('pointerup', birakildi); tonT.addEventListener('pointercancel', birakildi); tonT.addEventListener('lostpointercapture', birakildi);
    tonT.addEventListener('keydown', function (e) { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); basildi(); } });
    tonT.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); birakildi(); } });
    tonT.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    function tonBasla() {
      if (mesgul || tutuluyor) return;
      sunum++; mesaj = '';
      var fr = f(), y, karisik = false;
      if (st.mod === 'stenger') {
        var r = stengerYanit(vakaId, fr, Lsag(), Lsol()); y = r.yanit && rnd() < 0.97;
        calBasla(st.mAcik ? 'iki' : st.kulak);
      } else if (st.yol === 'sa') {
        y = rnd() < S.olasilik(serbestAlanMarj(vakaId, fr, st.db)); calBasla('iki');
      } else {
        var d = { kulaklik: kulaklik, kulak: st.kulak, yol: st.yol, f: fr, db: st.db, maske: { acik: st.mAcik, db: st.mDb } };
        var p = S.olasilik(S.marj(YV, d).marj);
        if (st.surekli && p < 1) p *= 0.85;   // sürekli ton eşik yakınında daha zor fark edilir (şematik)
        y = rnd() < p; calBasla(st.kulak);
        if (st.mAcik && gurultuRahatsiz(vakaId, st.kulak, st.mDb)) yuz = 'rahatsiz';
      }
      if (!y && st.mod === 'esik' && st.yol !== 'sa') y = rnd() < yanlisPozitif(vakaId, st.kulak, fr, st.uyaran);
      if (!tf) { yonergesiz++; if (yonergesiz <= 2) { y = false; karisik = true; } }
      var t = { t0: Date.now(), y: y, karisik: karisik, zam: null, gosterildi: false };
      if (y) t.zam = setTimeout(function () { t.zam = null; t.gosterildi = true; yanitBasla(); if (tutuluyor !== t) setTimeout(yanitBitir, ek.yanit === 'el' ? 900 : 350); }, gecikmeMs());
      tutuluyor = t;
      if (st.mod === 'stenger') ozel.stenger.push({ f: fr, sag: Lsag(), sol: Lsol(), yanit: y });
      yaz();
    }
    function tonBitir() {
      var t = tutuluyor; tutuluyor = null; calBitir();
      var sure2 = Date.now() - t.t0;
      if (sure2 < 300) { if (t.zam) { clearTimeout(t.zam); t.zam = null; } if (st.mod === 'stenger' && ozel.stenger.length) ozel.stenger[ozel.stenger.length - 1].yanit = false; mesaj = T.kisaTon; }
      else if (sure2 > 3000) mesaj = T.uzunTon;
      if (t.gosterildi) setTimeout(yanitBitir, ek.yanit === 'el' ? 900 : 250);
      if (t.karisik) { mesaj = T.yonergeIpucu; if (tb) balonYaz(T.neYapayim, 1600); else yaz(); return; }
      if (!t.y && yuz === 'rahatsiz') { konus(T.gurultuRahatsiz, 1800); return; }
      yaz();
    }
    function yanitBasla() { yanitGoster = ek.yanit; if (ek.yanit === 'el' && tb) balonYaz(T.duydum, 1400); else yaz(); }
    function yanitBitir() { yanitGoster = null; yaz(); }

    // Boş sunum: ton vermeden bekle
    bosT.addEventListener('click', function () {
      if (mesgul || tutuluyor || konusmaMod() || ozelMod()) return;
      mesgul = true; sunum++; mesaj = '';
      var y = st.yol !== 'sa' && rnd() < yanlisPozitif(vakaId, st.kulak, f(), st.uyaran);
      yaz();
      setTimeout(function () {
        mesgul = false;
        if (y) { yanitBasla(); mesaj = T.bosYanit; setTimeout(yanitBitir, 900); } else mesaj = T.bosYok;
        yaz();
      }, 1000 + Math.round(rnd() * 400));
    });

    function tikla() {
      if (mesgul) { if (kosu && kosu.tur === 'erime') { kosuBitir(); mesaj = T.erimeDurdu; yaz(); } return; }
      var fr = f(); mesaj = '';
      if (st.mod === 'erime') { erimeBasla(); return; }
      if (st.mod === 'sisi') { sisiBasla(); return; }
      mesgul = true; sunum++;
      var mask = { acik: st.mAcik, db: st.mDb }, d = { kulaklik: kulaklik, kulak: st.kulak, yol: 'hava', f: fr, db: st.db, maske: mask };
      if (st.mod === 'weber') {
        calBasla('iki');
        var c = weberYanit(vakaId, fr, st.db);
        setTimeout(function () { calBitir(); mesgul = false; if (tb) ozel.weber.push({ f: fr, db: st.db, c: c }); konus(T['w_' + c], 2000); }, 900);
      } else if (st.mod === 'ablb') {
        var r = ablbYanit(vakaId, fr, Lsag(), Lsol()), ilk = st.kulak;
        calBasla(ilk);
        setTimeout(function () { calBitir(); if (st.mAcik) calBasla(karsi(ilk)); }, 550);
        setTimeout(function () { calBitir(); mesgul = false; konus(r === 'duymuyor' ? T.w_duymuyor : T['ab_' + r], 1900); }, 1150);
      } else if (st.mod === 'srt' || st.mod === 'sd') {
        calBasla(st.kulak);
        if (st.mAcik && gurultuRahatsiz(vakaId, st.kulak, st.mDb)) yuz = 'rahatsiz';
        var liste = st.mod === 'srt' ? SRT_KELIME : SD_KELIME, k = liste[Math.floor(rnd() * liste.length)];
        var p = st.mod === 'srt' ? srtOlasilik(konusmaMarj(vakaId, d).marj) : sdOlasilik(vakaId, d), dogru = rnd() < p, duydu = konusmaMarj(vakaId, d).marj > -12;
        if (tb) {
          var a = anahtar(), x = sayac[a] || (sayac[a] = { n: 0, d: 0 }); x.n++; if (dogru) x.d++;
          if (st.mod === 'sd') { if (!sdBlok || sdBlok.a !== a) sdBlok = { a: a, n: 0, d: 0 }; sdBlok.n++; if (dogru) sdBlok.d++; }
        }
        var yanlis = liste[(liste.indexOf(k) + 1 + Math.floor(rnd() * (liste.length - 1))) % liste.length];
        setTimeout(function () {
          calBitir(); mesgul = false;
          if (!tb) { konus('', 1500); return; }
          mesaj = yer(T.kelime, { k: k }) + ' → ' + (dogru ? '✓' : '✗');
          balonYaz(dogru ? '“' + k + '”' : duydu ? '“' + yanlis + '”' : (yuz === 'rahatsiz' ? T.gurultuRahatsiz : T.sessiz), 1500);
        }, gecikmeMs() + 450);
      } else {
        calBasla(st.kulak);
        var cv = yukseklik(vakaId, st.kulak, st.db); if (cv === 'rahatsiz') yuz = 'rahatsiz';
        setTimeout(function () { calBitir(); mesgul = false; konus(T['y_' + cv], 1900); }, 1100);
      }
      yaz();
    }

    /* --- SISI: 20 artım (hızlandırılmış) --- */
    function sisiBasla() {
      var fr = f(), k = st.kulak, e = esikKayitli(k, fr);
      mesgul = true; sunum++;
      var on = e == null ? T.sisiEsikYok : Math.abs(st.db - e - 20) > 5 ? yer(T.sisiUyari, { e: e, db: st.db }) : '';
      var p = sisiOlasilik(vakaId, k, fr, st.db);
      kosu = { tur: 'sisi', n: 0, y: 0, on: on, id: null };
      calBasla(k);
      kosu.id = setInterval(function () {
        kosu.n++; if (rnd() < p) { kosu.y++; yanitGoster = 'buton'; setTimeout(function () { if (!kosu || kosu.tur !== 'sisi' || yanitGoster === 'buton') { yanitGoster = null; yaz(); } }, 220); }
        if (kosu.n >= 20) {
          var y = kosu.y; clearInterval(kosu.id); kosu = null; mesgul = false; calBitir();
          ozel.sisi.push({ kulak: k, f: fr, db: st.db, esik: e, yuzde: y * 5 });
          mesaj = (on ? on + ' ' : '') + yer(T.sisiSonuc, { kulak: KA(k), f: fr, y: y, p: y * 5 });
        }
        yaz();
      }, 420);
      mesaj = (on ? on + ' ' : '') + T.sisiBasla; yaz();
    }
    /* --- Ton erimesi (Carhart): sürekli ton, hızlandırılmış süre --- */
    function erimeBasla() {
      mesgul = true; sunum++;
      kosu = { tur: 'erime', kulak: st.kulak, f: f(), id: null };
      seviyeDegisti(); calBasla(st.kulak);
      kosu.id = setInterval(erimeAdim, 100);
      mesaj = T.erimeBasla; yaz();
    }
    function seviyeDegisti() {
      if (!kosu || kosu.tur !== 'erime') return;
      kosu.t0 = Date.now(); kosu.db = st.db; kosu.sure = erimeSure(vakaId, kosu.kulak, kosu.f, st.db); kosu.duyuyor = kosu.sure > 0; kosu.birakti = false;
      yanitGoster = kosu.duyuyor ? 'buton' : null;
      if (!kosu.duyuyor) mesaj = T.erimeDuymuyor;
    }
    function erimeAdim() {
      if (!kosu || kosu.tur !== 'erime') return;
      var sn = (Date.now() - kosu.t0) / 1000 * HIZ;
      if (kosu.duyuyor && sn >= kosu.sure && kosu.sure < 60) { kosu.duyuyor = false; kosu.birakti = true; yanitGoster = null; mesaj = yer(T.erimeBirakti, { sn: Math.round(kosu.sure) }); }
      if (kosu.duyuyor && sn >= 60) {
        var k = kosu; kosuBitir();
        ozel.erime.push({ kulak: k.kulak, f: k.f, db: k.db, esik: esikKayitli(k.kulak, k.f) });
        mesaj = yer(T.erimeTamam, { db: k.db });
      }
      yaz();
    }
    function kosuBitir() {
      if (!kosu) return;
      clearInterval(kosu.id); kosu = null; mesgul = false; yanitGoster = null; calBitir();
    }

    stoT.addEventListener('click', function () {
      var k = st.kulak, fr = f(), mesajA = '';
      if (st.mod === 'esik') {
        if (st.yol === 'sa') { sa[fr] = { db: st.db }; mesajA = yer(T.kaydedildi, { n: T.serbestAlan + ' ' + fr + ' Hz', db: st.db }); }
        else if (fr >= 10000) { yf[k][fr] = { db: st.db }; mesajA = yer(T.yfKaydedildi, { n: KA(k) + ' ' + fr + ' Hz', db: st.db }); }
        else { isaret[k][st.yol][fr] = { db: st.db, maskeli: st.mAcik, maskDb: st.mAcik ? st.mDb : null, nr: false }; mesajA = yer(T.kaydedildi, { n: KA(k) + ' ' + YA(st.yol) + ' ' + fr + ' Hz', db: st.db }); }
      } else if (st.mod === 'ablb') {
        if (!st.mAcik) { mesaj = T.ablbBos; yaz(); return; }
        var es = esikKayitli('sag', fr), el2 = esikKayitli('sol', fr), uyg = es != null && el2 != null && Math.min(es, el2) <= 20 && Math.abs(es - el2) >= 25 && Math.abs(es - el2) <= 55;
        ozel.ablb.push({ f: fr, sag: Lsag(), sol: Lsol() });
        mesajA = yer(T.ablbKayit, { s: Lsag(), l: Lsol(), f: fr }) + (uyg ? '' : ' ' + T.ablbUygunDegil);
      } else if (ozelMod()) { mesajA = T.ozelStore; }
      else if (st.mod === 'sd') {
        if (!sdBlok || sdBlok.a !== anahtar() || !sdBlok.n) { mesaj = T.sdOnce; yaz(); return; }
        konusma[k].sds = Math.round(sdBlok.d / sdBlok.n * 100); konusma[k].sunum = st.db; konusma[k].maskeli = st.mAcik;
        mesajA = yer(T.kaydedildi, { n: KA(k) + ' SD %' + konusma[k].sds, db: st.db });
      } else { konusma[k][st.mod] = st.db; if (st.mod === 'srt') konusma[k].maskeli = st.mAcik || !!konusma[k].maskeli; mesajA = yer(T.kaydedildi, { n: KA(k) + ' ' + st.mod.toUpperCase(), db: st.db }); }
      mesaj = mesajA; yaz();
    });
    nrT.addEventListener('click', function () {
      if (st.mod !== 'esik') return;
      var fr = f();
      if (st.yol === 'sa') sa[fr] = { db: ustSinir(), nr: true };
      else if (fr >= 10000) yf[st.kulak][fr] = { db: ustSinir(), nr: true };
      else isaret[st.kulak][st.yol][fr] = { db: ustSinir(), maskeli: st.mAcik, maskDb: st.mAcik ? st.mDb : null, nr: true };
      mesaj = yer(T.nrKaydedildi, { n: (st.yol === 'sa' ? T.serbestAlan : KA(st.kulak) + ' ' + YA(st.yol)) + ' ' + fr + ' Hz' }); yaz();
    });
    delT.addEventListener('click', function () {
      var k = st.kulak, fr = f();
      if (st.mod === 'esik') {
        var hedef = st.yol === 'sa' ? sa : fr >= 10000 ? yf[k] : isaret[k][st.yol];
        if (hedef[fr]) { delete hedef[fr]; mesaj = yer(T.silindi, { n: (st.yol === 'sa' ? T.serbestAlan : KA(k) + ' ' + YA(st.yol)) + ' ' + fr + ' Hz' }); } else mesaj = T.silinecekYok;
      } else if (st.mod === 'ablb') { if (ozel.ablb.length) { ozel.ablb.pop(); mesaj = T.ablbSil; } else mesaj = T.silinecekYok; }
      else if (ozelMod()) mesaj = T.ozelStore;
      else if (st.mod === 'sd') { delete konusma[k].sds; delete konusma[k].sunum; mesaj = yer(T.silindi, { n: KA(k) + ' SD' }); }
      else { delete konusma[k][st.mod]; mesaj = yer(T.silindi, { n: KA(k) + ' ' + st.mod.toUpperCase() }); }
      yaz();
    });
    function KA(k) { return k === 'sag' ? T.sag : T.sol; }
    function YA(y) { return y === 'hava' ? T.hava : y === 'kemik' ? T.kemik : T.serbestAlan; }
    function basili(b, a) { b.setAttribute('aria-pressed', a ? 'true' : 'false'); }

    function vakaNesnesi() {
      var o = { esik: isaret, konusma: {}, mcl: {}, ucl: {} };
      ['sag', 'sol'].forEach(function (k) {
        var c = konusma[k], kk = {};
        if (c.srt != null) kk.srt = c.srt; if (c.sds != null) { kk.sds = c.sds; kk.sunum = c.sunum; } if (c.maskeli) kk.maskeli = true;
        if (Object.keys(kk).length) o.konusma[k] = kk;
        if (c.mcl != null) o.mcl[k] = c.mcl; if (c.ucl != null) o.ucl[k] = c.ucl;
      });
      if (secim.weber) o.weber = secim.weber;
      return o;
    }
    function cizOg(esik) { var cz = window.Vakalarim && window.Vakalarim.cizOdyogram; return cz ? cz({ esik: esik }) : el('p', { text: '—' }); }
    function zaman(ms) { var s = Math.floor(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
    function saatYaz() { sure.textContent = zaman(gecen + (sonucAcik ? 0 : Date.now() - baslangic)); }
    var SVGNS = 'http://www.w3.org/2000/svg';
    function sv(ad, oz) { var e = document.createElementNS(SVGNS, ad); Object.keys(oz || {}).forEach(function (k) { if (k === 'text') e.textContent = oz[k]; else e.setAttribute(k, oz[k]); }); return e; }
    // ABLB merdiven grafiği: solda sağ kulak, sağda sol kulak düzeyleri; eşleşmeler çizgiyle
    function merdiven(fr) {
      var l = ozel.ablb.filter(function (x) { return x.f === fr; }), s = sv('svg', { viewBox: '0 0 240 200', 'class': 'kb-merdiven', role: 'img', 'aria-label': yer(T.ablbMerdiven, { f: fr }) });
      function y(db) { return 16 + (db + 10) / 130 * 170; }
      [0, 20, 40, 60, 80, 100, 120].forEach(function (d) { s.appendChild(sv('line', { x1: 50, x2: 190, y1: y(d), y2: y(d), 'class': 'kb-m-izgara' })); s.appendChild(sv('text', { x: 120, y: y(d) - 2, 'class': 'kb-m-yazi', text: String(d) })); });
      s.appendChild(sv('text', { x: 50, y: 11, 'class': 'kb-m-bas kb-m-sag', text: T.sag })); s.appendChild(sv('text', { x: 190, y: 11, 'class': 'kb-m-bas kb-m-sol', text: T.sol }));
      l.forEach(function (x) { s.appendChild(sv('line', { x1: 50, x2: 190, y1: y(x.sag), y2: y(x.sol), 'class': 'kb-m-cizgi' })); s.appendChild(sv('circle', { cx: 50, cy: y(x.sag), r: 5, 'class': 'kb-m-sag' })); s.appendChild(sv('circle', { cx: 190, cy: y(x.sol), r: 5, 'class': 'kb-m-sol' })); });
      return s;
    }

    function yaz() {
      if (!kok.isConnected) return;
      var km = konusmaMod(), oz = ozelMod(), fr = f(), k2t = k2Ton();
      dondur.textContent = T.dondur;
      vAd.textContent = vo.ad;
      bitirT.textContent = T.bitir; cikT.textContent = T.cik;
      tfT.textContent = T.tf; tfT.setAttribute('aria-label', T.tfAd); tfT.classList.toggle('kb-verildi', tf);
      tbT.textContent = T.tb; tbT.setAttribute('aria-label', T.tbAd); basili(tbT, tb);
      kulT.textContent = kulaklik === 'insert' ? TS.insert : TS.kulakUstu; kulT.setAttribute('aria-label', TS.kulaklikSec + ': ' + kulT.textContent);
      cam.classList.toggle('kb-el-kalk', yanitGoster === 'el');
      cam.classList.toggle('kb-rahatsiz', yuz === 'rahatsiz');
      balonEl.textContent = balon || ''; balonEl.hidden = !balon;
      saatYaz();
      // ekran
      var kulakYazi = st.yol === 'sa' ? T.serbestAlan : KA(st.kulak) + ' · ' + (km ? T.konusmaYol : YA(st.yol));
      dK1.replaceChildren(el('span', { text: 'K1 ' }), el('b', { text: st.db + ' dB' }), el('br'), document.createTextNode(T['u_' + st.uyaran] + (st.surekli && !km ? ' (' + T.u_surekli.toLocaleLowerCase('tr-TR') + ')' : '') + ' · ' + kulakYazi));
      dF.replaceChildren(el('b', { text: km ? T['m_' + st.mod] : String(fr) }), el('br'), document.createTextNode(km ? T.konusmaTest : oz ? 'Hz · ' + T['m_' + st.mod] : 'Hz'));
      dK2.replaceChildren(el('span', { text: 'K2 ' }), el('b', { text: st.mAcik ? st.mDb + ' dB' : '— dB' }), el('br'),
        document.createTextNode((k2t ? T.u_ton : T['g_' + st.gur]) + ' · ' + KA(karsi(st.kulak)) + (st.mAcik ? (st.sync ? ' · SYNC' : '') : ' · ' + T.kapali)));
      ogKap.replaceChildren(st.mod === 'ablb' ? merdiven(fr) : cizOg(isaret));
      yIk.replaceChildren(); yIk.hidden = yanitGoster !== 'buton';
      if (yanitGoster === 'buton') { yIk.appendChild(svgIc('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>')); yIk.appendChild(el('span', { text: T.yanitVar })); }
      lamba.classList.toggle('kb-yanar', yanitGoster === 'buton');
      var c = konusma[st.kulak], dz = function (x) { return x == null ? '—' : x; };
      var sayim = '';
      if (st.mod === 'srt') { var x = sayac[anahtar()]; sayim = yer(T.srtSayim, { db: st.db, d: x ? x.d : 0, n: x ? x.n : 0 }); }
      else if (st.mod === 'sd') sayim = yer(T.sdSayim, { db: st.db, d: sdBlok && sdBlok.a === anahtar() ? sdBlok.d : 0, n: sdBlok && sdBlok.a === anahtar() ? sdBlok.n : 0 });
      else if (kosu && kosu.tur === 'sisi') sayim = yer(T.sisiSayim, { n: kosu.n, y: kosu.y });
      if (oz) {
        var bilgi = st.mod === 'erime' && kosu ? yer(T.erimeSayim, { db: kosu.db, sn: Math.min(60, Math.round((Date.now() - kosu.t0) / 1000 * HIZ)) }) : T['m_' + st.mod] + ' · ' + fr + ' Hz';
        kIs.replaceChildren(el('span', { 'class': 'kb-k-kulak kb-' + st.kulak, text: KA(st.kulak) }), el('span', { 'class': 'kb-k-genis', text: bilgi }));
      } else kIs.replaceChildren(el('span', { 'class': 'kb-k-kulak kb-' + st.kulak, text: KA(st.kulak) }),
        el('span', { text: 'SRT ' + dz(c.srt) }), el('span', { text: 'SD ' + (c.sds == null ? '—' : '%' + c.sds + '·' + c.sunum) }),
        el('span', { text: 'MCL ' + dz(c.mcl) }), el('span', { text: 'UCL ' + dz(c.ucl) }));
      satir.textContent = kosu && kosu.tur === 'sisi' ? (kosu.on ? kosu.on + ' ' : '') + sayim : mesaj || sayim || (st.mod === 'esik' ? T.ipucuEsik : T['ipucu_' + st.mod]);
      // panel
      modSira1.hidden = st.ozelAcik; modSira2.hidden = !st.ozelAcik;
      ozelAcT.textContent = T.m_ozel; ozelKapT.textContent = T.m_temel;
      modT.forEach(function (x) { x.b.textContent = T['m_' + x.m]; basili(x.b, x.m === st.mod); });
      k1B.textContent = T.kanal1; k2B.textContent = k2t ? T.kanal2Ton : T.kanal2;
      uyT.forEach(function (x) { x.b.textContent = T['u_' + x.u]; basili(x.b, x.u === st.uyaran); x.b.disabled = km ? x.u !== 'konusma' : x.u === 'konusma'; });
      kesT.textContent = st.surekli ? T.u_surekli : T.u_kesikli; kesT.setAttribute('aria-label', T.kesikliAd + ': ' + kesT.textContent); kesT.disabled = km || st.mod === 'sisi' || st.mod === 'erime';
      kuT.forEach(function (x) { x.b.textContent = KA(x.k); basili(x.b, x.k === st.kulak); x.b.disabled = st.yol === 'sa' || st.mod === 'weber'; });
      yoT.forEach(function (x) { x.b.textContent = x.y === 'sa' ? T.sa : YA(x.y); basili(x.b, x.y === st.yol); if (x.y === 'sa') x.b.setAttribute('aria-label', T.saAd);
        x.b.disabled = oz ? x.y !== st.yol : (km ? x.y !== 'hava' : false); });
      gT.forEach(function (x) { x.b.textContent = T['g_' + x.g]; basili(x.b, x.g === st.gur); x.b.disabled = k2t || st.yol === 'sa'; });
      mAcT.textContent = st.mAcik ? T.acik : T.kapali; basili(mAcT, st.mAcik); mAcT.disabled = st.yol === 'sa';
      syncT.textContent = T.sync; syncT.setAttribute('aria-label', T.syncAd); basili(syncT, st.sync);
      mKul.textContent = '→ ' + KA(karsi(st.kulak));
      k2.classList.toggle('kb-k2-acik', st.mAcik); kok.setAttribute('data-kulak', st.kulak);
      d1.deger.textContent = st.db + ' dB HL'; d1.knob.setAttribute('aria-valuenow', st.db); d1.knob.setAttribute('aria-label', T.kanal1 + ' ' + T.siddet); d1.knob.style.setProperty('--a', ((st.db + 10) / 130 * 270 - 135) + 'deg');
      d2.deger.textContent = st.mAcik ? st.mDb + (k2t ? ' dB HL' : ' dB EM') : '— dB'; d2.knob.setAttribute('aria-valuenow', st.mDb); d2.knob.setAttribute('aria-label', (k2t ? T.kanal2Ton : T.kanal2) + ' ' + T.siddet); d2.knob.style.setProperty('--a', (st.mDb / 110 * 270 - 135) + 'deg');
      fYaz.textContent = km ? '—' : fr + ' Hz'; fGeri.disabled = fIleri.disabled = km; fGeri.setAttribute('aria-label', T.frekGeri); fIleri.setAttribute('aria-label', T.frekIleri);
      nrT.disabled = km || oz; bosT.disabled = km || oz || st.yol === 'sa'; bosT.textContent = T.bos; bosT.setAttribute('aria-label', T.bosAd);
      tonT.textContent = st.mod === 'srt' || st.mod === 'sd' ? T.kelimeVer : km ? T.konusVer : T.tonVer;
      tonT.disabled = mesgul && !(kosu && kosu.tur === 'erime'); tonT.classList.toggle('kb-basili', !!tutuluyor || !!(kosu && kosu.tur === 'erime'));
      stoT.setAttribute('aria-label', T.storeAd); delT.setAttribute('aria-label', T.deleteAd); nrT.setAttribute('aria-label', T.nrAd);
      if (sonucAcik) formYaz();
    }

    /* ---------- sonuç formu ---------- */
    var taniKutu = el('textarea', { 'class': 'kb-tani', rows: '5', maxlength: '2000' });
    taniKutu.addEventListener('input', function () { tani = taniKutu.value; });
    function secKutu(deger, secenek, yaz2) {
      var s = el('select', { 'class': 'kb-sec' }, secenek.map(function (o) { var e = el('option', { value: o, text: T['s_' + (o || 'bos')] }); if (o === deger) e.selected = true; return e; }));
      s.addEventListener('change', function () { yaz2(s.value); }); return s;
    }
    function satirlar(l) { return el('ul', { 'class': 'kb-f-liste' }, l.length ? l.map(function (t) { return el('li', { text: t }); }) : [el('li', { text: T.kayitYok })]); }
    function erimeMetni(x) { return yer(T.erimeSatir, { kulak: KA(x.kulak), f: x.f, db: x.db, e: x.esik == null ? T.esikYok : x.esik, x: x.esik == null ? '?' : x.db - x.esik }); }
    function ozelForm() {
      var p = [el('h3', { text: T.ozelBaslik })];
      p.push(el('p', { 'class': 'kb-f-not', text: yonergesiz ? yer(T.yonergeYok, { n: yonergesiz }) : T.yonergeVar }));
      var yfK = ['sag', 'sol'].filter(function (k) { return Object.keys(yf[k]).length; });
      if (yfK.length) p.push(el('h4', { text: T.yfBaslik }), el('table', { 'class': 'kb-tablo' }, [el('tr', {}, [el('th')].concat(YF.map(function (fr) { return el('th', { text: fr / 1000 + 'k' }); })))]
        .concat(['sag', 'sol'].map(function (k) { return el('tr', {}, [el('td', { 'class': 'kb-' + k, text: KA(k) })].concat(YF.map(function (fr) { var x = yf[k][fr]; return el('td', { text: x ? (x.nr ? 'NR' : String(x.db)) : '—' }); }))); }))));
      if (Object.keys(sa).length) p.push(el('h4', { text: T.saBaslik }), el('p', { 'class': 'kb-f-not', text: Object.keys(sa).map(function (fr) { return fr + ' Hz: ' + (sa[fr].nr ? 'NR' : sa[fr].db); }).join(' · ') }));
      function blok(ad, kontrol, liste) { p.push(el('h4', { text: ad }), el('div', { 'class': 'kb-sec-sira' }, kontrol)); if (liste) p.push(satirlar(liste)); }
      blok(T.m_weber, [secKutu(secim.weber, ['', 'orta', 'sag', 'sol'], function (v) { secim.weber = v; })], ozel.weber.map(function (x) { return x.f + ' Hz · ' + x.db + ' dB: ' + T['w_' + x.c]; }));
      blok(T.m_stenger, [secKutu(secim.stenger, ['', 'poz', 'neg'], function (v) { secim.stenger = v; })], ozel.stenger.map(function (x) { return x.f + ' Hz · ' + T.sag + ' ' + (x.sag == null ? '—' : x.sag) + ' / ' + T.sol + ' ' + (x.sol == null ? '—' : x.sol) + ' dB: ' + (x.yanit ? T.yanitVarK : T.yanitYokK); }));
      blok(T.m_ablb, [secKutu(secim.ablb, ['', 'var', 'yok', 'decr', 'uyg'], function (v) { secim.ablb = v; })], ozel.ablb.map(function (x) { return x.f + ' Hz · ' + T.sag + ' ' + x.sag + ' = ' + T.sol + ' ' + x.sol + ' dB'; }));
      blok(T.m_sisi, ['sag', 'sol'].map(function (k) { return el('label', { 'class': 'kb-' + k }, [KA(k) + ' ', secKutu(secim.sisi[k], ['', 'sisiPoz', 'sisiNeg'], function (v) { secim.sisi[k] = v; })]); }),
        ozel.sisi.map(function (x) { return yer(T.sisiSonuc, { kulak: KA(x.kulak), f: x.f, y: x.yuzde / 5, p: x.yuzde }) + ' (' + x.db + ' dB)'; }));
      blok(T.m_erime, ['sag', 'sol'].map(function (k) { return el('label', { 'class': 'kb-' + k }, [KA(k) + ' ', secKutu(secim.erime[k], ['', 'eNormal', 'eKoklear', 'eRetro'], function (v) { secim.erime[k] = v; })]); }),
        ozel.erime.map(erimeMetni));
      p.push(el('p', { 'class': 'kb-f-not', text: T.ozelUyari }));
      return el('section', { 'class': 'kb-f-kutu' }, p);
    }
    function notMetni() {
      var l = [];
      var yfS = ['sag', 'sol'].map(function (k) { var a = Object.keys(yf[k]).map(function (fr) { return fr + ' Hz ' + (yf[k][fr].nr ? 'NR' : yf[k][fr].db); }); return a.length ? KA(k) + ': ' + a.join(', ') : null; }).filter(Boolean);
      if (yfS.length) l.push(T.yfBaslik + ' · ' + yfS.join(' · '));
      if (Object.keys(sa).length) l.push(T.saBaslik + ' · ' + Object.keys(sa).map(function (fr) { return fr + ' Hz ' + (sa[fr].nr ? 'NR' : sa[fr].db); }).join(', '));
      if (secim.stenger) l.push(T.m_stenger + ': ' + T['s_' + secim.stenger]);
      if (secim.ablb) l.push(T.m_ablb + ': ' + T['s_' + secim.ablb]);
      ['sag', 'sol'].forEach(function (k) { if (secim.sisi[k]) l.push(T.m_sisi + ' ' + KA(k) + ': ' + T['s_' + secim.sisi[k]]); if (secim.erime[k]) l.push(T.m_erime + ' ' + KA(k) + ': ' + T['s_' + secim.erime[k]]); });
      return l.join('\n');
    }
    function formYaz() {
      var l = [];
      l.push(el('div', { 'class': 'kb-f-bas' }, [el('h2', { text: T.formBaslik + ' · ' + vo.ad }), el('span', { text: yer(T.formOzet, { sure: zaman(gecen), sunum: sunum }) })]));
      var ssoT = el('table', { 'class': 'kb-tablo' }, [el('tr', {}, [el('th'), el('th', { 'class': 'kb-sag', text: T.sag }), el('th', { 'class': 'kb-sol', text: T.sol })]),
        el('tr', {}, [el('td', { text: T.sso }), el('td', { text: String(olculenSso(isaret, 'sag') == null ? '—' : olculenSso(isaret, 'sag')) }), el('td', { text: String(olculenSso(isaret, 'sol') == null ? '—' : olculenSso(isaret, 'sol')) })])]);
      var mList = [];
      ['sag', 'sol'].forEach(function (k) { ['hava', 'kemik'].forEach(function (y) { Object.keys(isaret[k][y]).forEach(function (fr) { var x = isaret[k][y][fr]; if (x.maskeli) mList.push(KA(k) + ' ' + YA(y).toLocaleLowerCase('tr-TR') + ' ' + fr + ' Hz (' + x.maskDb + ' dB EM)'); }); }); });
      var konT = el('table', { 'class': 'kb-tablo' }, [el('tr', {}, [el('th', { text: T.konusmaTest }), el('th', { text: 'SRT' }), el('th', { text: T.sdSutun }), el('th', { text: 'MCL' }), el('th', { text: 'UCL / LDL' })])]
        .concat(['sag', 'sol'].map(function (k) { var c = konusma[k], d = function (x) { return x == null ? '—' : String(x); };
          return el('tr', {}, [el('td', { 'class': 'kb-' + k, text: KA(k) }), el('td', { text: d(c.srt) }), el('td', { text: c.sds == null ? '—' : '%' + c.sds + ' (' + c.sunum + ')' }), el('td', { text: d(c.mcl) }), el('td', { text: d(c.ucl) })]); })));
      taniKutu.value = tani; taniKutu.setAttribute('aria-label', T.taniBaslik); taniKutu.placeholder = T.taniIpucu;
      var karsT = el('button', { type: 'button', 'class': 'btn kb-f-birincil', text: karsilastir ? T.karsilastirGizle : T.karsilastir });
      karsT.addEventListener('click', function () { karsilastir = !karsilastir; formYaz(); });
      var kayT = el('button', { type: 'button', 'class': 'btn ghost', text: T.vakaKaydet });
      kayT.addEventListener('click', function () {
        if (!window.VakaDeposu) return;
        var n = vakaNesnesi(), bugun = new Date(), iso = bugun.getFullYear() + '-' + String(bugun.getMonth() + 1).padStart(2, '0') + '-' + String(bugun.getDate()).padStart(2, '0'), ekNot = notMetni();
        var kayit = { id: 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), kimlik: yer(T.kayitKimlik, { ad: vo.ad }).slice(0, 40), tarih: iso,
          notlar: ((tani ? T.taniBaslik + ': ' + tani + '\n' : '') + (ekNot ? ekNot + '\n' : '') + T.kayitNot).slice(0, 2000),
          esik: n.esik, konusma: n.konusma, mcl: n.mcl, ucl: n.ucl, sanal: true, olusturma: Date.now(), guncelleme: Date.now() };
        if (n.weber) kayit.weber = n.weber;
        window.VakaDeposu.kaydet(kayit).then(function () { if (window.OdyoUI && window.OdyoUI.bildirim) window.OdyoUI.bildirim(T.kaydedildiVaka); kayT.disabled = true; kayT.textContent = T.kaydedildiVaka; })
          .catch(function () { if (window.OdyoUI && window.OdyoUI.bildirim) window.OdyoUI.bildirim(T.kayitHata, 'hata'); });
      });
      var donT = el('button', { type: 'button', 'class': 'btn ghost', text: T.testeDon });
      donT.addEventListener('click', function () { sonucAcik = false; baslangic = Date.now(); form.hidden = true; test.hidden = false; serit.hidden = false; yaz(); });
      var kapT = el('button', { type: 'button', 'class': 'btn ghost', text: T.cik }); kapT.addEventListener('click', kapat);
      l.push(el('div', { 'class': 'kb-f-izgara' }, [
        el('section', { 'class': 'kb-f-kutu' }, [el('h3', { text: T.formOdyogram }), cizOg(isaret), ssoT, el('p', { 'class': 'kb-f-not', text: T.maskeliNoktalar + ': ' + (mList.length ? mList.join(', ') : '—') })]),
        el('section', { 'class': 'kb-f-kutu' }, [el('h3', { text: T.konusmaBaslik }), konT, el('h3', { text: T.taniBaslik }), taniKutu,
          el('div', { 'class': 'kb-f-tuslar' }, [karsT, kayT, donT, kapT])])
      ]));
      l.push(ozelForm());
      if (karsilastir) l.push(karsilastirYaz());
      l.push(el('p', { 'class': 'kb-f-not', text: T.uyari }));
      l.push(el('p', { 'class': 'kb-f-not', text: T.kaynakNot }));
      form.replaceChildren.apply(form, l);
    }
    // Öğrencinin seçtiği yorumlar (yalnızca seçtikleri puanlanır)
    function ozelKontrol() {
      var l = [];
      function ekle(ad, sec, bek) { if (!sec || bek == null) return; l.push({ ad: ad, sec: sec, bek: bek, dogru: sec === bek }); }
      ekle(T.m_weber, secim.weber, weberBeklenen(vakaId) === 'duymuyor' ? null : weberBeklenen(vakaId));
      ekle(T.m_stenger, secim.stenger, stengerBeklenen(vakaId));
      ekle(T.m_ablb, secim.ablb, ablbBeklenen(vakaId));
      ['sag', 'sol'].forEach(function (k) {
        var fs = ozel.sisi.filter(function (x) { return x.kulak === k; }), fe = ozel.erime.filter(function (x) { return x.kulak === k; });
        var sb = sisiBeklenen(vakaId, k, fs.length ? fs[fs.length - 1].f : 2000), eb = erimeBeklenen(vakaId, k, fe.length ? fe[fe.length - 1].f : 2000);
        ekle(T.m_sisi + ' ' + KA(k), secim.sisi[k], sb === 'poz' ? 'sisiPoz' : 'sisiNeg');
        ekle(T.m_erime + ' ' + KA(k), secim.erime[k], { normal: 'eNormal', koklear: 'eKoklear', retro: 'eRetro' }[eb]);
      });
      return l;
    }
    function karsilastirYaz() {
      var s = S.kontrol(S.VAKALAR[vakaId], kulaklik, isaret), kk = konusmaKontrol(vakaId, konusma), g = konusmaGercek(vakaId), ak = araKontrol(vakaId, isaret), ok2 = ozelKontrol();
      var puan = s.dogru + kk.dogru + ak.filter(function (x) { return x.durum === 'dogru'; }).length + ok2.filter(function (x) { return x.dogru; }).length;
      var top = s.toplam + kk.toplam + ak.length + ok2.length + 1; if (!yonergesiz) puan++;
      var yildiz = puan / top >= 0.9 ? 3 : puan / top >= 0.7 ? 2 : puan / top >= 0.4 ? 1 : 0;
      var yan = s.liste.filter(function (x) { return x.durum !== 'dogru'; }).map(function (x) {
        var n = []; if (x.durum === 'eksik') n.push(T.olculmedi); if (x.neden.indexOf('esik') >= 0) n.push(yer(TS.sGercek, { db: x.gercek })); if (x.neden.indexOf('maske') >= 0) n.push(TS.sMaskeGerek);
        if (x.neden.indexOf('nr') >= 0) n.push(TS.sNr); if (x.neden.indexOf('nrDegil') >= 0) n.push(TS.sNrDegil + ', ' + yer(TS.sGercek, { db: x.gercek }));
        return el('li', { 'class': 'kb-' + x.kulak }, [el('b', { text: KA(x.kulak) + ' ' + YA(x.yol).toLocaleLowerCase('tr-TR') + ' ' + x.f + ' Hz: ' }), document.createTextNode(n.join('; '))]);
      });
      ak.filter(function (x) { return x.durum !== 'dogru'; }).forEach(function (x) {
        yan.push(el('li', { 'class': 'kb-' + x.kulak, text: x.durum === 'eksik' ? yer(T.araGerek, { k: KA(x.kulak), f: x.f, db: x.gercek }) : yer(T.araYanlis, { k: KA(x.kulak), f: x.f, s: x.olcum, db: x.gercek }) }));
      });
      if (yonergesiz) yan.push(el('li', { text: yer(T.yonergeYok, { n: yonergesiz }) }));
      var konY = kk.liste.map(function (x) {
        var ad = { srt: 'SRT', sds: 'SD', mcl: 'MCL', ucl: 'UCL' }[x.alan], gt = x.alan === 'sds' ? '%' + x.gercek : (x.alan === 'ucl' && x.gercek > SINIR.hava ? '> ' + SINIR.hava : x.gercek + ' dB');
        var ol = x.olcum == null ? T.olculmedi : (x.alan === 'sds' ? '%' + x.olcum : x.olcum + ' dB');
        return el('tr', { 'class': 'kb-s-' + x.durum }, [el('td', { 'class': 'kb-' + x.kulak, text: KA(x.kulak) + ' ' + ad }), el('td', { text: ol }), el('td', { text: gt }), el('td', { text: x.durum === 'dogru' ? '✓' : x.durum === 'yanlis' ? '✗' : '—' })]);
      });
      var ozY = ok2.map(function (x) { return el('tr', { 'class': 'kb-s-' + (x.dogru ? 'dogru' : 'yanlis') }, [el('td', { text: x.ad }), el('td', { text: T['s_' + x.sec] }), el('td', { text: T['s_' + x.bek] }), el('td', { text: x.dogru ? '✓' : '✗' })]); });
      var uyum = ['sag', 'sol'].map(function (k) { var p = olculenSso(isaret, k), sr = konusma[k].srt; if (p == null || sr == null) return null; var fark = sr - p;
        return el('li', {}, [el('b', { text: KA(k) + ': ' }), document.createTextNode(yer(fark <= 5 && fark >= -10 ? T.uyumVar : T.uyumYok, { sso: p, srt: sr }))]); }).filter(Boolean);
      var yfG = yanitVakasi(vakaId), yfMetin = yer(T.yfGercek, { s: YF.map(function (fr) { return yfG.sag.hava[fr] > SINIR.yf ? 'NR' : yfG.sag.hava[fr]; }).join(', '), l: YF.map(function (fr) { return yfG.sol.hava[fr] > SINIR.yf ? 'NR' : yfG.sol.hava[fr]; }).join(', ') });
      return el('section', { 'class': 'kb-f-kutu kb-f-cevap' }, [
        el('h3', { text: T.cevapBaslik }),
        el('p', { 'class': 'kb-puan', text: '★★★'.slice(0, yildiz) + '☆☆☆'.slice(yildiz) + '  ' + yer(T.puan, { d: puan, n: top }) }),
        el('p', {}, [el('strong', { text: vo.tani + '. ' }), document.createTextNode(vo.aciklama)]),
        el('div', { 'class': 'kb-f-izgara' }, [
          el('div', {}, [el('h4', { text: T.gercekOdyogram }), cizOg(S.gercek(S.VAKALAR[vakaId], kulaklik)), el('p', { 'class': 'kb-f-not', text: yfMetin })]),
          el('div', {}, [el('h4', { text: T.konusmaBaslik }), el('table', { 'class': 'kb-tablo' }, [el('tr', {}, [el('th'), el('th', { text: T.senin }), el('th', { text: T.gercek }), el('th')])].concat(konY)),
            el('p', { 'class': 'kb-f-not', text: yer(T.gercekKonusma, { s: g.sag.srt, l: g.sol.srt }) }),
            ozY.length ? el('h4', { text: T.ekBaslik }) : null,
            ozY.length ? el('table', { 'class': 'kb-tablo' }, [el('tr', {}, [el('th'), el('th', { text: T.senin }), el('th', { text: T.gercek }), el('th')])].concat(ozY)) : null])
        ]),
        uyum.length ? el('div', {}, [el('h4', { text: T.uyumBaslik }), el('ul', { 'class': 'kb-f-liste' }, uyum)]) : null,
        el('h4', { text: T.hatalar }), el('ul', { 'class': 'kb-f-liste' }, yan.length ? yan : [el('li', { text: T.hataYok })])
      ]);
    }
    bitirT.addEventListener('click', function () { kosuBitir(); if (tutuluyor) tonBitir(); gecen += Date.now() - baslangic; sonucAcik = true; karsilastir = false; test.hidden = true; serit.hidden = true; form.hidden = false; formYaz(); form.scrollTop = 0; });
    cikT.addEventListener('click', kapat);

    /* ---------- açma / kapama ---------- */
    var tamEkran = false, gecmisEklendi = false, onceki = document.activeElement;
    function tusDinle(e) { if (e.key === 'Escape') kapat(); }
    function geri() { gecmisEklendi = false; kapat(); }
    function kapat() {
      if (!kok.isConnected) return;
      kosuBitir();
      clearInterval(saatId); document.removeEventListener('keydown', tusDinle); if (aktifGeri === geri) aktifGeri = null;
      kok.remove(); document.documentElement.classList.remove('kb-acik');
      try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
      if (tamEkran && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
      if (gecmisEklendi) { gecmisEklendi = false; try { bekleyenGeri++; history.back(); } catch (e) { bekleyenGeri = 0; } }
      if (onceki && onceki.focus) try { onceki.focus(); } catch (e) {}
      if (ayar.kapaninca) ayar.kapaninca();
    }
    document.body.appendChild(kok); document.documentElement.classList.add('kb-acik');
    try { history.pushState({ kabin: 1 }, ''); gecmisEklendi = true; } catch (e) {}
    aktifGeri = geri; document.addEventListener('keydown', tusDinle);
    var de = document.documentElement;
    if (ayar.tamEkran !== false && de.requestFullscreen) de.requestFullscreen().then(function () {
      tamEkran = true; if (screen.orientation && screen.orientation.lock) return screen.orientation.lock('landscape').catch(function () {});
    }).catch(function () {});
    saatId = setInterval(saatYaz, 1000);
    yaz(); try { tonT.focus({ preventScroll: true }); } catch (e) {}
    return { kapat: kapat };
  }
  hesap.ac = ac;
  kok.SesLabKabin = hesap;
})(typeof window !== 'undefined' ? window : this);
