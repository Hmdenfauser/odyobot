/* Reklam ayarı (2026-12-04; 2026-12-08'den beri reklam birimleri Yönetim panelinden girilir).
   istemci: Google AdSense yayıncı kimliği. Herkese açık bir tanımlayıcıdır (ads.txt'te de yazar), şifre değildir.
   Reklamların açık/kapalı olması ve 4 reklam biriminin numaraları burada DEĞİL, Firestore ayar/reklam belgesindedir:
   Yönetim paneli → Ayarlar → "Reklamlar (Google AdSense)". Anahtar kapalıyken ya da hiç birim girilmemişken
   onay penceresi, reklam alanları ve reklam paragrafları görünmez, Google'ın betiği yüklenmez.
   slotlar: yalnızca panel hiç kaydedilmemişse kullanılan yedek değerler (boş bırakılır). */
window.ODYOBOT_REKLAM = {
  istemci: 'ca-pub-9894139104086123',
  slotlar: { ana: '', not: '', kutuphane: '', tanitim: '' }
};
