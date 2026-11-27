# Ses laboratuvarı — kaynaklar ve lisanslar

- **Model:** `gorsel3d/periferik.json` + `periferik.bin` (3D kulak modeli sayfasıyla aynı dosya; yalnızca okunur, değiştirilmez). Lisans ve değişiklik ayrıntıları: `gorsel3d/KAYNAKLAR.md`.
  - Sieber D. ve ark., OpenEar kütüphanesi, örnek ZETA — CC BY 4.0 — https://zenodo.org/records/1473724
  - Kulak kepçesi: Artec 3D kulak taraması — CC BY 3.0 — https://www.artec3d.com/3d-models/ear ("Dış kulak" sahnesinde çizilir, 2026-11-18).
- **Frekans–yer ilişkisi:** Greenwood D. D. (1990). A cochlear frequency-position function for several species — 29 years later. J Acoust Soc Am 87(6):2592–2605. https://doi.org/10.1121/1.399052
  İnsan için F = 165,4 × (10^(2,1·x) − 0,88), x = apeksten uzaklığın kanal uzunluğuna oranı.
- **Kod:** `seslab.js`, `gorsel3d/gorsel3d.js`'in kopyasından türetildi (2026-11-18). Animasyon yalnızca ekranda çizim sırasında uygulanır.

## Ekranda "Kaynaklar" satırı
Lisans gereği OpenEar atfı sayfanın altında kalmalı.

## Yaklaşık olanlar
- Kemikçik dönme ekseni: malleus–inkus ekleminden geçen, manubriuma ve zarın normaline dik eksen (modelden hesaplandı).
- Stapes: inkus ucundaki hareketin piston yönündeki payı kadar kayar (piston yönü: inkus–stapes ekleminden tabanın vestibüle değdiği noktaya).
- Zar: kenarı sabit, umboya doğru artan esneme.
- Yürüyen dalga: skala media üzerinde, oval pencereye en yakın uçtan ağ üzerinde ölçülen uzaklıkla (0 baz, 1 apeks). Modeldeki skala media yaklaşık 19 mm (gerçek kanal ~32–35 mm); oranlar bu uzunluğa yayılır.
- İnkus: malleusla aynı eklem noktası çevresinde döner, 0,6 radyan geriden ve %88 genlikle (eklemdeki küçük göreli hareket görünsün diye büyütüldü; gerçekte ikisi çoğunlukla birlikte hareket eder).
- Kepçedeki halkalar: kanal girişine uzaklığa göre içe akan dalga; kepçenin akustik etkisi (yön, rezonans) hesaplanmadı.
- Oval pencere: vestibülün stapes tabanına ~2,8 mm yakın kısmı parlar; modelde ayrı oval pencere parçası yok.
- VIII. sinirdeki mor atımlar: elektriksel sinyalin yönünü gösterir (kokleadan beyin sapına); sinir lifi ya da aksiyon potansiyeli modeli değildir. Modelde koklear ve vestibüler dallar ayrılmadığı için bütün sinir boyunca çizilir.
- 125 Hz: Greenwood ile bazalden ~%90. En apeks ~20 Hz.
- Bütün hareketler büyütülmüş ve yavaşlatılmıştır.

## Denge kipi (2026-11-18)
- Epley J. M. (1992). The canalith repositioning procedure. Otolaryngol Head Neck Surg 107(3):399–404. https://doi.org/10.1177/019459989210700310
- Bhattacharyya N. ve ark. (2017). Clinical Practice Guideline: BPPV (Update). Otolaryngol Head Neck Surg 156(3 Suppl):S1–S47. https://doi.org/10.1177/0194599816689667
- Kod: `denge.js` (hesaplar, Node testi `testler/denge-test.js`).

