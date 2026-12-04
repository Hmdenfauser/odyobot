/* Reklam ayarı (2026-12-04). Google AdSense yayıncı kimliği ve reklam birimleri.
   Kimlik herkese açık bir tanımlayıcıdır (ads.txt'te de yazar), şifre değildir.
   istemci boşken reklam ALTYAPISI TAMAMEN KAPALI: onay penceresi, reklam alanları ve reklam paragrafları görünmez.
   Açarken (CLAUDE.md "Reklamı açma" adımları): istemci + slotlar yazılır, iki HTML'in CSP satırı genişletilir, köke ads.txt eklenir. */
window.ODYOBOT_REKLAM = {
  istemci: '',            // yayıncı kimliği: 'ca-pub-9894139104086123' (AdSense onayı + reklam birimleri gelince buraya yazılır)
  slotlar: {              // AdSense → Reklamlar → Reklam birimine göre → Görüntülü reklam birimi kimlikleri (yalnızca rakam)
    ana: '',              // Ana sayfa: Duyurular ile Günün terimi arasında
    not: '',              // Ders notu / manevra sayfasının altı
    kutuphane: '',        // Kütüphane listesinin altı
    tanitim: ''           // odyobot.com tanıtım sayfası
  }
};
