/* Kütüphane → Alıştırmalar ve araçlar (2026-12-08, dal `alistirmalar`): yazılar ve klinik değerler.
   app.js bu nesnelerin her metin alanını yöneticiye düzenletir (icerik/al.<id>); sayılar ve listeler kodda kalır.

   CÜMLE–KAYNAK LİSTESİ (yalnızca bunlara dayanılır; kaynaksız klinik cümle yazılmaz):
   [ODYO] Odyogram okuma: tip ve derece kuralları odyo-hesap.js (Clark derece tablosu, ABG 10 dB; proje sahibinin onayı 2026-11-09).
          Maskeleme kararları maskeleme-kural.js (Katz, Temel Klinik Odyoloji 7. baskı, Bölüm 6; proje sahibinin onayı 2026-11-10).
          Maskesiz ölçümde karşı kulağın yanıt vermesi (çapraz işitme): hava yolunda karşı kulak kemik eşiği + KAA, kemik yolunda KAA 0 (Katz s. 79–83).
   [ABR] ABRSONT ders notu (Elektrofizyolojik Testler, Drive): sl. 26 (I. dalga 1,5–2 ms; dalgalar 1–2 ms aralıklarla; I–III ve III–V ≈ 2 ms; I–V 4 ms),
          sl. 27 (V. dalga ≈ 6 ms; iki kulak arasında 0,1 ms'den fazla fark yok, 0,2 ms'den fazla uzama patolojik; I. dalga latansı periferik organı yansıtır,
          iletim ve koklear kayıpta etkilenir; I–III uzaması posterior fossa patolojileri (akustik nörinom vb.), III–V uzaması beyin sapı lezyonu),
          sl. 8 (şiddet azaldıkça latans uzar, amplitüd azalır; V. dalga düşük şiddette en belirgin), sl. 37 (iletim tipi: bütün dalgalarda eşit gecikme,
          dalgalar arası süreler değişmez), sl. 38 (koklear: eşiğe yakın uyaranda latans artar, amplitüd azalır, morfoloji bozulur; V. dalga latansı uzar),
          sl. 40 (retrokoklear: hiç dalga görülmeyebilir; I–V uzaması 0,2 ms'den fazla), sl. 46 (yüksek frekans kaybında I. dalga hiç elde edilemeyebilir ya da çok gecikir),
          sl. 15 (insert kulaklıkta bütün latanslarda ≈0,8 ms uzama). Enstrümantasyon ABR 3. ders sl. 2 (her şiddette çift trase).
   [SRT/SD] Odyolojide Laboratuvar Uygulamaları ders notu "Konuşma Odyometrisi" (ODY 104), uygulamada sanal kabinde de kullanılan kurallar:
          SRT = kelimelerin en az yarısının doğru tekrarlandığı en düşük düzey; her düzeyde en az 4 kelime; doğru tekrarda 10 dB azalt, tekrar edemezse 5 dB artır;
          SSO (500-1000-2000 Hz) ile SRT arasında +5 / −10 dB uyum; SD 25 tek heceli kelimeyle, sıklıkla MCL'de.
   [SORU] Soru bankası soruları uygulamanın kaynaklı içeriğinden üretilir: Terimler sözlüğü (sozluk-veri.js, ders notları), derece tablosu (odyo-hesap.js),
          timpanogram tip sınırları (odyo-hesap.js, ders slaytı), KAA ve maskeleme kuralları (maskeleme-kural.js, Katz), OAE ölçütü (odyo-hesap.js), ABR değerleri ([ABR]).
          Yöneticinin eklediği sorular icerik/sb.soru.<kimlik> belgelerinde. */
