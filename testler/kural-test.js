// Güvenlik kuralları testi (Firebase emülatörü). Proje klasöründe çalışmaz; gerekenler: Java (JRE 21), npm ile
// firebase-tools, @firebase/rules-unit-testing, firebase (ayrı bir geçici klasöre kurulur; CLAUDE.md §4 "Kural testi").
// Çalıştırma: o klasörde firebase.json + firestore.rules kopyası ile
//   npx firebase emulators:exec --only firestore --project demo-odyobot "node kural-test.js firestore.rules"
// 2026-12-01: 60/60 geçti (meslek/alan dahil). 2026-12-07: moderatör, süreli askı, Kütüphane sırası eklendi.
const fs = require('fs');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { doc, setDoc, getDoc, getDocs, updateDoc, deleteDoc, writeBatch, collection, serverTimestamp, increment, Timestamp } = require('firebase/firestore');
const ADMIN = 'gkXwWVHUirZTWZd7gYwRUqXUCUv2';
let gecti = 0, kaldi = 0;
async function dene(ad, beklenen, fn) {
  try { await (beklenen ? assertSucceeds(fn()) : assertFails(fn())); gecti++; }
  catch (e) { kaldi++; console.log('KALDI:', ad, '(beklenen: ' + (beklenen ? 'izin' : 'red') + ')', (e && e.message || '').slice(0, 200)); }
}
(async () => {
  const env = await initializeTestEnvironment({ projectId: 'demo-odyobot', firestore: { rules: fs.readFileSync(process.argv[2], 'utf8'), host: '127.0.0.1', port: 8080 } });
  const gun = 86400000, simdi = Date.now();
  await env.withSecurityRulesDisabled(async (c) => {
    const d = c.firestore();
    await setDoc(doc(d, 'ayar/uyelik'), { kayitAcik: true });
    for (const [uid, yas] of [['eski1', 2], ['eski2', 3], ['eski3', 5], ['eski5', 7], ['yeni1', 0.01], ['askili', 10]]) {
      await setDoc(doc(d, 'uyeOzet/' + uid), { ad: uid, meslek: '', eposta: uid + '@x.com', dogrulandi: true, saglayici: 'password', olusturma: Timestamp.fromMillis(simdi - yas * gun), sonGiris: Timestamp.fromMillis(simdi) });
    }
    await setDoc(doc(d, 'yasaklar/askili'), { neden: 'test', ad: 'askili', olusturma: simdi });
    await setDoc(doc(d, 'forum/g1'), { kategori: 'ders', baslik: 'Başlık', metin: 'Metin', yazarId: 'eski2', yazarAd: 'e2', yazarMeslek: '', olusturma: simdi, guncelleme: simdi, cevapSayisi: 0, sonCevap: 0, gizli: false });
  });
  const kim = (uid, dogru = true) => env.authenticatedContext(uid, { email: uid + '@x.com', email_verified: dogru }).firestore();
  const gonderi = (uid, baslik, metin) => ({ kategori: 'ders', baslik, metin, yazarId: uid, yazarAd: uid, yazarMeslek: '', olusturma: Date.now(), guncelleme: Date.now(), cevapSayisi: 0, sonCevap: 0, gizli: false });
  function yaz(d, uid, id, v, hiz = true) {
    const b = writeBatch(d); b.set(doc(d, 'forum/' + id), v);
    if (hiz) b.set(doc(d, 'hiz/' + uid), { son: serverTimestamp() });
    return b.commit();
  }
  const e1 = kim('eski1'), e3 = kim('eski3'), y1 = kim('yeni1'), ask = kim('askili'), ad = kim(ADMIN), e2 = kim('eski2');

  // Hız sınırı
  await dene('eski üye gönderi + hız', true, () => yaz(e1, 'eski1', 'p1', gonderi('eski1', 'Soru bir', 'Metin')));
  await dene('hemen ikinci gönderi', false, () => yaz(e1, 'eski1', 'p2', gonderi('eski1', 'Soru iki', 'Metin')));
  await dene('hız kaydı olmadan gönderi', false, () => yaz(e3, 'eski3', 'p3', gonderi('eski3', 'Soru üç', 'Metin'), false));
  await dene('başkasının hız kaydı', false, () => setDoc(doc(e3, 'hiz/eski1'), { son: serverTimestamp() }));
  await dene('hız: sunucu zamanı yerine sayı', false, () => setDoc(doc(e3, 'hiz/eski3'), { son: Timestamp.fromMillis(0) }));
  // Bağlantı
  await dene('iki bağlantı', false, () => yaz(e3, 'eski3', 'p4', gonderi('eski3', 'Kaynak', 'https://a.com ve www.b.com')));
  await dene('eski üye tek bağlantı', true, () => yaz(e3, 'eski3', 'p5', gonderi('eski3', 'Kaynak', 'bak HTTPS://pubmed.org/1')));
  await dene('yeni üye tek bağlantı', false, () => yaz(y1, 'yeni1', 'p6', gonderi('yeni1', 'Kaynak', 'www.site.com')));
  await dene('yeni üye bağlantısız', true, () => yaz(y1, 'yeni1', 'p7', gonderi('yeni1', 'Merhaba', 'Bağlantı yok')));
  await dene('başlıkta bağlantı + metinde bağlantı', false, () => yaz(e2, 'eski2', 'p8', gonderi('eski2', 'http://a.com', 'www.b.com')));
  // Askı, doğrulama
  await dene('askıdaki üye gönderi', false, () => yaz(ask, 'askili', 'p9', gonderi('askili', 'Merhaba', 'Metin')));
  await dene('doğrulanmamış üye', false, () => yaz(kim('eski2', false), 'eski2', 'p10', gonderi('eski2', 'Merhaba', 'Metin')));
  // Yönetici: hız kaydı gerekmez, bağlantı serbest (tek)
  await dene('yönetici hızsız gönderi', true, () => yaz(ad, ADMIN, 'a1', gonderi(ADMIN, 'Duyuru', 'https://odyobot.com'), false));
  await dene('yönetici ikinci gönderi hemen', true, () => yaz(ad, ADMIN, 'a2', gonderi(ADMIN, 'Duyuru 2', 'Metin'), false));
  // Cevap + sayaç + hız
  await dene('cevap (eski2, g1 altında)', true, () => {
    const b = writeBatch(e2);
    b.set(doc(e2, 'forum/g1/cevaplar/c1'), { metin: 'Cevap', yazarId: 'eski2', yazarAd: 'e2', yazarMeslek: '', olusturma: Date.now(), guncelleme: Date.now(), gizli: false });
    b.update(doc(e2, 'forum/g1'), { cevapSayisi: 1, sonCevap: Date.now(), sonCevapYazar: 'eski2' });
    b.set(doc(e2, 'hiz/eski2'), { son: serverTimestamp() }); return b.commit();
  });
  // Şikâyet
  const sik = (d, uid, hedefYazar) => {
    const b = writeBatch(d);
    b.set(doc(d, 'sikayetler/g1_' + uid), { hedef: 'forum/g1', neden: 'test', sikayetEden: uid, olusturma: Date.now(), ozet: 'Başlık', hedefYazar });
    b.update(doc(d, 'forum/g1'), { sikayetSayisi: increment(1) }); return b.commit();
  };
  await dene('şikâyet + sayaç', true, () => sik(e1, 'eski1', 'eski2'));
  await dene('aynı üye ikinci şikâyet', false, () => sik(e1, 'eski1', 'eski2'));
  await dene('şikâyet belgesiz sayaç artırma', false, () => updateDoc(doc(e3, 'forum/g1'), { sikayetSayisi: increment(1) }));
  await dene('sayacı 2 artırma', false, () => { const b = writeBatch(e3); b.set(doc(e3, 'sikayetler/g1_eski3'), { hedef: 'forum/g1', neden: '', sikayetEden: 'eski3', olusturma: Date.now() }); b.update(doc(e3, 'forum/g1'), { sikayetSayisi: increment(2) }); return b.commit(); });
  await dene('kendi yazısını şikâyet', false, () => sik(e2, 'eski2', 'eski2'));
  await dene('askıdaki üye şikâyet', false, () => sik(ask, 'askili', 'eski2'));
  await dene('rastgele adlı şikâyet belgesi', false, () => setDoc(doc(e3, 'sikayetler/rastgele123'), { hedef: 'forum/g1', neden: '', sikayetEden: 'eski3', olusturma: Date.now() }));
  await dene('cevaba şikâyet', true, () => {
    const b = writeBatch(e3);
    b.set(doc(e3, 'sikayetler/g1_c1_eski3'), { hedef: 'forum/g1/cevaplar/c1', neden: '', sikayetEden: 'eski3', olusturma: Date.now(), ozet: 'Cevap', hedefYazar: 'eski2' });
    b.update(doc(e3, 'forum/g1/cevaplar/c1'), { sikayetSayisi: increment(1) }); return b.commit();
  });
  await dene('yönetici sayacı sıfırlar', true, () => updateDoc(doc(ad, 'forum/g1'), { sikayetSayisi: 0 }));
  await dene('üye sayacı sıfırlayamaz', false, () => updateDoc(doc(e3, 'forum/g1'), { sikayetSayisi: 0 }));
  await dene('yönetici şikâyetleri okur', true, () => getDocs(collection(ad, 'sikayetler')));
  await dene('üye şikâyetleri okuyamaz', false, () => getDocs(collection(e1, 'sikayetler')));
  // Yazar düzenlemesi: bağlantı kuralı ve askı
  await dene('yazar düzenler (tek bağlantı, eski)', true, () => updateDoc(doc(e3, 'forum/p5'), { baslik: 'Kaynak 2', metin: 'www.x.com', kategori: 'ders', guncelleme: Date.now() }));
  await dene('yazar düzenler (iki bağlantı)', false, () => updateDoc(doc(e3, 'forum/p5'), { baslik: 'Kaynak 2', metin: 'www.x.com www.y.com', kategori: 'ders', guncelleme: Date.now() }));
  // Üye özeti
  const yeniUid = 'taze1', taze = kim(yeniUid);
  const ozet = (o) => Object.assign({ ad: 'Taze', meslek: '', eposta: yeniUid + '@x.com', dogrulandi: true, saglayici: 'password', sonGiris: serverTimestamp() }, o);
  await dene('özet: yanlış e-posta', false, () => setDoc(doc(taze, 'uyeOzet/' + yeniUid), ozet({ eposta: 'baska@x.com', olusturma: serverTimestamp() })));
  await dene('özet: geçmiş tarihli kayıt', false, () => setDoc(doc(taze, 'uyeOzet/' + yeniUid), ozet({ olusturma: Timestamp.fromMillis(0) })));
  await dene('özet: doğru', true, () => setDoc(doc(taze, 'uyeOzet/' + yeniUid), ozet({ olusturma: serverTimestamp() })));
  await dene('özet: güncelleme (merge, olusturma korunur)', true, () => setDoc(doc(taze, 'uyeOzet/' + yeniUid), ozet({}), { merge: true }));
  await dene('özet: kayıt zamanını değiştirme', false, () => setDoc(doc(taze, 'uyeOzet/' + yeniUid), ozet({ olusturma: Timestamp.fromMillis(0) }), { merge: true }));
  await dene('özet: doğrulandı yalanı', false, () => setDoc(doc(kim('taze2', false), 'uyeOzet/taze2'), Object.assign(ozet({ olusturma: serverTimestamp() }), { eposta: 'taze2@x.com', dogrulandi: true })));
  await dene('özet: başkasınınkini okuma', false, () => getDoc(doc(e1, 'uyeOzet/' + yeniUid)));
  await dene('özet: yönetici listeler', true, () => getDocs(collection(ad, 'uyeOzet')));
  await dene('özet: yönetici yazamaz', false, () => setDoc(doc(ad, 'uyeOzet/' + yeniUid), ozet({}), { merge: true }));
  await dene('hız: yönetici listeler', true, () => getDocs(collection(ad, 'hiz')));
  await dene('hız: üye listeleyemez', false, () => getDocs(collection(e1, 'hiz')));
  // Askı kayıtları
  await dene('askı: yönetici yazar', true, () => setDoc(doc(ad, 'yasaklar/eski3'), { neden: 'x', ad: 'e3', olusturma: Date.now() }));
  await dene('askı: üye yazamaz', false, () => setDoc(doc(e1, 'yasaklar/eski2'), { neden: 'x', ad: 'e2', olusturma: Date.now() }));
  await dene('askı: kendi askısını silemez', false, () => deleteDoc(doc(e3, 'yasaklar/eski3')));
  await dene('askı: kendisi okur', true, () => getDoc(doc(e3, 'yasaklar/eski3')));
  await dene('askı: başkası okuyamaz', false, () => getDoc(doc(e1, 'yasaklar/eski3')));
  await dene('askıya alınan artık düzenleyemez', false, () => updateDoc(doc(e3, 'forum/p5'), { baslik: 'Kaynak 3', metin: 'yok', kategori: 'ders', guncelleme: Date.now() }));
  await dene('askı: yönetici kaldırır', true, () => deleteDoc(doc(ad, 'yasaklar/eski3')));
  // Moderasyon ayarı
  await dene('ayar/moderasyon: herkes okur', true, () => getDoc(doc(env.unauthenticatedContext().firestore(), 'ayar/moderasyon')));
  await dene('ayar/moderasyon: üye yazamaz', false, () => setDoc(doc(e1, 'ayar/moderasyon'), { kufurler: [] }));
  await dene('ayar/moderasyon: yönetici yazar', true, () => setDoc(doc(ad, 'ayar/moderasyon'), { kufurler: ['amk'], sikayetEsik: 3 }));
  // Meslek ve çalışma alanı (2026-12-01)
  await dene("profil: yeni meslek + alan", true, () => setDoc(doc(e1, "profiller/eski1"), { ad: "E1", meslek: "kbb", alan: "implant" }));
  await dene("profil: geçersiz alan", false, () => setDoc(doc(e1, "profiller/eski1"), { ad: "E1", meslek: "kbb", alan: "uzay" }));
  await dene("profil: geçersiz meslek", false, () => setDoc(doc(e1, "profiller/eski1"), { ad: "E1", meslek: "astronot" }));
  await dene("hesap: alan", true, () => setDoc(doc(e1, "uyeler/eski1"), { ad: "E1", meslek: "akademisyen", alan: "rehab", favoriler: [], olusturma: 1, guncelleme: 2 }));
  await dene("özet: alan", true, () => setDoc(doc(taze, "uyeOzet/" + yeniUid), ozet({ meslek: "dkt", alan: "pediatrik" }), { merge: true }));
  await dene("özet: geçersiz alan", false, () => setDoc(doc(taze, "uyeOzet/" + yeniUid), ozet({ alan: "x" }), { merge: true }));
  await dene("gönderi: yeni meslek rozeti", true, () => yaz(kim("eski5"), "eski5", "m1", Object.assign(gonderi("eski5", "Meslek", "Metin"), { yazarMeslek: "tipogrenci" })));
  // Moderatör ve süreli askı (2026-12-07)
  await env.withSecurityRulesDisabled(async (c) => {
    const d = c.firestore();
    await setDoc(doc(d, 'forum/g2'), { kategori: 'ders', baslik: 'İkinci', metin: 'Metin', yazarId: 'eski1', yazarAd: 'e1', yazarMeslek: '', olusturma: simdi, guncelleme: simdi, cevapSayisi: 0, sonCevap: 0, gizli: false });
    await setDoc(doc(d, 'forum/g2/cevaplar/c9'), { metin: 'Cevap', yazarId: 'eski1', yazarAd: 'e1', yazarMeslek: '', olusturma: simdi, guncelleme: simdi, gizli: false });
    await setDoc(doc(d, 'yasaklar/suresi'), { neden: 'x', ad: 'suresi', olusturma: simdi - 3 * gun, bitis: simdi - gun, rol: 'yonetici' });
    await setDoc(doc(d, 'uyeOzet/suresi'), { ad: 'suresi', meslek: '', eposta: 'suresi@x.com', dogrulandi: true, saglayici: 'password', olusturma: Timestamp.fromMillis(simdi - 9 * gun), sonGiris: Timestamp.fromMillis(simdi) });
    await setDoc(doc(d, 'yasaklar/yonask'), { neden: 'x', ad: 'yonask', olusturma: simdi, bitis: 0, rol: 'yonetici' });
  });
  const mo = kim('modci'), mo2 = kim('modci2');
  await dene('mod: üye kendini moderatör yapamaz', false, () => setDoc(doc(kim('modci'), 'moderatorler/modci'), { ad: 'M', olusturma: Date.now() }));
  await dene('mod: yönetici atar', true, () => setDoc(doc(ad, 'moderatorler/modci'), { ad: 'Mod', olusturma: Date.now() }));
  await dene('mod: yönetici ikinci moderatörü atar', true, () => setDoc(doc(ad, 'moderatorler/modci2'), { ad: 'Mod2', olusturma: Date.now() }));
  await dene('mod: yönetici kendini atayamaz (gereksiz)', false, () => setDoc(doc(ad, 'moderatorler/' + ADMIN), { ad: 'Y', olusturma: Date.now() }));
  await dene('mod: fazladan alan', false, () => setDoc(doc(ad, 'moderatorler/eski5'), { ad: 'X', olusturma: Date.now(), eposta: 'a@b.c' }));
  await dene('mod: liste herkese açık', true, () => getDocs(collection(env.unauthenticatedContext().firestore(), 'moderatorler')));
  await dene('mod: şikâyetleri okur', true, () => getDocs(collection(mo, 'sikayetler')));
  await dene('mod: şikâyet kapatır (siler)', true, () => deleteDoc(doc(mo, 'sikayetler/g1_eski1')));
  await dene('mod: gönderiyi gizler', true, () => updateDoc(doc(mo, 'forum/g2'), { gizli: true }));
  await dene('mod: gönderi metnini değiştiremez', false, () => updateDoc(doc(mo, 'forum/g2'), { metin: 'değişti' }));
  await dene('mod: cevabı gizler', true, () => updateDoc(doc(mo, 'forum/g2/cevaplar/c9'), { gizli: true }));
  await dene('mod: cevabı siler', true, () => deleteDoc(doc(mo, 'forum/g2/cevaplar/c9')));
  await dene('mod: üye listesini (e-posta) okuyamaz', false, () => getDocs(collection(mo, 'uyeOzet')));
  await dene('mod: geri bildirimleri okuyamaz', false, () => getDocs(collection(mo, 'geribildirim')));
  await dene('mod: ayar yazamaz', false, () => setDoc(doc(mo, 'ayar/moderasyon'), { kufurler: [] }));
  await dene('mod: içerik yazamaz', false, () => setDoc(doc(mo, 'icerik/x'), { alanlar: {} }));
  await dene('mod: askıları okur', true, () => getDocs(collection(mo, 'yasaklar')));
  const askV = (gunSay, ek) => Object.assign({ neden: 'n', ad: 'a', olusturma: Date.now(), bitis: Date.now() + gunSay * gun, veren: 'modci', rol: 'mod' }, ek || {});
  await dene('mod: 7 gün askı verir', true, () => setDoc(doc(mo, 'yasaklar/eski5'), askV(7)));
  await dene('mod: 8 gün veremez', false, () => setDoc(doc(mo, 'yasaklar/eski5'), askV(8)));
  await dene('mod: süresiz veremez', false, () => setDoc(doc(mo, 'yasaklar/eski5'), askV(0, { bitis: 0 })));
  await dene('mod: rolü yönetici yazamaz', false, () => setDoc(doc(mo, 'yasaklar/eski5'), askV(3, { rol: 'yonetici' })));
  await dene('mod: başkası adına (veren) yazamaz', false, () => setDoc(doc(mo, 'yasaklar/eski5'), askV(3, { veren: ADMIN })));
  await dene('mod: yöneticiyi askıya alamaz', false, () => setDoc(doc(mo, 'yasaklar/' + ADMIN), askV(1)));
  await dene('mod: başka moderatörü askıya alamaz', false, () => setDoc(doc(mo, 'yasaklar/modci2'), askV(1)));
  await dene('mod: kendini askıya alamaz', false, () => setDoc(doc(mo, 'yasaklar/modci'), askV(1)));
  await dene('mod: yöneticinin askısını değiştiremez', false, () => setDoc(doc(mo, 'yasaklar/yonask'), askV(1)));
  await dene('mod: yöneticinin askısını kaldıramaz', false, () => deleteDoc(doc(mo, 'yasaklar/yonask')));
  await dene('mod: başka modun askısını kaldırır', true, () => deleteDoc(doc(mo2, 'yasaklar/eski5')));
  await dene('askı: modun verdiği askıda üye yazamaz', true, () => setDoc(doc(mo, 'yasaklar/eski5'), askV(2)));
  await dene('askı: modun askısındaki üye gönderi', false, () => yaz(kim('eski5'), 'eski5', 'm2', gonderi('eski5', 'Deneme', 'Metin')));
  await dene('askı: süresi dolan üye yazar', true, () => yaz(kim('suresi'), 'suresi', 's1', gonderi('suresi', 'Döndüm', 'Metin')));
  await dene('askı: yönetici süresiz verir', true, () => setDoc(doc(ad, 'yasaklar/eski3'), { neden: 'x', ad: 'e3', olusturma: Date.now(), bitis: 0, veren: ADMIN, rol: 'yonetici' }));
  await dene('askı: yönetici rol "mod" yazamaz', false, () => setDoc(doc(ad, 'yasaklar/eski3'), { neden: 'x', ad: 'e3', olusturma: Date.now(), bitis: 0, veren: ADMIN, rol: 'mod' }));
  await dene('askı: süresiz askıdaki yazamaz', false, () => yaz(e3, 'eski3', 'p11', gonderi('eski3', 'Deneme', 'Metin')));
  await dene('askı: yönetici modun askısını kaldırır', true, () => deleteDoc(doc(ad, 'yasaklar/eski5')));
  await dene('mod: kaldırılınca yetkisi gider', true, () => deleteDoc(doc(ad, 'moderatorler/modci2')));
  await dene('mod: eski mod şikâyet okuyamaz', false, () => getDocs(collection(mo2, 'sikayetler')));
  await dene('ayar/kutuphane: yönetici yazar', true, () => setDoc(doc(ad, 'ayar/kutuphane'), { sira: ['#sozluk', '#notlar'], guncelleme: Date.now() }));
  await dene('ayar/kutuphane: mod yazamaz', false, () => setDoc(doc(mo, 'ayar/kutuphane'), { sira: [] }));
  await dene('ayar/kutuphane: herkes okur', true, () => getDoc(doc(env.unauthenticatedContext().firestore(), 'ayar/kutuphane')));

  // Eski özellikler bozulmadı
  await dene('profil yazma', true, () => setDoc(doc(e1, 'profiller/eski1'), { ad: 'E1', meslek: 'odyolog' }));
  await dene('duyuru okuma herkese', true, () => getDocs(collection(env.unauthenticatedContext().firestore(), 'duyurular')));
  await dene('hesap silme: kendi özeti ve hız kaydı', true, () => Promise.all([deleteDoc(doc(e1, 'uyeOzet/eski1')), deleteDoc(doc(e1, 'hiz/eski1'))]));

  console.log(gecti + ' geçti, ' + kaldi + ' kaldı');
  await env.cleanup();
  process.exit(kaldi ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
