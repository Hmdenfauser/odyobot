Merhaba. OdyoBOT uygulamama (GitHub: Hmdenfauser/odyobot, GitHub Pages'te yayında olan bir PWA) "Odyo-DETECT" adında bir odyogram okuyucu ekleyeceğiz. Ben yazılım bilmiyorum; her adımı sade Türkçeyle, ne yaptığını açıklayarak ilerle.

## ÇALIŞMA KURALLARI
- Aşağıdaki aşamaları SIRAYLA ve TEK TEK yap. Her aşamanın sonunda dur, ne yaptığını sade bir dille özetle, sıradaki aşamada ne olacağını söyle ve onayımı bekle. Onayım olmadan bir sonraki aşamaya geçme.
- Değişikliklerden önce ayrı bir git dalı (branch) aç; ana dala ancak ben onaylayınca birleştir.
- Hiçbir gizli anahtarı (API anahtarı, Supabase service_role anahtarı) koda veya GitHub'a koyma.
- Benim yapmam gereken bir şey varsa (hesap açmak, panelden ayar yapmak) bunu tıklama tıklama, adım adım anlat.
- Mevcut tasarımı, renkleri ve diğer sekmeleri bozma.

## ODYO-DETECT NEDİR
Kullanıcı odyogramın fotoğrafını, görselini veya PDF'ini yükler. Uygulama önce kişisel bilgileri temizler, sonra yapay zekâ ile eşik değerlerini okur. Kullanıcı okunan değerleri kontrol edip onaylar. Uygulama işitme kaybının tipini ve derecesini yorumlar ve vakayı Vakalarım'a kaydeder. Kullanıcı izin verirse anonim veri bir arşive gider; ben ileride bu arşivle kendi deep learning modelimi eğiteceğim.

## AŞAMA 0 – İnceleme (kod değiştirme yok)
- Projeyi incele. Vakalarım verileri şu an nerede ve nasıl saklıyor, mevcut odyogram çiziciğin veri yapısı ne (frekanslar, kulak, hava/kemik yolu, maskeleme sembolleri)?
- Bulduklarını ve bu yol haritasının projeye nasıl oturacağını bana sade bir dille raporla.

## AŞAMA 1 – Supabase altyapısı
- Supabase hesabı ve proje açmamı adım adım anlat.
- Tablolar: anonim arşiv kayıtları ve eşik değerleri; görseller için bir depolama alanı (bucket).
- Satır düzeyinde güvenlik (RLS) açık olsun: kimse başkasının verisini okuyamasın; arşive yalnızca ekleme yapılabilsin.
- Vakalarım yine öncelikle cihazda saklansın. Arşive katkı İSTEĞE BAĞLI olsun (Ayarlar'da açılıp kapatılabilen bir seçenek).

## AŞAMA 2 – Dosya yükleme ve kişisel veri temizleme (hepsi telefonda)
- Fotoğraf, görsel (JPG/PNG) ve PDF kabul et. PDF'in yalnızca ilgili sayfasını görüntüye çevir; metin katmanını ve dosya bilgilerini at.
- Otomatik kırpma: yalnızca odyogramın ızgaralı grafik alanını kes. Otomatik kırpma tutmazsa kullanıcı çerçeveyi elle ayarlayabilsin.
- Kırpılan alanda telefonda yazı taraması yap (ör. Tesseract.js). 11 haneli sayı (TC), tarih, isim benzeri yazıları otomatik karart. Frekans ve dB etiketlerine dokunma.
- Görseli yeniden kodlayarak EXIF bilgilerini (konum, cihaz, tarih) sil.
- Kullanıcı karartılmamış bir yer görürse parmağıyla üstünü kapatabilsin.
- Kayıttan önce temizlenmiş görseli göster. "Bu görselin kişisel bilgi içermediğini onaylıyorum" kutusu işaretlenmeden devam edilemesin.
- Orijinal dosya hiçbir yere gönderilmesin ve hafızadan silinsin. Sunucuya yalnızca temizlenmiş görsel gidebilir.

## AŞAMA 3 – Yapay zekâ ile okuma
- Okuma işini bir Supabase Edge Function üzerinden yap; API anahtarı yalnızca orada (secrets) dursun.
- Hangi yapay zekâ servisini kullanacağımı sonra seçeceğim. Servis değiştirmek tek bir ayarla yapılabilsin; ileride kendi modelim de buraya takılabilsin.
- Yapay zekâdan yalnızca yapılandırılmış veri (JSON) iste: kulak (sağ/sol), yol (hava/kemik), maskeli mi, frekans, dB, "yanıt yok" işareti.
- Kötüye kullanıma karşı dosya boyutu ve istek sayısı sınırı koy.

## AŞAMA 4 – Kontrol ekranı
- Okunan değerleri mevcut odyogram çiziciğin üzerinde göster.
- Kullanıcı yanlış okunan noktaları düzeltebilsin ve onaylasın. Onaylanan değerler "doğru değer" kabul edilir.

## AŞAMA 5 – Yorum motoru (kurallarla, yapay zekâ yok)
- Derece: Clark 1981 sınıflaması (16–25 / 26–40 / 41–55 / 56–70 / 71–90 / 91+). SSO varsayılan olarak 500-1000-2000-4000 Hz ortalaması.
- Tip: iletim / sensörinöral / mikst, hava-kemik aralığına göre. Aralık sınırının varsayılanını bana sor; Ayarlar'dan değiştirilebilsin.
- Sınıflama ve SSO frekansları da Ayarlar'dan değiştirilebilsin.

## AŞAMA 6 – Vakalarım'a kayıt
- Temizlenmiş görsel, onaylanan değerler ve yorum birlikte Vakalarım'a kaydedilsin. Kaydın Odyo-DETECT ile oluşturulduğu belli olsun.

## AŞAMA 7 – Arşiv
- Kullanıcı arşive katkıyı açtıysa onaylanan vaka anonim olarak Supabase'e gitsin: temizlenmiş görsel, onaylanan eşikler, yapay zekânın ilk okuduğu ham değerler (hata ölçümü için) ve kullanılan modelin adı.
- Kimlik bilgisi, tam tarih veya cihaz bilgisi gitmesin.
- Arşivi bilgisayarıma model eğitimine uygun biçimde (görseller + etiket dosyası) indirebileceğim bir yöntem hazırla ve nasıl kullanacağımı anlat.

## AŞAMA 8 – Gizlilik metni
- Uygulamadaki "verileriniz cihazınızda saklanır" ifadesini şu anlamda güncelle: vakalar cihazda saklanır; kullanıcı arşive katkıyı seçerse yalnızca kişisel bilgilerden arındırılmış odyogram görseli ve eşik değerleri sunucuya gönderilir ve model geliştirmede kullanılır; katkı her an kapatılabilir.
- Tanıtım sitesinde de aynı ifade var. Onun nerede olduğunu bana sor ve aynı metinle güncelle.

## İLERİSİ (şimdi yapma, sadece bil)
Arşiv büyüyünce kendi modelimi eğitip Aşama 3'teki yapay zekâ servisinin yerine koyacağım. Bu yüzden okuma katmanı modüler kalsın.

Şimdi yalnızca AŞAMA 0 ile başla.