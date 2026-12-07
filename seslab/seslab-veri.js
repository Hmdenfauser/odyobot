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
  /* ---------- Çocukta işitsel gelişim (#seslab/gelisim, 2026-12-07, seslab/gelisim.js) ----------
     Cümle–kaynak listesi (proje sahibinin Drive'daki ders notları; "Akılda tut" satırları bu bilgilerin özetidir, yeni bilgi içermez):
     [RC]  Davranışsal Testler 3. hafta "Yaşamın ilk yıllarında işitsel refleksler ve cevaplar" (Yıldırım Gökay; Northern ve Downs 1991, Katz, Sennaroğlu):
           refleksler ve dB düzeyleri, 72 dB, 80–90 dB, işitsel cevapların gelişimi (0–4 / 4–7 / 7+ ay), lokalizasyon özeti (4–7 … 21–24 ay, dB SPL),
           minimum cevap düzeyleri tablosu (gürültü / warble / konuşma, dB HL), refleksif (ilk 6 ay) ve bilinçli işitme dönemi (7. ay), oyun odyometrisi 2,5/3–5 yaş.
     [EM]  Pediatrik Odyoloji "Embriyoloji ve işitsel refleksler": 20. hafta sese tepki, 25. hafta Corti organı; emme refleksi 0–6 ay en güvenilir.
     [BOA] Davranışsal Testler 5. hafta: BOA 0–4 ay, VRA 5–24 ay, oyun odyometrisi 24 ay+; 0–6 ay AEP (ABR/ASSR); emme refleksi eşiğe yakın.
     [VRA] Davranışsal Testler 6. hafta: VRA 5–36 ay, 5–6 aylıkken baş çevirme.
     [DG]  Dil Gelişimi aşamalar (Altınyay, 31.10.23): dönemler, 0–3 / 6–9 / 9–12 / 12–18 ay, 18 ay–2 / 2–3 / 3–4 / 5–6 yaş, alıcı–ifade edici dil tablosu,
           9. ayda anlama, 10–13 ayda ilk sözcük, Benedict 1979 (50 sözcük).
     [IA1] İşitsel Algı Gelişimi I (Sendesen): 35. hafta 250/500 Hz ayrımı, annenin sesini ayırt etme, miyelinizasyon ve elektrofizyolojik olgunlaşma,
           gürültüde eşikler 5–6 yaş, 3–5 ayda koşullu baş çevirme.
     [IA2] İşitsel Algı Gelişimi II: Fark etme → Ayırt etme → Tanıma → Anlama (Erber ve Alencewicz 1976; Estabrooks ve Marlowe 2000; Flexer ve Richards 1999).
     [TR]  İşitme Taramaları 7. ders: okul öncesi/okul çağı taramalarında asıl hedef 4–7 yaş; Türkiye'de 2015'ten beri ilkokul 1. sınıf taraması.
     Not: Ders notlarında yaş sınırları kaynağa göre farklı (refleks notu 0–4 / 4–7 ay, dil notu 0–3 / 4–6 ay, eşik tablosu 0–4 / 4–6 / 6–8 ay); her satırda notun kendi aralığı yazıyor. */
  gelisim: {
    sekmeYas: 'Yaş yaş', sekmeBul: 'Sesi bulma', sekmeRefleks: 'Refleksler', sekmeBasamak: 'Basamaklar',
    giris: 'Bir yaşa dokun: bebeğin sese nasıl tepki verdiğini, ne söylediğini, ne anladığını ve hangi testle değerlendirildiğini gör. Ders notlarında yaş aralıkları kaynağa göre biraz farklı; her satırda notun kendi aralığı yazıyor.',
    yasSec: 'Yaş seç', oynat: 'Oynat', duraklat: 'Duraklat', tekrar: 'Baştan oynat',
    etTepki: 'Sese tepkisi', etSoyler: 'Ne söyler (ifade edici dil)', etAnlar: 'Ne anlar (alıcı dil)', etEsik: 'En küçük tepki düzeyi', etTest: 'Hangi test', etNot: 'Bilmen gereken', etIpucu: 'Akılda tut',
    canvasYas: 'Bebeğin sese tepkisini gösteren canlandırma',
    evreler: [
      { id: 'karin', yas: 'Anne karnı', ad: 'Anne karnı', sahne: 'karin', balon: '', yetiskin: '',
        tepki: '20. haftada fetüs sesli uyaranlara tepki verebilir hâle gelir; 25. haftada Corti organı erişkindeki yapısına ulaşır. 35. gebelik haftasında fetüs 250 Hz ve 500 Hz tonlarını ayırt edebilir.',
        soyler: '', anlar: 'Yenidoğan, annesinin sesini başkalarının sesinden ayırt eder.',
        esik: '', test: '',
        not: 'Bebek anne karnında annesinin kalp atışlarının ve iç organlarının oluşturduğu yaklaşık 72 dB\'lik sese maruz kalır ve bu sese duyarlılık geliştirir.',
        ipucu: 'Anne karnı 72 dB\'lik bir oda: bu yüzden yenidoğanda refleks görmek için 72 dB\'den yüksek, en az 80–90 dB ses gerekir.' },
      { id: 'a0', yas: '0–4 ay', ad: '0–4 ay', sahne: 'refleks', balon: 'gu', yetiskin: '',
        tepki: '0–4 ay: tepkiler refleks niteliğinde (göz kırpma, göz açma, uykudan uyanma). Uyurken gürültülü ortamda 90 dB SPL, sessiz ortamda 50–70 dB SPL sese uyanır. Ani ve yüksek bir ses duyunca irkilir, göz kırpar; seslenilince ağlamayı keserek ya da hareketleriyle tepki verir.',
        soyler: '0–3 ay: önce yalnızca ağlayarak ses çıkarır, sonra ağlamadan da ses çıkarır. Memnuniyet sesleri ("gu" vb.) çıkarır, farklı ihtiyaçlarında farklı ağlar. Gıgıldama dönemi 2–3 ay.',
        anlar: '0–3 ay: konuşulunca susar ya da gülümser; sesinizi tanıyormuş gibi görünür, ağlıyorsa susar; sese yanıt olarak emmesini azaltır ya da artırır. Annesinin sesine gülerek ya da ağlayarak tepki verir.',
        esik: '0–4 ay: gürültü 40, warble ton 70, konuşma 45 dB HL.',
        test: 'Davranışsal gözlem odyometrisi (BOA, 0–4 ay). 0–6 ay arasında eşik için asıl olarak ABR ve ASSR kullanılır.',
        not: 'İlk 6 ay refleksif işitme dönemidir. Moro refleksi 4. aydan sonra kaybolur. Emme refleksi 0–6 ay arasında en güvenilir cevaptır, çünkü eşiğe yakın düzeyde görülebilir.',
        ipucu: '"Refleks bebek": sesi duyar, irkilir ya da göz kırpar ama sesin nereden geldiğini aramaz. Dört aya kadar refleks, dört aydan sonra baş çevirme.' },
      { id: 'a4', yas: '4–7 ay', ad: '4–7 ay', sahne: 'yan', balon: 'agu', yetiskin: '',
        tepki: '3–4 ay: ses kaynağına doğru başını çevirmeye başlar (50–60 dB SPL). 4–7 ay: başını ses kaynağına doğru çevirir ama aşağı–yukarı ayrımını yapamaz (40–50 dB SPL).',
        soyler: 'Mırıldanma dönemi (4–6 ay): "p, b, m" gibi sessizleri içeren, konuşmaya benzer sesler çıkarır; yalnızken ya da oyun oynarken "agu" gibi sesler çıkarır; heyecanını ve memnuniyetsizliğini sesle belli eder.',
        anlar: '4–6 ay: gözlerini sesin geldiği tarafa oynatır; sesinizdeki ton değişikliklerine yanıt verir; ses çıkaran oyuncakları fark eder; müziğe dikkat kesilir.',
        esik: '4–6 ay: gürültü 45, warble ton 50, konuşma 25 dB HL.',
        test: '5–6 aylıkken başını ses kaynağına çevirebildiği için görsel pekiştireçli odyometri (VRA) başlar: 5–24 ay (VRA notunda 5–36 ay).',
        not: 'Koşullu baş çevirme davranışı yaklaşık 3–5 aylıkken ortaya çıkar; VRA bu davranışı ışıklı oyuncakla ödüllendirerek kullanır.',
        ipucu: '"Yana bakan bebek": yalnızca sağa ya da sola döner; aşağıdaki ve yukarıdaki sesi ayırt edemez.' },
      { id: 'a7', yas: '7–9 ay', ad: '7–9 ay', sahne: 'asagi', balon: 'tata bibibi', yetiskin: '',
        tepki: '7. ayda boyun kasları yeterli kuvvete ulaşır ve sesin geldiği tarafa doğrudan döner. 7–9 ay: ses kaynağını yanda doğrudan, aşağıda dolaylı bulur (önce yana, sonra aşağı bakar). Göz seviyesinin üstünden gelen seslere bakamaz.',
        soyler: '6–9 ay: iki heceden oluşan sesler çıkarabilir; sıra alarak yetişkinle "karşılıklı konuşur"; biri ona seslenince o sesleri kendi çıkarabildiği seslerle taklit eder. Mırıldanmanın tekrarı dönemi 7–10 ay ("tata upup bibibibi" gibi uzun ve kısa ses grupları).',
        anlar: '6–9 ay: yanı başındaki kişilerin konuşmalarını fark eder; tanıdık birini görünce gülümser ve ses çıkarır. Sözcükleri yaklaşık 9. ayda anlamaya başlar.',
        esik: '6–8 ay: gürültü 25, warble ton 45, konuşma 20 dB HL. 8–10 ay: 20, 35, 10 dB HL.',
        test: 'Görsel pekiştireçli odyometri (VRA).',
        not: 'Bilinçli işitme dönemi 7. aydan itibaren başlar: bebek duyduğu sesleri beyinde birleştirmeye, saklamaya, tanımaya ve yeni seslerle kıyaslamaya başlar.',
        ipucu: '7–9 ay: yan doğrudan, aşağı dolaylı (önce yana, sonra aşağı), yukarı yok.' },
      { id: 'a9', yas: '9–13 ay', ad: '9–13 ay', sahne: 'dogru', balon: 'anne', yetiskin: 'Baba nerede?',
        tepki: '9–13 ay: ses kaynağının yönünü ve yerini doğrudan bulur (25–30 dB SPL); yan ve aşağıdaki sese doğrudan döner. Konuşan kişiyi görmese bile onu fark ettiğini belli eder.',
        soyler: '9–12 ay: yetişkinlerinkine benzer ses tonu kalıpları kullanır; bilinçli olarak "anne", "baba" der; seslerle eşleşen hareketleri taklit eder (güle güle diye el sallama). Jargon dönemi 11–14 ay. İlk sözcükler 10–13 ay civarında.',
        anlar: 'Henüz konuşmayan bir çocuğa "Baba nerede?" diye sorulunca babasını gösterebilir. İlk sözcüklerini söylediği dönemde ortalama 50 sözcüğü anlar.',
        esik: '8–10 ay: gürültü 20, warble ton 35, konuşma 10 dB HL. 10–14 ay: 20, 30, 10 dB HL.',
        test: 'Görsel pekiştireçli odyometri (VRA).',
        not: 'Benedict\'e (1979) göre çocuklar 10 sözcük söylemeden önce yaklaşık 50 sözcüğü anlar: alıcı dil ifade edici dilden önce gelişir.',
        ipucu: 'Önce anlar, sonra söyler: "Baba nerede?" deyince gösterir, ama "baba"yı daha yeni söylemeye başlar.' },
      { id: 'y1', yas: '1–2 yaş', ad: '1–2 yaş', sahne: 'yukari', balon: 'daha mama', yetiskin: 'Topa vur!',
        tepki: '13–16 ay: sesin yönünü doğrudan bulur, yukarıda olduğunu dolaylı bulur (25–30 dB SPL). 16–21 ay: sinyalin yerini bulur. 21–24 ay: ses kaynağının yerini her yönde doğrudan bulur.',
        soyler: '12–18 ay (tek sözcük dönemi): anlaşılır birkaç kelimeyi yerinde kullanır; sözcükleri taklit eder (su için "bu" diyebilir); kullandığı sözcüklerin çoğu isimdir. 18 ay–2 yaş (iki sözcüklü ifadeler): yaklaşık 25 sözcüğü tutarlı kullanır; iki kelimeyi yan yana söyler ("daha mama", "süt yok").',
        anlar: 'Sorulunca vücudundaki bazı yapıları gösterir ("burun, dudak"); basit komutları yerine getirir ve basit soruları anlar ("topa vur, bebeği öp, ayakkabın nerede?"). Anlayabildiği sözcük sayısı söyleyebildiğinden fazladır.',
        esik: '14–20 ay: gürültü 20, warble ton 25, konuşma 10 dB HL. 20–24 ay: 15, 25, 10 dB HL.',
        test: 'Görsel pekiştireçli odyometri (VRA); 24 ay ve sonrası şartlandırılmış oyun odyometrisi.',
        not: '',
        ipucu: 'Sesi bulma sırası: önce yan, sonra aşağı, en son yukarı. Yukarıdaki sesi ancak 13–16 ayda (dolaylı) bulmaya başlar.' },
      { id: 'y2', yas: '2–3 yaş', ad: '2–3 yaş', sahne: 'cocuk', balon: '', yetiskin: 'Kitabı al ve masanın üstüne koy.',
        tepki: '',
        soyler: 'Sözcük dağarcığında ve dil bilgisinde çok yoğun gelişme görülür; bildiği kelimelerle iki, üç, dört sözcüklü basit cümleler kurar; konuşması oldukça anlaşılırdır; hatalar yapsa da bir tekerlemeyi ezberleyebilir.',
        anlar: 'Anlamdaki farklılığı algılar ("git–dur, iç–dış, büyük–küçük, üst–alt"); iki isteği birden yerine getirir ("kitabı al ve masanın üstüne koy").',
        esik: '',
        test: 'Şartlandırılmış oyun odyometrisi (2,5/3–5 yaş arasında uygulanabilir).',
        not: '',
        ipucu: '2–3 yaş = iki adımlı komut: "al ve koy".' },
      { id: 'y3', yas: '3–4 yaş', ad: '3–4 yaş', sahne: 'cocuk', balon: 'Kim? Ne? Nerede?', yetiskin: '',
        tepki: 'Diğer odadan seslendiğinizde sizi duyar; televizyon ya da radyodaki sesi diğer aile bireyleriyle aynı yükseklikte duyar.',
        soyler: 'Üç ve daha fazla sözcüklü cümleler kurar; ne, kim, nerede, hangisi gibi soru kalıplarını kullanır; sorulunca adını ve soyadını söyler; fısıldayabilir ya da bağırabilir; aile dışındakiler de konuşmasını anlar.',
        anlar: 'Basit soruları anlar ("kim?, ne?, nerede?, neden?").',
        esik: '',
        test: 'Şartlandırılmış oyun odyometrisi.',
        not: '',
        ipucu: '3–4 yaştaki çocuk televizyonu ailesiyle aynı seste dinler: hep sesi açtırıyorsa işitmesini sor.' },
      { id: 'y4', yas: '4–6 yaş', ad: '4–6 yaş', sahne: 'cocuk', balon: 't-o-p = top', yetiskin: '',
        tepki: '4–5 yaş: evde ve okulda konuşulanların çoğunu duyar ve anlar; kısa bir masalı dikkatle dinler ve hakkındaki basit sorulara yanıt verir. Gürültüde elde edilen eşikler 5–6 yaşa kadar yetişkinlerinkine benzemez.',
        soyler: 'Ayrıntılı cümleler kurar, konuya sadık hikâyeler anlatır. Beş yaşından itibaren seslerin kelimeleri oluşturduğunu bilir (t-o-p = top), kafiyeli kelimeleri bulur (bal–sal–dal), aynı sesle başlayan kelimeleri belirler.',
        anlar: 'Kelimelerin farklı anlamları olabileceğini bilir ("yaz").',
        esik: '',
        test: 'Yaşa göre oyun odyometrisi ya da saf ses odyometrisi. Okul öncesi ve okul çağı taramalarında asıl hedef 4–7 yaştır; Türkiye\'de 2015\'ten beri ilkokul 1. sınıf öğrencileri işitme taramasına dahil.',
        not: '',
        ipucu: 'Kulak doğumda hazır, beyin rötuşta: gürültüde dinleme 5–6 yaşa kadar yetişkin düzeyine gelmez.' }
    ],
    /* Sesi bulma: [RC] "Özetle" listesi. d = doğrudan, i = dolaylı (önce yana, sonra hedefe), y = yalnızca yana döner (yeri bulamaz), r = refleks (aramaz) */
    bulBaslik: 'Bebek sesi nereden bulur?',
    bulGiris: 'Bir yaş ve sesin yerini seç. Bebek ya doğrudan döner, ya önce yana sonra hedefe döner (dolaylı), ya da yalnızca yana döner.',
    bulYan: 'Yanda', bulAsagi: 'Aşağıda', bulYukari: 'Yukarıda', bulKonum: 'Sesin yeri', bulYas: 'Yaş',
    bulD: 'doğrudan bulur', bulI: 'dolaylı bulur (önce yana, sonra hedefe)', bulY: 'yalnızca yana döner, yerini bulamaz', bulR: 'aramaz (refleks dönemi)',
    bulTabloBaslik: 'Özet tablo', bulTabloNot: 'Doğrudan: ✓  Dolaylı: ↳  Yalnızca yana: ↔  Aramaz: –',
    bulIpucu: 'Akılda tut: önce YAN (4–7 ay), sonra AŞAĞI (7–9 ay dolaylı, 9–13 ay doğrudan), en son YUKARI (13–16 ay dolaylı, 16 ay sonrası doğrudan). Bebek yerdeki oyuncağı tavandaki lambadan önce bulur.',
    canvasBul: 'Bebeğin başını ses kaynağına çevirmesini gösteren canlandırma',
    // Her satır: yaş|yan|aşağı|yukarı|ses düzeyi (d doğrudan, i dolaylı, y yalnızca yana, r aramaz)
    bulSatirlar: '0–4 ay|r|r|r|Uyurken sessiz ortamda 50–70 dB SPL sese uyanır\n4–7 ay|d|y|y|40–50 dB SPL (3–4 ayda 50–60)\n7–9 ay|d|i|y|\n9–13 ay|d|d|y|25–30 dB SPL\n13–16 ay|d|d|i|25–30 dB SPL\n16–21 ay|d|d|d|25–30 dB SPL\n21–24 ay|d|d|d|',
    /* Refleksler: [RC], [EM], [BOA] */
    refBaslik: 'Yüksek sese verilen refleksler',
    refGiris: 'Bir reflekse dokun, bebekte nasıl göründüğünü gör. Çubuklar refleksi ortaya çıkaran ses düzeyini gösterir.',
    refSkala: 'Refleksi ortaya çıkaran ses düzeyi (dB)', refKarin: 'Anne karnı ≈72 dB',
    refIpucu: 'Akılda tut: Anne karnı 72 < Moro ve durma 80–90 < irkilme 90–110 < göz kırpma (auropalpebral) 105–115 dB. En yüksek ses gözü kapatır ve göz kırpma ömür boyu kalır. Tek istisna emme: eşiğe yakın düzeyde görülür, bu yüzden en güvenilir cevaptır.',
    refNot: 'Auropalpebral refleks, Moro refleksi, kol-bacak ya da solunum değişiklikleri eşik değil, eşik üstü düzeylerde görülür. Auropalpebral refleks işitme kayıplı bebekte de görülebilir; birkaç güvenilir yanıt alındıktan sonra değerlendirilmelidir.',
    canvasRef: 'Seçilen refleksi gösteren bebek canlandırması',
    refleksler: [
      { id: 'moro', ad: 'Moro refleksi', db: '80-90', yas: '0–4 ay; 4. aydan sonra kaybolur',
        metin: 'Ani bir sese maruz kalınca kollar açılır, ardından kucaklama hareketindeki gibi birbirine yaklaşır. 4. aydan sonra sürmesi ya da asimetrik olması patoloji işareti olabilir; santral sinir sisteminde ağır hasarda görülmez.' },
      { id: 'durma', ad: 'Durma (cessation) refleksi', db: '80-90', yas: '',
        metin: 'Uyarı sonrası bebeğin hareketliliği azalır; örneğin ağlayan bebek sesi duyunca susar.' },
      { id: 'irkilme', ad: 'İrkilme (startle) refleksi', db: '90-110', yas: '',
        metin: 'Yüksek şiddette sese karşı bütün vücuttaki fleksör kasların aniden kasılmasıdır. Moro refleksiyle karıştırılır ama oluşumu farklıdır.' },
      { id: 'apr', ad: 'Auropalpebral (göz kırpma) refleksi', db: '105-115', yas: '0–4 ayda başlar; ömür boyu sürer',
        metin: 'İnferior kollikulus bağlantısıyla orbicularis oculi kasları kasılır ve göz kapanır. Korunma refleksi olarak da bilinir.' },
      { id: 'yonelme', ad: 'Yönelme (orienting) refleksi', db: '', yas: '',
        metin: 'Ani ve yüksek ses karşısında gözler açılır, pupiller genişler. Hızlı hareket eden çocuğun birden durması ya da duran çocuğun hareketlenmesi biçiminde görülebilir.' },
      { id: 'emme', ad: 'Emme refleksi', db: 'esik', yas: '0–6 ay en güvenilir cevap',
        metin: 'Sesi algılayınca emme durabilir ya da sakin bebek emmeye başlayabilir. Diğer reflekslerden farklı olarak eşiğe yakın düzeyde görülebilir. Beslenmenin sonunda test edilir (başında aç olduğu için sese tepki olarak emmeyi bırakmayabilir).' },
      { id: 'nefes', ad: 'Derin nefes alma cevabı', db: '', yas: '',
        metin: 'Uyarıyı duyan bebeğin solunum ritmi bozulur ya da çok derin nefes almaya başlar.' }
    ],
    refEsikYazi: 'eşiğe yakın',
    /* Basamaklar: [IA2] ve olgunlaşma [IA1] */
    basBaslik: 'İşitsel beceri basamakları',
    basGiris: 'İşitsel beceriler dört basamakta gelişir. İlk basamak olmadan son basamağa ulaşılamaz.',
    basamaklar: [
      { id: 'fark', ad: 'Fark etme', en: 'Detection', soru: 'Ses var mı?',
        metin: 'Bir sesin varlığını ya da yokluğunu belirleme. Çocuk sesi fark eder ama ne anlama geldiğini bilmeyebilir.',
        ornek: 'Sesin kaynağını gözleriyle arama, başını çevirme, etkinliği durdurma, sessizleşme, irkilme.' },
      { id: 'ayirt', ad: 'Ayırt etme', en: 'Discrimination', soru: 'Aynı mı, farklı mı?',
        metin: 'İki sesin benzerliğini ya da farklılığını ayırma; şiddet, frekans, süre ve tını farklarına bakılır. Farklı seslere farklı tepkiler verir.',
        ornek: 'Kalın mı ince mi, yüksek mi alçak mı, kelimeler aynı uzunlukta mı?' },
      { id: 'tanima', ad: 'Tanıma', en: 'Identification', soru: 'Bu ne?',
        metin: 'Duyulan uyaranı gösterebilme, tekrar edebilme ve yazabilme. Kelime hazinesinin, farklı anlamların ve kavramların öğrenilmesi bu basamaktadır.',
        ornek: 'Söylenen nesnenin resmini gösterme, duyduğu kelimeyi tekrar etme.' },
      { id: 'anlama', ad: 'Anlama', en: 'Comprehension', soru: 'Ne demek?',
        metin: 'Son basamak: akustik mesajın anlamını kavrama.',
        ornek: 'Sözel bir yönergeyi yerine getirme, bir hikâye hakkındaki soruları yanıtlama, bir kelimenin karşıtını söyleme.' }
    ],
    basIpucu: 'Akılda tut: Var mı? → Aynı mı? → Bu ne? → Ne demek?',
    olgBaslik: 'Kulak hazır, beyin yıllarca olgunlaşır',
    olgGiris: 'İşitsel sistem doğumda tamamlanır ve çalışmaya başlar; ama rötuşlar çocukluk ve ergenlik boyunca sürer.',
    // Her satır: yaş|açıklama
    olgunlasma: '≈1 ay|İşitsel sinirden yetişkine benzer cevaplar (amplitüd ve latans).\n≈6 ay|İşitsel sinirin ve beyin sapının miyelinizasyonu tamamlanır.\n≈1 yaş|Beyin sapından yetişkine benzer cevaplar (ABR).\n5 yaş|Beyin sapından işitsel kortekse uzanan yolların miyelinizasyonu 5 yaşa kadar sürer.\n5–6 yaş|Gürültüde elde edilen eşikler yetişkinlere benzer hâle gelir.\n10–14 yaş|Orta latans yanıtları (işitsel korteks) olgunlaşır.\n15–20 yaş|P300 olgunlaşması ve korpus kallozum miyelinizasyonu 15–20 yaşa kadar sürer.',
    olgIpucu: 'Akılda tut: olgunlaşma aşağıdan yukarıya ilerler: sinir (1 ay) → beyin sapı (1 yaş) → korteks yolları (5 yaş) → korteks (10–14 yaş) → P300 (15–20 yaş).',
    uyari: 'Yaş sınırları ortalamadır; çocuktan çocuğa ve kaynaktan kaynağa değişir. Bu sayfa öğretim içindir, tanı koymaz.',
    kaynakNot: 'Kaynaklar: Davranışsal Testler ders notları (Yaşamın ilk yıllarında işitsel refleksler ve cevaplar; Davranışsal gözlem ve görsel pekiştireçli odyometri; Northern ve Downs 1991), Pediatrik Odyoloji (Embriyoloji ve işitsel refleksler), Dil Gelişimi (aşamalar; Benedict 1979), İşitsel Algı Gelişimi I–II (Erber ve Alencewicz 1976), İşitme Taramaları.'
  },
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
  /* Ses düzeyi ölçer (#seslab/olcer, 2026-12-07; seslab/olcer.js). Cümle–kaynak listesi:
     [DN1] Endüstriyel Odyoloji, "Ses Yalıtımı, SLM ve Gürültü Ölçümü" (Öğr. Gör. V. Tutar): SLM tanımı ve parçaları (sl. 11–12),
           Slow zaman sabiti 1 sn, Impulse 35 ms, Peak/Hold (sl. 17–18), A/B/C/D filtreleri ve lineer (sl. 20), SLM türleri (sl. 22–24),
           kalibratör 1000 Hz 94 dB (sl. 29), Leq (sl. 52), L10/L50/L90 (sl. 54–55), Lmax/Lmin (sl. 56), arka plan düzeltmesi (sl. 73, 86).
     [DN2] Endüstriyel Odyoloji, "Ses ve Gürültü Kaynakları": örnek seslerin dB karşılıkları (sl. 7–9), WHO önerileri (sl. 23, 25),
           her 3 dB gücü iki katına çıkarır, 10 dB on kat, mesafe iki katına çıkınca 6 dB azalır, 100 dB + 100 dB = 103 dB (sl. 26–27).
     [DN3] Endüstriyel Odyoloji, "İşitmenin Korunması ve Koruyucu Ekipmanlar": 80 dB(A) en düşük, 85 dB(A) en yüksek eylem değeri,
           85 dB(A) ve üstünde işitme koruma programı ve periyodik ölçüm zorunlu (sl. 18, 61, 94).
     [Y1]  Çalışanların Gürültü ile İlgili Risklerden Korunmalarına Dair Yönetmelik (RG 28721, 28.07.2013) md. 5: LEX,8saat 80 / 85 / 87 dB(A);
           tepe 135 / 137 / 140 dB(C). LEX,8saat TS 2607 ISO 1999'a göre (eşit enerji).
     [DN1'] Aynı ders notu sl. 51, 59, 83: 1/1 oktav bantları (63–8000 Hz) ve frekans analizörü.
     [S1]  IEC 61672-1:2013: A, C ve Z frekans ağırlıklamaları ile F (125 ms) ve S (1 s) zaman ağırlıkları; B ve D bu standartta yok.
           Ağırlıklama eğrilerinin formülleri bu standarttan (B eğrisi eski IEC 651'den).
     [S2]  Kardous CA, Shaw PB (2014, 2016) NIOSH; JASA 135:EL186 ve J Acoust Soc Am 140:EL327: akıllı telefon ses ölçerleri IEC 61672
           toleranslarını karşılamak üzere yapılmamıştır; kalibrasyon ve harici mikrofon doğruluğu artırır.
     Yönetici düzenler: icerik/sl.olcer. */
  olcer: {
    sekmeOlc: 'Ölç', sekmeDoz: 'Doz hesabı', sekmeDb: 'dB hesabı',
    baslat: 'Ölçmeye başla', durdur: 'Durdur', sifirla: 'Sıfırla',
    izinBekle: 'Mikrofon izni bekleniyor…',
    izinYok: 'Mikrofona erişilemedi. Tarayıcı ayarlarından bu site için mikrofon iznini açıp yeniden dene.',
    desteklenmiyor: 'Bu tarayıcı mikrofonla ölçümü desteklemiyor.',
    olcuyor: 'Ölçülüyor. Ses kaydedilmez ve hiçbir yere gönderilmez; yalnızca telefonda hesaplanır.',
    hazir: 'Ölçmeye başlayınca telefon mikrofon izni ister.',
    anlik: 'Anlık düzey',
    hizli: 'Hızlı (F)', yavas: 'Yavaş (S)',
    agirlikBaslik: 'Frekans ağırlıklaması',
    zamanBaslik: 'Zaman ağırlığı',
    benzer: 'Benzer ses: {ses}',
    altinda: 'En sessiz örnekten de düşük',
    grafikBaslik: 'Son 60 saniye',
    istatistikBaslik: 'Bu ölçümün özeti',
    sure: 'Süre', leq: 'Leq (eş değer sürekli düzey)', lmax: 'Lmax', lmin: 'Lmin', l10: 'L10', l50: 'L50', l90: 'L90',
    istatistikNot: 'Leq, ölçüm süresi boyunca enerjinin ortalamasıdır. L10 zamanın %10’unda aşılan düzeydir (en yüksek düzeyler hakkında bilgi verir), L50 ortalama düzey, L90 arka plan gürültüsü hakkında bilgi verir. Lmax ve Lmin ölçüm boyunca görülen en yüksek ve en düşük düzeylerdir (hızlı zaman ağırlığıyla).',
    bolgeAlt: '80 dB(A) altı',
    bolge80: '80–85: en düşük eylem değeri aşıldı',
    bolge85: '85–87: en yüksek eylem değeri aşıldı',
    bolge87: '87 ve üstü: maruziyet sınır değeri',
    bolgeNot: 'Bu değerler 8 saatlik iş günü boyunca ortalama maruziyet (LEX,8saat) içindir; anlık bir düzey bu sınırı tek başına aşmış sayılmaz. Ne kadar süre kalınabileceğini “Doz hesabı” sekmesinde görebilirsin.',
    ornekler: '30|Fısıltı, sessiz konuşma\n50|Yağmur düşüşü, sessiz ofis, buzdolabı\n60|Bulaşık makinesi, normal bir konuşma\n70|Yoğun trafik, elektrikli süpürge, saç kurutma makinesi\n80|Çalar saat, metro, fabrika gürültüsü\n90|Tıraş makinesi, kamyon trafiği, çim biçme makinesi\n100|Kar aracı, çöp kamyonu, müzik seti\n110|Rock konseri, elektrikli testere\n120|Uçağın havalanışı, gece kulübü\n130|Delici çekiç\n140|Av tüfeği, hava hücum uyarı sistemi',
    orneklerBaslik: 'Bazı seslerin desibel karşılıkları',
    bantBaslik: 'Frekans analizi (oktav bantları, dB)',
    bantNot: 'Frekans analizörü, ortamdaki gürültünün şiddetinin yanında frekans dağılımını da gösterir. Gürültü ölçümlerinde sesler oktav bantlarına (63–8000 Hz merkez frekansları) ayrılarak incelenir. Burada her bant ağırlıksız (Z) gösterilir; telefon mikrofonu pes ve çok tiz bantlarda daha az güvenilirdir.',
    agirlikKartBaslik: 'dB(A), dB(B), dB(C) ne demek?',
    agirlikGiris: 'Ses düzeyi ölçerdeki filtreler, insan kulağının farklı frekanslara olan hassasiyetini eş değer gürlük eğrilerine göre taklit eder. Kulağımız pes ve çok tiz seslere daha az duyarlıdır; filtre bu frekansları ölçümde kısar. Grafikte her filtrenin hangi frekansı kaç dB kıstığı görülüyor (1000 Hz’de hepsi 0 dB).',
    agirlikA: 'En yaygın kullanılan filtredir. Odyometre ve serbest alan kalibrasyonunda kullanılır. Pes sesleri en çok kısan filtredir; iş yerindeki gürültü sınırları dB(A) ile verilir.',
    agirlikB: 'Otoyol ve trafik gürültüsü ölçümlerinde kullanılmıştır. Güncel standartta (IEC 61672-1) artık yer almaz; burada karşılaştırma için gösteriliyor.',
    agirlikC: 'Genellikle gürültü ölçümlerinde kullanılır. Neredeyse düzdür; pes sesleri çok az kısar. Darbeli seslerin tepe değeri (Ptepe) dB(C) ile verilir.',
    agirlikZ: 'Hiç ağırlıklama yapılmaz (bazı cihazlarda “lineer”). Bu uygulamada telefon mikrofonunun algıladığı aralıkla sınırlıdır.',
    agirlikD: 'D filtresi uçakların çıkardığı gürültünün ölçümünde kullanılır; burada gösterilmiyor.',
    agirlikIpucu: 'Akılda tut: A kulak gibi “pesi az duyar”, C “neredeyse her şeyi duyar”. Aynı ortamda dB(C) dB(A)’dan çok yüksekse ortamda pes (alçak frekanslı) ses çoktur: ör. motor, klima, bas müzik.',
    zamanKartBaslik: 'Hızlı mı, yavaş mı?',
    zamanMetin: 'Ses düzeyi ölçer sesin enerjisini kısa bir süre boyunca ortalar. Düzey çok hızlı değişiyorsa (kararsız gürültü) Hızlı (F, 125 ms), yavaş değişiyorsa (kararlı gürültü) Yavaş (S, 1 sn) seçilir. Darbeli sesler için gerçek cihazlarda Impulse (35 ms) ve Peak/Hold konumları vardır; telefon mikrofonu bunları güvenilir ölçemediği için burada yok.',
    dogrulukBaslik: 'Bu ölçüm ne kadar doğru?',
    dogrulukMetin: 'Telefon bir ses düzeyi ölçer (SLM) değildir. Telefon mikrofonları IEC 61672 toleranslarını karşılamak için yapılmamıştır; NIOSH araştırmalarına göre kalibrasyon ve harici mikrofon doğruluğu belirgin artırır. Tarayıcı, sesi ölçüme uygun biçimde (yankı giderme, gürültü bastırma ve otomatik kazanç kapalı) almayı ister, ama bazı telefonlar bunu uygulamayabilir. Değerleri yaklaşık kabul et: iş yeri ölçümü, rapor ya da yasal değerlendirme için kullanılamaz.',
    ayarBaslik: 'Telefonunu ayarla (kalibrasyon)',
    ayarMetin: 'Ayarlanmamış telefonda değerler 10 dB’den fazla sapabilir. Okuldaki ya da klinikteki bir ses düzeyi ölçerle aynı yerde, sabit bir sesi aynı anda ölç; bu ekrandaki dB(A) değeri ölçerinkine eşit olana kadar düzeltmeyi değiştir. Ayar yalnızca bu cihazda saklanır.',
    ayarDuzeltme: 'Düzeltme',
    ayarYok: 'Henüz ayarlanmadı: değerler kaba tahmindir.',
    ayarVar: 'Bu cihaz için ayarlandı.',
    ayarSifirla: 'Ayarı sıfırla',
    dozGiris: 'Gün içinde hangi gürültüde ne kadar kaldığını yaz; uygulama günlük maruziyet düzeyini (LEX,8saat) hesaplar ve yönetmelikteki değerlerle karşılaştırır. Hesap eşit enerji ilkesine dayanır: düzey 3 dB artınca ses gücü iki katına çıkar, aynı dozu almak için süre yarıya iner.',
    dozDuzey: 'Düzey, dB(A)', dozSaat: 'Saat', dozDakika: 'Dakika',
    dozEkle: 'Satır ekle', dozSil: 'Satırı sil', dozOlcumEkle: 'Son ölçümü ekle ({leq} dB(A), {sure})',
    dozSonuc: 'Günlük maruziyet (LEX,8saat)',
    dozToplamSure: 'Toplam süre',
    dozAlt: '80 dB(A) altında: yönetmelikteki eylem değerlerinin altında.',
    doz80: 'En düşük eylem değeri (80 dB(A)) aşıldı: işveren kulak koruyucu kullandırmakla yükümlüdür.',
    doz85: 'En yüksek eylem değeri (85 dB(A)) aşıldı: kulak koruyucu kullanılmalı; işitme koruma programı ve periyodik işitme ölçümü zorunludur.',
    doz87: 'Maruziyet sınır değeri (87 dB(A)) aşıldı. (Yönetmelikte bu değer kulak koruyucunun etkisi de hesaba katılarak değerlendirilir.)',
    izinBaslik: 'Bu düzeyde günde en çok ne kadar?',
    izinMetin: 'LEX,8saat 85 dB(A)’yı aşmasın diye bir günde bu düzeyde geçirilebilecek en uzun süre (eşit enerji ilkesi). Her 3 dB’de süre yarıya iner.',
    izinDuzey: 'Düzey', izinSure: 'En çok',
    dbGiris: 'Desibel logaritmik bir ölçektir: düzeyler sayı gibi toplanmaz.',
    topBaslik: 'İki ses kaynağını topla',
    topMetin: 'Aynı düzeyde iki kaynak birlikte çalışınca düzey 2 katına değil, yalnızca 3 dB artar (100 dB + 100 dB = 103 dB). Kaynaklardan biri öbüründen 10 dB’den fazla düşükse toplama neredeyse hiç katkı yapmaz.',
    kaynak1: '1. kaynak, dB', kaynak2: '2. kaynak, dB', toplam: 'Toplam',
    mesafeBaslik: 'Uzaklaşınca ne olur?',
    mesafeMetin: 'Ses şiddeti mesafenin karesiyle azalır: mesafe iki katına çıkınca düzey 6 dB düşer (açık alanda, yansıma yokken).',
    mesafeDuzey: 'Düzey, dB', mesafe1: 'Ölçüm mesafesi, m', mesafe2: 'Yeni mesafe, m', mesafeSonuc: 'Yeni mesafede',
    arkaBaslik: 'Arka plan gürültüsünü çıkar',
    arkaMetin: 'Kaynak çalışırken ve çalışmazken ölçülen iki değerden kaynağın kendi gürültüsü hesaplanır. Fark 10 dB’den büyükse düzeltme gerekmez; 3–10 dB arasındaysa arka plan logaritmik olarak çıkarılır; 3 dB’den küçükse belirsizlik çok yüksektir, ölçüm noktası değiştirilmelidir.',
    arkaToplam: 'Kaynak çalışırken, dB', arkaPlan: 'Kaynak kapalıyken, dB', arkaSonuc: 'Kaynağın kendi gürültüsü',
    arkaGerekYok: 'Fark 10 dB’den büyük: düzeltme gerekmez.', arkaBelirsiz: 'Fark 3 dB’den küçük: düzeltme önerilmez, ölçümü başka noktada yinele.',
    arkaGecersiz: 'Kaynak kapalıyken ölçülen düzey, çalışırken ölçülenden küçük olmalı.',
    uyari: 'Bu ölçer öğretim içindir. Telefon mikrofonu kalibre bir ses düzeyi ölçer değildir; değerler yaklaşıktır ve iş sağlığı, rapor ya da yasal değerlendirme için kullanılamaz. Yüksek sesli ortamlarda kulağını koru.',
    kaynakNot: 'Kaynaklar: Endüstriyel Odyoloji ders notları (Ses Yalıtımı, SLM ve Gürültü Ölçümü; Ses ve Gürültü Kaynakları; İşitmenin Korunması ve Koruyucu Ekipmanlar). Çalışanların Gürültü ile İlgili Risklerden Korunmalarına Dair Yönetmelik (Resmî Gazete 28721, 2013) md. 5. IEC 61672-1:2013 (A, C, Z ağırlıklamaları; F ve S zaman ağırlıkları). Kardous ve Shaw, NIOSH (2014, 2016): akıllı telefonla ses ölçümünün doğruluğu.',
    canvasGrafik: 'Son 60 saniyedeki ses düzeyi grafiği.',
    canvasEgri: 'A, B ve C ağırlıklama eğrileri: frekansa göre kaç dB kısıldığı.'
  },
  frekanslar: [125, 250, 500, 1000, 2000, 4000, 8000],
  sesDuzeyi: 0.06,   // Web Audio kazancı (0–1); bilerek düşük
  /* Vestibüler testler (#seslab/vestibuler, seslab/vestib.js; 2026-12-07). Cümle–kaynak listesi:
     [VNG] Vestibüler Sistemin Değerlendirilmesi ders notu "4. VideoNistagmografi" (Gazi ODY3 Güz): kalorik hazırlık (sırtüstü, baş 30° fleksiyon,
           gözler kapalı / fiksasyon kaldırılır, aritmetik soru), su 44/30 °C 250 ml 40 sn, hava 50/24 °C 8 l/dk 60 sn, 200 sn kayıt, BSA sırası
           (sağ sıcak, sol sıcak, sağ soğuk, sol soğuk), uyaranlar arası ≥5 dk, sıcakta yoğunluk azalır / soğukta artar, YFH en güvenilir parametre,
           en şiddetli 10 sn içinde 4 nistagmusun YFH ortalaması, Jongkees formülleri, TTZ > %20–25, YÜ > %25–30, iki taraflı zayıflık (BSA: her cevap 8°/sn),
           hiperaktif (sıcak > 80°/sn, soğuk > 50°/sn), fiksasyonla > %50 azalma, YÜ akut lezyonda sağlam tarafa, kompansasyonla YÜ kalkar TTZ sürer,
           TTZ nedenleri, epilepside önerilmez, otoskopi, nistagmus hızlı faz yönüne göre adlandırılır.
     [VHIT] aynı dersin "6-vHIT, DVA" notu: VOR yolu, açık (overt) ve gizli (covert) sakkadlar, Halmagyi ve Curthoys 1988, 150 cm hedef, kalibrasyon,
           lateral ~15° itme ve 10'ar itme, RALP/LARP, baş hızı > 70°/sn, ivme > 1000°/sn², normal kazanç > 0,76–0,80 (cihaza göre), asimetri %0–8,
           kalorik ile karşılaştırma (kalorik yalnızca lateral kanal, yavaş uyarım; vHIT altı kanal).
     [VEMP] aynı dersin "5. C-VEMP oVEMP" notu: tanımlar, nöroanatomi (sakkül–inferior vestibüler sinir–vestibüler çekirdek–vestibülospinal yol–SCM;
           utrikül–süperior vestibüler sinir–vestibüler çekirdek–MLF–okülomotor çekirdek–inferior oblik), elektrot yerleri, 105 dB nHL ile başlama,
           yanıt yoksa +5, varsa 10'ar dB azaltma, cVEMP P13–N23 (P 14,73 ± 1,28; N 22,46 ± 1,81 ms), genlik ≥ 40 µV, asimetri normal %7–23,
           > %50 patolojik, oVEMP N1 9,62 ± 2,02, P1 14,90 ± 2,33 ms, genlik 3,36 ± 1,36 µV, 30° yukarı bakış, iletim tipi kayıpta (ABG > 10 dB) dalga yok
           ya da bozuk, SSCD'de 70–75 dB nHL'de dalga (normalde 90–95), ileri SN kayıpta bile VEMP alınabilir, vHIT ile birlikte bütün uç organlar.
     [W1] StatPearls, Caloric Testing (NBK448103) ve Caloric Reflex Test (NBK557481): COWS; sıcakta ampullopetal, soğukta ampullofugal akım.
     [W2] Bárány Derneği nistagmus sınıflaması (Eggers ve ark. 2019, PMC9249296): sırtüstü soğukta hızlı faz uyarılan tarafın tersine, sıcakta aynı tarafa.
     [W3] Gizli sakkad baş hareketi bitmeden, açık sakkad baş durduktan sonra başlar; kazanç = göz hızı / baş hızı (PMC10133549).
     Örnek sayılar (YFH, kazanç, genlik) şematiktir; ders notundaki ortalamalara yakın seçildi. */
  vestib: {
    sekmeKal: 'Kalorik', sekmeVhit: 'vHIT', sekmeVemp: 'VEMP',
    oynat: 'Oynat', duraklat: 'Duraklat',
    etIpucu: 'Akılda tut', etNasil: 'Nasıl yapılır', etNe: 'Neyi gösterir', etKlinik: 'Klinikte',
    kalGiris: 'Dış kulak yoluna sıcak ya da soğuk su (veya hava) verilir. Sıcaklık lateral semisirküler kanaldaki endolenfin yoğunluğunu değiştirir; endolenf akar, kupula bükülür ve gözde nistagmus oluşur. Her kulak ayrı ayrı değerlendirilir.',
    kalUyaranSec: 'Uyaran (British Society of Audiology sırası)',
    kalDurumSec: 'Hastanın durumu',
    kalNasil: 'Hasta sırtüstü yatar, başı 30° fleksiyondadır; böylece lateral kanal dikey düzleme gelir. Optik fiksasyonu kaldırmak için gözler kapalı tutulur (ya da VNG gözlüğü karanlıktır); yanıt baskılanmasın diye hastaya aritmetik sorular sorulur. Su: 250 ml, 40 sn (sıcak 44 °C, soğuk 30 °C). Hava: 8 l/dk, 60 sn (sıcak 50 °C, soğuk 24 °C). Her uyarandan sonra 200 sn kayıt alınır, uyaranlar arasında en az 5 dk beklenir.',
    kalOnce: 'Önce otoskopi yapılır (buşon, dış kulak yolu iltihabı, zar perforasyonu). Epilepsi hastalarında önerilmez.',
    kalSicak: 'Sıcak uyaranda endolenfin yoğunluğu azalır; endolenf ampullaya doğru akar (ampullopetal) ve lateral kanal uyarılır. Nistagmusun hızlı fazı uyarılan kulağa doğrudur.',
    kalSoguk: 'Soğuk uyaranda endolenfin yoğunluğu artar; endolenf ampulladan uzaklaşır (ampullofugal) ve lateral kanal baskılanır. Nistagmusun hızlı fazı karşı kulağa doğrudur.',
    kalCows: 'COWS: Cold Opposite, Warm Same. Soğukta hızlı faz karşı tarafa, sıcakta aynı tarafa. Nistagmus hızlı fazının yönüyle adlandırılır.',
    kalYfh: 'Ölçülen değer nistagmusun yavaş faz hızıdır (YFH, °/sn): her uyaranda yanıtın en şiddetli olduğu 10 sn içindeki 4 nistagmusun YFH ortalaması alınır.',
    kalSahneUyarim: 'Uyarım', kalSahneUyarimAlt: 'Dış kulak yoluna su veriliyor',
    kalSahneArtis: 'Nistagmus başlıyor', kalSahneArtisAlt: 'Endolenf akıyor, yanıt güçleniyor',
    kalSahneTepe: 'En şiddetli 10 sn', kalSahneTepeAlt: 'YFH burada ölçülür',
    kalSahneSonme: 'Yanıt sönüyor', kalSahneSonmeAlt: 'Kayıt 200. saniyeye kadar sürer',
    kalSaniye: 'Kayıt', kalHizli: 'Hızlı faz', kalYavas: 'Yavaş faz',
    etSag: 'Sağ', etSol: 'Sol', etSicak: 'Sıcak', etSoguk: 'Soğuk', etUstten: 'Yukarıdan bakış', etBurun: 'Burun',
    etKanal: 'Lateral kanal', etAmpulla: 'Ampulla', etGozIzi: 'Göz izi (son 2 sn)', etYfh: 'YFH (°/sn)', etSure: 'Kayıt süresi (sn)', etTepe: 'Tepe YFH',
    etYok: 'Nistagmus yok', etSaga: 'sağa', etSola: 'sola',
    etAkim: 'Endolenf akımı', etPetal: 'Ampullopetal (uyarılma)', etFugal: 'Ampullofugal (baskılanma)', etDurumda: 'Bu durumda', etOlcum: 'Ölçüm',
    etYol: 'Refleks yolu', etNormalD: 'Normal değerler', etSiddet: 'Şiddet', etKulaklik: 'Kulaklık', etYokS: 'yok', etSakkadYok: 'Sakkad yok', etGizli: 'Gizli sakkad', etAcik: 'Açık sakkad',
    vhitSolSaglam: 'Sol taraf sağlam: sola itmede göz hedefte kalır, kazanç normaldir. Zayıf tarafı görmek için "Sağa itme"yi seç.',
    vhitIpucu: 'Gizli (covert) sakkad baş hareketi bitmeden, açık (overt) sakkad baş durduktan sonra başlar. Zayıf taraf, başın itildiği taraftır.',
    vempIpucu: 'cVEMP: sakkül, inferior sinir, aynı taraf boyun kası (SCM). oVEMP: utrikül, süperior sinir, karşı taraf göz kası (inferior oblik).',
    hesapBaslik: 'Jongkees hesaplayıcısı',
    hesapAciklama: 'Dört kalorik yanıtın en yüksek YFH değerlerini (°/sn) gir. Durum seçince örnek değerler gelir; kendi hastanın değerlerini de yazabilirsin.',
    hesapR44: 'Sağ sıcak (R44)', hesapL44: 'Sol sıcak (L44)', hesapR30: 'Sağ soğuk (R30)', hesapL30: 'Sol soğuk (L30)',
    hesapSifirla: 'Örnek değerlere dön',
    hesapTtz: 'Tek taraflı zayıflık (TTZ)', hesapYu: 'Yön üstünlüğü (YÜ)',
    hesapTtzF: 'TTZ = [(R30 + R44) − (L30 + L44)] / (R30 + R44 + L30 + L44) × 100',
    hesapYuF: 'YÜ = [(R30 + L44) − (R44 + L30)] / (R30 + R44 + L30 + L44) × 100',
    hesapSinir: 'Ders notundaki sınırlar: TTZ %20–25, YÜ %25–30 üstü patolojik. Sınır kliniğe ve cihaza göre değişir.',
    yNormal: 'Sınırların içinde', ySinirda: 'Sınırda', ySagZayif: 'Sağda zayıflık', ySolZayif: 'Solda zayıflık', ySagaYu: 'Sağa yön üstünlüğü', ySolaYu: 'Sola yön üstünlüğü',
    yIki: 'Dört yanıtın hepsi 8°/sn ve altında: iki taraflı zayıflık düşünülür (British Society of Audiology ölçütü). Yetersiz sıcaklık da bu sonucu verebilir; buzlu su testi yapılabilir.',
    yHiper: 'Sıcakta 80°/sn, soğukta 50°/sn üstü yanıt hiperaktif sayılır (serebellar lezyon, artmış uyanıklık, anksiyete).',
    yEksik: 'Hesap için dört değerin hepsini gir.',
    kalUyaranlar: [
      { id: 'r44', ad: 'Sağ · sıcak', kisa: '44 °C su' },
      { id: 'l44', ad: 'Sol · sıcak', kisa: '44 °C su' },
      { id: 'r30', ad: 'Sağ · soğuk', kisa: '30 °C su' },
      { id: 'l30', ad: 'Sol · soğuk', kisa: '30 °C su' }
    ],
    kalDurumlar: [
      { id: 'normal', ad: 'Normal', kisa: 'İki kulak benzer yanıt verir', r44: '24', l44: '22', r30: '20', l30: '21',
        ozet: 'İki kulağın yanıtları birbirine yakındır; TTZ ve YÜ sınırların içindedir.', klinik: 'Kalorik test her kulağı ayrı değerlendirir ama yalnızca lateral kanalı ve düşük frekanslı (yavaş) uyarımı ölçer; tek başına yeterli değildir.' },
      { id: 'ttz', ad: 'Sağda zayıflık', kisa: 'Tek taraflı zayıflık (kanal parezisi)', r44: '6', l44: '24', r30: '5', l30: '22',
        ozet: 'Sağ kulağa verilen sıcak ve soğuk uyaranlar zayıf yanıt verir; TTZ sağ tarafı gösterir.', klinik: 'Periferik vestibüler lezyon, vestibüler sinir ya da VIII. sinirin beyin sapına giriş bölgesi: vestibüler nörit, Meniere, labirentit, vestibüler migren, akustik nörinom, MS. Akut dönemde yön üstünlüğü sağlam tarafa doğrudur; kompansasyon geliştikçe yön üstünlüğü kalkar, tek taraflı zayıflık sürer.' },
      { id: 'iki', ad: 'İki taraflı zayıflık', kisa: 'Bütün yanıtlar zayıf ya da yok', r44: '5', l44: '4', r30: '3', l30: '4',
        ozet: 'Dört yanıtın hepsi çok düşüktür.', klinik: 'İki taraflı periferik vestibüler patoloji, vestibülotoksik ilaç, santral vestibüler patoloji, yaşlılarda serebral atrofi, beyin sapı ve serebellumu tutan nörodejeneratif hastalıklar; yetersiz sıcaklık verilmesi de unutulmamalı. Santral patoloji düşünülürse başka bulgularla desteklenmelidir.' }
    ],
    vhitGiris: 'Hasta 150 cm uzaktaki bir noktaya bakarken klinisyen başı küçük açıyla (lateral kanal için yaklaşık 15°) çok hızlı ve beklenmedik biçimde döndürür. Vestibülo-oküler refleks (VOR) sağlamsa göz, başla eşit hızda ters yöne döner ve bakış hedefte kalır.',
    vhitYonSec: 'Baş hangi yöne itiliyor?', vhitDurumSec: 'Hastanın durumu',
    vhitNasil: 'Gözlükte kamera, lazer ve baş hızını ölçen ivmeölçer vardır; önce göz ve baş kalibrasyonu yapılır. Lateral kanallar için her yöne 10\'ar itme yapılır; dikey kanallar RALP (sağ anterior–sol posterior) ve LARP (sol anterior–sağ posterior) düzlemlerinde test edilir. Geçerli itmede baş hızı 70°/sn\'nin, ivmesi 1000°/sn²\'nin üstündedir.',
    vhitKazanc: 'Kazanç = göz hızı ÷ baş hızı. Normal kazanç 0,76–0,80\'in üstüdür (cihaza göre değişir); iki taraf arasındaki asimetri normalde %0–8\'dir.',
    vhitYonler: [
      { id: 'sag', ad: 'Sağa itme', kisa: 'Sağ lateral kanal test edilir' },
      { id: 'sol', ad: 'Sola itme', kisa: 'Sol lateral kanal test edilir' }
    ],
    vhitDurumlar: [
      { id: 'normal', ad: 'Normal', kisa: 'Göz hedefte kalır', ozet: 'Göz başla aynı hızda ters yöne döner; bakış hedeften ayrılmaz, düzeltici sakkad yoktur.', klinik: 'Kazanç normal, sakkad yok.' },
      { id: 'gizli', ad: 'Sağda zayıflık · gizli sakkad', kisa: 'Covert: baş hareketi bitmeden', ozet: 'Sağa itmede göz yeterince dönmez; bakış hedeften kayar ve beyin, baş hareketi henüz bitmeden düzeltici bir sakkad yapar. Gözle fark edilmez; ancak video kaydı yakalar.', klinik: 'Yatak başı baş itme testinin (HIT) hata payının yüksek olması gizli sakkadların gözle görülememesine bağlanmıştır (Weber ve ark. 2008). Gizli sakkadın kendisi ayrı bir tanı değildir; kazanç ve öbür bulgularla birlikte yorumlanır.' },
      { id: 'acik', ad: 'Sağda zayıflık · açık sakkad', kisa: 'Overt: baş durduktan sonra', ozet: 'Sağa itmede göz başla birlikte kayar; baş durduktan sonra hedefe geri dönen büyük bir sakkad görülür. Yatak başında da gözle fark edilebilir.', klinik: 'Tek taraflı periferik vestibüler bozuklukta itme zayıf tarafa doğru yapıldığında görülür. Sola itme (sağlam taraf) normaldir.' }
    ],
    vhitSahneHazir: 'Hedefe bak', vhitSahneHazirAlt: 'Göz 150 cm uzaktaki noktada',
    vhitSahneItme: 'Hızlı baş itmesi', vhitSahneItmeAlt: 'Yaklaşık 15°, 150 ms içinde',
    vhitSahneGizli: 'Gizli sakkad', vhitSahneGizliAlt: 'Baş hâlâ dönerken göz hedefe sıçrar',
    vhitSahneAcik: 'Açık sakkad', vhitSahneAcikAlt: 'Baş durdu, göz hedefe geri sıçrıyor',
    vhitSahneSon: 'Bakış hedefte', vhitSahneSonAlt: 'Baş yavaşça ortaya getirilir',
    etHedef: 'Hedef (150 cm)', etBakis: 'Bakış', etBasHizi: 'Baş hızı', etGozHizi: 'Göz hızı (ters çevrilmiş)', etZaman: 'Zaman (ms)', etHiz: 'Hız (°/sn)',
    etKazanc: 'Kazanç', etAsimetri: 'Asimetri', etAgir: 'Ağır çekim', etSakkad: 'Sakkad',
    vempGiris: 'Yüksek şiddetli sese vestibüler sistemin verdiği kısa latanslı kas yanıtlarıdır. Kas yüzeyine konan elektrotlarla kaydedilir: cVEMP boyundaki sternokleidomastoid kasından, oVEMP göz altındaki inferior oblik kastan.',
    vempTipSec: 'Test', vempDurumSec: 'Hastanın durumu', vempSiddetSec: 'Uyaran şiddeti (dB nHL)',
    vempTipler: [
      { id: 'c', ad: 'cVEMP', kisa: 'Sakkül · inferior vestibüler sinir',
        ne: 'Sakkül, inferior vestibüler sinir ve nöral bağlantılarının sağlam olup olmadığını gösterir.',
        nasil: 'Hasta sırtüstü yatar ve başının altına yastık konarak 30° açı verilir; oturarak yapılırsa başını uyaranın verildiği kulağın karşısına çevirir ve kayıt boyunca bu pozisyonu desteksiz tutar (SCM kasılı kalmalı). Aktif elektrot SCM\'nin üst 1/3\'üne, referans klavikulaya, toprak alına konur. Uyaran tone burst ya da klik (200–400 tekrar), insert kulaklık tercih edilir.',
        yol: 'Sakkül → inferior vestibüler sinir → vestibüler çekirdek → lateral ve medial vestibülospinal yol → aynı taraftaki SCM kası',
        dalga: 'P13–N23', normal: 'P13 ≈ 14,7 ms, N23 ≈ 22,5 ms; genlik en az 40 µV.' },
      { id: 'o', ad: 'oVEMP', kisa: 'Utrikül · süperior vestibüler sinir',
        ne: 'Uyaran verilen taraftaki utrikülü ve süperior vestibüler siniri değerlendirir.',
        nasil: 'Hasta oturur ya da uzanır, yüz kaslarını gevşek bırakır ve 30–40° yukarı bakar (inferior oblik kas en çok bu bakışta etkinleşir). Aktif elektrot karşı gözün alt orbita kenarının 15–30 mm altına, referans çeneye ya da onun altına, toprak alına konur; empedans 5 kΩ\'un altında. En sık 500 Hz tone burst kullanılır.',
        yol: 'Utrikül → süperior vestibüler sinir → vestibüler çekirdek → MLF → okülomotor çekirdekler → karşı taraftaki inferior oblik kas',
        dalga: 'N1–P1', normal: 'N1 ≈ 9,6 ms, P1 ≈ 14,9 ms; genlik ortalama 3,4 µV.' }
    ],
    vempDurumlar: [
      { id: 'normal', ad: 'Normal', kisa: 'İki tarafta benzer dalga', ozet: 'İki kulakta da dalga 90–95 dB nHL\'ye kadar alınır, genlikler birbirine yakındır.', klinik: 'cVEMP ve oVEMP, vHIT ile birlikte kullanılınca bütün vestibüler uç organlar değerlendirilmiş olur.' },
      { id: 'yok', ad: 'Sağda yanıt yok', kisa: 'Ör. iletim tipi kayıp, nörinom', ozet: 'Sağ kulak uyarılınca dalga alınmaz; asimetri %100 olur.', klinik: 'Dalganın alınamadığı durumlar: iletim tipi işitme kaybı (hava-kemik farkı 10 dB\'den fazlaysa dalga yok ya da bozuk; timpanogram ve akustik refleks kontrol edilmeli), Meniere hastalığı (genlik erken dönemde azalır, geç dönemde kaybolur), vestibüler schwannoma (akustik nörinom), vestibüler nörit, iki taraflı vestibüler kayıp. Yanıt sakküler kökenli olduğu için ileri sensörinöral kayıpta bile VEMP alınabilir.' },
      { id: 'sscd', ad: 'Sağda SSCD', kisa: 'Düşük eşik (üçüncü pencere)', ozet: 'Sağ kulakta dalga çok düşük şiddette bile alınır: eşik 70–75 dB nHL\'ye iner.', klinik: 'Süperior semisirküler kanal dehisansında (SSCD) üçüncü pencere etkisiyle eşik düşer; iletim tipi kayıp olsa bile dalga alınabilir. Dehisans tarafında hiperakuzi ve otofoni gelişebilir.' }
    ],
    vempSiddetNot: 'Teste 105 dB nHL ile başlanır. Yanıt yoksa şiddet 5 dB artırılır; yanıt varsa 10\'ar dB azaltılarak eşik aranır.',
    vempAsimetriF: 'Asimetri = (büyük genlik − küçük genlik) ÷ (büyük + küçük) × 100. Ders notunda normal %7–23, %50 üstü patolojik.',
    vempSahneSes: 'Ses veriliyor', vempSahneSesAlt: 'Kulaklıktan kısa tone burst',
    vempSahneYol: 'Refleks yolu', vempSahneYolAlt: 'Uç organdan kasa',
    vempSahneDalga: 'Kas yanıtı kaydedildi', vempSahneDalgaAlt: 'Dalga ortalanarak çiziliyor',
    vempSahneYok: 'Yanıt yok', vempSahneYokAlt: 'Bu şiddette dalga alınmadı',
    etUyarilan: 'Uyarılan kulak', etGenlik: 'Genlik', etLatans: 'Latans', etEsik: 'Eşik', etDalgaYok: 'Dalga yok', etKayit: 'Kayıt',
    canvasKal: 'Yukarıdan bakılan baş: uyarılan kulaktaki lateral kanalda endolenf akışı ve gözlerde nistagmus', canvasKalG: 'Yavaş faz hızının kayıt süresi boyunca değişimi',
    canvasVhit: 'Yukarıdan bakılan baş, gözler ve hedef: baş itilirken bakışın hedefte kalıp kalmadığı', canvasVhitG: 'Baş hızı ve ters çevrilmiş göz hızı, düzeltici sakkadlar',
    canvasVemp: 'Refleks yolu: uç organdan kasa giden sinyal', canvasVempG: 'Sağ ve sol kulak uyarılınca kaydedilen VEMP dalgaları',
    uyari: 'Şematik animasyon: süreler, hızlar ve genlikler örnektir. Sınır değerler cihaza ve kliniğe göre değişir; sonuç tek başına tanı koymaz, öbür testlerle birlikte yorumlanır.',
    kaynakNot: 'Kaynak: Vestibüler Sistemin Değerlendirilmesi ders notları (VideoNistagmografi; C-VEMP ve oVEMP; vHIT ve DVA). Kalorik nistagmusun yönü: StatPearls "Caloric Testing" ve "Caloric Reflex Test", Bárány Derneği nistagmus sınıflaması (2019). Gizli/açık sakkad tanımı: hakemli vHIT yayınları (PMC10133549). Çizimler özgündür.'
  },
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
