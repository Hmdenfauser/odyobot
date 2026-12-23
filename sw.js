/* OdyoBOT servis çalışanı (service worker): uygulama dosyalarını cihaza kaydeder, internetsiz açılmayı sağlar.

   Yeni sürüm yayınlarken:
   - Bu listeye yeni dosya eklendiyse ya da bir dosya silindiyse ASSETS'i güncelle.
   - VERSION'ı bir artır (ör. v2). Böylece eski önbellek silinir.
   2026-12-08 (hızlı açılış): sayfa, css, js ve manifest ÖNCE CİHAZDAKİ KOPYADAN gelir (internet beklenmez). Hepsi aynı
   VERSION önbelleğinde birlikte kurulduğu için sayfa ile kod karışmaz. Yeni sürüm: tarayıcı sw.js'i her açılışta kontrol eder,
   VERSION değiştiyse yeni dosyaları arka planda indirir, etkinleşince sayfa "Yeni sürüm hazır" der (app.js); bir sonraki
   açılışta yeni sürüm gelir. Önceki yol (önce internet) yedek etiketi yedek-yayin-v74'te.
   Görseller, simgeler ve yazı tipleri önbellekten gelir, arka planda tazelenir.

   Firebase (Firestore/giriş) istekleri başka adrese gittiği için buraya karışmaz; onların internetsiz kopyasını
   Firestore'un kendi önbelleği tutar. Vaka kayıtları (Vakalarım) zaten yalnızca cihazın yerel deposundadır. */
var VERSION = 'odyobot-v90';
// Bulut önizlemesinde aynı sürüm numarasıyla farklı taslaklar sunulur.
var onizleme = self.location.hostname.endsWith('.preview.chatgpt.site');
var ASSETS = [
  './',
  './index.html',      // tanıtım sayfası (2026-12-03)
  './tanitim.css', './tanitim.js', './tanitim-yonlen.js',
  './uygulama.html',   // uygulamanın kendisi (önceden index.html)
  './styles.css',
  './gorunum.js',
  './app.js',
  './raf.js',
  './akis.js',
  './sozluk-veri.js',
  './sozluk.js', './uye.js', './moderasyon.js', './forum.js', './zil.js', './yonetim.js', './yasal.js',
  './xox.js',
  './odyo-hesap.js',
  './vaka-testler.js', './vakalarim.js',
  './odyodetect-kural.js', './odyodetect.js', './vaka-esitle.js',   // Odyo-DETECT (2026-12-04). vendor/pdfjs ve vendor/tesseract (~16 MB) listede yok: ilk kullanımda iner, sonra önbellekten gelir
  './cikti.js',
  './maskeleme-kural.js', './refleks-kural.js',
  './odybot.js',
  './gelir-ayar.js',
  './gelir.js',
  './goruntuleyici.js',
  './gorsel3d/gorsel3d-veri.js',
  './gorsel3d/gorsel3d.js',
  './gorsel3d/gorsel3d.css',
  './gorsel3d/periferik.json',
  './seslab/seslab-veri.js',
  './seslab/ipucu.js',
  './korti/korti.js',
  './korti/korti-veri.js',
  './korti/korti.css',
  './korti/denge3d.js',
  './korti/denge3d-veri.js',
  './korti/ampulla3d.js',
  './korti/ampulla3d-veri.js',
  './seslab/denge.js',
  './seslab/dagilma.js',
  './seslab/kupula.js',
  './seslab/duyum.js',
  './seslab/olcer.js',
  './seslab/gelisim.js',
  './seslab/vestib.js',
  './seslab/kendi.js',
  './seslab/sanal.js',
  './seslab/kabin.js',
  './seslab/abr.js',
  './seslab/timpan.js',
  './seslab/seslab.js',
  './seslab/seslab.css',
  './klinik-cihaz.js', './klinik-cizim.js',
  './alistirma/alistirma-veri.js',
  './alistirma/alistirma-hesap.js',
  './alistirma/alistirma.js',   // Konuşma odyometrisi ve ayrı diyapazon testleri
  './alistirma/hesaplayicilar.js',
  './alistirma/alistirma.css',
  './manevra/manevra-veri.js', './manevra/manevra-hesap.js', './manevra/manevra.js', './manevra/manevra.css',
  './firebase-config.js',
  './manifest.webmanifest',
  './vendor/firebase/firebase-app-compat.js',
  './vendor/firebase/firebase-auth-compat.js',
  './vendor/firebase/firebase-firestore-compat.js',
  './fonts/bricolage-latin.woff2',
  './fonts/bricolage-latin-ext.woff2',
  './fonts/plexsans-latin.woff2',
  './fonts/plexsans-latin-ext.woff2',
  './fonts/plexmono-latin-400.woff2',
  './fonts/plexmono-latin-500.woff2',
  './fonts/plexmono-latin-ext-400.woff2',
  './fonts/plexmono-latin-ext-500.woff2',
  './icons/icon-saydam-192.png',
  './icons/favicon-32.png',
  './icons/favicon-192.png',
  './icons/icon-saydam-512.png',
  './icons/apple-touch-icon.png',
  './icons/icon-maskable-512.png',
  './icons/logo.png',
  './icons/odyobot-logo-seffaf.png',
  './images/devices/kulak-ici-karsilastirma.jpg',
  './images/devices/bte-2.jpg',
  './images/devices/ric.jpg',
  './images/devices/ite-tam.jpg',
  './images/devices/ite-yarim.jpg',
  './images/devices/itc.jpg',
  './images/devices/cic.jpg',
  './images/devices/iic.jpg',
  './images/devices/cros-bicros.jpg',
  './images/devices/kemik-bant-2.jpg',
  './images/devices/kemik-yapiskan.jpg',
  './images/devices/ki-2.jpg',
  './images/devices/ki-elektrot-2.jpg',
  './images/devices/eas-2.jpg',
  './images/devices/baha-perkutan-2.jpg',
  './images/devices/transkutan-pasif-2.jpg',
  './images/devices/transkutan-aktif.jpg',
  './images/devices/orta-kulak-yarim-2.jpg',
  './images/devices/orta-kulak-tam-2.jpg',
  './images/devices/abi-yuzey.jpg',
  './images/devices/abi-penetran-2.jpg'
];

