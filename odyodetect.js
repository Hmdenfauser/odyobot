/* Odyo-DETECT ekranı (#odyodetect, 2026-12-04, Aşama 2: yükleme ve kişisel veri temizleme).
   Hepsi telefonda çalışır; bu aşamada hiçbir şey internete gönderilmez.
   Akış: 1 Görsel (fotoğraf çek / JPG, PNG, PDF seç) → 2 Kırp (Gazi formunda çerçeve kendiliğinden oturur, değilse elle)
         → 3 Temizle (yazı taraması: TC, tarih, isim benzeri yazılar karartılır; parmakla boyayarak kapatma; karartmaya
         dokununca kalkar) → 4 Onay ("kişisel bilgi içermiyor" kutusu) → temizlenmiş görsel (JPEG, EXIF yok).
   Orijinal dosya yalnızca okunurken bellekte durur; kırpmadan sonra bırakılır. PDF'in yalnızca seçilen sayfası resme çevrilir.
   Kütüphaneler ilk kullanımda iner: vendor/pdfjs (yalnızca PDF seçilince), vendor/tesseract (temizleme adımında).
   Kurallar odyodetect-kural.js'te (çerçeve bulma, karartma kararı). Yazılar uygulama.html #odyodetect data-k="od.*". */
(function () {
  'use strict';
  var U = window.OdyoUI || {}, $ = function (id) { return document.getElementById(id); };
  var K = window.OdyoDetectKural;
  var KOK = $('odyodetect'); if (!KOK) return;

  var CALISMA_UZUN = 2400;   // çalışma görüntüsünün uzun kenarı (px)
  var CIKTI_UZUN = 1600;     // temizlenmiş görselin uzun kenarı (px)
  var durum = null;          // { kaynak: canvas, cerceve: {x,y,w,h} px, kesit: canvas, kutular: [], cizgiler: [], sonuc: Blob }
  var pdfBelge = null, pdfSayfa = 1, pdfToplam = 1;

  function m(k) { var el = KOK.querySelector('[data-k="od.m.' + k + '"]'); return el ? el.textContent : k; }
  function adimGoster(n) {
    ['od-a1', 'od-a2', 'od-a3', 'od-a4', 'od-a5'].forEach(function (id, i) { $(id).hidden = i + 1 !== n; });
    KOK.querySelectorAll('.od-adimlar li').forEach(function (li, i) {
      li.classList.toggle('etkin', i + 1 === Math.min(n, 4)); li.classList.toggle('bitti', i + 1 < Math.min(n, 4));
    });
    window.scrollTo(0, 0);
  }
  function hata(t) { if (U.bildirim) U.bildirim(t, 'hata'); else alert(t); }
  function sifirla() {
    if (pdfBelge) { try { pdfBelge.destroy(); } catch (e) {} pdfBelge = null; }
    durum = null; $('od-dosya').value = ''; $('od-kamera').value = ''; $('od-onay').checked = false; $('od-onay-dev').disabled = true;
    $('od-pdf').hidden = true; adimGoster(1);
  }

  /* ---------- 1) Görsel alma ---------- */
  function olcekliCanvas(kaynak, sw, sh, uzun) {
    var o = Math.min(1, uzun / Math.max(sw, sh)), c = document.createElement('canvas');
    c.width = Math.round(sw * o); c.height = Math.round(sh * o);
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(kaynak, 0, 0, c.width, c.height);
    return c;
  }
  function gorselYukle(dosya) {
    var url = URL.createObjectURL(dosya), img = new Image();
    img.decoding = 'async';
    return new Promise(function (ok, red) {
      img.onload = function () { ok(img); }; img.onerror = function () { red(new Error('acilamadi')); }; img.src = url;
    }).then(function (img) {
      // Tarayıcı EXIF yönünü uygular; canvas'a çizince EXIF (konum, cihaz, tarih) tamamen düşer.
      var c = olcekliCanvas(img, img.naturalWidth, img.naturalHeight, CALISMA_UZUN);
      URL.revokeObjectURL(url); img.src = ''; return c;
    }, function (e) { URL.revokeObjectURL(url); throw e; });
  }
  function pdfYukle(dosya) {
    $('od-yukleniyor').hidden = false;
    return Promise.all([import('./vendor/pdfjs/pdf.min.mjs'), dosya.arrayBuffer()]).then(function (r) {
      var lib = r[0]; lib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdfjs/pdf.worker.min.mjs', location.href).href;
      return lib.getDocument({ data: new Uint8Array(r[1]), isEvalSupported: false, useSystemFonts: true }).promise;
    }).then(function (belge) {
      pdfBelge = belge; pdfToplam = belge.numPages; pdfSayfa = 1;
      $('od-pdf').hidden = pdfToplam < 2;
      return pdfSayfaCiz();
    }).then(function (c) { $('od-yukleniyor').hidden = true; return c; }, function (e) { $('od-yukleniyor').hidden = true; throw e; });
  }
  function pdfSayfaCiz() {
    $('od-pdf-no').textContent = pdfSayfa + ' / ' + pdfToplam;
    $('od-pdf-geri').disabled = pdfSayfa <= 1; $('od-pdf-ileri').disabled = pdfSayfa >= pdfToplam;
    return pdfBelge.getPage(pdfSayfa).then(function (s) {
      var v1 = s.getViewport({ scale: 1 }), o = CALISMA_UZUN / Math.max(v1.width, v1.height), v = s.getViewport({ scale: o });
      var c = document.createElement('canvas'); c.width = Math.round(v.width); c.height = Math.round(v.height);
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      return s.render({ canvasContext: g, viewport: v }).promise.then(function () { return c; });   // yalnızca piksel: metin katmanı ve dosya bilgisi alınmaz
    });
  }
  function dosyaSecildi(dosya) {
    if (!dosya) return;
    if (dosya.size > 25 * 1024 * 1024) { hata(m('buyuk')); return; }
    var pdf = dosya.type === 'application/pdf' || /\.pdf$/i.test(dosya.name);
    (pdf ? pdfYukle(dosya) : gorselYukle(dosya)).then(kirpmaBasla, function () { hata(m(pdf ? 'pdfHata' : 'acilamadi')); });
  }
  $('od-dosya').addEventListener('change', function () { dosyaSecildi(this.files[0]); this.value = ''; });
  $('od-kamera').addEventListener('change', function () { dosyaSecildi(this.files[0]); this.value = ''; });
  $('od-pdf-geri').addEventListener('click', function () { if (pdfSayfa > 1) { pdfSayfa--; pdfSayfaCiz().then(kirpmaBasla); } });
  $('od-pdf-ileri').addEventListener('click', function () { if (pdfSayfa < pdfToplam) { pdfSayfa++; pdfSayfaCiz().then(kirpmaBasla); } });

  /* ---------- 2) Kırpma ---------- */
  var kc = $('od-kirp-tuval'), kg = kc.getContext('2d'), kOlcek = 1, surukle = null;
  function otomatikCerceve(c) {
    var kucuk = document.createElement('canvas');   // kural genişliği 1000 px olan görüntüye göre ayarlı
    kucuk.width = 1000; kucuk.height = Math.max(1, Math.round(c.height * 1000 / c.width));
    kucuk.getContext('2d').drawImage(c, 0, 0, kucuk.width, kucuk.height);
    var veri = kucuk.getContext('2d').getImageData(0, 0, kucuk.width, kucuk.height);
    var r = null; try { r = K && K.cerceveBul({ w: veri.width, h: veri.height, data: veri.data }); } catch (e) { r = null; }
    return r ? { x: r.x * c.width, y: r.y * c.height, w: r.w * c.width, h: r.h * c.height } : null;
  }
  function kirpmaBasla(c) {
    durum = { kaynak: c, kutular: [], cizgiler: [] };
    adimGoster(2);
    $('od-kirp-bilgi').textContent = m('araniyor');
    setTimeout(function () {   // çizim önce görünsün, hesap sonra
      var r = otomatikCerceve(c);
      durum.cerceve = r || { x: c.width * 0.06, y: c.height * 0.06, w: c.width * 0.88, h: c.height * 0.88 };
      $('od-kirp-bilgi').textContent = r ? m('bulundu') : m('bulunamadi');
      kirpCiz();
    }, 30);
    kirpCiz();
  }
  function kirpCiz() {
    if (!durum) return;
    var c = durum.kaynak, gen = kc.parentNode.clientWidth || 360, dpr = window.devicePixelRatio || 1;
    kOlcek = gen / c.width;
    var yuk = Math.round(c.height * kOlcek);
    kc.style.width = gen + 'px'; kc.style.height = yuk + 'px';
    kc.width = Math.round(gen * dpr); kc.height = Math.round(yuk * dpr);
    kg.setTransform(dpr, 0, 0, dpr, 0, 0);
    kg.drawImage(c, 0, 0, gen, yuk);
    var f = durum.cerceve; if (!f) return;
    var x = f.x * kOlcek, y = f.y * kOlcek, w = f.w * kOlcek, h = f.h * kOlcek, st = getComputedStyle(KOK);
    kg.fillStyle = st.getPropertyValue('--od-golge').trim() || 'rgba(0,0,0,.55)';
    kg.beginPath(); kg.rect(0, 0, gen, yuk); kg.rect(x, y, w, h); kg.fill('evenodd');
    kg.strokeStyle = st.getPropertyValue('--od-cerceve').trim() || '#fff'; kg.lineWidth = 2; kg.strokeRect(x, y, w, h);
    kg.fillStyle = kg.strokeStyle;
    [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].forEach(function (p) { kg.beginPath(); kg.arc(p[0], p[1], 9, 0, 7); kg.fill(); });
  }
  function noktaAl(e, tuval, olcek) {
    var r = tuval.getBoundingClientRect();
    return { x: (e.clientX - r.left) / olcek, y: (e.clientY - r.top) / olcek };
  }
  kc.addEventListener('pointerdown', function (e) {
    if (!durum || !durum.cerceve) return;
    var p = noktaAl(e, kc, kOlcek), f = durum.cerceve, esik = 28 / kOlcek, kose = null;
    [['sol-ust', f.x, f.y], ['sag-ust', f.x + f.w, f.y], ['sol-alt', f.x, f.y + f.h], ['sag-alt', f.x + f.w, f.y + f.h]].forEach(function (q) {
      if (Math.hypot(p.x - q[1], p.y - q[2]) < esik) kose = q[0];
    });
    var ic = p.x > f.x && p.x < f.x + f.w && p.y > f.y && p.y < f.y + f.h;
    if (!kose && !ic) return;
    surukle = { kose: kose, p: p, f: { x: f.x, y: f.y, w: f.w, h: f.h } };
    kc.setPointerCapture(e.pointerId); e.preventDefault();
  });
  kc.addEventListener('pointermove', function (e) {
    if (!surukle) return;
    var p = noktaAl(e, kc, kOlcek), dx = p.x - surukle.p.x, dy = p.y - surukle.p.y, o = surukle.f, W = durum.kaynak.width, H = durum.kaynak.height, en = 40;
    var x0 = o.x, y0 = o.y, x1 = o.x + o.w, y1 = o.y + o.h;
    if (!surukle.kose) { dx = Math.max(-x0, Math.min(W - x1, dx)); dy = Math.max(-y0, Math.min(H - y1, dy)); x0 += dx; x1 += dx; y0 += dy; y1 += dy; }
    else {
      if (surukle.kose.indexOf('sol') === 0) x0 = Math.max(0, Math.min(x1 - en, x0 + dx)); else x1 = Math.min(W, Math.max(x0 + en, x1 + dx));
      if (surukle.kose.indexOf('ust') > 0) y0 = Math.max(0, Math.min(y1 - en, y0 + dy)); else y1 = Math.min(H, Math.max(y0 + en, y1 + dy));
    }
    durum.cerceve = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; kirpCiz();
  });
  ['pointerup', 'pointercancel'].forEach(function (t) { kc.addEventListener(t, function () { surukle = null; }); });
  $('od-dondur').addEventListener('click', function () {
    if (!durum) return;
    var c = durum.kaynak, d = document.createElement('canvas'); d.width = c.height; d.height = c.width;
    var g = d.getContext('2d'); g.translate(d.width, 0); g.rotate(Math.PI / 2); g.drawImage(c, 0, 0);
    kirpmaBasla(d);
  });
  $('od-tamami').addEventListener('click', function () { if (durum) { durum.cerceve = { x: 0, y: 0, w: durum.kaynak.width, h: durum.kaynak.height }; kirpCiz(); } });
  $('od-kirp-dev').addEventListener('click', function () {
    if (!durum || !durum.cerceve) return;
    var f = durum.cerceve, o = Math.min(1, CIKTI_UZUN / Math.max(f.w, f.h)), c = document.createElement('canvas');
    c.width = Math.round(f.w * o); c.height = Math.round(f.h * o);
    c.getContext('2d').drawImage(durum.kaynak, f.x, f.y, f.w, f.h, 0, 0, c.width, c.height);
    durum.kesit = c; durum.kaynak = null;   // orijinal bırakılır
    if (pdfBelge) { try { pdfBelge.destroy(); } catch (e) {} pdfBelge = null; }
    durum.kutular = []; durum.cizgiler = [];
    adimGoster(3); temizCiz(); taramaYap();
  });

  /* ---------- 3) Temizleme: yazı taraması + elle kapatma ---------- */
  var tc = $('od-temiz-tuval'), tg = tc.getContext('2d'), tOlcek = 1, kip = 'boya', firca = null, tesseractSoz = null;
  function tesseractYukle() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (tesseractSoz) return tesseractSoz;
    tesseractSoz = new Promise(function (ok, red) {
      var s = document.createElement('script'); s.src = 'vendor/tesseract/tesseract.min.js';
      s.onload = function () { ok(window.Tesseract); }; s.onerror = function () { tesseractSoz = null; red(new Error('yuklenemedi')); };
      document.head.appendChild(s);
    });
    return tesseractSoz;
  }
  function taramaYap() {
    var bilgi = $('od-tarama-bilgi'), kesit = durum.kesit;
    bilgi.textContent = m('taraniyor'); bilgi.className = 'note od-durum';
    tesseractYukle().then(function (T) {
      var taban = new URL('vendor/tesseract/', location.href).href;
      return T.createWorker('tur', 1, {
        workerPath: taban + 'worker.min.js', corePath: taban + 'core', langPath: taban + 'lang', workerBlobURL: false, gzip: true,
        logger: function (l) { if (l.status === 'recognizing text') bilgi.textContent = m('taraniyor') + ' %' + Math.round(l.progress * 100); }
      });
    }).then(function (w) {
      return w.recognize(kesit, {}, { blocks: true }).then(function (r) { w.terminate(); return r.data; }, function (e) { w.terminate(); throw e; });
    }).then(function (veri) {
      if (!durum || durum.kesit !== kesit) return;
      var n = 0;
      (veri.blocks || []).forEach(function (b) { (b.paragraphs || []).forEach(function (p) { (p.lines || []).forEach(function (l) { (l.words || []).forEach(function (wd) {
        var k = K ? K.kararmali({ metin: wd.text, guven: wd.confidence }) : { karart: false };
        if (!k.karart) return;
        var bb = wd.bbox, pay = 3;
        durum.kutular.push({ x: bb.x0 - pay, y: bb.y0 - pay, w: bb.x1 - bb.x0 + 2 * pay, h: bb.y1 - bb.y0 + 2 * pay, aktif: true });
        n++;
      }); }); }); });
      bilgi.textContent = n ? m('karartildi').replace('{n}', n) : m('yaziYok');
      temizCiz();
    }).catch(function () {
      if (!durum || durum.kesit !== kesit) return;
      bilgi.textContent = m('taramaHata'); bilgi.className = 'note od-durum od-uyari';
    });
  }
  function temizCiz(hedef, olcek) {
    if (!durum || !durum.kesit) return;
    var c = durum.kesit, g, son = !!hedef;
    if (!son) {
      var gen = tc.parentNode.clientWidth || 360, dpr = window.devicePixelRatio || 1;
      tOlcek = gen / c.width; var yuk = Math.round(c.height * tOlcek);
      tc.style.width = gen + 'px'; tc.style.height = yuk + 'px'; tc.width = Math.round(gen * dpr); tc.height = Math.round(yuk * dpr);
      g = tg; g.setTransform(dpr * tOlcek, 0, 0, dpr * tOlcek, 0, 0);
    } else { g = hedef.getContext('2d'); g.setTransform(olcek, 0, 0, olcek, 0, 0); }
    g.drawImage(c, 0, 0);
    g.fillStyle = '#000';   // karartma her temada siyah (görselin parçası)
    durum.kutular.forEach(function (k) {
      if (k.aktif) g.fillRect(k.x, k.y, k.w, k.h);
      else if (!son) { g.save(); g.strokeStyle = getComputedStyle(KOK).getPropertyValue('--od-kaldirilan').trim() || 'orange'; g.setLineDash([6, 4]); g.lineWidth = 2 / tOlcek; g.strokeRect(k.x, k.y, k.w, k.h); g.restore(); }
    });
    g.strokeStyle = '#000'; g.lineCap = 'round'; g.lineJoin = 'round';
    durum.cizgiler.forEach(function (ci) {
      g.lineWidth = ci.r * 2; g.beginPath();
      ci.p.forEach(function (q, i) { if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); });
      if (ci.p.length === 1) g.lineTo(ci.p[0].x + 0.1, ci.p[0].y);
      g.stroke();
    });
  }
  function kipAyarla(k) {
    kip = k;
    $('od-kip-boya').setAttribute('aria-pressed', k === 'boya' ? 'true' : 'false');
    $('od-kip-kaldir').setAttribute('aria-pressed', k === 'kaldir' ? 'true' : 'false');
  }
  $('od-kip-boya').addEventListener('click', function () { kipAyarla('boya'); });
  $('od-kip-kaldir').addEventListener('click', function () { kipAyarla('kaldir'); });
  tc.addEventListener('pointerdown', function (e) {
    if (!durum || !durum.kesit) return;
    var p = noktaAl(e, tc, tOlcek); e.preventDefault();
    if (kip === 'kaldir') {
      for (var i = durum.kutular.length - 1; i >= 0; i--) {
        var k = durum.kutular[i];
        if (p.x >= k.x && p.x <= k.x + k.w && p.y >= k.y && p.y <= k.y + k.h) { k.aktif = !k.aktif; temizCiz(); return; }
      }
      return;
    }
    firca = { r: Math.max(6, durum.kesit.width * 0.018), p: [p] };
    durum.cizgiler.push(firca); tc.setPointerCapture(e.pointerId); temizCiz();
  });
  tc.addEventListener('pointermove', function (e) { if (firca) { firca.p.push(noktaAl(e, tc, tOlcek)); temizCiz(); } });
  ['pointerup', 'pointercancel'].forEach(function (t) { tc.addEventListener(t, function () { firca = null; }); });
  $('od-geri-al').addEventListener('click', function () { if (durum && durum.cizgiler.length) { durum.cizgiler.pop(); temizCiz(); } });
  $('od-temiz-dev').addEventListener('click', function () {
    var c = durum.kesit, son = document.createElement('canvas'); son.width = c.width; son.height = c.height;
    temizCiz(son, 1);
    sikistir(son).then(function (b) {   // yeniden kodlama: dosya bilgisi (EXIF) yok; okuma ve arşiv bu dosyayı kullanır
      if (!b) { hata(m('acilamadi')); return; }
      durum.sonuc = b;
      var url = URL.createObjectURL(b), img = $('od-onizleme');
      if (img.dataset.url) URL.revokeObjectURL(img.dataset.url);
      img.src = url; img.dataset.url = url;
      $('od-onay').checked = false; $('od-onay-dev').disabled = true;
      adimGoster(4);
    });
  });
  // Sıkıştırma: JPEG kalitesi hedef boyuta (≤350 KB) inene kadar düşer; yetmezse uzun kenar 1280 px'e iner.
  var HEDEF_BOYUT = 350 * 1024;
  function blobAl(c, q) { return new Promise(function (ok) { c.toBlob(ok, 'image/jpeg', q); }); }
  function sikistir(c) {
    var kaliteler = [0.82, 0.74, 0.66, 0.58];
    function dene(i) {
      return blobAl(c, kaliteler[i]).then(function (b) {
        if (!b || b.size <= HEDEF_BOYUT || i === kaliteler.length - 1) return b;
        return dene(i + 1);
      });
    }
    return dene(0).then(function (b) {
      if (!b || b.size <= HEDEF_BOYUT || Math.max(c.width, c.height) <= 1280) return b;
      return blobAl(olcekliCanvas(c, c.width, c.height, 1280), 0.7);
    });
  }

  /* ---------- 4) Onay ---------- */
  $('od-onay').addEventListener('change', function () { $('od-onay-dev').disabled = !this.checked; });
  $('od-onay-dev').addEventListener('click', function () {
    if (fotoVaka) { if (durum && durum.sonuc) fotoKaydet(fotoVaka, durum.sonuc); return; }   // elle girilen vakaya teyit fotoğrafı: okuma yok
    if (!$('od-onay').checked || !durum || !durum.sonuc) return;
    adimGoster(5); oku();
  });

  /* ---------- 5) Yapay zekâ ile okuma (Aşama 3, 2026-12-05) ----------
     Yalnızca temizlenmiş JPEG gider (Supabase Edge Function "odyo-oku"; kod supabase/functions/odyo-oku/index.ts).
     Kimlik: Firebase giriş belgesi (ID token). Sunucu görseli saklamaz. Sonuç durum.okuma'da (Aşama 4: kontrol ekranı). */
  var OKUMA_ADRESI = 'https://qyfdfbkwxywovbuvmtsg.supabase.co/functions/v1/odyo-oku';
  var FREK = [125, 250, 500, 750, 1000, 1500, 2000, 3000, 4000, 6000, 8000];
  function okumaEkran(tur, metin) {
    $('od-ok-baslik').textContent = m(tur === 'bekle' ? 'bOkunuyor' : tur === 'tamam' ? 'bOkundu' : 'bHata');
    $('od-ok-metin').textContent = metin || '';
    $('od-ok-metin').classList.toggle('od-uyari', tur === 'hata');
    $('od-sonuc').hidden = tur !== 'tamam'; $('od-ok-not').hidden = tur !== 'tamam';
    $('od-aktar').hidden = tur !== 'tamam'; $('od-aktar-not').hidden = tur !== 'tamam';
    $('od-arsiv-durum').hidden = tur !== 'tamam'; $('od-arsiv-durum').textContent = m(katkiAcik() ? 'arsivAcik' : 'arsivKapali');
    if (tur === 'bekle') bekleBasla(); else bekleBitir(tur === 'tamam');
    $('od-tekrar').hidden = tur !== 'hata' || /GIRIS|DOGRULANMAMIS|KAPALI|KOTA|YENI_HESAP|BUYUK/.test(okumaKod);
    $('od-giris-git').hidden = !(tur === 'hata' && (okumaKod === 'GIRIS_YOK' || okumaKod === 'GIRIS'));
  }
  var okumaKod = '', okumaNo = 0;
  function hataYaz(kod) { okumaKod = kod; var el = KOK.querySelector('[data-k="od.m.e.' + kod + '"]'); okumaEkran('hata', el ? el.textContent : m('e.DIGER')); }
  function veriUrl(blob) {
    return new Promise(function (ok, red) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = red; r.readAsDataURL(blob); });
  }
  function oku() {
    if (!durum || !durum.sonuc) return;
    var no = ++okumaNo, d = durum; okumaKod = '';
    var kul = null; try { kul = window.firebase && window.firebase.auth ? window.firebase.auth().currentUser : null; } catch (e) {}
    if (!kul) { hataYaz('GIRIS_YOK'); return; }
    okumaEkran('bekle', m('ad1'));
    Promise.all([kul.getIdToken(), veriUrl(d.sonuc)]).then(function (r) {
      return fetch(OKUMA_ADRESI, { method: 'POST', headers: { 'Authorization': 'Bearer ' + r[0], 'Content-Type': 'application/json' }, body: JSON.stringify({ gorsel: r[1] }) })
        .then(function (y) { return y.json().catch(function () { return {}; }).then(function (j) { return { durum: y.status, j: j }; }); },
          function () { return { durum: 0, j: { hata: 'AG' } }; });
    }).then(function (s) {
      if (no !== okumaNo || durum !== d) return;   // bu arada sayfadan çıkıldı ya da yeniden başlandı
      if (s.durum !== 200 || !s.j || !Array.isArray(s.j.noktalar)) { hataYaz((s.j && s.j.hata) || 'DIGER'); return; }
      d.okuma = { noktalar: s.j.noktalar, ham: s.j.ham || [], model: s.j.model || '', saglayici: s.j.saglayici || '', fis: s.j.fis || '' };
      if (!s.j.noktalar.length) { okumaEkran('hata', m('hicYok')); return; }
      tabloCiz(s.j.noktalar);
      var t = m('okundu').replace('{n}', s.j.noktalar.length);
      if (typeof s.j.kalan === 'number') t += ' ' + m('kalan').replace('{n}', Math.max(0, s.j.kalan));
      okumaEkran('tamam', t);
    }, function () { if (no === okumaNo && durum === d) hataYaz('DIGER'); });
  }
  function tabloCiz(noktalar) {
    var kap = $('od-sonuc'); kap.textContent = '';
    ['sag', 'sol'].forEach(function (kulak) {
      var bu = noktalar.filter(function (n) { return n.kulak === kulak; });
      if (!bu.length) return;
      var fr = FREK.filter(function (f) { return bu.some(function (n) { return n.frekans === f; }); });
      var tablo = document.createElement('table'); tablo.className = 'od-tablo od-' + kulak;
      var bas = tablo.insertRow(); var b0 = document.createElement('th'); b0.textContent = m(kulak); bas.appendChild(b0);
      fr.forEach(function (f) { var th = document.createElement('th'); th.textContent = f >= 1000 ? (f / 1000) + 'k' : String(f); bas.appendChild(th); });
      ['hava', 'kemik'].forEach(function (yol) {
        var tr = tablo.insertRow(), th = document.createElement('th'); th.textContent = m(yol); tr.appendChild(th);
        fr.forEach(function (f) {
          var n = bu.filter(function (x) { return x.yol === yol && x.frekans === f; })[0], td = tr.insertCell();
          td.textContent = n ? n.db + (n.maskeli ? 'M' : '') + (n.yanitYok ? '↓' : '') : '–';
        });
      });
      var sar = document.createElement('div'); sar.className = 'od-tablo-kap'; sar.appendChild(tablo); kap.appendChild(sar);
    });
    var not = document.createElement('p'); not.className = 'note'; not.textContent = m('tabloNot'); kap.appendChild(not);
  }
  $('od-tekrar').addEventListener('click', oku);

  /* Bekleme animasyonu: temizlenmiş görselin üstünde tarama çizgisi, beliren odyogram sembolleri (O sağ kırmızı,
     X sol mavi; rastgele, süs), aşama aşama değişen yazı ve 45 sn'de %92'ye yavaşça dolan çubuk. Hareket azaltma açıksa
     çizgi ve semboller durur (CSS), yazı ve çubuk sürer. */
  var bekleZ = null, bekleBas = 0;
  function bekleBasla() {
    bekleBitir(false);
    var img = $('od-onizleme'); $('od-bekle-img').src = img.dataset.url || img.src || '';
    $('od-semboller').textContent = ''; $('od-ilerleme').style.width = '0%';
    $('od-bekle').hidden = false; bekleBas = Date.now();
    var yazilar = ['ad1', 'ad2', 'ad3', 'ad4', 'ad5'], son = -1, sayac = 0;
    bekleZ = setInterval(function () {
      var gecen = (Date.now() - bekleBas) / 1000;
      $('od-ilerleme').style.width = (92 * (1 - Math.exp(-gecen / 18))).toFixed(1) + '%';
      var i = gecen < 3 ? 0 : gecen < 10 ? 1 : gecen < 22 ? 2 : gecen < 40 ? 3 : 4;
      if (i !== son) { son = i; $('od-ok-metin').textContent = m(yazilar[i]); }
      if (++sayac % 2 === 0) sembolEkle();
    }, 400);
  }
  function sembolEkle() {
    var kap = $('od-semboller'); if (!kap) return;
    var sag = Math.random() < 0.5, el = document.createElement('span');
    el.className = 'od-sembol ' + (sag ? 'od-s-sag' : 'od-s-sol'); el.textContent = sag ? 'O' : 'X';
    el.style.left = (8 + Math.random() * 84).toFixed(1) + '%'; el.style.top = (12 + Math.random() * 76).toFixed(1) + '%';
    kap.appendChild(el);
    setTimeout(function () { el.remove(); }, 2400);
  }
  function bekleBitir(tamam) {
    if (bekleZ) { clearInterval(bekleZ); bekleZ = null; }
    if (tamam && !$('od-bekle').hidden) { $('od-ilerleme').style.width = '100%'; setTimeout(function () { $('od-bekle').hidden = true; }, 350); }
    else $('od-bekle').hidden = true;
    $('od-semboller').textContent = '';
  }

  /* Vakalarım'a aktarma: okunan noktalar vaka eşiklerine çevrilir (maskeli, yanıt yok korunur), yeni vaka formu dolu açılır. */
  $('od-aktar').addEventListener('click', function () {
    if (!durum || !durum.okuma || !window.OdyoVakalar || !window.OdyoVakalar.taslakAc) return;
    var esik = { sag: { hava: {}, kemik: {} }, sol: { hava: {}, kemik: {} } };
    durum.okuma.noktalar.forEach(function (n) {
      var e = { db: n.db }; if (n.maskeli) e.maskeli = true; if (n.yanitYok) e.nr = true;
      if (esik[n.kulak] && esik[n.kulak][n.yol]) esik[n.kulak][n.yol][String(n.frekans)] = e;
    });
    var gorselBlob = durum.sonuc, fis = durum.okuma.fis, model = durum.okuma.model;
    var taslak = { esik: esik, baslik: m('taslakBaslik'), notlar: m('taslakNot').replace('{model}', durum.okuma.model || 'yapay zekâ'),
      kaydedilince: function (v) { taslakKaydedildi(gorselBlob, fis, model, v); } };
    window.addEventListener('hashchange', function bir() {   // sekme geçişi bittikten sonra formu aç
      window.removeEventListener('hashchange', bir); setTimeout(function () { window.OdyoVakalar.taslakAc(taslak); }, 0);
    });
    location.hash = '#vakalarim';
  });

  /* ---------- gezinme ---------- */
  KOK.querySelectorAll('[data-od-geri]').forEach(function (b) {
    b.addEventListener('click', function () { var n = +b.getAttribute('data-od-geri'); if (n === 1) sifirla(); else adimGoster(n); if (n === 2) kirpCiz(); if (n === 3) temizCiz(); });
  });
  $('od-yeniden').addEventListener('click', sifirla);
  $('od-geri').addEventListener('click', function () { location.hash = fotoVaka ? '#vakalarim/v/' + encodeURIComponent(fotoVaka) : '#vakalarim'; });
  window.addEventListener('resize', function () { if (!$('od-a2').hidden) kirpCiz(); if (!$('od-a3').hidden) temizCiz(); });
  window.addEventListener('hashchange', function () { if (location.hash.indexOf('#odyodetect') !== 0 && durum) sifirla(); });   // Arşivim'e geçiş de aynı sayfada (gorunurluk → arsivimKip)   // sayfadan çıkınca görsel bellekten atılır

  /* ---------- aç/kapa (2026-12-05; üç seçenek 2026-12-05 akşam) ----------
     Firestore ayar/odyodetect { mod: 'herkes' | 'yonetici' | 'kapali', acik } — yönetim paneli → Ayarlar'dan.
     herkes: herkese görünür; yonetici: yalnızca yönetici görür ve dener; kapali: kimse (yönetici de) görmez, sunucu da okumaz.
     Eski kayıtlarda yalnızca acik vardı (true = herkes, false = yonetici). acik alanı eski sürümler için mod ile birlikte yazılır.
     Arşivim (#odyodetect/arsiv) her durumda açılabilir: üye kendi kayıtlarını görüp silebilsin.
     Son bilinen değer cihazda (odybot:odAcik) tutulur; internetsiz açılışta da doğru görünsün diye. */
  var ODA = 'odybot:odAcik', db = null, MODLAR = ['herkes', 'yonetici', 'kapali'];
  var mod = 'yonetici', acikBilinen = false, yonetici = !!U.yonetici, yetkiBilinen = !!U.yetkiBilinen;
  function modOku(v) { return v === '1' ? 'herkes' : v === '0' ? 'yonetici' : MODLAR.indexOf(v) >= 0 ? v : 'yonetici'; }
  try { var kayitli = localStorage.getItem(ODA); if (kayitli !== null) { mod = modOku(kayitli); acikBilinen = true; } } catch (e) {}
  function izinli() { return mod === 'herkes' || (mod === 'yonetici' && yonetici); }
  function modDugmeleri() {
    MODLAR.forEach(function (m) { var b = $('od-mod-' + m); if (b) b.setAttribute('aria-pressed', m === mod ? 'true' : 'false'); });
  }
  function gorunurluk() {
    // Arşive katkı vermiş kişi, Odyo-DETECT kapalıyken de Arşivim'e (Ayarlar'daki kart) ve hesap silerken bağış seçeneğine ulaşır.
    var arsivli = izinli() || katkiAcik();
    $('od-giris').hidden = !izinli(); $('ayar-arsiv').hidden = !arsivli; $('hp-od').hidden = !izinli(); $('hs-bagis-kap').hidden = !arsivli;
    arsivimKip(location.hash === '#odyodetect/arsiv');
    modDugmeleri();
    // İzin yokken adresle gelen kişi Vakalarım'a döner (değer ya da giriş durumu henüz bilinmiyorsa bekler)
    if (location.hash.indexOf('#odyodetect') === 0 && location.hash !== '#odyodetect/arsiv' && acikBilinen && yetkiBilinen && !izinli()) location.replace('#vakalarim');
    try { window.dispatchEvent(new CustomEvent('odyo:odyodetect', { detail: mod })); } catch (e) {}
  }
  function dbBagla(d) {
    if (db || !d) return; db = d;
    db.collection('ayar').doc('odyodetect').onSnapshot(function (s) {
      if (!s.exists && s.metadata && s.metadata.fromCache) return;   // internetsiz ve önbellekte yok: son bilinen değer kalsın
      var v = s.exists ? (s.data() || {}) : {};
      mod = MODLAR.indexOf(v.mod) >= 0 ? v.mod : (v.acik === true ? 'herkes' : 'yonetici'); acikBilinen = true;
      try { localStorage.setItem(ODA, mod); } catch (e) {}
      gorunurluk();
    }, function () {});
  }
  if (U.db) dbBagla(U.db);
  window.addEventListener('odyo:db', function (e) { dbBagla(e.detail); });
  window.addEventListener('odyo:yetki', function (e) { yonetici = !!e.detail; yetkiBilinen = true; gorunurluk(); });
  window.addEventListener('hashchange', gorunurluk);
  function ODM(k) { var el = document.querySelector('#od-mod-metinler [data-k="od.mod.' + k + '"]'); return el ? el.textContent : k; }
  MODLAR.forEach(function (m) {
    var b = $('od-mod-' + m); if (!b) return;
    b.addEventListener('click', function () {
      var msg = $('od-acik-msg');
      if (!db || !yonetici || m === mod) return;
      var zaman = window.firebase && window.firebase.firestore ? window.firebase.firestore.FieldValue.serverTimestamp() : new Date();
      db.collection('ayar').doc('odyodetect').set({ mod: m, acik: m === 'herkes', guncelleme: zaman }).then(function () {
        msg.textContent = ODM('kayit.' + m); msg.className = 'msg ok';
      }, function () { modDugmeleri(); msg.textContent = ODM('hata'); msg.className = 'msg err'; });
    });
  });
  modDugmeleri();

  /* ---------- arşiv katkısı (Aşama 7, 2026-12-05) ----------
     Ayarlar → "Odyo-DETECT arşivine katkı" (yalnızca bu cihaz, odybot:arsivKatki; varsayılan kapalı). Açıksa Odyo-DETECT'ten
     gelen vaka kaydedilince: temizlenmiş görsel + kayıttaki (onaylanmış) eşikler + okuma makbuzu sunucuya gider.
     Kimlik, notlar, tarih gitmez. KATKI_SURUMU sunucudakiyle aynı olmalı (metin değişirse ikisi birlikte artar). */
  var KATKI = 'odybot:arsivKatki', KATKI_SURUMU = 'k2';
  function katkiAcik() { try { return localStorage.getItem(KATKI) === '1'; } catch (e) { return false; } }
  $('ayar-arsiv-acik').checked = katkiAcik();
  $('ayar-arsiv-acik').addEventListener('change', function () {
    try { if (this.checked) localStorage.setItem(KATKI, '1'); else localStorage.removeItem(KATKI); } catch (e) {}
  });
  /* ---------- arşiv yedeği ve senkron (2026-12-05) ----------
     Odyo-DETECT'ten gelen her vaka kaydedilince temizlenmiş görsel + okuma makbuzu bu cihazda IndexedDB'de saklanır
     (odybot-arsiv/kayit, anahtar vaka kimliği; sunucuya kendiliğinden gitmez). Katkı açıksa hemen gönderilir; olmazsa
     Vakalarım → "Senkronize et" ile sonradan. Durumlar: bekliyor (gönderilmedi), tamam (arşivde), hata (son deneme
     başarısız, kod saklanır), silindi (arşivden silinmiş; yeniden ancak vaka sayfasındaki düğmeyle gönderilir).
     Vaka sonradan düzenlenirse (guncelleme > esikZaman) senkron eşikleri sunucuda günceller. */
  var ARSIV_DB = 'odybot-arsiv', arsivHarita = {}, senkronda = false;
  function adb() {
    return new Promise(function (ok, red) {
      if (!window.indexedDB) { red(new Error('IDB')); return; }
      var r = indexedDB.open(ARSIV_DB, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kayit', { keyPath: 'vaka' }); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { red(r.error); };
    });
  }
  function adbIs(yaz, fn) {
    return adb().then(function (d) {
      return new Promise(function (ok, red) {
        var t = d.transaction('kayit', yaz ? 'readwrite' : 'readonly'), s = t.objectStore('kayit'), sonuc;
        var q = fn(s); if (q) q.onsuccess = function () { sonuc = q.result; };
        t.oncomplete = function () { d.close(); ok(sonuc); }; t.onerror = t.onabort = function () { d.close(); red(t.error); };
      });
    });
  }
  function kayitAl(id) { return adbIs(false, function (s) { return s.get(id); }); }
  function kayitYaz(k) {
    arsivHarita[k.vaka] = { durum: k.durum, kod: k.kod || '', g: k.g, ez: k.esikZaman || 0, iz: k.esikIzi || '', kaynak: k.kaynak || 'yz' };
    return adbIs(true, function (s) { s.put(k); }).then(arsivBildir);
  }
  function kayitSil(id) { delete arsivHarita[id]; return adbIs(true, function (s) { s.delete(id); }); }
  function hepsiAl() { return adbIs(false, function (s) { return s.getAll(); }).then(function (l) { return l || []; }); }
  function arsivBildir() { try { window.dispatchEvent(new CustomEvent('odyo:arsiv')); } catch (e) {} }
  hepsiAl().then(function (l) {
    l.forEach(function (k) { arsivHarita[k.vaka] = { durum: k.durum, kod: k.kod || '', g: k.g, ez: k.esikZaman || 0, iz: k.esikIzi || '', kaynak: k.kaynak || 'yz' }; }); arsivBildir();
  }, function () {});
  function blobOzet(blob) {
    return blob.arrayBuffer().then(function (b) { return crypto.subtle.digest('SHA-256', b); }).then(function (h) {
      return Array.prototype.map.call(new Uint8Array(h), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }
  function noktaListesi(esik) {
    var noktalar = [];
    ['sag', 'sol'].forEach(function (k) { ['hava', 'kemik'].forEach(function (y) {
      var o = (esik && esik[k] && esik[k][y]) || {};
      Object.keys(o).forEach(function (f) { noktalar.push({ kulak: k, yol: y, frekans: +f, db: o[f].db, maskeli: !!o[f].maskeli, yanitYok: !!o[f].nr }); });
    }); });
    return noktalar;
  }
  // Arşivdeki eşiklerle vakadakiler aynı mı: yalnızca eşik değişince "arşivdeki hâli eski" (not, PDF eklemek saymaz)
  function esikIzi(esik) { return JSON.stringify(noktaListesi(esik)); }
  function guncelMi(d, vaka) {
    if (!vaka) return true;
    return d.iz ? d.iz === esikIzi(vaka.esik) : (d.ez || 0) >= (vaka.guncelleme || 0);
  }
  // Tek vakayı gönderir; kayıt durumunu günceller. Başarısızsa kodla reddeder.
  function kayitGonder(k, vaka) {
    var noktalar = noktaListesi(vaka.esik);
    if (!noktalar.length) return Promise.reject({ kod: 'ESIK' });
    return veriUrl(k.blob).then(function (url) {
      return sunucu(k.kaynak === 'elle' ? { islem: 'arsiv', kaynak: 'elle', gorsel: url, esikler: noktalar, onay: KATKI_SURUMU }
        : { islem: 'arsiv', gorsel: url, fis: k.fis, esikler: noktalar, onay: KATKI_SURUMU });
    }).then(function () {
      k.durum = 'tamam'; k.kod = ''; k.gonderim = Date.now(); k.esikZaman = vaka.guncelleme || Date.now(); k.esikIzi = esikIzi(vaka.esik);
      return kayitYaz(k);
    }, function (e) {
      k.durum = k.durum === 'tamam' ? 'tamam' : 'hata'; k.kod = (e && e.kod) || 'AG';
      if (k.durum === 'tamam') { k.esikZaman = 0; k.esikIzi = ''; }   // arşivde ama güncel değil: sonraki senkron yeniden dener
      return kayitYaz(k).then(function () { throw e; });
    });
  }
  // Odyo-DETECT taslağı kaydedilince (vakalarim.js → taslakGeri)
  function taslakKaydedildi(blob, fis, model, vaka) {
    if (!blob || !fis) return;
    blobOzet(blob).then(function (g) {
      var k = { vaka: vaka.id, blob: blob, fis: fis, g: g, model: model || '', durum: 'bekliyor', kod: '', gonderim: 0, esikZaman: 0, olusturma: Date.now() };
      return kayitYaz(k).then(function () {
        if (!katkiAcik()) return;
        return kayitGonder(k, vaka).then(function () {
          if (U.bildirim) setTimeout(function () { U.bildirim(m('arsivGitti')); }, 4200);   // "Vaka kaydedildi" bildiriminden sonra
        }, function (e) {
          if (U.bildirim) setTimeout(function () { U.bildirim(m('arsivHata') + ' ' + hataAciklama(e && e.kod), 'hata'); }, 4200);
        });
      });
    }).catch(function () { if (U.bildirim) setTimeout(function () { U.bildirim(m('arsivYerelHata'), 'hata'); }, 4200); });
  }
  function hataAciklama(kod) {
    var el = KOK.querySelector('[data-k="od.m.ae.' + kod + '"]') || KOK.querySelector('[data-k="od.m.e.' + kod + '"]');
    return (el ? el.textContent : m('ae.DIGER')) + (kod ? ' (' + kod + ')' : '');
  }
  function vakalariAl() { return window.VakaDeposu ? window.VakaDeposu.hepsi() : Promise.resolve([]); }
  // Senkronize et: sunucudaki listeyle karşılaştır, eksik/eski olanları gönder. Sonuç: { gonderilen, guncel, hata, silindi }
  function senkron() {
    if (senkronda) return Promise.reject({ kod: 'MESGUL' });
    if (!katkiAcik()) return Promise.reject({ kod: 'KATKI_KAPALI' });
    senkronda = true; arsivBildir();
    var sonuc = { gonderilen: 0, guncel: 0, hata: 0, silindi: 0, sonKod: '' };
    return Promise.all([sunucu({ islem: 'arsivim' }), hepsiAl(), vakalariAl()]).then(function (r) {
      var sunucuda = {}, eksik = {};   // eksik: kaydı var, görsel dosyası depoda yok (2026-12-05) → görsel cihazdaysa yeniden gönderilir
      (r[0].kayitlar || []).forEach(function (x) { if (x.g) { sunucuda[x.g] = true; if (x.eksik) eksik[x.g] = true; } });
      var vakalar = {}; r[2].forEach(function (v) { vakalar[v.id] = v; });
      var sira = Promise.resolve();
      r[1].forEach(function (k) {
        var v = vakalar[k.vaka];
        if (!v) { sira = sira.then(function () { return kayitSil(k.vaka); }); return; }   // vaka silinmiş: cihazdaki görsel de silinir (arşivdeki kalır)
        if (k.durum === 'silindi') { sonuc.silindi++; return; }
        if (sunucuda[k.g] && k.durum === 'tamam' && guncelMi({ iz: k.esikIzi, ez: k.esikZaman }, v) && !(eksik[k.g] && k.blob)) { sonuc.guncel++; return; }
        if (!sunucuda[k.g] && k.durum === 'tamam') {   // arşivden (başka cihazda ya da Arşivim'de) silinmiş: kendiliğinden geri yüklenmez
          sonuc.silindi++; k.durum = 'silindi'; sira = sira.then(function () { return kayitYaz(k); }); return;
        }
        sira = sira.then(function () {
          var hazir = k.blob ? Promise.resolve() :   // başka cihazdan eşitlenmiş: görsel arşivden
            fotoGorsel(k.vaka).then(function (b) { if (!b) throw { kod: 'YOK' }; k.blob = b; });
          return hazir.then(function () { return kayitGonder(k, v); })
            .then(function () { sonuc.gonderilen++; }, function (e) { sonuc.hata++; sonuc.sonKod = (e && e.kod) || ''; });
        });
      });
      return sira.then(function () { return sonuc; });
    }).then(function (s) { senkronda = false; arsivBildir(); return s; }, function (e) { senkronda = false; arsivBildir(); throw e; });
  }
  // Vaka sayfasındaki "Arşive yedekle": silinmiş ya da hatalı kaydı yeniden gönderir.
  function tekYedekle(id) {
    if (!katkiAcik()) return Promise.reject({ kod: 'KATKI_KAPALI' });
    return Promise.all([kayitAl(id), vakalariAl()]).then(function (r) {
      var k = r[0], v = r[1].filter(function (x) { return x.id === id; })[0];
      if (!k || !v) throw { kod: 'YOK' };
      if (k.durum === 'silindi') k.durum = 'bekliyor';
      return kayitGonder(k, v);
    });
  }
  // Arşivim'de silinen kayıt bu cihazdaki vakaysa durumu "silindi" olur.
  function arsivdenSilindi(g) {
    hepsiAl().then(function (l) { l.forEach(function (k) { if (k.g === g) { k.durum = 'silindi'; k.kod = ''; kayitYaz(k); } }); }, function () {});
  }
  // Vakalarım için: { durum, metin, aciklama } ya da null (Odyo-DETECT'ten gelmeyen vaka)
  function arsivDurum(id, vaka) {
    var d = arsivHarita[id]; if (!d) return null;
    if (d.durum === 'tamam' && !guncelMi(d, vaka)) return { durum: 'bekliyor', metin: m('as.degisti'), aciklama: m('as.degistiNot'), kaynak: d.kaynak };
    var tur = d.durum === 'tamam' ? 'tamam' : d.durum === 'silindi' ? 'silindi' : 'bekliyor';
    var not = d.durum === 'hata' ? hataAciklama(d.kod) : tur === 'bekliyor' && !katkiAcik() ? m('as.katkiKapaliNot') : m('as.' + tur + 'Not');
    return { durum: tur, metin: m('as.' + tur), aciklama: not, kaynak: d.kaynak };
  }

  /* ---------- elle girilen vakaya odyogram fotoğrafı (#odyodetect/foto/<vaka>, 2026-12-05) ----------
     Aynı 1–4. adımlar (kırp, kişisel bilgileri temizle, onay); sonra yapay zekâya gönderilmez, görsel vakaya eklenir
     (cihazda, odybot-arsiv). Vakada uygulamanın odyogramı esas; fotoğraf yalnızca teyit içindir. Katkı açıksa arşive
     kaynak "elle" olarak gider (sunucu: makbuz yok, günlük sınır). Odyo-DETECT okumasından gelen vakanın fotoğrafı değiştirilmez. */
  var fotoVaka = null, onayMetni = $('od-onay-dev').textContent;
  function fotoKipBul() { var e = /^#odyodetect\/foto\/([\w-]{1,64})$/.exec(location.hash); return e ? e[1] : null; }
  function fotoKip() {
    var fv = fotoKipBul();
    if (fv !== fotoVaka) { fotoVaka = fv; if (location.hash.indexOf('#odyodetect') === 0) sifirla(); }
    $('od-foto-not').hidden = !fotoVaka;
    KOK.querySelector('.od-arsivim-bag').hidden = !!fotoVaka;
    $('od-onay-dev').textContent = fotoVaka ? m('fotoEkle') : onayMetni;
    if (!arsivimAcik) KOK.querySelector('[data-k="od.baslik"]').textContent = fotoVaka ? m('fotoBaslik') : 'Odyo-DETECT';
  }
  function fotoKaydet(vid, blob) {
    $('od-onay-dev').disabled = true;
    Promise.all([blobOzet(blob), kayitAl(vid), vakalariAl()]).then(function (r) {
      var v = r[2].filter(function (x) { return x.id === vid; })[0], eski = r[1];
      if (!v) throw { kod: 'YOK_VAKA' };
      if (eski && eski.fis) throw { kod: 'YZ' };
      var k = { vaka: vid, blob: blob, fis: '', kaynak: 'elle', g: r[0], model: 'elle', durum: 'bekliyor', kod: '', gonderim: 0, esikZaman: 0, olusturma: Date.now() };
      return kayitYaz(k).then(function () {
        if (eski && eski.durum === 'tamam' && eski.g !== k.g) sunucu({ islem: 'arsivSil', g: eski.g }).catch(function () {});   // eski fotoğraf arşivden kalkar
        location.hash = '#vakalarim/v/' + encodeURIComponent(vid);
        if (U.bildirim) U.bildirim(m('fotoEklendi'));
        if (!katkiAcik()) return;
        kayitGonder(k, v).then(function () {
          if (U.bildirim) setTimeout(function () { U.bildirim(m('arsivGitti')); }, 4200);
        }, function (e) { if (U.bildirim) setTimeout(function () { U.bildirim(m('arsivHata') + ' ' + hataAciklama(e && e.kod), 'hata'); }, 4200); });
      });
    }).catch(function (e) { $('od-onay-dev').disabled = !$('od-onay').checked; hata(hataAciklama(e && e.kod)); });
  }
  // Fotoğraf: cihazda yoksa (hesapla eşitlenip başka cihazdan gelen vaka) arşivden indirilir ve cihaza yazılır.
  var arsivListeSoz = null;
  function fotoGorsel(id) {
    return kayitAl(id).then(function (k) {
      if (!k) return null;
      if (k.blob) return k.blob;
      if (!k.g) return null;
      if (!arsivListeSoz) { arsivListeSoz = sunucu({ islem: 'arsivim' }); setTimeout(function () { arsivListeSoz = null; }, 30 * 60 * 1000); }
      return arsivListeSoz.then(function (j) {
        var x = (j.kayitlar || []).filter(function (a) { return a.g === k.g; })[0];
        if (!x || !x.gorsel) return null;
        return fetch(x.gorsel).then(function (y) { if (!y.ok) throw 0; return y.blob(); }).then(function (b) { k.blob = b; kayitYaz(k); return b; });
      });
    }).catch(function () { arsivListeSoz = null; return null; });
  }
  // Yerel JSON yedek (vakalarim.js): vakaların odyogram fotoğrafları ve arşiv bağı. { vakaId: { veri, g, kaynak, fis, durum, esikZaman } }
  function yedekAl(vakaIdler) {
    return hepsiAl().then(function (l) {
      var out = {}, is = [];
      l.forEach(function (k) {
        if (vakaIdler.indexOf(k.vaka) === -1 || !k.blob) return;
        is.push(veriUrl(k.blob).then(function (u) {
          out[k.vaka] = { veri: u, g: k.g, kaynak: k.kaynak === 'elle' ? 'elle' : 'yz', fis: k.fis || '', durum: k.durum, esikZaman: k.esikZaman || 0, esikIzi: k.esikIzi || '' };
        }));
      });
      return Promise.all(is).then(function () { return out; });
    }).catch(function () { return {}; });
  }
  function yedekGecerli(m) {
    if (m == null) return {};
    if (typeof m !== 'object' || Array.isArray(m)) throw new Error('odyogram fotoğrafları okunamadı');
    Object.keys(m).forEach(function (id) {
      var x = m[id];
      if (!/^[\w-]{1,64}$/.test(id) || !x || typeof x.veri !== 'string' || !/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(x.veri) || x.veri.length > 3000000 ||
        !/^[0-9a-f]{64}$/.test(x.g || '') || typeof x.fis !== 'string' || x.fis.length > 50000 || ['bekliyor', 'tamam', 'hata', 'silindi'].indexOf(x.durum) === -1)
        throw new Error('bir odyogram fotoğrafı okunamadı');
    });
    return m;
  }
  function dataUrlBlob(u) {
    var b = atob(u.slice(u.indexOf(',') + 1)), a = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return new Blob([a], { type: 'image/jpeg' });
  }
  // Geri yükleme: cihazda bu vakanın kaydı yoksa yazılır (varsa dokunulmaz).
  function yedekYukle(m) {
    var is = Promise.resolve();
    Object.keys(m || {}).forEach(function (id) {
      is = is.then(function () { return kayitAl(id); }).then(function (k) {
        if (k && k.blob) return;
        return Promise.resolve(dataUrlBlob(m[id].veri)).then(function (b) {   // fetch(data:) CSP'ye takılır
          var x = m[id];
          return kayitYaz({ vaka: id, blob: b, fis: x.fis, g: x.g, kaynak: x.kaynak === 'elle' ? 'elle' : 'yz', model: x.kaynak === 'elle' ? 'elle' : '',
            durum: x.durum === 'hata' ? 'bekliyor' : x.durum, kod: '', gonderim: 0, esikZaman: x.esikZaman || 0,
            esikIzi: typeof x.esikIzi === 'string' && x.esikIzi.length < 20000 ? x.esikIzi : '', olusturma: Date.now() });
        });
      });
    });
    return is;
  }
  // Hesapla eşitleme (vaka-esitle.js): vakanın arşiv bağı yedekte taşınır; başka cihazda bağ (görselsiz) yeniden kurulur.
  function arsivBilgi(id) { var d = arsivHarita[id]; return d && d.durum === 'tamam' ? { g: d.g, kaynak: d.kaynak, iz: d.iz } : null; }
  function arsivUzaktan(id, b, vaka) {
    if (arsivHarita[id] || !b || !/^[0-9a-f]{64}$/.test(b.g || '')) return Promise.resolve();
    return kayitYaz({ vaka: id, blob: null, fis: '', g: b.g, kaynak: b.kaynak === 'elle' ? 'elle' : 'yz', model: '', durum: 'tamam', kod: '',
      gonderim: Date.now(), esikZaman: (vaka && vaka.guncelleme) || Date.now(), esikIzi: b.iz || '', olusturma: Date.now() }).catch(function () {});
  }
  window.addEventListener('hashchange', fotoKip);

  /* ---------- Arşivim (#odyodetect/arsiv, 2026-12-05): kullanıcının kendi arşiv kayıtları (yedek) ----------
     Sunucu yalnızca isteği yapan üyenin kayıtlarını döndürür. Görseller 1 saatlik imzalı adresten fetch ile blob olarak
     alınır (CSP img-src'ye yeni adres gerekmez). Geri yükleme: kayıttaki eşikler yeni vaka formuna (arşive yeniden gitmez). */
  var arsivimAcik = false, arsivimNo = 0, arsivimUrl = [];
  function sunucu(govde) {
    var kul = null; try { kul = window.firebase.auth().currentUser; } catch (e) {}
    if (!kul) return Promise.reject({ kod: 'GIRIS_YOK' });
    return kul.getIdToken().then(function (t) {
      return fetch(OKUMA_ADRESI, { method: 'POST', headers: { 'Authorization': 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify(govde) });
    }).then(function (y) {
      return y.json().catch(function () { return {}; }).then(function (j) { if (!y.ok) throw { kod: j.hata || 'DIGER' }; return j; });
    });
  }
  function arsivimTemizle() { arsivimUrl.forEach(function (u) { URL.revokeObjectURL(u); }); arsivimUrl = []; $('od-arsivim-liste').textContent = ''; }
  function arsivimKip(ac) {
    if (ac === arsivimAcik) return;
    arsivimAcik = ac;
    $('od-arsivim').hidden = !ac;
    KOK.querySelector('.od-adimlar').hidden = ac;
    if (ac) { ['od-a1', 'od-a2', 'od-a3', 'od-a4', 'od-a5'].forEach(function (id) { $(id).hidden = true; }); arsivimYukle(); }
    else { arsivimTemizle(); arsivimNo++; sifirla(); }
    KOK.querySelector('[data-k="od.baslik"]').textContent = ac ? m('ayBaslik') : 'Odyo-DETECT';
  }
  function arsivimYukle() {
    var no = ++arsivimNo; arsivimTemizle();
    $('od-arsivim-giris').hidden = true;
    var d = $('od-arsivim-durum'); d.classList.remove('od-uyari'); d.textContent = m('ayYukleniyor');
    sunucu({ islem: 'arsivim' }).then(function (j) {
      if (no !== arsivimNo) return;
      var l = j.kayitlar || [];
      d.textContent = l.length ? m('aySayi').replace('{n}', l.length) : m('ayBos');
      l.forEach(function (k) { $('od-arsivim-liste').appendChild(arsivKart(k)); });
    }, function (e) {
      if (no !== arsivimNo) return;
      d.classList.add('od-uyari');
      if (e && (e.kod === 'GIRIS_YOK' || e.kod === 'GIRIS')) { d.textContent = m('ayGiris'); $('od-arsivim-giris').hidden = false; }
      else d.textContent = m('ayHata');
    });
  }
  function esikNesnesi(noktalar) {
    var esik = { sag: { hava: {}, kemik: {} }, sol: { hava: {}, kemik: {} } };
    (noktalar || []).forEach(function (n) {
      var e = { db: n.db }; if (n.maskeli) e.maskeli = true; if (n.yanitYok) e.nr = true;
      if (esik[n.kulak] && esik[n.kulak][n.yol]) esik[n.kulak][n.yol][String(n.frekans)] = e;
    });
    return esik;
  }
  function tarihYaz(k) {
    if (k.eklenme) { var t = new Date(k.eklenme); if (!isNaN(t)) return t.toLocaleDateString('tr-TR'); }
    return k.ay || '';
  }
  function arsivKart(k) {
    var kart = document.createElement('div'); kart.className = 'card od-ak';
    var gor = document.createElement('div'); gor.className = 'od-ak-gorsel';
    var img = document.createElement('img'); img.alt = ''; gor.appendChild(img);
    if (k.gorsel) fetch(k.gorsel).then(function (y) { if (!y.ok) throw 0; return y.blob(); }).then(function (b) {
      var u = URL.createObjectURL(b); arsivimUrl.push(u); img.src = u;
    }).catch(function () { gor.classList.add('od-ak-yok'); });
    var esik = esikNesnesi(k.esikler);
    var bilgi = document.createElement('div'); bilgi.className = 'od-ak-bilgi';
    var bas = document.createElement('b'); bas.textContent = tarihYaz(k); bilgi.appendChild(bas);
    var alt = document.createElement('small'); alt.textContent = (k.esikler || []).length + ' nokta · ' + (k.model || ''); bilgi.appendChild(alt);
    if (window.OdyoVaka && window.OdyoVaka.kucukGrafik) { try { bilgi.appendChild(window.OdyoVaka.kucukGrafik({ esik: esik })); } catch (e) {} }
    var dug = document.createElement('div'); dug.className = 'admin-bar od-alt';
    var geri = document.createElement('button'); geri.type = 'button'; geri.className = 'btn primary'; geri.textContent = m('ayGeriYukle');
    geri.addEventListener('click', function () {
      if (!window.OdyoVakalar || !window.OdyoVakalar.taslakAc) return;
      var taslak = { esik: esik, baslik: m('ayTaslakBaslik'), notlar: m('ayTaslakNot').replace('{model}', k.model || 'yapay zekâ').replace('{tarih}', tarihYaz(k)) };
      window.addEventListener('hashchange', function bir() { window.removeEventListener('hashchange', bir); setTimeout(function () { window.OdyoVakalar.taslakAc(taslak); }, 0); });
      location.hash = '#vakalarim';
    });
    var sil = document.createElement('button'); sil.type = 'button'; sil.className = 'btn uye-sil'; sil.textContent = m('aySil');
    var onay = false;
    sil.addEventListener('click', function () {
      if (!onay) { onay = true; sil.textContent = m('aySilOnay'); setTimeout(function () { onay = false; sil.textContent = m('aySil'); }, 4000); return; }
      sil.disabled = true;
      sunucu({ islem: 'arsivSil', id: k.id }).then(function () {
        kart.remove(); if (U.bildirim) U.bildirim(m('aySilindi')); if (k.g) arsivdenSilindi(k.g);
        var kalan = $('od-arsivim-liste').children.length;
        $('od-arsivim-durum').textContent = kalan ? m('aySayi').replace('{n}', kalan) : m('ayBos');
      }, function () { sil.disabled = false; if (U.bildirim) U.bildirim(m('aySilHata'), 'hata'); });
    });
    dug.appendChild(geri); dug.appendChild(sil);
    kart.appendChild(gor); kart.appendChild(bilgi); kart.appendChild(dug);
    return kart;
  }
  // Hesap silinirken (uye.js): arşiv kayıtları bağışlanır (sahipsiz, anonim) ya da silinir. Girişli değilse yapılacak bir şey yok.
  function hesapSil(bagis) {
    return sunucu({ islem: 'hesapSil', bagis: !!bagis }).catch(function (e) { if (e && e.kod === 'GIRIS_YOK') return null; throw e; });
  }

  // Testler için: bu dosyanın iç durumu dışarı açılmaz; yalnızca sıfırlama ve aç/kapa durumu.
  window.OdyoDetect = { sifirla: sifirla, acik: function () { return mod === 'herkes'; }, mod: function () { return mod; }, hesapSil: hesapSil, sunucu: sunucu,
    arsiv: { durum: arsivDurum, senkron: senkron, yedekle: tekYedekle, mesgul: function () { return senkronda; }, hata: hataAciklama, metin: m,
      gorsel: fotoGorsel, izinli: function () { return izinli(); }, bilgi: arsivBilgi, uzaktan: arsivUzaktan,
      yedekAl: yedekAl, yedekGecerli: yedekGecerli, yedekYukle: yedekYukle } };
  fotoKip();
  gorunurluk();
  adimGoster(1);
})();
