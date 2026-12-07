/* Topluluk (forum) — 4. adım, 2026-11-21. Sekme #topluluk.
   Adresler: #topluluk (liste), #topluluk/yeni, #topluluk/duzenle/<id>, #topluluk/g/<id> (gönderi ve cevaplar).
   - Okuma herkese açık; yazmak için giriş yapmış ve e-postası doğrulanmış üye (uye.js → window.OdyoUye).
   - Forum, üyelik anahtarı (ayar/uyelik kayitAcik) açılana kadar yalnızca yöneticiye görünür; herkese "Yakında".
   - Firestore: forum/{id} { kategori, baslik ≤120, metin ≤3000, yazarId, yazarAd ≤40, yazarMeslek, olusturma, guncelleme,
     cevapSayisi, sonCevap, gizli }, forum/{id}/cevaplar/{cid} { metin ≤2000, yazarId, yazarAd, yazarMeslek, olusturma,
     guncelleme, gizli }, sikayetler/{sid} { hedef, neden ≤300, sikayetEden, olusturma }. Kurallar firestore.rules.
   - Fotoğraf yok (proje sahibinin kararı: hasta bilgisi sızma riski). Yazar adı + meslek rozeti.
   - Yazar kendi gönderisini/cevabını düzenler ve siler; gönderi sahibi altındaki cevapları da silebilir.
     Şikâyet et → yöneticinin şikâyet listesine düşer. Engelle → o üyenin yazıları bu üyeye görünmez (uyeler/{uid}.engelli).
     Yönetici: gizle/göster, sil, şikâyet listesi.
   - Moderasyon (2026-12-01): küfür süzgeci (moderasyon.js, liste ayar/moderasyon), en çok 1 bağlantı ve yeni üyeye ilk 24 saat
     bağlantı yok, iki yazı arasında 30 sn (hiz/{uid}), şikâyet sayacı (sikayetSayisi; eşik aşılınca yazı incelemeye alınır ve
     diğer üyelere gizlenir), askıya alınan üye yazamaz (yasaklar/{uid}). Şikâyetler ve ayarlar Yönetim panelinde (yonetim.js).
   - Yazılar index.html #forum-metinler (yönetici düzenler; kategori adları dahil). */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function M(ad) { var el = document.querySelector('#forum-metinler [data-m="' + ad + '"]'); return el ? el.textContent.trim() : ad; }
  function h(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, fn) { var b = h('button', cls, text); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; }
  var KAT = ['vaka', 'cihaz', 'ders', 'kariyer'];
  function katAd(id) { return KAT.indexOf(id) >= 0 ? M('kat_' + id) : M('katDiger'); }
  // Rozetler (2026-12-01): meslek ve çalışma alanı yazıları uye.js'te (#uye-metinler); yoksa eski iki rozet
  function rozet(m) { var u = window.OdyoUye; if (u && u.meslekRozet) return u.meslekRozet(m); return m === 'ogrenci' ? M('rozetOgrenci') : m === 'odyolog' ? M('rozetOdyolog') : ''; }
  function alanRozet(a) { var u = window.OdyoUye; return u && u.alanAd ? u.alanAd(a) : ''; }
  function tarih(ms) {
    if (!ms) return '';
    try { return new Date(ms).toLocaleString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
  }

  // Göreli zaman ("5 dk önce"); bir haftadan eskiyse tarih.
  function zamanOnce(ms) {
    if (!ms) return '';
    var fark = Date.now() - ms, dk = Math.floor(fark / 60000);
    if (dk < 1) return M('simdi');
    if (dk < 60) return M('dkOnce').replace('{n}', dk);
    if (dk < 1440) return M('saOnce').replace('{n}', Math.floor(dk / 60));
    if (dk < 10080) return M('gunOnce').replace('{n}', Math.floor(dk / 1440));
    try { return new Date(ms).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; }
  }
  // Yuvarlak ad simgesi (avatar): adın baş harfleri, renk üye kimliğinden (her üye hep aynı renk).
  function basHarf(ad) { var p = String(ad || '?').trim().split(/\s+/); return ((p[0] || '?').charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toLocaleUpperCase('tr-TR'); }
  function avatar(x, ek) {
    var id = String(x.yazarId || ''), n = 0; for (var i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) % 997;
    var a = h('span', 'fr-av fr-av' + (n % 6) + (ek ? ' ' + ek : ''), basHarf(yazarAdi(x))); a.setAttribute('aria-hidden', 'true'); return a;
  }
  function katEt(id) { var k = KAT.indexOf(id) >= 0 ? id : 'diger'; return h('span', 'fr-kat fr-k-' + k, katAd(id)); }
  var sirala = 'yeni', sonListeAnahtar = null, gorulenCevap = null;

  var db = null, yonetici = false, acik = false;
  var liste = [], listeYuklendi = false, listeDin = null, suzgec = '';
  var gonderi = null, cevaplar = [], detayId = null, detayDin = [], sikayetler = [], sikayetDin = null;
  var kok = null;

  /* ---------- moderasyon (2026-12-01; moderasyon.js, firestore.rules) ----------
     ayar/moderasyon { kufurler, sikayetEsik } yönetici panelinden. hiz/{uid}.son: son yazma (sunucu zamanı; 30 sn kuralı).
     uyeOzet/{uid}.olusturma: kayıt zamanı (ilk 24 saat bağlantı yok). Kontroller burada kullanıcıya açıklama içindir;
     asıl koruma sunucu kurallarında (küfür süzgeci hariç: o yalnızca uygulamada). */
  var MOD = window.OdyoModerasyon || { VARSAYILAN_KUFUR: [], kufurBul: function () { return null; }, baglantiSay: function () { return 0; }, HIZ_SN: 30, YENI_UYE_SAAT: 24, ESIK_VARSAYILAN: 3 };
  var ayarMod = { kufurler: MOD.VARSAYILAN_KUFUR, esik: MOD.ESIK_VARSAYILAN }, modDin = null;
  var sonYazma = 0, kayitZamani = 0, kendimDin = [], kendimUid = null;
  function esik() { var e = +ayarMod.esik; return e >= 2 && e <= 20 ? Math.round(e) : MOD.ESIK_VARSAYILAN; }
  function incelemede(x) { return !!x && (x.sikayetSayisi || 0) >= esik(); }
  function zamanMs(v) { return v && typeof v.toMillis === 'function' ? v.toMillis() : (typeof v === 'number' ? v : 0); }
  function modDinle() {
    if (!db || modDin) return;
    modDin = db.collection('ayar').doc('moderasyon').onSnapshot(function (s) {
      var v = s.exists ? (s.data() || {}) : {};
      ayarMod = { kufurler: Array.isArray(v.kufurler) ? v.kufurler.map(String) : MOD.VARSAYILAN_KUFUR, esik: typeof v.sikayetEsik === 'number' ? v.sikayetEsik : MOD.ESIK_VARSAYILAN };
      ciz();
    }, function () {});
  }
  // Kendi son yazma zamanım ve kayıt zamanım (yalnızca bana ve yöneticiye açık belgeler)
  function kendimDinle() {
    var u = uye(), uid = u ? u.uid : null;
    if (uid === kendimUid) return;
    kendimDin.forEach(function (f) { try { f(); } catch (e) {} }); kendimDin = []; kendimUid = uid; sonYazma = 0; kayitZamani = 0;
    if (!db || !uid) return;
    kendimDin.push(db.collection('hiz').doc(uid).onSnapshot(function (s) { sonYazma = s.exists ? zamanMs((s.data() || {}).son) : 0; }, function () {}));
    kendimDin.push(db.collection('uyeOzet').doc(uid).onSnapshot(function (s) { kayitZamani = s.exists ? zamanMs((s.data() || {}).olusturma) : 0; }, function () {}));
  }
  // Göndermeden önce: hata yazısı ya da null. metin: kontrol edilecek bütün yazı (başlık + metin).
  function denetle(metin) {
    var k = MOD.kufurBul(metin, ayarMod.kufurler);
    if (k) return M('kufurUyari').replace('{s}', k);
    if (yonetici) return null;
    var b = MOD.baglantiSay(metin);
    if (b > 1) return M('baglantiFazla');
    if (b === 1 && (!kayitZamani || Date.now() - kayitZamani < MOD.YENI_UYE_SAAT * 3600000)) return M('baglantiYeni');
    return null;
  }
  function hizDenetle() {
    if (yonetici || !sonYazma) return null;
    var kalan = Math.ceil((sonYazma + MOD.HIZ_SN * 1000 - Date.now()) / 1000) + 1;
    return kalan > 0 && kalan <= MOD.HIZ_SN + 1 ? M('bekle').replace('{sn}', kalan) : null;
  }
  // Toplu yazmaya hız kaydı (yönetici muaf)
  function hizEkle(b) { if (!yonetici && window.firebase) b.set(db.collection('hiz').doc(uye().uid), { son: firebase.firestore.FieldValue.serverTimestamp() }); }

  function U() { return window.OdyoUye || null; }
  function uye() { var u = U(); return u ? u.kim() : null; }
  function askida() { var u = U(); return !!(u && u.askida && u.askida()); }
  // Moderatör (2026-12-07, moderatorler/{uid}): yönetici gibi gizler, siler, şikâyetleri görür. Hız/bağlantı muafiyeti yalnızca yöneticide.
  function moderator() { var u = U(); return !!(u && u.moderator && u.moderator()); }
  function yetkili() { return yonetici || moderator(); }
  // Rozet için moderatör listesi (herkese açık; yalnızca ad) ve yönetici
  var MODLAR = {}, modlarDin = null;
  function modlarDinle() {
    if (!db || modlarDin) return;
    modlarDin = db.collection('moderatorler').limit(200).onSnapshot(function (s) { MODLAR = {}; s.docs.forEach(function (d) { MODLAR[d.id] = true; }); ciz(); }, function () {});
  }
  function rolRozet(uid) {
    if (uid && uid === window.ODYOBOT_ADMIN_UID) return h('span', 'fr-rozet fr-rol', M('rozetYonetici'));
    if (uid && MODLAR[uid]) return h('span', 'fr-rozet fr-rol', M('rozetMod'));
    return null;
  }
  function engelli() { var u = U(), p = u && u.profil(); return (p && p.engelli) || {}; }
  // Görünür mü: gizlenmemiş (yönetici hepsini görür), engellenmemiş, şikâyet eşiğini aşmamış (yazarı ve yönetici yine görür)
  function gorunur(x) { return x && (!x.gizli || yetkili()) && !engelli()[x.yazarId] && (!incelemede(x) || yetkili() || benim(x)); }
  function benim(x) { var u = uye(); return !!(u && x && x.yazarId === u.uid); }
  function yazabilir() { var u = U(); return !!(u && u.kim() && u.dogrulandi() && u.hazir() && (acik || yonetici) && !askida()); }
  // Hata yazısı: izin reddi (çoğu zaman eski giriş kimliği) ile bağlantı sorununu ayırır
  function hataYaz(e) {
    var c = (e && e.code) || '';
    if (/permission-denied/.test(c)) return M('hataYetki');
    if (/unavailable|network|deadline/.test(c)) return M('hata');
    return M('hata') + (c ? ' (' + c + ')' : '');
  }
  // Yazmadan önce giriş kimliğini tazele (e-posta sonradan doğrulandıysa)
  function hazirla() { var u = U(); return u && u.kimlikTazele ? u.kimlikTazele() : Promise.resolve(); }
  function bildirim(m, hata) { var O = window.OdyoUI; if (O && O.bildirim) O.bildirim(m, hata ? 'hata' : undefined); }

  /* ---------- veri ---------- */
  function listeDinle() {
    if (!db || listeDin) return;
    listeDin = db.collection('forum').orderBy('olusturma', 'desc').limit(50).onSnapshot(function (s) {
      liste = s.docs.map(function (d) { var v = d.data() || {}; v.id = d.id; return v; });
      listeYuklendi = true; if (gorunum().tur === 'liste') ciz();
    }, function () { listeYuklendi = true; if (gorunum().tur === 'liste') ciz(); });
  }
  function detayKapat() { detayDin.forEach(function (f) { try { f(); } catch (e) {} }); detayDin = []; detayId = null; gonderi = null; cevaplar = []; }
  function detayDinle(id) {
    if (!db || detayId === id) return;
    detayKapat(); detayId = id; gonderi = undefined;
    var ref = db.collection('forum').doc(id);
    detayDin.push(ref.onSnapshot(function (s) { gonderi = s.exists ? Object.assign({ id: id }, s.data()) : null; ciz(); }, function () { gonderi = null; ciz(); }));
    detayDin.push(ref.collection('cevaplar').orderBy('olusturma', 'asc').limit(300).onSnapshot(function (s) {
      cevaplar = s.docs.map(function (d) { var v = d.data() || {}; v.id = d.id; return v; }); ciz();
    }, function () {}));
  }
  function sikayetDinle() {
    if (!db || !yetkili() || sikayetDin) return;
    sikayetDin = db.collection('sikayetler').orderBy('olusturma', 'desc').limit(100).onSnapshot(function (s) {
      sikayetler = s.docs.map(function (d) { var v = d.data() || {}; v.id = d.id; return v; }); if (gorunum().tur === 'liste') ciz();
    }, function () {});
  }
  function yazar() {
    var u = U(), p = u && u.profil();
    return { yazarId: uye().uid, yazarAd: ((p && p.ad) || M('adsiz')).slice(0, 40), yazarMeslek: (p && p.meslek) || '' };
  }

  /* ---------- görünüm seçimi ---------- */
  function gorunum() {
    var p = (location.hash || '').replace('#', '').split('/');
    if (p[0] !== 'topluluk') return { tur: 'yok' };
    if (p[1] === 'yeni') return { tur: 'form' };
    if (p[1] === 'duzenle' && p[2]) return { tur: 'form', id: decodeURIComponent(p[2]) };
    if (p[1] === 'g' && p[2]) return { tur: 'detay', id: decodeURIComponent(p[2]) };
    return { tur: 'liste' };
  }

  /* ---------- çizim ---------- */
  // Yazarın güncel adı ve mesleği profiller/{uid}'den (herkese açık); yoksa yazıya kaydedilmiş eski ad. Her yazar oturumda bir kez okunur.
  var PROFIL = {}, profilIstendi = {}, profilCizZ = null;
  function profilAl(uid) {
    if (!uid || !db || profilIstendi[uid]) return PROFIL[uid];
    profilIstendi[uid] = true;
    db.collection('profiller').doc(uid).get().then(function (s) {
      PROFIL[uid] = s.exists ? (s.data() || {}) : { silinmis: true };   // profil yoksa hesap silinmiş: eski ad gösterilmez
      clearTimeout(profilCizZ); profilCizZ = setTimeout(ciz, 50);
    }, function () {});
    return PROFIL[uid];
  }
  function yazarAdi(x) { var p = profilAl(x.yazarId); if (p && p.silinmis) return M('silinmisUye'); return (p && p.ad) || x.yazarAd || M('adsiz'); }
  window.addEventListener('odyo:profil-adi', function (e) { var v = e.detail; if (v && v.uid) { PROFIL[v.uid] = { ad: v.ad, meslek: v.meslek, alan: v.alan }; ciz(); } });
  function yazarSatir(x) {
    var s = h('div', 'fr-yazar');
    s.appendChild(h('span', 'fr-ad', yazarAdi(x)));
    var rr = rolRozet(x.yazarId); if (rr) s.appendChild(rr);
    var pr = PROFIL[x.yazarId], r = pr && pr.silinmis ? '' : rozet(pr ? pr.meslek : x.yazarMeslek); if (r) s.appendChild(h('span', 'fr-rozet', r));
    var ar = pr && !pr.silinmis ? alanRozet(pr.alan) : ''; if (ar) s.appendChild(h('span', 'fr-rozet fr-alan', ar));
    var tz = h('span', 'fr-tarih', zamanOnce(x.olusturma) + (x.guncelleme && x.guncelleme > x.olusturma + 60000 ? ' · ' + M('duzenlendi') : '')); tz.title = tarih(x.olusturma);
    s.appendChild(tz);
    if (x.gizli) s.appendChild(h('span', 'fr-gizli-et', M('gizliEtiket')));
    if (incelemede(x)) { var ie = h('span', 'fr-gizli-et', M('incelemede') + (yetkili() ? ' · ' + (x.sikayetSayisi || 0) : '')); ie.title = M('incelemedeNot'); s.appendChild(ie); }
    return s;
  }
  function yazmaUyari() {
    var u = U(), k = h('div', 'fr-uyari');
    if (!u || !u.kim()) { k.appendChild(h('span', null, M('girisGerekli') + ' ')); var a = h('a', 'linkbtn', M('girisYap')); a.href = '#giris'; k.appendChild(a); }
    else if (askida()) { var bt = U().askiBitis ? U().askiBitis() : 0; k.textContent = M('askida') + (bt ? ' ' + M('askidaSure').replace('{t}', tarih(bt)) : ''); }
    else if (!u.dogrulandi()) k.textContent = M('dogrulaGerekli');
    else if (!u.hazir()) k.textContent = M('yukleniyor');
    return k;
  }
  function cizListe() {
    var kap = h('div', 'stack fr-liste');
    var gorTum = liste.filter(gorunur);
    // Üst kart: tanıtım, sayılar, yeni konu
    var ust = h('div', 'fr-bas-kart');
    ust.appendChild(h('p', 'fr-tanitim', M('tanitim')));
    var say = h('div', 'fr-sayilar');
    var cevapTop = gorTum.reduce(function (t, x) { return t + (x.cevapSayisi || 0); }, 0);
    [[gorTum.length, M('konu')], [cevapTop, M('cevap')]].forEach(function (p) { var sp = h('span', 'fr-sayi'); sp.appendChild(h('b', null, String(p[0]))); sp.appendChild(document.createTextNode(' ' + p[1])); say.appendChild(sp); });
    ust.appendChild(say);
    if (yazabilir()) {
      var y = h('a', 'btn primary fr-yeni'); y.href = '#topluluk/yeni';
      y.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
      y.appendChild(h('span', null, M('yeniGonderi'))); ust.appendChild(y);
    } else ust.appendChild(yazmaUyari());
    kap.appendChild(ust);
    // Kategori süzgeci
    var cip = h('div', 'fr-cipler'); cip.setAttribute('role', 'group'); cip.setAttribute('aria-label', M('kategori'));
    [''].concat(KAT).forEach(function (k) {
      var b = btn('fr-cip' + (k ? ' fr-k-' + k : ''), '', function () { suzgec = k; ciz(); });
      if (k) b.appendChild(h('i', 'fr-cip-nokta'));
      b.appendChild(document.createTextNode(k ? katAd(k) : M('tumu')));
      b.setAttribute('aria-pressed', suzgec === k ? 'true' : 'false'); cip.appendChild(b);
    });
    kap.appendChild(cip);
    // Sıralama sekmeleri
    var sr = h('div', 'fr-sira'); sr.setAttribute('role', 'tablist');
    [['yeni', 'siraYeni'], ['aktif', 'siraAktif'], ['cevapsiz', 'siraCevapsiz']].forEach(function (p) {
      var b = btn('fr-sira-d', M(p[1]), function () { sirala = p[0]; ciz(); });
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', sirala === p[0] ? 'true' : 'false'); sr.appendChild(b);
    });
    kap.appendChild(sr);
    if (yetkili() && sikayetler.length) { var sp = h('a', 'fr-uyari fr-panel-bag', M('sikayetPanel').replace('{n}', sikayetler.length)); sp.href = '#yonetim/topluluk'; kap.appendChild(sp); }
    var gor = gorTum.filter(function (x) { return !suzgec || x.kategori === suzgec; });
    if (sirala === 'cevapsiz') gor = gor.filter(function (x) { return !(x.cevapSayisi > 0); });
    if (sirala === 'aktif') gor = gor.slice().sort(function (a, b) { return Math.max(b.sonCevap || 0, b.olusturma || 0) - Math.max(a.sonCevap || 0, a.olusturma || 0); });
    var engelSay = liste.filter(function (x) { return engelli()[x.yazarId] && (!suzgec || x.kategori === suzgec); }).length;
    // Süzgeç ya da sıralama değişince satırlar sırayla kayarak gelir; canlı güncellemelerde (yeni veri) animasyon yok
    var anahtar = suzgec + '|' + sirala, anim = anahtar !== sonListeAnahtar && listeYuklendi;
    if (listeYuklendi) sonListeAnahtar = anahtar;
    var tablo = h('div', 'fr-konular');
    if (!listeYuklendi) { for (var i = 0; i < 4; i++) { var sk = h('div', 'fr-konu fr-iskelet'); sk.appendChild(h('span', 'fr-av')); var ic = h('span', 'fr-iskelet-ic'); ic.appendChild(h('i')); ic.appendChild(h('i')); sk.appendChild(ic); tablo.appendChild(sk); } }
    else if (!gor.length && !engelSay) tablo.appendChild(h('p', 'note fr-bos', M('bos')));
    gor.forEach(function (x, i) {
      var a = h('a', 'fr-konu' + (anim ? ' fr-gir' : '')); a.href = '#topluluk/g/' + encodeURIComponent(x.id);
      if (anim) a.style.animationDelay = Math.min(i, 10) * 45 + 'ms';
      a.appendChild(avatar(x));
      var orta = h('span', 'fr-konu-ic');
      var ust2 = h('span', 'fr-konu-ust'); ust2.appendChild(katEt(x.kategori));
      if (!(x.cevapSayisi > 0)) ust2.appendChild(h('span', 'fr-bekliyor', M('cevapBekliyor')));
      if (x.gizli) ust2.appendChild(h('span', 'fr-gizli-et', M('gizliEtiket')));
      if (incelemede(x)) ust2.appendChild(h('span', 'fr-gizli-et', M('incelemede')));
      orta.appendChild(ust2);
      orta.appendChild(h('b', 'fr-kart-baslik', x.baslik || ''));
      var on = (x.metin || '').replace(/\s+/g, ' ').slice(0, 160); orta.appendChild(h('span', 'fr-ozet', on + ((x.metin || '').length > 160 ? '…' : '')));
      var alt = h('span', 'fr-konu-alt');
      alt.appendChild(h('span', 'fr-ad', yazarAdi(x)));
      var rr2 = rolRozet(x.yazarId); if (rr2) alt.appendChild(rr2);
      var pr = PROFIL[x.yazarId], r = pr && pr.silinmis ? '' : rozet(pr ? pr.meslek : x.yazarMeslek); if (r) alt.appendChild(h('span', 'fr-rozet', r));
      var son = sirala === 'aktif' && x.sonCevap > (x.olusturma || 0);
      var z = h('span', 'fr-tarih', (son ? M('sonCevap') + ' ' : '') + zamanOnce(son ? x.sonCevap : x.olusturma)); z.title = tarih(son ? x.sonCevap : x.olusturma); alt.appendChild(z);
      orta.appendChild(alt);
      a.appendChild(orta);
      var cs = h('span', 'fr-cevap-kutu' + (x.cevapSayisi > 0 ? ' var' : ''));
      cs.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14v10H10l-5 4z"/></svg>';
      cs.appendChild(h('b', null, String(x.cevapSayisi || 0)));
      cs.setAttribute('aria-label', (x.cevapSayisi || 0) + ' ' + M('cevap'));
      a.appendChild(cs);
      tablo.appendChild(a);
    });
    kap.appendChild(tablo);
    if (engelSay) kap.appendChild(h('p', 'note', engelSay + ' ' + M('engelliGizlendi')));
    kap.appendChild(h('p', 'note fr-kural', M('kurallar')));
    return kap;
  }
  function islemler(x, tur) {
    // tur: 'gonderi' | 'cevap'
    var bar = h('div', 'fr-islem');
    if (!uye()) return bar;
    if (benim(x)) {
      if (tur === 'gonderi') { var e = h('a', 'linkbtn', M('duzenle')); e.href = '#topluluk/duzenle/' + encodeURIComponent(x.id); bar.appendChild(e); }
      else bar.appendChild(btn('linkbtn', M('duzenle'), function () { cevapDuzenle(x); }));
    }
    if (benim(x) || yetkili() || (tur === 'cevap' && gonderi && benim(gonderi))) bar.appendChild(btn('linkbtn danger', M('sil'), function () { tur === 'gonderi' ? gonderiSil(x) : cevapSil(x); }));
    if (!benim(x)) {
      bar.appendChild(btn('linkbtn', M('sikayetEt'), function () { sikayetEt(x, tur); }));
      bar.appendChild(btn('linkbtn', M('engelle'), function () {
        if (!window.confirm(M('engelOnay').replace('{ad}', yazarAdi(x)))) return;
        U().engelle(x.yazarId, yazarAdi(x)).then(function () { bildirim(M('engellendi')); if (tur === 'gonderi') location.hash = '#topluluk'; else ciz(); });
      }));
    }
    if (yetkili()) bar.appendChild(btn('linkbtn', x.gizli ? M('goster') : M('gizle'), function () { gizliYap(x, tur, !x.gizli); }));
    return bar;
  }
  function cizDetay(id) {
    var kap = h('div', 'stack fr-detay');
    if (gonderi === undefined) { kap.appendChild(h('p', 'note', M('yukleniyor'))); return kap; }
    if (!gonderi || !gorunur(gonderi)) { kap.appendChild(h('p', 'note', M('bulunamadi'))); return kap; }
    var g = gonderi, kart = h('article', 'fr-gonderi');
    var bas = h('div', 'fr-g-bas'); bas.appendChild(avatar(g, 'buyuk')); bas.appendChild(yazarSatir(g)); kart.appendChild(bas);
    kart.appendChild(katEt(g.kategori));
    kart.appendChild(h('h3', 'fr-gonderi-baslik', g.baslik || ''));
    kart.appendChild(h('div', 'fr-metin', g.metin || ''));
    if (incelemede(g)) kart.appendChild(h('p', 'note', M('incelemedeNot')));
    kart.appendChild(islemler(g, 'gonderi'));
    kap.appendChild(kart);
    var gc = cevaplar.filter(gorunur), eng = cevaplar.filter(function (c) { return engelli()[c.yazarId]; }).length;
    var cb = h('h3', 'fr-cevaplar-baslik'); cb.appendChild(h('b', 'fr-cb-sayi', String(gc.length))); cb.appendChild(document.createTextNode(' ' + M('cevap'))); kap.appendChild(cb);
    // Yeni gelen cevaplar (sayfa açıkken) kısa süre vurgulanır; ilk açılışta cevaplar sırayla kayarak gelir.
    var ilk = !gorulenCevap || gorulenCevap.id !== g.id;
    if (ilk) gorulenCevap = { id: g.id, l: {} };
    var akis = h('div', 'fr-akis');
    if (!gc.length) akis.appendChild(h('p', 'note fr-ilk-cevap', M('ilkCevap')));
    gc.forEach(function (c, i) {
      var yeni = !ilk && !gorulenCevap.l[c.id];
      gorulenCevap.l[c.id] = true;
      var k = h('div', 'fr-cevap' + (ilk ? ' fr-gir' : '') + (yeni ? ' fr-yeni-cevap' : '')); k.id = 'fr-c-' + c.id;
      if (ilk) k.style.animationDelay = Math.min(i, 10) * 50 + 'ms';
      k.appendChild(avatar(c));
      var ic = h('div', 'fr-cevap-ic');
      var ys = yazarSatir(c);
      if (c.yazarId && c.yazarId === g.yazarId) ys.insertBefore(h('span', 'fr-rozet fr-op', M('konuyuAcan')), ys.children[1] || null);
      ys.appendChild(h('span', 'fr-no', '#' + (i + 1)));
      ic.appendChild(ys);
      ic.appendChild(h('div', 'fr-metin', c.metin || ''));
      ic.appendChild(islemler(c, 'cevap'));
      k.appendChild(ic);
      akis.appendChild(k);
    });
    kap.appendChild(akis);
    if (eng) kap.appendChild(h('p', 'note', eng + ' ' + M('engelliGizlendi')));
    // Cevap formu
    if (yazabilir()) {
      var f = h('form', 'f fr-form fr-yazici'); f.style.padding = '0';
      var fld = h('div', 'fld'), lb = h('label', null, M('cevapYaz')); lb.htmlFor = 'fr-cevap-metin';
      var ta = h('textarea'); ta.id = 'fr-cevap-metin'; ta.maxLength = 2000; ta.rows = 3; ta.required = true;
      fld.appendChild(lb); fld.appendChild(ta); f.appendChild(fld);
      f.appendChild(h('p', 'note fr-hasta-uyari', M('hastaUyari')));
      var bar = h('div', 'admin-bar'), gb = h('button', 'btn primary', M('gonder')); gb.type = 'submit'; bar.appendChild(gb); f.appendChild(bar);
      f.addEventListener('submit', function (e) { e.preventDefault(); cevapGonder(g, ta.value, gb); });
      kap.appendChild(f);
    } else kap.appendChild(yazmaUyari());
    return kap;
  }
  function cizForm(id) {
    var kap = h('div', 'stack');
    if (!yazabilir()) { kap.appendChild(yazmaUyari()); return kap; }
    var eski = null;
    if (id) {
      eski = liste.filter(function (x) { return x.id === id; })[0] || (gonderi && gonderi.id === id ? gonderi : null);
      if (!eski || !benim(eski)) { kap.appendChild(h('p', 'note', M('bulunamadi'))); return kap; }
    }
    var f = h('form', 'f fr-form'); f.style.padding = '0';
    function alan(etiket, el) { var d = h('div', 'fld'), l = h('label', null, etiket); l.htmlFor = el.id; d.appendChild(l); d.appendChild(el); f.appendChild(d); }
    var sec = h('select'); sec.id = 'fr-kat'; sec.required = true;
    var bos = h('option', null, M('kategoriSec')); bos.value = ''; sec.appendChild(bos);
    KAT.forEach(function (k) { var o = h('option', null, katAd(k)); o.value = k; sec.appendChild(o); });
    sec.value = eski ? eski.kategori : (suzgec || '');
    alan(M('kategori'), sec);
    var bas = h('input'); bas.id = 'fr-bas'; bas.type = 'text'; bas.maxLength = 120; bas.required = true; bas.value = eski ? eski.baslik : '';
    alan(M('baslik'), bas);
    var ta = h('textarea'); ta.id = 'fr-metin'; ta.maxLength = 3000; ta.rows = 8; ta.required = true; ta.value = eski ? eski.metin : '';
    alan(M('metin'), ta);
    f.appendChild(h('p', 'note fr-hasta-uyari', M('hastaUyari')));
    var bar = h('div', 'admin-bar'), gb = h('button', 'btn primary', eski ? M('kaydet') : M('gonder')); gb.type = 'submit'; bar.appendChild(gb);
    var vz = h('a', 'btn', M('vazgec')); vz.href = eski ? '#topluluk/g/' + encodeURIComponent(eski.id) : '#topluluk'; bar.appendChild(vz);
    f.appendChild(bar);
    var msg = h('div', 'msg'); msg.setAttribute('role', 'status'); f.appendChild(msg);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var b = bas.value.trim(), m = ta.value.trim(), k = sec.value;
      if (!k || b.length < 3 || !m) { msg.textContent = M('eksik'); msg.className = 'msg err'; return; }
      var sorun = denetle(b + '\n' + m) || (eski ? null : hizDenetle());
      if (sorun) { msg.textContent = sorun; msg.className = 'msg err'; return; }
      msg.textContent = ''; msg.className = 'msg';
      gb.disabled = true;
      var simdi = Date.now(), is = hazirla();
      if (eski) is = is.then(function () { return db.collection('forum').doc(eski.id).update({ kategori: k, baslik: b, metin: m, guncelleme: simdi }); }).then(function () { return eski.id; });
      else {
        var ref = db.collection('forum').doc();
        is = is.then(function () {
          var tb = db.batch();
          tb.set(ref, Object.assign({ kategori: k, baslik: b, metin: m, olusturma: simdi, guncelleme: simdi, cevapSayisi: 0, sonCevap: 0, gizli: false }, yazar()));
          hizEkle(tb); return tb.commit();
        }).then(function () { return ref.id; });
      }
      is.then(function (yid) { bildirim(eski ? M('kaydedildi') : M('gonderildi')); location.hash = '#topluluk/g/' + encodeURIComponent(yid); },
        function (e) { gb.disabled = false; msg.textContent = hataYaz(e); msg.className = 'msg err'; });
    });
    kap.appendChild(f);
    return kap;
  }

  function ciz() {
    kok = kok || $('forum');
    if (!kok) return;
    var g = gorunum();
    if (g.tur === 'yok') return;
    var goster = acik || yetkili();
    $('topluluk-yakinda').hidden = goster; kok.hidden = !goster;
    $('fr-ust-bas').hidden = goster && g.tur !== 'liste';
    $('fr-alt-bas').hidden = !(goster && g.tur !== 'liste');
    if (!goster) return;
    if (g.tur !== 'detay' && detayId) detayKapat();
    var icerik;
    if (g.tur === 'liste') icerik = cizListe();
    else if (g.tur === 'detay') { detayDinle(g.id); icerik = cizDetay(g.id); }
    else icerik = cizForm(g.id);
    $('fr-alt-baslik').textContent = g.tur === 'detay' ? M('gonderiBaslik') : g.tur === 'form' ? (g.id ? M('duzenleBaslik') : M('yeniBaslik')) : '';
    $('fr-geri').setAttribute('href', g.tur === 'form' && g.id ? '#topluluk/g/' + encodeURIComponent(g.id) : '#topluluk');
    // Yazılmakta olan bir metin varken (cevap formu) yeniden çizimde kaybolmasın
    var ta = kok.querySelector('#fr-cevap-metin'), yazi = ta ? ta.value : '', odak = ta && document.activeElement === ta;
    if (g.tur === 'form' && kok.querySelector('#fr-metin')) return;   // form açıkken arka plandaki değişiklikler formu silmesin
    kok.replaceChildren(icerik);
    var ta2 = kok.querySelector('#fr-cevap-metin'); if (ta2 && yazi) { ta2.value = yazi; if (odak) ta2.focus(); }
  }

  /* ---------- işlemler ---------- */
  function cevapGonder(g, metin, gb) {
    metin = (metin || '').trim(); if (!metin) return;
    var sorun = denetle(metin) || hizDenetle();
    if (sorun) { bildirim(sorun, true); return; }
    gb.disabled = true;
    var ref = db.collection('forum').doc(g.id), cref = ref.collection('cevaplar').doc(), simdi = Date.now(), b = db.batch();
    b.set(cref, Object.assign({ metin: metin, olusturma: simdi, guncelleme: simdi, gizli: false }, yazar()));
    b.update(ref, { cevapSayisi: (g.cevapSayisi || 0) + 1, sonCevap: simdi, sonCevapYazar: uye().uid });   // zil: gönderi sahibine yeni cevap
    hizEkle(b);
    hazirla().then(function () { return b.commit(); }).then(function () { var ta = $('fr-cevap-metin'); if (ta) ta.value = ''; bildirim(M('gonderildi')); }, function (e) { bildirim(hataYaz(e), true); })
      .then(function () { gb.disabled = false; });
  }
  function cevapDuzenle(c) {
    var yeni = window.prompt(M('cevapDuzenle'), c.metin || '');
    if (yeni == null) return; yeni = yeni.trim(); if (!yeni || yeni === c.metin) return;
    var sorun = denetle(yeni); if (sorun) { bildirim(sorun, true); return; }
    db.collection('forum').doc(gonderi.id).collection('cevaplar').doc(c.id).update({ metin: yeni.slice(0, 2000), guncelleme: Date.now() })
      .then(function () { bildirim(M('kaydedildi')); }, function (e) { bildirim(hataYaz(e), true); });
  }
  function cevapSil(c) {
    if (!window.confirm(M('silOnayCevap'))) return;
    var ref = db.collection('forum').doc(gonderi.id), b = db.batch();
    b.delete(ref.collection('cevaplar').doc(c.id));
    b.update(ref, { cevapSayisi: Math.max(0, (gonderi.cevapSayisi || 0) - 1), sonCevap: gonderi.sonCevap || 0 });
    b.commit().then(function () { bildirim(M('silindi')); }, function (e) { bildirim(hataYaz(e), true); });
  }
  function gonderiSil(g) {
    if (!window.confirm(M('silOnayGonderi'))) return;
    var ref = db.collection('forum').doc(g.id);
    // Önce cevaplar (gönderi sahibi ve yönetici altındaki cevapları silebilir), sonra gönderi
    ref.collection('cevaplar').get().then(function (s) {
      var b = db.batch(); s.docs.slice(0, 450).forEach(function (d) { b.delete(ref.collection('cevaplar').doc(d.id)); }); b.delete(ref); return b.commit();
    }).then(function () { bildirim(M('silindi')); location.hash = '#topluluk'; }, function (e) { bildirim(hataYaz(e), true); });
  }
  function gizliYap(x, tur, gizli) {
    var ref = tur === 'gonderi' ? db.collection('forum').doc(x.id) : db.collection('forum').doc(gonderi.id).collection('cevaplar').doc(x.id);
    ref.update({ gizli: gizli }).then(function () { bildirim(gizli ? M('gizlendi') : M('gosterildi')); }, function (e) { bildirim(hataYaz(e), true); });
  }
  // Şikâyet (2026-12-01): belge adı "<gönderi>_<üye>" ya da "<gönderi>_<cevap>_<üye>" (aynı yazıya bir kez);
  // aynı toplu yazmada yazının sikayetSayisi 1 artar. Eşik aşılınca yazı yönetici bakana kadar diğer üyelere gizlenir.
  var SIKAYET_YEREL = 'odybot:sikayetlerim';
  function sikayetlerim() { try { var a = JSON.parse(localStorage.getItem(SIKAYET_YEREL) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function sikayetEt(x, tur) {
    if (askida()) { bildirim(M('askida'), true); return; }
    var uid = uye().uid, gid = tur === 'gonderi' ? x.id : gonderi.id;
    var sid = tur === 'gonderi' ? gid + '_' + uid : gid + '_' + x.id + '_' + uid;
    if (sikayetlerim().indexOf(sid) >= 0) { bildirim(M('zatenSikayet')); return; }
    var neden = window.prompt(M('sikayetNeden'), '');
    if (neden == null) return;
    var hedefRef = tur === 'gonderi' ? db.collection('forum').doc(gid) : db.collection('forum').doc(gid).collection('cevaplar').doc(x.id);
    var ozet = ((tur === 'gonderi' ? (x.baslik || '') + ' — ' : '') + (x.metin || '')).replace(/\s+/g, ' ').slice(0, 200);
    hazirla().then(function () {
      var b = db.batch();
      b.set(db.collection('sikayetler').doc(sid), { hedef: hedefRef.path, neden: neden.trim().slice(0, 300), sikayetEden: uid, olusturma: Date.now(), ozet: ozet, hedefYazar: String(x.yazarId || '').slice(0, 128) });
      b.update(hedefRef, { sikayetSayisi: firebase.firestore.FieldValue.increment(1) });
      return b.commit();
    }).then(function () {
      var l = sikayetlerim(); l.push(sid); try { localStorage.setItem(SIKAYET_YEREL, JSON.stringify(l.slice(-500))); } catch (e) {}
      bildirim(M('sikayetAlindi'));
    }, function (e) {
      // Aynı yazıya ikinci şikâyet sunucuda reddedilir (izin hatası)
      if (/permission-denied/.test((e && e.code) || '')) { bildirim(M('zatenSikayet')); var l = sikayetlerim(); l.push(sid); try { localStorage.setItem(SIKAYET_YEREL, JSON.stringify(l.slice(-500))); } catch (x2) {} }
      else bildirim(hataYaz(e), true);
    });
  }

  /* ---------- olaylar ---------- */
  function dbBaglan(d) { if (db || !d) return; db = d; listeDinle(); sikayetDinle(); modlarDinle(); modDinle(); kendimDinle(); ciz(); }
  window.addEventListener('odyo:askida', function () { ciz(); });
  window.addEventListener('odyo:moderator', function () {
    if (!yetkili() && sikayetDin) { try { sikayetDin(); } catch (x) {} sikayetDin = null; sikayetler = []; }
    sikayetDinle(); ciz();
  });
  window.addEventListener('odyo:db', function (e) { dbBaglan(e.detail); });
  window.addEventListener('odyo:yetki', function (e) {
    yonetici = !!e.detail;
    if (!yetkili() && sikayetDin) { try { sikayetDin(); } catch (x) {} sikayetDin = null; sikayetler = []; }
    sikayetDinle(); ciz();
  });
  window.addEventListener('odyo:uyelik', function (e) { acik = !!e.detail; ciz(); });
  window.addEventListener('odyo:profil', function () { ciz(); });
  window.addEventListener('odyo:uye', function () { setTimeout(function () { kendimDinle(); ciz(); }, 0); });
  window.addEventListener('odyo:metinler', ciz);
  window.addEventListener('hashchange', function () { if (gorunum().tur !== 'yok') { kok && kok.querySelector('#fr-metin') && kok.replaceChildren(); ciz(); } else if (detayId) detayKapat(); });
  var O = window.OdyoUI || {};
  yonetici = !!O.yonetici;
  if (window.OdyoUye) acik = window.OdyoUye.kayitAcik();
  if (O.db) dbBaglan(O.db);
  ciz();
})();