self.addEventListener('install', function (e) {
  if (onizleme) {
    e.waitUntil(self.skipWaiting());
    return;
  }
  // cache: 'reload' → tarayıcının kendi kısa süreli önbelleğini atla, dosyaları sunucudan taze al.
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return c.addAll(ASSETS.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  if (onizleme) {
    // Eski çalışan ilk açılışta kayıtlı HTML döndürmüş olabilir.
    e.waitUntil(self.clients.claim().then(function () {
      return self.clients.matchAll({type:'window'});
    }).then(function (sayfalar) {
      sayfalar.forEach(function (sayfa) {
        var u = new URL(sayfa.url);
        if (u.searchParams.get('onizleme') !== 'diyapazon88' || !sayfa.focused) return;
        u.searchParams.set('onizleme','diyapazon88-guncel');
        u.hash = 'vakalarim/yeni';
        sayfa.navigate(u.href).catch(function () {});
      });
    }));
    return;
  }
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// Ayarlar → Uygulama sürümü: sayfa bu servis çalışanının sürümünü sorar (2026-12-09).
self.addEventListener('message', function (e) {
  if (e.data && e.data.tip === 'surum' && e.ports && e.ports[0]) e.ports[0].postMessage({ surum: VERSION });
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // sw.js hiç önbelleğe alınmaz: "En son sürüm" bilgisi her zaman internetten okunur.
  if (/\/sw\.js$/.test(new URL(req.url).pathname)) return;

  if (onizleme) {
    e.respondWith(fetch(req, {cache:'no-store'}));
    return;
  }

  // Sayfanın kendisi: önce internet (güncel sürüm), yoksa kayıtlı kopya.
  // 2026-12-03: kök (/) ve index.html tanıtım sayfası, uygulama uygulama.html. Her biri kendi adıyla saklanır;
  // bilinmeyen bir sayfa internetsizken uygulamayı açar.
  if (req.mode === 'navigate') {
    var sayfa = /\/uygulama(\.html)?$/.test(new URL(req.url).pathname) ? './uygulama.html' : './index.html';
    e.respondWith(caches.open(VERSION).then(function (c) {
      return c.match(sayfa).then(function (kayitli) {
        if (kayitli) return kayitli;   // hızlı açılış: önce cihazdaki kopya (aynı sürümün kodlarıyla birlikte kuruldu)
        return fetch(req).then(function (res) {
          if (res.ok && !res.redirected) c.put(sayfa, res.clone());
          return res;
        }).catch(function () { return c.match('./uygulama.html'); });
      });
    }));
    return;
  }

  // Kod ve görünüm dosyaları (css, js, manifest): önce bu sürümün önbelleği (sayfayla birlikte kuruldu, sürüm karışmaz);
  // önbellekte yoksa internetten alınıp kaydedilir. (vendor/ büyük ve sabit; aşağıdaki genel kuralla önbellekten gelir.)
  var path = new URL(req.url).pathname;
  if (/\.(css|js|webmanifest)$/.test(path) && path.indexOf('/vendor/') === -1) {
    e.respondWith(caches.open(VERSION).then(function (c) {
      return c.match(req, { ignoreSearch: true }).then(function (kayitli) {
        return kayitli || fetch(req).then(function (res) { if (res.ok) c.put(req, res.clone()); return res; });
      });
    }));
    return;
  }

  // 3D model verisi (gorsel3d/*.bin, ~4 MB): ASSETS'te yok, kurulumda indirilmez. İlk istekte internetten alınıp
  // kaydedilir, sonra hep kayıtlı kopyadan gelir; arka planda yeniden indirilmez (veri harcamasın diye).
  // VERSION artınca eski önbellek (bu dosya dahil) silinir, yeni sürümde model bir kez yeniden indirilir.
  if (/\/gorsel3d\/[^/]+\.bin$/.test(path)) {
    e.respondWith(caches.open(VERSION).then(function (c) {
      return c.match(req).then(function (cached) {
        return cached || fetch(req).then(function (res) {
          if (res.status === 200) c.put(req, res.clone());
          return res;
        });
      });
    }));
    return;
  }

  // Diğer dosyalar (görseller, simgeler, yazı tipleri, vendor): önce kayıtlı kopya (hızlı açılış), arka planda tazele.
  e.respondWith(caches.open(VERSION).then(function (c) {
    return c.match(req).then(function (cached) {
      var net = fetch(req).then(function (res) {
        if (res.ok) c.put(req, res.clone());
        return res;
      }).catch(function () { return cached; });
      return cached || net;
    });
  }));
});
