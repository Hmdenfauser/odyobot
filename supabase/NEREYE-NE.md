# Supabase'e yapıştırılacak dosyalar

Bu klasördeki dosyalar Supabase'de şu anda geçerli olması gereken hâldir. Bir dosya değişince Claude bu listeyi günceller
ve "Güncelleme geçmişi"ne bir satır ekler. Yapıştırmadan önce bu sayfaya bak.

| Dosya | Supabase'de nereye | Nasıl |
|---|---|---|
| `sql-editor.sql` | **SQL Editor** | Tamamını yapıştır → **Run**. Yeniden çalıştırmak zararsızdır (veriler silinmez). |
| `functions/odyo-oku/index.ts` | **Edge Functions → odyo-oku → Code** | İçindekileri sil (Ctrl+A, Delete) → yapıştır → **Deploy**. Sonra **Verify JWT kapalı** mı bak. |

Karıştırma: `.ts` dosyası SQL Editor'a, `.sql` dosyası Edge Function'a yapıştırılmaz.
Yanlışlıkla yapıştırıp çalıştırırsan Supabase hata verir ve hiçbir şey değişmez; doğru yere yeniden yapıştırman yeter.

`config.toml` yapıştırılmaz (yalnızca komut satırından yayın için).
Gizli anahtarlar (OpenAI vb.) hiçbir dosyada yok; yalnızca **Edge Functions → Secrets**'ta durur (`OPENAI_API_KEY`).

## Bilgisayarda çalıştırılan: arşivi indirme
`arsiv-indir.mjs` Supabase'e yapıştırılmaz; arşivi bilgisayara indirir (yalnızca okur, sunucuda hiçbir şeyi değiştirmez).
1. Supabase → **Project Settings → API Keys** → gizli anahtarı kopyala (eski tür: **service_role** → Reveal; yeni tür: **Secret keys**).
   Bu anahtar her şeye erişir: sohbete, bir dosyaya ya da GitHub'a **yapıştırma**.
2. Proje klasöründe PowerShell aç → `node supabase/arsiv-indir.mjs` → anahtarı sorduğunda yapıştır (ekranda görünmez) → Enter.
3. Sonuç `ham-gorseller/odyo-detect-arsiv/` klasöründe (git dışı): `gorseller/`, `arsiv.json`, `esikler.csv` (Excel), `OZET.txt` (doğruluk).
   Üye kodu ve ekleme zamanı indirilmez; arşivden silinen kayıtların görselleri bir sonraki indirmede bu klasörden de silinir.

## Güncelleme geçmişi
Her satırda "yapıştırıldı mı?" sütununu sen söyleyince Claude işaretler.

| Tarih | Dosya | Ne değişti | Yapıştırıldı mı? |
|---|---|---|---|
| 2026-12-04 | `sql-editor.sql` | İlk kurulum: ayar, kullanım sayaçları, arşiv tablosu, `arsiv` deposu, güvenlik | ✅ |
| 2026-12-05 | `functions/odyo-oku/index.ts` | İlk sürüm: yapay zekâ ile okuma, günlük sınır, aç/kapa | ✅ |
| 2026-12-05 | `functions/odyo-oku/index.ts` | Arşiv (Aşama 7): okuma makbuzu, görseli ve onaylı değerleri arşive kaydetme | ✅ (gerçek arşiv denemesi bekliyor) |
| 2026-12-05 | `sql-editor.sql` | Yalnızca dosyanın yeri değişti (kökten bu klasöre); içerik aynı, yeniden çalıştırmak gerekmez | — |
| 2026-12-05 | `sql-editor.sql` | Yedek: arşiv kaydına sahip (üye kodu) ve eklenme sütunları, listeleme/silme/bağış yetkileri. **Fonksiyondan önce çalıştır.** | ✅ |
| 2026-12-05 | `functions/odyo-oku/index.ts` | Yedek: Arşivim (listele, sil), hesap silinirken bağış/silme; katkı metni sürümü k2 | ✅ |
| 2026-12-05 | `functions/odyo-oku/index.ts` | Senkron: makbuz 1 yıl geçerli, aynı görsel yeniden gelince eşikler güncellenir, Arşivim görsel özetini döndürür, hata kayıtları ayrıntılı. SQL değişmedi. | ✅ |
| 2026-12-05 | `functions/odyo-oku/index.ts` | Elle girilen vakanın fotoğrafı: makbuzsuz arşiv (`kaynak: "elle"`, model "elle", üye başına 24 saatte 20 yeni kayıt), fotoğraf değişince eskisini görsel özetiyle silme. SQL değişmedi. | ✅ |
| 2026-12-05 | `sql-editor.sql` | Vaka yedeği: `vaka_yedek` tablosu (şifreli vaka, üye koduna bağlı), güvenlik ve yetkiler. Kontrol sorgusu artık 4 satır. **Fonksiyondan önce çalıştır.** | ✅ |
| 2026-12-05 | `functions/odyo-oku/index.ts` | Vaka yedeği: `vakaCek`, `vakaYaz`, `vakaSilHepsi` (AES-GCM şifreleme); hesap silinince vaka yedeği de silinir | ✅ |
| 2026-12-05 | `sql-editor.sql` | Gizlilik: kişiye ait günlük okuma sayaçları 30 günden sonra kendiliğinden silinir (`kota_al`). Yalnızca SQL; fonksiyon değişmedi. | ✅ |
| 2026-12-05 | `functions/odyo-oku/index.ts` | Arşiv: bir kayıt silinirken görsel başka bir kayıtta da kullanılıyorsa dosya silinmez; Arşivim görseli depoda olmayan kaydı `eksik` diye bildirir ve aynı görsel yeniden gelince dosya yüklenir, kayıt ikilenmez. SQL değişmedi. | ✅ |
| 2026-12-05 | `functions/odyo-oku/index.ts` | Odyo-DETECT erişimi üç seçenek: Firestore `ayar/odyodetect.mod` = herkes / yonetici / kapali (kapalıda yönetici de okuyamaz). Eski `acik` alanı da okunur. SQL değişmedi. | ⏳ |
