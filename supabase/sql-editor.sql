-- OdyoBOT · Odyo-DETECT · Supabase kuralları ve tabloları (firestore.rules'un Supabase karşılığı)
-- BU DOSYA SUPABASE'DE ŞU AN GEÇERLİ OLAN HÂLDİR. Supabase'de bir şey değişirse önce bu dosya güncellenir.
-- Dosya: supabase/sql-editor.sql (nereye ne yapıştırılır: supabase/NEREYE-NE.md)
-- Kullanım: Supabase → SQL Editor → bu dosyanın tamamını yapıştır → Run. Yeniden çalıştırmak zararsızdır:
-- tablolar ve veriler silinmez; fonksiyonlar ve güvenlik ayarları bu dosyadaki hâline döner.
-- Not: 'ayar' tablosundaki mevcut değerler (günlük sınır vb.) yeniden çalıştırınca değişmez; panelden düzenlenir.
-- Geçmiş: 2026-12-04 ilk kurulum (Aşama 1), proje sahibi çalıştırdı.
--         2026-12-05 yedek: arsiv.sahip (üye kodu) ve arsiv.eklenme; listeleme/silme/bağış için yetkiler.
--         2026-12-05 gizlilik: kota_al kişiye ait 30 günden eski sayaçları siler.
--
-- İlke: tarayıcıdan (anon / authenticated) hiçbir tabloya, fonksiyona ya da dosyaya doğrudan erişim YOK.
-- Her şey Edge Function üzerinden geçer; o da isteği yapan kişinin gerçek bir OdyoBOT üyesi olduğunu
-- (Firebase girişi) doğruladıktan sonra gizli service_role yetkisiyle yazar. Böylece:
--   * arşive yalnızca ekleme yapılır, kimse arşivi okuyamaz/değiştiremez/silemez (yalnızca proje sahibi panelden),
--   * günlük sınırlar atlatılamaz.

-- 1) Ayarlar: yapay zekâ servisi, model, günlük sınırlar. Panelde Table Editor → ayar'dan değiştirilebilir.
create table if not exists public.ayar (
  anahtar text primary key,
  deger   jsonb not null
);
insert into public.ayar (anahtar, deger) values
  ('okuma', '{"saglayici": "openai", "model": "gpt-6.2-sol", "kisiGunluk": 3, "toplamGunluk": 100, "yeniHesapSaat": 24, "acik": true}')
on conflict (anahtar) do nothing;

-- 2) Günlük kullanım sayaçları. "kim" = Firebase üye kimliğinin özeti (SHA-256), kimliğin kendisi değil.
--    kim = '*' satırı herkesin o günkü toplamıdır. Gün Türkiye saatine göre.
create table if not exists public.kullanim (
  kim  text not null,
  gun  date not null,
  sayi integer not null default 0,
  primary key (kim, gun)
);

-- Bir okuma hakkı al: önce genel tavan, sonra kişisel sınır. Sınır aşılırsa hata verir ve
-- iki sayaç da geri alınır (aynı işlem içinde). Dönen değer: kişinin bugün kalan hakkı.
create or replace function public.kota_al(p_kim text, p_kisi integer, p_toplam integer)
returns integer language plpgsql security definer set search_path = public as $$
declare
  g date := (now() at time zone 'Europe/Istanbul')::date;
  n integer;
begin
  -- Kişiye ait sayaçlar 30 günden uzun tutulmaz (gizlilik metninde söz verildi, 2026-12-05); '*' toplamları kalır.
  delete from kullanim where kim <> '*' and gun < g - 30;
  insert into kullanim (kim, gun, sayi) values ('*', g, 1)
    on conflict (kim, gun) do update set sayi = kullanim.sayi + 1 returning sayi into n;
  if n > p_toplam then raise exception 'KOTA_TOPLAM'; end if;
  insert into kullanim (kim, gun, sayi) values (p_kim, g, 1)
    on conflict (kim, gun) do update set sayi = kullanim.sayi + 1 returning sayi into n;
  if n > p_kisi then raise exception 'KOTA_KISI'; end if;
  return p_kisi - n;
end $$;