### Yaklaşık olanlar (denge)
- Utrikulus ve sakkulus makulaları modelde yok; vestibül içine yaklaşık konum ve büyüklükte çizildi. Utrikulus baş dikken yatay, sakkulus dikey kabul edildi (gerçekte utrikulus hafif eğiktir).
- Otolit zarı kayması = kuvvetin makula düzlemindeki bileşeni × 0,35 mm/g (çok büyütülmüş). Kristal boyutları da büyütüldü.
- Posterior kanal yolu modelden çıkarıldı (kanal kesitinin açısal dilimlerdeki ortalaması, yumuşatılmış; krus kommune dahil). Kristaller yol boyunca yerçekimi bileşeniyle kayar (basit sürtünmeli model); kupula sinyali kanaldaki kristallerin ortalama hızıdır.
- Baş pozisyonları: Dix-Hallpike baş 45° sağa + sırtüstü + 20° sarkık; Epley 2 baş 45° sola; Epley 3 sol yan, baş 135°; Epley 4 oturur, baş solda, 20° öne eğik. Geçişler kısaltıldı.
- Silik baş: şematik elipsoid baş (labirente göre küçültülmüş); yalnızca pozisyonu göstermek içindir.
- Otolit zarı: baş döndükten sonra sönümlü yay gibi yeni konumuna geçer (gerçekte kayma anlıktır; görülebilsin diye ertelendi).

## Hasta nasıl duyar? (2026-11-27, `duyum.js`)
- Ders notları (proje sahibinin Drive'ı): Ayırıcı Tanı 3 sl. 25–32 (efüzyonlu otitis media); İşitme Cihazları giriş sl. 12–16 (işitme kaybının etkileri) ve sinyal işleme (WDRC: kırılma noktası, oran ≤4:1, amaç dinamik aralığa yerleştirme); Elektrofizyoloji ABR sl. 41 (işitsel nöropati spektrum bozukluğu); Koklear/Retrokoklear sl. 12; İmplantlar giriş sl. 18.
- Shannon R. V., Zeng F.-G., Kamath V., Wygonski J., Ekelid M. (1995). Speech recognition with primarily temporal cues. Science 270:303–304. (Bant süzgeci → yarım dalga doğrultma + alçak geçiren zarf (16/50/160/500 Hz) → aynı banttaki beyaz gürültüyü biçimlendirme; 50–500 Hz arası fark yok; 3–4 bantla yüksek tanıma.)
- Friesen L. M., Shannon R. V., Başkent D., Wang X. (2001). Speech recognition in noise as a function of the number of spectral channels. J Acoust Soc Am 110(2):1150–1163. (KI kullanıcılarında ≈7–8 etkin kanal.)
- Zeng F.-G. ve ark. (1999). Temporal and speech processing deficits in auditory neuropathy. NeuroReport. (Nöropati benzetimi yaklaşımı; parametreleri okunamadı.)
- Pichora-Fuller M. K., Schneider B. A., MacDonald E., Pass H. E., Brown S. (2007). Temporal jitter disrupts speech intelligibility: A simulation of auditory aging. Hear Res 223(1–2):114–121. doi:10.1016/j.heares.2006.10.009 (1,2 kHz altında titreşim; tam metin okunamadı, sayısal titreşim değerleri buradan alınmadı.)
- Otitis media with effusion in children: Cross-frequency correlation in pure tone audiometry. PLoS ONE 2019 (PMC6705822): 500–2000 Hz ortalaması 18–35 dB HL, yaklaşık düz.
- Greenwood (1990): kanal sınırları (yukarıda).
- Konuşma kaydı yok: açık lisanslı Türkçe kayıt bulunamadı; Common Voice platform koşulları yeniden yayımlamayı kısıtlıyor (2026-11-27 incelendi). Ses: kodla üretilen özgün melodi ya da kullanıcının mikrofonu (yalnızca bellekte).

### Yaklaşık olanlar (duyum)
- Düzey ölçeği: giriş sesinin RMS'i 65 dB kabul edilir; UCL 100 dB; dB HL ile bant düzeyi doğrudan karşılaştırılır (şematik).
- Sensörinöral kayıp: yalnızca duyulabilirlik + rekrütman (16 bantta genişleme). Frekans/zaman çözümlemesi benzetilmedi → cihaz açıkken ses gerçekte olduğundan iyi duyulur (ekranda yazıyor).
- Cihaz: [20, 100] dB giriş → [eşik, 100] dB, en çok 50 dB kazanç. Reçete formülü (NAL/DSL) değildir.
- Nöropati dereceleri (titreşim 0,15/0,3/0,6 ms RMS, 100 Hz bant; zarf 32/16/8 Hz) şematiktir.
- Süzgeçler sıfır fazlı (ileri + geri); bantlar toplanınca giriş birebir geri gelir (kayıp 0 iken ses değişmez, testte).
