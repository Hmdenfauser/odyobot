/* Ses laboratuvarı → Kendi işitme testim (#seslab/test, 2026-12-08). Eğitim amaçlı; tanı koymaz.
   1. aşama: ton testi. Kulaklıktan kesikli saf ton (Web Audio, sağ/sol ayrı kanal), Modified Hughson-Westlake (ODY 104 3. hafta ders notu):
   ilk yanıta kadar 15 dB artırılır, yanıt alınınca 10 dB azaltılır, yanıt yoksa 5 dB artırılır; çıkışlardaki tonların en az %50'sine
   (en az 2) yanıt alınan düzey eşiktir. Sıra: 1000, 2000, 4000, 8000 Hz, ilk kulakta 1000 Hz tekrar, 500, 250 Hz.
   Düzey "göreli dB": dBFS + 100 (telefon ve kulaklık kalibre değil, dB HL DEĞİL). İsteğe bağlı referans: işitmesi normal bilinen birinin
   eşikleri kaydedilir, sonraki sonuçlar referansa göre fark olarak gösterilir (yine yaklaşık).
   Sonuçlar yalnızca cihazda (odybot:kendiTest, odybot:kendiRef). Yazılar seslab-veri.js → kendi (yönetici: icerik/sl.kendi).
   Hesaplar ekrandan bağımsız: node testler/kendi-test.js. */
