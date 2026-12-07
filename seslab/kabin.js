/* Ses laboratuvarı → Sanal hasta → Kabin modu (2026-12-07). Tam ekran: üstte kabin (hastanın başı), solda odyometre ekranı (canlı odyogram),
   sağda özgün iki kanallı odyometre paneli (hiçbir gerçek cihazın kopyası değil). Sonunda test sonuç formu; tanıyı öğrenci yazar.
   Saf ses yanıt modeli ve maskeleme seslab/sanal.js'ten (SesLabSanal). Yazılar seslab-veri.js → kabin.
   Konuşma testleri kaynağı: Odyolojide Laboratuvar Uygulamaları ders notu "Konuşma Odyometrisi" (ODY 104):
     SRT = iki/üç heceli kelimelerin en az %50'sinin tekrarlandığı en düşük düzey; her düzeyde en az 4 kelime; azalan yöntemde doğru tekrarda 10 dB azalt, tekrar edemezse 5 dB artır;
     SSO (500-1000-2000 Hz hava) ile SRT arasında +5/−10 dB uyum; SD 25 tek heceli kelimeyle, sıklıkla MCL'de; MCL konuşma sürerken en rahat düzey;
     UCL konuşma sürerken yavaşça artırılır, rahatsız olduğunu söylediği düzey; normalde SRT ≈ 20, MCL 40–60, SD %90–100, UCL 100–110 dB.
   Vakaların konuşma değerleri kurgusaldır; SRT vakanın SSO'sundan hesaplanır. Yanıt eğrileri şematiktir. Hesaplar ekrandan bağımsız (test: testler/kabin-test.js). */
