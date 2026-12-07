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
  /* Sanal hasta (#seslab/sanalhasta, seslab/sanal.js; 2026-12-07). Cümle–kaynak listesi:
     [L3] Odyolojide Laboratuvar Uygulamaları ders notu "ODY 104, 3. hafta" (Gazi ODY1 Bahar): yönerge, kırmızı kulaklık sağa / mavi sola,
          daha iyi işittiği kulaktan başlanır, 1000 Hz'den başlayıp 2000–8000, ilk kulakta 1000 Hz tekrar, sonra 500–250 Hz; iki frekans arası
          25 dB ve üstü fark varsa ara frekanslar; Modified Hughson-Westlake: normal düşünülüyorsa ilk uyaran 30 dB HL, yanıt yoksa 15–20 dB artırım,
          yanıt alınınca 10 dB azaltım, 5 dB artırarak çıkılır; uyaranlar arası süre değiştirilmeli (şartlanma); uyaran 300 ms–3 sn, kesikli;
          her şiddette uyaran bir kez; çıkışlardaki uyaranların en az %50'sine yanıt alınan en düşük düzey eşik; yanlış pozitif / negatif yanıtlar;
          kemik yolunda kulaklar arası azalma 0 dB; hava yolu farkı 40 dB ve üstünde iyi kulak maskelenir; insert kulaklık ~20 dB daha fazla IA.
     [K6] Katz, Temel Klinik Odyoloji 7. baskı, Bölüm 6 (maskeleme-kural.js, proje sahibince doğrulandı 2026-11-10): KAA değerleri, başlangıç
          maskeleme = karşı kulak hava eşiği + 10 dB (+ tıkanma etkisi), kemikte ABG ≥ 15 dB, en çok = TK kemik + KAA − 5, plato 3 artış (15 dB).
     Vakalar kurgusaldır (öğretim için üretildi); gerçek hasta verisi değildir. Hastanın yanıt modeli şematiktir. */
  sanal: {
    giris: 'Sanal odyometre başında bir hasta var. Gerçek eşiklerini bilmiyorsun: tonu ver, hastanın yanıtına göre şiddeti değiştir, eşiği bul ve odyograma işaretle. Gerektiğinde karşı kulağı maskele. Bitirince "Kontrol et" ile sonucunu gör.',
    vakaSec: 'Vaka', kulaklikSec: 'Kulaklık', kulakUstu: 'Kulak üstü', insert: 'Insert',
    vakalar: [
      { id: 'v1', ad: 'Vaka 1', kisa: '24 yaş, işe giriş taraması', tani: 'Normal işitme', aciklama: 'İki kulakta da bütün frekanslarda eşikler normal sınırlarda. Maskeleme gerekmez.' },
      { id: 'v2', ad: 'Vaka 2', kisa: '58 yaş, sağda ani işitme kaybı öyküsü', tani: 'Sağda ileri derecede sensörinöral işitme kaybı, sol normal', aciklama: 'Sağ kulağın maskesiz hava yolu eşikleri, sol kulağın kemik yolu eşiğinin kulaklar arası azalma kadar üstünde bir "gölge eğri" verir: ses sol kulakta duyulur. Sağ hava ve kemik yolu maskeleme ile ölçülmelidir.' },
      { id: 'v3', ad: 'Vaka 3', kisa: '7 yaş, solda kulak ağrısı geçirmiş', tani: 'Solda iletim tipi işitme kaybı, sağ normal', aciklama: 'Sol kulakta hava-kemik aralığı var. Maskesiz kemik yolu iyi kulağı (sağı) ölçer; sol kemik yolu için sağ kulak maskelenmelidir. Sol hava yolu eşiği ile sağ kemik yolu eşiği arasındaki fark kulaklar arası azalmaya ulaşan frekanslarda (supra-aural kulaklıkta 40 dB) hava yolu da maskeli ölçülür.' },
      { id: 'v4', ad: 'Vaka 4', kisa: '66 yaş, iki kulakta yıllardır akıntı', tani: 'İki taraflı mikst tip işitme kaybı', aciklama: 'İki kulakta da hava-kemik aralığı var; kemik yolu her iki tarafta maskeli ölçülmelidir. Supra-aural kulaklıkta bazı frekanslarda maskeleme ikilemine yaklaşılır; insert kulaklık kulaklar arası azalmayı artırır.' },
      { id: 'v5', ad: 'Vaka 5', kisa: '45 yaş, fabrikada 20 yıl çalışmış', tani: 'İki taraflı yüksek frekans sensörinöral kayıp (4000 Hz çentiği)', aciklama: 'Eşikler 4000 Hz\'de belirgin düşer, 8000 Hz\'de kısmen düzelir. İki kulak birbirine yakın olduğu için maskeleme gerekmez. Kabin modunda 4000 Hz çevresinde çınlama nedeniyle saf tonda yanlış pozitif yanıtlar görülür; warble ton bunları azaltır.' },
      { id: 'v6', ad: 'Vaka 6', kisa: '32 yaş, iş kazasından sonra sol kulakta duymadığını söylüyor', tani: 'Solda fonksiyonel (organik olmayan) işitme kaybı şüphesi', aciklama: 'Hasta sol kulakta yaklaşık 65 dB kayıp varmış gibi yanıt verir; gerçekte iki kulak da normaldir. İpuçları: yanıtlar gecikmeli ve kararsızdır; SRT saf ses ortalamasından belirgin daha iyidir (SRT–SSO uyumsuzluğu); kabin modunda Stenger testi pozitiftir. Pozitif Stenger organik olmayan bir kayba işaret eder ama tek başına tanı koydurmaz; ABR ya da ASSR gibi objektif testlerle doğrulanır.' },
      { id: 'v7', ad: 'Vaka 7', kisa: '41 yaş, sağ kulakta dolgunluk; yüksek sesler rahatsız ediyor', tani: 'Sağda koklear tip sensörinöral işitme kaybı, sol normal', aciklama: 'Sağda hava-kemik aralığı olmayan orta derecede kayıp. Sağ hava ve kemik yolu maskeleme ile ölçülmelidir. Kabin modundaki eşik üstü testler koklear tutulumu gösterir: ABLB’de recruitment var, SISI %70’in üstünde, ton erimesi 15–30 dB arasında; konuşmada dinamik aralık (SRT ile UCL arası) daralmıştır.' },
      { id: 'v8', ad: 'Vaka 8', kisa: '52 yaş, solda yavaş ilerleyen kayıp ve tek taraflı çınlama', tani: 'Solda retrokoklear bulgularla asimetrik sensörinöral işitme kaybı', aciklama: 'Solda yüksek frekanslara doğru artan, sağ kulakla asimetrik kayıp. Kabin modunda konuşmayı ayırt etme skoru eşiklere göre beklenenden düşüktür ve şiddet artınca düşer (roll-over); ton erimesi 30 dB’nin üstünde, SISI düşük, ABLB’de decruitment vardır. Ders notuna göre bu bulgular retrokoklear patolojiyi düşündürür; tanı için ileri inceleme (MRG) gerekir.' }
    ],
    kanal1: 'Kanal 1 · Ton', kanal2: 'Kanal 2 · Maskeleme (karşı kulak)',
    kulak: 'Kulak', yol: 'Yol', hava: 'Hava', kemik: 'Kemik', frekans: 'Frekans', siddet: 'Şiddet',
    tonVer: 'Ton ver', maskeAc: 'Maskeleme açık', maskeKapali: 'Maskeleme kapalı', maskeDuzey: 'Gürültü (dB EM)',
    hastaBekliyor: 'Hasta bekliyor', hastaBasti: 'Hasta düğmeye bastı', hastaYok: 'Yanıt yok', hastaBaslik: 'Hasta',
    isaretle: 'Eşiği işaretle', nrIsaretle: 'Yanıt yok olarak işaretle', sil: 'Bu noktayı sil', kontrol: 'Kontrol et', yeniden: 'Vakayı baştan başlat',
    rehber: 'Hughson-Westlake rehberi', rehberAcik: 'Rehberi göster',
    rYanitVar: 'Yanıt var → şiddeti 10 dB azalt.',
    rYanitYok: 'Yanıt yok → şiddeti 5 dB artır (ilk tonda yanıt yoksa 15–20 dB artırılır).',
    rIlk: 'Normal işittiği düşünülüyorsa ilk ton 30 dB HL\'de verilir.',
    rEsik: 'Bu şiddette çıkışlardaki tonların en az yarısına yanıt alındı: {db} dB eşik olabilir. Eşiği işaretle.',
    rCihaz: 'Cihazın en yüksek şiddetinde yanıt yok: "Yanıt yok" olarak işaretleyebilirsin.',
    gecmis: 'Son sunumlar', gecmisBos: 'Henüz ton verilmedi.',
    maskeIpucu: 'Maskeleme gerekir mi?', maskeIpucuAc: 'Katz kuralına göre kontrol et',
    mGerek: 'Maskeleme gerekir', mGerekmez: 'Maskeleme gerekmez', mBilinmez: 'Karar için karşı kulağın eşiği gerekli',
    mBaslangic: 'Başlangıç: {db} dB EM', mEnCok: 'En çok: {db} dB EM', mPlato: 'Plato: maskeyi 5 dB artır; eşik 3 artışta (15 dB) değişmiyorsa maskeli eşik budur. Eşik yükselirse tonu 5 dB artır.',
    sonuc: 'Sonuç', puan: '{dogru} / {toplam} nokta doğru', dogru: 'Doğru', yanlis: 'Yanlış', eksik: 'Ölçülmedi',
    sGercek: 'gerçek eşik {db} dB', sMaskeGerek: 'maskeleme gerekiyordu', sMaskeGereksiz: 'maskeleme gerekmiyordu (yanlış değil)', sNr: 'gerçekte yanıt yok', sNrDegil: 'gerçekte yanıt var',
    gercekGoster: 'Gerçek odyogramı göster', gercekGizle: 'Kendi odyogramıma dön', tani: 'Vaka', odyogramBaslik: 'Senin odyogramın', gercekBaslik: 'Gerçek odyogram',
    yontemBaslik: 'Nasıl yapılır',
    yontem: 'Hastaya yönerge verilir: "Sesi her duyduğunuzda, çok az duysanız bile düğmeye basın." Kırmızı kulaklık sağa, mavi kulaklık sola takılır; daha iyi işittiği kulaktan başlanır. 1000 Hz\'den başlanır, 2000, 4000, 8000 Hz ölçülür; ilk kulakta 1000 Hz tekrar edilir, sonra 500 ve 250 Hz. İki frekans arasında 25 dB ve üstü fark varsa ara frekanslara bakılır. Uyaran kesikli verilir; uyaranlar arası süre değiştirilir ki hasta şartlanmasın.',
    yontemHW: 'Modified Hughson-Westlake: yanıt alınınca 10 dB azaltılır, yanıt alınana kadar 5 dB artırılır. Her şiddette ton bir kez verilir. Çıkışlarda verilen tonların en az %50\'sine yanıt alınan en düşük düzey eşiktir.',
    yontemMaske: 'Hava yolunda bir kulağa verilen ses kafatası yoluyla karşı kokleaya ulaşabilir (kulaklar arası azalma; kemik yolunda 0 dB). Test kulağının hava yolu eşiği ile karşı kulağın kemik yolu eşiği arasındaki fark kulaklar arası azalmaya eşit ya da büyükse, kemik yolunda hava-kemik aralığı 15 dB ve üstündeyse karşı kulak maskelenir (Katz).',
    kanallar: 'Kanal 1 tonu seçili kulağa verir; Kanal 2 açıkken karşı kulağa dar bant gürültü verilir.',
    sinirNot: 'Bu sanal odyometrede hava yolu en çok 120, kemik yolu en çok 70 dB HL, gürültü en çok 110 dB EM verir.',
    uyari: 'Vakalar kurgusaldır ve hastanın yanıtları şematik bir modelle üretilir (eşikte her zaman değil, çoğunlukla yanıt verir). Gerçek ölçümün yerini tutmaz.',
    kaynakNot: 'Kaynak: Odyolojide Laboratuvar Uygulamaları ders notu (ODY 104, 3. hafta: saf ses odyometri, Modified Hughson-Westlake). Maskeleme kararları: Katz, Temel Klinik Odyoloji 7. baskı, Bölüm 6 (OdyoBOT maskeleme kurallarıyla aynı).'
  },
  // Kabin modu (seslab/kabin.js, 2026-12-07). Konuşma testleri: Odyolojide Laboratuvar Uygulamaları ders notu "Konuşma Odyometrisi" (ODY 104).
  kabin: {
    baslik: 'Sanal kabin', ac: 'Kabin modunda başla', acAlt: 'Karşında gerçek bir odyometre paneli, camın arkasında hasta. Telefonu yan çevir.',
    dondur: 'Telefonu yan çevir: kabin modu yatay ekranda daha rahat kullanılır.', bitir: 'Bitir', cik: 'Çık',
    sag: 'Sağ', sol: 'Sol', hava: 'Hava', kemik: 'Kemik', acik: 'Açık', kapali: 'Kapalı', siddet: 'şiddet',
    kanal1: 'KANAL 1 · UYARAN', kanal2: 'KANAL 2 · MASKELEME',
    m_esik: 'Eşik', m_srt: 'SRT', m_sd: 'SD', m_mcl: 'MCL', m_ucl: 'UCL / LDL',
    u_ton: 'Ton', u_warble: 'Warble', u_konusma: 'Konuşma', g_dar: 'Dar bant', g_beyaz: 'Beyaz', g_konusma: 'Konuşma g.',
    konusmaYol: 'Kulaklık', konusmaTest: 'Konuşma',
    tonVer: 'TON', kelimeVer: 'KELİME', konusVer: 'KONUŞ', frekGeri: 'Önceki frekans', frekIleri: 'Sonraki frekans',
    storeAd: 'Store: değeri kaydet', deleteAd: 'Delete: seçili değeri sil', nrAd: 'NR: yanıt yok olarak kaydet',
    yanitVar: 'Hasta düğmeye bastı', duydum: '✋ Duydum!', sessiz: '…', gurultuRahatsiz: 'Bu gürültü çok rahatsız edici!',
    kelime: 'Kelime: {k}',
    y_duymuyor: 'Bir şey duymuyorum.', y_cokHafif: 'Çok hafif geliyor.', y_hafif: 'Biraz hafif.', y_rahat: 'Şimdi rahat duyuyorum.', y_yuksek: 'Biraz yüksek.', y_cokYuksek: 'Çok yüksek oldu.', y_rahatsiz: 'Dayanamıyorum, çok rahatsız edici!',
    kaydedildi: 'Kaydedildi: {n} · {db} dB', nrKaydedildi: 'Yanıt yok kaydedildi: {n}', silindi: 'Silindi: {n}', silinecekYok: 'Bu frekansta kayıtlı değer yok.',
    sdOnce: 'Önce bu düzeyde kelime ver; SD yüzdesi verilen kelimelerden hesaplanır.',
    srtSayim: 'SRT · {db} dB: {n} kelimede {d} doğru (her düzeyde en az 4 kelime)', sdSayim: 'SD · {db} dB: {n} kelimede {d} doğru (25 kelime önerilir)',
    ipucuEsik: 'Tonu ver, yanıta göre şiddeti değiştir; eşiği bulunca STORE.',
    ipucu_srt: 'Rahat duyduğu düzeyden başla; doğru tekrarda 10 dB azalt, tekrar edemezse 5 dB artır. Kelimelerin en az yarısını tekrarladığı en düşük düzey SRT.',
    ipucu_sd: 'Tek heceli kelimeler genellikle en rahat düzeyde (MCL) verilir; 25 kelimeden sonra STORE.',
    ipucu_mcl: 'SRT\'nin biraz üstünden başla, şiddeti adım adım artır; hastanın en rahat dediği düzeyde STORE.',
    ipucu_ucl: 'Rahat düzeyden başlayıp şiddeti yavaşça artır; hastanın rahatsız olduğunu söylediği düzeyde STORE.',
    formBaslik: 'Test sonuç formu', formOzet: 'Süre {sure} · {sunum} sunum', formOdyogram: 'Odyogram', sso: 'SSO (500–1000–2000 Hz)',
    maskeliNoktalar: 'Maskeli ölçülen noktalar', konusmaBaslik: 'Konuşma odyometrisi', sdSutun: 'SD (düzey)',
    taniBaslik: 'Tanı / yorum', taniIpucu: 'Tanını ve yorumunu buraya yaz.',
    karsilastir: 'Cevap anahtarıyla karşılaştır', karsilastirGizle: 'Cevap anahtarını gizle', vakaKaydet: 'Vakalarım\'a kaydet', testeDon: 'Teste dön',
    kayitKimlik: 'Sanal kabin · {ad}', kayitNot: 'Sanal kabin alıştırması (kurgusal vaka).', kaydedildiVaka: 'Vakalarım\'a kaydedildi', kayitHata: 'Kaydedilemedi.',
    cevapBaslik: 'Cevap anahtarı', puan: '{n} ölçümden {d} doğru', gercekOdyogram: 'Gerçek odyogram', senin: 'Senin', gercek: 'Gerçek',
    gercekKonusma: 'Gerçek SRT: sağ {s}, sol {l} dB (vakanın saf ses ortalamasından).',
    uyumBaslik: 'SRT ile saf ses ortalaması uyumu', uyumVar: 'SSO {sso}, SRT {srt} dB: uyumlu (beklenen +5 / −10 dB).', uyumYok: 'SSO {sso}, SRT {srt} dB: uyumsuz; eşikleri ya da maskelemeyi gözden geçir.',
    hatalar: 'Saf ses: düzeltilecek noktalar', hataYok: 'Bütün noktalar doğru.', olculmedi: 'ölçülmedi',
    uyari: 'Vakalar kurgusaldır; hastanın yanıtları şematik bir modelle üretilir. Kelimeler örnek amaçlıdır, standart (fonetik dengeli) bir liste değildir. Odyometre paneli özgün bir tasarımdır, hiçbir gerçek cihazın kopyası değildir.',
    m_ozel: 'Özel testler ▸', m_temel: '◂ Temel', m_weber: 'Weber', m_stenger: 'Stenger', m_ablb: 'ABLB', m_sisi: 'SISI', m_erime: 'Ton erimesi',
    u_kesikli: 'Kesikli', u_surekli: 'Sürekli', kesikliAd: 'Kesikli ya da sürekli ton', sync: 'SYNC', syncAd: 'Sync: maskeleme Kanal 1 ile birlikte artar ve azalır',
    bos: 'BOŞ', bosAd: 'Boş sunum: ton vermeden hastanın yanıtını gözle', sa: 'SA', saAd: 'Serbest alan (hoparlör)', serbestAlan: 'Serbest alan',
    tf: 'Talk forward', tb: 'Talk back', tfAd: 'Talk forward: hastaya mikrofondan yönerge ver', tbAd: 'Talk back: kabindeki hastayı dinle',
    kanal2Ton: 'KANAL 2 · TON (karşı kulak)',
    yonergeVerildi: 'Yönerge verildi: “Kulaklıklardan bip bip sesler gelecek. Sesi her duyduğunuzda, çok az duysanız bile düğmeye basın; ses bitince parmağınızı çekin.”',
    tamam: 'Tamam, anladım.', neYapayim: 'Ne yapmam gerekiyor?', yonergeIpucu: 'Hasta ne yapacağını bilmiyor gibi. Önce TALK FORWARD ile yönerge ver.',
    tbIpucu: 'Hasta bir şey söylüyor; duymak için TALK BACK’i aç.', tbBalon: '…',
    kisaTon: 'Ton 300 ms’den kısa sürdü; hasta algılayamamış olabilir. TON’u biraz daha uzun basılı tut.', uzunTon: 'Ton 3 sn’den uzun sürdü; sunum süresi 300 ms ile 3 sn arasında olmalı.',
    bosYanit: 'Ton vermediğin hâlde hasta yanıt verdi.', bosYok: 'Boş sunum: hasta yanıt vermedi.',
    yfKaydedildi: 'Kaydedildi (yüksek frekans, odyograma çizilmez): {n} · {db} dB',
    w_duymuyor: 'Hiçbir şey duymuyorum.', w_orta: 'Ortada, başımın içinde duyuyorum.', w_sag: 'Sağ kulağımda duyuyorum.', w_sol: 'Sol kulağımda duyuyorum.',
    ab_sag: 'Sağdaki daha yüksek.', ab_sol: 'Soldaki daha yüksek.', ab_esit: 'İkisi aynı yükseklikte.', ab_tek: 'Yalnızca bir taraftan duydum.',
    ablbKayit: 'ABLB eşleşmesi kaydedildi: sağ {s} · sol {l} dB ({f} Hz)', ablbSil: 'Son ABLB eşleşmesi silindi.',
    ablbUygunDegil: 'ABLB için bu frekansta bir kulak normal olmalı ve iki kulak arasında 25–55 dB fark bulunmalı (kaydettiğin eşiklere göre).',
    ablbMerdiven: 'ABLB · {f} Hz', ablbBos: 'Eşleşme yok: iki kulağın gürlüğü eşit olunca STORE.',
    sisiBasla: 'SISI: 20 artım veriliyor (hızlandırılmış)…', sisiSayim: 'SISI · {n}/20 artım · {y} yanıt', sisiSonuc: 'SISI {kulak} {f} Hz: 20 artımda {y} yanıt = %{p}',
    sisiUyari: 'SISI eşiğin 20 dB üstünde (20 dB SL) yapılır; kaydettiğin eşik {e} dB, şu an {db} dB.', sisiEsikYok: 'Bu frekansta kayıtlı eşik yok; SISI eşiğin 20 dB üstünde yapılır.',
    erimeBasla: 'Sürekli ton başladı (60 sn, hızlandırılmış). Hasta duydukça lamba yanar.', erimeSayim: 'Ton erimesi · {db} dB · {sn} sn',
    erimeBirakti: 'Hasta {sn}. saniyede düğmeyi bıraktı: tonu kesmeden şiddeti 5 dB artır.', erimeTamam: 'Hasta {db} dB’de 60 sn boyunca duydu.', erimeDuymuyor: 'Hasta bu düzeyde tonu duymuyor.', erimeDurdu: 'Ton durduruldu.',
    stengerUyari: 'Stenger için bu frekansta iki kulak arasında en az 20 dB fark olmalı (kaydettiğin eşiklere göre).',
    ozelStore: 'Bu testte sonuçlar kendiliğinden kaydedilir; yorumunu sonuç formunda seç.',
    ipucu_weber: 'Kemik vibratörü alında. Tonu ver, hastaya sesi nerede duyduğunu sor (TALK BACK açık olmalı).',
    ipucu_stenger: 'Kanal 1 seçili kulağa, Kanal 2 karşı kulağa; TON ikisini aynı anda verir. Kötü kulağa beyan edilen eşiğin 10–20 dB altı, iyi kulağa eşiğin 10–20 dB üstü. Yanıt yoksa Stenger pozitif.',
    ipucu_ablb: 'Kanal 1 seçili kulağa, Kanal 2 karşı kulağa; TON ikisini sırayla verir. Normal kulağa 20 dB SL ile başla, diğer kulağı hasta “aynı” diyene dek ayarla ve STORE; sonra normal kulağı 20 dB artır.',
    ipucu_sisi: 'Eşiğin 20 dB üstünde sürekli ton; TON 20 tane 1 dB’lik artım verir. Yanıt verilen artımların yüzdesi SISI skorudur (%70 üstü pozitif).',
    ipucu_erime: 'Eşiğin 5 dB üstünde sürekli ton (TON başlatır ve durdurur). Hasta düğmeyi bırakırsa tonu kesmeden 5 dB artır; 60 sn duyduğu düzey eksi eşik = ton erimesi.',
    ozelBaslik: 'Ek ve özel testler', ozelYorum: 'Yorumunu seç', kayitYok: 'Kayıt yok', yanitVarK: 'yanıt var', yanitYokK: 'yanıt yok',
    s_bos: '—', s_orta: 'Ortada', s_sag: 'Sağa lateralize', s_sol: 'Sola lateralize', s_poz: 'Pozitif', s_neg: 'Negatif',
    s_var: 'Recruitment var', s_yok: 'Recruitment yok', s_decr: 'Decruitment', s_uyg: 'Uygulanamaz',
    s_sisiPoz: 'Pozitif (%70 üstü)', s_sisiNeg: 'Negatif (%0–70)', s_eNormal: 'Normal (0–15 dB)', s_eKoklear: 'Koklear (15–30 dB)', s_eRetro: 'Retrokoklear (30 dB ve üstü)',
    erimeSatir: '{kulak} {f} Hz: {db} dB’de 60 sn (eşik {e} → erime {x} dB)', esikYok: 'eşik kaydedilmedi',
    yfBaslik: 'Yüksek frekans (dB HL)', saBaslik: 'Serbest alan (dB HL)', yonergeVar: 'Yönerge teste başlamadan verildi.',
    yonergeYok: 'Yönerge verilmeden {n} sunum yapıldı; önce yönerge verilir, sonra test başlar.',
    araGerek: '{k} {f} Hz: komşu frekanslar arasında 25 dB ya da daha fazla fark var, ara frekansa bakılmalıydı (gerçek ≈ {db} dB).',
    araYanlis: '{k} {f} Hz ara frekans: senin {s}, gerçek ≈ {db} dB.', ekBaslik: 'Ek testler', yfGercek: 'Yüksek frekans gerçek eşikler: sağ {s}; sol {l}',
    ozelUyari: 'Eşik üstü testlerde (SISI, ton erimesi, ABLB, Stenger) karşıya geçiş hesaba katılmaz; yüksek frekans, ara frekans ve eşik üstü değerler şematiktir.',
    kaynakNot: 'Konuşma testleri: Odyolojide Laboratuvar Uygulamaları ders notu, Konuşma Odyometrisi (ODY 104). Test sırası, yönerge, sunum süresi, ara frekanslar, warble ve yanlış yanıtlar: aynı dersin saf ses notu. ABLB, SISI, ton erimesi (Carhart) ve fonksiyonel kayıp: Davranışsal Testler ders notu. Weber: Odyolojide Ayırıcı Tanı ders notu. Stenger: Interacoustics Academy, Stenger test. Saf ses ve maskeleme: sanal hasta ile aynı kaynaklar.'
  },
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