(function (kok) {
  'use strict';
  var SINIR = { min: 0, max: 85, bas: 40, ornek: 70 };   // göreli dB (dBFS + 100); örnek ses = ses ayarı ve kulak kontrolü düzeyi
  var EN_COK_SUNUM = 30;
  var SIRA_TAM = [1000, 2000, 4000, 8000, 500, 250], SIRA_KISA = [1000, 2000, 4000, 500];
  var FREKANSLAR = [250, 500, 1000, 2000, 4000, 8000];

  /* ---------- Hughson-Westlake ---------- */
  function hwBasla(o) {
    o = o || {};
    return { L: o.bas == null ? SINIR.bas : o.bas, min: o.min == null ? SINIR.min : o.min, max: o.max == null ? SINIR.max : o.max,
      faz: 'tanit', sunumlar: [], bitti: false, esik: null, nr: false, alt: false, guvensiz: false };
  }
  // Çıkış sunumu: önceki sunumda yanıt yoksa ve şiddet artmışsa (yanıt fazından sonra)
  function cikislar(s) {
    var say = {}, l = s.sunumlar;
    for (var i = 1; i < l.length; i++) {
      if (!l[i].hw || !l[i - 1].hw) continue;
      if (l[i - 1].y || l[i].L <= l[i - 1].L) continue;
      var x = say[l[i].L] || (say[l[i].L] = { n: 0, y: 0 }); x.n++; if (l[i].y) x.y++;
    }
    return say;
  }
  function hwYanit(s, y) {
    if (s.bitti) return s;
    var once = s.sunumlar[s.sunumlar.length - 1];
    s.sunumlar.push({ L: s.L, y: !!y, hw: s.faz === 'hw' });
    if (s.faz === 'tanit') {
      if (y) { s.faz = 'hw'; s.sunumlar[s.sunumlar.length - 1].hw = true; s.L = Math.max(s.min, s.L - 10); }
      else if (s.L >= s.max) { if (once && !once.y && once.L >= s.max) { s.bitti = true; s.nr = true; } }
      else s.L = Math.min(s.max, s.L + 15);
    } else {
      var say = cikislar(s), x = say[s.L];
      if (y && x && x.y >= 2 && x.y * 2 >= x.n) { s.esik = s.L; s.bitti = true; return s; }
      if (y && s.L <= s.min) {   // en düşük düzeyde iki yanıt: eşik bu düzey ya da daha iyi
        var tabanY = s.sunumlar.filter(function (p) { return p.hw && p.y && p.L <= s.min; }).length;
        if (tabanY >= 2) { s.esik = s.min; s.alt = true; s.bitti = true; return s; }
      }
      if (!y && s.L >= s.max) {
        var tavanN = s.sunumlar.filter(function (p) { return p.hw && !p.y && p.L >= s.max; }).length;
        if (tavanN >= 2) { s.bitti = true; s.nr = true; return s; }
      }
      s.L = y ? Math.max(s.min, s.L - 10) : Math.min(s.max, s.L + 5);
    }
    if (!s.bitti && s.sunumlar.length >= EN_COK_SUNUM) {   // karar verilemedi: çıkışlarda yarıdan çoğuna yanıt alınan en düşük düzey
      s.bitti = true; s.guvensiz = true;
      var c = cikislar(s), aday = null;
      Object.keys(c).forEach(function (d) { if (c[d].y * 2 >= c[d].n && c[d].y >= 1 && (aday === null || +d < aday)) aday = +d; });
      s.esik = aday;
    }
    return s;
  }

  /* ---------- test sırası ---------- */
  function sira(o) {
    o = o || {}; var ilk = o.ilk || 'sag', ikinci = ilk === 'sag' ? 'sol' : 'sag', l = o.kisa ? SIRA_KISA : SIRA_TAM, s = [];
    [ilk, ikinci].forEach(function (k, i) {
      l.forEach(function (f) {
        s.push({ kulak: k, f: f });
        if (i === 0 && f === 8000) s.push({ kulak: k, f: 1000, tekrar: true });
      });
      if (i === 0 && o.kisa) s.splice(s.length - 1, 0, { kulak: k, f: 1000, tekrar: true });   // kısa testte 500'den önce
    });
    return s;
  }

  /* ---------- sonuç ---------- */
  function sesGucu(L) { return Math.pow(10, (L - 100) / 20); }   // göreli dB → genlik (1 = 0 dBFS)
  // sonuçlar: { sag: { f: { esik, nr, alt, guvensiz, tekrar } }, sol: {...} }; ref aynı biçimde (yalnızca esik)
  function farklar(s, ref) {
    var o = { sag: {}, sol: {} };
    ['sag', 'sol'].forEach(function (k) {
      FREKANSLAR.forEach(function (f) {
        var a = s[k] && s[k][f]; if (!a) return;
        var r = ref && ref[k] && ref[k][f];
        o[k][f] = { goreli: a.nr ? null : a.esik, nr: !!a.nr, alt: !!a.alt, guvensiz: !!a.guvensiz,
          fark: ref ? (r && r.esik != null && a.esik != null && !a.nr ? a.esik - r.esik : null) : null };
      });
    });
    return o;
  }
  // iki kulak arası fark (sağ − sol), değer olarak: göreli düzey ya da referans farkı
  function kulakFarki(d, refVar) {
    var o = {};
    FREKANSLAR.forEach(function (f) {
      var a = d.sag[f], b = d.sol[f]; if (!a || !b || a.nr || b.nr) return;
      var x = refVar ? a.fark : a.goreli, y = refVar ? b.fark : b.goreli;
      if (x != null && y != null) o[f] = x - y;
    });
    return o;
  }

  var hesap = { SINIR: SINIR, FREKANSLAR: FREKANSLAR, EN_COK_SUNUM: EN_COK_SUNUM, hwBasla: hwBasla, hwYanit: hwYanit, cikislar: cikislar, sira: sira,
    sesGucu: sesGucu, farklar: farklar, kulakFarki: kulakFarki };
  if (typeof module !== 'undefined' && module.exports) { module.exports = hesap; return; }

  /* ---------- ekran ---------- */
  var SONUC_A = 'odybot:kendiTest', REF_A = 'odybot:kendiRef';
  function oku(a) { try { return JSON.parse(localStorage.getItem(a)); } catch (e) { return null; } }
  function yazD(a, v) { try { if (v == null) localStorage.removeItem(a); else localStorage.setItem(a, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function el(ad, oz, cocuklar) {
    var e = document.createElement(ad);
    if (oz) Object.keys(oz).forEach(function (k) {
      if (k === 'text') e.textContent = oz[k]; else if (k === 'class') e.className = oz[k]; else e.setAttribute(k, oz[k]);
    });
    (cocuklar || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  var SVGNS = 'http://www.w3.org/2000/svg';
  function sv(ad, oz) { var e = document.createElementNS(SVGNS, ad); Object.keys(oz || {}).forEach(function (k) { if (k === 'text') e.textContent = oz[k]; else e.setAttribute(k, oz[k]); }); return e; }
  function yer(s, o) { return String(s || '').replace(/\{(\w+)\}/g, function (a, k) { return k in o ? o[k] : a; }); }
  function fAd(f) { return f >= 1000 ? (f / 1000) + ' kHz' : f + ' Hz'; }
  function tarihYaz(ms) { try { return new Date(ms).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return ''; } }
  function tus(metin, sinif) { return el('button', { type: 'button', 'class': 'sl-sh-tus ' + (sinif || ''), 'aria-pressed': 'false', text: metin || '' }); }
  function satir(cocuk, sinif) { return el('div', { 'class': 'sl-sh-sira ' + (sinif || ''), role: 'group' }, cocuk); }

  function kur(kokEl, ayar) {
    var T = ayar.veri.kendi;
    var adim = 'giris', kisa = false, ilk = 'sag', anladim = false;
    var ctx = null, calan = [], zaman = null, sonrakiZaman = 0;
    var plan = [], pi = 0, hw = null, sonuclar = null, merdiven = {}, tonAcik = false, tonBas = 0, tonSon = 0, yanitlandi = false, erken = 0, duraklat = false;
    var kontrol = { sira: [], i: 0, hata: false, bekliyor: false }, gosterilen = null, merdivenF = null;

    /* ses */
    function sesHazir() {
      if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return false; ctx = new C(); }
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    function sustur() { calan.forEach(function (n) { try { n.stop(); } catch (e) {} }); calan = []; }
    // kesikli ton: 3 × 200 ms, aralar 200 ms (toplam 1 sn), 20 ms yükselip inme; kulak: 'sag' | 'sol' | 'iki'
    function tonCal(f, L, kulak, sure) {
      if (!sesHazir()) return 0;
      var t0 = ctx.currentTime + 0.05, a = sesGucu(L), m = ctx.createChannelMerger(2), o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f; o.connect(g);
      if (kulak !== 'sag') g.connect(m, 0, 0);
      if (kulak !== 'sol') g.connect(m, 0, 1);
      m.connect(ctx.destination);
      g.gain.setValueAtTime(0, t0);
      var n = sure || 3;
      for (var i = 0; i < n; i++) {
        var b = t0 + i * 0.4;
        g.gain.setValueAtTime(0, b); g.gain.linearRampToValueAtTime(a, b + 0.02); g.gain.setValueAtTime(a, b + 0.18); g.gain.linearRampToValueAtTime(0, b + 0.2);
      }
      o.start(t0); o.stop(t0 + n * 0.4 + 0.05); calan.push(o);
      o.onended = function () { var j = calan.indexOf(o); if (j >= 0) calan.splice(j, 1); try { m.disconnect(); } catch (e) {} };
      return (t0 - ctx.currentTime) * 1000 + (n - 1) * 400 + 200;
    }

    /* iskelet */
    var kap = el('div', { 'class': 'sl sl-kendi' });
    var baslik = el('h3', { 'class': 'g3d-baslik' }), govde = el('div', { 'class': 'sl-kt-govde' });
    var kart = el('section', { 'class': 'card sl-kt-kart' }, [baslik, govde]);
    var duzen = el('div', { 'class': 'sl-kt-duzen' });
    kap.appendChild(kart); kap.appendChild(duzen);
    kokEl.appendChild(kap);
    function p(t, s) { return el('p', { 'class': s || 'sl-kt-p', text: t }); }
    function btn(t, s, fn) { var b = el('button', { type: 'button', 'class': 'btn ' + (s || ''), text: t }); b.addEventListener('click', fn); return b; }
    function liste(metin) { return el('ul', { 'class': 'sl-kt-liste' }, String(metin || '').split('\n').filter(Boolean).map(function (x) { return el('li', { text: x }); })); }

    function ciz() {
      if (zaman && adim !== 'test') { clearTimeout(zaman); zaman = null; }
      govde.replaceChildren(); duzen.replaceChildren();
      ({ giris: cizGiris, hazirlik: cizHazirlik, kulak: cizKulak, test: cizTest, sonuc: cizSonuc })[adim]();
      if (ayar.kartEki) ayar.kartEki('kendi', 'kendi', duzen);
    }

    /* 0. giriş */
    function cizGiris() {
      baslik.textContent = T.baslik;
      govde.appendChild(p(T.giris));
      govde.appendChild(el('div', { 'class': 'sl-kt-uyari', role: 'note' }, [el('strong', { text: T.uyariBaslik }), p(T.uyari)]));
      var onay = el('label', { 'class': 'sl-kt-onay' }, [el('input', { type: 'checkbox' }), el('span', { text: T.anladim })]);
      var cb = onay.querySelector('input'); cb.checked = anladim;
      govde.appendChild(onay);
      var tK = [['tam', T.tam], ['kisa', T.kisa]].map(function (x) { var b = tus(x[1]); b.setAttribute('aria-pressed', String((x[0] === 'kisa') === kisa)); b.addEventListener('click', function () { kisa = x[0] === 'kisa'; ciz(); }); return b; });
      var tI = [['sag', T.sag, 'sl-sh-sag'], ['sol', T.sol, 'sl-sh-sol']].map(function (x) { var b = tus(x[1], x[2]); b.setAttribute('aria-pressed', String(ilk === x[0])); b.addEventListener('click', function () { ilk = x[0]; ciz(); }); return b; });
      govde.appendChild(el('div', { 'class': 'sl-sh-grup' }, [el('span', { 'class': 'sl-sh-et', text: T.uzunluk }), satir(tK, 'sl-sh-iki'), p(kisa ? T.kisaAlt : T.tamAlt, 'sl-sh-not')]));
      govde.appendChild(el('div', { 'class': 'sl-sh-grup' }, [el('span', { 'class': 'sl-sh-et', text: T.ilkKulak }), satir(tI, 'sl-sh-iki'), p(T.ilkKulakAlt, 'sl-sh-not')]));
      var bas = btn(T.basla, 'sl-kt-ana', function () { if (cb.checked) { anladim = true; adim = 'hazirlik'; ciz(); } });
      bas.disabled = !cb.checked;
      cb.addEventListener('change', function () { anladim = cb.checked; bas.disabled = !cb.checked; });
      govde.appendChild(bas);
      var son = oku(SONUC_A);
      if (son && son.esik) govde.appendChild(btn(yer(T.sonGoster, { tarih: tarihYaz(son.tarih) }), 'ghost', function () { sonuclar = son.esik; merdiven = son.merdiven || {}; erken = son.erken || 0; gosterilen = son; adim = 'sonuc'; ciz(); }));
      var ref = oku(REF_A);
      govde.appendChild(p(ref ? yer(T.refVar, { tarih: tarihYaz(ref.tarih) }) : T.refYok, 'sl-sh-not'));
      duzen.appendChild(el('section', { 'class': 'card sl-kt-bilgi' }, [el('h3', { 'class': 'g3d-baslik', text: T.yontemBaslik }), p(T.yontem), p(T.yontemHW), p(T.kaynakNot, 'sl-sh-not')]));
    }

    /* 1. hazırlık ve ses ayarı */
    function cizHazirlik() {
      baslik.textContent = T.hazirlikBaslik;
      govde.appendChild(liste(T.hazirlik));
      govde.appendChild(p(T.sesAyar));
      govde.appendChild(btn(T.ornekCal, 'ghost sl-kt-cal', function () { tonCal(1000, SINIR.ornek, 'iki', 5); }));
      govde.appendChild(p(T.sesAyarAlt, 'sl-sh-not'));
      govde.appendChild(el('div', { 'class': 'sl-kt-alt' }, [btn(T.geri, 'ghost', function () { sustur(); adim = 'giris'; ciz(); }), btn(T.devam, 'sl-kt-ana', function () { sustur(); kontrol = { sira: Math.random() < 0.5 ? ['sol', 'sag'] : ['sag', 'sol'], i: 0, hata: false, cevap: null }; adim = 'kulak'; ciz(); })]));
    }

    /* 2. sağ/sol kontrolü */
    function cizKulak() {
      baslik.textContent = T.kulakBaslik;
      if (kontrol.i >= 2) {
        govde.appendChild(p(kontrol.hata ? T.kulakHata : T.kulakTamam, kontrol.hata ? 'sl-kt-p sl-kt-kotu' : 'sl-kt-p sl-kt-iyi'));
        govde.appendChild(el('div', { 'class': 'sl-kt-alt' }, [
          btn(T.yenidenDene, 'ghost', function () { kontrol = { sira: Math.random() < 0.5 ? ['sol', 'sag'] : ['sag', 'sol'], i: 0, hata: false, cevap: null }; ciz(); }),
          kontrol.hata ? null : btn(T.testeBasla, 'sl-kt-ana', testBasla)
        ].filter(Boolean)));
        return;
      }
      govde.appendChild(p(yer(T.kulakSoru, { n: kontrol.i + 1 })));
      govde.appendChild(btn(T.sesiCal, 'ghost sl-kt-cal', function () { tonCal(1000, SINIR.ornek, kontrol.sira[kontrol.i], 3); }));
      var c = [['sol', T.solda, 'sl-sh-sol'], ['iki', T.ikisinde, ''], ['sag', T.sagda, 'sl-sh-sag']].map(function (x) {
        var b = tus(x[1], x[2]); b.addEventListener('click', function () { if (x[0] !== kontrol.sira[kontrol.i]) kontrol.hata = true; kontrol.i++; ciz(); if (kontrol.i === 1) setTimeout(function () { if (adim === 'kulak' && kontrol.i === 1) tonCal(1000, SINIR.ornek, kontrol.sira[1], 3); }, 600); }); return b;
      });
      govde.appendChild(satir(c, 'sl-kt-uc'));
    }

    /* 3. test */
    function testBasla() {
      plan = sira({ ilk: ilk, kisa: kisa }); pi = 0; sonuclar = { sag: {}, sol: {} }; merdiven = {}; erken = 0; duraklat = false; gosterilen = null;
      hw = hwBasla(); adim = 'test'; ciz(); planla(1500);
    }
    function planla(ms) {
      clearTimeout(zaman);
      sonrakiZaman = Date.now() + ms;
      zaman = setTimeout(sunum, ms);
    }
    function sunum() {
      if (adim !== 'test' || duraklat) return;
      var o = plan[pi]; yanitlandi = false; tonAcik = true; tonBas = Date.now();
      var sure = tonCal(o.f, hw.L, o.kulak, 3);
      tonSon = tonBas + sure;
      // yanıt penceresi: tonun sonundan 1,5 sn sonrasına kadar
      zaman = setTimeout(function () { tonAcik = false; ilerle(yanitlandi); }, sure + 1500);
    }
    function ilerle(y) {
      var o = plan[pi], a = (o.tekrar ? 'r' : '') + o.kulak + o.f;
      (merdiven[a] || (merdiven[a] = [])).push({ L: hw.L, y: y });
      hwYanit(hw, y);
      if (hw.bitti) {
        var r = { esik: hw.esik, nr: hw.nr, alt: hw.alt, guvensiz: hw.guvensiz };
        if (o.tekrar) sonuclar[o.kulak]['r' + o.f] = r; else sonuclar[o.kulak][o.f] = r;
        pi++;
        if (pi >= plan.length) { bitir(); return; }
        hw = hwBasla();
        cizTestDurum();
        planla(2200 + Math.random() * 1200);
        return;
      }
      cizTestDurum();
      planla(1600 + Math.random() * 2000);   // uyaranlar arası süre değişken (ders notu: şartlanmayı önlemek için)
    }
    var dDurum = null, dIlerleme = null, dBil = null, dTus = null, dDur = null;
    function cizTest() {
      baslik.textContent = T.testBaslik;
      dDurum = el('p', { 'class': 'sl-kt-durum', 'aria-live': 'polite' });
      dIlerleme = el('div', { 'class': 'sl-kt-ilerleme' }, [el('span')]);
      dTus = el('button', { type: 'button', 'class': 'sl-kt-duydum' }, [el('span', { 'class': 'sl-kt-duydum-ik', 'aria-hidden': 'true' }), el('span', { text: T.duydum })]);
      dTus.querySelector('.sl-kt-duydum-ik').innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 3v3M5.6 5.6l2.1 2.1M18.4 5.6l-2.1 2.1"/><path d="M8 21v-5.5a4 4 0 0 1 8 0V21"/><path d="M6.5 21h11"/></svg>';
      dTus.addEventListener('pointerdown', function (e) { e.preventDefault(); bas(); });
      dTus.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); bas(); } });
      dBil = el('p', { 'class': 'sl-sh-not sl-kt-bil', 'aria-live': 'polite' });
      dDur = btn(T.duraklat, 'ghost', function () {
        duraklat = !duraklat;
        if (duraklat) { clearTimeout(zaman); sustur(); tonAcik = false; } else planla(1500);
        cizTestDurum();
      });
      govde.appendChild(p(T.yonerge));
      govde.appendChild(dDurum); govde.appendChild(dIlerleme); govde.appendChild(dTus); govde.appendChild(dBil);
      govde.appendChild(el('div', { 'class': 'sl-kt-alt' }, [dDur, btn(T.bitirErken, 'ghost', function () { clearTimeout(zaman); sustur(); bitir(); })]));
      cizTestDurum();
    }
    function bas() {
      if (duraklat) return;
      var sim = Date.now();
      geriBildirim();
      if (tonAcik && sim >= tonBas) { yanitlandi = true; return; }
      // ton yokken basış: yanlış pozitif; bir sonraki ton biraz ertelenir
      erken++; if (sonrakiZaman - sim < 1200) planla(1200 + Math.random() * 800);
      cizTestDurum();
    }
    var basZaman = null;
    function geriBildirim() {
      dTus.classList.remove('sl-kt-basti'); void dTus.offsetWidth; dTus.classList.add('sl-kt-basti');
      var d = el('span', { 'class': 'sl-kt-dalga', 'aria-hidden': 'true' }); dTus.appendChild(d); setTimeout(function () { d.remove(); }, 700);
      clearTimeout(basZaman); basZaman = setTimeout(function () { dTus.classList.remove('sl-kt-basti'); }, 380);
      try { if (navigator.vibrate) navigator.vibrate(25); } catch (e) {}
    }
    function cizTestDurum() {
      if (!dDurum || adim !== 'test') return;
      var o = plan[pi] || plan[plan.length - 1];
      dDurum.textContent = yer(o.tekrar ? T.durumTekrar : T.durum, { kulak: o.kulak === 'sag' ? T.sag : T.sol, f: fAd(o.f) });
      dDurum.className = 'sl-kt-durum sl-kt-' + o.kulak;
      dTus.classList.toggle('sl-kt-sag', o.kulak === 'sag'); dTus.classList.toggle('sl-kt-sol', o.kulak === 'sol');
      dIlerleme.firstChild.style.width = Math.round(pi / plan.length * 100) + '%';
      dIlerleme.setAttribute('aria-label', yer(T.ilerleme, { n: pi, t: plan.length }));
      dDur.textContent = duraklat ? T.devamEt : T.duraklat;
      dBil.textContent = duraklat ? T.duraklatildi : (erken >= 4 ? T.erkenUyari : yer(T.ilerleme, { n: pi, t: plan.length }));
    }
    function bitir() {
      sustur(); clearTimeout(zaman); tonAcik = false;
      var dolu = ['sag', 'sol'].some(function (k) { return Object.keys(sonuclar[k]).length; });
      if (dolu) { gosterilen = { tarih: Date.now(), esik: sonuclar, merdiven: merdiven, erken: erken, kisa: kisa }; yazD(SONUC_A, gosterilen); }
      adim = dolu ? 'sonuc' : 'giris'; ciz();
    }

    /* 4. sonuç */
    function grafik(d, refVar) {
      var W = 360, H = 300, L = 40, R = 10, Tp = 40, B = 14, pad = 14;
      var degerler = []; ['sag', 'sol'].forEach(function (k) { Object.keys(d[k]).forEach(function (f) { var v = refVar ? d[k][f].fark : d[k][f].goreli; if (v != null) degerler.push(v); }); });
      var lo = refVar ? Math.min(-10, Math.floor((Math.min.apply(null, degerler.concat([0])) - 5) / 10) * 10) : SINIR.min;
      var hi = refVar ? Math.max(60, Math.ceil((Math.max.apply(null, degerler.concat([0])) + 5) / 10) * 10) : SINIR.max + 5;
      function x(f) { return L + pad + Math.log(f / 250) / Math.LN2 / 5 * (W - L - R - 2 * pad); }
      function y(v) { return Tp + (v - lo) / (hi - lo) * (H - Tp - B); }
      var g = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, 'class': 'sl-kt-grafik', role: 'img', 'aria-label': refVar ? T.grafikRef : T.grafikGoreli });
      for (var v = Math.ceil(lo / 10) * 10; v <= hi; v += 10) {
        g.appendChild(sv('line', { 'class': 'sl-kt-gc' + (refVar && v === 0 ? ' sl-kt-g0' : ''), x1: L, x2: W - R, y1: y(v), y2: y(v) }));
        g.appendChild(sv('text', { 'class': 'sl-kt-gy', x: L - 5, y: y(v) + 4, 'text-anchor': 'end', text: String(v) }));
      }
      FREKANSLAR.forEach(function (f) {
        g.appendChild(sv('line', { 'class': 'sl-kt-gc', x1: x(f), x2: x(f), y1: Tp, y2: H - B }));
        g.appendChild(sv('text', { 'class': 'sl-kt-gy', x: x(f), y: Tp - 9, 'text-anchor': 'middle', text: f >= 1000 ? (f / 1000) + 'k' : String(f) }));
      });
      g.appendChild(sv('rect', { 'class': 'sl-kt-gcer', x: L, y: Tp, width: W - L - R, height: H - Tp - B }));
      ['sag', 'sol'].forEach(function (k) {
        var nok = FREKANSLAR.map(function (f) { var a = d[k][f]; if (!a) return null; var v = refVar ? a.fark : a.goreli; return v == null ? { f: f, nr: a.nr } : { f: f, v: v, alt: a.alt }; }).filter(Boolean);
        var yol = '', on = null;
        nok.forEach(function (n) { if (n.v == null) { on = null; return; } yol += (on ? ' L' : 'M') + x(n.f).toFixed(1) + ' ' + y(n.v).toFixed(1); on = n; });
        if (yol) g.appendChild(sv('path', { 'class': 'sl-kt-gyol sl-kt-' + k, d: yol }));
        nok.forEach(function (n) {
          var cx = x(n.f) + (k === 'sag' ? -3 : 3), cy = n.v == null ? H - B - 8 : y(n.v);
          if (k === 'sag') g.appendChild(sv('circle', { 'class': 'sl-kt-gsem sl-kt-sag', cx: cx, cy: cy, r: 6 }));
          else g.appendChild(sv('path', { 'class': 'sl-kt-gsem sl-kt-sol', d: 'M' + (cx - 5.5) + ' ' + (cy - 5.5) + 'l11 11M' + (cx + 5.5) + ' ' + (cy - 5.5) + 'l-11 11' }));
          if (n.v == null) g.appendChild(sv('path', { 'class': 'sl-kt-gyol sl-kt-' + k, d: 'M' + cx + ' ' + (cy + 6) + 'l' + (k === 'sag' ? '-6 6' : '6 6') }));
        });
      });
      g.appendChild(sv('text', { 'class': 'sl-kt-gy sl-kt-gbirim', x: 2, y: 11, text: refVar ? T.birimRef : T.birimGoreli }));
      return g;
    }
    function cizSonuc() {
      baslik.textContent = T.sonucBaslik;
      var ref = oku(REF_A), refEsik = ref && ref.esik, refVar = !!refEsik, d = farklar(sonuclar, refEsik), kf = kulakFarki(d, refVar);
      if (gosterilen && gosterilen.tarih) govde.appendChild(p(tarihYaz(gosterilen.tarih), 'sl-sh-not'));
      govde.appendChild(el('div', { 'class': 'sl-kt-uyari', role: 'note' }, [p(refVar ? T.sonucRefUyari : T.sonucUyari)]));
      govde.appendChild(el('div', { 'class': 'sl-kt-grafikkap' }, [grafik(d, refVar)]));
      govde.appendChild(el('p', { 'class': 'sl-kt-lejant' }, [el('span', { 'class': 'sl-kt-sag', text: '○ ' + T.sag }), el('span', { 'class': 'sl-kt-sol', text: '✕ ' + T.sol }), el('span', { text: T.nrKisa })]));
      // tablo
      var tb = el('table', { 'class': 'sl-kt-tablo' });
      var bs = el('tr', null, [el('th', { text: T.tFrekans }), el('th', { 'class': 'sl-kt-sag', text: T.sag }), el('th', { 'class': 'sl-kt-sol', text: T.sol }), el('th', { text: T.tFark })]);
      tb.appendChild(el('thead', null, [bs]));
      var tg = el('tbody');
      function hucre(a) {
        if (!a) return '—'; if (a.nr) return T.nrKisa;
        var v = refVar ? a.fark : a.goreli; if (v == null) return '—';
        return (a.alt ? '≤ ' : '') + (refVar && v > 0 ? '+' : '') + v + (a.guvensiz ? ' ?' : '');
      }
      FREKANSLAR.forEach(function (f) {
        if (!d.sag[f] && !d.sol[f]) return;
        tg.appendChild(el('tr', null, [el('th', { text: fAd(f) }), el('td', { text: hucre(d.sag[f]) }), el('td', { text: hucre(d.sol[f]) }), el('td', { text: f in kf ? (kf[f] > 0 ? '+' : '') + kf[f] : '—' })]));
      });
      tb.appendChild(tg); govde.appendChild(el('div', { 'class': 'sl-kt-tablokap' }, [tb]));
      govde.appendChild(p(T.tabloNot, 'sl-sh-not'));
      // güvenilirlik
      var gv = [];
      ['sag', 'sol'].forEach(function (k) {
        var r = sonuclar[k] && sonuclar[k].r1000, a = sonuclar[k] && sonuclar[k][1000];
        if (r && a && r.esik != null && a.esik != null) gv.push(yer(T.tekrar1000, { kulak: k === 'sag' ? T.sag : T.sol, a: a.esik, b: r.esik, fark: Math.abs(a.esik - r.esik) }));
      });
      if (erken) gv.push(yer(T.erkenSayi, { n: erken }));
      if (['sag', 'sol'].some(function (k) { return Object.keys(sonuclar[k] || {}).some(function (f) { return sonuclar[k][f].guvensiz; }); })) gv.push(T.guvensizNot);
      if (gv.length) govde.appendChild(el('div', { 'class': 'sl-kt-gv' }, [el('h4', { text: T.guvenilirlik })].concat(gv.map(function (t) { return p(t); })).concat([p(T.tekrarNot, 'sl-sh-not')])));
      govde.appendChild(p(T.yorum));
      // merdiven (öğretici)
      var anahtarlar = Object.keys(merdiven || {});
      if (anahtarlar.length) {
        if (!merdivenF || anahtarlar.indexOf(merdivenF) < 0) merdivenF = anahtarlar[0];
        var mK = el('section', { 'class': 'sl-kt-merdiven' }, [el('h4', { text: T.merdivenBaslik }), p(T.merdivenAlt, 'sl-sh-not')]);
        var cipler = el('div', { 'class': 'sl-kt-cipler' });
        anahtarlar.forEach(function (a) {
          var tk = a[0] === 'r', k = a.slice(tk ? 1 : 0, tk ? 4 : 3), f = +a.slice(tk ? 4 : 3);
          var b = tus((k === 'sag' ? T.sag : T.sol) + ' ' + (f >= 1000 ? f / 1000 + 'k' : f) + (tk ? '↺' : ''), 'sl-kt-cip sl-sh-' + k);
          b.setAttribute('aria-label', (k === 'sag' ? T.sag : T.sol) + ' ' + f + ' Hz' + (tk ? ' (' + T.tekrarKisa + ')' : ''));
          b.setAttribute('aria-pressed', String(a === merdivenF));
          b.addEventListener('click', function () { merdivenF = a; ciz(); });
          cipler.appendChild(b);
        });
        mK.appendChild(cipler); mK.appendChild(merdivenCiz(merdiven[merdivenF], merdivenF.indexOf('sag') >= 0 ? 'sag' : 'sol'));
        govde.appendChild(mK);
      }
      // işlemler
      var refMsg = el('p', { 'class': 'sl-sh-not', 'aria-live': 'polite' });
      var islem = el('div', { 'class': 'sl-kt-alt sl-kt-islem' }, [
        btn(T.yenidenTest, 'sl-kt-ana', function () { adim = 'hazirlik'; ciz(); }),
        btn(T.refKaydet, 'ghost', function () {
          if (!window.confirm(T.refOnay)) return;
          yazD(REF_A, { tarih: Date.now(), esik: sonuclar }); ciz();
        }),
        refVar ? btn(T.refSil, 'ghost', function () { if (window.confirm(T.refSilOnay)) { yazD(REF_A, null); ciz(); } }) : null,
        btn(T.basaDon, 'ghost', function () { adim = 'giris'; ciz(); })
      ].filter(Boolean));
      govde.appendChild(islem); govde.appendChild(refMsg);
      govde.appendChild(p(T.refAciklama, 'sl-sh-not'));
      govde.appendChild(p(T.saklamaNot, 'sl-sh-not'));
    }
    function merdivenCiz(l, k) {
      l = l || []; var W = 340, H = 170, L = 34, R = 8, Tp = 10, B = 20;
      var vs = l.map(function (o) { return o.L; }), lo = Math.min.apply(null, vs.concat([SINIR.bas])) - 5, hi = Math.max.apply(null, vs.concat([SINIR.bas])) + 5;
      lo = Math.floor(lo / 10) * 10; hi = Math.ceil(hi / 10) * 10;
      function x(i) { return L + 10 + i * Math.min(24, (W - L - R - 20) / Math.max(1, l.length - 1)); }
      function y(v) { return Tp + (v - lo) / (hi - lo) * (H - Tp - B); }
      var g = sv('svg', { viewBox: '0 0 ' + W + ' ' + H, 'class': 'sl-kt-mgrafik', role: 'img', 'aria-label': T.merdivenBaslik });
      for (var v = lo; v <= hi; v += 10) {
        g.appendChild(sv('line', { 'class': 'sl-kt-gc', x1: L, x2: W - R, y1: y(v), y2: y(v) }));
        g.appendChild(sv('text', { 'class': 'sl-kt-gy', x: L - 5, y: y(v) + 4, 'text-anchor': 'end', text: String(v) }));
      }
      g.appendChild(sv('text', { 'class': 'sl-kt-gy', x: W - R, y: H - 4, 'text-anchor': 'end', text: T.merdivenX }));
      var yol = l.map(function (o, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(o.L).toFixed(1); }).join(' ');
      if (yol) g.appendChild(sv('path', { 'class': 'sl-kt-myol', d: yol }));
      l.forEach(function (o, i) { g.appendChild(sv('circle', { 'class': 'sl-kt-mn sl-kt-' + k + (o.y ? ' sl-kt-dolu' : ''), cx: x(i), cy: y(o.L), r: 5 })); });
      var kapM = el('div', { 'class': 'sl-kt-grafikkap' }, [g]);
      kapM.appendChild(el('p', { 'class': 'sl-kt-lejant' }, [el('span', { text: '● ' + T.merdivenVar }), el('span', { text: '○ ' + T.merdivenYok })]));
      return kapM;
    }

    function gorunmez() { if (document.hidden && adim === 'test' && !duraklat) { duraklat = true; clearTimeout(zaman); sustur(); tonAcik = false; cizTestDurum(); } }
    document.addEventListener('visibilitychange', gorunmez);
    ciz();
    return {
      goster: function () { if (adim !== 'test') ciz(); },
      durdur: function () { sustur(); if (adim === 'test') { duraklat = true; clearTimeout(zaman); tonAcik = false; cizTestDurum(); } },
      yenile: function () { if (adim === 'test') { baslik.textContent = T.testBaslik; cizTestDurum(); } else ciz(); }
    };
  }
  hesap.kur = kur;
  kok.SesLabKendi = hesap;
})(this);