-- Yapay zekâ servisi hata verirse hak geri verilir.
create or replace function public.kota_iade(p_kim text)
returns void language plpgsql security definer set search_path = public as $$
declare g date := (now() at time zone 'Europe/Istanbul')::date;
begin
  update kullanim set sayi = greatest(sayi - 1, 0) where gun = g and kim in ('*', p_kim);
end $$;

-- 3) Arşiv (kullanıcı Ayarlar'da katkıyı açtıysa). Ad, vaka kimliği, notlar, cihaz bilgisi YOK.
--    2026-12-05'ten beri yedek de: "sahip" = üye kimliğinin SHA-256 özeti (kullanim.kim ile aynı), yalnızca sahibi
--    kendi kayıtlarını listeler/siler. Hesap silinirken bağış seçilirse sahip ve eklenme NULL yapılır (anonim araştırma
--    verisi, geri alınamaz); seçilmezse kayıt ve görsel silinir. Araştırma için dışa aktarırken sahip ve eklenme yazılmaz.
create table if not exists public.arsiv (
  id           uuid primary key default gen_random_uuid(),
  ay           text not null default to_char(now() at time zone 'Europe/Istanbul', 'YYYY-MM'),  -- yalnızca ay
  gorsel       text not null,           -- depodaki dosya adı (arsiv/<id>.jpg)
  esikler      jsonb not null,          -- kullanıcının onayladığı değerler ("doğru değer")
  ham_okuma    jsonb not null,          -- yapay zekânın ilk okuduğu değerler (hata ölçümü için)
  model        text not null,           -- okumayı yapan model (ör. gpt-6.2-sol)
  onay_surumu  text not null            -- kullanıcının kabul ettiği katkı metninin sürümü
);

alter table public.arsiv add column if not exists sahip text;
alter table public.arsiv add column if not exists eklenme timestamptz default now();
create index if not exists arsiv_sahip on public.arsiv (sahip);

-- 4) Arşiv görselleri için özel (herkese kapalı) depo: en çok 2 MB, yalnızca JPEG/WebP.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('arsiv', 'arsiv', false, 2097152, array['image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- 4b) Vaka yedeği (2026-12-05): Vakalarım'da "Vakalarımı hesabımla eşitle" açan üyenin vakaları. İsteğe bağlı, varsayılan kapalı.
--     Araştırma arşivinden AYRI: dışa aktarılmaz, model eğitiminde kullanılmaz, hesap silinince (bağış seçilse bile) silinir.
--     veri = vaka JSON'u, sunucuda (Edge Function) AES-GCM ile şifrelenmiş; anahtar tabloda değil. silindi = silinen vakanın izi.
create table if not exists public.vaka_yedek (
  sahip      text    not null,          -- üye kimliğinin SHA-256 özeti (arsiv.sahip ile aynı)
  vaka       text    not null,          -- vakanın cihazdaki kimliği
  guncelleme bigint  not null,          -- vakanın son değişme zamanı (ms); son değişen kazanır
  silindi    boolean not null default false,
  veri       text,                      -- şifreli vaka (silinmişse boş)
  primary key (sahip, vaka)
);

-- 5) Güvenlik: satır düzeyinde güvenlik (RLS) açık ve hiçbir kural yok = tarayıcıdan erişim tamamen kapalı.
alter table public.ayar     enable row level security;
alter table public.kullanim enable row level security;
alter table public.arsiv    enable row level security;
alter table public.vaka_yedek enable row level security;
revoke all on public.ayar, public.kullanim, public.arsiv, public.vaka_yedek from anon, authenticated;
revoke all on function public.kota_al(text, integer, integer), public.kota_iade(text) from public, anon, authenticated;
grant select on public.ayar to service_role;
grant select, insert, update on public.kullanim to service_role;
grant select, insert, update, delete on public.arsiv to service_role;
grant select, insert, update, delete on public.vaka_yedek to service_role;
grant execute on function public.kota_al(text, integer, integer), public.kota_iade(text) to service_role;
-- Depo (storage.objects) için de kural eklenmedi: tarayıcı arşiv görsellerini ne yükleyebilir ne okuyabilir.

-- Kontrol: aşağıdaki sorgu 4 satır, hepsinde rls = true göstermeli.
select tablename, rowsecurity as rls from pg_tables where schemaname = 'public' and tablename in ('ayar', 'kullanim', 'arsiv', 'vaka_yedek');
