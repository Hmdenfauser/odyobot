/* Yönetim paneli (2026-12-01, proje sahibinin isteği). Adres #yonetim/<sekme>: ozet, uyeler, topluluk, icerik, ayarlar.
   Yalnızca yönetici; başkasına "yalnızca yöneticiye açık" yazar (asıl koruma firestore.rules).
   - Özet: sayılar (üye, doğrulanmamış, askıda, açık şikâyet, incelemede, gönderi, değiştirilmiş yazı), son şikâyetler, son üyeler.
   - Üyeler: uyeOzet/{uid} (ad, meslek, e-posta, doğrulandı, giriş yolu, kayıt, son giriş; e-posta proje sahibinin onayıyla),
     hiz/{uid}.son (son yazma), yasaklar/{uid} (askıya alma: üye okur ama yazamaz). Arama, süzgeç, sıralama, üyenin yazıları.
   - Topluluk: şikâyetler yazıya göre gruplu (Sorun yok / Gizle / Sil / Yazarı askıya al), gizlenen ve incelemedeki gönderiler,
     moderasyon ayarları ayar/moderasyon { kufurler, sikayetEsik } (küfür süzgeci moderasyon.js; deneme kutusu).
   - İçerik: bütün sayfa yazıları (index.html data-k) aranabilir liste, bölümlere göre; dokununca düzenleme penceresi (app.js).
   - Ayarlar: düzenleme modu (app.js), yeni üye kaydı (uye.js), renk teması (app.js), diğer yönetim yerleri.
   Okumalar panel ilk açılınca başlar (gereksiz okuma olmasın). Panelin kendi yazıları yönetim aracı olduğu için burada. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (attrs[k] == null || attrs[k] === false) continue;
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'class') e.className = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c != null && c !== false) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function btn(cls, text, fn) { var b = h('button', { 'class': cls, type: 'button', text: text }); if (fn) b.addEventListener('click', fn); return b; }
  function bildirim(m, hata) { var O = window.OdyoUI; if (O && O.bildirim) O.bildirim(m, hata ? 'hata' : undefined); }
  function hataYaz(e) {
    var c = (e && e.code) || '';
    if (/permission-denied/.test(c)) return 'İzin yok. Yeni güvenlik kuralları Firebase konsoluna yüklenmemiş olabilir.';
    if (/unavailable|network/.test(c)) return 'Bağlantı yok. İnternetini kontrol et.';
    return 'İşlem yapılamadı.' + (c ? ' (' + c + ')' : '');
  }
  function ms(v) { return v && typeof v.toMillis === 'function' ? v.toMillis() : (typeof v === 'number' ? v : 0); }
  function tarih(t) { if (!t) return '—'; try { return new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return '—'; } }
  function once(t) {
    if (!t) return '—';
    var d = (Date.now() - t) / 1000;
    if (d < 60) return 'az önce';
    if (d < 3600) return Math.floor(d / 60) + ' dk önce';
    if (d < 86400) return Math.floor(d / 3600) + ' sa önce';
    if (d < 7 * 86400) return Math.floor(d / 86400) + ' gün önce';
    return tarih(t);
  }
  function kucuk(s) { try { return String(s || '').toLocaleLowerCase('tr-TR'); } catch (e) { return String(s || '').toLowerCase(); } }
  // Meslek ve çalışma alanı adları uye.js'ten (#uye-metinler; yönetici düzenler)
  function meslekAd(id) { var u = window.OdyoUye; return id && u && u.meslekAd ? u.meslekAd(id) : ''; }
  function alanAd(id) { var u = window.OdyoUye; return id && u && u.alanAd ? u.alanAd(id) : ''; }
  var MESLEK_IDLER = ['ogrenci', 'odyolog', 'akademisyen', 'kbb', 'hekim', 'tipogrenci', 'dkt', 'saglik', 'diger'];
  var SAG = { password: 'E-posta', google: 'Google', diger: 'Diğer' };
  var MOD = window.OdyoModerasyon || { VARSAYILAN_KUFUR: [], kufurBul: function () { return null; }, listeAyir: function (s) { return String(s || '').split('\n'); }, HIZ_SN: 30, YENI_UYE_SAAT: 24, ESIK_VARSAYILAN: 3 };

  var db = null, yonetici = false, sekme = 'ozet', basladi = false;
  var uyeler = {}, uyelerHazir = false, yasaklar = {}, hiz = {}, forum = [], forumHazir = false, sikayetler = [], sikayetHazir = false;
  var ayarMod = { kufurler: null, esik: MOD.ESIK_VARSAYILAN }, kuralEksik = {}, dinleyiciler = [];
  var geriBildirim = [], gbHazir = false;   // tanıtım sayfasındaki formdan gelen mesajlar (2026-12-03)
  var hedefDurum = {};   // şikâyet edilen yazının güncel hâli: { var, gizli, sikayetSayisi, yazarId }
  var ui = { ara: '', suzgec: 'tumu', meslek: '', sira: 'kayit', goster: 50, acik: {}, icAra: '', icSuzgec: 'tumu', icAcik: {} };

  function esik() { var e = +ayarMod.esik; return e >= 2 && e <= 20 ? Math.round(e) : MOD.ESIK_VARSAYILAN; }
  function kufurListe() { return ayarMod.kufurler || MOD.VARSAYILAN_KUFUR; }
  function adminUid() { return window.ODYOBOT_ADMIN_UID; }
  function uyeAdi(uid) { var u = uyeler[uid]; return (u && u.ad) || (uid === adminUid() ? 'Yönetici' : 'Adsız üye'); }

  /* ---------- veri (yalnızca yönetici, panel ilk açılınca) ---------- */
  function dinle(ref, ad, ok) {
    dinleyiciler.push(ref.onSnapshot(function (s) { delete kuralEksik[ad]; ok(s); ciz(); }, function (e) {
      if (/permission-denied/.test((e && e.code) || '')) kuralEksik[ad] = true;
      ciz();
    }));
  }
  function basla() {
    if (basladi || !db || !yonetici) return;
    basladi = true;
    dinle(db.collection('uyeOzet').orderBy('olusturma', 'desc').limit(2000), 'uyeOzet', function (s) {
      uyeler = {}; s.docs.forEach(function (d) { var v = d.data() || {}; v.uid = d.id; uyeler[d.id] = v; }); uyelerHazir = true;
    });
    dinle(db.collection('yasaklar'), 'yasaklar', function (s) { yasaklar = {}; s.docs.forEach(function (d) { yasaklar[d.id] = d.data() || {}; }); });
    dinle(db.collection('hiz').limit(2000), 'hiz', function (s) { hiz = {}; s.docs.forEach(function (d) { hiz[d.id] = ms((d.data() || {}).son); }); });
    dinle(db.collection('forum').orderBy('olusturma', 'desc').limit(300), 'forum', function (s) {
      forum = s.docs.map(function (d) { var v = d.data() || {}; v.id = d.id; return v; }); forumHazir = true;
    });
    dinle(db.collection('sikayetler').orderBy('olusturma', 'desc').limit(500), 'sikayetler', function (s) {
      sikayetler = s.docs.map(function (d) { var v = d.data() || {}; v.id = d.id; return v; }); sikayetHazir = true; hedefDurum = {};
    });
    dinle(db.collection('geribildirim').orderBy('olusturma', 'desc').limit(300), 'geribildirim', function (s) {
      geriBildirim = s.docs.map(function (d) { var v = d.data() || {}; v.id = d.id; return v; }); gbHazir = true;
    });
    dinle(db.collection('ayar').doc('moderasyon'), 'moderasyon', function (s) {
      var v = s.exists ? (s.data() || {}) : {};
      ayarMod = { kufurler: Array.isArray(v.kufurler) ? v.kufurler.map(String) : null, esik: typeof v.sikayetEsik === 'number' ? v.sikayetEsik : MOD.ESIK_VARSAYILAN };
    });
  }
  function durdur() {
    dinleyiciler.forEach(function (f) { try { f(); } catch (e) {} }); dinleyiciler = []; basladi = false;
    uyeler = {}; yasaklar = {}; hiz = {}; forum = []; sikayetler = []; uyelerHazir = forumHazir = sikayetHazir = false; hedefDurum = {};
  }

  /* ---------- şikâyetler: yazıya göre gruplar ---------- */
  function gruplar() {
    var g = {}, sira = [];
    sikayetler.forEach(function (s) {
      var k = String(s.hedef || ''); if (!k) return;
      if (!g[k]) { g[k] = { hedef: k, liste: [], son: 0, ozet: '', yazar: '' }; sira.push(k); }
      var x = g[k]; x.liste.push(s); x.son = Math.max(x.son, s.olusturma || 0);
      if (!x.ozet && s.ozet) x.ozet = s.ozet; if (!x.yazar && s.hedefYazar) x.yazar = s.hedefYazar;
    });
    return sira.map(function (k) { return g[k]; }).sort(function (a, b) { return b.son - a.son; });
  }
  function hedefBilgi(yol) {
    var p = yol.split('/');   // forum/<gid>  ya da  forum/<gid>/cevaplar/<cid>
    return { gid: p[1] || '', cid: p[3] || '', cevap: p[2] === 'cevaplar' };
  }
  function hedefOku(yol) {
    if (hedefDurum[yol] || !db) return hedefDurum[yol];
    hedefDurum[yol] = { yukleniyor: true };
    db.doc(yol).get().then(function (s) {
      var v = s.exists ? (s.data() || {}) : null;
      hedefDurum[yol] = v ? { var: true, gizli: !!v.gizli, sikayetSayisi: v.sikayetSayisi || 0, yazarId: v.yazarId || '', baslik: v.baslik || '', metin: v.metin || '' } : { var: false };
      ciz();
    }, function () { hedefDurum[yol] = { var: false, hata: true }; ciz(); });
    return hedefDurum[yol];
  }
  // islem: 'sorunYok' (sayaç sıfırlanır, yazı görünür kalır), 'gizle', 'sil'. Her durumda o yazının şikâyetleri kapanır.
  function hedefIslem(grup, islem) {
    var yol = grup.hedef, b = hedefBilgi(yol), d = hedefDurum[yol] || {};
    var soru = islem === 'sil' ? (b.cevap ? 'Cevap kalıcı olarak silinecek. Emin misin?' : 'Gönderi ve altındaki bütün cevaplar kalıcı olarak silinecek. Emin misin?')
      : islem === 'gizle' ? 'Yazı herkese gizlenecek ve şikâyetler kapanacak. Devam edilsin mi?' : 'Yazı görünür kalacak, şikâyet sayacı sıfırlanacak ve şikâyetler kapanacak. Devam edilsin mi?';
    if (!window.confirm(soru)) return;
    var is = Promise.resolve(), ref = db.doc(yol);
    if (islem === 'sil' && d.var) {
      if (b.cevap) {
        is = db.collection('forum').doc(b.gid).get().then(function (gs) {
          var w = db.batch(); w.delete(ref);
          if (gs.exists) w.update(gs.ref, { cevapSayisi: Math.max(0, ((gs.data() || {}).cevapSayisi || 0) - 1) });
          return w.commit();
        });
      } else {
        is = ref.collection('cevaplar').get().then(function (s) {
          var w = db.batch(); s.docs.slice(0, 450).forEach(function (c) { w.delete(c.ref); }); w.delete(ref); return w.commit();
        });
      }
    } else if (d.var) {
      is = ref.update(islem === 'gizle' ? { gizli: true, sikayetSayisi: 0 } : { sikayetSayisi: 0 });
    }
    is.then(function () {
      var w = db.batch(); grup.liste.slice(0, 450).forEach(function (s) { w.delete(db.collection('sikayetler').doc(s.id)); }); return w.commit();
    }).then(function () {
      delete hedefDurum[yol];
      bildirim(islem === 'sil' ? 'Silindi, şikâyetler kapandı.' : islem === 'gizle' ? 'Gizlendi, şikâyetler kapandı.' : 'Şikâyetler kapandı.');
    }, function (e) { bildirim(hataYaz(e), true); });
  }

  /* ---------- askıya alma ---------- */
  function askiyaAl(uid) {
    if (!uid || uid === adminUid()) return;
    var neden = window.prompt(uyeAdi(uid) + ' askıya alınacak: okuyabilir ama gönderi, cevap ve şikâyet yazamaz.\nKısa neden (isteğe bağlı, yalnızca sen görürsün):', '');
    if (neden == null) return;
    db.collection('yasaklar').doc(uid).set({ neden: neden.trim().slice(0, 200), ad: uyeAdi(uid).slice(0, 40), olusturma: Date.now() })
      .then(function () { bildirim('Üye askıya alındı.'); }, function (e) { bildirim(hataYaz(e), true); });
  }
  function askiKaldir(uid) {
    if (!window.confirm(uyeAdi(uid) + ' için askı kaldırılsın mı? Yeniden yazabilecek.')) return;
    db.collection('yasaklar').doc(uid).delete().then(function () { bildirim('Askı kaldırıldı.'); }, function (e) { bildirim(hataYaz(e), true); });
  }

  /* ---------- ortak parçalar ---------- */
  function kart(cls, kids) { return h('div', { 'class': 'yp-kart stack' + (cls ? ' ' + cls : '') }, kids); }
  function rozet(text, tur) { return h('span', { 'class': 'yp-et' + (tur ? ' yp-et-' + tur : ''), text: text }); }
  function cipler(secenekler, secili, sec, etiket) {
    var k = h('div', { 'class': 'yp-cipler', role: 'group', 'aria-label': etiket });
    secenekler.forEach(function (o) {
      var b = btn('yp-cip', o.ad + (o.n != null ? ' · ' + o.n : ''), function () { sec(o.id); });
      b.setAttribute('aria-pressed', o.id === secili ? 'true' : 'false'); k.appendChild(b);
    });
    return k;
  }
  function kuralUyari() {
    var k = Object.keys(kuralEksik);
    if (!k.length) return null;
    return h('div', { 'class': 'yp-uyari', role: 'alert' }, [
      h('b', { text: 'Güvenlik kuralları güncel değil' }),
      h('span', { text: 'Bazı bilgiler okunamadı (' + k.join(', ') + '). Proje klasöründeki firestore.rules dosyasının içeriğini Firebase konsolunda Firestore Database → Kurallar sekmesine yapıştırıp "Yayınla"ya bas.' })
    ]);
  }
  // Arama kutusu: yeniden çizimde odak ve imleç korunur
  function araKutusu(id, deger, yer, fn) {
    var g = h('input', { type: 'search', id: id, 'class': 'yp-ara', placeholder: yer, 'aria-label': yer, autocomplete: 'off' });
    g.value = deger;
    g.addEventListener('input', function () { fn(g.value); });
    return g;
  }

  /* ---------- ÖZET ---------- */
  function cizOzet() {
    var liste = Object.keys(uyeler).map(function (k) { return uyeler[k]; });
    var hafta = Date.now() - 7 * 86400000;
    var gr = gruplar();
    var incForum = forum.filter(function (x) { return (x.sikayetSayisi || 0) >= esik(); }).length;
    var gizli = forum.filter(function (x) { return x.gizli; }).length;
    var O = window.OdyoUI || {};
    function sayi(n, ad, alt, git, vurgu) {
      var a = h('a', { 'class': 'yp-sayi' + (vurgu ? ' yp-dikkat' : ''), href: git }, [h('b', { text: String(n) }), h('span', { text: ad }), alt ? h('small', { text: alt }) : null]);
      return a;
    }
    var sayilar = h('div', { 'class': 'yp-sayilar' }, [
      sayi(uyelerHazir ? liste.length : '…', 'Üye', uyelerHazir ? liste.filter(function (u) { return ms(u.olusturma) > hafta; }).length + ' bu hafta' : '', '#yonetim/uyeler'),
      sayi(sikayetHazir ? gr.length : '…', 'Açık şikâyet', sikayetHazir ? sikayetler.length + ' bildirim' : '', '#yonetim/topluluk', gr.length > 0),
      sayi(Object.keys(yasaklar).length, 'Askıdaki üye', '', '#yonetim/uyeler'),
      sayi(uyelerHazir ? liste.filter(function (u) { return !u.dogrulandi; }).length : '…', 'Doğrulanmamış', 'e-posta', '#yonetim/uyeler'),
      sayi(forumHazir ? forum.length : '…', 'Gönderi', forumHazir ? incForum + ' incelemede · ' + gizli + ' gizli' : '', '#yonetim/topluluk', incForum > 0),
      sayi(gbHazir ? geriBildirim.filter(function (m) { return !m.okundu; }).length : '…', 'Yeni mesaj', gbHazir ? geriBildirim.length + ' geri bildirim' : '', '#yonetim/mesajlar', gbHazir && geriBildirim.some(function (m) { return !m.okundu; })),
      sayi(O.degisiklikSayisi ? O.degisiklikSayisi() : 0, 'Değiştirilmiş yazı', 'koddaki metinden farklı', '#yonetim/icerik')
    ]);
    var acik = window.OdyoUye && window.OdyoUye.kayitAcik();
    var durum = kart('', [
      h('h3', { text: 'Durum' }),
      h('div', { 'class': 'yp-durum' }, [
        h('span', { text: 'Yeni üye kaydı' }), rozet(acik ? 'Açık' : 'Kapalı', acik ? 'iyi' : 'notr'),
        h('span', { text: 'Odyo-DETECT' }), (function (od) { return rozet(od === 'herkes' ? 'Herkese açık' : od === 'kapali' ? 'Kapalı' : 'Yalnızca yöneticiler', od === 'herkes' ? 'iyi' : 'notr'); })(window.OdyoDetect && window.OdyoDetect.mod ? window.OdyoDetect.mod() : 'yonetici'),
        h('span', { text: 'Düzenleme modu' }), rozet(O.duzenModu && O.duzenModu() ? 'Açık' : 'Kapalı', O.duzenModu && O.duzenModu() ? 'iyi' : 'notr'),
        h('span', { text: 'Şikâyet eşiği' }), rozet(esik() + ' şikâyet', 'notr')
      ]),
      h('a', { 'class': 'linkbtn', href: '#yonetim/ayarlar', text: 'Ayarları değiştir' })
    ]);
    var sonSik = kart('', [h('h3', { text: 'Son şikâyetler' })].concat(
      !sikayetHazir ? [h('p', { 'class': 'note', text: 'Yükleniyor…' })] : !gr.length ? [h('p', { 'class': 'note', text: 'Açık şikâyet yok.' })]
        : gr.slice(0, 3).map(function (g) {
          var b = hedefBilgi(g.hedef);
          return h('a', { 'class': 'yp-mini', href: '#yonetim/topluluk' }, [h('b', { text: (b.cevap ? 'Cevap' : 'Gönderi') + ' · ' + g.liste.length + ' şikâyet' }), h('span', { text: g.ozet || '—' }), h('small', { text: once(g.son) })]);
        })));
    var sonUye = kart('', [h('h3', { text: 'Son katılan üyeler' })].concat(
      !uyelerHazir ? [h('p', { 'class': 'note', text: kuralEksik.uyeOzet ? 'Okunamadı.' : 'Yükleniyor…' })] : !liste.length ? [h('p', { 'class': 'note', text: 'Henüz üye yok.' })]
        : liste.slice(0, 5).map(function (u) {
          return h('a', { 'class': 'yp-mini', href: '#yonetim/uyeler' }, [h('b', { text: u.ad || 'Adsız üye' }), h('span', { text: u.eposta || '' }), h('small', { text: once(ms(u.olusturma)) })]);
        })));
    return [kuralUyari(), sayilar, durum, sonSik, sonUye];
  }

  /* ---------- ÜYELER ---------- */
  function cizUyeler() {
    var parca = [kuralUyari()];
    if (!uyelerHazir) { parca.push(h('p', { 'class': 'note', text: kuralEksik.uyeOzet ? 'Üye listesi okunamadı.' : 'Yükleniyor…' })); return parca; }
    var tum = Object.keys(uyeler).map(function (k) { return uyeler[k]; });
    var hafta = Date.now() - 7 * 86400000;
    var say = { tumu: tum.length, dogrulanmamis: 0, askida: 0, yeni: 0 };
    tum.forEach(function (u) { if (!u.dogrulandi) say.dogrulanmamis++; if (yasaklar[u.uid]) say.askida++; if (ms(u.olusturma) > hafta) say.yeni++; });
    // Askıdaki ama özeti olmayan (eski) üyeler de listelensin
    Object.keys(yasaklar).forEach(function (uid) { if (!uyeler[uid]) { tum.push({ uid: uid, ad: yasaklar[uid].ad || '', eposta: '', eksik: true }); say.tumu++; say.askida++; } });
    var q = kucuk(ui.ara.trim());
    var l = tum.filter(function (u) {
      if (ui.suzgec === 'dogrulanmamis' && u.dogrulandi) return false;
      if (ui.suzgec === 'askida' && !yasaklar[u.uid]) return false;
      if (ui.suzgec === 'yeni' && !(ms(u.olusturma) > hafta)) return false;
      if (ui.meslek && (u.meslek || '') !== (ui.meslek === '-' ? '' : ui.meslek)) return false;
      return !q || kucuk(u.ad).indexOf(q) >= 0 || kucuk(u.eposta).indexOf(q) >= 0;
    });
    var gonderiSay = {}; forum.forEach(function (x) { gonderiSay[x.yazarId] = (gonderiSay[x.yazarId] || 0) + 1; });
    l.sort(function (a, b) {
      if (ui.sira === 'ad') return kucuk(a.ad).localeCompare(kucuk(b.ad), 'tr');
      if (ui.sira === 'giris') return ms(b.sonGiris) - ms(a.sonGiris);
      if (ui.sira === 'yazi') return (hiz[b.uid] || 0) - (hiz[a.uid] || 0);
      return ms(b.olusturma) - ms(a.olusturma);
    });
    var ust = h('div', { 'class': 'yp-arac' }, [
      araKutusu('yp-uye-ara', ui.ara, 'Ad ya da e-posta ara', function (v) { ui.ara = v; ui.goster = 50; ciz(); }),
      (function () {
        var s = h('select', { 'class': 'yp-sira', 'aria-label': 'Sıralama' });
        [['kayit', 'Kayıt (yeni önce)'], ['giris', 'Son giriş'], ['yazi', 'Son yazma'], ['ad', 'Ada göre']].forEach(function (o) { var op = h('option', { value: o[0], text: o[1] }); s.appendChild(op); });
        s.value = ui.sira; s.addEventListener('change', function () { ui.sira = s.value; ciz(); }); return s;
      })()
    ]);
    parca.push(ust);
    // Meslek süzgeci
    var ms2 = h('select', { 'class': 'yp-sira yp-meslek-sec', 'aria-label': 'Meslek süzgeci' });
    [['', 'Bütün meslekler'], ['-', 'Meslek belirtmeyen']].concat(MESLEK_IDLER.map(function (id) { return [id, meslekAd(id) || id]; })).forEach(function (o) {
      var n = o[0] === '' ? tum.length : tum.filter(function (u) { return (u.meslek || '') === (o[0] === '-' ? '' : o[0]); }).length;
      ms2.appendChild(h('option', { value: o[0], text: o[1] + ' (' + n + ')' }));
    });
    ms2.value = ui.meslek; ms2.addEventListener('change', function () { ui.meslek = ms2.value; ui.goster = 50; ciz(); });
    parca.push(ms2);
    parca.push(cipler([{ id: 'tumu', ad: 'Tümü', n: say.tumu }, { id: 'yeni', ad: 'Bu hafta', n: say.yeni }, { id: 'dogrulanmamis', ad: 'Doğrulanmamış', n: say.dogrulanmamis }, { id: 'askida', ad: 'Askıda', n: say.askida }],
      ui.suzgec, function (id) { ui.suzgec = id; ui.goster = 50; ciz(); }, 'Üye süzgeci'));
    parca.push(h('p', { 'class': 'note yp-adet', text: l.length + ' üye' + (l.length !== tum.length ? ' (toplam ' + tum.length + ')' : '') }));
    if (!l.length) parca.push(h('p', { 'class': 'note', text: tum.length ? 'Aramaya uyan üye yok.' : 'Henüz üye yok. Üyeler giriş yaptıkça burada görünür.' }));
    l.slice(0, ui.goster).forEach(function (u) { parca.push(uyeSatir(u, gonderiSay[u.uid] || 0)); });
    if (l.length > ui.goster) parca.push(btn('btn yp-daha', 'Daha fazla göster (' + (l.length - ui.goster) + ')', function () { ui.goster += 50; ciz(); }));
    parca.push(h('p', { 'class': 'note', text: 'Liste, üyelerin bu güncellemeden sonraki ilk girişinde dolar. Hesap silme yalnızca üyenin kendisi tarafından yapılabilir; kural ihlalinde askıya al.' }));
    return parca;
  }
  function uyeSatir(u, gonderi) {
    var ask = yasaklar[u.uid], admin = u.uid === adminUid(), ac = !!ui.acik[u.uid];
    var harf = (u.ad || '?').trim().charAt(0); try { harf = harf.toLocaleUpperCase('tr-TR'); } catch (e) {}
    var etiketler = h('div', { 'class': 'yp-etler' }, [
      admin ? rozet('Yönetici', 'bilgi') : null,
      meslekAd(u.meslek) ? rozet(meslekAd(u.meslek)) : null,
      alanAd(u.alan) ? rozet(alanAd(u.alan), 'bilgi') : null,
      ask ? rozet('Askıda', 'kotu') : null,
      !u.eksik && !u.dogrulandi ? rozet('Doğrulanmamış', 'uyari') : null,
      u.saglayici ? rozet(SAG[u.saglayici] || u.saglayici, 'notr') : null
    ]);
    var bas = h('button', { 'class': 'yp-uye-bas', type: 'button', 'aria-expanded': ac ? 'true' : 'false' }, [
      h('span', { 'class': 'yp-avatar' + (ask ? ' kotu' : ''), 'aria-hidden': 'true', text: harf }),
      h('span', { 'class': 'yp-uye-ad' }, [h('b', { text: u.ad || 'Adsız üye' }), h('span', { 'class': 'yp-eposta', text: u.eposta || (u.eksik ? 'Özet yok (eski hesap)' : '') })]),
      h('span', { 'class': 'yp-ok', 'aria-hidden': 'true' })
    ]);
    bas.addEventListener('click', function () { ui.acik[u.uid] = !ac; ciz(); });
    var satir = h('article', { 'class': 'yp-uye' + (ask ? ' askida' : '') }, [bas, etiketler,
      h('div', { 'class': 'yp-bilgi' }, [
        h('span', null, [h('small', { text: 'Kayıt' }), h('b', { text: tarih(ms(u.olusturma)) })]),
        h('span', null, [h('small', { text: 'Son giriş' }), h('b', { text: once(ms(u.sonGiris)) })]),
        h('span', null, [h('small', { text: 'Son yazma' }), h('b', { text: once(hiz[u.uid]) })]),
        h('span', null, [h('small', { text: 'Gönderi' }), h('b', { text: String(gonderi) })])
      ])
    ]);
    if (ac) {
      var ic = h('div', { 'class': 'yp-uye-ic stack' });
      if (ask) ic.appendChild(h('p', { 'class': 'yp-ask-not', text: 'Askıya alındı: ' + tarih(ask.olusturma) + (ask.neden ? ' · Neden: ' + ask.neden : '') }));
      var yazilar = forum.filter(function (x) { return x.yazarId === u.uid; }).slice(0, 10);
      ic.appendChild(h('h4', { text: 'Son gönderileri' + (yazilar.length ? '' : ': yok') }));
      yazilar.forEach(function (x) {
        ic.appendChild(h('a', { 'class': 'yp-mini', href: '#topluluk/g/' + encodeURIComponent(x.id) }, [h('b', { text: x.baslik || '—' }), h('small', { text: tarih(x.olusturma) + (x.gizli ? ' · gizli' : '') + ((x.sikayetSayisi || 0) ? ' · ' + x.sikayetSayisi + ' şikâyet' : '') })]));
      });
      var islem = h('div', { 'class': 'admin-bar' });
      if (u.eposta) islem.appendChild(btn('btn', 'E-postayı kopyala', function () {
        (navigator.clipboard ? navigator.clipboard.writeText(u.eposta) : Promise.reject()).then(function () { bildirim('E-posta kopyalandı.'); }, function () { window.prompt('E-posta:', u.eposta); });
      }));
      if (!admin) islem.appendChild(ask ? btn('btn', 'Askıyı kaldır', function () { askiKaldir(u.uid); }) : btn('btn yp-tehlike', 'Askıya al', function () { askiyaAl(u.uid); }));
      ic.appendChild(islem);
      satir.appendChild(ic);
    }
    return satir;
  }

  /* ---------- TOPLULUK ---------- */
  function cizTopluluk() {
    var parca = [kuralUyari()];
    // Şikâyetler
    var gr = gruplar();
    var sk = kart('', [h('div', { 'class': 'yp-bas' }, [h('h3', { text: 'Şikâyetler' }), rozet(gr.length + ' yazı', gr.length ? 'kotu' : 'notr')])]);
    if (!sikayetHazir) sk.appendChild(h('p', { 'class': 'note', text: kuralEksik.sikayetler ? 'Okunamadı.' : 'Yükleniyor…' }));
    else if (!gr.length) sk.appendChild(h('p', { 'class': 'note', text: 'Açık şikâyet yok.' }));
    gr.forEach(function (g) { sk.appendChild(sikayetKart(g)); });
    parca.push(sk);
    // Gizlenen ve incelemedeki gönderiler
    var inc = forum.filter(function (x) { return x.gizli || (x.sikayetSayisi || 0) >= esik(); });
    var ik = kart('', [h('div', { 'class': 'yp-bas' }, [h('h3', { text: 'Gizlenen ve incelemedeki gönderiler' }), rozet(String(inc.length), 'notr')]),
      h('p', { 'class': 'note', text: 'İncelemede: ' + esik() + ' ya da daha fazla üye şikâyet ettiği için diğer üyelere gizlenen gönderi (şikâyeti kapattıysan sayaç sıfırlanır). Gizli: senin gizlediğin gönderi.' })]);
    if (!inc.length) ik.appendChild(h('p', { 'class': 'note', text: forumHazir ? 'Yok.' : 'Yükleniyor…' }));
    inc.forEach(function (x) {
      var satir = h('div', { 'class': 'yp-sikayet' }, [
        h('div', { 'class': 'yp-etler' }, [x.gizli ? rozet('Gizli', 'notr') : null, (x.sikayetSayisi || 0) >= esik() ? rozet('İncelemede · ' + x.sikayetSayisi, 'uyari') : null]),
        h('b', { text: x.baslik || '—' }), h('small', { text: uyeAdi(x.yazarId) + ' · ' + tarih(x.olusturma) }),
        h('div', { 'class': 'admin-bar' }, [
          h('a', { 'class': 'btn', href: '#topluluk/g/' + encodeURIComponent(x.id), text: 'Aç' }),
          x.gizli ? btn('btn', 'Göster', function () { db.collection('forum').doc(x.id).update({ gizli: false }).then(function () { bildirim('Yeniden görünür.'); }, function (e) { bildirim(hataYaz(e), true); }); }) : null,
          (x.sikayetSayisi || 0) ? btn('btn', 'Sayacı sıfırla', function () { db.collection('forum').doc(x.id).update({ sikayetSayisi: 0 }).then(function () { bildirim('Sayaç sıfırlandı.'); }, function (e) { bildirim(hataYaz(e), true); }); }) : null
        ])
      ]);
      ik.appendChild(satir);
    });
    parca.push(ik);
    parca.push(modAyarKart());
    return parca;
  }
  function sikayetKart(g) {
    var b = hedefBilgi(g.hedef), d = hedefOku(g.hedef) || {};
    var git = '#topluluk/g/' + encodeURIComponent(b.gid);
    var yazar = g.yazar || d.yazarId;
    var durum = d.yukleniyor ? rozet('…', 'notr') : !d.var ? rozet('Silinmiş', 'notr') : d.gizli ? rozet('Gizli', 'notr') : (d.sikayetSayisi || 0) >= esik() ? rozet('İncelemede', 'uyari') : rozet('Görünür', 'iyi');
    var nedenler = h('ul', { 'class': 'yp-nedenler' }, g.liste.slice(0, 5).map(function (s) {
      return h('li', null, [h('span', { text: s.neden || 'Neden yazılmadı' }), h('small', { text: ' · ' + uyeAdi(s.sikayetEden) + ' · ' + once(s.olusturma) })]);
    }));
    if (g.liste.length > 5) nedenler.appendChild(h('li', { text: '+' + (g.liste.length - 5) + ' şikâyet daha' }));
    return h('div', { 'class': 'yp-sikayet' }, [
      h('div', { 'class': 'yp-etler' }, [rozet(b.cevap ? 'Cevap' : 'Gönderi', 'bilgi'), rozet(g.liste.length + ' şikâyet', 'kotu'), durum]),
      h('p', { 'class': 'yp-ozet', text: g.ozet || d.baslik || d.metin || '—' }),
      h('small', { text: 'Yazar: ' + (yazar ? uyeAdi(yazar) : '—') + (yazar && yasaklar[yazar] ? ' (askıda)' : '') }),
      nedenler,
      h('div', { 'class': 'admin-bar' }, [
        h('a', { 'class': 'btn', href: git, text: 'Aç' }),
        btn('btn', 'Sorun yok', function () { hedefIslem(g, 'sorunYok'); }),
        d.var && !d.gizli ? btn('btn', 'Gizle', function () { hedefIslem(g, 'gizle'); }) : null,
        btn('btn yp-tehlike', d.var ? 'Sil' : 'Kapat', function () { if (d.var) hedefIslem(g, 'sil'); else hedefIslem(g, 'sorunYok'); }),
        yazar && yazar !== adminUid() && !yasaklar[yazar] ? btn('btn yp-tehlike', 'Yazarı askıya al', function () { askiyaAl(yazar); }) : null
      ])
    ]);
  }
  function modAyarKart() {
    var liste = kufurListe();
    // Taslaklar (ui.kufurTaslak, ui.esikTaslak, ui.deneme): arka planda veri güncellenip panel yeniden çizilse de yazılan kaybolmaz
    var ta = h('textarea', { id: 'yp-kufur', rows: '8', spellcheck: 'false', 'aria-describedby': 'yp-kufur-not' });
    ta.value = ui.kufurTaslak != null ? ui.kufurTaslak : liste.join('\n');
    var sayac = h('small', { 'class': 'note', text: (ui.kufurTaslak != null ? 'Kaydedilmemiş değişiklik var · ' : '') + liste.length + ' sözcük kayıtlı' + (ayarMod.kufurler ? '' : ' (başlangıç listesi)') });
    var deneme = h('input', { type: 'text', id: 'yp-kufur-dene', placeholder: 'Bir cümle yaz, süzgeç yakalıyor mu bak', autocomplete: 'off' });
    deneme.value = ui.deneme || '';
    var sonuc = h('p', { 'class': 'note yp-deneme-sonuc', 'aria-live': 'polite' });
    function dene() {
      var v = deneme.value.trim(); if (!v) { sonuc.textContent = ''; sonuc.className = 'note yp-deneme-sonuc'; return; }
      var k = MOD.kufurBul(v, MOD.listeAyir(ta.value));
      sonuc.textContent = k ? 'Yakalandı: "' + k + '"' : 'Geçer (yakalanmadı).';
      sonuc.className = 'note yp-deneme-sonuc ' + (k ? 'kotu' : 'iyi');
    }
    deneme.addEventListener('input', function () { ui.deneme = deneme.value; dene(); });
    ta.addEventListener('input', function () { ui.kufurTaslak = ta.value; dene(); });
    dene();
    var kaydet = btn('btn primary', 'Listeyi kaydet', function () {
      var l = MOD.listeAyir(ta.value);
      kaydet.disabled = true;
      db.collection('ayar').doc('moderasyon').set({ kufurler: l, sikayetEsik: esik(), guncelleme: Date.now() }, { merge: true })
        .then(function () { ui.kufurTaslak = null; bildirim('Küfür listesi kaydedildi (' + l.length + ' sözcük).'); ciz(); }, function (e) { bildirim(hataYaz(e), true); }).then(function () { kaydet.disabled = false; });
    });
    var sifirla = btn('btn', 'Başlangıç listesine dön', function () { ta.value = MOD.VARSAYILAN_KUFUR.join('\n'); ui.kufurTaslak = ta.value; dene(); });
    var es = h('input', { type: 'number', id: 'yp-esik', min: '2', max: '10', step: '1', inputmode: 'numeric' });
    es.value = ui.esikTaslak != null ? ui.esikTaslak : String(esik());
    es.addEventListener('input', function () { ui.esikTaslak = es.value; });
    var esKaydet = btn('btn', 'Kaydet', function () {
      var n = Math.round(+es.value); if (!(n >= 2 && n <= 10)) { bildirim('Eşik 2 ile 10 arasında olmalı.', true); return; }
      db.collection('ayar').doc('moderasyon').set({ sikayetEsik: n, guncelleme: Date.now() }, { merge: true })
        .then(function () { ui.esikTaslak = null; bildirim('Şikâyet eşiği: ' + n); }, function (e) { bildirim(hataYaz(e), true); });
    });
    return kart('', [
      h('h3', { text: 'Moderasyon ayarları' }),
      h('h4', { text: 'Küfür süzgeci' }),
      h('p', { 'class': 'note', id: 'yp-kufur-not', text: 'Her satıra bir sözcük. "kelime" yalnızca tam sözcüğü yakalar; "kök*" bu harflerle başlayan her sözcüğü yakalar (ekler dahil). Kısa kökleri yıldızsız yaz, yoksa masum sözcükler de yakalanır (ör. "sik*" yazılırsa "sikke", "siklus", "sikatris" de engellenir). Büyük/küçük harf, rakamla yazım (s1k) ve harf tekrarı (siiik) kendiliğinden yakalanır. Liste herkesin cihazına indiği için gizli değildir; süzgeç uygulamanın içinde çalışır.' }),
      h('div', { 'class': 'fld' }, [h('label', { 'for': 'yp-kufur', text: 'Engellenen sözcükler' }), ta, sayac]),
      h('div', { 'class': 'fld' }, [h('label', { 'for': 'yp-kufur-dene', text: 'Dene' }), deneme, sonuc]),
      h('div', { 'class': 'admin-bar' }, [kaydet, sifirla]),
      h('h4', { text: 'Şikâyet eşiği' }),
      h('p', { 'class': 'note', text: 'Bu kadar farklı üye şikâyet edince yazı, sen bakana kadar diğer üyelere gizlenir (yazarı ve sen görmeye devam edersiniz).' }),
      h('div', { 'class': 'yp-satir' }, [h('label', { 'for': 'yp-esik', text: 'Şikâyet sayısı' }), es, esKaydet]),
      h('h4', { text: 'Sunucu kuralları (sabit)' }),
      h('ul', { 'class': 'yp-kurallar' }, [
        h('li', { text: 'Hız sınırı: iki gönderi/cevap arasında en az ' + MOD.HIZ_SN + ' saniye (yönetici muaf).' }),
        h('li', { text: 'Bağlantı: bir yazıda en çok 1; yeni üyeler ilk ' + MOD.YENI_UYE_SAAT + ' saat hiç bağlantı paylaşamaz.' }),
        h('li', { text: 'Askıdaki üye gönderi, cevap ve şikâyet yazamaz, yazılarını düzenleyemez.' }),
        h('li', { text: 'Bir üye aynı yazıyı yalnızca bir kez şikâyet edebilir.' })
      ]),
      h('p', { 'class': 'note', text: 'Bu sayıları değiştirmek için kurallar dosyasının güncellenmesi gerekir.' })
    ]);
  }

  /* ---------- İÇERİK ---------- */
  /* ---------- Mesajlar: tanıtım sayfasındaki geri bildirim formu (geribildirim/{id}: tur, metin, eposta?, olusturma, okundu) ---------- */
  var GB_TUR = { oneri: 'Öneri', hata: 'Hata', diger: 'Diğer' };
  function cizMesajlar() {
    var suz = ui.gbSuz || 'yeni';
    var yeni = geriBildirim.filter(function (m) { return !m.okundu; });
    var liste = suz === 'yeni' ? yeni : geriBildirim;
    var ust = kart('', [
      h('h3', { text: 'Geri bildirimler' }),
      h('p', { 'class': 'note', text: 'Tanıtım sayfasındaki formdan gelir (odyobot.com). Giriş gerektirmeyen bir form olduğu için gereksiz mesaj gelebilir; silebilirsin. E-posta yalnızca yazan kişi isterse vardır ve yalnızca cevap vermek için kullanılır.' }),
      cipler([{ id: 'yeni', ad: 'Okunmamış', n: yeni.length }, { id: 'tumu', ad: 'Tümü', n: geriBildirim.length }], suz, function (id) { ui.gbSuz = id; ciz(); }, 'Mesaj süzgeci')
    ]);
    if (!gbHazir) return [kuralUyari(), ust, h('p', { 'class': 'note', text: kuralEksik.geribildirim ? 'Okunamadı.' : 'Yükleniyor…' })];
    if (!liste.length) return [kuralUyari(), ust, h('p', { 'class': 'note', text: suz === 'yeni' ? 'Okunmamış mesaj yok.' : 'Henüz mesaj yok.' })];
    return [kuralUyari(), ust].concat(liste.slice(0, 100).map(function (m) {
      var ref = db.collection('geribildirim').doc(m.id);
      var islemler = h('div', { 'class': 'yp-islemler' }, [
        btn('btn', m.okundu ? 'Okunmadı yap' : 'Okundu', function () {
          ref.update({ okundu: !m.okundu }).catch(function (e) { bildirim(hataYaz(e), true); });
        }),
        m.eposta ? h('a', { 'class': 'btn', href: 'mailto:' + encodeURIComponent(m.eposta).replace(/%40/g, '@') + '?subject=' + encodeURIComponent('OdyoBOT geri bildirimin'), text: 'Cevap yaz' }) : null,
        btn('btn yp-tehlike', 'Sil', function () {
          if (!confirm('Bu mesaj kalıcı olarak silinsin mi?')) return;
          ref.delete().then(function () { bildirim('Mesaj silindi.'); }, function (e) { bildirim(hataYaz(e), true); });
        })
      ]);
      return kart(m.okundu ? 'yp-gb-soluk' : '', [
        h('div', { 'class': 'yp-gb-ust' }, [rozet(GB_TUR[m.tur] || 'Mesaj', m.tur === 'hata' ? 'uyari' : 'bilgi'), m.okundu ? null : rozet('Yeni', 'iyi'), h('small', { 'class': 'note', text: once(ms(m.olusturma)) })]),
        h('p', { 'class': 'yp-gb-metin', text: m.metin || '' }),
        m.eposta ? h('small', { 'class': 'note', text: m.eposta }) : null,
        islemler
      ]);
    }));
  }
  function cizIcerik() {
    var O = window.OdyoUI || {};
    var tum = O.metinler ? O.metinler() : [];
    var q = kucuk(ui.icAra.trim());
    var say = { tumu: tum.length, degisti: 0, gizli: 0 };
    tum.forEach(function (m) { if (m.degisti) say.degisti++; if (m.gizli) say.gizli++; });
    var l = tum.filter(function (m) {
      if (ui.icSuzgec === 'degisti' && !m.degisti) return false;
      if (ui.icSuzgec === 'gizli' && !m.gizli) return false;
      if (ui.icSuzgec === 'sayfa' && m.gizli) return false;
      return !q || kucuk(m.metin).indexOf(q) >= 0 || kucuk(m.grup).indexOf(q) >= 0 || kucuk(m.etiket).indexOf(q) >= 0 || m.key.indexOf(q) >= 0;
    });
    var duzen = h('label', { 'class': 'yp-anahtar yp-anahtar-kucuk' }, [h('input', { type: 'checkbox', role: 'switch', id: 'yp-duzen-2' }), h('span', { text: 'Sayfalarda düzenleme modu' })]);
    var dg = duzen.querySelector('input'); dg.checked = !!(O.duzenModu && O.duzenModu());
    dg.addEventListener('change', function () { if (O.duzenModu) O.duzenModu(dg.checked); });
    var parca = [
      kart('', [
        h('p', { 'class': 'note', text: 'Sayfalardaki sabit yazıların hepsi burada. Bir yazıya dokun, açılan pencerede değiştir. "Gizli yazılar" sayfada doğrudan görünmeyen mesajlardır (OdyoBOT konuşmaları, Topluluk uyarıları, bildirimler vb.). Şema kartları, ders notları, cihaz kartları ve 3D/animasyon yazıları kendi sayfalarında düzenleme moduyla düzenlenir.' }),
        duzen
      ]),
      h('div', { 'class': 'yp-arac' }, [araKutusu('yp-ic-ara', ui.icAra, 'Yazılarda ara', function (v) { ui.icAra = v; ciz(); })]),
      cipler([{ id: 'tumu', ad: 'Tümü', n: say.tumu }, { id: 'sayfa', ad: 'Sayfa yazıları', n: say.tumu - say.gizli }, { id: 'gizli', ad: 'Gizli yazılar', n: say.gizli }, { id: 'degisti', ad: 'Değiştirilmiş', n: say.degisti }],
        ui.icSuzgec, function (id) { ui.icSuzgec = id; ciz(); }, 'Yazı süzgeci')
    ];
    function satir(m) {
      var b = h('button', { 'class': 'yp-metin', type: 'button' }, [
        h('span', { 'class': 'yp-metin-yazi', text: m.metin || '(boş)' }),
        h('span', { 'class': 'yp-metin-alt' }, [m.degisti ? rozet('Değiştirildi', 'bilgi') : null, m.etiket ? h('small', { text: m.etiket }) : null])
      ]);
      b.addEventListener('click', function () { if (O.metinDuzenle) O.metinDuzenle(m.key); });
      return b;
    }
    if (!l.length) { parca.push(h('p', { 'class': 'note', text: 'Uyan yazı yok.' })); return parca; }
    if (q) {   // aramada düz liste (bölüm adıyla)
      parca.push(h('p', { 'class': 'note yp-adet', text: l.length + ' sonuç' + (l.length > 100 ? ' (ilk 100)' : '') }));
      l.slice(0, 100).forEach(function (m) { var s = satir(m); s.insertBefore(h('small', { 'class': 'yp-metin-grup', text: m.grup }), s.firstChild); parca.push(s); });
      return parca;
    }
    var gr = {}, sira = [];
    l.forEach(function (m) { if (!gr[m.grup]) { gr[m.grup] = []; sira.push(m.grup); } gr[m.grup].push(m); });
    sira.forEach(function (g) {
      var d = h('details', { 'class': 'yp-grup' });
      if (ui.icAcik[g] || ui.icSuzgec === 'degisti') d.open = true;
      var dg2 = gr[g].filter(function (m) { return m.degisti; }).length;
      d.appendChild(h('summary', null, [h('span', { text: g }), h('small', { text: gr[g].length + ' yazı' + (dg2 ? ' · ' + dg2 + ' değişti' : '') })]));
      d.addEventListener('toggle', function () {
        ui.icAcik[g] = d.open;
        if (d.open && d.childNodes.length === 1) gr[g].forEach(function (m) { d.appendChild(satir(m)); });   // içerik açılınca çizilir
      });
      if (d.open) gr[g].forEach(function (m) { d.appendChild(satir(m)); });
      parca.push(d);
    });
    return parca;
  }

  /* ---------- çizim ---------- */
  function sekmeAl() {
    var p = (location.hash || '').replace('#', '').split('/');
    if (p[0] !== 'yonetim') return null;
    return ['ozet', 'uyeler', 'topluluk', 'mesajlar', 'icerik', 'ayarlar'].indexOf(p[1]) >= 0 ? p[1] : 'ozet';
  }
  var cizZ = null;
  function ciz() { clearTimeout(cizZ); cizZ = setTimeout(cizHemen, 30); }
  function cizHemen() {
    var s = sekmeAl(); if (!s) return;
    sekme = s;
    $('yp-yetkisiz').hidden = yonetici; $('yp').hidden = !yonetici;
    if (!yonetici) return;
    basla();
    document.querySelectorAll('.yp-sekmeler a').forEach(function (a) {
      if (a.getAttribute('data-yp') === sekme) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.querySelectorAll('[data-yp-bolum]').forEach(function (b) { b.hidden = b.getAttribute('data-yp-bolum') !== sekme; });
    var gr = sikayetHazir ? gruplar().length : 0, rz = $('yp-rozet-top');
    rz.hidden = !gr; rz.textContent = String(gr);
    var okunmamis = geriBildirim.filter(function (m) { return !m.okundu; }).length, rm = $('yp-rozet-mes');
    rm.hidden = !okunmamis; rm.textContent = String(okunmamis);
    var O = window.OdyoUI || {}; $('yp-duzen').checked = !!(O.duzenModu && O.duzenModu());
    var kap = sekme === 'ozet' ? $('yp-ozet') : sekme === 'uyeler' ? $('yp-uyeler') : sekme === 'topluluk' ? $('yp-topluluk') : sekme === 'mesajlar' ? $('yp-mesajlar') : sekme === 'icerik' ? $('yp-icerik') : null;
    if (!kap) return;
    // Yazılmakta olan alanlar (arama, küfür listesi) yeniden çizimde kaybolmasın
    var odak = document.activeElement, odakId = odak && kap.contains(odak) ? odak.id : '', secim = null;
    if (odakId === 'yp-kufur' || odakId === 'yp-kufur-dene' || odakId === 'yp-esik') return;   // düzenlerken arka plan güncellemesi formu silmesin
    try { if (odakId && odak.selectionStart != null) secim = [odak.selectionStart, odak.selectionEnd]; } catch (e) {}
    var parca = sekme === 'ozet' ? cizOzet() : sekme === 'uyeler' ? cizUyeler() : sekme === 'topluluk' ? cizTopluluk() : sekme === 'mesajlar' ? cizMesajlar() : cizIcerik();
    kap.replaceChildren.apply(kap, parca.filter(Boolean));
    if (odakId) { var y = $(odakId); if (y) { y.focus(); try { if (secim) y.setSelectionRange(secim[0], secim[1]); } catch (e) {} } }
  }

  /* ---------- olaylar ---------- */
  $('yp-duzen').addEventListener('change', function () { var O = window.OdyoUI || {}; if (O.duzenModu) O.duzenModu($('yp-duzen').checked); });
  window.addEventListener('hashchange', function () { if (sekmeAl()) ciz(); });
  window.addEventListener('odyo:db', function (e) { if (!db && e.detail) { db = e.detail; ciz(); } });
  window.addEventListener('odyo:yetki', function (e) { yonetici = !!e.detail; if (!yonetici) durdur(); ciz(); });
  window.addEventListener('odyo:metinler', function () { if (sekme === 'icerik' || sekme === 'ozet') ciz(); });
  window.addEventListener('odyo:duzen-modu', ciz);
  window.addEventListener('odyo:uyelik', ciz);
  window.addEventListener('odyo:odyodetect', function () { if (location.hash.indexOf('#yonetim') === 0) ciz(); });
  var U0 = window.OdyoUI || {};
  yonetici = !!U0.yonetici; if (U0.db) db = U0.db;
  ciz();
})();