(function () {
  'use strict';
  var V = {
    odyo: {
      baslik: 'Odyogram okuma alıştırması',
      lead: 'Uygulama rastgele bir odyogram üretir; sen tipini, derecesini ya da maskeleme gereken noktaları bulursun. Cevaplar uygulamanın Vakalarım ve OdyoBOT\'ta kullandığı kurallarla kontrol edilir.',
      modTip: 'Tip ve derece', modMask: 'Maskeleme',
      modTipAlt: 'Son odyogram: her kulağın tipi ve derecesi',
      modMaskAlt: 'Maskesiz ölçüm: nerede maskeleme gerekir?',
      yeni: 'Yeni odyogram', kontrol: 'Kontrol et', sonraki: 'Sonraki odyogram',
      sag: 'Sağ kulak', sol: 'Sol kulak',
      tipSoru: 'Tip', dereceSoru: 'Derece',
      tipNormal: 'Normal', tipIletim: 'İletim', tipSn: 'Sensörinöral', tipMikst: 'Mikst',
      tipNormalAlt: 'Hava ve kemik normal', tipIletimAlt: 'Kemik normal, ABG var', tipSnAlt: 'İkisi birlikte düşük', tipMikstAlt: 'İkisi düşük, ABG var',
      secYok: 'Seçim yok',
      ssoNot: 'SSO: 500-1000-2000-4000 Hz hava yolu ortalaması. Derece Clark tablosuna göre; ABG ≥ 10 dB anlamlı sayılır.',
      maskSoru: 'Maskeleme gereken her noktaya dokun (kulak üstü kulaklık, KAA 40 dB). Kemik yolunda KAA 0 dB.',
      maskSatirHava: 'hava', maskSatirKemik: 'kemik',
      maskNot: 'Bu odyogram maskesiz ölçülmüş gibi çizildi: kötü kulağın eşikleri karşı kulağın duymasıyla olduğundan iyi görünebilir.',
      dogru: 'Doğru', yanlis: 'Yanlış', dogruCevap: 'Doğrusu: {c}',
      eksikSecim: 'Kontrol etmeden önce her iki kulak için tip ve derece seç.',
      maskSonucDogru: '{d} doğru, {y} hata.', maskKacirilan: 'Kaçırılan', maskFazla: 'Gereksiz işaret',
      maskYok: 'Bu odyogramda maskeleme gereken nokta yok.',
      aciklamaBaslik: 'Neden?',
      aciklamaHava: '{k} {f} Hz hava: {e} dB − karşı kulak kemik {kk} dB = {fark} dB ≥ KAA {kaa} dB',
      aciklamaKemik: '{k} {f} Hz kemik: hava {h} dB − kemik {b} dB = ABG {abg} dB ≥ 15 dB',
      skor: 'Bu oturumda {d} / {t} doğru',
      not: 'Odyogramlar kurgusaldır ve şematiktir. Sınır değerler kaynağa ve kliniğe göre değişebilir; kendi ders kaynağınla karşılaştır.',
      kaynak: 'Kaynak: derece ve tip kuralları uygulamanın odyogram hesabından (Clark sınıflaması, ABG 10 dB); maskeleme Katz, Temel Klinik Odyoloji 7. baskı, Bölüm 6.'
    },
    abr: {
      baslik: 'ABR dalga işaretleme',
      lead: 'Şematik bir ABR kaydında I, III ve V. dalgaların tepesini işaretle. Uygulama latansları ve dalgalar arası süreleri hesaplar, sonra kaydı yorumlamanı ister.',
      secDalga: 'İşaretlenecek dalga', dalgaI: 'I', dalgaIII: 'III', dalgaV: 'V',
      sil: '{d}. dalganın işaretini sil', tumunuSil: 'Tüm işaretleri sil',
      yok: 'Bu dalga yok', dokun: 'Seçili dalganın tepesine dokun. Tepeye yakın dokunman yeterli; işaret en yakın tepeye oturur. Yanlış işaretlediysen dalgayı seçip yeniden dokun ya da işaretini sil.',
      kontrol: 'İşaretleri kontrol et', sonraki: 'Sonraki kayıt', yeni: 'Yeni kayıt',
      tolerans: 'Tepeden en çok 0,2 ms uzaktaki işaret doğru sayılır.',
      tablo: 'Latanslar (ms)', senin: 'Senin işaretin', gercek: 'Kayıttaki', fark: 'Fark',
      araSureler: 'Dalgalar arası süreler (ms)',
      yorumSoru: 'Bu kayıt en çok hangisine uyar?',
      yNormal: 'Normal', yIletim: 'İletim tipi', yKoklear: 'Koklear (yüksek frekans)', yRetro: 'Retrokoklear',
      kulakBilgi: '{k} kulak · klik · {db} dB nHL · çift trase',
      karsiBilgi: 'Karşı kulakta V. dalga: {v} ms',
      normBaslik: 'Ders notundaki değerler',
      norm: 'I. dalga 1,5–2 ms\nI–III ve III–V ≈ 2 ms; I–V 4 ms\nV. dalga ≈ 6 ms\nİki kulak arasında 0,2 ms\'den fazla fark patolojik kabul edilir',
      aciklama_normal: 'Latanslar ve dalgalar arası süreler ders notundaki aralıkta.',
      aciklama_iletim: 'Bütün dalgalar aynı miktarda gecikmiş; dalgalar arası süreler normal. İletim tipi kayıpta gecikme bütün dalgalarda eşittir.',
      aciklama_koklear: 'I. dalga elde edilemedi, V. dalga gecikmiş ve küçük. Yüksek frekans kaybında I. dalga hiç elde edilemeyebilir ya da çok gecikir; koklear kayıpta V. dalga latansı uzar.',
      aciklama_retro: 'I. dalga normal, ama I–III ve I–V uzamış; karşı kulakla V. dalga farkı 0,2 ms\'den fazla. Bu örüntü retrokoklear patolojide görülebilir.',
      skor: 'Bu oturumda {d} / {t} yorum doğru',
      not: 'Kayıtlar kurgusaldır ve şematiktir; gerçek kayıtta dalga şekli, gürültü ve normlar cihaza, uyarana ve yaşa göre değişir. Tanı koymaz.',
      kaynak: 'Kaynak: ABRSONT ders notu (Elektrofizyolojik Testler) sl. 8, 26–27, 37–40, 46; Odyolojide Enstrümantasyon ABR 3. ders sl. 2.'
    },
    soru: {
      baslik: 'Soru bankası',
      lead: 'Uygulamadaki kaynaklı içerikten üretilen çoktan seçmeli sorular. Yanlış yaptıkların "Tekrar listem"e girer ve daha sık sorulur.',
      tumu: 'Karışık', kategori: 'Konu',
      k_terim: 'Terimler', k_kisaltma: 'Kısaltmalar', k_ingilizce: 'İngilizce karşılıklar', k_derece: 'İşitme kaybı derecesi',
      k_timpan: 'Timpanogram', k_maske: 'Maskeleme', k_oae: 'OAE', k_abr: 'ABR', k_ek: 'Eklenen sorular',
      basla: 'Başla', tekrar: 'Tekrar listem ({n})', tekrarBos: 'Tekrar listen boş.',
      soruNo: 'Soru {n}', sonraki: 'Sonraki soru', bitir: 'Bitir',
      dogru: 'Doğru!', yanlis: 'Yanlış.', dogruCevap: 'Doğru cevap: {c}',
      kaynakEtiket: 'Kaynak',
      oturum: 'Bu oturum: {d} doğru, {y} yanlış',
      istatistik: 'Toplam: {t} soru, %{y} doğru', sifirla: 'İstatistiği ve tekrar listesini sil', sifirlaEmin: 'Emin misin? Sil',
      s_terim: 'Bu açıklama hangi terime ait?', s_kisaltma: '"{k}" kısaltması neyin karşılığı?', s_ingilizce: '"{e}" teriminin Türkçe karşılığı hangisi?',
      s_derece: 'Hava yolu SSO\'su {p} dB HL olan kulakta işitme kaybının derecesi nedir (Clark)?',
      s_timpan: 'Tepe basıncı {b} daPa, kompliyans {c} ml olan timpanogram hangi tiptir (226 Hz, yetişkin)?',
      s_kaaSupra: 'Kulak üstü (supra-aural) kulaklıkta hava yolu için kullanılan KAA değeri kaç dB\'dir?',
      s_kaaInsert: 'Insert kulaklıkta {f} Hz\'de hava yolu için kullanılan KAA değeri kaç dB\'dir?',
      s_kemikKaa: 'Kemik yolunda maskeleme kararında KAA kaç dB alınır?',
      s_kemikAbg: 'Test kulağında hava-kemik farkı (ABG) en az kaç dB olunca kemik yolunda maskeleme yapılır?',
      s_baslangic: 'Başlangıç maskeleme düzeyi nasıl bulunur?',
      s_oaeSnr: 'OAE\'de bir frekansta emisyon var sayılması için sinyal-gürültü farkı en az kaç dB olmalı?',
      s_oaeFrek: 'OAE "geçti" sonucu için en az kaç frekansta emisyon olmalı?',
      s_abrI: 'ABR\'de I. dalga uyarandan yaklaşık kaç ms sonra görülür?',
      s_abrIV: 'Normal ABR\'de I–V dalgalar arası süre yaklaşık kaç ms\'dir?',
      s_abrV: 'Normal kişilerde V. dalga latansı yaklaşık kaç ms\'dir?',
      s_abrIletim: 'İletim tipi işitme kaybında ABR\'de ne beklenir?',
      s_abrIII_V: 'III–V dalgalar arası sürenin uzaması neyi düşündürür?',
      s_abrSiddet: 'Uyaran şiddeti azaldıkça ABR dalgalarında ne olur?',
      ekBaslik: 'Soru ekle (yönetici)', ekSoru: 'Soru', ekSecenek: 'Seçenek {h}', ekDogru: 'Doğru seçenek', ekAciklama: 'Açıklama (isteğe bağlı)', ekKaynak: 'Kaynak',
      ekKaydet: 'Soruyu kaydet', ekKaydedildi: 'Soru eklendi.', ekHata: 'Kaydedilemedi. Yetkin olmayabilir ya da bağlantı yok.', ekEksik: 'Soruyu, en az iki seçeneği ve kaynağı yaz.',
      ekListe: 'Eklenen sorular ({n})', ekSil: 'Sil', ekSilEmin: 'Emin misin?',
      not: 'Sorular uygulamadaki içerikten otomatik üretilir; sınır değerler kaynağa ve kliniğe göre değişebilir. Kendi ders kaynağınla doğrula. İlerlemen yalnızca bu cihazda saklanır.',
      kaynak: 'Kaynaklar: Terimler sözlüğü (ders notları), Clark derece tablosu, timpanometri ders slaytı, Katz Bölüm 6, OAE ders slaytı, ABRSONT ders notu.'
    },
    sdsrt: {
      baslik: 'SD / SRT hesaplayıcı',
      lead: 'Konuşma testinde her kelimeden sonra hastanın yanıtını işaretle; uygulama yüzdeyi hesaplar. Kelime sayısını bir kez yazarsın, cihaz hatırlar.',
      sekSd: 'SD (konuşmayı ayırt etme)', sekSrt: 'SRT (konuşmayı alma eşiği)',
      kulak: 'Kulak', sag: 'Sağ', sol: 'Sol',
      kelimeSayisi: 'Kelime sayısı', kelimeSayisiSrt: 'Her düzeyde kelime sayısı', sunum: 'Sunum düzeyi (dB HL)',
      tekrarEtti: 'Tekrar etti', cevapYok: 'Cevap yok / Tekrar etmedi',
      geriAl: 'Geri al', sifirla: 'Baştan başla', yeni: 'Yeni ölçüm',
      ilerleme: '{n} / {t} kelime', yuzde: 'Doğru: %{y}', dogruSay: '{d} doğru · {c} cevap yok / tekrar etmedi',
      bitti: 'Liste bitti: %{y} ({d} / {t})',
      sdOneri: 'SD genellikle 25 tek heceli kelimeyle, sıklıkla en rahat düzeyde (MCL) yapılır.',
      duzey: 'Düzey', duzeyDb: '{db} dB HL', azalt: '5 dB azalt', artir: '5 dB artır',
      srtTablo: 'Düzeyler', srtSatir: '{db} dB: {d} / {t} (%{y})',
      oneriAzalt: 'En az yarısı doğru: 10 dB azalt ({db} dB).', oneriArtir: 'Yarısından azı doğru: 5 dB artır ({db} dB).',
      srtSonuc: 'SRT: {db} dB HL', srtYok: 'Henüz yarısı doğru olan düzey yok.',
      srtKural: 'SRT, kelimelerin en az yarısının doğru tekrarlandığı en düşük düzeydir; her düzeyde en az 4 kelime verilir. Doğru tekrarda 10 dB azaltılır, tekrar edemezse 5 dB artırılır.',
      ssoGir: 'Saf ses ortalaması (500-1000-2000 Hz, isteğe bağlı)',
      uyumVar: 'SSO {sso}, SRT {srt} dB: uyumlu (beklenen +5 / −10 dB).', uyumYok: 'SSO {sso}, SRT {srt} dB: uyumsuz; eşikleri ya da maskelemeyi gözden geçir.',
      gecmis: 'Bu oturumdaki ölçümler', gecmisSd: '{k} · SD · {db} · %{y} ({d}/{t})', gecmisSrt: '{k} · SRT {db} dB HL',
      aktar: 'Vakalarım\'a aktar', aktarBaslik: 'Vakalarım\'a aktar',
      aktarOzetSd: '{k} kulak · SD %{y} ({d}/{t}){db}', aktarOzetSrt: '{k} kulak · SRT {db} dB HL',
      aktarYeni: 'Yeni vaka oluştur', aktarVar: 'Var olan vakaya ekle', aktarAra: 'Vaka ara (kimlik)', aktarBos: 'Kayıtlı vaka yok.',
      aktarUzerine: 'Bu kulakta kayıtlı değer var ({x}). Üzerine yazmak için yeniden dokun.',
      aktarTamam: '"{v}" vakasına eklendi.', aktarAc: 'Vakayı aç', aktarHata: 'Kaydedilemedi. Depolama alanı dolu ya da kapalı olabilir.', aktarKapat: 'Vazgeç',
      aktarNot: 'Sonuç vakanın Konuşma odyometrisi bölümüne yazılır; vakayı sonra düzenleyebilirsin.',
      aktarTaslakBaslik: 'Yeni vaka (SD / SRT)', aktarTaslakNot: 'Konuşma sonucu SD / SRT hesaplayıcıdan aktarıldı.',
      gecmisNot: 'Ölçümler kendiliğinden kaydedilmez; "Vakalarım\'a aktar" ile bir vakaya yazabilirsin.',
      not: 'Hesaplayıcı yalnızca sayar ve kuralı hatırlatır; tanı koymaz. Kelime listesi ve sunum düzeni kliniğine göre değişir.',
      kaynak: 'Kaynak: Odyolojide Laboratuvar Uygulamaları ders notu, Konuşma Odyometrisi (ODY 104).'
    }
  };
  if (typeof module !== "undefined" && module.exports) module.exports = V; else window.ALISTIRMA_VERI = V;
})();
