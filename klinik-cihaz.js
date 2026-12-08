/* Kütüphane → Klinik cihazlar (#klinikcihaz, 2026-12-07). Ekrana çizim ve veri; düzenleme app.js'te (editable/applyOv/adminPart, anahtarlar kc.tur.<id>, kc.<id>).
   Kural (proje sahibi): üretici fotoğrafı ve logosu YOK; simgeler ve temsilî çizimler (klinik-cizim.js) özgün. Liste örnektir, eksiksiz değildir, marka önerisi değildir.
   Cümle–kaynak listesi:
   [E1] Odyolojide Enstrümantasyon ders notu "Odyometre" (Gazi ODY2 Güz): temel cihazlar listesi (odyometre, akustik immitansmetre, OAE, ABR, ASSR, EcochG),
        odyometre tanımı (kalibre saf ses, konuşma ve maskeleme sesleri, sağ/sol kulaklık, dar ve geniş bant gürültü), ANSI Tip 1–4 (Tip 1 tam özellikli tanısal,
        Tip 4 kulaklıklı tarama), Tip 1 frekans aralığı HY 125–8000 / KY 250–6000 Hz, yüksek frekans 16 kHz'e kadar, HY en çok 120 dB, adımlar 5 dB.
   [E2] aynı dersin "Akustik İmmitansmetre", "OAE 2" ve "ABR" notları (cihaz türü tanımları).
   Model bilgileri üreticilerin ürün sayfaları, teknik özellik ve kullanım kılavuzlarından (2026-12-07 tarihinde bakıldı):
   AC40 interacoustics.com/audiometers/ac40 · AD629 interacoustics.com/audiometers/ad629 · AudioStar Pro grason-stadler.com (GSI AudioStar Pro)
   AT235 interacoustics.com (AT235 teknik özellikler, refleks rehberi) · TympStar Pro grason-stadler.com (GSI TympStar Pro, Multi-Hz)
   Titan interacoustics.com/titan · Otoport FDA 510(k) K240430 ve Otodynamics · Eclipse interacoustics.com/abr/eclipse
   Navigator Pro FDA 510(k) ve natus.com · MB 11 BERAphone maico-diagnostics.com · ALGO FDA 510(k) K233649 ve natus.com
   VisualEyes interacoustics.com/balance-testing-equipment/visualeyes · ICS Impulse natus.com ve FDA (2013) · Affinity Compact interacoustics.com/hearing-aid-fitting/affinity-compact */