(function (kok) {
  'use strict';
  var S = (typeof module !== 'undefined' && module.exports) ? require('./sanal.js') : kok.SesLabSanal;

  /* ---------- vakaların konuşma değerleri (kurgusal) ve yanıt biçimi ---------- */
  // yanit: 'buton' = iş birliği iyi, düğmeye basar (ekranda yanıt simgesi); 'el' = elini kaldırıp "Duydum" der
  var VAKA_EK = {
    v1: { yanit: 'buton', sag: { sd: 100, mcl: 50, ucl: 105 }, sol: { sd: 100, mcl: 50, ucl: 105 } },
    v2: { yanit: 'buton', sag: { sd: 40, mcl: 100, ucl: 110 }, sol: { sd: 100, mcl: 50, ucl: 105 } },
    v3: { yanit: 'el', sag: { sd: 100, mcl: 50, ucl: 105 }, sol: { sd: 100, mcl: 85, ucl: 125 } },
    v4: { yanit: 'el', sag: { sd: 80, mcl: 95, ucl: 115 }, sol: { sd: 84, mcl: 90, ucl: 115 } },
    v5: { yanit: 'buton', sag: { sd: 92, mcl: 55, ucl: 105 }, sol: { sd: 88, mcl: 55, ucl: 100 } }
  };
  var SINIR = { hava: 120, kemik: 70, maske: 110, enAz: -10 };
  function r5(x) { return Math.round(x / 5) * 5; }
  function sso(e, k) { var h = e[k].hava; return (h[500] + h[1000] + h[2000]) / 3; }
  function abgOrt(e, k) { return [500, 1000, 2000].reduce(function (t, f) { return t + e[k].hava[f] - e[k].kemik[f]; }, 0) / 3; }
  // Gerçek konuşma değerleri: SRT = SSO (5'e yuvarlanır); diğerleri vakadan
  function konusmaGercek(id) {
    var e = S.VAKALAR[id], x = VAKA_EK[id], o = {};
    ['sag', 'sol'].forEach(function (k) { o[k] = { srt: r5(sso(e, k)), sd: x[k].sd, mcl: x[k].mcl, ucl: x[k].ucl, abg: r5(abgOrt(e, k)) }; });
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
    return g[kul].sd / 100 * lojistik((m - 12) / 5);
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

  var hesap = { VAKA_EK: VAKA_EK, SINIR: SINIR, konusmaGercek: konusmaGercek, konusmaMarj: konusmaMarj, srtOlasilik: srtOlasilik, sdOlasilik: sdOlasilik,
    yukseklik: yukseklik, gurultuRahatsiz: gurultuRahatsiz, konusmaKontrol: konusmaKontrol, olculenSso: olculenSso };
  if (typeof module !== 'undefined' && module.exports) { module.exports = hesap; return; }

  /* ---------- ekran ---------- */
  var SRT_KELIME = ['kitap', 'kalem', 'masa', 'kapı', 'araba', 'elma', 'bardak', 'çanta', 'pencere', 'telefon', 'kaşık', 'tabak', 'sandalye', 'şemsiye', 'kelebek', 'balık', 'çiçek', 'limon', 'yastık', 'tencere'];
  var SD_KELIME = ['kol', 'göz', 'süt', 'taş', 'ev', 'kuş', 'top', 'yol', 'saç', 'diş', 'gül', 'kar', 'buz', 'bal', 'kum', 'ses', 'ip', 'dal', 'at', 'iş', 'ok', 'kaz', 'çay', 'tuz', 'kız', 'baş', 'dağ', 'el', 'tel', 'yaz'];
  var HAVA_F = [125, 250, 500, 750, 1000, 1500, 2000, 3000, 4000, 6000, 8000].filter(function (f) { return S.HAVA_F.indexOf(f) >= 0; });
  var MODLAR = ['esik', 'srt', 'sd', 'mcl', 'ucl'];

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
    var rnd = S.rastgele(+vakaId.slice(1) * 104729 + 7);
    var st = { mod: 'esik', uyaran: 'ton', kulak: 'sag', yol: 'hava', fi: HAVA_F.indexOf(1000), db: 30, gur: 'dar', mAcik: false, mDb: 40 };
    var isaret = { sag: { hava: {}, kemik: {} }, sol: { hava: {}, kemik: {} } }, konusma = { sag: {}, sol: {} };
    var sunum = 0, mesgul = false, yanitGoster = null, balon = null, yuz = 'normal', mesaj = '', sayac = {}, sdBlok = null, sonucAcik = false, karsilastir = false, tani = '';
    var baslangic = Date.now(), gecen = 0, saatId = null;
    function f() { return HAVA_F[st.fi]; }
    function konusmaMod() { return st.mod !== 'esik'; }
    function ustSinir() { return st.yol === 'kemik' ? SINIR.kemik : SINIR.hava; }

    var kok = el('div', { 'class': 'kb', role: 'dialog', 'aria-modal': 'true', 'aria-label': T.baslik });
    var dondur = el('p', { 'class': 'kb-dondur', text: '' });
    // kabin şeridi
    var sure = el('span', { 'class': 'kb-sure', 'aria-live': 'off' }), vAd = el('span', { 'class': 'kb-vad' });
    var cam = el('div', { 'class': 'kb-cam' }); cam.innerHTML = BAS_SVG;
    var balonEl = el('div', { 'class': 'kb-balon', 'aria-live': 'polite' }); cam.appendChild(balonEl);
    var bitirT = el('button', { type: 'button', 'class': 'kb-ust-tus kb-bitir' }), cikT = el('button', { type: 'button', 'class': 'kb-ust-tus kb-cik' });
    var serit = el('div', { 'class': 'kb-serit' }, [el('div', { 'class': 'kb-bilgi' }, [vAd, sure]), cam, el('div', { 'class': 'kb-ust-tuslar' }, [bitirT, cikT])]);
    // ekran
    var dK1 = el('div'), dF = el('div', { 'class': 'kb-d-orta' }), dK2 = el('div', { 'class': 'kb-d-sag' });
    var lamba = el('span', { 'class': 'kb-lamba', 'aria-hidden': 'true' });
    var yIk = el('div', { 'class': 'kb-yanit-ik', 'aria-live': 'polite' });
    var ogKap = el('div', { 'class': 'kb-og' }), kIs = el('div', { 'class': 'kb-konusma' }), satir = el('p', { 'class': 'kb-mesaj', 'aria-live': 'polite' });
    var ekran = el('div', { 'class': 'kb-ekran' }, [el('div', { 'class': 'kb-durum' }, [dK1, dF, dK2]), el('div', { 'class': 'kb-og-kap' }, [ogKap, yIk, lamba]), kIs, satir]);
    // panel
    function tus(sinif) { return el('button', { type: 'button', 'class': 'kb-tus ' + (sinif || ''), 'aria-pressed': 'false' }); }
    var modT = MODLAR.map(function (m) { var b = tus('kb-mod'); b.addEventListener('click', function () { modDegistir(m); }); return { m: m, b: b }; });
    var uyT = ['ton', 'warble', 'konusma'].map(function (u) { var b = tus(); b.addEventListener('click', function () { if (!b.disabled) { st.uyaran = u; yaz(); } }); return { u: u, b: b }; });
    var kuT = ['sag', 'sol'].map(function (k) { var b = tus('kb-' + k); b.addEventListener('click', function () { st.kulak = k; sdBlok = null; yaz(); }); return { k: k, b: b }; });
    var yoT = ['hava', 'kemik'].map(function (y) { var b = tus(); b.addEventListener('click', function () { if (b.disabled) return; st.yol = y; st.db = sinirla(st.db, SINIR.enAz, ustSinir()); if (y === 'kemik' && S.KEMIK_F.indexOf(f()) < 0) st.fi = HAVA_F.indexOf(4000); yaz(); }); return { y: y, b: b }; });
    var gT = ['dar', 'beyaz', 'konusma'].map(function (g) { var b = tus(); b.addEventListener('click', function () { st.gur = g; yaz(); }); return { g: g, b: b }; });
    var mAcT = tus('kb-macik'); mAcT.addEventListener('click', function () { st.mAcik = !st.mAcik; sdBlok = null; yaz(); });
    var mKul = el('span', { 'class': 'kb-mkul' });
    function dugme(hedef) {
      var deger = el('output', { 'class': 'kb-deger' });
      var knob = el('div', { 'class': 'kb-knob', role: 'slider', tabindex: '0', 'aria-valuemin': '-10', 'aria-valuemax': '120' });
      var eksi = el('button', { type: 'button', 'class': 'kb-tus kb-adim', text: '−5' }), arti = el('button', { type: 'button', 'class': 'kb-tus kb-adim', text: '+5' });
      function degis(d) {
        if (hedef === 'k1') st.db = sinirla(st.db + d, SINIR.enAz, ustSinir());
        else { if (!st.mAcik) st.mAcik = true; st.mDb = sinirla(st.mDb + d, 0, SINIR.maske); sdBlok = null; }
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
    var k1 = el('div', { 'class': 'kb-kanal' }, [k1B, el('div', { 'class': 'kb-satir' }, uyT.map(function (x) { return x.b; })),
      el('div', { 'class': 'kb-satir' }, kuT.map(function (x) { return x.b; }).concat(yoT.map(function (x) { return x.b; }))), d1.kap]);
    var k2 = el('div', { 'class': 'kb-kanal kb-k2' }, [k2B, el('div', { 'class': 'kb-satir' }, gT.map(function (x) { return x.b; })),
      el('div', { 'class': 'kb-satir' }, [mAcT, mKul]), d2.kap]);
    var fGeri = el('button', { type: 'button', 'class': 'kb-tus kb-ok', 'aria-label': '' }), fIleri = el('button', { type: 'button', 'class': 'kb-tus kb-ok', 'aria-label': '' });
    fGeri.appendChild(svgIc('<path d="M15 5l-7 7 7 7"/>')); fIleri.appendChild(svgIc('<path d="M9 5l7 7-7 7"/>'));
    var fYaz = el('output', { 'class': 'kb-frek' });
    function frekGit(d) { var i = st.fi; do { i += d; } while (i >= 0 && i < HAVA_F.length && st.yol === 'kemik' && S.KEMIK_F.indexOf(HAVA_F[i]) < 0); if (i >= 0 && i < HAVA_F.length) { st.fi = i; yaz(); } }
    fGeri.addEventListener('click', function () { frekGit(-1); }); fIleri.addEventListener('click', function () { frekGit(1); });
    var nrT = el('button', { type: 'button', 'class': 'kb-tus kb-k kb-nr', text: 'NR' }), delT = el('button', { type: 'button', 'class': 'kb-tus kb-k kb-del', text: 'DELETE' });
    var stoT = el('button', { type: 'button', 'class': 'kb-tus kb-k kb-store', text: 'STORE' }), tonT = el('button', { type: 'button', 'class': 'kb-tus kb-ton' });
    var panel = el('div', { 'class': 'kb-panel' }, [el('div', { 'class': 'kb-modlar', role: 'group' }, modT.map(function (x) { return x.b; })),
      el('div', { 'class': 'kb-kanallar' }, [k1, k2]),
      el('div', { 'class': 'kb-alt-sira' }, [fGeri, fYaz, fIleri, nrT, delT, stoT, tonT])]);
    var test = el('div', { 'class': 'kb-test' }, [ekran, panel]);
    var form = el('div', { 'class': 'kb-form', hidden: '' });
    kok.appendChild(dondur); kok.appendChild(serit); kok.appendChild(test); kok.appendChild(form);

    function modDegistir(m) {
      st.mod = m; sdBlok = null;
      if (m === 'esik') { if (st.uyaran === 'konusma') st.uyaran = 'ton'; if (st.gur === 'konusma') st.gur = 'dar'; }
      else { st.uyaran = 'konusma'; st.yol = 'hava'; st.gur = 'konusma'; }
      yaz();
    }
    function anahtar() { return st.mod + '|' + st.kulak + '|' + st.db + '|' + (st.mAcik ? st.mDb : '-'); }
    function balonYaz(metin, sure2) { balon = metin; yaz(); clearTimeout(balonYaz.t); balonYaz.t = setTimeout(function () { balon = null; yuz = 'normal'; yaz(); }, sure2 || 1600); }

    tonT.addEventListener('click', function () {
      if (mesgul) return;
      mesgul = true; sunum++; mesaj = '';
      var mask = { acik: st.mAcik, db: st.mDb }, d = { kulaklik: kulaklik, kulak: st.kulak, yol: st.yol, f: f(), db: st.db, maske: mask };
      cam.classList.add(st.kulak === 'sag' ? 'kb-cal-sag' : 'kb-cal-sol');
      if (st.mAcik && gurultuRahatsiz(vakaId, st.kulak, st.mDb)) yuz = 'rahatsiz';
      var gecikme = 450 + Math.round(rnd() * 450), y;
      if (st.mod === 'esik') {
        y = rnd() < S.olasilik(S.marj(S.VAKALAR[vakaId], d).marj);
        setTimeout(function () {
          cam.classList.remove('kb-cal-sag', 'kb-cal-sol'); mesgul = false;
          if (y) { yanitGoster = ek.yanit; if (ek.yanit === 'el') balonYaz(T.duydum, 1400); else { yaz(); } setTimeout(function () { yanitGoster = null; yaz(); }, 1300); }
          else if (yuz === 'rahatsiz') balonYaz(T.gurultuRahatsiz, 1800);
          else yaz();
        }, gecikme);
      } else if (st.mod === 'srt' || st.mod === 'sd') {
        var liste = st.mod === 'srt' ? SRT_KELIME : SD_KELIME, k = liste[Math.floor(rnd() * liste.length)];
        var p = st.mod === 'srt' ? srtOlasilik(konusmaMarj(vakaId, d).marj) : sdOlasilik(vakaId, d), dogru = rnd() < p, duydu = konusmaMarj(vakaId, d).marj > -12;
        var a = anahtar(), x = sayac[a] || (sayac[a] = { n: 0, d: 0 }); x.n++; if (dogru) x.d++;
        if (st.mod === 'sd') { if (!sdBlok || sdBlok.a !== a) sdBlok = { a: a, n: 0, d: 0 }; sdBlok.n++; if (dogru) sdBlok.d++; }
        var yanlis = liste[(liste.indexOf(k) + 1 + Math.floor(rnd() * (liste.length - 1))) % liste.length];
        setTimeout(function () {
          cam.classList.remove('kb-cal-sag', 'kb-cal-sol'); mesgul = false;
          mesaj = yer(T.kelime, { k: k }) + ' → ' + (dogru ? '✓' : '✗');
          balonYaz(dogru ? '“' + k + '”' : duydu ? '“' + yanlis + '”' : (yuz === 'rahatsiz' ? T.gurultuRahatsiz : T.sessiz), 1500);
        }, gecikme + 200);
      } else {
        var c = yukseklik(vakaId, st.kulak, st.db); if (c === 'rahatsiz') yuz = 'rahatsiz';
        setTimeout(function () { cam.classList.remove('kb-cal-sag', 'kb-cal-sol'); mesgul = false; balonYaz(T['y_' + c], 1900); }, 1100);
      }
      yaz();
    });
    stoT.addEventListener('click', function () {
      var k = st.kulak, mesajA = '';
      if (st.mod === 'esik') { isaret[k][st.yol][f()] = { db: st.db, maskeli: st.mAcik, maskDb: st.mAcik ? st.mDb : null, nr: false }; mesajA = yer(T.kaydedildi, { n: KA(k) + ' ' + YA(st.yol) + ' ' + f() + ' Hz', db: st.db }); }
      else if (st.mod === 'sd') {
        if (!sdBlok || sdBlok.a !== anahtar() || !sdBlok.n) { mesaj = T.sdOnce; yaz(); return; }
        konusma[k].sds = Math.round(sdBlok.d / sdBlok.n * 100); konusma[k].sunum = st.db; konusma[k].maskeli = st.mAcik;
        mesajA = yer(T.kaydedildi, { n: KA(k) + ' SD %' + konusma[k].sds, db: st.db });
      } else { konusma[k][st.mod] = st.db; if (st.mod === 'srt') konusma[k].maskeli = st.mAcik || !!konusma[k].maskeli; mesajA = yer(T.kaydedildi, { n: KA(k) + ' ' + st.mod.toUpperCase(), db: st.db }); }
      mesaj = mesajA; yaz();
    });
    nrT.addEventListener('click', function () {
      if (st.mod !== 'esik') return;
      isaret[st.kulak][st.yol][f()] = { db: ustSinir(), maskeli: st.mAcik, maskDb: st.mAcik ? st.mDb : null, nr: true };
      mesaj = yer(T.nrKaydedildi, { n: KA(st.kulak) + ' ' + YA(st.yol) + ' ' + f() + ' Hz' }); yaz();
    });
    delT.addEventListener('click', function () {
      var k = st.kulak;
      if (st.mod === 'esik') { if (isaret[k][st.yol][f()]) { delete isaret[k][st.yol][f()]; mesaj = yer(T.silindi, { n: KA(k) + ' ' + YA(st.yol) + ' ' + f() + ' Hz' }); } else mesaj = T.silinecekYok; }
      else if (st.mod === 'sd') { delete konusma[k].sds; delete konusma[k].sunum; mesaj = yer(T.silindi, { n: KA(k) + ' SD' }); }
      else { delete konusma[k][st.mod]; mesaj = yer(T.silindi, { n: KA(k) + ' ' + st.mod.toUpperCase() }); }
      yaz();
    });
    function KA(k) { return k === 'sag' ? T.sag : T.sol; }
    function YA(y) { return y === 'hava' ? T.hava : T.kemik; }
    function basili(b, a) { b.setAttribute('aria-pressed', a ? 'true' : 'false'); }

    function vakaNesnesi() {
      var o = { esik: isaret, konusma: {}, mcl: {}, ucl: {} };
      ['sag', 'sol'].forEach(function (k) {
        var c = konusma[k], kk = {};
        if (c.srt != null) kk.srt = c.srt; if (c.sds != null) { kk.sds = c.sds; kk.sunum = c.sunum; } if (c.maskeli) kk.maskeli = true;
        if (Object.keys(kk).length) o.konusma[k] = kk;
        if (c.mcl != null) o.mcl[k] = c.mcl; if (c.ucl != null) o.ucl[k] = c.ucl;
      });
      return o;
    }
    function cizOg(esik) { var cz = window.Vakalarim && window.Vakalarim.cizOdyogram; return cz ? cz({ esik: esik }) : el('p', { text: '—' }); }
    function zaman(ms) { var s = Math.floor(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }
    function saatYaz() { sure.textContent = zaman(gecen + (sonucAcik ? 0 : Date.now() - baslangic)); }

    function yaz() {
      if (!kok.isConnected) return;
      var km = konusmaMod();
      dondur.textContent = T.dondur;
      vAd.textContent = vo.ad + ' · ' + (kulaklik === 'insert' ? TS.insert : TS.kulakUstu);
      bitirT.textContent = T.bitir; cikT.textContent = T.cik;
      cam.classList.toggle('kb-el-kalk', yanitGoster === 'el');
      cam.classList.toggle('kb-rahatsiz', yuz === 'rahatsiz');
      balonEl.textContent = balon || ''; balonEl.hidden = !balon;
      saatYaz();
      // ekran
      dK1.replaceChildren(el('span', { text: 'K1 ' }), el('b', { text: st.db + ' dB' }), el('br'), document.createTextNode(T['u_' + st.uyaran] + ' · ' + KA(st.kulak) + ' · ' + (km ? T.konusmaYol : YA(st.yol))));
      dF.replaceChildren(el('b', { text: km ? T['m_' + st.mod] : String(f()) }), el('br'), document.createTextNode(km ? T.konusmaTest : 'Hz'));
      dK2.replaceChildren(el('span', { text: 'K2 ' }), el('b', { text: st.mAcik ? st.mDb + ' dB' : '— dB' }), el('br'), document.createTextNode(T['g_' + st.gur] + ' · ' + KA(karsi(st.kulak)) + (st.mAcik ? '' : ' · ' + T.kapali)));
      ogKap.replaceChildren(cizOg(isaret));
      yIk.replaceChildren(); yIk.hidden = yanitGoster !== 'buton';
      if (yanitGoster === 'buton') { yIk.appendChild(svgIc('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>')); yIk.appendChild(el('span', { text: T.yanitVar })); }
      lamba.classList.toggle('kb-yanar', yanitGoster === 'buton');
      var c = konusma[st.kulak], dz = function (x) { return x == null ? '—' : x; };
      var sayim = '';
      if (st.mod === 'srt') { var x = sayac[anahtar()]; sayim = yer(T.srtSayim, { db: st.db, d: x ? x.d : 0, n: x ? x.n : 0 }); }
      else if (st.mod === 'sd') sayim = yer(T.sdSayim, { db: st.db, d: sdBlok && sdBlok.a === anahtar() ? sdBlok.d : 0, n: sdBlok && sdBlok.a === anahtar() ? sdBlok.n : 0 });
      kIs.replaceChildren(el('span', { 'class': 'kb-k-kulak kb-' + st.kulak, text: KA(st.kulak) }),
        el('span', { text: 'SRT ' + dz(c.srt) }), el('span', { text: 'SD ' + (c.sds == null ? '—' : '%' + c.sds + '·' + c.sunum) }),
        el('span', { text: 'MCL ' + dz(c.mcl) }), el('span', { text: 'UCL ' + dz(c.ucl) }));
      satir.textContent = mesaj || sayim || (st.mod === 'esik' ? T.ipucuEsik : T['ipucu_' + st.mod]);
      // panel
      modT.forEach(function (x) { x.b.textContent = T['m_' + x.m]; basili(x.b, x.m === st.mod); });
      k1B.textContent = T.kanal1; k2B.textContent = T.kanal2;
      uyT.forEach(function (x) { x.b.textContent = T['u_' + x.u]; basili(x.b, x.u === st.uyaran); x.b.disabled = km ? x.u !== 'konusma' : x.u === 'konusma'; });
      kuT.forEach(function (x) { x.b.textContent = KA(x.k); basili(x.b, x.k === st.kulak); });
      yoT.forEach(function (x) { x.b.textContent = YA(x.y); basili(x.b, x.y === st.yol); x.b.disabled = km && x.y === 'kemik'; });
      gT.forEach(function (x) { x.b.textContent = T['g_' + x.g]; basili(x.b, x.g === st.gur); });
      mAcT.textContent = st.mAcik ? T.acik : T.kapali; basili(mAcT, st.mAcik);
      mKul.textContent = '→ ' + KA(karsi(st.kulak));
      k2.classList.toggle('kb-k2-acik', st.mAcik); kok.setAttribute('data-kulak', st.kulak);
      d1.deger.textContent = st.db + ' dB HL'; d1.knob.setAttribute('aria-valuenow', st.db); d1.knob.setAttribute('aria-label', T.kanal1 + ' ' + T.siddet); d1.knob.style.setProperty('--a', ((st.db + 10) / 130 * 270 - 135) + 'deg');
      d2.deger.textContent = st.mAcik ? st.mDb + ' dB EM' : '— dB'; d2.knob.setAttribute('aria-valuenow', st.mDb); d2.knob.setAttribute('aria-label', T.kanal2 + ' ' + T.siddet); d2.knob.style.setProperty('--a', (st.mDb / 110 * 270 - 135) + 'deg');
      fYaz.textContent = km ? '—' : f() + ' Hz'; fGeri.disabled = fIleri.disabled = km; fGeri.setAttribute('aria-label', T.frekGeri); fIleri.setAttribute('aria-label', T.frekIleri);
      nrT.disabled = km; tonT.textContent = km ? (st.mod === 'srt' || st.mod === 'sd' ? T.kelimeVer : T.konusVer) : T.tonVer; tonT.disabled = mesgul;
      stoT.setAttribute('aria-label', T.storeAd); delT.setAttribute('aria-label', T.deleteAd); nrT.setAttribute('aria-label', T.nrAd);
      if (sonucAcik) formYaz();
    }

    /* ---------- sonuç formu ---------- */
    var taniKutu = el('textarea', { 'class': 'kb-tani', rows: '5', maxlength: '2000' });
    taniKutu.addEventListener('input', function () { tani = taniKutu.value; });
    function formYaz() {
      var v = vakaNesnesi(), l = [];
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
        var n = vakaNesnesi(), bugun = new Date(), iso = bugun.getFullYear() + '-' + String(bugun.getMonth() + 1).padStart(2, '0') + '-' + String(bugun.getDate()).padStart(2, '0');
        var kayit = { id: 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), kimlik: yer(T.kayitKimlik, { ad: vo.ad }).slice(0, 40), tarih: iso, notlar: (tani ? T.taniBaslik + ': ' + tani + '\n' : '') + T.kayitNot,
          esik: n.esik, konusma: n.konusma, mcl: n.mcl, ucl: n.ucl, sanal: true, olusturma: Date.now(), guncelleme: Date.now() };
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
      if (karsilastir) l.push(karsilastirYaz());
      l.push(el('p', { 'class': 'kb-f-not', text: T.uyari }));
      form.replaceChildren.apply(form, l);
    }
    function karsilastirYaz() {
      var s = S.kontrol(S.VAKALAR[vakaId], kulaklik, isaret), kk = konusmaKontrol(vakaId, konusma), g = konusmaGercek(vakaId);
      var puan = s.dogru + kk.dogru, top = s.toplam + kk.toplam, yildiz = puan / top >= 0.9 ? 3 : puan / top >= 0.7 ? 2 : puan / top >= 0.4 ? 1 : 0;
      var yan = s.liste.filter(function (x) { return x.durum !== 'dogru'; }).map(function (x) {
        var n = []; if (x.durum === 'eksik') n.push(T.olculmedi); if (x.neden.indexOf('esik') >= 0) n.push(yer(TS.sGercek, { db: x.gercek })); if (x.neden.indexOf('maske') >= 0) n.push(TS.sMaskeGerek);
        if (x.neden.indexOf('nr') >= 0) n.push(TS.sNr); if (x.neden.indexOf('nrDegil') >= 0) n.push(TS.sNrDegil + ', ' + yer(TS.sGercek, { db: x.gercek }));
        return el('li', { 'class': 'kb-' + x.kulak }, [el('b', { text: KA(x.kulak) + ' ' + YA(x.yol).toLocaleLowerCase('tr-TR') + ' ' + x.f + ' Hz: ' }), document.createTextNode(n.join('; '))]);
      });
      var konY = kk.liste.map(function (x) {
        var ad = { srt: 'SRT', sds: 'SD', mcl: 'MCL', ucl: 'UCL' }[x.alan], gt = x.alan === 'sds' ? '%' + x.gercek : (x.alan === 'ucl' && x.gercek > SINIR.hava ? '> ' + SINIR.hava : x.gercek + ' dB');
        var ol = x.olcum == null ? T.olculmedi : (x.alan === 'sds' ? '%' + x.olcum : x.olcum + ' dB');
        return el('tr', { 'class': 'kb-s-' + x.durum }, [el('td', { 'class': 'kb-' + x.kulak, text: KA(x.kulak) + ' ' + ad }), el('td', { text: ol }), el('td', { text: gt }), el('td', { text: x.durum === 'dogru' ? '✓' : x.durum === 'yanlis' ? '✗' : '—' })]);
      });
      var uyum = ['sag', 'sol'].map(function (k) { var p = olculenSso(isaret, k), sr = konusma[k].srt; if (p == null || sr == null) return null; var fark = sr - p;
        return el('li', {}, [el('b', { text: KA(k) + ': ' }), document.createTextNode(yer(fark <= 5 && fark >= -10 ? T.uyumVar : T.uyumYok, { sso: p, srt: sr }))]); }).filter(Boolean);
      return el('section', { 'class': 'kb-f-kutu kb-f-cevap' }, [
        el('h3', { text: T.cevapBaslik }),
        el('p', { 'class': 'kb-puan', text: '★★★'.slice(0, yildiz) + '☆☆☆'.slice(yildiz) + '  ' + yer(T.puan, { d: puan, n: top }) }),
        el('p', {}, [el('strong', { text: vo.tani + '. ' }), document.createTextNode(vo.aciklama)]),
        el('div', { 'class': 'kb-f-izgara' }, [
          el('div', {}, [el('h4', { text: T.gercekOdyogram }), cizOg(S.gercek(S.VAKALAR[vakaId], kulaklik))]),
          el('div', {}, [el('h4', { text: T.konusmaBaslik }), el('table', { 'class': 'kb-tablo' }, [el('tr', {}, [el('th'), el('th', { text: T.senin }), el('th', { text: T.gercek }), el('th')])].concat(konY)),
            el('p', { 'class': 'kb-f-not', text: yer(T.gercekKonusma, { s: g.sag.srt, l: g.sol.srt }) })])
        ]),
        uyum.length ? el('div', {}, [el('h4', { text: T.uyumBaslik }), el('ul', { 'class': 'kb-f-liste' }, uyum)]) : null,
        el('h4', { text: T.hatalar }), el('ul', { 'class': 'kb-f-liste' }, yan.length ? yan : [el('li', { text: T.hataYok })])
      ]);
    }
    bitirT.addEventListener('click', function () { gecen += Date.now() - baslangic; sonucAcik = true; karsilastir = false; test.hidden = true; serit.hidden = true; form.hidden = false; formYaz(); form.scrollTop = 0; });
    cikT.addEventListener('click', kapat);

    /* ---------- açma / kapama ---------- */
    var tamEkran = false, gecmisEklendi = false, onceki = document.activeElement;
    function tusDinle(e) { if (e.key === 'Escape') kapat(); }
    function geri() { gecmisEklendi = false; kapat(); }
    function kapat() {
      if (!kok.isConnected) return;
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
