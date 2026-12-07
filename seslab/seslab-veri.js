/* SesLab (Ses laboratuvarı) içerik verisi: sahneler, frekanslar, arayüz yazıları.
   Her metin varsayılandır; yönetici uygulama içinden değiştirir (app.js: sl.sahne.<id>, sl.metin).
   Yapı adları ve açıklamaları 3D sayfasıyla ortaktır (gorsel3d/gorsel3d-veri.js, g3d.yapi.<id>).
   Klinik metinler taslaktır; proje sahibi kendi kaynağıyla doğrulayacak. 
   2026-11-22 denetimi: işitme sahneleri İşitme ve Denge Sistemleri-2 (sl. 38–58; kepçe, konka ve kanal kazancı), denge sahneleri
   Vestibüler Sistem ve Hastalıkları 3. ders BPPV (sl. 14–30) ve Vestibüler Sistemin Değerlendirilmesi 3. ders (Dix-Hallpike, Epley)
   ile karşılaştırıldı; ders notunda olmayan ayrıntılar aşağıdaki kaynak listesindeki makalelere dayanır.
   */
window.SESLAB_VERI = {
  // gorunum: sahne seçilince kamera ('on' = önden; 'eksen' = kemikçik dönme ekseni boyunca)
  // enerji: enerji dönüşümü şeridinde vurgulanan aşamalar (1 akustik, 2 mekanik, 3 hidrolik, 4 elektriksel)
  // 'pinna' = kulak kepçesi (modelde 11 parça, burada tek yapı)
  sahneler: [
    { id: 'yol', ad: 'Ses yolculuğu',
      aciklama: 'Kulak kepçesi sesi toplar. Ses dalgası dış kulak yolunda ilerler ve timpanik membranı titreştirir. Titreşim malleus, inkus ve stapes ile oval pencereye taşınır. Stapes tabanı perilenfi iter; koklea içinde bazalden apekse doğru ilerleyen bir dalga oluşur.',
      yapilar: ['pinna', 'eac', 'tm', 'mal', 'inc', 'sta', 'sm', 'n8'], yari: ['sv', 'st', 'vest'], cerceve: ['pinna', 'eac', 'tm', 'mal', 'inc', 'sta', 'sv', 'st', 'vest'], gorunum: 'on', enerji: [1, 2, 3, 4] },
    { id: 'dis', ad: 'Dış kulak',
      aciklama: 'Kulak kepçesi sesi toplar ve dış kulak yoluna yönlendirir. Konka yaklaşık 4–5 kHz’de (ortalama 4700 Hz’de rezonansa girer) yaklaşık 10 dB, dış kulak yolu ise yetişkinde en çok 3500–4000 Hz’de sesi güçlendirir. Ses dalgası kanal boyunca ilerleyip timpanik membrana çarpar ve onu titreştirir.',
      yapilar: ['pinna', 'eac', 'tm'], cerceve: ['pinna', 'eac', 'tm'], gorunum: 'on', enerji: [1, 2] },
    { id: 'orta', ad: 'Orta kulak',
      aciklama: 'Timpanik membran içe itilince malleus sapı (manubrium) onunla birlikte içe gider. Malleus ve inkus, malleus–inkus ekleminden geçen eksen etrafında döner; inkus malleusu çok az geriden izler. İnkusun uzun kolu stapesi oval pencereye (fenestra vestibuli) doğru iter. Dönme ekseni modelden yaklaşık olarak hesaplandı.',
      yapilar: ['tm', 'mal', 'inc', 'sta'], yari: ['vest'], cerceve: ['tm', 'mal', 'inc', 'sta'], gorunum: 'eksen', enerji: [2, 3] },
    { id: 'koklea', ad: 'Koklea',
      aciklama: 'Oval pencerede (fenestra vestibuli) stapes tabanının mekanik titreşimi perilenfe geçer ve sıvı dalgasına dönüşür. Bu dalga koklear kanalda bazalden apekse doğru ilerler (yürüyen dalga) ve frekansa özgü bir yerde en büyük olur: yüksek frekanslar bazalde, alçak frekanslar apekste (tonotopi). Dalganın en büyük olduğu yerde Corti organındaki tüy hücrelerinin tüycükleri eğilir ve hareket elektriksel sinyale dönüşür (mekanoelektriksel dönüşüm). Sinyal VIII. kranial sinirle beyne gider. Modelde baziler membran ve tüy hücreleri olmadığı için dalga skala media üzerinde renkle gösteriliyor.',
      yapilar: ['sm', 'sta', 'n8'], yari: ['sv', 'st', 'vest'], cerceve: ['sv', 'st', 'sm', 'vest'], gorunum: 'on', enerji: [3, 4] }
  ],
  // Bu sayfaya özgü yapılar (yönetici düzenler: sl.yapi.<id>); diğer yapıların adları 3D sayfasıyla ortak.
  yapilar: {
    utrikulus: { ad: 'Utrikulus (makula)', aciklama: 'Otolit organı. Makulası baş dikken yaklaşık yataydır; başın eğilmesini ve öne-arkaya, yana doğrusal hızlanmayı algılar. Otolit kristalleri genellikle buradan kopar. Modelde ayrı parça değildir; yeri ve büyüklüğü yaklaşık çizildi.' },
    sakkulus: { ad: 'Sakkulus (makula)', aciklama: 'Otolit organı. Makulası baş dikken yaklaşık dikeydir; yukarı-aşağı doğrusal hızlanmayı ve yerçekimini algılar. Modelde ayrı parça değildir; yeri ve büyüklüğü yaklaşık çizildi.' },
    pinna: { ad: 'Kulak kepçesi', aciklama: 'Aurikula. Sesi toplayıp dış kulak yoluna yönlendirir ve bazı frekansları biraz güçlendirir (kepçenin kendi kazancı 4 kHz’de yaklaşık 3 dB). İşitmeye en büyük katkısı sesin yerini belirlemektir: ön-arka, iki yan ve yukarı-aşağı yönlerde üç boyutlu yön tayinine yardım eder.' }
  },
  /* Denge kipi. poz (derece): govde = gövdenin yatması (−90 sırtüstü, −110 sırtüstü + baş 20° sarkık),
     donus = başın sağa (+) / sola (−) dönüşü, egim = çene göğse (+), yan = başın sağ omza (+) eğilmesi.
     kisa: küçük tuştaki kısa yazı (2026-11-20).
     ivme: doğrusal hızlanma, g biriminde, dünya eksenlerinde ([0, 0, 0.5] = ileri). sifirla: kristaller başa döner.
     Klinik metinler taslaktır; proje sahibi kendi kaynağıyla doğrulayacak. */
  denge: {
    sahneler: [
      { id: 'makula', tip: 'makula', ad: 'Otolit organları', kisa: 'Otolit',
        aciklama: 'Utrikulus ve sakkulusun makulasında tüy hücrelerinin üstünde jel bir zar, onun üstünde de kalsiyum karbonat kristalleri (otokonya) bulunur. Kristaller zarı ağırlaştırır. Baş eğilince ya da doğrusal hızlanmada zar kayar ve tüy hücrelerinin tüycüklerini büker. Utrikulus daha çok yatay, sakkulus dikey yöndeki hareketi algılar.',
        yapilar: ['utrikulus', 'sakkulus', 'bas'], yari: ['vest', 'ant', 'post', 'lat', 'crus', 'amp'], cerceve: ['utrikulus', 'sakkulus'],
        adimlar: [
          { id: 'dik', ad: 'Baş dik', kisa: 'Dik', poz: {}, aciklama: 'Utrikulus yatay olduğu için zarı kaymaz. Sakkulus dikey olduğu için zarı yerçekimiyle aşağı çekilir; dik dururken yerçekimini sakkulus algılar.' },
          { id: 'one', ad: 'Baş öne eğik', kisa: 'Öne', poz: { egim: 30 }, aciklama: 'Baş öne eğilince utrikulustaki zar öne doğru kayar ve tüy demetleri bükülür. Beyin bu bükülmeden başın eğildiğini anlar.' },
          { id: 'sag', ad: 'Baş sağa eğik', kisa: 'Sağa', poz: { yan: 30 }, aciklama: 'Baş sağ omza eğilince utrikulustaki zar sağa (dışa) doğru kayar.' },
          { id: 'ivme', ad: 'İleri hızlanma', kisa: 'İvme', poz: {}, ivme: [0, 0, 0.5], aciklama: 'Baş dikken ileri doğru hızlanınca zar eylemsizlikle geride kalır, yani geriye kayar. Bu, başın geriye eğilmesindekiyle aynı yönde bir bükülmedir.' }
        ] },
      { id: 'bppv', tip: 'bppv', ad: 'BPPV ve Epley', kisa: 'BPPV–Epley',
        aciklama: 'Benign paroksismal pozisyonel vertigo (BPPV): utrikulustan kopan otolit kristalleri bir semisirküler kanala düşer; en sık posterior kanal etkilenir (%80–85). Kristallerin kanalda serbest durduğu biçime kanalitiazis denir (Epley). Baş pozisyonu değişince kristaller kanalda kayar, endolenfi sürükler ve kupulayı büker; kısa süreli baş dönmesi ve nistagmus olur. Burada sağ posterior kanal BPPV\'si, Dix-Hallpike testi ve Epley manevrası gösteriliyor.',
        yapilar: ['kristal', 'bas'], yari: ['post', 'amp', 'vest', 'ant', 'lat', 'crus'], cerceve: ['post', 'vest', 'ant', 'lat'],
        adimlar: [
          { id: 'basla', ad: 'Başlangıç: oturur', kisa: 'Başla', poz: {}, sifirla: true, aciklama: 'Kopmuş kristaller sağ posterior kanalda birikmiş. Posterior kanal en alttaki kanal olduğundan kişi ayaktayken kristaller kanalın en dip kısmında toplanabilir. Baş dik ve hareketsizken kupula itilmez, baş dönmesi olmaz.' },
          { id: 'dix', ad: 'Dix-Hallpike (sağ)', kisa: 'Dix-H.', poz: { govde: -110, donus: 45 }, aciklama: 'Baş sağa 45° çevrilir, hasta sırtüstü yatırılır ve baş yaklaşık 30° ekstansiyona getirilir (ders notu; kılavuzda yaklaşık 20°). Kristaller ampulladan uzaklaşarak kanalın en alçak noktasına kayar; kupula ampulladan uzaklaşan yönde bükülür (ampullofugal, posterior kanalda uyarıcı). Kısa bir gecikmeden sonra yukarı vuran, torsiyonel bileşenli (üst kutbu alttaki kulağa dönen) nistagmus ve baş dönmesi olur; genellikle 1 dakikadan kısa sürer.' },
          { id: 'e2', ad: 'Epley 2: baş sola', kisa: 'Epley 2', poz: { govde: -110, donus: -45 }, aciklama: 'Baş sarkık kalırken yavaşça 90° sola çevrilir. Kristaller kanal boyunca ilerlemeye devam eder. Her pozisyonda 30 sn–1 dk beklenir (animasyonda süreler kısaltıldı).' },
          { id: 'e3', ad: 'Epley 3: sol yana', kisa: 'Epley 3', poz: { govde: -90, donus: -135 }, aciklama: 'Hasta sol yanına döner ve baş 90° daha çevrilir; yüz yaklaşık 45° aşağı, yere bakar. Kristaller kanalın tepesini aşıp krus kommune yoluyla utrikulusa geçer.' },
          { id: 'e4', ad: 'Epley 4: oturma', kisa: 'Epley 4', poz: { egim: 20, donus: -45 }, aciklama: 'Hasta baş solda kalarak oturtulur, sonra baş hafifçe öne eğilir. Kristaller utrikulusta kalır ve artık posterior kanalı uyarmaz.' },
          { id: 'son', ad: 'Sonuç: oturur', kisa: 'Sonuç', poz: {}, aciklama: 'Baş düz, kristaller utrikulusta. Manevranın etkisi Dix-Hallpike testi tekrarlanarak kontrol edilebilir.' }
        ] }
    ]
  },
  /* Dağılma (difraksiyon) kipi (#seslab/dagilma, 2026-11-20; seslab/dagilma.js). İki sahne: duvar, baş gölgesi.
     Kaynak: proje sahibinin ders notları — İşitme Teorileri ve Psikoakustik 1. ders s. 37 (dağılma), 2. ders slayt 72 ve
     3. ders slayt 5 (gölge etkisi); İşitme ve Denge Sistemleri-2 s. 22–24 (1500 Hz, 3–6 dB / ≥20 dB).
     "Eşit" durumunun ayrıntısı genel akustik kaynaklarından (HyperPhysics, Britannica). Duvar (≈70 cm) ve baş (≈18 cm) şematik kabul.
     Metinler taslaktır; yönetici düzenler: ortak yazılar icerik/sl.dagilma, sahneler sl.dagilma.duvar ve sl.dagilma.bas. */
  // ABR uyaranları (#seslab/abr, seslab/abr.js, 2026-12-04). Kaynak: Elektrofizyolojik Testler ders notları (ABR sunumu sl. 16, 45;
  // İUP uyaranları sunumu sl. 8–18) ve Odyolojide Enstrümantasyon ABR-1 (sl. 26–29). Klik için "2–4 kHz" proje sahibinin seçimi (2026-12-04).
  /* ---------- Timpanometri ve östaki testleri (#seslab/timpan, 2026-12-07, seslab/timpan.js) ----------
     Cümle–kaynak listesi (proje sahibinin Drive'daki ders notları; "Akılda tut" satırları bu bilgilerin özetidir):
     [T2]  Elektrofizyolojik Testler 2. ders "Timpanometri": statik kompliyans 0,39–1,30, Tip A/Ad/As/B/C tanımları ve görüldüğü durumlar,
           Tip C mekanizması (tüp kapalı → hava mukoza tarafından emilir → negatif basınç → zar retrakte), DKK hacmiyle Tip B ayrımı,
           timpanogram genişliği (otosklerozda daralır, efüzyonda genişler), östaki disfonksiyonunda 3 timpanogramın negatifte çakışması,
           patulöz (patent) östaki testi (nefesle dalgalanma; inspirasyonda zar içe, ekspirasyonda dışa; otofoni; yatınca azalır).
     [EN]  Odyolojide Enstrümantasyon "Akustik İmmitansmetre": DKK hacmi (çocuk 0,42–0,97, erişkin 0,63–1,46 ml), tepe basıncı −100/+50 daPa,
           Tip Ad 1,30 üstü, Tip As 0,35 altı, Tip B nedenleri, Tip C −100 daPa'dan negatif; östaki tüpü yutkunma/çiğneme/esnemede açılır;
           Valsalva (ağız ve burun kapalı yanak şişirme → tepe pozitife, en az 15–20 daPa) ve Toynbee (+200 daPa'da burun kapalı yutkunma → tepe negatife).
     [GI]  Odyolojiye Giriş "İmmitansmetri": +200 → −400 daPa basınç taraması, uç basınçlarda zarın gerilmesi, tepe = basınçlar eşit,
           DKKH > 2,5 cc perforasyon / patent ventilasyon tüpü, 1,0–1,5 cc efüzyon, < 1 cc serumen / prob tıkalı ya da duvara dayalı;
           östaki fonksiyon testi: 1. timpanogram, Valsalva ile 2., Toynbee ile 3.; disfonksiyonda ilki negatifte ve diğerleriyle çakışır;
           As nedenleri (ossiküler fiksasyon, seröz otit, kolesteatom, polip, granülom, glomus), Ad nedenleri (zar anomalisi, zincir kopukluğu).
     Uygulamadaki tip sınırları Vakalarım ile aynı (odyo-hesap.js → TIMPAN_SINIR: tepe −100…+50 daPa, kompliyans 0,35…1,30). Örnek eğriler şematiktir. */
  timpan: {
    sekmeTip: 'Timpanogram tipleri', sekmeOstaki: 'Östaki testleri',
    giris: 'Bir tip seç: cihaz kulak kanalındaki basıncı +200 daPa\'dan −400 daPa\'ya değiştirir, zarın ne kadar hareket ettiğini ölçer. Kesitte dış ve orta kulağın durumunu, altta timpanogramın nasıl çizildiğini izle.',
    tipSec: 'Timpanogram tipi', bSec: 'Tip B\'nin nedeni', oynat: 'Oynat', duraklat: 'Duraklat',
    etKanal: 'Kulak kanalı', etOrta: 'Orta kulak', etTuba: 'Östaki tüpü', etProb: 'Prob', etNazo: 'Nazofarenks', etZar: 'Zar', etHacim: 'Ölçülen hacim',
    etBasinc: 'Basınç', etKomp: 'Kompliyans (ml)', etTepe: 'Tepe basıncı', etSK: 'Statik kompliyans', etDKK: 'DKK hacmi', etAlan: 'Tip A alanı',
    etDis: 'Dış kulak', etOrtaK: 'Orta kulak', etNeden: 'Görüldüğü durumlar', etIpucu: 'Akılda tut', tepeYok: 'tepe yok',
    ornekNot: 'Değerler ders notundaki aralıklara uyan şematik örneklerdir. Tip sınırları Vakalarım\'daki ile aynıdır: tepe −100 ile +50 daPa arası, statik kompliyans 0,35–1,30 ml.',
    canvasKesit: 'Kulak kanalı, zar ve orta kulak kesiti', canvasGrafik: 'Timpanogram grafiği',
    tipler: [
      { id: 'A', ad: 'Tip A', kisa: 'Normal', tepe: '0', sk: '0.70', hacim: '1.0', genis: '60', sahne: 'normal',
        ozet: 'Normal orta kulak: tepe normal basınçta (−100 ile +50 daPa arası), statik kompliyans 0,39–1,30 ml.',
        dis: 'Kanal açık, zar sağlam ve hareketli. DKK hacmi erişkinde 0,63–1,46 ml, çocukta 0,42–0,97 ml.',
        orta: 'Orta kulak hava dolu ve basıncı dış kulakla eşit. Östaki tüpü yutkunma, çiğneme ve esneme sırasında açılarak basıncı dengeler. Kemikçik zinciri sağlam.',
        neden: 'Normal orta kulak fonksiyonu.',
        ipucu: 'Tepe ortada, boyu normal: hava var, basınç eşit, zincir sağlam. Zarın iki tarafındaki basınç eşitlendiğinde ses en iyi geçer, tepe orada çıkar.' },
      { id: 'As', ad: 'Tip As', kisa: 'Basık', tepe: '-15', sk: '0.22', hacim: '1.0', genis: '42', sahne: 'sert',
        ozet: 'Şekli Tip A gibi, tepe normal basınçta ama basık: statik kompliyans 0,35 ml\'nin altında.',
        dis: 'Kanal ve DKK hacmi normal.',
        orta: 'Sistemin sertliği (stiffness) artmış: zar ve kemikçikler az hareket eder. Otosklerozda timpanogram genişliği daralır.',
        neden: 'Otosklerozun tipik bulgusu; kemikçik fiksasyonu, kalınlaşmış zar, seröz otitis media, kolesteatom, polip, granülom, glomus tümörü.',
        ipucu: '"s" = sığ ve sert (stiff): tepe basık. Aklına otoskleroz gelsin: stapes sabitlenmiş, zincir sallanmıyor.' },
      { id: 'Ad', ad: 'Tip Ad', kisa: 'Çok yüksek', tepe: '0', sk: '1.90', hacim: '1.0', genis: '55', sahne: 'kopuk',
        ozet: 'Şekli Tip A gibi, tepe normal basınçta ama çok yüksek: statik kompliyans 1,30 ml\'nin üstünde.',
        dis: 'Kanal ve DKK hacmi normal; zar atrofik, gevşek (flask) ya da skarlı olabilir.',
        orta: 'Sertlik azalmış: kemikçik zinciri kopuk (disartikülasyon) ya da zar gevşek olduğu için zar çok fazla hareket eder.',
        neden: 'Kemikçik zincir kopukluğu (dislokasyon), atrofik ya da flask zar, pseudomembran.',
        ipucu: '"d" = derin ve dağılmış (disartikülasyon): tepe tavana vurur. Zinciri kopuk zar serbestçe sallanır.' },
      { id: 'B', ad: 'Tip B', kisa: 'Düz', tepe: '', sk: '0.05', hacim: '1.2', genis: '0', sahne: 'sivi',
        ozet: 'Tepe yok, düz çizgi: kulak kanalındaki basınç ne olursa olsun kompliyans değişmez. Nedeni DKK hacmine bakarak ayırt edilir.',
        dis: 'Sıvıda kanal ve DKK hacmi normal; perforasyonda hacim çok büyük, buşonda ya da prob duvara dayalıysa çok küçük.',
        orta: 'Efüzyonda orta kulak yoğun sıvıyla dolu, zar hareket edemez.',
        neden: 'Efüzyonlu otitis media (glue ear\'ın tipik bulgusu), zar perforasyonu, açık ventilasyon (PE) tüpü, buşon ya da yabancı cisim, probun kanala dayanması.',
        ipucu: 'Düz çizgide önce hacme bak: büyükse delik (perforasyon ya da açık tüp), küçükse tıkaç (buşon ya da dayalı prob), normalse sıvı.' },
      { id: 'C', ad: 'Tip C', kisa: 'Negatif', tepe: '-220', sk: '0.60', hacim: '1.0', genis: '75', sahne: 'negatif',
        ozet: 'Şekli normal, ama tepe −100 daPa\'dan daha negatif basınçta.',
        dis: 'Kanal ve DKK hacmi normal; zar içe çekilmiş (retrakte).',
        orta: 'Östaki tüpü açılmayınca orta kulaktaki hava mukoza tarafından emilir ve basınç düşer; zar içe çekilir. Tepe, cihaz kanalda da aynı negatif basıncı yakalayınca çıkar.',
        neden: 'Östaki disfonksiyonu, efüzyonlu otitis medianın erken dönemi. Statik kompliyans düşmüşse orta kulakta sıvı birikimine işaret eder.',
        ipucu: '"C" = çekilmiş zar: orta kulak havası emiliyor, tepe negatife kayıyor. Bir sonraki adım sıvı (Tip B) olabilir.' }
    ],
    bNedenler: [
      { id: 'sivi', ad: 'Sıvı (efüzyon)', kisa: 'DKK normal', hacim: '1.2', not: 'DKK hacmi 1,0–1,5 ml: orta kulak efüzyonu.' },
      { id: 'perf', ad: 'Perforasyon', kisa: 'DKK büyük', hacim: '3.0', not: 'DKK hacmi 2,5 ml\'nin üstünde: perforasyon ya da açık ventilasyon tüpü. Cihaz kanal ile orta kulağı tek boşluk olarak ölçer.' },
      { id: 'buson', ad: 'Buşon / prob dayalı', kisa: 'DKK küçük', hacim: '0.3', not: 'DKK hacmi 1 ml\'nin altında: serumen ya da yabancı cisim, prob ucu tıkalı ya da kanal duvarına dayalı.' }
    ],
    oGiris: 'Östaki tüpü normalde kapalıdır; yutkunma, çiğneme ve esneme sırasında açılır. Testler, manevradan sonra timpanogramın tepesinin kayıp kaymadığına bakar.',
    testSec: 'Test', durumSec: 'Östaki tüpü', durNormal: 'Normal', durBozuk: 'Disfonksiyon', durPatulos: 'Patulöz (sürekli açık)', durNormalAlt: 'Yutkununca açılır', durBozukAlt: 'Açılmıyor', durPatulosAlt: 'Hep açık',
    testler: [
      { id: 'uclu', ad: '3 timpanogram', kisa: 'Başlangıç, Valsalva, Toynbee',
        metin: 'Önce başlangıç timpanogramı çizilir. Valsalva ile 2., Toynbee ile 3. timpanogram çizilir.',
        normal: 'Östaki normalse: Valsalva\'dan sonra tepe ilk ölçüme göre pozitife kayar, Toynbee\'den sonra 2. ölçüme göre negatife kayar.',
        bozuk: 'Östaki disfonksiyonunda: ilk timpanogram genelde negatif alanda çıkar ve diğer ikisiyle çakışır.',
        ipucu: 'Valsalva = Vermek (havayı orta kulağa it, tepe +). Toynbee = Toplamak (yutkunarak havayı çek, tepe −). Kaymıyorsa tüp açılmıyor.' },
      { id: 'valsalva', ad: 'Valsalva', kisa: 'Yanakları şişirme',
        metin: 'Timpanogram ölçülür. Hastadan ağız ve burnunu kapatarak yanaklarını kuvvetli şekilde şişirmesi istenir. Nefesini bıraktıktan sonra timpanogram tekrarlanır.',
        normal: 'Östaki normalse timpanogram tepesi ilk değere göre pozitife kayar (en az 15–20 daPa).',
        bozuk: 'Tüp açılmazsa hava orta kulağa geçemez; tepe kaymaz.',
        ipucu: 'Valsalva = Vermek: burnu kapalı üfle, hava tüpten yukarı orta kulağa gider, tepe pozitife kayar.' },
      { id: 'toynbee', ad: 'Toynbee', kisa: 'Burun kapalı yutkunma',
        metin: 'Başlangıç timpanogramı çizilir. Hastadan +200 daPa\'da burnunu kapatarak birkaç kez yutkunması istenir; koopere olmazsa birkaç yudum su içirilir.',
        normal: 'Östaki normalse timpanogram tepesi ilk değere göre negatife kayar.',
        bozuk: 'Tüp açılmazsa orta kulaktaki basınç değişmez; tepe kaymaz.',
        ipucu: 'Toynbee = Toplamak: burnu kapalı yutkun, hava orta kulaktan çekilir, tepe negatife kayar.' },
      { id: 'patulos', ad: 'Patulöz östaki', kisa: 'Nefesle dalgalanma',
        metin: 'İstirahatte kapalı olan östaki tüpünün sürekli açık kalıp kalmadığını araştırır. İmmitans, hasta nefes alıp verirken izlenir.',
        normal: 'Normal östaki tüpünde nefes alma sırasında dalgalanma olmaz.',
        bozuk: 'Patulöz östaki tüpünde nefesle eş zamanlı dalgalanmalar görülür; zar inspirasyonda içe, ekspirasyonda dışa hareket eder.',
        ipucu: 'Tüp hep açık = burun ile kulak arasında açık kapı: her nefes zarı oynatır. Hasta kendi sesini ve nefesini duyar (otofoni); yatınca ya da başını diz seviyesine indirince azalır.' }
    ],
    eGrafik1: '1. Başlangıç', eGrafik2: '2. Valsalva sonrası', eGrafik3: '3. Toynbee sonrası', eOnce: 'Önce', eSonra: 'Sonra',
    eNefes: 'Nefes', eZaman: 'Zaman', eVer: 'Ver', eAl: 'Al',
    eValsalvaYap: 'Ağız ve burun kapalı, yanaklar şişirilir', eToynbeeYap: 'Burun kapalı, yutkunulur', eNefesYap: 'Hasta nefes alıp verir',
    canvasOstaki: 'Östaki testi canlandırması',
    eAdim: 'Adım', eTarama: 'Timpanogram çiziliyor', eSonuc: 'Sonuç', eSonucAlt: 'Tepeleri karşılaştır: kaydı mı?',
    uyari: 'Örnek eğriler ve sayılar şematiktir; tek başına timpanometrinin tanısal değeri yoktur, diğer testlerle birlikte yorumlanır.',
    kaynakNot: 'Kaynaklar: Elektrofizyolojik Testler 2. ders (Timpanometri), Odyolojide Enstrümantasyon (Akustik İmmitansmetre), Odyolojiye Giriş (İmmitansmetri; Jerger 1970, Paradise 1976, Margolis ve Heller 1987).'
  },
  abr: {
    frekansBasligi: 'Tone burst frekansı',
    sarmalBaslik: 'Koklea: uyarılan bölge',
    ovalPencere: 'Oval pencere (taban)',
    sesGiriyor: 'Ses giriyor',
    sarmalNot: 'Taban dışta, tepe ortada. Parlayan yer: o an uyarılan bölge.',
    etiketUyaran: 'Uyaran',
    etiketKoklea: 'Baziler membran (açılmış koklea)',
    etiketAtesleme: 'Sinir liflerinin ateşlenme zamanı',
    etiketToplam: 'Toplam yanıt (şematik)',
    toplamKisa: 'Yanıt',
    taban: 'Taban (yüksek frekans)',
    tepe: 'Tepe (alçak frekans)',
    zaman: 'zaman →',
    baslikKoklea: 'Kokleada ne olur?',
    baslikKlinik: 'Klinikte',
    uyari: 'Şematik çizimdir: zaman yavaşlatıldı; gecikmeler, bölge sınırları ve yanıt büyüklükleri ölçekli değildir. Toplam yanıt eğrisi gerçek bir ABR kaydı değildir; ateşlemelerin ne kadar eşzamanlı olduğunu göstermek için çizildi.',
    kaynakNot: 'Kaynak: Elektrofizyolojik Testler ders notları (ABR sunumu sl. 16 ve 45; İUP uyaranları sunumu sl. 8–18) ve Odyolojide Enstrümantasyon ABR-1 ders notu (sl. 26–29); ders notlarında anılan Shore ve Nuttall (1985), Dau ve ark. (2000).',
    canvasEtiketi: 'ABR uyaranlarının kokleada uyardığı bölge ve sinir liflerinin ateşlenme zamanı.',
    klik: {
      sekme: 'Klik',
      baslik: 'Klik',
      ozet: 'Klik önce tabanı, sonra giderek tepeyi uyarır: ateşlemeler zamana yayılır.',
      aciklama: 'Klik, 100–200 µs süren dikdörtgen bir elektrik pulsuyla üretilen kısa ve ani başlangıçlı bir sestir. Geniş bir frekans spektrumu vardır; kuramda kokleayı bütün frekans bantlarında uyarması beklenir.',
      kokleada: 'Yürüyen dalganın hızı tabandan tepeye doğru azalır: klik önce bazal (yüksek frekans) bölgeyi, daha apikal (alçak frekans) bölgeleri bir miktar gecikmeyle uyarır. Pratikte uyaranın amplitüdü, kulaklık, dış kulak yolu ve orta kulak gibi etkenler nedeniyle en çok 2–4 kHz bölgesini uyarır.',
      klinik: 'Nöronların senkronize ateşlenmesi için uygundur; en sık kullanılan ve en güvenilir uyarandır. Klik ABR eşikleri 2–4 kHz saf ses eşikleriyle ilişkilidir; farklı frekanslardaki eşikleri belirlemek için kullanılamaz.'
    },
    tb: {
      sekme: 'Tone burst',
      baslik: 'Tone burst',
      ozet: 'Tone burst yalnızca seçilen frekansın bölgesini uyarır; frekans düştükçe yanıt gecikir.',
      aciklama: 'Tone burst (tone pip), frekansa özgü kayıt için kullanılan kısa süreli tonal uyarandır. Enerjisi dar bir frekans bandında yoğunlaştığı için frekansa özgü yanıt verir.',
      kokleada: 'Kokleanın yalnızca seçilen frekansa karşılık gelen bölgesi uyarılır. Frekans düştükçe bu bölge tepeye yaklaşır ve dalga latansı uzar. Çok kısa süreli tone burst istenmeyen frekanslara da enerji taşır (frekans saçılması); Blackman ve Cosine Cube zarfları bunu azaltır.',
      klinik: 'Frekansa bağlı eşik belirlemek için, özellikle alçak frekanslarda (500, 1000 Hz) kullanılır. Klikteki gibi I–V dalgaların hepsi genellikle görülmez; eşik V. dalga ile belirlenir. Davranışsal eşik ile tone burst eşiği arasında yaklaşık ±20 dB fark olabilir. Latans uzadığı için analiz penceresi 25 ms’ye kadar uzatılmalıdır.'
    },
    chirp: {
      sekme: 'Chirp',
      baslik: 'Chirp',
      ozet: 'Chirp alçak frekansları önce gönderir: bütün bölgeler aynı anda uyarılır, yanıt büyür.',
      aciklama: 'Chirp, kokleadaki dalga gecikmesini (cochlear travel delay) telafi etmek için geliştirilmiş, frekansı hızla artan bir uyarandır. CE-Chirp ile klik aynı frekans spektrumuna sahiptir; ikisi de geniş bantlıdır.',
      kokleada: 'Düşük frekanslı bileşenler yüksek frekanslılardan önce gönderilir. Böylece bütün frekanslar baziler membrandaki karakteristik bölgelerine aynı anda ulaşır ve kokleanın bütün bölgeleri aynı anda depolarize olur.',
      klinik: 'Klik uyarana göre daha senkronize uyarılma sağlar; işitme eşiği seviyesinde daha yüksek V. dalga amplitüdü elde edilir.'
    },
    karsilastir: {
      sekme: 'Karşılaştır',
      baslik: 'Üç uyaran yan yana',
      ozet: 'Aynı ölçek: klikte ateşlemeler yayılır, chirpte aynı anda olur, tone burst tek bölgeyi uyarır.',
      aciklama: 'Üç uyaran aynı zaman ve yanıt ölçeğinde çizildi. Klik ve chirp aynı bölgeleri uyarır ama zamanlamaları farklıdır: chirpte ateşlemeler eşzamanlı olduğu için toplam yanıt daha yüksektir. Tone burst yalnızca seçilen frekansın bölgesini uyardığı için yanıtı daha küçüktür.',
      kokleada: '',
      klinik: ''
    }
  },
  dagilma: {
    sahneDuvar: 'Duvar',
    sahneBas: 'Baş gölgesi',
    frekansBasligi: 'Frekans',
    dalgaBoyu: 'Dalga boyu',
    tasiyor: '(çerçeveden uzun)',
    durumBuyuk: 'Dalga boyu engelden büyükse',
    durumEsit: 'Dalga boyu engele eşitse',
    durumKucuk: 'Dalga boyu engelden küçükse',
    esitAyrinti: 'Dalga boyu engelin boyuna eşit olunca: kırınım gerçekleşir. Akustik kaynaklarına göre kırınım en belirgin hâlini dalga boyu engelle aynı büyüklükteyken alır: engelin kenarı ikinci bir kaynak gibi davranır ve sesi yalnızca arkaya değil yanlara ve geriye de dağıtır. Arkada tam olmayan, kısmi bir gölge kalır; dağılan dalgalar üst üste binerek bazı yerlerde güçlenip bazı yerlerde zayıflayabilir (girişim). Dalga boyu engelden çok uzunsa engel neredeyse fark edilmez; çok kısaysa ses ışık gibi düz gider ve keskin bir gölge bırakır.',
    uyari: 'Şematik çizimdir: dalgalar yavaşlatıldı. Dalga boyu ile engel aynı ölçekte çizildi (duvar yüksekliği yaklaşık 70 cm, baş genişliği yaklaşık 18 cm, ses hızı 343 m/sn kabul edildi). Dalga boyu engelin 2/3’ü ile 1,5 katı arasındaysa "eşit" sayıldı; bu sınır şematiktir. Gölgenin koyuluğu ve çubuklar ölçülmüş değer değildir, yalnızca farkı göstermek içindir. Yerden ve binadan yansıma çizilmedi.',
    kaynakNot: 'Kaynak: İşitme Teorileri ve Psikoakustik ders notları (1. ders: dağılma; 2. ve 3. ders: gölge etkisi) ve İşitme ve Denge Sistemleri-2 ders notları (başın etkisi). "Eşit" durumunun ayrıntısı genel akustik kaynaklarından (HyperPhysics, Britannica) eklendi. Çizimler bu notlara bakılarak özgün hazırlandı.',
    duvar: {
      frekanslar: [125, 250, 500, 1000, 2000, 4000],
      baslik: 'Dağılma (difraksiyon)',
      aciklama: 'Dağılma, sesin bir engelle karşılaştığında nasıl ilerlediğini anlatır: ses engelin yanından geçerken yön değiştirir, kırılır, döner ya da doğrudan gider. Sonucu dalga boyunun engelin boyuna oranı belirler. Bas seslerin aynı ortamda bulunmasak bile duyulabilmesinin nedeni budur.',
      engelAdi: 'Duvar yüksekliği',
      buyuk: 'Dalga boyu duvardan büyük: ses duvarın tepesinden dolaşıp azalmadan arkaya geçer; iki tarafta da yaklaşık eşit duyulur.',
      esit: 'Dalga boyu duvarın boyutuna yakın olduğunda kırınım gerçekleşir; duvarın tepesi yeni bir dalga kaynağı gibi davranarak sesi büküp dağıtır ve duvarın arkasında kısmi bir akustik gölge oluşur.',
      kucuk: 'Dalga boyu duvardan küçük: ses duvarı aşamaz; arkada ses gölgesi oluşur, ses diğer tarafa zayıflamış olarak geçer.',
      olcer1: 'Duvarın önünde',
      olcer2: 'Duvarın arkasında',
      kaynak: 'Kaynak',
      duvar: 'Duvar',
      bina: 'Bina',
      golgeEtiket: 'ses gölgesi',
      kismiGolgeEtiket: 'kısmi akustik gölge',
      canvasEtiketi: 'Dağılma animasyonu: soldaki kaynaktan çıkan ses dalgaları bir duvara geliyor, duvarın arkasında bir bina var'
    },
    bas: {
      frekanslar: [250, 500, 1000, 2000, 4000, 8000],
      baslik: 'Başın gölge etkisi',
      aciklama: 'Ses alanında baş akustik bir engel (bariyer) gibi davranır. Dalga boyu başın genişliğinden büyük olan alçak frekanslı sesler başın çevresinden dolaşarak (dağılma, difraksiyon) karşı kulağa rahatça ulaşır. Dalga boyu baştan küçük olan yüksek frekanslı seslerin bir kısmını baş engeller; karşı kulağın çevresinde ses şiddetinin azaldığı bir "gölge" oluşur. Bu nedenle tiz seslerin yönü pes seslere göre daha kolay saptanır.',
      engelAdi: 'Baş genişliği',
      buyuk: 'Dalga boyu başın genişliğinden büyük: ses başın çevresinden dolaşıp karşı kulağa rahatça ulaşır.',
      esit: 'Dalga boyu başın genişliğine yakın olduğunda kırınım gerçekleşir; ses başın çevresinde bükülüp dağılır ve karşı kulakta kısmi bir akustik gölge oluşur.',
      kucuk: 'Dalga boyu başın genişliğinden küçük: baş sesin bir kısmını engeller, karşı kulak gölgede kalır.',
      azalmaAlcak: 'Ders notuna göre alçak frekanslarda karşı kulakta azalma yaklaşık 3–6 dB.',
      azalmaYuksek: 'Ders notuna göre yüksek frekanslarda (1500 Hz ve üstü) karşı kulakta azalma yaklaşık 20 dB veya daha fazla.',
      olcer1: 'Sese yakın kulak (sol)',
      olcer2: 'Karşı kulak (sağ)',
      kaynak: 'Ses kaynağı',
      basEtiket: 'Baş',
      golgeEtiket: 'gölge',
      sacilmaEtiket: 'kırınım',
      canvasEtiketi: 'Baş gölgesi animasyonu: soldaki ses kaynağından çıkan dalgalar üstten görülen başa çarpıyor'
    }
  },
  /* Hasta nasıl duyar? (#seslab/duyum, 2026-11-27; seslab/duyum.js). Dört benzetim: otitis media, işitme cihazı, koklear implant, işitsel nöropati.
     Kaynak: proje sahibinin ders notları — Ayırıcı Tanı 3 sl. 25–32 (efüzyonlu otitis media); İşitme Cihazları giriş sl. 12–16
     (işitme kaybının etkileri) ve sinyal işleme (WDRC); Elektrofizyoloji ABR sl. 41 (işitsel nöropati); Koklear/Retrokoklear
     sl. 12; İmplantlar giriş sl. 18. Yöntem: Shannon ve ark. 1995 (Science 270:303–304), Friesen ve ark. 2001 (JASA 110:1150–1163),
     Zeng ve ark. 1999 (NeuroReport), Pichora-Fuller ve ark. 2007 (Hear Res 223:114–121); EOM kayıp aralığı PLoS ONE 2019 (PMC6705822).
     Metinler taslaktır; yönetici düzenler: ortak yazılar icerik/sl.duyum, durumlar sl.duyum.om / ic / ki / an. */
  duyum: {
    durumOM: 'Otitis media', durumIC: 'İşitme cihazı', durumKI: 'Koklear implant', durumAN: 'İşitsel nöropati',
    hafif: 'Hafif', orta: 'Orta', ileri: 'İleri', agir: 'Ağır',
    cihazKapali: 'Cihaz kapalı', cihazAcik: 'Cihaz açık', tasiyiciGurultu: 'Gürültü taşıyıcı', tasiyiciTon: 'Ton taşıyıcı',
    calNormal: 'Normal işitme', calBenzetim: 'Benzetimi çal', durdur: 'Durdur', hazirlaniyor: 'Hazırlanıyor…', sesYok: 'Bu tarayıcı ses çalamıyor.',
    spektroNormal: 'Normal', spektroBenzetim: 'Benzetim', spektroBekle: 'Hazırlanıyor…',
    spektroAciklama: 'Spektrogram: yatay eksen zaman, dikey eksen frekans (alttan üste 0–8 kHz); renk belirginleştikçe o frekanstaki enerji artar. İkisi aynı ölçekle çizilir: kısılan ses daha soluk görünür.',
    neDuyarsin: 'Benzetimde ne duyarsın?',
    uyari: 'Benzetimler yaklaşıktır ve öğretim içindir: gerçek bir hastanın duyduğunu birebir yansıtmaz, kişiden kişiye çok değişir. Telefonun ses düzeyi bilinmediği için dB değerleri gerçek ses yüksekliğine karşılık gelmez; farkları göreli dinle. Kulaklıkla dinlemen önerilir; ses düzeyini düşük tutarak başla. Bu sesler kalibre değildir, işitme testi için kullanılamaz.',
    kaynakNot: 'Kaynaklar: ders notları (Ayırıcı Tanı: efüzyonlu otitis media; İşitme Cihazları: işitme kaybının etkileri, sinyal işleme ve kompresyon; Elektrofizyoloji: işitsel nöropati spektrum bozukluğu; Koklear/retrokoklear ayırıcı tanı; İmplantlar giriş). Shannon RV ve ark. Science 1995;270:303–304. Friesen LM ve ark. J Acoust Soc Am 2001;110:1150–1163. Zeng FG ve ark. NeuroReport 1999. Pichora-Fuller MK ve ark. Hear Res 2007;223:114–121. Efüzyonlu otitis mediada kayıp aralığı: PLoS ONE 2019 (PMC6705822). Melodi kodla üretildi (özgün).',
    om: {
      baslik: 'Otitis media (efüzyonlu)',
      ayarAdi: 'İşitme kaybı',
      aciklama: 'Orta kulaktaki herhangi bir enflamasyona otitis media denir. Efüzyonlu otitis mediada akut enfeksiyon belirtileri olmadan orta kulak boşluğunda sıvı bulunur; çocuklarda geçici iletim tipi işitme kaybının en yaygın nedenlerinden biridir. En yaygın belirtisi, konuşma gecikmesine veya eğitim sorunlarına yol açabilen işitme kaybıdır.',
      duyulan: 'Ses iç kulağa zayıflayarak ulaşır: bütün frekanslar yaklaşık aynı miktarda kısılır. Sesin biçimi bozulmaz, yalnızca kısılır; bu yüzden ses yükseltilince yeniden anlaşılır. Ders notuna göre iletim tipi işitme kayıplarında frekansa özgü güçlendirme yeterli olmaktadır.',
      not: 'Çocuklarda efüzyonlu otitis mediaya bağlı kayıp 500–2000 Hz ortalamasında çoğunlukla 18–35 dB HL arasındadır ve odyogram yaklaşık düzdür; bazı çocuklarda kayıp daha fazla olabilir. Benzetimde bütün frekanslar aynı miktarda kısıldı (şematik).'
    },
    ic: {
      baslik: 'Sensörinöral işitme kaybı ve işitme cihazı',
      ayarAdi: 'Kayıp derecesi',
      aciklama: 'Koklear (sensörinöral) kayıpta sesler yalnızca kısılmaz. Duyulabilirlik azalır: konuşmanın tiz bileşenleri pes bileşenlerinden zayıftır ve çoğunlukla ünsüz olan fonemler duyulmayabilir. Dinamik aralık daralır (rekrütman). Frekans ve zaman çözümlemesi bozulur. Konuşmanın yüksekliği çoğunlukla pes bileşenlerden geldiği için hasta, anlamadığında bile konuşmanın bir kısmını kaçırdığını fark etmeyebilir.',
      duyulan: 'Cihaz kapalıyken: pes sesler duyulur, tiz sesler kaybolur ya da çok zayıflar; konuşma duyulur ama net değildir. Cihaz açıkken: geniş dinamik aralık sıkıştırması (WDRC) düşük seslere daha fazla, yüksek seslere daha az kazanç verir ve güçlendirilmiş sesi hastanın dinamik aralığına yerleştirir; böylece düşük sesler hâlâ düşük, yüksek sesler yüksek algılanır.',
      not: 'Örnek odyogram (tizlere doğru eğimli, şematik): {odyogram}. Benzetimde duyulabilirlik ve rekrütman benzetildi; frekans ve zaman çözümlemesindeki bozulma benzetilmedi. Bu yüzden cihaz açıkken ses neredeyse normal duyulabilir; gerçekte ders notuna göre işitme engelli bireylerin anlama düzeyi işitme cihazı taksalar bile normal bireylere göre düşüktür. Cihaz ders notundaki WDRC ilkesine göre sadeleştirildi (en çok 50 dB kazanç); gerçek cihazlar reçete formülleriyle ayarlanır.'
    },
    ki: {
      baslik: 'Koklear implant',
      ayarAdi: 'Kanal sayısı',
      aciklama: 'Koklear implant, kulağın zarar gören kısımlarını atlayarak sesleri doğrudan işitme sinirine gönderilen elektriksel uyarıya çevirir. Ses işlemcisi sesi frekans kanallarına böler ve her kanalın ses gücünün zaman içindeki değişimini (zarfını) kokleadaki bir elektroda iletir; sesin ince frekans ayrıntısının büyük kısmı aktarılmaz.',
      duyulan: 'Benzetimde ses kanallara bölünür ve her kanalın zarfı aynı frekans bandındaki bir gürültüyü (ya da tonu) biçimlendirir (kanal vokoderi). Ses fısıltılı ve mekanik duyulur; kanal sayısı arttıkça anlaşılırlık artar. Müzikte ritim korunur, melodi ve tını büyük ölçüde kaybolur.',
      not: 'Shannon ve ark. (1995) bu yöntemle yalnızca 3–4 bantla bile sessiz ortamda konuşmanın büyük ölçüde anlaşılabildiğini gösterdi. Friesen ve ark. (2001) çoğu KI kullanıcısının, elektrot sayısı daha fazla olsa da en çok 7–8 kanaldan yararlanabildiğini buldu; bu yüzden 12 ve 22 kanallı benzetim gerçek kullanıcılara göre iyimserdir. Bu benzetim normal işiten bir kulağa yöneliktir; KI kullanıcısının kendi algısı farklı olabilir. Kanal sınırları 200–7000 Hz arasında Greenwood eşitliğine göre dağıtıldı.'
    },
    an: {
      baslik: 'İşitsel nöropati spektrum bozukluğu',
      ayarAdi: 'Derece',
      aciklama: 'Dış tüy hücreleri sağlamken (OAE ve koklear mikrofonik elde edilir) hasar görmüş iç tüy hücresi, anormal sinaptik işlev ya da periferik nöral patoloji nedeniyle VIII. sinir ve beyin sapı yanıtlarının bozuk olduğu bir hastalıktır (işitsel desenkronizasyon). İşitmede dalgalanma ve gecikmiş ya da bozuk dil ve konuşma becerileri görülür; konuşma ayırt etme skorlarında belirgin düşüş görülebilir.',
      duyulan: 'Sinir yanıtı eş zamanlı olmadığı için sesin zamanlaması bozulur. Benzetimde iki bozulma birlikte uygulanır: 1,2 kHz altındaki seslere küçük, rastgele gecikmeler (zamansal titreşim) ve ses zarfının bulanıklaştırılması (hızlı değişimler yumuşar, heceler birbirine karışır). Ses yüksekliği büyük ölçüde korunur, ama konuşma bulanık ve anlaşılması güç duyulur.',
      not: 'Zeng ve ark. (1999) nöropatili hastaların ölçülen zamansal işlemleme verilerine göre benzetim yaptı. Pichora-Fuller ve ark. (2007) 1,2 kHz altındaki zamansal titreşimin, sesin uzun süreli spektrumunu ve zarfını neredeyse değiştirmeden gürültüde sözcük tanımayı belirgin biçimde bozduğunu gösterdi. Bu, dört benzetim içinde en kaba benzetimdir: derecelerin sayısal değerleri şematiktir, ölçülmüş hasta verisi değildir.'
    }
  },
  frekanslar: [125, 250, 500, 1000, 2000, 4000, 8000],
  sesDuzeyi: 0.06,   // Web Audio kazancı (0–1); bilerek düşük
  metinler: {
    canvasEtiketi: 'Ses laboratuvarı: hareketli orta ve iç kulak modeli',
    taraf: 'Sağ kulak',
    olcek: '10 mm',
    indiriliyor: 'Model indiriliyor (yaklaşık 4 MB)…',
    indirilemedi: 'Model indirilemedi. İnternet bağlantını kontrol edip yeniden dene.',
    yenidenDene: 'Yeniden dene',
    webglYok: 'Bu cihazda 3D çizim (WebGL) açılamadı. Başka bir tarayıcıda dene.',
    baslatilamadi: '3D sahne başlatılamadı.',
    baglamKayboldu: '3D sahne durdu. Sayfayı yenile.',
    oynat: 'Oynat',
    duraklat: 'Duraklat',
    sahneBasligi: 'Sahne',
    frekansBasligi: 'Frekans',
    gorunumBasligi: 'Görünüm',
    gorunumler: { lat: 'Lateralden', med: 'Medialden', ust: 'Üstten', on: 'Önden', arka: 'Arkadan' },
    genelGorunum: 'Genel görünüme geç',
    sesCal: 'Sesi çal',
    sesDurdur: 'Sesi durdur',
    sesYok: 'Bu tarayıcı ses çalamıyor.',
    sesNot: 'Ses düzeyini düşük tut. Telefon sessizdeyse ses duyulmayabilir. Bu ses kalibre değildir; işitme testi için kullanılamaz.',
    uyari: 'Hareketler büyütüldü ve yavaşlatıldı. Gerçekte titreşim nanometre düzeyindedir ve saniyede yüzlerce, binlerce kez olur. Öğretim çizimidir, ölçülmüş simülasyon değildir. Pembe: içe itilme, mavi: dışa çekilme, mor: sinirdeki elektriksel sinyal.',
    modIsitme: 'İşitme', modDenge: 'Denge', adimBasligi: 'Adım', yerEtiketi: 'Yer', yakinlastir: 'Yakınlaştır', basiGoster: 'Uzaklaştır', basiGizle: 'Başı gizle', basiGosterAc: 'Başı göster', tumunuOynat: 'Tümünü oynat', tumunuDurdur: 'Duraklat', devamEt: 'Devam et', donSol: 'Başı sola döndür', donSag: 'Başı sağa döndür', basaDon: 'Başa dön', basaDonUzun: 'Görünümü başlangıç hâline döndür',
    dengeUyari: 'Kristaller ve otolit zarının kayması görünsün diye çok büyütüldü; gerçek otokonya mikrometre boyutundadır. Pozlar arası geçiş kısaltıldı; gerçekte her pozisyonda 30–60 saniye beklenir. Hasta sağdan görülüyor, alt kenar yerdir; silik baş pozisyonu gösterir (pembe kulak: sağ kulak), oranı gerçek değildir. Her adımda önce baş döner, sonra görüntü yakınlaşır; otolit zarının kayması görülebilsin diye baş döndükten sonra gösterilir (gerçekte anında olur). Ampullada pembe: kupula ampulladan uzaklaşan yönde bükülüyor; mavi: ters yönde. Makulada pembe: tüy demetleri bükülüyor. Kristallerin arkasındaki sönen iz, son birkaç saniyede kanalda gittikleri yolu gösterir.',
    enerjiBaslik: 'Enerji dönüşümü',
    enerji1Ad: 'Akustik', enerji1Alt: 'Kepçe, dış kulak yolu (hava)',
    enerji2Ad: 'Mekanik', enerji2Alt: 'Zar, kemikçikler',
    enerji3Ad: 'Hidrolik', enerji3Alt: 'Oval pencere, perilenf',
    enerji4Ad: 'Elektriksel', enerji4Alt: 'Tüy hücreleri, VIII. sinir',
    enerjiNot: 'Oval pencere (fenestra vestibuli), kemikçiklerin mekanik titreşimini iç kulak sıvısının dalgasına çevirir. Elektriksel sinyale dönüşüm bir adım sonra, koklea içinde tüy hücrelerinde olur. Seçili sahnenin aşamaları koyu gösterilir.',
    frekansNot: '{f} Hz: dalga en büyük, bazalden yaklaşık yüzde {y} uzaklıkta ({bolge}). Konum Greenwood (1990) insan formülüyle hesaplandı; yaklaşıktır.',
    bolgeBazal: 'bazal bölüm',
    bolgeOrta: 'orta bölüm',
    bolgeApikal: 'apikal bölüm',
    not: 'Model 3D kulak modeli sayfasındakiyle aynıdır. Kemikçiklerin dönme ekseni, inkusun gecikmesi, hareket miktarları, skala media üzerindeki dalga ve sinirdeki sinyal modelden yaklaşık olarak çizildi; ölçülmüş veri değildir. En apeks yaklaşık 20 Hz’e karşılık gelir; 125 Hz bile apeksin biraz önünde en büyük olur. Bir yapıya dokununca adı ve açıklaması çıkar.',
    kaynakOnsoz: 'Kaynaklar:',
    kaynaklar: [
      { metin: 'Sieber D. ve ark., OpenEar kütüphanesi, örnek ZETA (CC BY 4.0)', adres: 'https://zenodo.org/records/1473724' },
      { metin: 'Artec 3D kulak taraması (CC BY 3.0)', adres: 'https://www.artec3d.com/3d-models/ear' },
      { metin: 'Greenwood D. D. (1990), J Acoust Soc Am 87(6):2592–2605', adres: 'https://doi.org/10.1121/1.399052' },
      { metin: 'Epley J. M. (1992), Otolaryngol Head Neck Surg 107(3):399–404', adres: 'https://doi.org/10.1177/019459989210700310' },
      { metin: 'Bhattacharyya N. ve ark. (2017), BPPV klinik kılavuzu, Otolaryngol Head Neck Surg 156(3 Suppl):S1–S47', adres: 'https://doi.org/10.1177/0194599816689667' }
    ]
  }
};