(function () {
  'use strict';
  var V = {
    metin: {
      baslik: 'Klinik cihazlar', lead: 'Odyoloji kliniklerinde sık karşılaşılan ölçüm cihazlarından örnekler: ne işe yararlar, hangi testleri yaparlar.',
      tumu: 'Tümü', ozellikler: 'Öne çıkan özellikler', neOlcer: 'Bu cihaz türü ne yapar?', kaynak: 'Kaynak', ac: 'Ayrıntıyı göster', kapat: 'Ayrıntıyı gizle',
      not: 'Liste örnektir ve eksiksiz değildir; bir markayı önermez. Özellikler üreticinin yayımladığı bilgilere göredir ve modele, sürüme, lisansa göre değişir. Üretici fotoğrafı ve logosu kullanılmamıştır; çizimler temsilîdir.',
      cizimNot: 'Temsilî çizim: cihazın türünü anlatır, gerçek modelin görünümü değildir.',
      kaynakNot: 'Cihaz türleri: Odyolojide Enstrümantasyon ders notları (Odyometre, Akustik İmmitansmetre, OAE, ABR). Model bilgileri: üreticilerin ürün sayfaları, teknik özellik belgeleri ve FDA kayıtları (Aralık 2026).'
    },
    turler: [
      { id: 'odyometre', ad: 'Odyometre', aciklama: 'Kalibre edilmiş saf ses, konuşma ve maskeleme sesleri (dar bant, geniş bant) üreten, frekans ve şiddeti uygulayıcının seçtiği cihaz; ses sağ ya da sol kulaklığa veya kemik vibratörüne yönlendirilir. ANSI dört tip tanımlar: Tip 1 en çok özelliği olan tanısal odyometre, Tip 4 yalnızca kulaklıklı tarama cihazı. Tip 1\'de hava yolu 125–8000 Hz, kemik yolu 250–6000 Hz; hava yolunda en yüksek çıkış 120 dB.' },
      { id: 'immitans', ad: 'Akustik immitansmetre', aciklama: 'Kulak yoluna yerleştirilen prob ile basınç değiştirilirken orta kulağın ses enerjisini nasıl ilettiğini ölçer: timpanometri, akustik refleks eşikleri ve refleks erimesi, östaki tüpü fonksiyon testleri.' },
      { id: 'oae', ad: 'Otoakustik emisyon (OAE)', aciklama: 'Kokleanın (dış tüylü hücrelerin) ürettiği sesleri kulak yolundaki hassas mikrofonla kaydeder; TEOAE ve DPOAE. Taramada ve tanıda kullanılır.' },
      { id: 'ep', ad: 'Uyarılmış potansiyeller (ABR, ASSR)', aciklama: 'Sese verilen elektriksel yanıtları baş derisine konan elektrotlarla kaydeder: ABR, ASSR, ECochG, orta ve geç latanslı yanıtlar; bazı sistemlerde VEMP.' },
      { id: 'tarama', ad: 'Yenidoğan işitme taraması', aciklama: 'Otomatik ABR (AABR) ya da OAE ile bebeğin işitmesini kısa sürede tarar ve sonucu "Geçti" ya da "Sevk" olarak verir.' },
      { id: 'vestibuler', ad: 'Vestibüler değerlendirme', aciklama: 'Göz hareketlerini kamerayla kaydederek vestibülo-oküler refleksi değerlendirir: VNG (spontan, pozisyonel, okülomotor ve kalorik testler) ve video baş itme testi (vHIT).' },
      { id: 'uyum', ad: 'İşitme cihazı uyumlama ve doğrulama', aciklama: 'İşitme cihazının kulak zarı önünde ürettiği sesi prob mikrofonla ölçer (gerçek kulak ölçümü, REM) ve hedefle karşılaştırır; test kutusunda cihazın kendisini ölçer.' }
    ],
    cihazlar: [
      { id: 'ac40', tur: 'odyometre', ad: 'AC40', uretici: 'Interacoustics', ozet: 'İki kanallı, tek başına çalışan klinik odyometre.',
        ozellikler: 'Hava yolu, kemik yolu, konuşma ve dahili serbest alan amplifikatörü\nMaskelemede tona dar bant, konuşmaya konuşma gürültüsü kendiliğinden seçilir; "maskeleme yardımı" ışığı maskelemenin uygun olup olmadığını gösterir\nİki kanal karşı kulaklara farklı frekans verebilir (ör. monoral ses yüksekliği dengeleme, gürültüde konuşma)\nİsteğe bağlı yüksek frekans', kaynak: 'interacoustics.com, AC40 teknik özellikler (2024)' },
      { id: 'ad629', tur: 'odyometre', ad: 'AD629', uretici: 'Interacoustics', ozet: 'İki kanallı tanısal odyometre; tek başına ya da bilgisayara bağlı çalışır.',
        ozellikler: 'Hava, kemik, konuşma ve serbest alan çıkışı; renkli ekran\nTest kitaplığı: Hughson-Westlake, Békésy, SISI, Stenger, Weber, ABLB, TEN, QuickSIN ve BKB-SIN\nSonuçlar hasta veritabanına (OtoAccess, Noah) aktarılabilir', kaynak: 'interacoustics.com, AD629 kullanım kılavuzu (2024)' },
      { id: 'audiostar', tur: 'odyometre', ad: 'AudioStar Pro', uretici: 'Grason-Stadler (GSI)', ozet: 'İki eş ve bağımsız kanallı klinik odyometre.',
        ozellikler: 'Bir kanaldan konuşma, öbüründen ton ya da gürültü verilebilir\nTek başına ya da bilgisayara bağlı çalışır; doğrudan yazıcıya rapor\nHazır özel testler: QuickSIN, BKB-SIN', kaynak: 'grason-stadler.com, GSI AudioStar Pro' },
      { id: 'at235', tur: 'immitans', ad: 'AT235', uretici: 'Interacoustics', ozet: 'Otomatik orta kulak analizörü.',
        ozellikler: 'Timpanometri ve akustik refleks (ipsilateral, kontralateral)\nİpsilateral ve kontralateral refleks erimesi (decay)\nÖstaki tüpü fonksiyon testi ve hava yolu tarama odyometrisi\nAT235h sürümünde yüksek frekanslı prob tonu ve refleks latansı', kaynak: 'interacoustics.com, AT235 teknik özellikler ve refleks rehberi' },
      { id: 'tympstar', tur: 'immitans', ad: 'TympStar Pro', uretici: 'Grason-Stadler (GSI)', ozet: 'Tanısal orta kulak analizörü.',
        ozellikler: '226, 678 ve 1000 Hz prob tonu\nMulti-Hz testi: tek taramada orta kulağın rezonans frekansı\nİsteğe bağlı (lisanslı) geniş bant timpanometri ve absorbans grafiği', kaynak: 'grason-stadler.com, GSI TympStar Pro' },
      { id: 'titan', tur: 'immitans', ad: 'Titan', uretici: 'Interacoustics', ozet: 'Modüler el cihazı: timpanometri, OAE ve otomatik ABR tek gövdede.',
        ozellikler: 'Timpanometri ve akustik refleks\nGeniş bant timpanometri (WBT): 226 Hz–8 kHz absorbans\nDPOAE ve TEOAE modülleri\nABRIS modülü: CE-Chirp ile otomatik ABR taraması', kaynak: 'interacoustics.com/titan' },
      { id: 'otoport', tur: 'oae', ad: 'Otoport', uretici: 'Otodynamics', ozet: 'El tipi, pilli OAE cihazı.',
        ozellikler: 'TEOAE ve DPOAE kaydı\nTaramada sonuç kendiliğinden "Geçti" ya da "Sevk" olarak gösterilir\nOtoport Pro sürümünde ABR taraması da var', kaynak: 'Otodynamics; FDA 510(k) K240430 (Otoport Pro, 2024)' },
      { id: 'eclipse', tur: 'ep', ad: 'Eclipse', uretici: 'Interacoustics', ozet: 'Bilgisayara bağlanan modüler elektrofizyoloji platformu.',
        ozellikler: 'EP25 modülü: ABR, MLR, LLR, P300, MMN ve ECochG\nASSR (dar bant CE-Chirp uyaranla)\nİsteğe bağlı modüller: VEMP (cVEMP, oVEMP), OAE, otomatik ABR taraması (ABRIS)', kaynak: 'interacoustics.com/abr/eclipse' },
      { id: 'navigator', tur: 'ep', ad: 'Navigator Pro', uretici: 'Natus (Bio-logic)', ozet: 'İşitsel uyarılmış potansiyel (AEP) sistemi.',
        ozellikler: 'ABR, ECochG, MLR, ALR, P300 ve elektriksel ABR (EABR)\nİsteğe bağlı: Stacked ABR, CHAMP\nÜreticinin yeni nesil sistemi NavPRO ONE', kaynak: 'natus.com; FDA 510(k) kayıtları' },
      { id: 'beraphone', tur: 'tarama', ad: 'MB 11 BERAphone', uretici: 'MAICO', ozet: 'Yenidoğan için otomatik ABR tarama cihazı.',
        ozellikler: 'Elektrotlar ve hoparlör tek gövdede; tek kullanımlık yapışkan elektrot gerekmez\nCE-Chirp uyaran\n35 dB nHL\'de yanıt saptanıp doğrulanınca sonuç "Geçti"\nBinaural sürümü: MB 11 Classic', kaynak: 'maico-diagnostics.com, MB 11 BERAphone' },
      { id: 'algo', tur: 'tarama', ad: 'ALGO', uretici: 'Natus', ozet: 'Otomatik ABR (AABR) yenidoğan işitme tarayıcısı ailesi.',
        ozellikler: 'Elektrotlar alına, enseye ve omuza; kulaklıklar kulak üstüne\nİstatistiksel algoritma sonucu "Geçti" ya da "Sevk" olarak verir\nALGO Pro: 34. gebelik haftasından 6 aya kadar bebekler', kaynak: 'natus.com; FDA 510(k) K233649 (ALGO Pro, 2024)' },
      { id: 'visualeyes', tur: 'vestibuler', ad: 'VisualEyes', uretici: 'Interacoustics', ozet: 'Videonistagmografi (VNG) sistemi.',
        ozellikler: 'VisualEyes 525: tam VNG (okülomotor testler, pozisyonel testler, kalorik)\nVisualEyes 515: spontan nistagmus, Dix-Hallpike, pozisyonel ve bitermal kalorik\nKalorik için hava (Air Fx) ya da su (Aqua Stim) irrigatörü; vHIT gözlüğüyle de çalışır', kaynak: 'interacoustics.com, VisualEyes ve kullanım kılavuzu 3.2 (2024)' },
      { id: 'icsimpulse', tur: 'vestibuler', ad: 'ICS Impulse', uretici: 'Natus (eski adıyla GN Otometrics)', ozet: 'Video baş itme testi (vHIT) gözlüğü.',
        ozellikler: 'Göz ve baş hareketini aynı anda ölçerek VOR kazancını ve düzeltici sakkadları gösterir\nLARP ve RALP düzlemleriyle altı semisirküler kanal\nSkleral bobin yöntemiyle karşılaştırılarak doğrulanmıştır\nABD\'de 2013\'te FDA onayı', kaynak: 'natus.com; hakemli vHIT yayınları (MacDougall ve ark.)' },
      { id: 'affinity', tur: 'uyum', ad: 'Affinity Compact', uretici: 'Interacoustics', ozet: 'Bilgisayara bağlı işitme cihazı uyumlama ve doğrulama sistemi.',
        ozellikler: 'Gerçek kulak ölçümü (REM); iki kulak aynı anda ölçülebilir\nProb tüpünün derinliğini gösteren yerleştirme göstergesi\nOdyometri, görsel konuşma haritalama, test kutusu ve RECD\nNoah ve OtoAccess ile uyumlu', kaynak: 'interacoustics.com, Affinity Compact kullanım kılavuzu (2025)' }
    ]
  };
  window.KLINIK_CIHAZ_VERI = V;

  var SIMGE = {
    odyometre: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M7 9h4M7 13h2M14 9v5M17 9v5"/><path d="M8 20h8"/>',
    immitans: '<path d="M4 18c2 0 3-10 5-10s2.5 10 4 10 2-6 3.5-6S18 18 20 18"/><path d="M3 20h18"/>',
    oae: '<path d="M9 5a5 5 0 0 1 5 5c0 3-3 3.5-3 6.5a2.5 2.5 0 0 1-5 0"/><path d="M16.5 6.5a7 7 0 0 1 0 7M19 4a10 10 0 0 1 0 12"/>',
    ep: '<path d="M2 14h3l1.5-5 2 9 2-12 2 10 1.5-4 1.5 2H22"/>',
    tarama: '<circle cx="12" cy="10" r="5"/><path d="M9.5 10h.01M14.5 10h.01M10.5 12.3c.9.6 2.1.6 3 0"/><path d="M6 20c1.5-2 3.6-3 6-3s4.5 1 6 3"/>',
    vestibuler: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M12 2v2M12 20v2"/>',
    uyum: '<path d="M8 4c-2.5 0-4 2-4 4.5 0 2 1 3 1 5S4 17 6 18.5c1.6 1.2 3.5.5 4-1.5"/><path d="M14 8h6M14 12h6M14 16h4"/>'
  };

  function el(ad, oz, c) {
    var e = document.createElement(ad);
    if (oz) Object.keys(oz).forEach(function (k) { if (k === 'text') e.textContent = oz[k]; else if (k === 'class') e.className = oz[k]; else e.setAttribute(k, oz[k]); });
    (c || []).forEach(function (x) { if (x) e.appendChild(x); }); return e;
  }
  var secili = 'tumu', acik = {};
  // ayar: { kok, ust (süzgeç çipleri kabı), duzen(anahtar) → yönetici düğmesi ya da null }
  function ciz(ayar) {
    var M = V.metin, kok = ayar.kok; if (!kok) return;
    var cipler = el('div', { 'class': 'kc-cipler', role: 'group', 'aria-label': M.baslik });
    [{ id: 'tumu', ad: M.tumu }].concat(V.turler).forEach(function (t) {
      var b = el('button', { type: 'button', 'class': 'kc-cip' + (t.id !== 'tumu' ? ' kc-t-' + t.id : ''), 'aria-pressed': secili === t.id ? 'true' : 'false', text: t.ad });
      b.addEventListener('click', function () { secili = t.id; ciz(ayar); });
      cipler.appendChild(b);
    });
    var bolumler = V.turler.filter(function (t) { return secili === 'tumu' || secili === t.id; }).map(function (t) {
      var liste = V.cihazlar.filter(function (c) { return c.tur === t.id; });
      var bas = el('div', { 'class': 'kc-tur kc-t-' + t.id }, [
        el('h3', { 'class': 'not-grup-bas', text: t.ad }),
        el('details', { 'class': 'kc-tur-ac' }, [el('summary', { text: M.neOlcer }), el('p', { text: t.aciklama })]),
        ayar.duzen ? ayar.duzen('kc.tur.' + t.id) : null
      ]);
      return el('div', { 'class': 'stack kc-bolum' }, [bas].concat(liste.map(function (c) { return kart(c, t, ayar); })));
    });
    kok.replaceChildren.apply(kok, [cipler].concat(bolumler));
    // Temsilî çizimi kendi çevresine göre kırp (üstte/altta boşluk kalmasın)
    kok.querySelectorAll('.kc-cizim-svg').forEach(function (sv) {
      try { var b = sv.getBBox(), p = 8; if (b.width && b.height) sv.setAttribute('viewBox', (b.x - p) + ' ' + (b.y - p) + ' ' + (b.width + 2 * p) + ' ' + (b.height + 2 * p)); } catch (e) {}
    });
  }
  function kart(c, t, ayar) {
    var M = V.metin, ac = !!acik[c.id];
    var ik = el('span', { 'class': 'sl-secim-ik kc-ik', 'aria-hidden': 'true' }); ik.innerHTML = '<svg viewBox="0 0 24 24">' + (SIMGE[t.id] || '') + '</svg>';
    var dugme = el('button', { type: 'button', 'class': 'kc-bas', 'aria-expanded': ac ? 'true' : 'false', 'aria-controls': 'kc-ay-' + c.id }, [ik,
      el('span', { 'class': 'sl-secim-yazi' }, [el('strong', { text: c.ad }), el('span', { 'class': 'kc-uretici', text: c.uretici }), el('span', { text: c.ozet })]),
      el('span', { 'class': 'sl-secim-ok kc-ok', 'aria-hidden': 'true' })]);
    dugme.querySelector('.kc-ok').innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>';
    dugme.addEventListener('click', function () { acik[c.id] = !acik[c.id]; ciz(ayar); var b = document.querySelector('[aria-controls="kc-ay-' + c.id + '"]'); if (b) b.focus(); });
    var sekil = null;
    if (ac && window.KC_CIZIM) {   // temsilî çizim (klinik-cizim.js); yalnızca açık kartta çizilir
      var cz = el('div', { 'class': 'kc-cizim' }); cz.innerHTML = window.KC_CIZIM(c.id);
      if (cz.firstChild) sekil = el('figure', { 'class': 'kc-sekil' }, [cz, el('figcaption', { text: M.cizimNot })]);
    }
    var ay = el('div', { 'class': 'kc-ayrinti', id: 'kc-ay-' + c.id }, [
      sekil,
      el('p', { 'class': 'kc-et', text: M.ozellikler }),
      el('ul', { 'class': 'kc-liste' }, String(c.ozellikler || '').split('\n').filter(Boolean).map(function (s) { return el('li', { text: s }); })),
      el('p', { 'class': 'kc-kaynak' }, [el('strong', { text: M.kaynak + ': ' }), document.createTextNode(c.kaynak || '')]),
      ayar.duzen ? ayar.duzen('kc.' + c.id) : null
    ]);
    ay.hidden = !ac;
    return el('article', { 'class': 'kc-kart kc-t-' + t.id }, [dugme, ay]);
  }
  window.KlinikCihaz = { veri: V, ciz: ciz };
})();
