(function () {
  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'class') e.className = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function fmtDate(iso) {
    if (!iso) return '';
    var p = iso.split('-'); if (p.length !== 3) return iso;
    try { return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }); }
    catch (e) { return iso; }
  }
  function safeLink(u) { return typeof u === 'string' && /^https:\/\/[^\s]+$/i.test(u) ? u : ''; }
  // vakalarim.js ve akis.js de kullanır. db/yonetici bağlantı kurulunca doldurulur.
  window.OdyoUI = { h: h, $: $, todayISO: todayISO, fmtDate: fmtDate, safeLink: safeLink, db: null, dbYok: false, yonetici: false };

  /* ---------- bildirim (2026-11-17): ekranın üstünde kısa süre görünen ileti ----------
     OdyoUI.bildirim(metin, 'tamam' | 'hata'). Başarı 4 sn, hata 7 sn görünür; dokununca kapanır.
     Ekran okuyucu da okur (başarı: status, hata: alert). Üstte durur: telefon klavyesi alttaki iletiyi kapatabilir. */
  var bildirimKutu = null, bildirimZaman = null;
  function bildirim(metin, tur) {
    var hata = tur === 'hata';
    if (!bildirimKutu) {
      bildirimKutu = h('div', { 'class': 'bildirim', hidden: '' });
      bildirimKutu.addEventListener('click', bildirimKapat);
      document.body.appendChild(bildirimKutu);
    }
    clearTimeout(bildirimZaman);
    bildirimKutu.className = 'bildirim ' + (hata ? 'bildirim-hata' : 'bildirim-tamam');
    bildirimKutu.setAttribute('role', hata ? 'alert' : 'status');
    bildirimKutu.replaceChildren(h('span', { 'class': 'bildirim-ik', 'aria-hidden': 'true', text: hata ? '!' : '✓' }), h('span', { 'class': 'bildirim-yazi', text: metin }));
    bildirimKutu.hidden = false;
    void bildirimKutu.offsetWidth;   // görünme geçişi her seferinde baştan başlasın
    bildirimKutu.classList.add('acik');
    bildirimZaman = setTimeout(bildirimKapat, hata ? 7000 : 4000);
  }
  function bildirimKapat() {
    if (!bildirimKutu) return;
    clearTimeout(bildirimZaman);
    bildirimKutu.classList.remove('acik');
    bildirimZaman = setTimeout(function () { bildirimKutu.hidden = true; }, 250);
  }
  window.OdyoUI.bildirim = bildirim;

  /* ---------- düzenlenebilir içerik (yönetici) ----------
     Koddaki her metin varsayılandır. Yönetici bir metni değiştirince yalnızca farklı alanlar
     Firestore'da icerik/{anahtar} -> { alanlar: { alan: metin }, guncelleme } olarak saklanır.
     "Varsayılana dön" bu kaydı siler. Yeni içerik eklerken: nesneye editable(...) uygula, ekranda
     düzenleme kutusu için editBox(...) kullan (CLAUDE.md §9). */
  var overrides = {}, editingKey = null;
  function editable(obj, fields) {        // varsayılanları sakla
    obj._def = {}; fields.forEach(function (f) { obj._def[f] = obj[f]; });
  }
  function applyOv(key, obj) {           // varsayılan + yöneticinin değişikliği
    var o = overrides[key] || {};
    Object.keys(obj._def).forEach(function (f) {
      var d = obj._def[f], v = o[f];
      if (typeof v !== 'string' || !v.trim()) { obj[f] = d; return; }
      obj[f] = Array.isArray(d) ? v.split('\n').map(function (x) { return x.trim(); }).filter(Boolean) : v.trim();
    });
  }
  function asText(v) { return Array.isArray(v) ? v.join('\n') : (v || ''); }
  // Düzenleme kutusu. fields: [{ f: alan, ad: etiket, cok: çok satırlı mı }]
  function editBox(key, obj, fields, extra, bitti) {
    var box = h('div', { 'class': 'editbox' }), inputs = {};
    fields.forEach(function (x) {
      var id = 'ed-' + key.replace(/[^a-z0-9]/gi, '-') + '-' + x.f;
      var el = h(x.cok ? 'textarea' : 'input', { id: id, maxlength: '4000' });
      if (!x.cok) el.setAttribute('type', 'text');
      el.value = asText(obj[x.f]);
      inputs[x.f] = el;
      var varsayilan = obj._def ? asText(obj._def[x.f]).trim() : '';
      // Değiştirilmiş alanın altında koddaki varsayılan metin (karşılaştırmak için)
      var vy = varsayilan && varsayilan !== el.value.trim() ? h('p', { 'class': 'note duz-varsayilan', text: 'Varsayılan: ' + varsayilan }) : null;
      box.appendChild(h('div', { 'class': 'fld' }, [h('label', { 'for': id, text: x.ad }), el, vy]));
    });
    if (extra) box.appendChild(extra.node);
    var save = h('button', { 'class': 'btn primary', type: 'button', text: 'Kaydet' });
    var reset = h('button', { 'class': 'btn', type: 'button', text: 'Varsayılana dön' });
    var cancel = h('button', { 'class': 'btn', type: 'button', text: 'Vazgeç' });
    var msg = h('div', { 'class': 'msg', role: 'status' });
    function done() { if (bitti) { bitti(); return; } editingKey = null; refreshContent(); }
    function fail() { msg.textContent = 'Kaydedilemedi. Düzenleme yetkin olmayabilir ya da bağlantı yok.'; msg.className = 'msg err'; save.disabled = reset.disabled = false; }
    cancel.addEventListener('click', done);
    reset.addEventListener('click', function () {
      if (!dbRef) return fail();
      save.disabled = reset.disabled = true;
      Promise.all([dbRef.collection('icerik').doc(key).delete()].concat(extra && extra.reset ? [extra.reset()] : [])).then(done, fail);
    });
    save.addEventListener('click', function () {
      if (!dbRef) return fail();
      var alanlar = {};
      fields.forEach(function (x) {
        var v = inputs[x.f].value.trim();
        if (v && v !== asText(obj._def[x.f]).trim()) alanlar[x.f] = v;
      });
      var ref = dbRef.collection('icerik').doc(key);
      save.disabled = reset.disabled = true;
      Promise.all([Object.keys(alanlar).length ? ref.set({ alanlar: alanlar, guncelleme: Date.now() }) : ref.delete()]
        .concat(extra && extra.save ? [extra.save()] : [])).then(done, fail);
    });
    box.appendChild(h('div', { 'class': 'admin-bar' }, [save, reset, cancel]));
    box.appendChild(msg);
    setTimeout(function () { var first = box.querySelector('input,textarea'); if (first) first.focus(); }, 0);
    return box;
  }
  function fill(el, kids) { el.replaceChildren.apply(el, kids.filter(Boolean)); }
  /* Düzenleme modu (2026-12-01, proje sahibinin isteği: "Düzenle" çubukları sayfayı kaydırıyordu).
     Yönetici girince site normal kullanıcının gördüğü gibi görünür. Düzenleme modu Yönetim panelinden (ya da üstteki şeritten)
     açılır; yalnızca o cihazda saklanır (odybot:duzenModu). Mod açıkken: sayfa yazıları kesik çerçeveyle işaretlenir, dokununca
     düzenleme penceresi açılır; şema/not/cihaz kartlarında küçük "Düzenle" düğmesi görünür. Düzenleme sayfanın içinde değil,
     ekranın üstünde açılan pencerede yapılır (sayfa kaymaz). Bütün sayfa yazılarının aranabilir listesi: Yönetim paneli → İçerik. */
  var duzenModu = false;
  try { duzenModu = localStorage.getItem('odybot:duzenModu') === '1'; } catch (e) {}
  function duzenAcik() { return canEdit && duzenModu; }
  function duzenModuAyarla(on) {
    duzenModu = !!on;
    try { if (duzenModu) localStorage.setItem('odybot:duzenModu', '1'); else localStorage.removeItem('odybot:duzenModu'); } catch (e) {}
    document.documentElement.classList.toggle('duzen-modu', duzenAcik());
    $('duz-serit').hidden = !duzenAcik();
    refreshContent();
    bildir('odyo:duzen-modu', duzenAcik());
  }
  // Yönetici + düzenleme modu: küçük "Düzenle" düğmesi (pencere açar); aksi hâlde hiçbir şey.
  function adminPart(key, obj, fields, label, extra) {
    if (!duzenAcik()) return null;
    return h('div', { 'class': 'admin-bar duz-bar' }, [editBtn(key, obj, fields, label, extra)]);
  }
  var KALEM = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';
  function editBtn(key, obj, fields, label, extra) {
    var b = h('button', { 'class': 'duz-btn', type: 'button' });
    b.innerHTML = KALEM; b.appendChild(h('span', { text: label || 'Düzenle' }));
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); duzenleAc(key, obj, fields, label, extra); });
    return b;
  }
  // Düzenleme penceresi: ekranın altından açılan sayfa (telefonda), geniş ekranda ortada. Esc, ✕ ve Vazgeç kapatır.
  // Açıkken editingKey dolu: arka plandaki veri güncellemeleri sayfayı yeniden çizmez (yazılan metin kaybolmaz).
  var duzPencere = null;
  function duzenleAc(key, obj, fields, label, extra) {
    duzKapat(true);
    editingKey = key;
    var baslik = h('h3', { 'class': 'duz-baslik', id: 'duz-baslik', text: label && !/^(Düzenle|Bu yazıyı düzenle)$/.test(label) ? label : 'Metni düzenle' });
    var kapat = h('button', { 'class': 'iconbtn duz-kapat', type: 'button', 'aria-label': 'Kapat' });
    kapat.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    var kutu = editBox(key, obj, fields, extra, function () { duzKapat(); });
    var degisti = !!overrides[key];
    var panel = h('div', { 'class': 'duz-panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'duz-baslik' }, [
      h('div', { 'class': 'duz-ust' }, [baslik, kapat]),
      h('p', { 'class': 'duz-bilgi' }, [h('span', { 'class': 'duz-etiket' + (degisti ? ' degisti' : ''), text: degisti ? 'Değiştirildi' : 'Varsayılan metin' }), h('code', { text: key })]),
      kutu,
      h('p', { 'class': 'note', text: 'Kaydedince uygulamayı açan herkeste değişir. "Varsayılana dön" koddaki ilk metne döndürür.' })
    ]);
    var ort = h('div', { 'class': 'duz-ortu' }, [panel]);
    kapat.addEventListener('click', function () { duzKapat(); });
    document.body.appendChild(ort);
    document.documentElement.classList.add('duz-kilit');
    duzPencere = { ort: ort, odak: document.activeElement };
  }
  function duzKapat(sessiz) {
    if (!duzPencere) return;
    var p = duzPencere; duzPencere = null;
    p.ort.remove(); document.documentElement.classList.remove('duz-kilit');
    editingKey = null;
    if (!sessiz) { refreshContent(); try { if (p.odak && p.odak.isConnected) p.odak.focus(); } catch (e) {} }
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && duzPencere) { e.preventDefault(); duzKapat(); } });

  /* ---------- tarih (ana sayfa üst satırı; saat 2026-11-17'de kaldırıldı) ---------- */
  function tick() {
    var d = new Date(), ds;
    try { ds = d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }) + ' ' + d.toLocaleDateString('tr-TR', { weekday: 'long' }); } catch (e) { ds = ''; }
    if ($('date').textContent !== ds) $('date').textContent = ds;
  }
  tick(); setInterval(tick, 30000);

  /* ---------- pathway diagram ---------- */
  /* İşitme yolağı (2026-11-22 denetimi). Kaynaklar: İşitme ve Denge Sistemleri-1, santral işitme sistemi (sl. 3–15);
     Elektrofizyolojik Testler, ABR (sl. 7, 26–27, 41) ve giriş dersi (sl. 4); Enstrümantasyon, ABR (sl. 15; Møller ve Jannetta);
     İşitsel İşlemleme Bozuklukları, SOC ve IC dersleri; Bamiou ve Musiek, JAAA 2017 (santral tutulumda eşikler).
     Kaynağı bulunamayan bilgi yazılmaz. Kimlikler (id) değiştirilmez. */
  var NODES = [
    { id: 'koklea', label: 'Koklea', latin: 'Cochlea', abr: 'Yok (OAE ve koklear mikrofonik burada üretilir)',
      yer: 'İç kulak, temporal kemik içinde.',
      islev: 'Mekanik titreşimi iç ve dış tüylü hücreler aracılığıyla elektriksel sinyale çevirir. Tonotopik yapıdadır: taban yüksek, apeks alçak frekanslara yanıt verir.',
      klinik: 'Dış tüylü hücrelerin işlevi otoakustik emisyonlarla (OAE) değerlendirilir.' },
    { id: 'n8', label: 'Koklear sinir (VIII)', latin: 'N. cochlearis', abr: 'Dalga I (distal) ve II (proksimal)',
      yer: 'Spiral gangliyondan çıkar; iç kulak yolunda vestibüler sinir ve fasiyal sinirle birlikte ilerler, serebellopontin köşeden beyin sapına girer.',
      islev: 'İç tüylü hücrelerden gelen bilgiyi koklear çekirdeğe taşır.',
      klinik: 'I–III dalgalar arası sürenin uzaması posterior fossa patolojilerini (ör. akustik nörinom) düşündürür. OAE ve koklear mikrofonik varken ABR’de V. dalga yoksa ya da morfoloji bozuksa işitsel nöropati spektrum bozukluğu düşünülür.' },
    { id: 'cn', label: 'Koklear çekirdek', latin: 'Nucleus cochlearis', abr: 'Dalga III',
      yer: 'Kaudal ponsun lateroposteriorunda. Dorsal ve ventral bölümleri vardır; ventral bölüm anteroventral (AVCN) ve posteroventral (PVCN) olarak ikiye ayrılır.',
      islev: 'Periferik işitme sisteminin sonu, santral işitme sisteminin başlangıcıdır. Her iki taraftadır ve aynı taraftaki kulaktan bilgi alır. Tonotopik düzenlidir.',
      klinik: 'ABR’nin III. dalgası koklear çekirdekten kaynaklanır.' },
    { id: 'striya', label: 'Akustik striyalar', bolge: 'Beyin sapı', latin: 'Striae acusticae', abr: 'Ayrı bir dalga karşılığı yok',
      yer: 'Koklear çekirdekten çıkıp beyin sapında karşı tarafa geçen lif demetleri: dorsal, ara ve ventral striya (trapezoid cisim).',
      islev: 'Koklear çekirdekten çıkan liflerin çoğu beyin sapında çaprazlaşarak karşı taraftaki süperior olivar komplekse, az bir kısmı aynı taraftaki süperior olivar komplekse gider.',
      klinik: 'Bu çaprazlaşma nedeniyle koklear çekirdekten sonraki düzeyler iki kulaktan da bilgi alır.' },
    { id: 'soc', label: 'Süperior olivar kompleks', latin: 'Complexus olivaris superior', abr: 'Dalga IV',
      yer: 'Ponsun kaudal bölümü. Medial ve lateral süperior olive çekirdekleri, trapezoid cismin çekirdekleri ve periolivar çekirdeklerden oluşur.',
      islev: 'İki kulaktan gelen bilginin birleştirildiği ilk çekirdek topluluğudur. Sesin yerini belirlemek için iki kulak ipuçlarını kodlar; medial çekirdek iki kulaktaki sinyallerin faz farkını ayırt eder. Lateral lemniskus ve inferior kolikulusa lif gönderir.',
      klinik: 'Akustik refleks arkının bir parçasıdır.' },
    { id: 'll', label: 'Lateral lemniskus', latin: 'Lemniscus lateralis', abr: 'Dalga V (pozitif kısmı)',
      yer: 'Orta beynin kaudal kısmında. Ventral, ara ve dorsal olmak üzere üç çekirdeği vardır.',
      islev: 'Süperior olivar kompleks ile inferior kolikulus arasındaki bağlantıyı sağlar. Alçak frekanslar dorsal, yüksek frekanslar ventral çekirdeğe gider.',
      klinik: 'ABR’nin V. dalgasının pozitif kısmı lateral lemniskustan kaynaklanır.' },
    { id: 'ic', label: 'İnferior kolikulus', latin: 'Colliculus inferior', abr: 'Dalga V (negatif kısmı); VI ve VII',
      yer: 'Orta beyin (mezensefalon), iki taraflı. Merkezi, eksternal ve perisantral çekirdeklerden oluşur.',
      islev: 'Çıkan yolda zorunlu bir sinaps istasyonudur: lateral lemniskustan gelen liflerin neredeyse tamamı burada sonlanır. Alt beyin sapından gelen bilgiyi medial genikulat cisme ve işitme korteksine gönderir.',
      klinik: 'Eşik tayini için en önemli ABR yanıtı olan V. dalga bu bölge ve lateral lemniskusla ilişkilidir.' },
    { id: 'mgb', label: 'Medial genikulat cisim', latin: 'Corpus geniculatum mediale', abr: 'Orta latans yanıtlar (MLR, 10–100 ms)',
      yer: 'Talamus. Ventral, medial ve dorsal olmak üzere üç bölümü vardır.',
      islev: 'İnferior kolikulus ile işitme korteksi arasında bir ara istasyondur; korteksten inen lifleri de alır. Ventral bölüm primer işitme alanına, medial bölüm temporal lobun diğer bölgelerine, dorsal bölüm asosiyasyon alanlarına bilgi gönderir.',
      klinik: 'Orta latans yanıtlar (MLR) talamus ve işitme korteksini değerlendirir.' },
    { id: 'cortex', label: 'İşitsel korteks', latin: 'Cortex auditivus', abr: 'Geç latans / kortikal yanıtlar (LLR, CAEP)',
      yer: 'Temporal lobun üst bölümü, Heschl girusu. Primer işitme alanı Brodmann 41 (A1), sekonder işitme alanı Brodmann 42 (A2). İki hemisferde de bulunur.',
      islev: 'Medial genikulat cisimden gelen aksonların çoğu primer alana gider. Primer alan, sekonder işitme korteksine ve diğer asosiyasyon alanlarına bağlantı gönderir.',
      klinik: 'Santral işitme sistemi tutulumunda saf ses eşikleri çoğu zaman normal çıkabilir; odyogram santral işlemleme hakkında bilgi vermez. Beyin sapının üstündeki kortikal hasarda akustik refleks genellikle etkilenmez.' }
  ];
  // Beyin bölgesi etiketleri (kutuda adın altında). MGB talamusa aittir.
  var BOLGE = { koklea: 'İç kulak', n8: 'İç kulak yolu', cn: 'Pons (kaudal)', soc: 'Pons (kaudal)', ll: 'Orta beyin (kaudal)',
    ic: 'Orta beyin', mgb: 'Talamus', cortex: 'Temporal lob' };
  var YOLAK_ALAN = [{ f: 'label', ad: 'Ad' }, { f: 'bolge', ad: 'Beyin bölgesi' }, { f: 'latin', ad: 'Latince' },
    { f: 'abr', ad: 'ABR karşılığı' }, { f: 'yer', ad: 'Konum', cok: true }, { f: 'islev', ad: 'İşlev', cok: true }, { f: 'klinik', ad: 'Klinik not', cok: true }];
  NODES.forEach(function (n, i) {
    n.y = 570 - i * 65; if (!n.bolge) n.bolge = BOLGE[n.id];
    editable(n, YOLAK_ALAN.map(function (x) { return x.f; }));
  });
  var XL = 45, XR = 315, CX = 180, sel = 'soc';
  var svg = $('pathway'), NS = 'http://www.w3.org/2000/svg';
  function se(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  var byId = {}; NODES.forEach(function (n) { byId[n.id] = n; });
  function straight(a, b) {
    se('line', { x1: XL, y1: byId[a].y, x2: XL, y2: byId[b].y, 'class': 'lnk r' }, svg);
    se('line', { x1: XR, y1: byId[a].y, x2: XR, y2: byId[b].y, 'class': 'lnk l' }, svg);
  }
  // Karşıya geçişler (kesik gri): her biri iki yönde çizilir.
  function cross(a, b) {
    se('line', { x1: XL, y1: byId[a].y, x2: XR, y2: byId[b].y, 'class': 'lnk x' }, svg);
    se('line', { x1: XR, y1: byId[a].y, x2: XL, y2: byId[b].y, 'class': 'lnk x' }, svg);
  }
  cross('cn', 'soc');  // ventral striya (trapezoid cisim) → karşı SOC
  cross('cn', 'll');   // dorsal ve ara striya → karşı lateral lemniskus
  cross('soc', 'll');  // SOC → karşı lateral lemniskus
  straight('koklea', 'n8'); straight('n8', 'cn'); straight('cn', 'striya'); straight('striya', 'soc');
  straight('soc', 'll'); straight('ll', 'ic'); straight('ic', 'mgb'); straight('mgb', 'cortex');
  se('text', { x: XL, y: 14, 'class': 'side-label', 'text-anchor': 'middle' }, svg).textContent = 'SAĞ';
  se('text', { x: XR, y: 14, 'class': 'side-label', 'text-anchor': 'middle' }, svg).textContent = 'SOL';
  var groups = {};
  NODES.forEach(function (n, i) {
    var g = se('g', { 'class': 'node', tabindex: '0', role: 'button', 'aria-label': n.label + ', basamak ' + (i + 1) + '/' + NODES.length }, svg);
    se('circle', { cx: XL, cy: n.y, r: 14, 'class': 'c r' }, g);
    se('circle', { cx: XR, cy: n.y, r: 14, 'class': 'c l' }, g);
    se('rect', { x: CX - 88, y: n.y - 22, width: 176, height: 44, rx: 8, 'class': 'pill' }, g);
    n._t = se('text', { x: CX, y: n.y - 7 }, g); n._t.textContent = n.label;
    n._r = se('text', { x: CX, y: n.y + 10, 'class': 'reg' }, g); n._r.textContent = n.bolge;
    n._g = g;
    g.addEventListener('click', function () { select(n.id); });
    g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(n.id); } });
    groups[n.id] = g;
  });
  var detail = $('detail');
  function dlRow(label, text) { return h('div', null, [h('dt', { text: label }), h('dd', { text: text })]); }
  function select(id) {
    sel = id;
    var idx = NODES.findIndex(function (n) { return n.id === id; });
    var n = NODES[idx];
    NODES.forEach(function (m) { groups[m.id].classList.toggle('sel', m.id === id); });
    var prev = h('button', { 'class': 'btn', type: 'button', text: '← Aşağı' });
    var next = h('button', { 'class': 'btn', type: 'button', text: 'Yukarı →' });
    if (idx === 0) prev.disabled = true;
    if (idx === NODES.length - 1) next.disabled = true;
    prev.addEventListener('click', function () { select(NODES[idx - 1].id); });
    next.addEventListener('click', function () { select(NODES[idx + 1].id); });
    var key = 'yolak.' + n.id;
    fill(detail, [
      h('div', { 'class': 'card-head' }, [h('h2', { text: n.label }), h('span', { 'class': 'latin', text: n.latin })]),
      h('span', { 'class': 'badge', text: 'ABR: ' + n.abr }),
      h('dl', null, [dlRow('Konum', n.yer), dlRow('İşlev', n.islev), dlRow('Klinik not', n.klinik)]),
      h('div', { 'class': 'stepper' }, [prev, h('span', { 'class': 'pos', text: 'Basamak ' + (idx + 1) + ' / ' + NODES.length }), next]),
      adminPart(key, n, YOLAK_ALAN, 'Bu basamağı düzenle')
    ]);
  }
  function refreshPathway() {
    NODES.forEach(function (n, i) {
      applyOv('yolak.' + n.id, n);
      n._t.textContent = n.label; n._r.textContent = n.bolge;
      n._g.setAttribute('aria-label', n.label + ', basamak ' + (i + 1) + '/' + NODES.length);
    });
    select(sel);
  }
  select(sel);

  /* ---------- reflex arc diagram ----------
     Simetrik şema: sol yarı SAĞ kulak, sağ yarı SOL kulak (ayna).
     Renk uyarılan kulağı gösterir (sağ kırmızı, sol mavi). Düz çizgi kontralateral, noktalı çizgi ipsilateral yol.
     Bu çizgi dili yalnızca refleks şemasına özgüdür (proje sahibinin kararı, 2026-11-09). */
  /* Akustik refleks arkı (2026-11-22 denetimi). Kaynaklar: İşitme ve Denge Sistemleri-2, 4. ders (sl. 28–34: ipsilateral ve
     kontralateral yolak); Elektrofizyolojik Testler, Akustik refleksler (sl. 2–4, 17–19, 21); Enstrümantasyon, Akustik
     İmmitansmetre (sl. 45–47, 49, 60); Davranışsal Testler 04.12.2023 (sl. 15, Metz); Jerger ve Jerger (1977) refleks örüntüleri. */
  var RNODES = [
    { id: 'dis', col: 'aff', y: 470, label: ['Dış kulak'], kol: 'Afferent kol', title: 'Dış kulak', latin: 'Auris externa',
      yer: 'Kulak kepçesi ve dış kulak yolu. Uyaran ve ölçüm probu dış kulak yoluna yerleştirilir.',
      islev: 'Uyaranı kulak zarına iletir. İpsilateral ölçümde uyaran ve kayıt aynı kulaktan, kontralateral ölçümde uyaran bir kulaktan verilip kayıt karşı kulaktaki probla alınır.',
      klinik: 'Refleksin gözlenmesi için dış kulak yolunda ve orta kulakta patoloji olmamalıdır. Prob yerleştirildikten sonra önce timpanometri yapılır; prob düşerse ya da hasta hareket ederse test timpanometriyle yeniden başlar.' },
    { id: 'orta', col: 'aff', y: 390, label: ['Orta kulak'], kol: 'İletim ve efektör', title: 'Orta kulak ve stapedius kası', latin: 'Auris media, m. stapedius',
      yer: 'Kulak zarı, kemikçik zinciri ve stapes boynuna tutunan stapedius kası.',
      islev: 'Afferent kolda sesi kokleaya iletir. Refleksin sonunda stapedius kası kasılır, stapesi oval pencereden uzaklaştırır ve kemikçik zinciri gerilir; orta kulağın sertliği artar, admitansı azalır. Test bu değişimi prob kulağında ölçer. Refleks uyaran hangi kulaktan verilirse verilsin iki kulakta birden oluşur.',
      klinik: 'Uyaran kulağındaki iletim kaybı kokleaya ulaşan sesi azaltır; refleks yüksek eşikte çıkabilir ya da alınamayabilir. Prob kulağında orta kulak patolojisi (efüzyon, otoskleroz vb.) varsa kas kasılsa bile admitans değişimi algılanamaz ve o kulakta refleks alınamaz.' },
    { id: 'koklea', col: 'aff', y: 310, label: ['Koklea'], kol: 'Afferent kol', title: 'Koklea', latin: 'Cochlea',
      yer: 'İç kulak; uyarılan kulak.',
      islev: 'Yeterince şiddetli ses (işitme eşiğinin yaklaşık 70–90 dB üzerinde) kokleada işlenir ve refleksin duyusal kolunu başlatır.',
      klinik: 'İşitme eşiği ile refleks eşiği arasındaki fark 50–55 dB’nin altındaysa (Metz rekruitmenti) koklear patoloji düşünülür. Refleksin gözlenmesi için yeterli işitme eşiği gerekir; ağır kayıplarda refleks alınamayabilir.' },
    { id: 'n8', col: 'aff', y: 230, label: ['8. sinir'], kol: 'Afferent kol', title: '8. sinir (koklear dal)', latin: 'N. cochlearis',
      yer: 'Spiral gangliyondan çıkar, iç kulak yolundan geçerek beyin sapına girer.',
      islev: 'Uyaran bilgisini ponstaki aynı taraf ventral koklear çekirdeğe taşır.',
      klinik: '8. sinir veya retrokoklear lezyonda uyaran bu kulaktan verildiğinde ipsilateral ve kontralateral refleksler alınamayabilir ya da yüksek eşikte çıkabilir; refleks decay (erime) pozitif olabilir.' },
    { id: 'kn', col: 'aff', y: 150, label: ['Koklear', 'nükleus'], kol: 'Beyin sapı', title: 'Koklear nükleus (ventral)', latin: 'Nucleus cochlearis ventralis',
      yer: 'Pons.',
      islev: 'Refleksin ilk sinaps yeri. Uyaran burada işlenir ve aynı taraftaki süperior olivar komplekse gider.',
      klinik: 'Refleksin gözlenmesi için beyin sapında orta hatta lezyon olmamalıdır. İpsilateral ve kontralateral bulguların karşılaştırılması lezyonun yeri için ipucu verir.' },
    { id: 'soc', col: 'soc', y: 60, label: ['Süperior olivar', 'kompleks'], kol: 'Beyin sapı', title: 'Süperior olivar kompleks', latin: 'Complexus olivaris superior',
      yer: 'Ponsun kaudal bölümü.',
      islev: 'Sağ ve sol süperior olivar kompleks arasında çapraz bağlantılar vardır; uyarının bir kısmı karşı tarafa geçer (kontralateral yol). Süperior olivar kompleks nöronları fasiyal sinirin motor çekirdeğiyle sinaps yapar. Böylece arkta dört yol oluşur: iki ipsilateral, iki kontralateral.',
      klinik: 'Kontralateral refleks çapraz yoldaki patolojilere ipsilateral refleksten daha duyarlıdır; yalnızca ipsilateral bakılırsa retrokoklear patolojiler gözden kaçabilir. Yorum tüm refleks bulgularıyla birlikte yapılır.' },
    { id: 'n7', col: 'eff', y: 230, label: ['7. sinir'], kol: 'Efferent kol', title: '7. sinir (stapedius dalı)', latin: 'N. facialis, n. stapedius',
      yer: 'Stapedius kası fasiyal sinir (VII. kafa çifti) tarafından uyarılır.',
      islev: 'Süperior olivar kompleksten gelen sinyal fasiyal sinirin motor çekirdeğine ulaşır. Motor komut 7. sinirin dalıyla orta kulaktaki stapedius kasına taşınır.',
      klinik: 'Stapedius dalının proksimalinde fasiyal sinir lezyonu varsa (örneğin Bell paralizisi veya temporal kemik patolojisi), prob lezyonlu kulaktayken uyaran hangi kulaktan verilirse verilsin refleks alınamaz. Refleksin gözlenmesi için fasiyal sinirin sağlam olması gerekir.' }
  ];
  var RCOL = { aff: { x: 58, w: 100 }, soc: { x: 100, w: 120 }, eff: { x: 146, w: 56 } };
  var rsvg = $('reflex'), rsel = 'soc', rgroups = {};
  function mx(x, s) { return s === 'r' ? x : 360 - x; }  // sol kulak tarafı aynalanır
  var defs = se('defs', {}, rsvg);
  ['r', 'l'].forEach(function (s) {
    var m = se('marker', { id: 'ah-' + s, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '3.4', markerHeight: '3.4', orient: 'auto' }, defs);
    se('path', { d: 'M0,0 L10,5 L0,10 z', 'class': 'ah ' + s }, m);
  });
  // Çizgi: s = renk ('r' sağ uyaran, 'l' sol uyaran), ip = noktalı (ipsilateral). pts koordinatları sol yarıya göre, side ile aynalanır.
  function rpath(side, pts, s, ip) {
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + mx(p[0], side) + ',' + p[1]; }).join(' ');
    se('path', { d: d, 'class': 'lnk ' + s + (ip ? ' ip' : ''), 'marker-end': 'url(#ah-' + s + ')' }, rsvg);
  }
  var aff = RNODES.filter(function (n) { return n.col === 'aff'; });  // alttan üste
  ['r', 'l'].forEach(function (side) {
    var own = side, other = side === 'r' ? 'l' : 'r';
    // Afferent kol: her basamak arası iki çizgi (düz = kontralateral, noktalı = ipsilateral), uyarılan kulağın renginde.
    for (var i = 0; i < aff.length; i++) {
      var y1 = aff[i].y - 22, y2 = i + 1 < aff.length ? aff[i + 1].y + 22 : 60 + 22;
      rpath(side, [[52, y1], [52, y2 + 2]], own, false);
      rpath(side, [[64, y1], [64, y2 + 2]], own, true);
    }
    // Efferent kol: SOC → 7. sinir → orta kulak. İç çizgi bu kulağın ipsilateral yolu, dış çizgi karşı kulağın kontralateral yolu.
    rpath(side, [[145, 82], [145, 208 + 2]], own, true);
    rpath(side, [[155, 82], [155, 208 + 2]], other, false);
    rpath(side, [[145, 252], [145, 385], [108 + 2, 385]], own, true);
    rpath(side, [[155, 252], [155, 395], [108 + 2, 395]], other, false);
  });
  // Karşıya geçiş: sağ SOC → sol SOC (kırmızı), sol SOC → sağ SOC (mavi).
  rpath('r', [[160, 52], [200 + 2, 52]], 'r', false);
  rpath('r', [[200, 68], [160 - 2, 68]], 'l', false);
  se('text', { x: 58, y: 16, 'class': 'side-label', 'text-anchor': 'middle' }, rsvg).textContent = 'SAĞ';
  se('text', { x: 302, y: 16, 'class': 'side-label', 'text-anchor': 'middle' }, rsvg).textContent = 'SOL';
  var REFLEKS_ALAN = [{ f: 'title', ad: 'Başlık' }, { f: 'label', ad: 'Şemadaki ad (en çok 2 satır)', cok: true }, { f: 'latin', ad: 'Latince' },
    { f: 'kol', ad: 'Rozet' }, { f: 'yer', ad: 'Konum', cok: true }, { f: 'islev', ad: 'İşlev', cok: true }, { f: 'klinik', ad: 'Klinik not', cok: true }];
  function rlabel(t, lines, x, y, max) {   // max: en çok satır (varsayılan 2; işitsel hafıza kutularında 3)
    t.replaceChildren();
    lines = lines.slice(0, max || 2);
    if (lines.length === 1) { t.textContent = lines[0]; return; }
    var ara = lines.length > 2 ? 14 : 16;
    lines.forEach(function (l, i) { se('tspan', { x: x, y: y + (i - (lines.length - 1) / 2) * ara }, t).textContent = l; });
  }
  RNODES.forEach(function (n, idx) {
    editable(n, REFLEKS_ALAN.map(function (x) { return x.f; }));
    var g = se('g', { 'class': 'node', tabindex: '0', role: 'button', 'aria-label': n.title + ', basamak ' + (idx + 1) + '/' + RNODES.length }, rsvg);
    n._ts = [];
    ['r', 'l'].forEach(function (side) {
      var c = RCOL[n.col], x = mx(c.x, side), y = n.y;
      se('rect', { x: x - c.w / 2, y: y - 22, width: c.w, height: 44, rx: 8, 'class': 'pill' }, g);
      var t = se('text', { x: x, y: y }, g);
      rlabel(t, n.label, x, y);
      n._ts.push({ t: t, x: x, y: y });
    });
    n._g = g;
    g.addEventListener('click', function () { rselect(n.id); });
    g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); rselect(n.id); } });
    rgroups[n.id] = g;
  });
  var rdetail = $('detail-r');
  function rselect(id) {
    rsel = id;
    var idx = RNODES.findIndex(function (n) { return n.id === id; });
    var n = RNODES[idx];
    RNODES.forEach(function (m) { rgroups[m.id].classList.toggle('sel', m.id === id); });
    var prev = h('button', { 'class': 'btn', type: 'button', text: '← Önceki' });
    var next = h('button', { 'class': 'btn', type: 'button', text: 'Sonraki →' });
    if (idx === 0) prev.disabled = true;
    if (idx === RNODES.length - 1) next.disabled = true;
    prev.addEventListener('click', function () { rselect(RNODES[idx - 1].id); });
    next.addEventListener('click', function () { rselect(RNODES[idx + 1].id); });
    var key = 'refleks.' + n.id;
    fill(rdetail, [
      h('div', { 'class': 'card-head' }, [h('h2', { text: n.title }), h('span', { 'class': 'latin', text: n.latin })]),
      h('span', { 'class': 'badge', text: n.kol }),
      h('dl', null, [dlRow('Konum', n.yer), dlRow('İşlev', n.islev), dlRow('Klinik not', n.klinik)]),
      h('div', { 'class': 'stepper' }, [prev, h('span', { 'class': 'pos', text: 'Basamak ' + (idx + 1) + ' / ' + RNODES.length }), next]),
      adminPart(key, n, REFLEKS_ALAN, 'Bu basamağı düzenle')
    ]);
  }
  function refreshReflex() {
    RNODES.forEach(function (n, i) {
      applyOv('refleks.' + n.id, n);
      n._ts.forEach(function (o) { rlabel(o.t, n.label, o.x, o.y); });
      n._g.setAttribute('aria-label', n.title + ', basamak ' + (i + 1) + '/' + RNODES.length);
    });
    rselect(rsel);
  }
  rselect(rsel);

  /* ---------- yenidoğan işitme taraması: iki akış şeması ----------
     T.C. Sağlık Bakanlığı tarama ABR protokolü akış şemalarına bakılarak sadeleştirilip yeniden çizildi (logo ve slayt kullanılmadı).
     Klinik metinler taslaktır; proje sahibi doğrular ve uygulamadan düzeltir (icerik/tarama.<id>).
     ad: şemadaki kısa ad (satırlar), baslik: kartın başlığı. Ortak kutular (Geçti, Kaldı, sonuçlar) iki şemada aynı kaydı kullanır.
     Renk dili: yeşil = geçti/sağlam, turuncu = kaldı/referans merkeze sevk, gri = risk nedeniyle sevk. Renk yanında her kutuda yazı da var. */
  /* Yenidoğan taraması (2026-11-22 denetimi). Kaynaklar: proje sahibinin Sağlık Bakanlığı tarama ABR slaytları (ham-gorseller/yenidogan-tarama;
     zamanlar ve akış); İşitme Taramaları dersi, 4.–5. ders (sl. 33, 35: geçti için iki kulakta da geçti, ikinci tarama en az 1 hafta sonra
     15 gün içinde, kalanlar referans merkeze) ve 6. ders (sl. 7–16: JCIH 2007 risk faktörleri). */
  var TNODES = {
    deg: { ad: ['Yenidoğanın değerlendirilmesi'], baslik: 'Yenidoğanın değerlendirilmesi', zaman: '',
      aciklama: 'Bebek, işitme kaybı için risk faktörü taşıyıp taşımamasına göre "Risk yok" ya da "Risk var" yoluna ayrılır.',
      not: 'JCIH 2007 risk faktörleri: bakımverenin işitme ya da konuşma-dil gelişimiyle ilgili endişesi; ailede kalıcı çocukluk çağı işitme kaybı; 5 günden uzun yenidoğan yoğun bakım ya da süresinden bağımsız ECMO, yardımcı ventilasyon, ototoksik ilaç veya loop diüretik kullanımı, kan değişimi gerektiren hiperbilirubinemi; CMV, herpes, rubella, sifiliz, toksoplazmoz gibi intrauterin enfeksiyonlar; kulak kepçesi, kulak kanalı ve temporal kemik anomalilerini de kapsayan kraniofasiyal anomaliler; işitme kaybıyla ilişkili sendrom bulguları (ör. saçta beyaz perçem); geç başlangıçlı ya da ilerleyici kayıpla ilişkili sendromlar (nörofibromatozis, Usher, Waardenburg, Alport, Pendred, Jervell ve Lange-Nielsen vb.); nörodejeneratif bozukluklar ve duyusal-motor nöropatiler; menenjit gibi doğum sonrası enfeksiyonlar; kafa travması ve temporal kemik kırığı; kemoterapi. Kaynak: İşitme Taramaları dersi, 6. ders (sl. 7–13).' },
    riskyok: { ad: ['Risk yok'], baslik: 'Risk yok', zaman: '',
      aciklama: 'İşitme kaybı için risk faktörü olmayan bebek. Tarama ABR en çok üç kez yapılır; herhangi birinde geçerse sonuç "Sağlam"dır. Üçünde de kalırsa referans merkeze sevk edilir.', not: '' },
    riskvar: { ad: ['Risk var'], baslik: 'Risk var', zaman: '',
      aciklama: 'İşitme kaybı için risk faktörü olan bebek. Tarama ABR en çok üç kez yapılır; geçerse sonuç "Sağlam / risk nedeniyle sevk"tir. Üçünde de kalırsa referans merkeze sevk edilir.', not: '' },
    a1: { ad: ['1. tarama ABR'], baslik: '1. tarama ABR', zaman: 'Doğumdan sonraki ilk 72 saat içinde, taburcu olmadan.',
      aciklama: 'Geçerse: risk yoksa sağlam, risk varsa sağlam / risk nedeniyle sevk. Kalırsa 2. tarama ABR yapılır.', not: '' },
    a2: { ad: ['2. tarama ABR'], baslik: '2. tarama ABR', zaman: 'Doğumdan sonraki 7–15 gün içinde.',
      aciklama: 'Geçerse: risk yoksa sağlam, risk varsa sağlam / risk nedeniyle sevk. Kalırsa 3. tarama ABR yapılır.', not: '' },
    a3: { ad: ['3. tarama ABR'], baslik: '3. tarama ABR', zaman: 'Doğumdan sonraki 15–30 gün içinde (30. günü geçmemeli).',
      aciklama: 'Geçerse: risk yoksa sağlam, risk varsa sağlam / risk nedeniyle sevk. Kalırsa referans merkeze sevk edilir.', not: '' },
    gecti: { ad: ['Geçti'], baslik: 'Geçti', zaman: '',
      aciklama: 'Tarama ABR geçildi (geçti sayılması için iki kulakta da geçti gerekir; en az bir kulakta kaldı, taramadan kaldı demektir). Bebek bir sonraki taramaya gitmez; sonuç kutusuna yönlenir (risk yoksa sağlam, risk varsa ya da yoğun bakım bebeğiyse sağlam / risk nedeniyle sevk).', not: '' },
    kaldi: { ad: ['Kaldı'], baslik: 'Kaldı', zaman: '',
      aciklama: 'Tarama ABR geçilemedi. Bebek bir sonraki tarama ABR’ye yönlenir; son taramada da kalırsa referans merkeze sevk edilir.', not: '' },
    saglam: { ad: ['Sağlam'], baslik: 'Sağlam', zaman: '',
      aciklama: 'Risk faktörü olmayan ve tarama ABR’lerden birini geçen bebek.', not: '' },
    risksevk: { ad: ['Sağlam / risk', 'nedeniyle sevk'], baslik: 'Sağlam / risk nedeniyle sevk', zaman: '',
      aciklama: 'Taramayı geçen ama risk faktörü taşıyan (ya da 5 günden fazla yoğun bakımda kalan) bebek. Tarama sonucu sağlamdır; risk nedeniyle sevk edilir.', not: '' },
    referans: { ad: ['Referans', 'merkeze sevk'], baslik: 'Referans merkeze sevk', zaman: '',
      aciklama: 'Son tarama ABR’de de kalan bebek ileri değerlendirme için referans merkeze sevk edilir.', not: '' },
    degb: { ad: ['Yenidoğanın değerlendirilmesi'], baslik: 'Yenidoğanın değerlendirilmesi (yoğun bakım)', zaman: '',
      aciklama: '5 günden fazla yoğun bakımda kalan bebekler, yoğun bakımda kalma süresine göre üç gruba ayrılır.', not: '' },
    yb1: { ad: ['5–30 gün yoğun bakım'], baslik: '5 günden fazla, 30 günden az yoğun bakımda kalma', zaman: '',
      aciklama: 'Tarama ABR en çok iki kez yapılır. Geçerse sağlam / risk nedeniyle sevk; ikisinde de kalırsa referans merkeze sevk.', not: '' },
    yb2: { ad: ['30–90 gün yoğun bakım'], baslik: '30 günden fazla, 90 günden az yoğun bakımda kalma', zaman: '',
      aciklama: 'Tarama ABR bir kez yapılır. Geçerse sağlam / risk nedeniyle sevk; kalırsa referans merkeze sevk.', not: '' },
    yb3: { ad: ['90 günden fazla yoğun bakım'], baslik: '90 günden fazla yoğun bakımda kalma', zaman: '',
      aciklama: 'Tarama ABR bir kez yapılır. Geçerse sağlam / risk nedeniyle sevk; kalırsa referans merkeze sevk.', not: '' },
    b1: { ad: ['1. tarama ABR'], baslik: '1. tarama ABR (yoğun bakım, 5–30 gün)', zaman: 'Ayrıntılar tarama ABR protokolü belgesinde.',
      aciklama: 'Geçerse sağlam / risk nedeniyle sevk. Kalırsa 2. tarama ABR yapılır.', not: '' },
    b2: { ad: ['2. tarama ABR'], baslik: '2. tarama ABR (yoğun bakım, 5–30 gün)', zaman: 'Ayrıntılar tarama ABR protokolü belgesinde.',
      aciklama: 'Geçerse sağlam / risk nedeniyle sevk. Kalırsa referans merkeze sevk.', not: '' },
    bt: { ad: ['Tarama ABR'], baslik: 'Tarama ABR (30 günden uzun yoğun bakım)', zaman: 'Ayrıntılar tarama ABR protokolü belgesinde.',
      aciklama: 'Tek tarama ABR. Geçerse sağlam / risk nedeniyle sevk; kalırsa referans merkeze sevk.', not: '' }
  };
  var TARAMA_ALAN = [{ f: 'ad', ad: 'Şemadaki ad (en çok 2 satır)', cok: true }, { f: 'baslik', ad: 'Kart başlığı' }, { f: 'zaman', ad: 'Ne zaman' },
    { f: 'aciklama', ad: 'Açıklama', cok: true }, { f: 'not', ad: 'Not', cok: true }];
  Object.keys(TNODES).forEach(function (id) { var n = TNODES[id]; n.id = id; n.key = 'tarama.' + id; n._kutular = []; editable(n, TARAMA_ALAN.map(function (x) { return x.f; })); });

  // Şema tanımı: kutular [id, cx, cy, genişlik, yükseklik, tür] ve oklar (nokta listeleri; son noktada ok başı olup olmadığı).
  function T(id, cx, cy, w, hh, tur) { return { id: id, cx: cx, cy: cy, w: w, h: hh, tur: tur }; }
  // dugum/alan/zamanAd verilmezse yenidoğan taraması (TNODES) varsayılır; işitsel hafıza kendi listesini verir.
  function sema(svgId, ad, kutular, cizgiler, sira, ilk, detayId, dugum, alan, zamanAd) {
    var s = $(svgId), o = { svg: s, kutular: kutular, sira: sira, sec: ilk, detay: $(detayId), dugum: dugum || TNODES, alan: alan || TARAMA_ALAN, zamanAd: zamanAd || 'Ne zaman: ' };
    var defs = se('defs', {}, s);
    var m = se('marker', { id: 'ah-' + ad, viewBox: '0 0 10 10', refX: '9', refY: '5', markerWidth: '6', markerHeight: '6', orient: 'auto' }, defs);
    se('path', { d: 'M0,0 L10,5 L0,10 z', 'class': 'ah akis' }, m);
    cizgiler.forEach(function (c) {
      var d = c.p.map(function (p, i) { return (i ? 'L' : 'M') + p[0] + ',' + p[1]; }).join(' ');
      var a = { d: d, 'class': 'lnk akis' }; if (c.ok) a['marker-end'] = 'url(#ah-' + ad + ')';
      se('path', a, s);
    });
    kutular.forEach(function (k) {
      var n = o.dugum[k.id]; k.n = n;
      var g = se('g', { 'class': 'node', tabindex: '0', role: 'button' }, s);
      se('rect', { x: k.cx - k.w / 2, y: k.cy - k.h / 2, width: k.w, height: k.h, rx: k.tur === 'gecti' || k.tur === 'kaldi' || k.tur === 'surec' ? k.h / 2 : 8, 'class': 'pill t-' + k.tur }, g);
      k.t = se('text', { x: k.cx, y: k.cy }, g);
      k.g = g; n._kutular.push(k);
      g.addEventListener('click', function () { tsec(o, k.id); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tsec(o, k.id); } });
    });
    return o;
  }
  function tyaz(k) {
    var n = k.n;
    rlabel(k.t, Array.isArray(n.ad) ? n.ad : [String(n.ad)], k.cx, k.cy, k.max);
    k.g.setAttribute('aria-label', (Array.isArray(n.ad) ? n.ad.join(' ') : n.ad) + ': ayrıntı');
  }
  function tsec(o, id) {
    o.sec = id;
    var idx = o.sira.indexOf(id), n = o.dugum[id];
    o.kutular.forEach(function (k) { k.g.classList.toggle('sel', k.id === id); });
    var prev = h('button', { 'class': 'btn', type: 'button', text: '← Önceki' });
    var next = h('button', { 'class': 'btn', type: 'button', text: 'Sonraki →' });
    if (idx <= 0) prev.disabled = true;
    if (idx === o.sira.length - 1) next.disabled = true;
    prev.addEventListener('click', function () { tsec(o, o.sira[idx - 1]); });
    next.addEventListener('click', function () { tsec(o, o.sira[idx + 1]); });
    fill(o.detay, [
      h('div', { 'class': 'card-head' }, [h('h2', { text: n.baslik })]),
      n.zaman ? h('span', { 'class': 'badge', text: o.zamanAd + n.zaman }) : null,
      h('dl', null, [n.aciklama ? dlRow('Açıklama', n.aciklama) : null, n.not ? dlRow('Not', n.not) : null].filter(Boolean)),
      h('div', { 'class': 'stepper' }, [prev, h('span', { 'class': 'pos', text: (idx + 1) + ' / ' + o.sira.length }), next]),
      adminPart(n.key, n, o.alan, 'Bu kutuyu düzenle')
    ]);
  }

  // Şema A: tarama ABR protokolü (risk yok / risk var). Sol sütun risk yok, sağ sütun risk var.
  var TA_K = [T('deg', 180, 26, 230, 34, 'baslik'), T('riskyok', 95, 84, 120, 32, 'grup'), T('riskvar', 265, 84, 120, 32, 'grup')];
  var TA_C = [{ p: [[180, 43], [180, 56]] }, { p: [[95, 56], [265, 56]] }, { p: [[95, 56], [95, 67]], ok: 1 }, { p: [[265, 56], [265, 67]], ok: 1 }];
  [['L', 95, 50, 140, 10], ['R', 265, 310, 220, 350]].forEach(function (c) {
    var cx = c[1], gx = c[2], kx = c[3], ray = c[4], kenar = gx < cx ? gx - 31 : gx + 31;
    TA_C.push({ p: [[cx, 100], [cx, 123]], ok: 1 });
    ['a1', 'a2', 'a3'].forEach(function (id, i) {
      var y = 140 + i * 98;
      TA_K.push(T(id, cx, y, 150, 32, 'test'), T('gecti', gx, y + 48, 62, 28, 'gecti'), T('kaldi', kx, y + 48, 62, 28, 'kaldi'));
      TA_C.push({ p: [[cx, y + 16], [cx, y + 24], [gx, y + 24], [gx, y + 33]], ok: 1 }, { p: [[cx, y + 24], [kx, y + 24], [kx, y + 33]], ok: 1 });
      TA_C.push({ p: [[kenar, y + 48], [ray, y + 48]] });                                   // Geçti → kenardaki ray
      if (i < 2) TA_C.push({ p: [[kx, y + 62], [kx, y + 81]], ok: 1 });                    // Kaldı → sonraki tarama
      else TA_C.push({ p: [[kx, y + 62], [kx, 421]], ok: 1 });                             // son Kaldı → referans merkeze sevk
    });
    TA_C.push({ p: [[ray, 188], [ray, 421]], ok: 1 });                                     // ray → sonuç
  });
  TA_K.push(T('saglam', 62, 450, 112, 56, 'saglam'), T('referans', 180, 450, 112, 56, 'ref'), T('risksevk', 298, 450, 112, 56, 'sevk'));
  var TA = sema('tarama-a', 'ta', TA_K, TA_C, ['deg', 'riskyok', 'riskvar', 'a1', 'a2', 'a3', 'gecti', 'kaldi', 'saglam', 'risksevk', 'referans'], 'a1', 'detail-ta');

  // Şema B: 5 günden fazla yoğun bakım. Üç grup alt alta; soldaki omurga değerlendirmeden gruplara iner.
  var TB_K = [T('degb', 180, 26, 230, 34, 'baslik')];
  var TB_C = [{ p: [[180, 43], [180, 54], [14, 54], [14, 654]] }];
  function seritTek(H, grup) {   // grup başlığı → tek tarama ABR → geçti / kaldı → sonuç
    TB_K.push(T(grup, 184, H, 312, 34, 'grup'), T('bt', 184, H + 52, 150, 32, 'test'), T('gecti', 124, H + 98, 62, 28, 'gecti'), T('kaldi', 244, H + 98, 62, 28, 'kaldi'),
      T('risksevk', 100, H + 164, 150, 52, 'sevk'), T('referans', 265, H + 164, 150, 52, 'ref'));
    TB_C.push({ p: [[14, H], [27, H]], ok: 1 }, { p: [[184, H + 17], [184, H + 35]], ok: 1 },
      { p: [[184, H + 68], [184, H + 76], [124, H + 76], [124, H + 83]], ok: 1 }, { p: [[184, H + 76], [244, H + 76], [244, H + 83]], ok: 1 },
      { p: [[124, H + 112], [124, H + 137]], ok: 1 }, { p: [[244, H + 112], [244, H + 137]], ok: 1 });
  }
  (function () {   // 1. grup: iki tarama
    var H = 90;
    TB_K.push(T('yb1', 184, H, 312, 34, 'grup'), T('b1', 184, H + 52, 150, 32, 'test'), T('gecti', 124, H + 98, 62, 28, 'gecti'), T('kaldi', 244, H + 98, 62, 28, 'kaldi'),
      T('b2', 244, H + 148, 140, 32, 'test'), T('gecti', 200, H + 194, 62, 28, 'gecti'), T('kaldi', 290, H + 194, 62, 28, 'kaldi'),
      T('risksevk', 100, H + 260, 150, 52, 'sevk'), T('referans', 265, H + 260, 150, 52, 'ref'));
    TB_C.push({ p: [[14, H], [27, H]], ok: 1 }, { p: [[184, H + 17], [184, H + 35]], ok: 1 },
      { p: [[184, H + 68], [184, H + 76], [124, H + 76], [124, H + 83]], ok: 1 }, { p: [[184, H + 76], [244, H + 76], [244, H + 83]], ok: 1 },
      { p: [[244, H + 112], [244, H + 131]], ok: 1 },
      { p: [[244, H + 164], [244, H + 172], [200, H + 172], [200, H + 179]], ok: 1 }, { p: [[244, H + 172], [290, H + 172], [290, H + 179]], ok: 1 },
      { p: [[124, H + 112], [124, H + 233]], ok: 1 },                                           // 1. Geçti → sonuç
      { p: [[200, H + 208], [200, H + 220], [160, H + 220], [160, H + 233]], ok: 1 },           // 2. Geçti → sonuç
      { p: [[290, H + 208], [290, H + 233]], ok: 1 });                                         // 2. Kaldı → referans
  })();
  seritTek(420, 'yb2');
  seritTek(654, 'yb3');
  var TB = sema('tarama-b', 'tb', TB_K, TB_C, ['degb', 'yb1', 'yb2', 'yb3', 'b1', 'b2', 'bt', 'gecti', 'kaldi', 'risksevk', 'referans'], 'yb1', 'detail-tb');

  /* ---------- işitsel hafıza: Atkinson ve Shiffrin (1968) bellek modeli ----------
     Proje sahibinin ders slaytına (ham-gorseller/isitsel-hafiza/) bakılarak slayttaki gibi soldan sağa yeniden çizildi; slayt uygulamaya konmadı.
     Metinler taslaktır; proje sahibi doğrular ve uygulamadan düzeltir (icerik/hafiza.<id>).
     Renk dili: bellek depoları ana renkle, süreçler (dikkat, tekrarlama, aktarım, geri çağırma) yuvarlak, bozulma gri. */
  /* İşitsel hafıza (2026-11-22 denetimi): proje sahibinin ders slaytı (ham-gorseller/isitsel-hafiza, Atkinson ve Shiffrin 1968’den uyarlanmış) ile birebir. */
  var HNODES = {
    uyaran: { ad: ['Uyaran'], baslik: 'Uyaran', zaman: '',
      aciklama: 'Kulağa ulaşan işitsel uyaran; frekansı, şiddeti ve süresiyle birlikte ekoik belleğe girer.', not: '' },
    ozellik: { ad: ['Frekans', 'Şiddet', 'Süre'], baslik: 'Uyaranın özellikleri', zaman: '',
      aciklama: 'İşitsel uyaran frekansı, şiddeti ve süresiyle tanımlanır; ekoik bellek bu özellikleri kısa bir süre ham hâliyle tutar.', not: '' },
    ekoik: { ad: ['Ekoik', 'bellek', '(≈250 ms)'], baslik: 'Ekoik bellek (işitsel duyusal bellek)', zaman: 'yaklaşık 250 ms',
      aciklama: 'Duyulan ses çok kısa bir süre ham hâliyle burada tutulur. Dikkat edilen bilgi kısa süreli belleğe geçer, edilmeyen bozulur.',
      not: 'Süre, ders slaytındaki değerdir (Atkinson ve Shiffrin 1968’den uyarlanmış).' },
    bozulma1: { ad: ['Bozulma'], baslik: 'Bozulma (ekoik bellek)', zaman: '',
      aciklama: 'İşitsel dikkat olmadığında ileri işlemleme gerçekleşmez; bilgi ekoik bellekten silinir.', not: '' },
    dikkat: { ad: ['Dikkat'], baslik: 'Dikkat', zaman: '',
      aciklama: 'Ekoik bellekteki bilginin kısa süreli belleğe geçebilmesi için dikkat gerekir.', not: '' },
    ksb: { ad: ['Kısa süreli', 'bellek', '(≈30 sn)'], baslik: 'Kısa süreli bellek', zaman: 'yaklaşık 30 sn',
      aciklama: 'Dikkat edilen bilginin geçici olarak tutulduğu bellek. Tekrarlanan bilgi burada kalır; kodlanan bilgi uzun süreli belleğe aktarılır.',
      not: 'Süre, ders slaytındaki değerdir (Atkinson ve Shiffrin 1968’den uyarlanmış).' },
    tekrar: { ad: ['Tekrarlama'], baslik: 'Tekrarlama', zaman: '',
      aciklama: 'Bilgiyi zihinde tekrar etmek, kısa süreli bellekte kalma süresini uzatır.', not: '' },
    bozulma2: { ad: ['Bozulma'], baslik: 'Bozulma (kısa süreli bellek)', zaman: '',
      aciklama: 'Tekrarlanmayan ve kodlanmayan bilgiler yaklaşık 30 saniye sonra unutulur.', not: '' },
    aktarim: { ad: ['Aktarım'], baslik: 'Aktarım', zaman: '',
      aciklama: 'Kodlanan bilgi kısa süreli bellekten uzun süreli belleğe aktarılır.', not: '' },
    geri: { ad: ['Geri çağırma'], baslik: 'Geri çağırma', zaman: '',
      aciklama: 'Uzun süreli bellekteki bilgi gerektiğinde kısa süreli belleğe geri getirilir.', not: '' },
    uzb: { ad: ['Uzun süreli', 'bellek', '(sınırsız)'], baslik: 'Uzun süreli bellek', zaman: '',
      aciklama: 'Bilginin kalıcı olarak depolandığı bellek; kapasitesi sınırsız kabul edilir.', not: '' }
  };
  var HAFIZA_ALAN = [{ f: 'ad', ad: 'Şemadaki ad (en çok 3 satır)', cok: true }, { f: 'baslik', ad: 'Kart başlığı' }, { f: 'zaman', ad: 'Süre' },
    { f: 'aciklama', ad: 'Açıklama', cok: true }, { f: 'not', ad: 'Not', cok: true }];
  Object.keys(HNODES).forEach(function (id) { var n = HNODES[id]; n.id = id; n.key = 'hafiza.' + id; n._kutular = []; editable(n, HAFIZA_ALAN.map(function (x) { return x.f; })); });
  // Soldan sağa düzen (slayttaki gibi): uyaran → ekoik → kısa süreli ⇄ uzun süreli, tek satırda (y 150). Süreç adları okların üstünde
  // (dikkat, aktarım) ya da altında (geri çağırma); tekrarlama döngüsü kısa süreli belleğin üstünde, bozulma bellek kutularının altında.
  function T3(id, cx, cy, w, hh, tur) { var k = T(id, cx, cy, w, hh, tur); k.max = 3; return k; }
  var HF = sema('hafiza', 'hf', [
    T('uyaran', 30, 120, 54, 28, 'grup'), T3('ozellik', 30, 192, 56, 52, 'etiket'),
    T3('ekoik', 100, 150, 82, 70, 'bellek'), T3('ksb', 210, 150, 82, 70, 'bellek'), T3('uzb', 314, 150, 82, 70, 'bellek'),
    T('dikkat', 155, 98, 60, 28, 'surec'), T('aktarim', 262, 98, 64, 28, 'surec'), T('geri', 262, 205, 92, 28, 'surec'),
    T('tekrar', 210, 38, 92, 28, 'surec'),
    T('bozulma1', 100, 253, 82, 34, 'bozulma'), T('bozulma2', 190, 253, 82, 34, 'bozulma')
  ], [
    { p: [[4, 150], [59, 150]], ok: 1 },                                              // uyaran → ekoik
    { p: [[141, 150], [169, 150]], ok: 1 },                                           // dikkat: ekoik → kısa süreli
    { p: [[251, 142], [273, 142]], ok: 1 }, { p: [[273, 160], [251, 160]], ok: 1 },   // aktarım / geri çağırma
    { p: [[196, 115], [196, 52]], ok: 1 }, { p: [[224, 52], [224, 115]], ok: 1 },     // tekrarlama döngüsü
    { p: [[100, 185], [100, 236]], ok: 1 }, { p: [[190, 185], [190, 236]], ok: 1 }    // bozulma
  ], ['uyaran', 'ozellik', 'ekoik', 'bozulma1', 'dikkat', 'ksb', 'tekrar', 'bozulma2', 'aktarim', 'uzb', 'geri'], 'ekoik', 'detail-hf', HNODES, HAFIZA_ALAN, 'Süre: ');


  /* ---------- VOR yolağı (2026-11-26): yatay (horizontal) vestibülo-oküler refleks ----------
     Kaynaklar: Katz, Klinik Odyoloji (Türkçe baskı; proje sahibi 2026-11-27 doğruladı), Bölüm 20 "Vestibüler Sistem Klinik Nörofizyolojisi" (s. 386–391: Tablo 20.1–20.3, Şekil 20.9, 20.11, 20.12);
     İşitme ve Denge Sistemi-II, santral vestibüler sistem fizyolojisi (sl. 198–213); Vestibüler Sistem Değerlendirme, vHIT (sl. 4);
     Elektrofizyolojik Testler, VEMP (sl. 18). Proje sahibinin görselleri (ham-gorseller/vor-yolak/, kitap şekilleri ve Wikipedia
     "Vestibulo-ocular reflex" şeması) ile ders slaytındaki Baloh ve Honrubia şekline bakılarak özgün çizildi; görseller uygulamaya konmadı.
     Üstten görünüş: ekranın solu hastanın solu. Renk uyarılan kanalın tarafı (sağ kırmızı, sol mavi; refleks arkındaki gibi istisna),
     düz çizgi uyarıcı, kesik çizgi baskılayıcı yol, gri etkinliği azalan yol. Kimlikler değiştirilmez; yönetici: icerik/vor.<id>. */
  var VNODES = {
    kanal: { ad: 'Lateral kanal', baslik: 'Lateral (horizontal) semisirküler kanal', yer: 'İç kulak. Yatay VOR’un reseptörleri lateral kanalların ampullasındaki kristadır.',
      islev: 'Baş sola döndürülünce endolenf eylemsizlik nedeniyle hareketin gerisinde kalır: sol kanalda kupula kinosilyuma doğru bükülür ve sol kanaldan gelen uyarı artar; sağ kanalda kupula kinosilyumdan uzaklaşır ve uyarı azalır. Baş sağa dönünce tersi olur.',
      klinik: 'Her kanalın uyarılması o kanalın düzleminde göz hareketine yol açar (Flourens yasası). Yatay VOR, pek çok vestibüler klinik testin odak noktasıdır.' },
    scarpa: { ad: 'VIII', baslik: 'Vestibüler sinir ve Scarpa ganglionu', yer: 'Birinci nöronların hücre gövdeleri superior vestibüler sinirdeki Scarpa ganglionundadır.',
      islev: 'Afferent yolaktır: lateral kanaldan gelen sinyali VIII. kranial sinirin vestibüler dalıyla beyin sapındaki vestibüler çekirdeklere taşır.',
      klinik: 'Kanal uyarılınca sinirdeki ateşleme hızı dinlenim düzeyinin üstüne çıkar, baskılanınca altına iner; iki taraf arasındaki fark gözlerin hangi yöne döneceğini belirler.' },
    vn: { ad: 'VN', baslik: 'Vestibüler çekirdekler (VN)', yer: 'Beyin sapında, medulla ile pons arasında. Dört ana çekirdek vardır: superior, lateral, medial ve inferior (desendan).',
      islev: 'Santral bağlantıdır; ikinci nöronlar buradadır. Lateral kanal sinyalleri aynı taraftaki medial vestibüler çekirdekte sinaps yapar; buradan karşı taraf abdusens çekirdeğine ve aynı taraf okülomotor çekirdeğe iki yolla iletilir. Lateral kanal aynı taraf lateral rektusu ve karşı taraf medial rektusu inhibe eder.',
      klinik: 'İki taraftaki çekirdekler komissürlerle birbirine bağlanır ve kanalların itme-çekme eşleşmesini sağlar. Serebellumdan gelen yol VN aktivitesini baskılar; bu yol VOR supresyonunda ve santral vestibüler kompansasyonda rol oynar.' },
    abdusens: { ad: 'VI', baslik: 'Abdusens çekirdeği (VI)', yer: 'Beyin sapı.',
      islev: 'Lateral rektusa giden sinyaller abdusens (6. kranial sinir) çekirdeğinden iletilir. Karşı taraftaki vestibüler çekirdekten uyarı alır; ara nöronları MLF yoluyla karşı taraf okülomotor çekirdeğe bağlanır.',
      klinik: '' },
    mlf: { ad: 'MLF', baslik: 'Medial longitudinal fasikül (MLF)', yer: 'Beyin sapı.',
      islev: 'Yatay VOR’un efferent yolağıdır: sinyalleri okülomotor çekirdeklere taşır. Superior vestibüler çekirdekten kalkan lifler de aynı ve karşı taraf MLF’de ilerleyip oküler motor çekirdeklerde sonlanır.',
      klinik: 'Demiyelinizasyonda MLF’nin etkilenmesi VEMP yanıtlarını bozabilir.' },
    okulomotor: { ad: 'III', baslik: 'Okülomotor çekirdek (III)', yer: 'Beyin sapı.',
      islev: 'Lateral rektus ve superior oblik dışındaki bütün ekstraoküler kaslar (medial rektus dahil) okülomotor sinir (3. kranial sinir) çekirdeğinden innerve edilir. Üç oküler motor çekirdek VN’den gelen sinyalleri MLF, Deiters’in yükselen yolu ya da retiküler formasyon aracılığıyla alır.',
      klinik: '' },
    atd: { ad: 'ATD', baslik: 'Deiters’in yükselen yolu (ATD)', yer: 'Beyin sapı.',
      islev: 'Vestibüler çekirdekten aynı taraf okülomotor çekirdeğe giden yoldur. Medial rektusa giden uyarının ikinci yoludur (birincisi abdusens çekirdeği ve MLF üzerinden).',
      klinik: '' },
    lr: { ad: 'LR', baslik: 'Lateral rektus', yer: 'Gözün dış (kulak) tarafındaki ekstraoküler kas.',
      islev: 'Medial rektusla birlikte yatay göz hareketlerini kontrol eder. Bu iki kas birbirinin agonisti ve antagonistidir: lateral rektusun kasılması medial rektusun gevşemesiyle sonuçlanır.',
      klinik: 'Baş sola dönünce sağ lateral rektus kasılır, sol lateral rektus gevşer.' },
    mr: { ad: 'MR', baslik: 'Medial rektus', yer: 'Gözün iç (burun) tarafındaki ekstraoküler kas.',
      islev: 'Lateral rektusla birlikte yatay göz hareketlerini kontrol eder; okülomotor çekirdekten innerve edilir.',
      klinik: 'Baş sola dönünce sol medial rektus kasılır, sağ medial rektus gevşer.' },
    goz: { ad: 'Gözler', baslik: 'Gözler ve nistagmus', yer: '',
      islev: 'VOR’un amacı baş hareketleri sırasında bakışı sabitlemektir: gözler başın tersi yönünde döner ve görüntü retinanın foveasında kalır. Bu, nistagmusun yavaş fazıdır. Sakkadik sistem gözleri yeniden orta hatta getirir; bu da hızlı fazdır.',
      klinik: 'Baş sola döndürülünce gözler sağa kayar ve sola hızlı sakkad gelişir: sola vuran nistagmus. Nistagmus hızlı fazın yönüne göre adlandırılır.' }
  };
  var VOR_ALAN = [{ f: 'ad', ad: 'Şemadaki kısa ad' }, { f: 'baslik', ad: 'Kart başlığı' }, { f: 'yer', ad: 'Konum', cok: true }, { f: 'islev', ad: 'İşlev', cok: true }, { f: 'klinik', ad: 'Klinik not', cok: true }];
  Object.keys(VNODES).forEach(function (id) { var n = VNODES[id]; n.id = id; n.key = 'vor.' + id; n._g = []; editable(n, VOR_ALAN.map(function (x) { return x.f; })); });
  var VOR_SIRA = ['kanal', 'scarpa', 'vn', 'abdusens', 'mlf', 'okulomotor', 'atd', 'lr', 'mr', 'goz'];
  var VOR_METIN = { key: 'vor.metin', sola: 'Baş sola', saga: 'Baş sağa',
    durumSola: 'Baş sola dönünce sol lateral kanal uyarılır, sağdaki baskılanır. Sağ lateral rektus ve sol medial rektus kasılır, sağ medial rektus ve sol lateral rektus gevşer: gözler sağa kayar (yavaş faz). Ardından sola hızlı sakkad gelir: sola vuran nistagmus.',
    durumSaga: 'Baş sağa dönünce sağ lateral kanal uyarılır, soldaki baskılanır. Sol lateral rektus ve sağ medial rektus kasılır, sol medial rektus ve sağ lateral rektus gevşer: gözler sola kayar (yavaş faz). Ardından sağa hızlı sakkad gelir: sağa vuran nistagmus.',
    tabloBaslik: 'Semisirküler kanallar ve göz kasları', tabloUyar: 'Uyardığı kaslar', tabloInhibe: 'İnhibe ettiği kaslar', tabloHareket: 'Göz hareketi',
    tYatay: 'Lateral (horizontal)', tYatayU: 'Aynı taraf medial rektus, karşı taraf lateral rektus', tYatayI: 'Karşı taraf medial rektus, aynı taraf lateral rektus', tYatayH: 'Gözler karşı tarafa doğru eşlenik sapar',
    tAnt: 'Anterior (superior)', tAntU: 'Aynı taraf superior rektus, karşı taraf inferior oblik', tAntI: 'Aynı taraf inferior rektus, karşı taraf superior oblik', tAntH: 'Yukarı ve ters yönlü torsiyonel',
    tPost: 'Posterior (inferior)', tPostU: 'Aynı taraf superior oblik, karşı taraf inferior rektus', tPostI: 'Aynı taraf inferior oblik, karşı taraf superior rektus', tPostH: 'Aşağı ve ters yönlü torsiyonel' };
  editable(VOR_METIN, Object.keys(VOR_METIN).filter(function (k) { return k !== 'key'; }));
  var vorYon = 'sola', vorSec = 'kanal', VOR = { cizgiler: [], kaslar: [], gozler: [] };
  (function () {
    var s = $('vor'); if (!s) return;
    var defs = se('defs', {}, s);
    ['l', 'r', 'g'].forEach(function (c) {
      var m = se('marker', { id: 'vor-ok-' + c, viewBox: '0 0 10 10', refX: '8', refY: '5', markerWidth: '5', markerHeight: '5', orient: 'auto' }, defs);
      se('path', { d: 'M0,0 L10,5 L0,10 z', 'class': 'vor-ok ' + c }, m);
      var b = se('marker', { id: 'vor-dur-' + c, viewBox: '0 0 10 10', refX: '5', refY: '5', markerWidth: '6', markerHeight: '6', orient: 'auto' }, defs);
      se('path', { d: 'M5,0 L5,10', 'class': 'vor-dur ' + c }, b);
    });
    se('line', { x1: 180, y1: 112, x2: 180, y2: 520, 'class': 'vor-orta' }, s);
    se('text', { x: 186, y: 516, 'class': 'vor-yan', 'text-anchor': 'start' }, s).textContent = 'orta hat';
    // Yollar: her biri bir tarafın (kanalın) zincirine aittir. tur: 'u' uyarıcı, 'i' baskılayıcı (inhibitör)
    function yol(taraf, tur, d) { VOR.cizgiler.push({ taraf: taraf, tur: tur, el: se('path', { d: d, 'class': 'vor-yol' }, s) }); }
    [['l', 1], ['r', -1]].forEach(function (x) {
      var t = x[0], k = x[1], X = function (v) { return 180 - k * (180 - v); };   // sol taraf koordinatları, sağ için aynalanır
      yol(t, 'u', 'M' + X(80) + ',462 L' + X(92) + ',426');                                   // kanal → VIII
      yol(t, 'u', 'M' + X(102) + ',400 L' + X(128) + ',358');                                 // VIII → VN
      yol(t, 'u', 'M' + X(152) + ',330 C' + X(200) + ',300 ' + X(250) + ',300 ' + X(262) + ',266');   // VN → karşı VI
      yol(t, 'i', 'M' + X(128) + ',326 L' + X(102) + ',268');                                 // VN ⊣ aynı taraf VI
      yol(t, 'u', 'M' + X(274) + ',234 L' + X(280) + ',104');                                 // karşı VI → karşı LR (o tarafın VI'sı)
      yol(t, 'u', 'M' + X(254) + ',240 C' + X(220) + ',222 ' + X(180) + ',206 ' + X(158) + ',184');   // karşı VI → MLF → aynı taraf III
      yol(t, 'u', 'M' + X(146) + ',156 L' + X(140) + ',104');                                 // III → aynı taraf MR
      yol(t, 'u', 'M' + X(144) + ',324 C' + X(132) + ',270 ' + X(140) + ',220 ' + X(146) + ',188');   // ATD: VN → aynı taraf III
    });
    function dugum(id, el) { var n = VNODES[id], g = se('g', { 'class': 'node vor-d', tabindex: '0', role: 'button' }, s); el(g); n._g.push(g);
      g.addEventListener('click', function () { vorSecim(id); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); vorSecim(id); } });
      return g; }
    function etiket(g, x, y, id) { var t = se('text', { x: x, y: y }, g); t.setAttribute('data-vor', id); return t; }
    [['l', 1], ['r', -1]].forEach(function (x) {
      var t = x[0], k = x[1], X = function (v) { return 180 - k * (180 - v); };
      dugum('kanal', function (g) { se('circle', { cx: X(66), cy: 482, r: 26, 'class': 'vor-kanal ' + t }, g); se('circle', { cx: X(66), cy: 482, r: 30, 'class': 'vor-dokun' }, g); });
      dugum('scarpa', function (g) { se('circle', { cx: X(96), cy: 413, r: 15, 'class': 'vor-cek' }, g); etiket(g, X(96), 413, 'scarpa'); });
      dugum('vn', function (g) { se('ellipse', { cx: X(140), cy: 342, rx: 26, ry: 20, 'class': 'vor-cek' }, g); etiket(g, X(140), 342, 'vn'); });
      dugum('abdusens', function (g) { se('circle', { cx: X(96), cy: 250, r: 19, 'class': 'vor-cek' }, g); etiket(g, X(96), 250, 'abdusens'); });
      dugum('okulomotor', function (g) { se('circle', { cx: X(150), cy: 172, r: 17, 'class': 'vor-cek' }, g); etiket(g, X(150), 172, 'okulomotor'); });
      dugum('lr', function (g) { var r = se('rect', { x: X(76) - 9, y: 66, width: 18, height: 36, rx: 6, 'class': 'vor-kas' }, g); VOR.kaslar.push({ el: r, kas: 'lr', taraf: t });
        etiket(g, X(76) + (t === 'l' ? -22 : 22), 84, 'lr'); });
      dugum('mr', function (g) { var r = se('rect', { x: X(142) - 9, y: 66, width: 18, height: 36, rx: 6, 'class': 'vor-kas' }, g); VOR.kaslar.push({ el: r, kas: 'mr', taraf: t });
        etiket(g, X(142), 116, 'mr'); });
      dugum('goz', function (g) { se('circle', { cx: X(109), cy: 84, r: 24, 'class': 'vor-goz' }, g); VOR.gozler.push(se('circle', { cx: X(109), cy: 84, r: 8, 'class': 'vor-bebek' }, g)); });
      se('text', { x: X(66), y: 528, 'class': 'vor-yan' }, s).textContent = t === 'l' ? 'Sol' : 'Sağ';
    });
    dugum('mlf', function (g) { se('rect', { x: 160, y: 196, width: 40, height: 20, rx: 10, 'class': 'pill' }, g); etiket(g, 180, 206, 'mlf'); });
    dugum('atd', function (g) { se('rect', { x: 118, y: 236, width: 40, height: 20, rx: 10, 'class': 'pill' }, g); etiket(g, 138, 246, 'atd');
      se('rect', { x: 202, y: 236, width: 40, height: 20, rx: 10, 'class': 'pill' }, g); etiket(g, 222, 246, 'atd'); });
    // Başın dönüş yönü (üstte) ve gözlerin kayma yönü
    VOR.basOk = se('path', { 'class': 'vor-basok' }, s); VOR.basYazi = se('text', { x: 180, y: 16, 'class': 'vor-yan' }, s);
    VOR.gozOk = se('path', { 'class': 'vor-gozok' }, s);
    s.insertBefore(defs, s.firstChild);
  })();
  function vorCiz() {
    if (!VOR.cizgiler.length) return;
    var akt = vorYon === 'sola' ? 'l' : 'r', ak = akt === 'l' ? 'l' : 'r';
    VOR.cizgiler.forEach(function (c) {
      var aktif = c.taraf === akt;
      c.el.setAttribute('class', 'vor-yol ' + (aktif ? ak + (c.tur === 'i' ? ' inh' : '') : 'azal'));
      c.el.setAttribute('marker-end', aktif ? 'url(#vor-' + (c.tur === 'i' ? 'dur-' : 'ok-') + ak + ')' : 'url(#vor-ok-g)');
    });
    // Kasılan: baş sola → sağ LR + sol MR; baş sağa → sol LR + sağ MR
    VOR.kaslar.forEach(function (m) {
      var kasil = (m.kas === 'lr' && m.taraf !== akt) || (m.kas === 'mr' && m.taraf === akt);
      m.el.setAttribute('class', 'vor-kas ' + (kasil ? 'kasil ' + ak : 'gevse'));
    });
    var y = akt === 'l' ? 1 : -1;   // gözler başın tersine
    VOR.gozler.forEach(function (b) { b.setAttribute('transform', 'translate(' + (8 * y) + ',0)'); });
    VOR.basOk.setAttribute('d', akt === 'l' ? 'M214,30 C196,40 164,40 146,30' : 'M146,30 C164,40 196,40 214,30');
    VOR.basOk.setAttribute('marker-end', 'url(#vor-ok-' + ak + ')'); VOR.basOk.setAttribute('class', 'vor-basok ' + ak);
    VOR.basYazi.textContent = VOR_METIN[vorYon];
    VOR.gozOk.setAttribute('d', akt === 'l' ? 'M160,58 L200,58' : 'M200,58 L160,58'); VOR.gozOk.setAttribute('marker-end', 'url(#vor-ok-g)');
    document.querySelectorAll('#vor [data-vor]').forEach(function (t) { t.textContent = VNODES[t.getAttribute('data-vor')].ad; });
    ['sola', 'saga'].forEach(function (k) { var b = $('vor-' + k); b.textContent = VOR_METIN[k]; b.setAttribute('aria-pressed', k === vorYon ? 'true' : 'false'); });
    $('vor-durum').textContent = vorYon === 'sola' ? VOR_METIN.durumSola : VOR_METIN.durumSaga;
    vorTablo();
  }
  function vorTablo() {
    var M = VOR_METIN, satir = function (a) { return h('tr', null, [h('th', { scope: 'row', text: M[a] }), h('td', { text: M[a + 'U'] }), h('td', { text: M[a + 'I'] }), h('td', { text: M[a + 'H'] })]); };
    fill($('vor-tablo'), [h('h3', { text: M.tabloBaslik }), h('div', { 'class': 'vor-tablo-kap' }, [h('table', { 'class': 'vor-tablo' }, [
      h('thead', null, [h('tr', null, [h('th', { text: '' }), h('th', { text: M.tabloUyar }), h('th', { text: M.tabloInhibe }), h('th', { text: M.tabloHareket })])]),
      h('tbody', null, [satir('tYatay'), satir('tAnt'), satir('tPost')])])]),
      adminPart(VOR_METIN.key, VOR_METIN, Object.keys(VOR_METIN._def).map(function (f) { return { f: f, ad: f, cok: VOR_METIN._def[f].length > 60 }; }), 'Şema ve tablo yazılarını düzenle')]);
  }
  function vorSecim(id) {
    vorSec = id;
    Object.keys(VNODES).forEach(function (k) { VNODES[k]._g.forEach(function (g) { g.classList.toggle('sel', k === id); }); });
    var n = VNODES[id], idx = VOR_SIRA.indexOf(id);
    var prev = h('button', { 'class': 'btn', type: 'button', text: '← Önceki' }), next = h('button', { 'class': 'btn', type: 'button', text: 'Sonraki →' });
    if (idx <= 0) prev.disabled = true; if (idx === VOR_SIRA.length - 1) next.disabled = true;
    prev.addEventListener('click', function () { vorSecim(VOR_SIRA[idx - 1]); }); next.addEventListener('click', function () { vorSecim(VOR_SIRA[idx + 1]); });
    fill($('detail-vor'), [h('div', { 'class': 'card-head' }, [h('h2', { text: n.baslik })]),
      h('dl', null, [n.yer ? dlRow('Konum', n.yer) : null, n.islev ? dlRow('İşlev', n.islev) : null, n.klinik ? dlRow('Klinik not', n.klinik) : null].filter(Boolean)),
      h('div', { 'class': 'stepper' }, [prev, h('span', { 'class': 'pos', text: (idx + 1) + ' / ' + VOR_SIRA.length }), next]),
      adminPart(n.key, n, VOR_ALAN, 'Bu basamağı düzenle')]);
  }
  ['sola', 'saga'].forEach(function (k) { var b = $('vor-' + k); if (b) b.addEventListener('click', function () { vorYon = k; vorCiz(); }); });
  function refreshVor() {
    if (!$('vor')) return;
    Object.keys(VNODES).forEach(function (id) { applyOv(VNODES[id].key, VNODES[id]); });
    applyOv(VOR_METIN.key, VOR_METIN);
    vorCiz(); vorSecim(vorSec);
  }
  refreshVor();

  function refreshTarama() {
    Object.keys(TNODES).forEach(function (id) { var n = TNODES[id]; applyOv(n.key, n); n._kutular.forEach(tyaz); });
    Object.keys(HNODES).forEach(function (id) { var n = HNODES[id]; applyOv(n.key, n); n._kutular.forEach(tyaz); });
    tsec(TA, TA.sec); tsec(TB, TB.sec); tsec(HF, HF.sec);
    refreshVor();
  }
  refreshTarama();

  /* ---------- ders notları ---------- */
  var customNotes = [];
  /* Temel ders notları (2026-11-22 denetimi): her madde proje sahibinin ders notlarına ya da güvenilir bir kaynağa dayanır;
     her notun son maddesi kaynak satırıdır. Kaynağı bulunamayan bilgi yazılmaz (proje sahibinin kuralı). Sırayı değiştirme
     (anahtar not.<sıra>; yönetici düzenlemeleri bu sıraya bağlı). */
  var NOTES = [
    { t: 'Saf ses odyometrisi', p: [
      'Tip 1 (tanısal) odyometrede hava yolu 125–8000 Hz, kemik yolu 250–6000 Hz aralığında test edilebilir. Hava yolunda en yüksek çıkış 120 dB’dir; kemik yolu çıkışı aynı frekanstaki hava yolu çıkışından 50 dB düşük sınırlanır.',
      'İşitme kaybı derecesinin sınırları kaynağa göre değişir. Bu uygulama Clark (1981) tablosunu kullanır: −10–15 dB HL normal, 16–25 çok hafif, 26–40 hafif, 41–55 orta, 56–70 orta-ileri, 71–90 ileri, 91 ve üzeri çok ileri.',
      'Hava ve kemik yolu eşikleri arasındaki fark (hava-kemik aralığı) bu uygulamada 10 dB ve üzerindeyse anlamlı sayılır; bu sınır kaynağa göre 10–15 dB arasında değişir.',
      'Odyogram sembolleri: sağ kulak hava yolu kırmızı O, kemik yolu <; sol kulak hava yolu mavi X, kemik yolu >. Maskeli kemik yolunda sağ kulak [, sol kulak ] kullanılır.',
      'Kaynak: Odyolojide Enstrümantasyon, Odyometre (sl. 26–27); Odyolojide Ayırıcı Tanı Testleri 1. ders (sl. 2); ASHA, Type, Degree, and Configuration of Hearing Loss (Clark 1981 tablosu).' ] },
    { t: 'İşitme kaybı tipleri', p: [
      'İletim tipi: ses dış ve orta kulaktan iç kulağa verimli iletilemez. Hava yolu eşikleri yükselmiş, kemik yolu eşikleri normaldir; arada hava-kemik aralığı vardır.',
      'Sensörinöral: iç kulak ya da işitme sinirinden kaynaklanır. Hava ve kemik yolu eşikleri birlikte yükselir; aralarında anlamlı fark yoktur.',
      'Mikst: iletim ve sensörinöral bileşen birliktedir. Kemik yolu eşikleri yükselmiştir ve buna ek olarak hava-kemik aralığı vardır.',
      'Kaynak: ASHA, Type, Degree, and Configuration of Hearing Loss (Audiology Information Series).' ] },
    { t: 'Timpanometri', p: [
      'Tip A: tepe −100 ile +50 daPa arasında, statik kompliyans 0,35–1,30 ml (uygulamanın yetişkin 226 Hz sınıflaması). Ders kaynağındaki referans aralığı 0,39–1,30 ml olduğundan 0,35–0,38 ml değerleri Tip A olarak sınıflansa da referansın altındadır.',
      'Tip As: tepe normal basınç aralığında ama basık; statik kompliyans 0,35 cc’nin altında. Otosklerozun tipik bulgusudur.',
      'Tip Ad: tepe normal basınç aralığında ama yüksek; statik kompliyans 1,30 cc’nin üstünde. Atrofik timpanik membran, psödomembran ya da kemikçik zincirin kopukluğunda görülür.',
      'Tip B: tepe yok, düz çizgi. Efüzyonlu otitis media, timpanik membran perforasyonu, buşon ya da probun kanal duvarına dayanmasında görülür. Ayırımda kanal hacmine bakılır: prob tıkanınca hacim düşük, perforasyonda çok yüksektir.',
      'Tip C: normal yükseklikte tepe, −100 daPa’dan daha negatif basınçta. Östaki tüpü işlev bozukluğunda ve efüzyonlu otitis medianın erken döneminde görülür.',
      'Kaynak: Elektrofizyolojik Testler, Timpanometri (sl. 25, 30–34); Odyolojide Enstrümantasyon, Akustik İmmitansmetre (sl. 29–34).' ] },
    { t: 'Konuşma odyometrisi', p: [
      'Konuşmayı alma eşiği (SRT) saf ses ortalamasının sağlamasıdır: SD/SRT hesaplayıcı ve sanal kabin, SRT − SSO farkını −10 ile +5 dB arasında (sınırlar dahil) uyumlu kabul eder. SSO için 500, 1000 ve 2000 Hz hava yolu eşikleri kullanılır. Ders notlarındaki alternatif ölçüt mutlak farka dayanır (≤6 dB ideal, 7–12 dB kabul edilebilir, ≥13 dB yeniden değerlendirilir).',
      'Doğuştan işitme kaybı olanlarda ve işitme cihazı kullananlarda SRT ile saf ses eşikleri arasında aynı uyum görülmeyebilir.',
      'Organik olmayan işitme kayıplarında SRT, saf ses eşiklerinden daha iyi çıkar.',
      'Retrokoklear patolojide en yüksek ayırt etme skoru (PBmax) saf ses ortalamasına göre beklenenden düşük olabilir. Şiddet arttıkça skorun %20’den fazla düşmesine roll-over denir.',
      'Kaynak: Odyolojide Ayırıcı Tanı Testleri 2. ders (sl. 6, 12, 13) ve 3. ders (sl. 22).' ] },
    { t: 'Maskeleme: neden ve ne zaman', p: [
      'Kulaklar arası azalma (IA), sinyalin kafatasından karşı kulağa geçerken kaybettiği şiddettir. Kemik yolunda 0 dB’dir. Kulak üstü kulaklıkta 40 dB standart kabul edilir; insert kulaklıkta daha yüksektir.',
      'Kulak üstü kulaklıkla, test edilen kulağın hava yolu eşiği karşı kulağın kemik yolu eşiğinden 40 dB ya da daha fazla yüksekse maskeleme gerekir.',
      'Aşırı maskeleme: maskeleme gürültüsü test kulağına geçip eşiği olduğundan kötü gösterir. Verilebilecek en yüksek düzey yaklaşık: IA + test kulağının kemik yolu eşiği.',
      'Plato yöntemi: maskeleme 5 dB’lik adımlarla artırılır; üç artışta (15 dB) eşik değişmiyorsa plato bulunmuştur. OdyoBOT’taki hesaplar Katz’a göredir (insert kulaklıkta IA: 1000 Hz ve altında 75 dB, üstünde 50 dB).',
      'Kaynak: Vakalarla Odyoloji, Maskeleme (sl. 9–15); Katz, Handbook of Clinical Audiology, 7. baskı, Bölüm 6.' ] },
    { t: 'Otoakustik emisyon (OAE)', p: [
      'Sağlıklı kokleadaki dış tüylü hücrelerin hareketiyle üretilen seslerdir; kulak yoluna yerleştirilen bir probla uyarılıp ölçülür.',
      'Kaydedilebilmesi için dış ve orta kulağın da sağlıklı olması gerekir.',
      'TEOAE 35 dB ve üzeri işitme kaybında genellikle görülmez (ders tablosu: 20–30 dB kayıpta %11, 40 dB üzerinde %0). DPOAE, 40–50 dB’den iyi işitenlerin %90’ında elde edilir.',
      'OAE ve koklear mikrofonik elde edildiği hâlde ABR’de V. dalga yoksa ya da dalga morfolojisi bozuksa işitsel nöropati spektrum bozukluğu düşünülür.',
      'Kaynak: Elektrofizyolojik Testler, OAE (sl. 3, 5, 22, 26) ve ABR (sl. 41).' ] },
    { t: 'İşitsel beyin sapı yanıtı (ABR)', p: [
      'Rutinde ilk 5 dalga değerlendirilir; I, III ve V. dalgalar güvenilir elde edilir. Eşik tayini için en önemli yanıt V. dalgadır.',
      'I. dalga uyarandan 1,5–2 ms sonra çıkar. I–III ve III–V aralıkları yaklaşık 2 ms, I–V aralığı yaklaşık 4 ms’dir; V. dalganın latansı yaklaşık 6 ms’dir. Normlar laboratuvara göre değişir.',
      'I–III aralığının uzaması posterior fossa patolojilerini (ör. akustik nörinom), III–V aralığının uzaması beyin sapı lezyonunu düşündürür.',
      'İletim tipi kayıpta bütün dalgaların latansı eşit ölçüde gecikir; dalgalar arası süreler değişmez.',
      'Klik 1–8 kHz’i uyarır ama en çok 2–5 kHz hakkında bilgi verir. Tone burst frekansa özgü eşik içindir (özellikle 500 ve 1000 Hz); genellikle yalnızca V. dalga görülür.',
      'Kaynak: Elektrofizyolojik Testler, ABR (sl. 5, 16, 26, 27, 37).' ] },
    { t: 'Akustik refleks', p: [
      'Şiddetli seste stapedius kası kasılır, orta kulağın sertliği artar ve admitans azalır. Refleks yalnızca uyarılan kulakta değil, iki kulakta birden görülür.',
      'Normal işitmede refleks eşiği davranışsal hava yolu eşiğinin 70–90 dB üzerindedir.',
      'İşitme eşiği ile refleks eşiği arasındaki fark 50–55 dB’nin altındaysa Metz rekruitmenti pozitiftir; koklear patolojiyi düşündürür.',
      'Refleks decay: refleks eşiğinin 10 dB üzerinde, 500 ya da 1000 Hz uyaran 10 sn verilir. 5. saniyeden önce refleksin büyüklüğü %50 ya da daha fazla azalırsa pozitiftir; retrokoklear patoloji ya da MS gibi miyelin hastalıklarıyla ilişkili olabilir.',
      'Kontralateral test çapraz yoldaki sorunlara daha duyarlıdır; yalnızca ipsilateral bakılırsa birçok retrokoklear patoloji kaçabilir. Prob kulağındaki orta kulak patolojisi o kulakta ölçülen refleksleri engeller.',
      'Kaynak: Elektrofizyolojik Testler, Akustik refleksler (sl. 3–4, 17–19, 21); Davranışsal Testler 04.12.2023 (sl. 15); Jerger ve Jerger (1977).' ] },
    /* 2026-11-22: ders notlarından eklenen notlar (8–17) */
    { t: 'Diyapazon testleri: Weber ve Rinne', p: [
      'Rinne: aynı kulakta hava ve kemik yoluyla işitme süresi karşılaştırılır. Normal işitende hava yolu kemik yolundan yaklaşık iki kat uzun duyulur: Rinne (+).',
      'İletim tipi kayıpta kemik yolundan işitme süresi hava yolundan uzun olabilir: Rinne (−). Sensörinöral kayıpta ikisi de kısalır ama oran korunur: patolojik Rinne (+).',
      'Weber: ses, duyarlılığı daha iyi olan kokleadan ya da hava-kemik aralığı daha büyük olan kulakta daha güçlü algılanır. Tek taraflı sensörinöral kayıpta ses iyi kulakta, tek taraflı iletim tipi kayıpta patolojili kulakta duyulur.',
      'Mikst tip kayıpta bu testler güvenilir sonuç vermeyebilir; saf iletim ya da saf sensörinöral kayıpta yorum yapılabilir.',
      'Kaynak: Odyolojide Ayırıcı Tanı Testleri 1. ders (sl. 14–20).' ] },
    { t: 'Rekrutman ve adaptasyon testleri', p: [
      'Rekrutman: şiddetteki hafif artışla gürlük algısının anormal hızla artmasıdır; kokleadaki tüylü hücre ve sinir sonu kaybında görülür, iletim tipi kayıpta görülmez. Dekrutman (gürlüğün yavaş artması ya da artmaması) retrokoklear patolojiyi düşündürür.',
      'ABLB (değişimli binaural gürlük dengeleme): normal kulağa 20 dB SL’de ses verilerek başlanır; iki kulakta eşit gürlükte duyulan şiddetler karşılaştırılır.',
      'SISI: eşiğin 20 dB üstünde 1 dB’lik 20 artım verilir; normal kulak bunları fark edemez. %70’in üstü koklear patoloji için pozitiftir; koklear bileşeni olmayan retrokoklear patolojide %0’dır.',
      'Metz rekruitmenti: aynı frekansta işitme eşiği ile akustik refleks eşiği arasındaki fark 50–55 dB’nin altındaysa pozitiftir.',
      'Tone decay (ton erimesi): normal işitme siniri eşiğin 5 dB üstündeki sürekli sese 60 sn kesintisiz yanıt verebilir. Aşırı adaptasyon bölgesel lezyon olarak değerlendirilir; yorum Carhart’a göre yapılır.',
      'Kaynak: Davranışsal Testler 04.12.2023 ve 11.12.2023 (sl. 2–15, 25–27); Odyolojide Ayırıcı Tanı Testleri, koklear ve retrokoklear ayırıcı tanı (sl. 25).' ] },
    { t: 'Elektrokokleografi (ECochG)', p: [
      'Üç bileşen kaydedilir: koklear mikrofonik (KM), sumasyon potansiyeli (SP) ve işitme sinirinin aksiyon potansiyeli (AP).',
      'KM en çok koklea bazalindeki dış tüylü hücrelerden kaynaklanır; rarefaction ve condensation polaritelerde elde edilen dalgalar birbirinin ayna görüntüsüdür.',
      'AP binlerce işitme siniri lifinin eş zamanlı uyarılmasını yansıtır; amplitüdü ve latansı değerlendirilir. İşitme kaybı arttıkça AP yayvanlaşır.',
      'SP/AP oranındaki artış endolenfatik hidrops bulgusudur; ayrıca rarefaction ve condensation AP latans farkının 0,3 ms’den büyük olması da hidropsla ilişkilendirilir. Hidrops tanısında SP ve AP, KM’den daha güvenilirdir.',
      'Endokoklear potansiyel (EP) transdüksiyon için gereklidir; endolenfin yapısındaki değişimler EP’yi etkiler.',
      'Transtimpanik uygulama zarda perforasyon riski nedeniyle ekstratimpanik uygulamaya göre daha az tercih edilir.',
      'Kaynak: Elektrofizyolojik Testler, ECochG (sl. 7, 14, 15, 22, 23, 28).' ] },
    { t: 'Orta ve geç latanslı yanıtlar', p: [
      'Orta latans yanıtlar (MLR, 10–100 ms) talamus ve işitme korteksini; geç latans yanıtlar (50 ms sonrası) işitsel kortikal yolları değerlendirir.',
      'Kortikal işitsel uyarılmış potansiyeller (CAEP): eksojen yanıt P1–N1–P2 kompleksidir. P1 yaklaşık 50 ms’de, N1 80–100 ms’de, N2 180–250 ms’de görülür. Santral işitsel işlemleme bozukluğunda N1–P2 kompleksinde anomali, N1 latansında artış ve amplitüdünde azalma görülebilir.',
      'Eşleşmeyen negatiflik (MMN): standart uyaranlar arasında seyrek ve farklı uyarana yaklaşık 150–250 ms’de çıkan negatif dalgadır; dikkat gerektirmez, bu yüzden yenidoğan ve küçük çocuklarda kullanılabilir.',
      'P300: aynı “oddball” düzeniyle kaydedilir ama kişinin seyrek uyaranlara dikkat edip onları belirlemesi istenir; seyrek uyarandan sonra 250–500 ms’de ortaya çıkar.',
      'Kaynak: Elektrofizyolojik Testler, giriş dersi (sl. 4), CAEP (sl. 2–5), MMN-ACC-P300 (sl. 2–13); Davranışsal Testler 26.12.2023 (sl. 7).' ] },
    { t: 'VEMP (vestibüler uyarılmış miyojenik potansiyeller)', p: [
      'Yüksek şiddette (95 dB’in üstünde), kısa akustik uyaranla otolit organları uyarılır ve kaslardan miyojenik yanıt kaydedilir.',
      'Servikal VEMP (cVEMP): tonik kasılmış aynı taraf sternokleidomastoid kasından inhibitör yanıt kaydedilir. Yol: sakkulus, alt vestibüler sinir, lateral vestibüler çekirdek, XI. sinir, sternokleidomastoid kası. Dalga p13–n23 olarak adlandırılır (bir tez çalışmasında p13 ≈ 14,7 ms, n23 ≈ 22,5 ms).',
      'Oküler VEMP (oVEMP) de miyojenik bir yanıttır; utrikulus, üst vestibüler sinir ve refleks yolu hakkında bilgi verir.',
      'Uyaran ses olduğu için yanıt iletim tipi kayıp yaratan orta kulak sorunlarından etkilenir; hava-kemik aralığı 10 dB’den fazlaysa dalga alınamayabilir ya da bozuk olabilir.',
      'Semisirküler kanal dehisansında (SSCD) eşik düşük, amplitüd anormal yüksektir: normalde 90–95 dB nHL olan eşik yaklaşık 20 dB daha düşüktür.',
      'Kaynak: Elektrofizyolojik Testler, VEMP (sl. 2–3, 7, 11, 16–17, 23); Vestibüler Sistemin Değerlendirilmesi, cVEMP-oVEMP (sl. 21).' ] },
    { t: 'Kalorik test ve video baş itme testi (vHIT)', p: [
      'Kalorik test yalnızca horizontal kanalları değerlendirir ve iki kulak arasındaki ilişkiyi gösterir. British Society of Audiology sırası: sağ sıcak, sol sıcak, sağ soğuk, sol soğuk; testler arası en az 5 dakika.',
      'Su: 250 ml, 40 sn (sıcak 44°, soğuk 30°). Hava: 8 l/dk, 60 sn (sıcak 50°, soğuk 24°). Her uyaranda yaklaşık 200 sn kayıt alınır.',
      'Yanıt nistagmusun yavaş faz hızıyla ölçülür ve Jongkees formülleriyle yorumlanır: kanal parezisi (tek taraflı zayıflık) iki taraf arasındaki farkın %20–25’in, yön üstünlüğü %26–30’un üstünde olmasıdır.',
      'vHIT altı semisirküler kanalı değerlendirebilir. Normal VOR kazancı 0,76–0,80’in üstünde, kanallar arası asimetri %0–8’dir (cihaza göre değişir). Kalorik sonuçları normal olan hastalarda anormal vHIT bulguları görülebilir.',
      'Kaynak: Vestibüler Sistemin Değerlendirilmesi, VideoNistagmografi (sl. 30–35) ve vHIT (sl. 6, 14, 17–18).' ] },
    { t: 'BPPV (benign paroksismal pozisyonel vertigo)', p: [
      'Periferik kaynaklı vertigonun en yaygın nedenidir (%75–80). Vertigo ataklar hâlinde, pozisyona bağlı ve kısa sürelidir (10–15 sn ile 120 sn arası); provoke eden pozisyon sürdükçe azalır.',
      'Kanalitiazis: otokoniler kanalda serbesttir, endolenfle hareket ederek yerçekimiyle kupulayı büker (Epley). Kupulolitiazis: otokoniler kupulaya yapışır ve onu yerçekimine duyarlı hâle getirir; latent periyot ve yorulma görülmez.',
      'Kanallara göre görülme: posterior %80–85, horizontal %5–15, anterior %1–3.',
      'Dix-Hallpike (vertikal kanallar): baş 45° çevrilir, 30° ekstansiyona getirilir. Sağ posterior kanal kanalitiazisinde sağ Dix-Hallpike’ta yukarı vuran, torsiyonel bileşenli nistagmus görülür; 60 sn’den uzun sürerse kupulolitiazis ya da santral patoloji düşünülür. Horizontal kanal için head roll testi yapılır (geotropik ya da ageotropik nistagmus).',
      'Tedavi: posterior kanalda Epley manevrası (pozisyonlar arası 30 sn–1 dk) ya da Semont manevrası (kanalolitiaziste en az 30 sn; ders notunda kupulolitiazis için, pozisyonlar arası 2–3 dk; hızlı yapılır), horizontal kanal kanalitiazisinde Barbekü (BBQ) manevrası, horizontal kanal kupulolitiazisinde Casani manevrası. Ayrıntılar ve animasyonlar: Vestibüler Manevralar başlığı.',
      'Kaynak: Vestibüler Sistem ve Hastalıkları, BPPV (sl. 14–30); Aksoy ve Kabiş, Temel Vestibüler Rehabilitasyon (2020); Odyolojide Özel Durumlar, Vestibüler Sistem Bozuklukları (s. 465–467).' ] },
    { t: 'Yenidoğan işitme taraması', p: [
      'Tarama taburcu olmadan yapılır; 35 dB SPL klik uyaranla geçti/kaldı sonucu verir. Geçti sayılması için iki kulakta da geçti gerekir; en az bir kulakta kaldı, taramadan kaldı demektir.',
      'Sağlıklı yenidoğanda TEOAE ile taranır; kalan bebek en az 1 hafta sonra, 15 gün içinde yeniden taranır. İkinci kez kalan bebeğe tarama ABR yapılır; tarama ABR’den kalanlar tanısal değerlendirme için referans merkeze sevk edilir.',
      'Risk faktörü olan bebeklerde tarama ABR kullanılır: duyarlılığı ve özgüllüğü yüksektir ve işitme sinirini de değerlendirir.',
      'Yalancı pozitiflik için kabul edilebilir oran %4’tür. Nedenleri: dış kulak yolunda amniyon sıvısı ve doğum kalıntıları, orta kulakta sıvı, gürültülü ortam, personel hataları.',
      'Geç başlangıçlı ya da ilerleyici kayıp riski olan bebekler taramayı geçseler de izlenir (JCIH 2007: 24–30 ay arasında yeniden değerlendirme). Risk faktörleri Kütüphane → Şemalar → Yenidoğan taraması şemasında.',
      'Kaynak: İşitme Taramaları, 4.–5. ders (sl. 30–35) ve 6. ders (sl. 6–16).' ] },
    { t: 'Pediatrik davranışsal testler', p: [
      'Davranış gözlem odyometrisi: yaklaşık 0–4 aylık bebeklerde sese verilen kendiliğinden tepkiler gözlenir.',
      'Görsel pekiştireçli odyometri: sese baş çevirme ışıklı ya da hareketli oyuncakla ödüllendirilir; ders notlarında 5–36 ay (tabloda 5–24 ay) için verilir. 5–6 aylık bebekler başlarını ses kaynağına çevirebilir.',
      'Koşullandırılmış oyun odyometrisi: çocuğa sesi duyunca bir oyun hareketi (tahtaya çubuk geçirme, blok dizme vb.) öğretilir; 24 ay ve üzeri çocuklarda kullanılır.',
      'Kaynak: Davranışsal Testler, 5. hafta (davranış gözlem odyometrisi, sl. 4–5) ve 6. hafta (görsel pekiştireç ve oyun odyometrisi).' ] },
    { t: 'Tinnitus, hiperakuzi ve mizofoni', p: [
      'Tinnitus: dış uyaran olmaksızın ses algısıdır; fantom bir algıdır (Jastreboff 1995).',
      'Hiperakuzi: normal seslere karşı yaşanan aşırı duyarlılıktır.',
      'Mizofoni: işitsel sistemde anormal ve yüksek bir aktivasyon olmadan, limbik ve otonom sinir sisteminin sese anormal tepki göstermesidir. Mizofonide işitsel ve limbik yapılar arasındaki bağlantılar artmışken hiperakuzide normaldir; mizofoni ile işitme eşikleri arasında bağlantı yoktur.',
      'Tedaviler tinnitus sinyalini azaltmaya ya da tinnitusa gelişen tepkileri azaltmaya yöneliktir. Tinnitus yeniden eğitim terapisi (TRT) nörofizyolojik modele dayanır ve tinnitusa alışmayı (habituasyon) amaçlar; bilişsel davranışçı terapi tinnitusun duygusal sonuçlarını hedefler.',
      'Kaynak: Tinnitus-Hiperakuzi, 1. ders (sl. 4–5), 4. ders (sl. 2, 42), 7. ders (sl. 2–8); Davranışsal Testler 04.12.2023 (sl. 3).' ] }
  ];
  // Koddaki temel notlar da yönetici tarafından düzenlenebilir (anahtar: not.<sıra>). Sırayı değiştirme.
  var NOT_ALAN = [{ f: 't', ad: 'Başlık' }, { f: 'p', ad: 'Maddeler (her satıra bir madde)', cok: true }];
  NOTES.forEach(function (n, i) { n.key = 'not.' + i; editable(n, ['t', 'p']); });
  /* Vestibüler Manevralar (2026-11-26): manevra/manevra-veri.js. Ders notlarında değil, Kütüphane'de kendi sayfasında
     (#manevralar; her manevra #manevra/<kimlik>, not sayfası görünümüyle açılır). Her biri "man.<kimlik>" anahtarlı; animasyonlu olanlarda
     her çeşidin adımları a_<çeşit> (satır: "kısa ad | açıklama | süre"), çeşit adları c_<çeşit>. Animasyon yazıları man.metin. */
  var MV = window.MANEVRA_VERI, MAN_NOTES = [], MAN_METIN = null;
  if (MV) {
    MAN_NOTES = MV.sira.filter(function (id) { return MV.notlar[id]; }).map(function (id) {
      var d = MV.notlar[id], n = { t: d.t, p: d.p.slice(), key: 'man.' + id, man: id, cesitler: [] }, alan = ['t', 'p'];
      Object.keys(d.a || {}).forEach(function (c) { n['a_' + c] = d.a[c].slice(); n['c_' + c] = (d.cesit || {})[c] || c; n.cesitler.push(c); alan.push('a_' + c, 'c_' + c); });
      editable(n, alan); return n;
    });
    MAN_METIN = Object.assign({ key: 'man.metin' }, MV.metin); editable(MAN_METIN, Object.keys(MV.metin));
  }
  /* Konu başlıkları (grupları). Yönetici ekler, adını değiştirir, siler (Ders notları sayfasındaki yönetici paneli).
     Kayıt: Firestore ayar/notGruplari -> { gruplar: [{ id, ad, notlar: [not anahtarı, ...] }], digerAd, guncelleme }.
     Belge yoksa aşağıdaki varsayılan başlıklar kullanılır (adları eski icerik/not.gruplar düzenlemesiyle değişmiş olabilir).
     Hiçbir başlıkta olmayan notlar (yöneticinin yeni eklediği ya da başlığı silinen notlar) en sonda "Diğer notlar" altında. */
  var NOT_GRUPLARI = [
    { id: 'temel', notlar: [0, 1, 3, 4, 8] },
    { id: 'ayirici', notlar: [9] },
    { id: 'immitans', notlar: [2, 7] },
    { id: 'elektro', notlar: [5, 6, 10, 11] },
    { id: 'vestibuler', notlar: [12, 13, 14] },
    { id: 'pediatrik', notlar: [15, 16] },
    { id: 'tinnitus', notlar: [17] }
  ];
  var GRUP_AD = { key: 'not.gruplar', temel: 'Temel odyometri', ayirici: 'Ayırıcı tanı testleri', immitans: 'İmmitansmetri', elektro: 'Elektrofizyoloji',
    vestibuler: 'Vestibüler değerlendirme', pediatrik: 'Pediatrik odyoloji ve tarama', tinnitus: 'Tinnitus ve ses toleransı', eklenen: 'Diğer notlar' };
  editable(GRUP_AD, ['temel', 'ayirici', 'immitans', 'elektro', 'vestibuler', 'pediatrik', 'tinnitus', 'eklenen']);
  var GRUP_BELGESI = 'ayar/notGruplari', GRUP_EN_COK = 30, GRUP_AD_SINIRI = 60;
  var notDuzen = null;   // Firestore'daki başlık düzeni (yoksa varsayılan)

  // Not anahtarı: koddaki notlar "not.<sıra>", yöneticinin eklediği notlar "nd.<belge kimliği>". Adres: #not/<anahtar>.
  function tumNotlar() { return NOTES.concat(customNotes); }
  // Not sayfasında açılabilenler: ders notları + Vestibüler Manevralar (favori ve "kaldığın yer" için de)
  function notBul(key) { var l = tumNotlar().concat(MAN_NOTES); for (var i = 0; i < l.length; i++) if (l[i].key === key) return l[i]; return null; }
  function duzenOku(d) {   // Firestore'dan geleni denetle
    if (!d || !Array.isArray(d.gruplar)) return null;
    var g = d.gruplar.filter(function (x) { return x && typeof x.id === 'string' && typeof x.ad === 'string' && Array.isArray(x.notlar); })
      .slice(0, GRUP_EN_COK).map(function (x) { return { id: x.id.slice(0, 40), ad: x.ad.slice(0, GRUP_AD_SINIRI), notlar: x.notlar.filter(function (k) { return typeof k === 'string'; }) }; });
    return { gruplar: g, digerAd: typeof d.digerAd === 'string' && d.digerAd.trim() ? d.digerAd.slice(0, GRUP_AD_SINIRI) : '' };
  }
  function gruplar() {
    if (notDuzen) return notDuzen.gruplar;
    return NOT_GRUPLARI.map(function (g) { return { id: g.id, ad: GRUP_AD[g.id], notlar: g.notlar.map(function (i) { return 'not.' + i; }) }; });
  }
  function digerAd() { return (notDuzen && notDuzen.digerAd) || GRUP_AD.eklenen; }
  // Ekranda gösterilecek gruplar: her başlık kendi notlarıyla, sonda başlıksız notlar. Bir not yalnızca ilk başlığında görünür.
  function grupluNotlar() {
    var kullanildi = {};
    var l = gruplar().map(function (g) {
      var n = g.notlar.map(notBul).filter(function (x) { if (!x || kullanildi[x.key]) return false; kullanildi[x.key] = true; return true; });
      return { id: g.id, ad: g.ad, notlar: n };
    });
    l.push({ id: '', ad: digerAd(), notlar: tumNotlar().filter(function (x) { return !kullanildi[x.key]; }) });
    return l;
  }
  function notunGrubu(key) {
    var g = gruplar(); for (var i = 0; i < g.length; i++) if (g[i].notlar.indexOf(key) !== -1) return g[i].id;
    return '';
  }
  function svgOk() {
    var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'satir-ok');
    var p = document.createElementNS(NS, 'path'); p.setAttribute('d', 'M9 5l7 7-7 7'); s.appendChild(p); return s;
  }
  function renderNotes(q) {
    var box = $('notes-list');
    var qq = araNormal(q || '');
    var bloklar = grupluNotlar().map(function (g) {
      var l = g.notlar.filter(function (n) { return !qq || araNormal(n.t + ' ' + n.p.join(' ')).indexOf(qq) !== -1; });
      if (!l.length) return null;
      return h('div', { 'class': 'stack not-grup' }, [
        h('h3', { 'class': 'not-grup-bas', text: g.ad + ' · ' + l.length + ' not' }),
        h('div', { 'class': 'satir-liste' }, l.map(function (n) {
          return h('a', { 'class': 'satir', href: '#not/' + encodeURIComponent(n.key) }, [h('span', { 'class': 'satir-ad', text: n.t }), svgOk()]);
        }))
      ]);
    }).filter(Boolean);
    if (!bloklar.length) box.replaceChildren(h('div', { 'class': 'empty', text: 'Bu aramayla eşleşen not yok.' }));
    else box.replaceChildren.apply(box, bloklar);
    grupYonetCiz();
  }

  /* Yönetici: başlıkları kaydet. Her değişiklikte bütün düzen tek belgeye yazılır. */
  function grupMesaj(t, hata) { var m = $('grup-msg'); m.textContent = t || ''; m.className = 'msg' + (hata ? ' err' : ''); }
  function grupKaydet(liste, diger) {
    if (!dbRef) { grupMesaj('Veri deposuna ulaşılamıyor.', true); return Promise.reject(new Error('db yok')); }
    var v = { gruplar: liste.map(function (g) { return { id: g.id, ad: g.ad, notlar: g.notlar.slice() }; }), digerAd: diger, guncelleme: Date.now() };
    return dbRef.doc(GRUP_BELGESI).set(v).then(function () { grupMesaj('Kaydedildi.'); }, function (e) {
      grupMesaj('Kaydedilemedi. Düzenleme yetkin olmayabilir ya da bağlantı yok.', true); throw e;
    });
  }
  function kopya() { return gruplar().map(function (g) { return { id: g.id, ad: g.ad, notlar: g.notlar.slice() }; }); }
  var grupSilHazir = null, grupSilZaman = null;
  function grupYonetCiz() {
    var kutu = $('grup-liste');
    if (!canEdit) { kutu.replaceChildren(); return; }
    var say = {}; grupluNotlar().forEach(function (g) { say[g.id] = g.notlar.length; });
    function satir(g, diger) {
      var id = 'grup-ad-' + (diger ? 'diger' : g.id);
      var giris = h('input', { id: id, type: 'text', maxlength: String(GRUP_AD_SINIRI) });
      giris.value = diger ? digerAd() : g.ad;
      var kaydet = h('button', { 'class': 'btn', type: 'button', text: 'Kaydet' });
      kaydet.addEventListener('click', function () {
        var ad = giris.value.trim();
        if (!ad) { grupMesaj('Başlık adı boş olamaz.', true); return; }
        var l = kopya();
        if (!diger) l.forEach(function (x) { if (x.id === g.id) x.ad = ad; });
        grupKaydet(l, diger ? ad : digerAd()).catch(function () {});
      });
      var parca = [h('div', { 'class': 'fld' }, [h('label', { 'for': id, text: (diger ? 'Başlıksız notlar' : 'Başlık') + ' · ' + (say[diger ? '' : g.id] || 0) + ' not' }), giris]), kaydet];
      if (!diger) {
        var hazir = grupSilHazir === g.id;
        var sil = h('button', { 'class': 'btn' + (hazir ? ' tehlike' : ''), type: 'button', text: hazir ? 'Emin misin? Sil' : 'Sil' });
        sil.addEventListener('click', function () {
          if (grupSilHazir !== g.id) {
            grupSilHazir = g.id; clearTimeout(grupSilZaman);
            grupSilZaman = setTimeout(function () { grupSilHazir = null; grupYonetCiz(); }, 4000);
            grupYonetCiz(); return;
          }
          grupSilHazir = null; clearTimeout(grupSilZaman);
          grupKaydet(kopya().filter(function (x) { return x.id !== g.id; }), digerAd()).catch(function () {});
        });
        parca.push(sil);
      }
      return h('div', { 'class': 'grup-satir' }, parca);
    }
    var l = gruplar().map(function (g) { return satir(g, false); });
    l.push(satir(null, true));
    kutu.replaceChildren.apply(kutu, l);
    grupSecenekleri($('an-grup'), $('an-grup').value || (gruplar()[0] ? gruplar()[0].id : ''));
  }
  // Başlık seçme kutusu (not ekleme formu ve not sayfası): başlıklar + "Diğer notlar" (boş değer).
  function grupSecenekleri(sel, secili) {
    sel.replaceChildren.apply(sel, gruplar().map(function (g) { return h('option', { value: g.id, text: g.ad }); }).concat([h('option', { value: '', text: digerAd() })]));
    sel.value = secili;
    if (sel.value !== secili) sel.value = '';
  }
  // Notu bir başlığa taşı (diğer başlıklardan çıkarılır). grupId boşsa "Diğer notlar".
  function notuTasi(key, grupId) {
    var l = kopya();
    l.forEach(function (g) { g.notlar = g.notlar.filter(function (k) { return k !== key; }); if (g.id === grupId) g.notlar.push(key); });
    return grupKaydet(l, digerAd());
  }
  $('grup-ekle').addEventListener('click', function () {
    var ad = $('grup-yeni').value.trim();
    if (!ad) { grupMesaj('Önce başlığın adını yaz.', true); return; }
    var l = kopya();
    if (l.length >= GRUP_EN_COK) { grupMesaj('En çok ' + GRUP_EN_COK + ' başlık olabilir.', true); return; }
    l.push({ id: 'g' + Date.now().toString(36), ad: ad.slice(0, GRUP_AD_SINIRI), notlar: [] });
    grupKaydet(l, digerAd()).then(function () { $('grup-yeni').value = ''; grupMesaj('Başlık eklendi. Not eklerken ya da notun sayfasından bu başlığı seçebilirsin; boş başlık listede görünmez.'); }, function () {});
  });

  /* Not sayfası. Favoriler ve "kaldığın yer" yalnızca bu cihazda (localStorage). */
  var acikNot = null;
  function yerelOku(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function yerelYaz(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  // raf.js için: favori not anahtarları ve not listesi (anahtar, ad)
  window.OdyoUI.notBilgi = function () { return { fav: favoriler(), notlar: tumNotlar().map(function (n) { return { key: n.key, t: n.t }; }) }; };
  function favoriler() { try { var a = JSON.parse(yerelOku('odybot:favoriNotlar') || '[]'); return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string'; }) : []; } catch (e) { return []; } }
  function favoriMi(key) { return favoriler().indexOf(key) !== -1; }
  function favoriDegistir(key) {
    var l = favoriler(), i = l.indexOf(key);
    if (i === -1) l.push(key); else l.splice(i, 1);
    yerelYaz('odybot:favoriNotlar', JSON.stringify(l));
    bildir('odyo:favori', l);   // giriş yapmış üyede uye.js hesaba da yazar
  }
  // Hesaptan gelen favoriler (uye.js yerel kopyayı yazdıktan sonra haber verir)
  window.addEventListener('odyo:favori-yuklendi', function () { if (gorunen === 'anasayfa') anaCiz(); if (gorunen === 'not-sayfa') notSayfaCiz(); });
  function notSayfaCiz() {
    var n = acikNot && notBul(acikNot), govde = $('not-govde');
    $('not-yildiz').hidden = !n;
    if (!n) {
      $('not-baslik').textContent = 'Ders notu';
      govde.replaceChildren(h('p', { 'class': 'meta', text: customNotes.length || dbRef ? 'Bu not bulunamadı. Silinmiş olabilir.' : 'Yükleniyor…' }));
      return;
    }
    $('not-baslik').textContent = n.t;
    $('not-geri').querySelector('.gizli-yazi').textContent = n.man ? 'Geri: ' + $('mv-liste-baslik').textContent : 'Geri: Ders notları';
    var fav = favoriMi(n.key);
    $('not-yildiz').setAttribute('aria-pressed', fav ? 'true' : 'false');
    $('not-yildiz').setAttribute('aria-label', fav ? 'Favorilerden çıkar' : 'Favorilere ekle');
    var admin = null, grupSec = null, anim = null, metinAdmin = null;
    if (n.man) anim = manevraAnim(n);
    if (canEdit && n.man) admin = adminPart(n.key, n, NOT_ALAN.concat([].concat.apply([], n.cesitler.map(function (c) {
      return [{ f: 'c_' + c, ad: 'Çeşidin adı (' + c + ')' }, { f: 'a_' + c, ad: 'Adımlar: ' + n['c_' + c] + ' (her satır: kısa ad | açıklama | gerçek süre; satır sayısı değişmez)', cok: true }];
    }))), 'Bu notu düzenle');
    else if (canEdit && n.key.indexOf('not.') === 0) admin = adminPart(n.key, n, NOT_ALAN, 'Bu notu düzenle');
    else if (canEdit) admin = h('div', { 'class': 'admin-bar' }, [h('a', { 'class': 'linkbtn', href: '#notlar', text: 'Ders notları sayfasındaki yönetici panelinde düzenle' })]);
    if (canEdit && !n.man) {   // yönetici: notun konu başlığı (manevralar ders notu başlıklarına girmez)
      var sel = h('select', { id: 'not-grup-sec' });
      grupSecenekleri(sel, notunGrubu(n.key));
      var gm = h('div', { 'class': 'msg', role: 'status' });
      sel.addEventListener('change', function () {
        notuTasi(n.key, sel.value).then(function () { gm.textContent = 'Başlık değişti.'; gm.className = 'msg'; },
          function () { gm.textContent = 'Kaydedilemedi.'; gm.className = 'msg err'; });
      });
      grupSec = h('div', { 'class': 'fld not-grup-sec' }, [h('label', { 'for': 'not-grup-sec', text: 'Konu başlığı (yönetici)' }), sel, gm]);
    }
    govde.replaceChildren.apply(govde, [anim, h('ul', { 'class': 'not-maddeler' }, n.p.map(function (x) { return h('li', { text: x }); })), grupSec, admin, metinAdmin].filter(Boolean));
    if (anim && manAnim.api) manAnim.api.goster();
  }
  /* Manevra animasyonu (manevra/manevra.js). Aynı not açıkken yeniden çizimde aynı animasyon korunur (yönetici düzenlemesi
     ya da metinler gelince baştan başlamasın). */
  var manAnim = { key: null, kutu: null, api: null };
  function manAdimlar(n, c) {
    var l = n['a_' + c] || [], d = n._def['a_' + c] || [];
    return d.map(function (v, i) { var x = String(l[i] || v).split('|').map(function (s) { return s.trim(); }); return { k: x[0] || String(i + 1), a: x[1] || '', s: x[2] || '' }; });
  }
  function manevraAnim(n) {
    if (!window.Manevra || !window.ManevraHesap || !window.ManevraHesap.MANEVRA[n.man]) return null;
    if (manAnim.key === n.key && manAnim.kutu) { manAnim.api.yenile(); return manAnim.kutu; }
    var kutu = h('div', { 'class': 'mv-kap' });
    manAnim = { key: n.key, kutu: kutu, api: null };
    manAnim.api = window.Manevra.kur(kutu, n.man, { metin: function () { return MAN_METIN; }, adimlar: function (c) { return manAdimlar(n, c); }, cesitAd: function (c) { return n['c_' + c] || c; } });
    return kutu;
  }
  $('not-yildiz').addEventListener('click', function () { if (acikNot) { favoriDegistir(acikNot); notSayfaCiz(); } });
  var notGeldigi = null;
  $('not-geri').addEventListener('click', function () {
    if (notGeldigi !== null && history.length > 1) history.back(); else location.hash = acikNot && acikNot.indexOf('man.') === 0 ? '#manevralar' : '#notlar';
  });
  function notAc(key) {
    acikNot = key;
    if (notBul(key)) { yerelYaz('odybot:sonNot', key); try { window.dispatchEvent(new CustomEvent('odyo:gezildi', { detail: { t: 'not', k: key } })); } catch (e) {} }
    notSayfaCiz();
  }

  /* Kütüphane → Vestibüler Manevralar listesi (#manevralar): değerlendirme testleri, tedavi manevraları, ayrıca */
  function manevraListe() {
    var kutu = $('mv-liste-kutu'); if (!kutu || !MAN_NOTES.length) return;
    var MH = window.ManevraHesap, bolum = { test: [], tedavi: [], diger: [] };
    MAN_NOTES.forEach(function (n) { bolum[MH && MH.MANEVRA[n.man] ? (MH.MANEVRA[n.man].test ? 'test' : 'tedavi') : 'diger'].push(n); });
    kutu.replaceChildren.apply(kutu, ['test', 'tedavi', 'diger'].filter(function (b) { return bolum[b].length; }).map(function (b) {
      return h('div', { 'class': 'stack not-grup' }, [
        h('h3', { 'class': 'not-grup-bas', text: MAN_METIN['liste_' + b] }),
        h('div', { 'class': 'satir-liste' }, bolum[b].map(function (n) {
          return h('a', { 'class': 'satir', href: '#manevra/' + encodeURIComponent(n.man) }, [h('span', { 'class': 'satir-ad', text: n.t }), svgOk()]);
        }))
      ]);
    }));
    var ad = $('mv-liste-admin');
    fill(ad, [canEdit && MAN_METIN ? adminPart('man.metin', MAN_METIN, Object.keys(MV.metin).map(function (f) { return { f: f, ad: 'Yazı: ' + f, cok: MV.metin[f].length > 60 }; }), 'Bölüm başlıklarını ve animasyon yazılarını düzenle') : null]);
  }

  /* Kütüphane → Klinik cihazlar (#klinikcihaz, klinik-cihaz.js): yazılar kc.metin, türler kc.tur.<id>, cihazlar kc.<id> */
  var KC = window.KLINIK_CIHAZ_VERI;
  var KC_METIN = [{ f: 'baslik', ad: 'Sayfa başlığı' }, { f: 'lead', ad: 'Giriş yazısı', cok: true }, { f: 'tumu', ad: 'Süzgeç: tümü' }, { f: 'ozellikler', ad: '"Öne çıkan özellikler"' }, { f: 'cizimNot', ad: 'Çizim altı notu' },
    { f: 'neOlcer', ad: '"Bu cihaz türü ne yapar?"' }, { f: 'kaynak', ad: '"Kaynak"' }, { f: 'not', ad: 'Alttaki not', cok: true }, { f: 'kaynakNot', ad: 'Kaynak satırı', cok: true }];
  var KC_TUR = [{ f: 'ad', ad: 'Tür adı' }, { f: 'aciklama', ad: 'Açıklama', cok: true }];
  var KC_CIHAZ = [{ f: 'ad', ad: 'Model adı' }, { f: 'uretici', ad: 'Üretici' }, { f: 'ozet', ad: 'Kısa tanım' }, { f: 'ozellikler', ad: 'Özellikler (her satır bir madde)', cok: true }, { f: 'kaynak', ad: 'Kaynak' }];
  if (KC) {
    KC.metin.key = 'kc.metin'; editable(KC.metin, KC_METIN.map(function (a) { return a.f; }));
    KC.turler.forEach(function (t) { t.key = 'kc.tur.' + t.id; editable(t, KC_TUR.map(function (a) { return a.f; })); });
    KC.cihazlar.forEach(function (c) { c.key = 'kc.' + c.id; editable(c, KC_CIHAZ.map(function (a) { return a.f; })); });
  }
  function klinikCihazCiz() {
    if (!KC || !window.KlinikCihaz) return;
    applyOv(KC.metin.key, KC.metin);
    KC.turler.forEach(function (t) { applyOv(t.key, t); });
    KC.cihazlar.forEach(function (c) { applyOv(c.key, c); });
    var M = KC.metin;
    $('kc-baslik').textContent = M.baslik; $('kc-lead').textContent = M.lead; $('kc-not').textContent = M.not; $('kc-kaynak').textContent = M.kaynakNot;
    window.KlinikCihaz.ciz({ kok: $('kc-kok'), duzen: function (k) {
      var o = k.indexOf('kc.tur.') === 0 ? KC.turler.filter(function (t) { return t.key === k; })[0] : KC.cihazlar.filter(function (c) { return c.key === k; })[0];
      return o ? adminPart(o.key, o, k.indexOf('kc.tur.') === 0 ? KC_TUR : KC_CIHAZ, 'Düzenle') : null;
    } });
    fill($('kc-admin'), [adminPart(M.key, M, KC_METIN, 'Sayfa yazılarını düzenle')]);
  }
  klinikCihazCiz();

  /* Kütüphane → Alıştırmalar ve araçlar (2026-12-08, alistirma/): odyogram okuma, ABR işaretleme, soru bankası, SD/SRT.
     Yazılar alistirma-veri.js; yönetici icerik/al.<id> ile düzenler (alanlar veriden otomatik). Ekranı alistirma/alistirma.js çizer. */
  var ALV = window.ALISTIRMA_VERI;
  function alAlanlar(o) { return Object.keys(o).filter(function (f) { return f !== 'key' && f !== '_def' && typeof o[f] === 'string'; }); }
  if (ALV) Object.keys(ALV).forEach(function (k) { ALV[k].key = 'al.' + k; editable(ALV[k], alAlanlar(ALV[k])); });
  function refreshAlistirma() { if (ALV) Object.keys(ALV).forEach(function (k) { applyOv(ALV[k].key, ALV[k]); }); }
  // alistirma.js için: sayfa yazılarının düzenleme düğmesi ve yöneticinin eklediği içerik belgeleri (ör. sb.soru.*)
  window.OdyoUI.duzenParcasi = function (key, obj, label) {
    return adminPart(key, obj, alAlanlar(obj._def || obj).map(function (f) { var v = String((obj._def || obj)[f] || ''); return { f: f, ad: f, cok: v.length > 60 || v.indexOf(String.fromCharCode(10)) >= 0 }; }), label);
  };
  window.OdyoUI.icerikOnek = function (on) { return Object.keys(overrides).filter(function (k) { return k.indexOf(on) === 0; }).sort().map(function (k) { return { anahtar: k, alanlar: overrides[k] }; }); };

  function refreshNotes() {
    refreshAlistirma();
    NOTES.forEach(function (n) { applyOv(n.key, n); });
    MAN_NOTES.forEach(function (n) { applyOv(n.key, n); });
    if (MAN_METIN) applyOv(MAN_METIN.key, MAN_METIN);
    manevraListe();
    klinikCihazCiz();
    applyOv(GRUP_AD.key, GRUP_AD);
    renderNotes($('n-ara').value);
    if (acikNot) notSayfaCiz();
  }
  $('n-ara').addEventListener('input', function () { renderNotes($('n-ara').value); });
  renderNotes('');

  // Arama için harf sadeleştirme: büyük/küçük harf ve Türkçe karakter farkı gözetilmez ("isitme" = "İşitme").
  function araNormal(s) {
    return String(s).toLocaleLowerCase('tr').replace(/[ıİ]/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/â/g, 'a').replace(/\s+/g, ' ').trim();
  }

  /* ---------- depo segmented control ---------- */
  // 3D artık Görsel depo'da değil, kendi sayfasında (#3d). Üstte 3 düğme: Şemalar, İşitme cihazları, İşitsel implantlar.
  // Şemalar'ın içinde alt düğmeler: işitme yolağı, refleks arkı, yenidoğan taraması (o da iki akış şeması).
  // secici: düğme kimliği onEk+ad, panel kimliği panelEk+ad; yalnızca seçilenin paneli görünür.
  function secici(adlar, onEk, panelEk, sonra) {
    function sec(which) {
      adlar.forEach(function (s) {
        $(onEk + s).setAttribute('aria-pressed', s === which ? 'true' : 'false');
        $(panelEk + s).hidden = s !== which;
      });
      if (sonra) sonra(which);
    }
    adlar.forEach(function (s) { $(onEk + s).addEventListener('click', function () { sec(s); }); });
    return sec;
  }
  var seg = secici(['sema', 'isitme', 'implant'], 'seg-', 'p-', function (which) {
    $('cihaz-alt').hidden = which === 'sema';   // ortak not iki cihaz panelinin altında
    depoBaslik(which);
  });
  // 4. adım (2026-11-21): Kütüphane'den her bölüm tek başına açılır; üstteki üçlü geçiş gizli, başlık bölümün adı
  // (Kütüphane kartındaki ad, yönetici düzenler: kutuphane.sema.ad, kutuphane.isitme.ad, kutuphane.implant.ad).
  function depoBaslik(which) {
    var k = document.querySelector('#kutuphane a[href="#depo/' + which + '"] strong');
    $('depo-bas').textContent = k ? k.textContent : $('seg-' + which).textContent;
    if (typeof basRengi === 'function') basRengi();
  }
  window.addEventListener('odyo:metinler', function () { var a = document.querySelector('#depo .depo-seg [aria-pressed="true"]'); if (a) depoBaslik(a.id.replace('seg-', '')); });
  var altSec = secici(['yolak', 'refleks', 'tarama', 'hafiza', 'vor'], 'alt-', 'p-');
  var trSec = secici(['a', 'b'], 'tr-', 'tp-');
  // Görsel depo içinde bir yere git (ana sayfadaki arama ve hızlı erişim): #depo/isitme, #depo/implant, #depo/sema,
  // #depo/yolak/<id>, #depo/refleks/<id>, #depo/tarama/<id>, #depo/cihaz/<id>. Hedef ekrana kaydırılır ve kısa süre vurgulanır.
  function vurgula(el) {
    if (!el) return;
    try { el.scrollIntoView({ block: 'center' }); } catch (e) {}
    el.classList.remove('vurgu'); void el.offsetWidth; el.classList.add('vurgu');
    setTimeout(function () { el.classList.remove('vurgu'); }, 1600);
  }
  function depoGit(p) {
    var a = p[0], id = p[1];
    if (a === 'isitme' || a === 'implant' || a === 'sema') { seg(a); return; }
    if (a === 'yolak' && byId[id]) { seg('sema'); altSec('yolak'); select(id); vurgula($('detail')); return; }
    if (a === 'refleks' && RNODES.some(function (n) { return n.id === id; })) { seg('sema'); altSec('refleks'); rselect(id); vurgula($('detail-r')); return; }
    if (a === 'tarama' && TNODES[id]) {
      var o = TA.sira.indexOf(id) !== -1 ? TA : TB;
      seg('sema'); altSec('tarama'); trSec(o === TA ? 'a' : 'b'); tsec(o, id); vurgula(o.detay); return;
    }
    if (a === 'hafiza') { seg('sema'); altSec('hafiza'); if (HNODES[id]) { tsec(HF, id); vurgula(HF.detay); } return; }
    if (a === 'vor') { seg('sema'); altSec('vor'); if (VNODES[id]) { vorSecim(id); vurgula($('detail-vor')); } return; }
    if (a === 'cihaz') {
      var d = DEVICES.filter(function (x) { return x.id === id; })[0];
      if (!d) return;
      seg(d.grup); vurgula(document.querySelector('[data-cihaz="' + id + '"]'));
    }
  }

  /* ---------- Özellik gizleme (2026-12-08, proje sahibinin isteği) ----------
     Yönetici Yönetim paneli → Ayarlar → "Özellikleri gizle"den bir kartı herkesten gizler: Firestore ayar/gizli { adresler: ['#seslab/test', ...], guncelleme }
     (kural değişmedi: ayar/{id} herkes okur, yalnızca yönetici yazar). Gizlenen özelliğin kartı, bağlantıları ve arama sonuçları kaybolur;
     adres doğrudan yazılsa da açılmaz (route → bir üst sayfa). Yönetici her şeyi görür; gizli kartlar onda soluk ve "Gizli" etiketli.
     Son liste cihazda saklanır (odybot:gizliOzellik), açılışta gizli kart bir an görünmesin. */
  var OZ_SAKLA = 'odybot:gizliOzellik';
  var OZ_EK = {   // bir kartın sahip olduğu başka adresler (derin bağlantılar)
    '#notlar': ['#not'], '#manevralar': ['#manevra'],
    '#depo/sema': ['#depo/yolak', '#depo/refleks', '#depo/tarama', '#depo/hafiza', '#depo/vor']
  };
  var OZ_OGE = { '#sozluk': ['#ana-gt'], '#notlar': ['.raf-tur-not'],   // adres dışında gizlenecek sayfa parçaları
    // 2026-12-09: sayfası olmayan özellikler (sanal adres #oz/...; yalnızca bu listede anahtar olarak kullanılır)
    '#oz/sonraf': ['.raf-tur-son'],
    '#oz/favori': ['.kart-yildiz', '.vd-yildiz', '.v-fav-rozet', '#v-suzgec', '.raf-tur-fav'],
    '#oz/surum': ['#ayar-surum', '.ay-son[data-k="ayar.surum.not"]'] };
  var ozGizliL = [];
  try { var ozS = JSON.parse(localStorage.getItem(OZ_SAKLA) || 'null'); if (Array.isArray(ozS)) ozGizliL = ozS.map(String); } catch (e) {}
  function ozYonetici() { return !!(window.OdyoUI && window.OdyoUI.yonetici); }
  function ozAdresler(k) { return [k].concat(OZ_EK[k] || []); }
  // Bu adres gizli bir özelliğe mi ait? (yönetici ayrımı yapmaz)
  function ozGizli(adres) {
    if (!ozGizliL.length || !adres) return false;
    adres = String(adres); if (adres.charAt(0) !== '#') adres = '#' + adres;
    var c = /^#depo\/cihaz\/([^/]+)/.exec(adres);   // cihaz kartı: hangi panelde (işitme cihazı / implant)
    if (c && typeof DEVICES !== 'undefined' && DEVICES) { var d = DEVICES.filter(function (x) { return x.id === c[1]; })[0]; if (d) adres = '#depo/' + (d.grup === 'implant' ? 'implant' : 'isitme'); }
    return ozGizliL.some(function (k) { return ozAdresler(k).some(function (a) { return adres === a || adres.indexOf(a + '/') === 0; }); });
  }
  function ozUst(t) {   // gizli sayfaya gelen kullanıcı nereye gitsin
    var b = t.split('/')[0];
    if ((b === 'seslab' || b === '3d') && t !== b && !ozGizli('#' + b)) return '#' + b;
    return b === 'xox' ? '#anasayfa' : '#kutuphane';
  }
  function ozStil() {
    var st = document.getElementById('oz-gizli-stil');
    if (!st) { st = document.createElement('style'); st.id = 'oz-gizli-stil'; document.head.appendChild(st); }
    var sec = [];
    ozGizliL.forEach(function (k) {
      ozAdresler(k).forEach(function (a) { var q = a.replace(/"/g, ''); sec.push('a[href="' + q + '"]', 'a[href^="' + q + '/"]'); });
      (OZ_OGE[k] || []).forEach(function (s) { sec.push(s); });
    });
    if (!sec.length) { st.textContent = ''; return; }
    // Yönetici: gizli kartlar soluk + "Gizli" etiketi; diğerleri: hiç görünmez
    st.textContent = ozYonetici()
      ? sec.map(function (s) { return 'html ' + s; }).join(',') + '{opacity:.55}'
      : sec.join(',') + '{display:none!important}';
    document.querySelectorAll('[data-oz-gizli]').forEach(function (e) { e.removeAttribute('data-oz-gizli'); });
    if (ozYonetici()) document.querySelectorAll('a.sl-secim-kart, a.mola').forEach(function (a) { if (ozGizli(a.getAttribute('href'))) a.setAttribute('data-oz-gizli', ''); });
  }
  function ozUygula(liste) {
    ozGizliL = (Array.isArray(liste) ? liste : []).map(String);
    ozStil();
    if (!ozYonetici() && ozGizli(location.hash)) route();   // şu an açık olan sayfa gizlendiyse çık
    bildir('odyo:ozellik-gizli', ozGizliL.slice());
  }
  window.OdyoUI.ozellikGizli = function (adres) { return adres ? ozGizli(adres) : ozGizliL.slice(); };
  // Yönetim panelindeki liste: gizlenebilecek özellikler, koddaki sırayla
  window.OdyoUI.ozellikler = function () {
    var l = [];
    function ekle(grup, secici) {
      document.querySelectorAll(secici).forEach(function (a) {
        var st = a.querySelector('strong, b'); l.push({ grup: grup, git: a.getAttribute('href'), ad: st ? st.textContent.trim() : a.getAttribute('href') });
      });
    }
    var kp = document.querySelector('#kutuphane .kp-kartlar');
    if (kp) {   // Kütüphane sırası değişmiş olabilir: koddaki sıra kutuphaneKartlar'dan
      var kk = window.OdyoUI.kutuphaneKartlar ? window.OdyoUI.kutuphaneKartlar() : [];
      kk.forEach(function (k) { l.push({ grup: 'Kütüphane', git: k.git, ad: k.ad }); });
    }
    ekle('Ses laboratuvarı', '#sl-secim > a.sl-secim-kart');
    ekle('3D modeller', '#uc-liste-kutu .uc-liste > a.sl-secim-kart');
    ekle('Ana sayfa', '#anasayfa a.mola');
    // Sayfası olmayan özellikler (2026-12-09): yazılar #oz-metinler (yönetici düzenler)
    [['#oz/sonraf', 'sonraf'], ['#oz/favori', 'favori'], ['#oz/surum', 'surum']].forEach(function (x) {
      var e = document.querySelector('#oz-metinler [data-m="' + x[1] + '"]'), g = document.querySelector('#oz-metinler [data-m="grup"]');
      l.push({ grup: g ? g.textContent.trim() : 'Ana sayfa, Vakalarım ve Ayarlar', git: x[0], ad: e ? e.textContent.trim() : x[1] });
    });
    return l;
  };
  ozStil();
  window.addEventListener('odyo:yetki', function () { ozStil(); if (!ozYonetici() && ozGizli(location.hash)) route(); });

  /* ---------- tabs ---------- */
  // 'uc-boyut' = 3D sayfası; adresi #3d. Alt çubukta sekmesi yok, o sırada Ana sayfa seçili görünür.
  // Alt sayfalar (2026-11-17): 'duyurular' (tam liste), 'not-sayfa' (#not/<anahtar>). Alt çubukta sekmeleri yok; bağlı oldukları sekme seçili görünür.
  var TABS = ['anasayfa', 'depo', 'odybot', 'notlar', 'vakalarim', 'ayarlar', 'giris', 'hesap', 'uc-boyut', 'duyurular', 'not-sayfa', 'seslab', 'sozluk', 'kutuphane', 'topluluk', 'yasal', 'manevralar', 'yonetim', 'xox', 'odyodetect', 'klinikcihaz', 'odyoalistirma', 'abralistirma', 'sorubankasi', 'sdsrt', 'hesaplayicilar'];
  // 4. adım (2026-11-21): Görsel depo, Ders notları ve Terimler sözlüğü alt çubukta Kütüphane'nin altında
  // 2026-12-03: 3D modeller ve Ses laboratuvarı ana sayfadan Kütüphane'ye taşındı.
  var UST_SEKME = { 'uc-boyut': 'kutuphane', duyurular: 'anasayfa', depo: 'kutuphane', notlar: 'kutuphane', 'not-sayfa': 'kutuphane', seslab: 'kutuphane', sozluk: 'kutuphane', manevralar: 'kutuphane', klinikcihaz: 'kutuphane', odyoalistirma: 'kutuphane', abralistirma: 'kutuphane', sorubankasi: 'kutuphane', sdsrt: 'kutuphane', hesaplayicilar: 'kutuphane', yonetim: 'anasayfa', xox: 'anasayfa', odyodetect: 'vakalarim' };
  var UC_ESKI = ['uc-boyut', '3d-model', 'gorsel3d', 'depo/3d', 'model'];   // olası eski/başka adresler -> #3d/periferik (eskiden #3d doğrudan kulak modeliydi)
  var oncekiHash = '', ucGeldigi = null, ucListedenGeldi = false, slGeldigi = null, slSecimdenGeldi = false, ilkRota = true, gorunen = 'anasayfa';
  function adresDegistir(yeni) { try { history.replaceState(null, '', yeni); } catch (e) {} }
  function route() {
    var t = (location.hash || '').replace('#', '');
    var ham = t, duyuru = t.indexOf('duyuru/') === 0, sonra = null;
    if (duyuru) t = gorunen;   // ayrıntı sayfası açıldığı sayfanın üstünde açılır (ana sayfa ya da duyurular)
    // Eski adres: Geçmiş sekmesinin adı Vakalarım oldu; eski bağlantılar da çalışsın.
    if (t === 'gecmis') { t = 'vakalarim'; adresDegistir('#vakalarim'); }
    if (UC_ESKI.indexOf(t) !== -1) { t = '3d/periferik'; ham = t; adresDegistir('#3d/periferik'); }
    // Yönetici herkesten gizlediği özelliğe adresle de girilmez (yönetici girer)
    if (!duyuru && !ozYonetici() && ozGizli('#' + t)) { var ozU = ozUst(t); adresDegistir(ozU); t = ozU.slice(1); ham = t; }
    // 3D modeller (2026-11-21): #3d = liste, #3d/periferik = kulak modeli (gorsel3d/), #3d/denge = denge sistemi, #3d/korti = iç kulak yapıları (korti/), #3d/ampulla = ampulla kesiti (korti/ampulla3d.js, 2026-11-22).
    // Yalnızca hareketsiz modeller; animasyonlar Ses laboratuvarında (proje sahibinin kararı).
    if (t.split('/')[0] === '3d') {
      var ucAlt = t.split('/')[1] || '';
      if (ucAlt && ['periferik', 'denge', 'korti', 'ampulla'].indexOf(ucAlt) === -1) { ucAlt = ''; ham = '3d'; adresDegistir('#3d'); }
      if (oncekiHash.split('/')[0] !== '3d') { ucGeldigi = ilkRota ? null : oncekiHash; ucListedenGeldi = false; }   // geri düğmesi için: nereden gelindi
      else if (ucAlt && oncekiHash === '3d') ucListedenGeldi = true;
      t = 'uc-boyut'; setTimeout(function () { ucGoster(ucAlt); }, 0);   // modeller yalnızca ilk açılışta kurulur (kulak modeli ~4 MB iner)
    }
    // Ses laboratuvarı (#seslab, 2026-11-18): ilk açılışta kurulur; sayfadan çıkınca çalan ses kesilir.
    // 2026-11-20: #seslab = İşitme/Denge seçim ekranı; #seslab/isitme ve #seslab/denge = laboratuvar (seçim ekranı gizli).
    if (t.split('/')[0] === 'seslab') {
      if (oncekiHash.split('/')[0] !== 'seslab') slGeldigi = ilkRota ? null : oncekiHash;
      var slK = t.split('/')[1]; slK = slK === 'isitme' || slK === 'denge' || slK === 'dagilma' || slK === 'kupula' || slK === 'duyum' || slK === 'olcer' || slK === 'test' || slK === 'gelisim' || slK === 'timpan' || slK === 'vestibuler' || slK === 'sanalhasta' || slK === 'abr' || slK === 'corti' || slK === 'ampulla' ? slK : null;
      if (slK && oncekiHash.split('/')[0] !== 'seslab') slSecimdenGeldi = false; else if (slK && oncekiHash === 'seslab') slSecimdenGeldi = true;
      if (!slK && t !== 'seslab') { ham = 'seslab'; adresDegistir('#seslab'); }
      // İlk açılışta (sayfa yenilenince) app.js'ten sonra gelen dosyalar (ör. sanal.js, maskeleme-kural.js) henüz yüklenmemiş olabilir: hepsi yüklenince çiz.
      t = 'seslab'; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { slKipGoster(slK); }); else setTimeout(function () { slKipGoster(slK); }, 0);
    }
    else if (gorunen === 'seslab' && !duyuru) { if (sl) sl.durdur(); if (slG) slG.durdur(); if (slB) slB.durdur(); if (slO) slO.durdur(); if (slKT) slKT.durdur(); if (slKP) slKP.durdur(); if (slE) slE.durdur(); if (slT) slT.durdur(); if (slV) slV.durdur(); if (slS) slS.durdur(); if (slD) slD.durdur(); if (slC) slC.durdur(); if (slA) slA.durdur(); }
    // Derin bağlantılar: işini yapıp adresi sade hâline çevirir (geri tuşu bir önceki sayfaya döner).
    var p = t.split('/');
    if (p[0] === 'depo' && p.length > 1) { t = 'depo'; ham = 'depo'; adresDegistir('#depo'); sonra = function () { depoGit(p.slice(1)); }; }
    else if (p[0] === 'vakalarim' && p.length > 1) {
      t = 'vakalarim'; ham = 'vakalarim'; adresDegistir('#vakalarim');
      sonra = function () { bildir('odyo:vaka-ac', p[1] === 'yeni' ? { yeni: true } : { id: p[2] || '' }); };
    } else if (p[0] === 'duyurular' && p[1] === 'yeni') { t = 'duyurular'; ham = 'duyurular'; adresDegistir('#duyurular'); sonra = function () { bildir('odyo:paylasim-yeni'); }; }
    else if (p[0] === 'topluluk' && p.length > 1) { t = 'topluluk'; }
    else if (p[0] === 'yonetim') { t = 'yonetim'; }
    else if (p[0] === 'odyodetect') { t = 'odyodetect'; }   // #odyodetect/arsiv: Arşivim (odyodetect.js)   // Yönetim paneli (yonetim.js): #yonetim/<sekme>
    else if (p[0] === 'yasal') { t = 'yasal'; }   // yasal metinler: yasal.js hangi sayfanın görüneceğini seçer   // forum alt sayfaları forum.js'te (#topluluk/g/<id>, /yeni, /duzenle/<id>)
    else if (p[0] === 'sozluk' && p[1] === 'terim') { t = 'sozluk'; ham = 'sozluk'; adresDegistir('#sozluk'); sonra = function () { bildir('odyo:sozluk-terim', decodeURIComponent(p[2] || '')); }; }
    else if (p[0] === 'manevra' && p[1]) {   // Vestibüler Manevralar: tek manevra, not sayfası görünümüyle
      if (oncekiHash !== ham) notGeldigi = ilkRota ? null : oncekiHash;
      t = 'not-sayfa'; notAc('man.' + decodeURIComponent(p[1]));
    }
    else if (p[0] === 'not' && p[1]) {
      if (oncekiHash !== ham) notGeldigi = ilkRota ? null : oncekiHash;
      t = 'not-sayfa'; notAc(decodeURIComponent(p.slice(1).join('/')));
    }
    if (TABS.indexOf(t) === -1) t = 'anasayfa';
    if (t === 'anasayfa') anaCiz();
    gorunen = t;
    document.querySelectorAll('section[data-tab]').forEach(function (s) { s.hidden = s.id !== t; });
    // Sayfa ilk açılırken diğer dosyalar (vakalarim.js, akis.js) henüz yüklenmemiş olabilir: onlar yüklenince çalıştır.
    if (sonra) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sonra); else setTimeout(sonra, 0); }
    var navT = UST_SEKME[t] || t;
    document.querySelectorAll('nav.tabs a').forEach(function (a) {
      if (a.getAttribute('data-go') === navT) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    var oncekiDuyuru = oncekiHash.indexOf('duyuru/') === 0;
    oncekiHash = ham; ilkRota = false;
    if (duyuru || oncekiDuyuru) return; // ayrıntı sayfası açılıp kapanırken akıştaki yer korunur
    try { window.scrollTo(0, 0); } catch (e) {}
  }
  window.addEventListener('hashchange', route);
  route();
  $('sl-geri').addEventListener('click', function () {
    // Laboratuvardayken geri oku seçim ekranına döner (seçim ekranından gelindiyse tarayıcı geçmişinde bir adım geri).
    if (oncekiHash !== 'seslab') {
      if (slSecimdenGeldi && history.length > 1) history.back(); else location.hash = '#seslab';
      return;
    }
    if ((slGeldigi === 'kutuphane' || slGeldigi === 'anasayfa' || slGeldigi === '') && history.length > 1) history.back();
    else location.hash = '#kutuphane';
  });
  // Sözlük geri oku: geldiği yere döner; geçmiş yoksa Kütüphane.
  $('sz-geri').addEventListener('click', function () { if (history.length > 1) history.back(); else location.hash = '#kutuphane'; });
  // 3D sayfasının geri oku (2026-12-03'ten beri 3D, Kütüphane'nin altında): Kütüphane'den gelindiyse tarayıcı geçmişinde bir adım geri.
  $('uc-geri').addEventListener('click', function () {
    // Bir modeldeyken: listeye döner (listeden gelindiyse tarayıcı geçmişinde bir adım geri). Listedeyken: geldiği yere.
    if (oncekiHash !== '3d') { if (ucListedenGeldi && history.length > 1) history.back(); else location.hash = '#3d'; return; }
    if ((ucGeldigi === 'kutuphane' || ucGeldigi === 'anasayfa' || ucGeldigi === '') && history.length > 1) history.back();
    else location.hash = '#kutuphane';
  });

  /* ---------- ana sayfa: kaldığın yerden, favori notlar, arama (2026-11-17) ----------
     Hepsi bu cihazdaki bilgilerle çalışır: son not ve favoriler localStorage'da, son vaka Vakalarım'ın veri katmanından
     (vakalarim.js → window.OdyoVakalar), arama koddaki notlar/cihazlar/şemalar ve önbellekteki yönetici notları. */
  function AM(ad) {   // ana sayfa yazıları: index.html #ana-metinler (yönetici düzenler)
    var el = document.querySelector('#ana-metinler [data-m="' + ad + '"]');
    return el ? el.textContent.trim() : ad;
  }
  function svgIkon(yollar, sinif) {
    var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    if (sinif) s.setAttribute('class', sinif);
    yollar.forEach(function (d) { var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.appendChild(p); });
    return s;
  }
  // İşlev olarak: route() sayfa açılırken bu satırlardan önce çalışır.
  function anaCiz() {
    // 2026-12-09: "Kaldığın yerden" artık bir raf türü (raf.js, 'son'); eski bölüm kaldırıldı
    if (window.OdyoRaf) window.OdyoRaf.ciz();   // raflar (raf.js): favori notlar artık "Ders notları" rafında
    gununTerimiCiz();
  }

  /* ---------- Günün terimi (2026-12-03) ----------
     Sözlükteki terimlerden her gün bir tanesi: kimliğe göre sıralı listede (gün × 37) mod n. Herkese aynı gün aynı terim
     (terim eklenip silinirse sıra kayabilir). Cevap yalnızca bu cihazda: 'odybot:gtCevap' = { gun, id, c: 'bil' | 'tek' }.
     İşaretleme sözlüğün kendi kuralıyla (window.Sozluk.isaretle). */
  var gtCevrik = false, gtId = null;
  function gunNo() { var d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); }
  function gtYazi(id) { var el = $(id); return el ? el.textContent.trim() : ''; }
  function gununTerimiCiz() {
    var S = window.Sozluk, kutu = $('ana-gt');
    var l = S ? S.terimler().filter(function (t) { return t && t.id && t.tr; }).sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; }) : [];
    if (!l.length) { kutu.hidden = true; return; }
    var gun = gunNo(), t = l[(gun * 37) % l.length];
    if (gtId !== t.id) { gtId = t.id; gtCevrik = false; }
    kutu.hidden = false;
    $('gt-tr').textContent = t.tr;
    $('gt-en').textContent = t.en || '';
    $('gt-kis').textContent = t.kisaltma || ''; $('gt-kis').hidden = !t.kisaltma;
    $('gt-aciklama').textContent = t.aciklama || t.tr;
    $('gt-aciklama').hidden = !gtCevrik;
    $('gt-kart').setAttribute('aria-expanded', gtCevrik ? 'true' : 'false');
    $('gt-ac-yazi').textContent = gtYazi(gtCevrik ? 'gt-m-gizle' : 'gt-m-ipucu');
    var c = null; try { c = JSON.parse(localStorage.getItem('odybot:gtCevap') || 'null'); } catch (e) {}
    var cevaplandi = c && c.gun === gun && c.id === t.id;
    $('gt-dugmeler').hidden = !!cevaplandi;
    $('gt-sonuc').hidden = !cevaplandi;
    if (cevaplandi) $('gt-sonuc').textContent = gtYazi(c.c === 'bil' ? 'gt-m-bildin' : 'gt-m-tekrar');
  }
  $('gt-kart').addEventListener('click', function () { gtCevrik = !gtCevrik; gununTerimiCiz(); });
  function gtCevap(biliyor) {
    if (!gtId || !window.Sozluk || !window.Sozluk.isaretle) return;
    window.Sozluk.isaretle(gtId, biliyor);
    try { localStorage.setItem('odybot:gtCevap', JSON.stringify({ gun: gunNo(), id: gtId, c: biliyor ? 'bil' : 'tek' })); } catch (e) {}
    gtCevrik = true; gununTerimiCiz();
  }
  $('gt-bil').addEventListener('click', function () { gtCevap(true); });
  $('gt-tek').addEventListener('click', function () { gtCevap(false); });
  window.addEventListener('odyo:sozluk', function () { if (gorunen === 'anasayfa') gununTerimiCiz(); });

  /* ---------- Hızlı işlemler: alt çubuktaki OdyoBOT logosuna uzun basma (2026-12-03) ----------
     Kısa dokunuş eskisi gibi OdyoBOT'u açar. ≈0,45 sn basılı tutunca (ya da sağ tık / bağlam menüsü tuşu) alttan panel açılır:
     Yeni vaka, Son vakaya dön, Son vakayı OdyoBOT'a gönder. Fark edilsin diye panel hiç açılmadıysa ilk 3 açılışta logo
     "nefes alır" ve üstünde ipucu çıkar (hareket azaltma açıksa yalnızca ipucu). */
  var hpBot = document.querySelector('nav.tabs a.bot'), hpAcik = false, hpZaman = null, hpUzun = false, hpX = 0, hpY = 0, hpOnceki = null;
  function hpSonVaka() {
    var V = window.OdyoVakalar, sv = yerelOku('odybot:sonVaka'), o = V && sv ? V.ozet(sv) : null;
    return o ? { id: sv, ad: o.kimlik || AM('kimliksiz'), tarih: o.tarih ? fmtDate(o.tarih) : '' } : null;
  }
  function hpAc() {
    if (hpAcik) return;
    hpAcik = true; hpOnceki = document.activeElement;
    var son = hpSonVaka();
    $('hp-son').hidden = !son; $('hp-gonder').hidden = !son;
    if (son) { $('hp-son').href = '#vakalarim/v/' + encodeURIComponent(son.id); $('hp-son-ad').textContent = son.ad + (son.tarih ? ' · ' + son.tarih : ''); }
    $('hp-perde').hidden = false; $('hp').hidden = false;
    document.documentElement.classList.add('kilit');
    requestAnimationFrame(function () { requestAnimationFrame(function () { $('hp').classList.add('acik'); $('hp-perde').classList.add('acik'); }); });
    try { localStorage.setItem('odybot:hpKullandi', '1'); } catch (e) {}
    hpIpucuKapat();
    try { if (navigator.vibrate) navigator.vibrate(12); } catch (e) {}
    setTimeout(function () { try { $('hp-yeni').focus({ preventScroll: true }); } catch (e) {} }, 60);
  }
  function hpKapat(odakGeri) {
    if (!hpAcik) return;
    hpAcik = false;
    $('hp').classList.remove('acik'); $('hp-perde').classList.remove('acik');
    document.documentElement.classList.remove('kilit');
    setTimeout(function () { if (!hpAcik) { $('hp').hidden = true; $('hp-perde').hidden = true; } }, 220);
    if (odakGeri && hpOnceki && hpOnceki.focus) try { hpOnceki.focus({ preventScroll: true }); } catch (e) {}
  }
  function hpIptal() { clearTimeout(hpZaman); hpZaman = null; }
  hpBot.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    hpUzun = false; hpX = e.clientX; hpY = e.clientY; hpIptal();
    hpZaman = setTimeout(function () { hpZaman = null; hpUzun = true; hpAc(); }, 450);
  });
  hpBot.addEventListener('pointermove', function (e) { if (hpZaman && (Math.abs(e.clientX - hpX) > 10 || Math.abs(e.clientY - hpY) > 10)) hpIptal(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ad) { hpBot.addEventListener(ad, hpIptal); });
  hpBot.addEventListener('click', function (e) { if (hpUzun) { e.preventDefault(); hpUzun = false; } });
  hpBot.addEventListener('contextmenu', function (e) { e.preventDefault(); hpIptal(); hpUzun = true; hpAc(); });
  $('hp-perde').addEventListener('click', function () { hpKapat(true); });
  $('hp-kapat').addEventListener('click', function () { hpKapat(true); });
  document.addEventListener('keydown', function (e) { if (hpAcik && e.key === 'Escape') hpKapat(true); });
  window.addEventListener('hashchange', function () { hpKapat(false); });

  // Sayfa başlığı kartın rengini taşır (2026-12-04): açılan sayfanın adresine en uzun önekle uyan seçim kartının
  // --k1/--k2 renkleri <html>'e --bas-k1/--bas-k2 olarak yazılır; başlığın altındaki çubuk ve geri oku bu renkte olur.
  // Kart bulunamazsa (ana sayfa, Vakalarım vb.) sınıf kalkar, görünüm değişmez. Renkler yalnızca CSS'te (.sl-k-*, .kp-k-*, .uc-k-*).
  var BAS_EK = [[/^#not[/]/, '#notlar'], [/^#manevra[/]/, '#manevralar'], [/^#depo[/](?!isitme|implant|cihaz)/, '#depo/sema']];
  function basRengi() {
    var h = location.hash || '', kok = document.documentElement, en = null, uz = 0;
    if (h === '#depo') { var sg = document.querySelector('#depo .depo-seg [aria-pressed="true"]'); if (sg) h = '#depo/' + sg.id.replace('seg-', ''); }   // route adresi #depo'ya kısaltır
    BAS_EK.forEach(function (e) { if (e[0].test(h)) h = e[1] + '/'; });
    document.querySelectorAll('a.sl-secim-kart[href^="#"]').forEach(function (a) {
      var hr = a.getAttribute('href');
      if ((h === hr || h.indexOf(hr + '/') === 0) && hr.length > uz) { en = a; uz = hr.length; }
    });
    if (!en) { kok.classList.remove('bas-renkli'); return; }
    var st = getComputedStyle(en);
    kok.style.setProperty('--bas-k1', st.getPropertyValue('--k1').trim());
    kok.style.setProperty('--bas-k2', st.getPropertyValue('--k2').trim());
    kok.classList.add('bas-renkli');
  }
  window.addEventListener('hashchange', basRengi); basRengi();
  $('hp-gonder').addEventListener('click', function () {
    var son = hpSonVaka(); if (!son) return;
    try { sessionStorage.setItem('odybot:gonderilen', JSON.stringify([son.id])); } catch (e) {}
    bildir('odyobot:vakalar', [son.id]);
    location.hash = '#odybot';
  });
  // Fark ettirme: panel hiç açılmadıysa ilk 3 açılışta
  function hpIpucuKapat() { $('hp-ipucu').classList.remove('acik'); hpBot.classList.remove('nefes'); setTimeout(function () { $('hp-ipucu').hidden = true; }, 250); }
  (function () {
    var kullandi = yerelOku('odybot:hpKullandi'), n = +(yerelOku('odybot:hpIpucu') || 0);
    if (kullandi || n >= 3) return;
    setTimeout(function () {
      if (hpAcik || gorunen !== 'anasayfa' || yerelOku('odybot:hpKullandi')) return;
      try { localStorage.setItem('odybot:hpIpucu', String(n + 1)); } catch (e) {}
      hpBot.classList.add('nefes');
      $('hp-ipucu').hidden = false;
      requestAnimationFrame(function () { $('hp-ipucu').classList.add('acik'); });
      setTimeout(hpIpucuKapat, 3000);
    }, 1500);
  })();
  window.addEventListener('odyo:vakalar', function () { if (gorunen === 'anasayfa') anaCiz(); });

  function araListe() {
    var l = [];
    tumNotlar().forEach(function (n) { l.push({ tur: AM('araTurNot'), ad: n.t, metin: n.p.join(' '), git: '#not/' + encodeURIComponent(n.key) }); });
    if ($('mv-liste-baslik')) {
      l.push({ tur: AM('araTurBolum'), ad: $('mv-liste-baslik').textContent, metin: 'BPPV manevra repozisyon Epley Semont Dix-Hallpike vertigo', git: '#manevralar' });
      MAN_NOTES.forEach(function (n) { l.push({ tur: $('mv-liste-baslik').textContent, ad: n.t, metin: n.p.join(' '), git: '#manevra/' + encodeURIComponent(n.man) }); });
    }
    DEVICES.forEach(function (d) {
      if (d.gizli) return;
      l.push({ tur: d.grup === 'implant' ? AM('araTurImplant') : AM('araTurCihaz'), ad: d.ad, metin: d.alt + ' ' + d.gorselAlt, git: '#depo/cihaz/' + d.id });
    });
    l.push({ tur: AM('araTurBolum'), ad: $('seslab').querySelector('h2').textContent, metin: 'animasyon kulak zarı kemikçik koklea yürüyen dalga frekans', git: '#seslab' });
    if (SL && SL.dagilma) l.push({ tur: $('seslab').querySelector('h2').textContent, ad: $('sl-dagilma-ad').textContent, metin: SL.dagilma.duvar.baslik + ' ' + SL.dagilma.bas.baslik + ' dalga boyu kırınım saçılma gölge duvar engel shadow ' + SL.dagilma.duvar.aciklama, git: '#seslab/dagilma' });
    if (SL && SL.gelisim) l.push({ tur: $('seslab').querySelector('h2').textContent, ad: $('sl-gelisim-ad').textContent, metin: 'çocukta işitsel gelişim basamakları bebek refleks moro auropalpebral emme lokalizasyon baş çevirme dil gelişimi gıgıldama mırıldanma jargon ilk sözcük BOA VRA oyun odyometrisi fark etme ayırt etme tanıma anlama miyelinizasyon', git: '#seslab/gelisim' });
    if (SL && SL.timpan) l.push({ tur: $('seslab').querySelector('h2').textContent, ad: $('sl-timpan-ad').textContent, metin: 'timpanometri timpanogram tip A As Ad B C immitansmetri kompliyans statik kompliyans kulak kanalı hacmi DKK perforasyon efüzyon otitis media otoskleroz kemikçik kopukluğu östaki tüpü disfonksiyonu Valsalva Toynbee patulöz', git: '#seslab/timpan' });
    if (SL && SL.abr) l.push({ tur: $('seslab').querySelector('h2').textContent, ad: $('sl-abr-ad').textContent, metin: 'ABR uyaran klik click tone burst tone pip chirp CE-Chirp yürüyen dalga gecikme senkron ' + SL.abr.klik.aciklama + ' ' + SL.abr.chirp.aciklama, git: '#seslab/abr' });
    if (SL && SL.olcer) l.push({ tur: $('seslab').querySelector('h2').textContent, ad: $('sl-olcer-ad').textContent, metin: 'ses düzeyi ölçer sound level meter slm desibel dba dbc mikrofon gürültü doz leq oktav bant ağırlıklama', git: '#seslab/olcer' });
    if (SL && SL.duyum) l.push({ tur: $('seslab').querySelector('h2').textContent, ad: $('sl-duyum-ad').textContent, metin: 'hasta nasıl duyar benzetim simülasyon ' + ['om', 'ic', 'ki', 'an'].map(function (k) { return SL.duyum[k].baslik; }).join(' ') + ' vokoder kanal ses', git: '#seslab/duyum' });
    if (SL && SL.vestib) l.push({ tur: $('seslab').querySelector('h2').textContent, ad: $('sl-vestib-ad').textContent, metin: 'vestibüler test kalorik bitermal Jongkees tek taraflı zayıflık kanal parezisi yön üstünlüğü COWS nistagmus VNG vHIT video baş itme testi kazanç gain gizli açık sakkad covert overt VEMP cVEMP oVEMP sakkül utrikül SCM P13 N23 SSCD', git: '#seslab/vestibuler' });
    if (SL && SL.kupula) l.push({ tur: $('seslab').querySelector('h2').textContent, ad: $('sl-kupula-ad').textContent, metin: 'kanalolitiazis kupulolitiazis BPPV otokoni kristal Dix-Hallpike latens yorulma nistagmus', git: '#seslab/kupula' });
    if (SL && SL.kendi) l.push({ tur: $('seslab').querySelector('h2').textContent, ad: $('sl-test-ad').textContent, metin: 'kendi işitme testi testim saf ses odyometri ton kulaklık eşik Hughson Westlake tarama', git: '#seslab/test' });
    if (SL && SL.sanal) l.push({ tur: $('seslab').querySelector('h2').textContent, ad: $('sl-sanal-ad').textContent, metin: 'sanal hasta odyometri eşik bulma saf ses Hughson Westlake maskeleme plato gölge eğri vaka alıştırma pratik simülasyon', git: '#seslab/sanalhasta' });
    l.push({ tur: AM('araTurBolum'), ad: $('xox').querySelector('h2').textContent, metin: 'oyun mola tic tac toe xox', git: '#xox' });
    if (KC) KC.cihazlar.forEach(function (c) { var t = KC.turler.filter(function (x) { return x.id === c.tur; })[0]; l.push({ tur: KC.metin.baslik, ad: c.ad + ' (' + c.uretici + ')', metin: (t ? t.ad + ' ' : '') + c.ozet + ' ' + c.ozellikler, git: '#klinikcihaz' }); });
    l.push({ tur: AM('araTurBolum'), ad: 'Odyoloji hesaplayıcıları', metin: 'kalorik test jongkees kanal parezisi yön üstünlüğü cVEMP oVEMP asimetri ABR latans amplitüd ECochG SP AP SD güven aralığı', git: '#hesaplayicilar' });
    if (ALV) [['odyo', '#odyoalistirma', 'odyogram okuma alıştırma tip derece maskeleme sınav pratik soru'], ['abr', '#abralistirma', 'ABR dalga latans I III V işaretleme alıştırma beyin sapı interpeak'],
      ['soru', '#sorubankasi', 'soru bankası test sınav çoktan seçmeli quiz'], ['sdsrt', '#sdsrt', 'SD SRT MCL UCL konuşma odyometrisi ayırt etme alma eşiği kelime yüzde hesaplayıcı WRS SDS']].forEach(function (x) {
      l.push({ tur: AM('araTurBolum'), ad: ALV[x[0]].baslik, metin: x[2] + ' ' + ALV[x[0]].lead, git: x[1] });
    });
    l.push({ tur: AM('araTurBolum'), ad: $('sozluk').querySelector('h2').textContent, metin: 'terim sözlük anlam türkçe kart', git: '#sozluk' });
    // Sözlük terimleri (sozluk.js; internetsizken son indirilenler)
    if (window.Sozluk) window.Sozluk.terimler().forEach(function (x) { l.push({ tur: AM('araTurTerim'), ad: x.tr + (x.en ? ' (' + x.en + ')' : ''), metin: x.kisaltma + ' ' + x.aciklama, git: '#sozluk/terim/' + encodeURIComponent(x.id) }); });
    var sema = AM('araTurSema') + ' · ';
    // Bölümlerin kendisi (şemalar ve cihaz panelleri)
    [['alt-yolak', '#depo/yolak/' + sel], ['alt-refleks', '#depo/refleks/' + rsel], ['alt-tarama', '#depo/tarama/' + TA.sec], ['alt-hafiza', '#depo/hafiza/' + HF.sec], ['alt-vor', '#depo/vor/' + vorSec], ['seg-isitme', '#depo/isitme'], ['seg-implant', '#depo/implant']].forEach(function (x) {
      l.push({ tur: $('kutuphane').querySelector('h2').textContent, ad: $(x[0]).textContent, metin: '', git: x[1] });
    });
    NODES.forEach(function (n) { l.push({ tur: sema + $('alt-yolak').textContent, ad: n.label, metin: n.latin + ' ' + n.bolge + ' ' + n.yer, git: '#depo/yolak/' + n.id }); });
    RNODES.forEach(function (n) { l.push({ tur: sema + $('alt-refleks').textContent, ad: n.title, metin: n.latin + ' ' + n.label.join(' '), git: '#depo/refleks/' + n.id }); });
    Object.keys(TNODES).forEach(function (id) { var n = TNODES[id]; l.push({ tur: sema + $('alt-tarama').textContent, ad: n.baslik, metin: n.aciklama, git: '#depo/tarama/' + id }); });
    Object.keys(HNODES).forEach(function (id) { var n = HNODES[id]; l.push({ tur: sema + $('alt-hafiza').textContent, ad: n.baslik, metin: n.aciklama, git: '#depo/hafiza/' + id }); });
    Object.keys(VNODES).forEach(function (id) { var n = VNODES[id]; l.push({ tur: sema + $('alt-vor').textContent, ad: n.baslik, metin: 'VOR vestibülo-oküler refleks ' + n.islev, git: '#depo/vor/' + id }); });
    return l;
  }
  function araCiz() {
    var q = araNormal($('ana-ara').value), kutu = $('ana-ara-sonuc');
    if (!q) { kutu.hidden = true; kutu.replaceChildren(); return; }
    var puanli = araListe().map(function (x) {
      var ad = araNormal(x.ad), p = ad.indexOf(q) === 0 ? 3 : ad.indexOf(q) !== -1 ? 2 : araNormal(x.tur + ' ' + x.metin).indexOf(q) !== -1 ? 1 : 0;
      return { x: x, p: p };
    }).filter(function (o) { return o.p && (ozYonetici() || !ozGizli(o.x.git)); });
    puanli.sort(function (a, b) { return b.p - a.p; });
    kutu.hidden = false;
    if (!puanli.length) { kutu.replaceChildren(h('p', { 'class': 'meta ara-yok', text: AM('araYok') })); return; }
    fill(kutu, puanli.slice(0, 12).map(function (o) {
      var a = h('a', { 'class': 'ara-satir', href: o.x.git }, [h('span', { 'class': 'ara-tur', text: o.x.tur }), h('span', { 'class': 'ara-ad', text: o.x.ad })]);
      a.addEventListener('click', function () { setTimeout(function () { $('ana-ara').value = ''; araCiz(); }, 300); });
      return a;
    }));
  }
  $('ana-ara').addEventListener('input', araCiz);

  /* ---------- ortak veri ----------
     Ana sayfa akışı (etkinlik, iş ilanı, haber) akis.js içinde. app.js bağlantıyı kurar ve olaylarla bildirir:
     'odyo:db' (detail: Firestore), 'odyo:db-yok', 'odyo:yetki' (detail: true/false), 'odyo:metinler' (yönetici metinleri yenilendi). */
  var canEdit = false, dbRef = null;
  var armedId = null, armedTimer = null;
  function bildir(ad, deger) { try { window.dispatchEvent(new CustomEvent(ad, { detail: deger })); } catch (e) {} }

  /* ---------- ayarlar: renk teması ve ders notları ---------- */
  /* a: ana renk [açık, koyu], ai: ana rengin üstündeki yazı, b: ikinci renk, bi: onun üstündeki yazı, k: 3D kartı zemini (yazısı beyaz).
     ai ve k yazılmayan temada: ai = beyaz / #0C1A1F, k = açık ana renk. logo varsayılandır (2026-11-17). */
  var PALETTES = {
    logo:     { ad: 'Logo',     a: ['#1560B0', '#6DB7F2'], ai: ['#FFFFFF', '#06223F'], b: ['#17B6C8', '#3DCADA'], bi: ['#04303A', '#04303A'], k: ['#0F4C97', '#123E7A'] },
    petrol:   { ad: 'Petrol',   a: ['#0B6E78', '#4FC1CC'], b: ['#E2711D', '#F28B3A'], bi: ['#FFFFFF', '#2B1300'] },
    lacivert: { ad: 'Lacivert', a: ['#254E9E', '#8FB0F5'], b: ['#D9822B', '#F2A649'], bi: ['#FFFFFF', '#2B1300'] },
    orman:    { ad: 'Orman',    a: ['#2E6B3A', '#7CCB8B'], b: ['#C2417B', '#F08CB5'], bi: ['#FFFFFF', '#2B0A18'] },
    bordo:    { ad: 'Bordo',    a: ['#8E2A45', '#F09AB0'], b: ['#1F7A8C', '#5FC3D6'], bi: ['#FFFFFF', '#06242A'] },
    mor:      { ad: 'Mor',      a: ['#5B3FA8', '#B8A2F0'], b: ['#E2A100', '#F5C542'], bi: ['#2B2000', '#2B2000'] }
  };
  var VARSAYILAN_TEMA = 'logo';
  // Yöneticinin seçtiği tema Firestore'da. 2026-11-17'de 'ayar/tema' yerine 'ayar/renk' kullanılmaya başlandı:
  // eski belgede 'petrol' kayıtlıydı ve yeni varsayılan (logo) görünmüyordu. Eski belge yalnızca eski sürüm içindir.
  var TEMA_BELGESI = 'ayar/renk';
  /* 2026-12-03: renk artık her kullanıcının kendi seçimi (yalnızca bu cihazda, localStorage 'odybot:renk').
     Seçmeyen herkes yöneticinin seçtiği varsayılanı (ayar/renk) görür. */
  var KISI_RENK = 'odybot:renk';
  var yoneticiTema = VARSAYILAN_TEMA;
  var palId = VARSAYILAN_TEMA;
  var themeStyle = document.createElement('style');
  document.body.appendChild(themeStyle);
  function kisiRenk() { try { var v = localStorage.getItem(KISI_RENK); return PALETTES[v] && v !== VARSAYILAN_TEMA ? v : ''; } catch (e) { return ''; } }
  function kisiRenkKaydet(id) { try { if (id) localStorage.setItem(KISI_RENK, id); else localStorage.removeItem(KISI_RENK); } catch (e) { /* yalnızca bu açılışta */ } }
  function temaUygula() { applyPalette(kisiRenk() || yoneticiTema); }
  function applyPalette(id) {
    var p = PALETTES[id] || PALETTES[VARSAYILAN_TEMA];
    palId = PALETTES[id] ? id : VARSAYILAN_TEMA;
    function vars(i) {
      var ai = p.ai ? p.ai[i] : (i ? '#0C1A1F' : '#FFFFFF'), k = p.k ? p.k[i] : p.a[0];
      return '--accent:' + p.a[i] + ';--accent-ink:' + ai + ';--bot:' + p.b[i] + ';--bot-ink:' + p.bi[i] + ';--kart3d:' + k + ';';
    }
    var dark = vars(1) + 'color-scheme:dark;';
    themeStyle.textContent = ':root{' + vars(0) + '}@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){' + dark + '}}:root[data-theme="dark"]{' + dark + '}';
    renderPalettes();
  }
  function palDugme(p, ad, secili, tikla) {
    var b = h('button', { 'class': 'pal', type: 'button', 'aria-pressed': secili ? 'true' : 'false' }, [
      h('span', { 'class': 'sw', style: 'background:' + p.a[0] }),
      h('span', { 'class': 'sw', style: 'background:' + p.b[0] }),
      h('span', { text: ad })
    ]);
    b.addEventListener('click', tikla);
    return b;
  }
  function renderPalettes() {
    // Yönetim paneli: herkesin varsayılanı (Firestore ayar/renk)
    var box = $('palettes');
    box.replaceChildren.apply(box, Object.keys(PALETTES).map(function (id) {
      return palDugme(PALETTES[id], PALETTES[id].ad, id === yoneticiTema, function () {
        yoneticiTema = id; temaUygula();
        if (dbRef) dbRef.doc(TEMA_BELGESI).set({ id: id, guncelleme: Date.now() }).catch(function () {
          $('pal-msg').textContent = 'Tema kaydedilemedi; yalnızca bu ekranda değişti.'; $('pal-msg').className = 'msg err';
        });
      });
    }));
    // Ayarlar sayfası: kişinin kendi seçimi (yalnızca bu cihaz)
    var kisi = $('palettes-kisi'); if (!kisi) return;
    var secim = kisiRenk();
    var vad = ($('renk-varsayilan-ad') && $('renk-varsayilan-ad').textContent.trim()) || 'Varsayılan';
    var dugmeler = [palDugme(PALETTES[yoneticiTema], vad, !secim, function () { kisiRenkKaydet(''); temaUygula(); })];
    Object.keys(PALETTES).forEach(function (id) {
      if (id === VARSAYILAN_TEMA) return; // Logo = "Varsayılan" ile aynı, kişisel listede ayrıca yok (2026-12-03)
      dugmeler.push(palDugme(PALETTES[id], PALETTES[id].ad, secim === id, function () { kisiRenkKaydet(id); temaUygula(); }));
    });
    kisi.replaceChildren.apply(kisi, dugmeler);
  }
  temaUygula(); // kişisel renk varsa Firebase beklenmeden hemen
  // Yönetim paneli: herkesin varsayılan arka plan deseni (Firestore ayar/desen; kişinin kendi seçimi gorunum.js'te)
  var DESEN_BELGESI = 'ayar/desen';
  Array.prototype.forEach.call(document.querySelectorAll('[data-desen-yon]'), function (b) {
    b.addEventListener('click', function () {
      var d = b.getAttribute('data-desen-yon');
      if (window.OdyoDesen) window.OdyoDesen.varsayilanAyarla(d);
      $('desen-msg').textContent = ''; $('desen-msg').className = 'msg';
      if (dbRef) dbRef.doc(DESEN_BELGESI).set({ id: d, guncelleme: Date.now() }).catch(function () {
        $('desen-msg').textContent = 'Desen kaydedilemedi; yalnızca bu ekranda değişti.'; $('desen-msg').className = 'msg err';
      });
    });
  });
  window.addEventListener('odyo:metinler', renderPalettes); // "Varsayılan" yazısı yöneticiyle değişebilir
  var editingNote = null, noteDocs = [];
  function resetNoteForm() {
    editingNote = null; $('an-form').reset();
    $('an-send').textContent = 'Notu yayınla'; $('an-cancel').hidden = true;
    grupSecenekleri($('an-grup'), gruplar()[0] ? gruplar()[0].id : '');
  }
  $('an-cancel').addEventListener('click', function () { resetNoteForm(); $('an-msg').textContent = ''; });
  function renderNoteAdmin() {
    var box = $('n-admin-list');
    if (!noteDocs.length) { box.replaceChildren(h('div', { 'class': 'empty', text: 'Henüz eklenmiş not yok.' })); return; }
    box.replaceChildren.apply(box, noteDocs.map(function (d) {
      var edit = h('button', { 'class': 'linkbtn', type: 'button', text: 'Düzenle' });
      edit.addEventListener('click', function () {
        editingNote = d.id;
        $('an-baslik').value = d.baslik || ''; $('an-maddeler').value = (d.maddeler || []).join('\n');
        grupSecenekleri($('an-grup'), notunGrubu('nd.' + d.id));
        $('not-yonetim').open = true;
        $('an-send').textContent = 'Güncelle'; $('an-cancel').hidden = false; $('an-baslik').focus();
      });
      var key = 'n' + d.id;
      var del = h('button', { 'class': 'linkbtn' + (armedId === key ? ' danger' : ''), type: 'button', text: armedId === key ? 'Emin misin? Sil' : 'Sil' });
      del.addEventListener('click', function () {
        if (armedId !== key) {
          armedId = key; clearTimeout(armedTimer);
          armedTimer = setTimeout(function () { armedId = null; renderNoteAdmin(); }, 4000);
          renderNoteAdmin(); return;
        }
        armedId = null; clearTimeout(armedTimer);
        dbRef.collection('notlar').doc(d.id).delete().catch(function () {
          $('an-msg').textContent = 'Silinemedi.'; $('an-msg').className = 'msg err';
        });
      });
      return h('div', { 'class': 'item' }, [
        h('div', { 'class': 'item-title', text: d.baslik || '' }),
        h('div', { 'class': 'meta', text: (d.maddeler || []).length + ' madde' }),
        h('div', { 'class': 'admin-bar' }, [edit, del])
      ]);
    }));
  }
  $('an-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = $('an-msg'); msg.className = 'msg';
    var baslik = $('an-baslik').value.trim();
    var maddeler = $('an-maddeler').value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 40);
    if (!dbRef) { msg.textContent = 'Veri deposuna ulaşılamıyor.'; msg.className = 'msg err'; return; }
    if (!baslik || !maddeler.length) { msg.textContent = 'Başlık ve en az bir madde gerekli.'; msg.className = 'msg err'; return; }
    $('an-send').disabled = true;
    var p = editingNote
      ? dbRef.collection('notlar').doc(editingNote).update({ baslik: baslik, maddeler: maddeler })
      : dbRef.collection('notlar').add({ baslik: baslik, maddeler: maddeler, olusturma: Date.now() });
    var grup = $('an-grup').value, duzenlenenNot = editingNote, eski = editingNote ? notunGrubu('nd.' + editingNote) : '';
    // Not kaydedilince seçilen başlığa yerleştirilir (başlık düzeni ayrı belgede: ayar/notGruplari). "Diğer notlar" için kayıt gerekmez.
    p.then(function (ref) {
      var key = 'nd.' + (duzenlenenNot || (ref && ref.id));
      if (grup !== eski) return notuTasi(key, grup);
    }).then(function () { resetNoteForm(); msg.textContent = 'Kaydedildi. Ders notları listesinde görünür.'; })
     .catch(function () { msg.textContent = 'Kaydedilemedi. Düzenleme yetkin olmayabilir.'; msg.className = 'msg err'; })
     .then(function () { $('an-send').disabled = false; });
  });
  function setupAyarlar(db) {
    db.doc(GRUP_BELGESI).onSnapshot(function (s) {
      if (!s.exists && s.metadata && s.metadata.fromCache) return;   // internetsiz, önbellekte yok: son bilinen değer kalsın
      notDuzen = duzenOku(s.exists ? s.data() : null);
      renderNotes($('n-ara').value);
      if (acikNot) notSayfaCiz();
      if (!editingNote) grupSecenekleri($('an-grup'), $('an-grup').value || (gruplar()[0] ? gruplar()[0].id : ''));
    }, function () {});
    renderPalettes(); renderNoteAdmin();
    db.doc(DESEN_BELGESI).onSnapshot(function (s) {
      if (!s.exists && s.metadata && s.metadata.fromCache) return;   // internetsiz, önbellekte yok: son bilinen değer kalsın
      var d = s.exists ? s.data() : null;
      if (window.OdyoDesen) window.OdyoDesen.varsayilanAyarla(d && d.id ? String(d.id) : '');
    }, function () {});
    db.doc(TEMA_BELGESI).onSnapshot(function (s) {
      if (!s.exists && s.metadata && s.metadata.fromCache) return;   // internetsiz, önbellekte yok: son bilinen değer kalsın
      var d = s.exists ? s.data() : null;
      yoneticiTema = d && PALETTES[d.id] ? d.id : VARSAYILAN_TEMA;
      temaUygula();
    }, function () {});
    db.collection('notlar').orderBy('olusturma', 'asc').limit(200).onSnapshot(function (snap) {
      noteDocs = snap.docs.map(function (d) { var o = d.data() || {}; o.id = d.id; return o; });
      customNotes = noteDocs.map(function (d) { return { key: 'nd.' + d.id, t: String(d.baslik || ''), p: (d.maddeler || []).map(String) }; });
      renderNotes($('n-ara').value); renderNoteAdmin();
      if (acikNot) notSayfaCiz();
      anaCiz();
    }, function () {});
    db.collection('cihazlar').onSnapshot(function (snap) {
      devText = {};
      snap.docs.forEach(function (d) {
        var o = d.data() || {};
        if (Array.isArray(o.maddeler)) devText[d.id] = o.maddeler.map(String);
      });
      if (!editingKey) renderDevices(); // düzenleme sırasında yazılan metin silinmesin
    }, function () {});
    db.collection('icerik').onSnapshot(function (snap) {
      overrides = {};
      snap.docs.forEach(function (d) {
        var o = d.data() || {};
        if (o.alanlar && typeof o.alanlar === 'object') overrides[d.id] = o.alanlar;
      });
      if (!editingKey) refreshContent();
    }, function () {});
  }

  /* ---------- cihaz tipleri ----------
     Liste ve görseller kodda sabit (görseller images/devices/ altında, git ile güncellenir).
     Açıklamalar Firestore'da: cihazlar/{id} -> { maddeler: [...], guncelleme }. Herkes okur, yalnızca yönetici yazar.
     img: null olan cihazın görseli yenilenecek; kartta yer tutucu görünür. */
  /* Rozet yazıları: burada değiştirilir (yönetici de uygulamadan değiştirebilir: icerik/cihaz.rozet).
     Hangi kartın hangi rozeti aldığı: işitme cihazları "ameliyatsiz", implantlar "ameliyatli";
     ek rozetler kartın "rozetEk" alanında. */
  var ROZET = { key: 'cihaz.rozet', ameliyatsiz: 'Ameliyatsız', ameliyatli: 'Ameliyatlı', arastirma: 'Araştırma aşamasında' };
  var ROZET_ALAN = [{ f: 'ameliyatsiz', ad: 'İşitme cihazı rozeti' }, { f: 'ameliyatli', ad: 'İmplant rozeti' }, { f: 'arastirma', ad: 'Araştırma rozeti' }];
  editable(ROZET, ['ameliyatsiz', 'ameliyatli', 'arastirma']);

  /* grup: isitme / implant. kume: implant alt başlığı (koklear, kemik, ortakulak, beyinsapi).
     gorselAlt: ekran okuyucu için görselin anlatımı. genis: listenin başında, ayrışan tam genişlikte kart.
     gizli: true olan kart gösterilmez (görseli hazır olunca kaldırılır). Kimlikler (id) değiştirilmez: açıklamalar bunlara bağlı. */
  var DEVICES = [
    { id: 'kulak-ici-karsilastirma', grup: 'isitme', genis: true, ad: 'Kulak içi tipler: yerleşim karşılaştırması', img: 'kulak-ici-karsilastirma.jpg',
      gorselAlt: 'Beş kulak içi cihaz tipinin kulak kepçesi ve dış kulak yolu kesitindeki yerleşimi; turkuaz alan cihazın kapladığı yer. ITE tam konka: konkanın tamamını doldurur. ITE yarım konka: konkanın alt yarısında. Kanal içi (ITC): kanal girişinde, ucu konkada. Tamamen kanal içi (CIC): tamamı kanalda, yüzü kanal ağzında. Görünmez kanal içi (IIC): kanalın derininde, kulak zarına daha yakın. Kulak kepçesinde heliks, antiheliks, simba konka, kavum konka ve lobül işaretli.' },
    { id: 'bte', grup: 'isitme', ad: 'Kulak arkası (BTE)', img: 'bte-2.jpg',
      gorselAlt: 'Kulak arkası işitme cihazı şeması: kulak kepçesinin arkasındaki cihaz gövdesi, mikrofonlar, pil bölmesi, kulak kancası, ses hortumu ve kulak kalıbı.' },
    { id: 'ric', grup: 'isitme', ad: 'Hoparlörü kanalda (RIC)', img: 'ric.jpg',
      gorselAlt: 'Hoparlörü kanalda (RIC) işitme cihazının kulaktaki yerleşimini gösteren görsel.' },
    { id: 'ite-tam', grup: 'isitme', ad: 'Kulak içi, tam konka (ITE)', img: 'ite-tam.jpg',
      gorselAlt: 'Konkanın tamamını dolduran kulak içi (ITE) işitme cihazını gösteren görsel.' },
    { id: 'ite-yarim', grup: 'isitme', ad: 'Kulak içi, yarım konka (ITE)', img: 'ite-yarim.jpg',
      gorselAlt: 'Konkanın alt yarısını dolduran kulak içi (ITE) işitme cihazını gösteren görsel.' },
    { id: 'itc', grup: 'isitme', ad: 'Kanal içi (ITC)', img: 'itc.jpg',
      gorselAlt: 'Kanal girişine yerleşen kanal içi (ITC) işitme cihazını gösteren görsel.' },
    { id: 'cic', grup: 'isitme', ad: 'Tamamen kanal içi (CIC)', img: 'cic.jpg',
      gorselAlt: 'Tamamı kulak kanalında duran (CIC) işitme cihazını gösteren görsel.' },
    { id: 'iic', grup: 'isitme', ad: 'Görünmez kanal içi (IIC)', img: 'iic.jpg',
      gorselAlt: 'Kulak kanalının derinine yerleşen görünmez kanal içi (IIC) işitme cihazını gösteren görsel.' },
    { id: 'cros-bicros', grup: 'isitme', ad: 'CROS / BiCROS', img: 'cros-bicros.jpg',
      gorselAlt: 'CROS ve BiCROS şeması, iki baş yan yana. Solda CROS: işitmeyen kulaktaki verici mikrofon, sesi kablosuz olarak normal işiten kulaktaki alıcıya aktarır, yükseltme yoktur. Sağda BiCROS: alıcı, işitme kayıplı iyi kulakta aynı zamanda işitme cihazıdır.' },
    { id: 'kemik-bant', grup: 'isitme', ad: 'Kemik iletimli, bantlı', img: 'kemik-bant-2.jpg',
      gorselAlt: 'Bantlı kemik iletimli cihaz şeması: esnek kafa bandı, ses işlemcisini kulak arkasında mastoid kemiğin üzerine bastırır; titreşim deriden kemiğe geçer. Ameliyat gerekmez.' },
    { id: 'kemik-yapiskan', grup: 'isitme', ad: 'Kemik iletimli, yapışkan adaptörlü', img: 'kemik-yapiskan.jpg',
      gorselAlt: 'Yapışkan adaptörlü kemik iletim cihazı şeması: ses işlemcisi kulak arkasında deriye yapışan bir adaptöre takılır; küçük kesitte titreşimin deriden mastoid kemiğe, oradan kokleaya ulaştığı gösterilir. Ameliyat ve baskı bandı gerekmez.' },
    { id: 'ki', grup: 'implant', kume: 'koklear', ad: 'Koklear implant', img: 'ki-2.jpg',
      gorselAlt: 'Koklear implantın dış ve iç parçaları. Dış parça: kulak arkasındaki ses işlemcisi, mikrofonlar, kablo, verici bobin ve mıknatıs. İç parça (ameliyatla yerleştirilir): alıcı bobin ve mıknatıs, uyarıcı, referans elektrot ve kokleaya giren elektrot dizisi. Sinyal deri üzerinden aktarılır.' },
    { id: 'ki-elektrot', grup: 'implant', kume: 'koklear', ad: 'Elektrot dizisi karşılaştırması', img: 'ki-elektrot-2.jpg',
      alt: 'Solda lateral duvar elektrodu, sağda perimodiolar elektrot.',
      gorselAlt: 'Koklea modiolus ekseninden bakılarak iki elektrot dizisi karşılaştırılıyor. Solda lateral duvar elektrodu dış duvara yaslanır ve genellikle daha uzundur. Sağda perimodiolar elektrot modiolusa sarılır ve sinir hücrelerine daha yakındır. İkisi de yuvarlak pencere bölgesinden skala timpaniye girer.' },
    { id: 'eas', grup: 'implant', kume: 'koklear', ad: 'Elektroakustik stimülasyon (EAS)', img: 'eas-2.jpg',
      gorselAlt: 'Elektroakustik stimülasyon şeması: aynı kulakta pes sesler akustik, tiz sesler elektrik uyarımla verilir. Kulak arkasındaki ses işlemcisine bağlı akustik birim kanaldadır; verici bobin ve deri altındaki implant kısa elektrot dizisini kokleaya gönderir. Küçük çizimde koklea: bazal bölüm elektrik (tiz sesler), apikal bölüm akustik (pes sesler).' },
    { id: 'baha-perkutan', grup: 'implant', kume: 'kemik', ad: 'Perkütan kemik iletim implantı', img: 'baha-perkutan-2.jpg',
      gorselAlt: 'Perkütan kemik iletim implantı kesiti: ses işlemcisi, deriden geçen abutment ile temporal kemiğe (mastoid) kaynaşmış titanyum implanta doğrudan bağlanır; titreşim doğrudan kemiğe iletilir.' },
    { id: 'transkutan-pasif', grup: 'implant', kume: 'kemik', ad: 'Pasif transkütanöz kemik iletim implantı', img: 'transkutan-pasif-2.jpg',
      gorselAlt: 'Pasif transkütanöz kemik iletim implantı kesiti: titreşimi dıştaki ses işlemcisi üretir; dış mıknatıs, sağlam derinin altındaki ve kemiğe vidayla sabitlenmiş mıknatısa tutunur. Titreşim deri üzerinden temporal kemiğe (mastoid) geçer.' },
    { id: 'transkutan-aktif', grup: 'implant', kume: 'kemik', ad: 'Aktif transkütanöz kemik iletim implantı', img: 'transkutan-aktif.jpg',
      gorselAlt: 'Aktif transkütanöz kemik iletim implantı kesiti: dıştaki ses işlemcisi mıknatısla tutunur; sinyal ve enerji sağlam deri üzerinden deri altındaki alıcı bobine aktarılır. Titreşimi kemik yuvasına vidayla sabitlenmiş transdüser üretir; titreşim kemik yoluyla kokleaya ulaşır.' },
    { id: 'orta-kulak-yarim', grup: 'implant', kume: 'ortakulak', ad: 'Orta kulak implantı, yarı implante', img: 'orta-kulak-yarim-2.jpg',
      gorselAlt: 'Yarı implante orta kulak implantı şeması: dıştaki ses işlemcisi deri altındaki alıcıya sinyal gönderir; iletken kablo, kemikçik zincirine bağlı titreşim transdüserine gider ve zinciri doğrudan titreştirir. Kulak zarı, kemikçikler ve koklea işaretli.' },
    { id: 'orta-kulak-tam', grup: 'implant', kume: 'ortakulak', ad: 'Orta kulak implantı, tam implante', img: 'orta-kulak-tam-2.jpg',
      gorselAlt: 'Tam implante orta kulak implantı şeması: dışarıda parça yoktur. Deri altında pil ve elektronik ünite ile deri altı mikrofon bulunur; iletken kablo, kemikçiğe bağlı titreşim transdüserine gider. Pil deri üzerinden şarj edilir.' },
    { id: 'abi-yuzey', grup: 'implant', kume: 'beyinsapi', ad: 'İşitsel beyin sapı implantı (ABI), yüzey elektrotlu', img: 'abi-yuzey.jpg',
      gorselAlt: 'Yüzey elektrotlu işitsel beyin sapı implantı, beyin sapı düzeyinden yatay kesit (önde ön, altta arka). Elektrot taşıyıcı koklear çekirdeğin yüzeyine yerleştirilir; alıcı-uyarıcı saçlı deri altındadır ve kablo kafatasındaki cerrahi açıklıktan girer. Beyin sapı, IV. ventrikül ve serebellum işaretli. Küçük çizimde taşıyıcının önden görünüşü.' },
    { id: 'abi-penetran', grup: 'implant', kume: 'beyinsapi', ad: 'Penetran ABI', img: 'abi-penetran-2.jpg', rozetEk: ['arastirma'],
      gorselAlt: 'Penetran işitsel beyin sapı implantı (PABI), beyin sapı düzeyinden yatay kesit. İğne elektrotlar koklear çekirdeğin içine girer; alıcı-uyarıcı saçlı deri altındadır ve kablo cerrahi açıklıktan girer. Beyin sapı, IV. ventrikül ve serebellum işaretli. Küçük çizimde taşıyıcının yandan görünüşü.' }
  ];
  var devText = {};
  var CIHAZ_ALAN = [{ f: 'ad', ad: 'Cihaz adı' }, { f: 'alt', ad: 'Görsel altı not (isteğe bağlı)' },
    { f: 'gorselAlt', ad: 'Görselin sözlü anlatımı (ekran okuyucu için)', cok: true }];
  DEVICES.forEach(function (d) {
    if (!d.alt) d.alt = ''; if (!d.gorselAlt) d.gorselAlt = '';
    d.key = 'cihaz.' + d.id; editable(d, ['ad', 'alt', 'gorselAlt']);
  });
  function devKutu(d) { return $('dev-' + (d.grup === 'implant' ? d.kume : 'isitme')); }
  function renderDevices() {
    document.querySelectorAll('#p-isitme .board, #p-implant .board').forEach(function (b) { b.replaceChildren(); });
    DEVICES.forEach(function (d) { if (!d.gizli) devKutu(d).appendChild(deviceCard(d)); });
    var ra = $('rozet-admin');
    ra.replaceChildren();
    var a = adminPart(ROZET.key, ROZET, ROZET_ALAN, 'Rozet yazılarını düzenle');
    if (a) ra.appendChild(a);
  }
  function rozetler(d) {
    // İşitme cihazlarında "Ameliyatsız" rozeti her kartta tekrarlandığı için gösterilmez (2026-11-17); implantlarda kalır.
    var r = (d.grup === 'implant' ? ['ameliyatli'] : []).concat(d.rozetEk || []);
    var kutu = h('div', { 'class': 'rozetler' }, r.map(function (k) { return h('span', { 'class': 'rozet rozet-' + k, text: ROZET[k] }); }));
    // Görselin büyütülebildiğini gösteren küçük simge: görselin üstüne değil (etiketleri kapatmasın), rozet satırının sağına.
    if (d.img) kutu.appendChild(h('span', { 'class': 'dev-buyut', 'aria-hidden': 'true' }, [svgBuyut()]));
    return kutu;
  }
  function devGorsel(d) {
    if (!d.img) return h('div', { 'class': 'dev-img dev-ph', text: 'Görsel yenilenecek' });
    var src = 'images/devices/' + d.img, alt = d.gorselAlt || d.ad;
    var b = h('button', { 'class': 'dev-img-btn', type: 'button', 'aria-label': d.ad + ': görseli tam ekran aç' }, [
      h('img', { 'class': 'dev-img', src: src, alt: alt, loading: 'lazy' })
    ]);
    b.addEventListener('click', function () {
      if (window.Goruntuleyici) window.Goruntuleyici.ac({ src: src, alt: alt, baslik: d.ad, geri: b });
    });
    return b;
  }
  function svgBuyut() {
    var ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '18'); s.setAttribute('height', '18');
    var p = document.createElementNS(ns, 'path');
    p.setAttribute('d', 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5');
    s.appendChild(p);
    return s;
  }
  function deviceCard(d) {
    var maddeler = devText[d.id] || [];
    // İki sütunlu düzen; geniş kart ve düzenlenmekte olan kart iki sütunu birden kaplar.
    var card = h('article', { 'class': 'item dev' + (d.genis ? ' genis' : '') + (editingKey === d.key ? ' duzenleniyor' : ''), 'data-cihaz': d.id }, [
      devGorsel(d),
      rozetler(d),
      h('h4', { 'class': 'item-title', text: d.ad }),
      d.alt ? h('div', { 'class': 'meta', text: d.alt }) : null,
      maddeler.length ? h('ul', { 'class': 'dev-list' }, maddeler.map(function (x) { return h('li', { text: x }); })) : null
    ]);
    // Açıklama maddeleri ayrı kayıtta (cihazlar/{id}); ad ve alt not icerik/cihaz.{id} kaydında.
    var taId = 'ed-dev-' + d.id;
    var ta = h('textarea', { id: taId, maxlength: '3000' });
    ta.value = maddeler.join('\n');
    var extra = {
      node: h('div', { 'class': 'fld' }, [h('label', { 'for': taId, text: 'Açıklama (her satıra bir madde, en çok 20)' }), ta]),
      save: function () {
        var list = ta.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 20);
        var ref = dbRef.collection('cihazlar').doc(d.id);
        return list.length ? ref.set({ maddeler: list, guncelleme: Date.now() }) : ref.delete();
      }
    };
    var admin = adminPart(d.key, d, CIHAZ_ALAN, maddeler.length ? 'Düzenle' : 'Açıklama ekle / düzenle', extra);
    if (admin) card.appendChild(admin);
    return card;
  }
  function refreshDevices() {
    DEVICES.forEach(function (d) { applyOv(d.key, d); });
    applyOv(ROZET.key, ROZET);
    renderDevices();
  }
  renderDevices();

  /* ---------- 3D model (gorsel3d/) ----------
     Görüntüleyici gorsel3d/gorsel3d.js, metinler gorsel3d/gorsel3d-veri.js (window.GORSEL3D_VERI).
     Tembel yükleme: Gorsel3D.kur yalnızca 3D sayfası (#3d, route) ilk kez açılınca çağrılır (periferik.bin ~4 MB),
     sonraki açılışlarda aynı örnek kullanılır. Yönetici düzenlemesi: icerik/g3d.bolum.<id>, g3d.yapi.<id>,
     g3d.kepce (ad, aciklama) ve g3d.metin (ipucu, not). "Düzenle" bilgi kartına kartEki kancasıyla eklenir. */
  var G3D = window.GORSEL3D_VERI, g3d = null, G3D_ALAN = [{ f: 'ad', ad: 'Ad' }, { f: 'aciklama', ad: 'Açıklama', cok: true }];
  var G3D_METIN_ALAN = [{ f: 'ipucu', ad: 'İpucu (modelin altında)', cok: true }, { f: 'not', ad: 'Not (sayfanın altında)', cok: true }, { f: 'yakinlastir', ad: 'Büyüteç ipucu: yakınlaştır' }, { f: 'uzaklastir', ad: 'Büyüteç ipucu: uzaklaştır' },
    { f: 'etiketKepce', ad: 'Model üzerinde kepçe yazısı' }, { f: 'etiketKoklea', ad: 'Model üzerinde koklea yazısı' }, { f: 'yazilariGizle', ad: 'Yazıları gizle düğmesinin ipucu' }, { f: 'yazilariGoster', ad: 'Yazıları göster düğmesinin ipucu' }];
  if (G3D) {
    G3D.bolumler.forEach(function (b) { b.key = 'g3d.bolum.' + b.id; editable(b, ['ad', 'aciklama']); });
    Object.keys(G3D.yapilar).forEach(function (id) { var y = G3D.yapilar[id]; y.key = 'g3d.yapi.' + id; editable(y, y.etiket != null ? ['ad', 'aciklama', 'etiket'] : ['ad', 'aciklama']); });
    G3D.kepce.key = 'g3d.kepce'; editable(G3D.kepce, ['ad', 'aciklama']);
    G3D.metinler.key = 'g3d.metin'; editable(G3D.metinler, G3D_METIN_ALAN.map(function (a) { return a.f; }));
  }
  function g3dNesne(tur, kimlik) {
    if (tur === 'yapi') return G3D.yapilar[kimlik];
    if (tur === 'kepce') return G3D.kepce;
    if (tur === 'metin') return G3D.metinler;
    return G3D.bolumler.filter(function (b) { return b.id === kimlik; })[0];
  }
  function g3dKartEki(tur, kimlik, yuva) {
    var o = g3dNesne(tur, kimlik); if (!o) return;
    var a = tur === 'metin' ? adminPart(o.key, o, G3D_METIN_ALAN, 'İpucu, not ve model yazılarını düzenle') : adminPart(o.key, o, o.etiket != null ? KT_YAPI_ALAN : G3D_ALAN, 'Düzenle');
    if (a) yuva.appendChild(a);
  }
  function kur3d() {
    if (g3d || !G3D || !window.Gorsel3D) return;
    g3d = window.Gorsel3D.kur($('g3d-kok'), { veri: G3D, veriYolu: 'gorsel3d/', kartEki: g3dKartEki });
  }
  /* ---------- Koklea kesiti ve tüylü hücreler (korti/, 2026-11-21) ----------
     Görüntüleyici korti/korti.js, yazılar korti/korti-veri.js (window.KORTI_VERI). Model kodla üretilir (dosya inmez).
     Yönetici düzenlemesi: icerik/korti.yapi.<id> (ad, aciklama), korti.genel (ad, aciklama), korti.metin (ipucu, not, etiket, genelGorunum). */
  var KT_ANIM_ALAN = [{ f: 'asamaYukari', ad: 'Aşama yazısı: baziler membran yukarı', cok: true }, { f: 'asamaAsagi', ad: 'Aşama yazısı: baziler membran aşağı', cok: true }, { f: 'ipucu', ad: 'İpucu (modelin altında)', cok: true }, { f: 'not', ad: 'Not (renkler ve kaynak)', cok: true }, { f: 'etiket', ad: 'Modelin sağ üstündeki yazı' }, { f: 'etiketIth', ad: 'Model üzerinde iç tüylü hücre kısaltması' }, { f: 'etiketDth', ad: 'Model üzerinde dış tüylü hücre kısaltması' }, { f: 'yazilariGizle', ad: 'Yazıları gizle düğmesinin ipucu' }, { f: 'yazilariGoster', ad: 'Yazıları göster düğmesinin ipucu' }, { f: 'yakinlastir', ad: 'Büyüteç ipucu: yakınlaştır' }, { f: 'uzaklastir', ad: 'Büyüteç ipucu: uzaklaştır' }, { f: 'oynat', ad: 'Oynat düğmesinin ipucu' }, { f: 'duraklat', ad: 'Duraklat düğmesinin ipucu' }, { f: 'genelGorunum', ad: 'Genel görünüm düğmesinin ipucu' }];
  var KT_YAPI_ALAN = [{ f: 'ad', ad: 'Ad' }, { f: 'aciklama', ad: 'Açıklama', cok: true }, { f: 'etiket', ad: 'Model üzerindeki kısa yazı' }];
  var KT = window.KORTI_VERI, kt = null, KT_METIN_ALAN = [{ f: 'ipucu', ad: 'İpucu (modelin altında)', cok: true }, { f: 'not', ad: 'Not (sayfanın altında)', cok: true }, { f: 'etiket', ad: 'Modelin sağ üstündeki yazı' }, { f: 'genelGorunum', ad: 'Genel görünüm düğmesinin ipucu' }, { f: 'yakinlastir', ad: 'Büyüteç ipucu: yakınlaştır' }, { f: 'uzaklastir', ad: 'Büyüteç ipucu: uzaklaştır' }];
  var KT_3D_ALAN = KT_METIN_ALAN.concat([{ f: 'etiketIth', ad: 'Model üzerinde iç tüylü hücre kısaltması' }, { f: 'etiketDth', ad: 'Model üzerinde dış tüylü hücre kısaltması' }, { f: 'yazilariGizle', ad: 'Yazıları gizle düğmesinin ipucu' }, { f: 'yazilariGoster', ad: 'Yazıları göster düğmesinin ipucu' }]);
  if (KT) {
    Object.keys(KT.yapilar).forEach(function (id) { var y = KT.yapilar[id]; y.key = 'korti.yapi.' + id; editable(y, y.etiket != null ? ['ad', 'aciklama', 'etiket'] : ['ad', 'aciklama']); });
    KT.genel.key = 'korti.genel'; editable(KT.genel, ['ad', 'aciklama']);
    KT.metinler.key = 'korti.metin'; editable(KT.metinler, KT_3D_ALAN.map(function (a) { return a.f; }));
    if (KT.anim) { KT.anim.genel.key = 'korti.anim.genel'; editable(KT.anim.genel, ['ad', 'aciklama']); KT.anim.metinler.key = 'korti.anim.metin'; editable(KT.anim.metinler, KT_ANIM_ALAN.map(function (a) { return a.f; })); }
  }
  function ktKartEki(tur, kimlik, yuva) {
    var o = tur === 'yapi' ? KT.yapilar[kimlik] : tur === 'metin' ? KT.metinler : KT.genel; if (!o) return;
    var a = tur === 'metin' ? adminPart(o.key, o, KT_3D_ALAN, 'İpucu, not ve model yazılarını düzenle') : adminPart(o.key, o, o.etiket != null ? KT_YAPI_ALAN : G3D_ALAN, 'Düzenle');
    if (a) yuva.appendChild(a);
  }
  function ktAnimKartEki(tur, kimlik, yuva) {
    if (tur === 'yapi') return ktKartEki(tur, kimlik, yuva);
    var o = tur === 'metin' ? KT.anim.metinler : KT.anim.genel;
    var a = tur === 'metin' ? adminPart(o.key, o, KT_ANIM_ALAN, 'Animasyon yazılarını düzenle') : adminPart(o.key, o, G3D_ALAN, 'Düzenle');
    if (a) yuva.appendChild(a);
  }
  function kurKorti() { if (kt || !KT || !window.Korti) return; kt = window.Korti.kur($('kt-kok'), { veri: KT, kartEki: ktKartEki }); }
  // Denge sistemi (korti/denge3d.js): yönetici düzenlemesi icerik/denge3d.yapi.<id>, denge3d.genel, denge3d.metin
  var DN = window.DENGE3D_VERI, dn = null, DN_METIN_ALAN = KT_METIN_ALAN.concat([{ f: 'yazilariGizle', ad: 'Yazıları gizle düğmesinin ipucu' }, { f: 'yazilariGoster', ad: 'Yazıları göster düğmesinin ipucu' }]);
  if (DN) {
    Object.keys(DN.yapilar).forEach(function (id) { var y = DN.yapilar[id]; y.key = 'denge3d.yapi.' + id; editable(y, y.etiket != null ? ['ad', 'aciklama', 'etiket'] : ['ad', 'aciklama']); });
    DN.genel.key = 'denge3d.genel'; editable(DN.genel, ['ad', 'aciklama']);
    DN.metinler.key = 'denge3d.metin'; editable(DN.metinler, DN_METIN_ALAN.map(function (a) { return a.f; }));
  }
  function dnKartEki(tur, kimlik, yuva) {
    var o = tur === 'yapi' ? DN.yapilar[kimlik] : tur === 'metin' ? DN.metinler : DN.genel; if (!o) return;
    var a = tur === 'metin' ? adminPart(o.key, o, DN_METIN_ALAN, 'İpucu, not ve düğme yazılarını düzenle') : adminPart(o.key, o, o.etiket != null ? KT_YAPI_ALAN : G3D_ALAN, 'Düzenle');
    if (a) yuva.appendChild(a);
  }
  function kurDenge() { if (dn || !DN || !window.Denge3D) return; dn = window.Denge3D.kur($('dn-kok'), { veri: DN, kartEki: dnKartEki }); }
  // Ampulla kesiti (korti/ampulla3d.js, 2026-11-22): yönetici düzenlemesi icerik/ampulla3d.yapi.<id>, ampulla3d.genel, ampulla3d.metin
  var AM_ANIM_ALAN = [{ f: 'asamaDinlenim', ad: 'Aşama yazısı: dinlenim', cok: true }, { f: 'asamaHizlanma', ad: 'Aşama yazısı: hızlanma', cok: true }, { f: 'asamaSabit', ad: 'Aşama yazısı: sabit hız', cok: true }, { f: 'asamaYavaslama', ad: 'Aşama yazısı: yavaşlama', cok: true }, { f: 'asamaDonus', ad: 'Aşama yazısı: kupulanın dönüşü', cok: true }, { f: 'ipucu', ad: 'İpucu (modelin altında)', cok: true }, { f: 'not', ad: 'Not (renkler ve kaynak)', cok: true }, { f: 'etiket', ad: 'Modelin sağ üstündeki yazı' }, { f: 'basEtiket', ad: 'Baş göstergesinin yazısı' }, { f: 'yonKanal', ad: 'Model üzerindeki yön yazısı: kanal tarafı' }, { f: 'yonUtrikulus', ad: 'Model üzerindeki yön yazısı: utrikulus tarafı' }, { f: 'yazilariGizle', ad: 'Yazıları gizle düğmesinin ipucu' }, { f: 'yazilariGoster', ad: 'Yazıları göster düğmesinin ipucu' }, { f: 'yakinlastir', ad: 'Büyüteç ipucu: yakınlaştır' }, { f: 'uzaklastir', ad: 'Büyüteç ipucu: uzaklaştır' }, { f: 'oynat', ad: 'Oynat düğmesinin ipucu' }, { f: 'duraklat', ad: 'Duraklat düğmesinin ipucu' }, { f: 'genelGorunum', ad: 'Genel görünüm düğmesinin ipucu' }];
  var AMV = window.AMPULLA3D_VERI, am = null, AM_METIN_ALAN = DN_METIN_ALAN.concat([{ f: 'yonKanal', ad: 'Model üzerindeki yön yazısı: kanal tarafı' }, { f: 'yonUtrikulus', ad: 'Model üzerindeki yön yazısı: utrikulus tarafı' }]);
  if (AMV) {
    Object.keys(AMV.yapilar).forEach(function (id) { var y = AMV.yapilar[id]; y.key = 'ampulla3d.yapi.' + id; editable(y, y.etiket != null ? ['ad', 'aciklama', 'etiket'] : ['ad', 'aciklama']); });
    AMV.genel.key = 'ampulla3d.genel'; editable(AMV.genel, ['ad', 'aciklama']);
    AMV.metinler.key = 'ampulla3d.metin'; editable(AMV.metinler, AM_METIN_ALAN.map(function (a) { return a.f; }));
    if (AMV.anim) { AMV.anim.genel.key = 'ampulla3d.anim.genel'; editable(AMV.anim.genel, ['ad', 'aciklama']); AMV.anim.metinler.key = 'ampulla3d.anim.metin'; editable(AMV.anim.metinler, AM_ANIM_ALAN.map(function (a) { return a.f; })); }
  }
  function amKartEki(tur, kimlik, yuva) {
    var o = tur === 'yapi' ? AMV.yapilar[kimlik] : tur === 'metin' ? AMV.metinler : AMV.genel; if (!o) return;
    var a = tur === 'metin' ? adminPart(o.key, o, AM_METIN_ALAN, 'İpucu, not ve model yazılarını düzenle') : adminPart(o.key, o, o.etiket != null ? KT_YAPI_ALAN : G3D_ALAN, 'Düzenle');
    if (a) yuva.appendChild(a);
  }
  function amAnimKartEki(tur, kimlik, yuva) {
    if (tur === 'yapi') return amKartEki(tur, kimlik, yuva);
    var o = tur === 'metin' ? AMV.anim.metinler : AMV.anim.genel;
    var a = tur === 'metin' ? adminPart(o.key, o, AM_ANIM_ALAN, 'Animasyon yazılarını düzenle') : adminPart(o.key, o, G3D_ALAN, 'Düzenle');
    if (a) yuva.appendChild(a);
  }
  function kurAmpulla() { if (am || !AMV || !window.Ampulla3D) return; am = window.Ampulla3D.kur($('am-kok'), { veri: AMV, kartEki: amKartEki }); }
  function refreshKorti() {
    if (!KT) return;
    Object.keys(KT.yapilar).forEach(function (id) { applyOv(KT.yapilar[id].key, KT.yapilar[id]); });
    applyOv(KT.genel.key, KT.genel); applyOv(KT.metinler.key, KT.metinler);
    if (KT.anim) { applyOv(KT.anim.genel.key, KT.anim.genel); applyOv(KT.anim.metinler.key, KT.anim.metinler); }
    if (kt) kt.yenile();
    if (slC) slC.yenile();
    if (DN) {
      Object.keys(DN.yapilar).forEach(function (id) { applyOv(DN.yapilar[id].key, DN.yapilar[id]); });
      applyOv(DN.genel.key, DN.genel); applyOv(DN.metinler.key, DN.metinler);
      if (dn) dn.yenile();
    }
    if (AMV) {
      Object.keys(AMV.yapilar).forEach(function (id) { applyOv(AMV.yapilar[id].key, AMV.yapilar[id]); });
      applyOv(AMV.genel.key, AMV.genel); applyOv(AMV.metinler.key, AMV.metinler);
      if (AMV.anim) { applyOv(AMV.anim.genel.key, AMV.anim.genel); applyOv(AMV.anim.metinler.key, AMV.anim.metinler); }
      if (am) am.yenile();
    }
  }
  // 3D sayfası: liste ya da seçilen model; başlık #uc-metinler'den (yönetici düzenler)

  function ucGoster(alt) {
    $('uc-liste-kutu').hidden = !!alt; $('g3d-kok').hidden = alt !== 'periferik'; $('dn-kok').hidden = alt !== 'denge'; $('kt-kok').hidden = alt !== 'korti'; $('am-kok').hidden = alt !== 'ampulla';
    var b = document.querySelector('#uc-metinler [data-m="' + (alt || 'liste') + '"]'); $('uc-baslik').textContent = b ? b.textContent.trim() : '';
    if (alt === 'periferik') kur3d(); else if (alt === 'denge') kurDenge(); else if (alt === 'korti') kurKorti(); else if (alt === 'ampulla') kurAmpulla();
  }
  function refresh3d() {
    if (!G3D) return;
    G3D.bolumler.forEach(function (b) { applyOv(b.key, b); });
    Object.keys(G3D.yapilar).forEach(function (id) { applyOv(G3D.yapilar[id].key, G3D.yapilar[id]); });
    applyOv(G3D.kepce.key, G3D.kepce);
    applyOv(G3D.metinler.key, G3D.metinler);
    if (g3d) g3d.yenile();
  }
  /* ---------- Ses laboratuvarı (seslab/, 2026-11-18) ----------
     seslab/seslab.js, gorsel3d.js'in kopyasından türetildi; 3D modelini (gorsel3d/periferik.*) yalnızca okur.
     Yönetici düzenlemesi: icerik/sl.sahne.<id> (ad, aciklama), sl.metin (uyari, frekansNot, sesNot, not).
     Yapıya dokununca çıkan ad/açıklama 3D sayfasıyla ortak (g3d.yapi.<id>). */
  var SL = window.SESLAB_VERI, sl = null, slG = null, slD = null, slC = null, slA = null, slB = null, slO = null, slE = null, slT = null, slV = null, slS = null, slKT = null, slKP = null;   // slKT: kendi işitme testim (seslab/kendi.js)   // slE: çocukta işitsel gelişim (seslab/gelisim.js)   // slO: ses düzeyi ölçer (seslab/olcer.js)   // slB: ABR uyaranları (seslab/abr.js)
   // slD: hasta nasıl duyar (seslab/duyum.js)   // slA: ampulla animasyonu (korti/ampulla3d.js)
    // slC: Corti organı animasyonu (korti/korti.js)   // slG: dağılma (seslab/dagilma.js)
  var SL_METIN_ALAN = [{ f: 'uyari', ad: 'Uyarı (modelin altında)', cok: true }, { f: 'frekansNot', ad: 'Frekans notu ({f} frekans, {y} yüzde, {bolge} bölge)', cok: true },
    { f: 'sesNot', ad: 'Ses düğmesinin altındaki not', cok: true },
    { f: 'genelGorunum', ad: 'Genel görünüm düğmesinin ipucu' }, { f: 'oynat', ad: 'Oynat düğmesinin ipucu' }, { f: 'duraklat', ad: 'Duraklat düğmesinin ipucu' }, { f: 'not', ad: 'Not (sayfanın altında)', cok: true },
    { f: 'enerjiBaslik', ad: 'Enerji dönüşümü başlığı' },
    { f: 'enerji1Ad', ad: '1. aşama adı' }, { f: 'enerji1Alt', ad: '1. aşama alt yazısı' }, { f: 'enerji2Ad', ad: '2. aşama adı' }, { f: 'enerji2Alt', ad: '2. aşama alt yazısı' },
    { f: 'enerji3Ad', ad: '3. aşama adı' }, { f: 'enerji3Alt', ad: '3. aşama alt yazısı' }, { f: 'enerji4Ad', ad: '4. aşama adı' }, { f: 'enerji4Alt', ad: '4. aşama alt yazısı' },
    { f: 'enerjiNot', ad: 'Enerji dönüşümü açıklaması', cok: true },
    { f: 'modIsitme', ad: 'İşitme düğmesi' }, { f: 'modDenge', ad: 'Denge düğmesi' }, { f: 'adimBasligi', ad: 'Adım başlığı (denge)' }, { f: 'yerEtiketi', ad: 'Yer etiketi (denge)' }, { f: 'yakinlastir', ad: 'Yakınlaştır düğmesi' }, { f: 'basiGoster', ad: 'Uzaklaştır düğmesi (yakın görünümde)' }, { f: 'basiGizle', ad: 'Baş aç/kapa ipucu: gizle' }, { f: 'basiGosterAc', ad: 'Baş aç/kapa ipucu: göster' }, { f: 'tumunuOynat', ad: 'Tümünü oynat düğmesi' }, { f: 'tumunuDurdur', ad: 'Tümünü oynat → duraklat yazısı' }, { f: 'devamEt', ad: 'Tümünü oynat → devam et yazısı' }, { f: 'basaDon', ad: 'Başa dön düğmesi (denge)' },
    { f: 'dengeUyari', ad: 'Uyarı (denge kipinde, modelin altında)', cok: true }];
  var SL_KUCUK_ALAN = G3D_ALAN.concat([{ f: 'kisa', ad: 'Küçük tuştaki kısa yazı' }]);
  // Dağılma (#seslab/dagilma, seslab/dagilma.js): ortak yazılar icerik/sl.dagilma, sahneler sl.dagilma.duvar ve sl.dagilma.bas
  var SL_DAG_ORTAK = [{ f: 'sahneDuvar', ad: '1. sahne düğmesi' }, { f: 'sahneBas', ad: '2. sahne düğmesi' }, { f: 'frekansBasligi', ad: 'Frekans başlığı' },
    { f: 'dalgaBoyu', ad: '"Dalga boyu" yazısı' }, { f: 'tasiyor', ad: 'Dalga boyu çerçeveden uzunken ek' },
    { f: 'durumBuyuk', ad: 'Durum başlığı: büyük' }, { f: 'durumEsit', ad: 'Durum başlığı: eşit' }, { f: 'durumKucuk', ad: 'Durum başlığı: küçük' },
    { f: 'esitAyrinti', ad: 'Eşit olunca ne olur (açıklama)', cok: true }, { f: 'uyari', ad: 'Uyarı', cok: true }, { f: 'kaynakNot', ad: 'Kaynak', cok: true }];
  var SL_DAG_SAHNE = [{ f: 'baslik', ad: 'Açıklama başlığı' }, { f: 'aciklama', ad: 'Açıklama', cok: true }, { f: 'engelAdi', ad: 'Engelin adı (bilgi satırı)' },
    { f: 'buyuk', ad: 'Dalga boyu engelden büyükken', cok: true }, { f: 'esit', ad: 'Dalga boyu engele eşitken', cok: true }, { f: 'kucuk', ad: 'Dalga boyu engelden küçükken', cok: true },
    { f: 'azalmaAlcak', ad: 'Azalma (1500 Hz altı; yalnızca baş)', cok: true }, { f: 'azalmaYuksek', ad: 'Azalma (1500 Hz ve üstü; yalnızca baş)', cok: true },
    { f: 'olcer1', ad: '1. çubuk' }, { f: 'olcer2', ad: '2. çubuk' }, { f: 'kaynak', ad: 'Çizimde: kaynak' }, { f: 'duvar', ad: 'Çizimde: duvar' }, { f: 'bina', ad: 'Çizimde: bina' },
    { f: 'basEtiket', ad: 'Çizimde: baş' }, { f: 'golgeEtiket', ad: 'Çizimde: gölge' }, { f: 'sacilmaEtiket', ad: 'Çizimde: kırınım' }, { f: 'kismiGolgeEtiket', ad: 'Çizimde: kısmi akustik gölge (yalnızca duvar)' },
    { f: 'canvasEtiketi', ad: 'Ekran okuyucu açıklaması', cok: true }];
  // Hasta nasıl duyar? (#seslab/duyum, seslab/duyum.js): ortak yazılar icerik/sl.duyum, durumlar sl.duyum.<om|ic|ki|an>
  var SL_DUY_ORTAK = [{ f: 'durumOM', ad: 'Düğme: otitis media' }, { f: 'durumIC', ad: 'Düğme: işitme cihazı' }, { f: 'durumKI', ad: 'Düğme: koklear implant' }, { f: 'durumAN', ad: 'Düğme: işitsel nöropati' },
    { f: 'hafif', ad: 'Derece: hafif' }, { f: 'orta', ad: 'Derece: orta' }, { f: 'ileri', ad: 'Derece: ileri' }, { f: 'agir', ad: 'Derece: ağır' },
    { f: 'cihazKapali', ad: 'Cihaz kapalı düğmesi' }, { f: 'cihazAcik', ad: 'Cihaz açık düğmesi' }, { f: 'tasiyiciGurultu', ad: 'Gürültü taşıyıcı düğmesi' }, { f: 'tasiyiciTon', ad: 'Ton taşıyıcı düğmesi' },
    { f: 'calNormal', ad: 'Normal işitme düğmesi' }, { f: 'calBenzetim', ad: 'Benzetimi çal düğmesi' }, { f: 'durdur', ad: 'Durdur yazısı' }, { f: 'hazirlaniyor', ad: 'Hazırlanıyor yazısı' }, { f: 'sesYok', ad: 'Ses çalınamıyor' },
    { f: 'spektroNormal', ad: 'Spektrogram: normal' }, { f: 'spektroBenzetim', ad: 'Spektrogram: benzetim' }, { f: 'spektroBekle', ad: 'Spektrogram: hazırlanıyor' }, { f: 'spektroAciklama', ad: 'Spektrogram açıklaması', cok: true },
    { f: 'neDuyarsin', ad: '"Ne duyarsın?" başlığı' }, { f: 'uyari', ad: 'Uyarı', cok: true }, { f: 'kaynakNot', ad: 'Kaynak', cok: true }];
  var SL_DUY_DURUM = [{ f: 'baslik', ad: 'Başlık' }, { f: 'ayarAdi', ad: 'Kaydırıcının adı' }, { f: 'aciklama', ad: 'Açıklama', cok: true }, { f: 'duyulan', ad: 'Benzetimde ne duyulur', cok: true }, { f: 'not', ad: 'Not ve kaynak ({odyogram}: örnek odyogram)', cok: true }];
  // ABR uyaranları (#seslab/abr, seslab/abr.js): ortak yazılar icerik/sl.abr, sekmeler sl.abr.<klik|tb|chirp|karsilastir>
  var SL_ABR_ORTAK = [{ f: 'frekansBasligi', ad: 'Tone burst frekansı başlığı' }, { f: 'sarmalBaslik', ad: 'Sarmal koklea başlığı' }, { f: 'ovalPencere', ad: 'Sarmalda: oval pencere' }, { f: 'sesGiriyor', ad: 'Sarmalda: ses giriyor' }, { f: 'sarmalNot', ad: 'Karşılaştırmada sarmalın altındaki not', cok: true }, { f: 'etiketUyaran', ad: 'Çizimde: uyaran' }, { f: 'etiketKoklea', ad: 'Çizimde: baziler membran' },
    { f: 'etiketAtesleme', ad: 'Çizimde: ateşlenme zamanı' }, { f: 'etiketToplam', ad: 'Çizimde: toplam yanıt' }, { f: 'toplamKisa', ad: 'Karşılaştırmada: yanıt' },
    { f: 'taban', ad: 'Çizimde: taban' }, { f: 'tepe', ad: 'Çizimde: tepe' }, { f: 'zaman', ad: 'Çizimde: zaman' },
    { f: 'baslikKoklea', ad: '"Kokleada ne olur?" başlığı' }, { f: 'baslikKlinik', ad: '"Klinikte" başlığı' },
    { f: 'uyari', ad: 'Uyarı', cok: true }, { f: 'kaynakNot', ad: 'Kaynak', cok: true }, { f: 'canvasEtiketi', ad: 'Ekran okuyucu açıklaması', cok: true }];
  var SL_ABR_UYARAN = [{ f: 'sekme', ad: 'Sekme düğmesi' }, { f: 'baslik', ad: 'Başlık' }, { f: 'ozet', ad: 'Çizimin altındaki özet', cok: true },
    { f: 'aciklama', ad: 'Açıklama', cok: true }, { f: 'kokleada', ad: 'Kokleada ne olur?', cok: true }, { f: 'klinik', ad: 'Klinikte', cok: true }];
  var SL_ABR_ID = ['klik', 'tb', 'chirp', 'karsilastir'];
  // Ses düzeyi ölçer (#seslab/olcer, seslab/olcer.js): bütün yazılar icerik/sl.olcer
  var SL_OLC_ALAN = [
    { f: 'sekmeOlc', ad: 'Sekme: Ölç' }, { f: 'sekmeDoz', ad: 'Sekme: Doz hesabı' }, { f: 'sekmeDb', ad: 'Sekme: dB hesabı' },
    { f: 'baslat', ad: 'Başlat düğmesi' }, { f: 'durdur', ad: 'Durdur düğmesi' }, { f: 'sifirla', ad: 'Sıfırla düğmesi' },
    { f: 'hazir', ad: 'Durum: başlamadan önce', cok: true }, { f: 'izinBekle', ad: 'Durum: izin bekleniyor' }, { f: 'olcuyor', ad: 'Durum: ölçülüyor', cok: true },
    { f: 'izinYok', ad: 'Durum: izin verilmedi', cok: true }, { f: 'desteklenmiyor', ad: 'Durum: desteklenmiyor', cok: true },
    { f: 'anlik', ad: 'Göstergenin başlığı' }, { f: 'hizli', ad: 'Hızlı düğmesi' }, { f: 'yavas', ad: 'Yavaş düğmesi' }, { f: 'agirlikBaslik', ad: 'Ağırlıklama düğmelerinin adı (ekran okuyucu)' }, { f: 'zamanBaslik', ad: 'Zaman düğmelerinin adı (ekran okuyucu)' },
    { f: 'benzer', ad: 'Benzer ses ({ses})' }, { f: 'altinda', ad: 'En sessiz örnekten düşük' },
    { f: 'grafikBaslik', ad: 'Grafik başlığı' }, { f: 'bolgeAlt', ad: 'Bölge: 80 altı' }, { f: 'bolge80', ad: 'Bölge: 80–85' }, { f: 'bolge85', ad: 'Bölge: 85–87' }, { f: 'bolge87', ad: 'Bölge: 87 ve üstü' }, { f: 'bolgeNot', ad: 'Bölgelerin notu', cok: true },
    { f: 'bantBaslik', ad: 'Oktav bantları başlığı' }, { f: 'bantNot', ad: 'Oktav bantları notu', cok: true },
    { f: 'istatistikBaslik', ad: 'Özet başlığı' }, { f: 'sure', ad: 'Süre' }, { f: 'leq', ad: 'Leq' }, { f: 'lmax', ad: 'Lmax' }, { f: 'lmin', ad: 'Lmin' }, { f: 'l10', ad: 'L10' }, { f: 'l50', ad: 'L50' }, { f: 'l90', ad: 'L90' }, { f: 'istatistikNot', ad: 'Özet notu', cok: true },
    { f: 'orneklerBaslik', ad: 'Örnek sesler başlığı' }, { f: 'ornekler', ad: 'Örnek sesler (her satır: dB|ad)', cok: true },
    { f: 'agirlikKartBaslik', ad: 'Ağırlıklama kartı başlığı' }, { f: 'agirlikGiris', ad: 'Ağırlıklama girişi', cok: true }, { f: 'agirlikA', ad: 'dB(A)', cok: true }, { f: 'agirlikB', ad: 'dB(B)', cok: true },
    { f: 'agirlikC', ad: 'dB(C)', cok: true }, { f: 'agirlikZ', ad: 'dB(Z)', cok: true }, { f: 'agirlikD', ad: 'dB(D)', cok: true }, { f: 'agirlikIpucu', ad: 'Akılda tut', cok: true },
    { f: 'zamanKartBaslik', ad: 'Zaman ağırlığı başlığı' }, { f: 'zamanMetin', ad: 'Zaman ağırlığı metni', cok: true },
    { f: 'dogrulukBaslik', ad: 'Doğruluk başlığı' }, { f: 'dogrulukMetin', ad: 'Doğruluk metni', cok: true }, { f: 'ayarBaslik', ad: 'Ayar başlığı' }, { f: 'ayarMetin', ad: 'Ayar metni', cok: true },
    { f: 'ayarDuzeltme', ad: 'Düzeltme' }, { f: 'ayarYok', ad: 'Ayarlanmadı' }, { f: 'ayarVar', ad: 'Ayarlandı' }, { f: 'ayarSifirla', ad: 'Ayarı sıfırla' },
    { f: 'dozGiris', ad: 'Doz: giriş', cok: true }, { f: 'dozDuzey', ad: 'Doz: düzey sütunu' }, { f: 'dozSaat', ad: 'Doz: saat sütunu' }, { f: 'dozDakika', ad: 'Doz: dakika sütunu' },
    { f: 'dozEkle', ad: 'Doz: satır ekle' }, { f: 'dozSil', ad: 'Doz: satırı sil' }, { f: 'dozOlcumEkle', ad: 'Doz: son ölçümü ekle ({leq}, {sure})' },
    { f: 'dozSonuc', ad: 'Doz: sonuç' }, { f: 'dozToplamSure', ad: 'Doz: toplam süre' }, { f: 'dozAlt', ad: 'Doz: 80 altı', cok: true }, { f: 'doz80', ad: 'Doz: 80 aşıldı', cok: true }, { f: 'doz85', ad: 'Doz: 85 aşıldı', cok: true }, { f: 'doz87', ad: 'Doz: 87 aşıldı', cok: true },
    { f: 'izinBaslik', ad: 'İzin verilen süre başlığı' }, { f: 'izinMetin', ad: 'İzin verilen süre metni', cok: true }, { f: 'izinDuzey', ad: 'Tablo: düzey' }, { f: 'izinSure', ad: 'Tablo: en çok' },
    { f: 'dbGiris', ad: 'dB hesabı girişi', cok: true }, { f: 'topBaslik', ad: 'Toplama başlığı' }, { f: 'topMetin', ad: 'Toplama metni', cok: true }, { f: 'kaynak1', ad: '1. kaynak' }, { f: 'kaynak2', ad: '2. kaynak' }, { f: 'toplam', ad: 'Toplam' },
    { f: 'mesafeBaslik', ad: 'Mesafe başlığı' }, { f: 'mesafeMetin', ad: 'Mesafe metni', cok: true }, { f: 'mesafeDuzey', ad: 'Mesafe: düzey' }, { f: 'mesafe1', ad: 'Mesafe: ölçüm' }, { f: 'mesafe2', ad: 'Mesafe: yeni' }, { f: 'mesafeSonuc', ad: 'Mesafe: sonuç' },
    { f: 'arkaBaslik', ad: 'Arka plan başlığı' }, { f: 'arkaMetin', ad: 'Arka plan metni', cok: true }, { f: 'arkaToplam', ad: 'Arka plan: kaynak çalışırken' }, { f: 'arkaPlan', ad: 'Arka plan: kaynak kapalıyken' }, { f: 'arkaSonuc', ad: 'Arka plan: sonuç' },
    { f: 'arkaGerekYok', ad: 'Arka plan: düzeltme gerekmez' }, { f: 'arkaBelirsiz', ad: 'Arka plan: belirsiz' }, { f: 'arkaGecersiz', ad: 'Arka plan: geçersiz' },
    { f: 'uyari', ad: 'Uyarı', cok: true }, { f: 'kaynakNot', ad: 'Kaynak', cok: true }, { f: 'canvasGrafik', ad: 'Ekran okuyucu: grafik', cok: true }, { f: 'canvasEgri', ad: 'Ekran okuyucu: eğriler', cok: true }];
  // Çocukta işitsel gelişim (#seslab/gelisim): ortak yazılar icerik/sl.gelisim, evreler sl.gelisim.<id>, refleksler sl.gelisim.ref.<id>, basamaklar sl.gelisim.bas.<id>
  var SL_GEL_ORTAK = [
    { f: 'sekmeYas', ad: 'Sekme: Yaş yaş' }, { f: 'sekmeBul', ad: 'Sekme: Sesi bulma' }, { f: 'sekmeRefleks', ad: 'Sekme: Refleksler' }, { f: 'sekmeBasamak', ad: 'Sekme: Basamaklar' },
    { f: 'giris', ad: 'Yaş yaş: giriş', cok: true }, { f: 'yasSec', ad: 'Yaş düğmelerinin adı (ekran okuyucu)' }, { f: 'oynat', ad: 'Oynat' }, { f: 'duraklat', ad: 'Duraklat' },
    { f: 'etTepki', ad: 'Başlık: sese tepkisi' }, { f: 'etSoyler', ad: 'Başlık: ne söyler' }, { f: 'etAnlar', ad: 'Başlık: ne anlar' }, { f: 'etEsik', ad: 'Başlık: en küçük tepki' },
    { f: 'etTest', ad: 'Başlık: hangi test' }, { f: 'etNot', ad: 'Başlık: bilmen gereken' }, { f: 'etIpucu', ad: 'Başlık: akılda tut' }, { f: 'canvasYas', ad: 'Ekran okuyucu: yaş canlandırması', cok: true },
    { f: 'bulBaslik', ad: 'Sesi bulma: başlık' }, { f: 'bulGiris', ad: 'Sesi bulma: giriş', cok: true }, { f: 'bulYas', ad: 'Sesi bulma: yaş' }, { f: 'bulKonum', ad: 'Sesi bulma: sesin yeri' },
    { f: 'bulYan', ad: 'Yanda' }, { f: 'bulAsagi', ad: 'Aşağıda' }, { f: 'bulYukari', ad: 'Yukarıda' },
    { f: 'bulD', ad: 'Durum: doğrudan' }, { f: 'bulI', ad: 'Durum: dolaylı' }, { f: 'bulY', ad: 'Durum: yalnızca yana' }, { f: 'bulR', ad: 'Durum: aramaz' },
    { f: 'bulSatirlar', ad: 'Tablo (her satır: yaş|yan|aşağı|yukarı|ses düzeyi; d doğrudan, i dolaylı, y yalnızca yana, r aramaz)', cok: true },
    { f: 'bulTabloBaslik', ad: 'Tablo başlığı' }, { f: 'bulTabloNot', ad: 'Tablo notu', cok: true }, { f: 'bulIpucu', ad: 'Sesi bulma: akılda tut', cok: true }, { f: 'canvasBul', ad: 'Ekran okuyucu: sesi bulma', cok: true },
    { f: 'refBaslik', ad: 'Refleksler: başlık' }, { f: 'refGiris', ad: 'Refleksler: giriş', cok: true }, { f: 'refSkala', ad: 'Refleksler: çubuk başlığı' }, { f: 'refKarin', ad: 'Anne karnı yazısı' },
    { f: 'refEsikYazi', ad: 'Eşiğe yakın yazısı' }, { f: 'refIpucu', ad: 'Refleksler: akılda tut', cok: true }, { f: 'refNot', ad: 'Refleksler: not', cok: true }, { f: 'canvasRef', ad: 'Ekran okuyucu: refleks', cok: true },
    { f: 'basBaslik', ad: 'Basamaklar: başlık' }, { f: 'basGiris', ad: 'Basamaklar: giriş', cok: true }, { f: 'basIpucu', ad: 'Basamaklar: akılda tut', cok: true },
    { f: 'olgBaslik', ad: 'Olgunlaşma: başlık' }, { f: 'olgGiris', ad: 'Olgunlaşma: giriş', cok: true }, { f: 'olgunlasma', ad: 'Olgunlaşma (her satır: yaş|açıklama)', cok: true }, { f: 'olgIpucu', ad: 'Olgunlaşma: akılda tut', cok: true },
    { f: 'uyari', ad: 'Uyarı', cok: true }, { f: 'kaynakNot', ad: 'Kaynak', cok: true }];
  var SL_GEL_EVRE = [{ f: 'ad', ad: 'Düğme adı' }, { f: 'yas', ad: 'Başlık' }, { f: 'tepki', ad: 'Sese tepkisi', cok: true }, { f: 'soyler', ad: 'Ne söyler', cok: true }, { f: 'anlar', ad: 'Ne anlar', cok: true },
    { f: 'esik', ad: 'En küçük tepki düzeyi', cok: true }, { f: 'test', ad: 'Hangi test', cok: true }, { f: 'not', ad: 'Bilmen gereken', cok: true }, { f: 'ipucu', ad: 'Akılda tut', cok: true },
    { f: 'balon', ad: 'Çocuğun balonu' }, { f: 'yetiskin', ad: 'Yetişkinin balonu' }];
  var SL_GEL_REF = [{ f: 'ad', ad: 'Ad' }, { f: 'yas', ad: 'Yaş' }, { f: 'db', ad: 'Ses düzeyi (ör. 80-90; eşiğe yakınsa: esik; yoksa boş)' }, { f: 'metin', ad: 'Açıklama', cok: true }];
  var SL_GEL_BAS = [{ f: 'ad', ad: 'Ad' }, { f: 'en', ad: 'İngilizcesi' }, { f: 'soru', ad: 'Soru' }, { f: 'metin', ad: 'Açıklama', cok: true }, { f: 'ornek', ad: 'Örnek', cok: true }];
  function slGelNesne(kimlik) {
    var G = SL.gelisim, i, l;
    if (kimlik.indexOf('ref.') === 0) { l = G.refleksler; kimlik = kimlik.slice(4); }
    else if (kimlik.indexOf('bas.') === 0) { l = G.basamaklar; kimlik = kimlik.slice(4); }
    else l = G.evreler;
    for (i = 0; i < l.length; i++) if (l[i].id === kimlik) return l[i];
    return null;
  }
  // Timpanometri ve östaki (#seslab/timpan): ortak yazılar icerik/sl.timpan, tipler sl.timpan.tip.<id>, B nedenleri sl.timpan.b.<id>, testler sl.timpan.test.<id>
  var SL_TP_ORTAK = [
    { f: 'sekmeTip', ad: 'Sekme: timpanogram tipleri' }, { f: 'sekmeOstaki', ad: 'Sekme: östaki testleri' }, { f: 'giris', ad: 'Tipler: giriş', cok: true },
    { f: 'tipSec', ad: 'Tip seçimi başlığı' }, { f: 'bSec', ad: 'Tip B neden seçimi başlığı' }, { f: 'oynat', ad: 'Oynat' }, { f: 'duraklat', ad: 'Duraklat' },
    { f: 'etKanal', ad: 'Çizim: kulak kanalı' }, { f: 'etOrta', ad: 'Çizim: orta kulak' }, { f: 'etTuba', ad: 'Çizim: östaki tüpü' }, { f: 'etProb', ad: 'Çizim: prob' },
    { f: 'etNazo', ad: 'Çizim: nazofarenks' }, { f: 'etZar', ad: 'Çizim: zar' }, { f: 'etBasinc', ad: 'Grafik: basınç' }, { f: 'etKomp', ad: 'Grafik: kompliyans' },
    { f: 'etAlan', ad: 'Grafik: Tip A alanı' }, { f: 'etTepe', ad: 'Değer: tepe basıncı' }, { f: 'etSK', ad: 'Değer: statik kompliyans' }, { f: 'etDKK', ad: 'Değer: DKK hacmi' },
    { f: 'tepeYok', ad: 'Tepe yok yazısı' }, { f: 'etDis', ad: 'Başlık: dış kulak' }, { f: 'etOrtaK', ad: 'Başlık: orta kulak' }, { f: 'etNeden', ad: 'Başlık: görüldüğü durumlar' },
    { f: 'etIpucu', ad: 'Başlık: akılda tut' }, { f: 'ornekNot', ad: 'Örnek değerler notu', cok: true },
    { f: 'oGiris', ad: 'Östaki: giriş', cok: true }, { f: 'testSec', ad: 'Östaki: test başlığı' }, { f: 'durumSec', ad: 'Östaki: durum başlığı' },
    { f: 'durNormal', ad: 'Durum: normal' }, { f: 'durBozuk', ad: 'Durum: disfonksiyon' }, { f: 'durPatulos', ad: 'Durum: patulöz' }, { f: 'durNormalAlt', ad: 'Durum: normal açıklaması' }, { f: 'durBozukAlt', ad: 'Durum: disfonksiyon açıklaması' }, { f: 'durPatulosAlt', ad: 'Durum: patulöz açıklaması' },
    { f: 'eGrafik1', ad: 'Eğri: 1. başlangıç' }, { f: 'eGrafik2', ad: 'Eğri: 2. Valsalva sonrası' }, { f: 'eGrafik3', ad: 'Eğri: 3. Toynbee sonrası' }, { f: 'eOnce', ad: 'Eğri: önce' }, { f: 'eSonra', ad: 'Eğri: sonra' },
    { f: 'eZaman', ad: 'Grafik: zaman' }, { f: 'eAl', ad: 'Nefes al' }, { f: 'eVer', ad: 'Nefes ver' },
    { f: 'eAdim', ad: 'Sahne: adım' }, { f: 'eTarama', ad: 'Sahne: timpanogram çiziliyor' }, { f: 'eSonuc', ad: 'Sahne: sonuç' }, { f: 'eSonucAlt', ad: 'Sahne: sonuç açıklaması' },
    { f: 'eValsalvaYap', ad: 'Valsalva sırasında yazı' }, { f: 'eToynbeeYap', ad: 'Toynbee sırasında yazı' }, { f: 'eNefesYap', ad: 'Patulöz testinde yazı' },
    { f: 'canvasKesit', ad: 'Ekran okuyucu: kesit', cok: true }, { f: 'canvasGrafik', ad: 'Ekran okuyucu: grafik', cok: true }, { f: 'canvasOstaki', ad: 'Ekran okuyucu: östaki', cok: true },
    { f: 'uyari', ad: 'Uyarı', cok: true }, { f: 'kaynakNot', ad: 'Kaynak', cok: true }];
  var SL_TP_TIP = [{ f: 'ad', ad: 'Ad' }, { f: 'kisa', ad: 'Kısa açıklama (seçim kartında)' }, { f: 'ozet', ad: 'Özet', cok: true }, { f: 'dis', ad: 'Dış kulak', cok: true }, { f: 'orta', ad: 'Orta kulak', cok: true },
    { f: 'neden', ad: 'Görüldüğü durumlar', cok: true }, { f: 'ipucu', ad: 'Akılda tut', cok: true },
    { f: 'tepe', ad: 'Örnek tepe basıncı (daPa; Tip B için boş)' }, { f: 'sk', ad: 'Örnek statik kompliyans (ml)' }, { f: 'genis', ad: 'Örnek genişlik (daPa)' }, { f: 'hacim', ad: 'Örnek DKK hacmi (ml)' }];
  var SL_TP_B = [{ f: 'ad', ad: 'Ad' }, { f: 'kisa', ad: 'Kısa açıklama (seçim kartında)' }, { f: 'not', ad: 'Açıklama', cok: true }, { f: 'hacim', ad: 'Örnek DKK hacmi (ml)' }];
  var SL_TP_TEST = [{ f: 'ad', ad: 'Ad' }, { f: 'kisa', ad: 'Kısa açıklama (seçim kartında)' }, { f: 'metin', ad: 'Nasıl yapılır', cok: true }, { f: 'normal', ad: 'Normalde', cok: true }, { f: 'bozuk', ad: 'Bozuklukta', cok: true }, { f: 'ipucu', ad: 'Akılda tut', cok: true }];
  function slTpBul(l, id) { for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }
  // Vestibüler testler (#seslab/vestibuler, seslab/vestib.js): ortak yazılar icerik/sl.vestib, seçenekler sl.vestib.<grup>.<id>.
  // Alanlar veriden kendiliğinden çıkarılır (130'dan fazla yazı); pencerede başlık yazının başı, uzun yazılar çok satırlı.
  var SL_VS_GRUP = ['kalUyaranlar', 'kalDurumlar', 'vhitYonler', 'vhitDurumlar', 'vempTipler', 'vempDurumlar'];
  function slVsAlan(o) {
    return Object.keys(o).filter(function (k) { return typeof o[k] === 'string' && k !== 'key' && k !== 'id' && !/^(r|l)(44|30)$/.test(k); }).map(function (k) {
      var t = String(o[k]).replace(/\s+/g, ' '); return { f: k, ad: k + ': ' + (t.length > 40 ? t.slice(0, 38) + '…' : t), cok: t.length > 60 };
    });
  }
  // Sanal hasta (#seslab/sanalhasta, seslab/sanal.js): ortak yazılar icerik/sl.sanal, vakalar sl.sanal.vaka.<id>.
  // Alanlar veriden kendiliğinden çıkarılır; pencerede başlık yazının başı, uzun yazılar çok satırlı.
  function slSanalAlan(o) {
    return Object.keys(o).filter(function (k) { return typeof o[k] === 'string' && k !== 'key' && k !== 'id'; }).map(function (k) {
      var t = String(o[k]).replace(/\s+/g, ' '); return { f: k, ad: k + ': ' + (t.length > 40 ? t.slice(0, 38) + '…' : t), cok: t.length > 60 };
    });
  }
  function slDagAlan(o) { return SL_DAG_SAHNE.filter(function (a) { return a.f in o; }); }
  if (SL) {
    SL.sahneler.forEach(function (b) { b.key = 'sl.sahne.' + b.id; editable(b, ['ad', 'aciklama']); });
    Object.keys(SL.yapilar).forEach(function (k) { SL.yapilar[k].key = 'sl.yapi.' + k; editable(SL.yapilar[k], ['ad', 'aciklama']); });
    // Denge kipi: sahneler sl.denge.<id>, adımlar sl.adim.<sahne>.<adım>
    if (SL.denge) SL.denge.sahneler.forEach(function (s) {
      s.key = 'sl.denge.' + s.id; editable(s, ['ad', 'aciklama', 'kisa']);
      s.adimlar.forEach(function (a) { a.key = 'sl.adim.' + s.id + '.' + a.id; editable(a, ['ad', 'aciklama', 'kisa']); });
    });
    SL.metinler.key = 'sl.metin'; editable(SL.metinler, SL_METIN_ALAN.map(function (a) { return a.f; }));
    if (SL.dagilma) {
      SL.dagilma.key = 'sl.dagilma'; editable(SL.dagilma, SL_DAG_ORTAK.map(function (a) { return a.f; }));
      ['duvar', 'bas'].forEach(function (id) { var o = SL.dagilma[id]; o.key = 'sl.dagilma.' + id; editable(o, slDagAlan(o).map(function (a) { return a.f; })); });
    }
    if (SL.gelisim) {
      SL.gelisim.key = 'sl.gelisim'; editable(SL.gelisim, SL_GEL_ORTAK.map(function (a) { return a.f; }));
      SL.gelisim.evreler.forEach(function (o) { o.key = 'sl.gelisim.' + o.id; editable(o, SL_GEL_EVRE.map(function (a) { return a.f; })); });
      SL.gelisim.refleksler.forEach(function (o) { o.key = 'sl.gelisim.ref.' + o.id; editable(o, SL_GEL_REF.map(function (a) { return a.f; })); });
      SL.gelisim.basamaklar.forEach(function (o) { o.key = 'sl.gelisim.bas.' + o.id; editable(o, SL_GEL_BAS.map(function (a) { return a.f; })); });
    }
    if (SL.timpan) {
      SL.timpan.key = 'sl.timpan'; editable(SL.timpan, SL_TP_ORTAK.map(function (a) { return a.f; }));
      SL.timpan.tipler.forEach(function (o) { o.key = 'sl.timpan.tip.' + o.id; editable(o, SL_TP_TIP.map(function (a) { return a.f; })); });
      SL.timpan.bNedenler.forEach(function (o) { o.key = 'sl.timpan.b.' + o.id; editable(o, SL_TP_B.map(function (a) { return a.f; })); });
      SL.timpan.testler.forEach(function (o) { o.key = 'sl.timpan.test.' + o.id; editable(o, SL_TP_TEST.map(function (a) { return a.f; })); });
    }
    if (SL.abr) {
      SL.abr.key = 'sl.abr'; editable(SL.abr, SL_ABR_ORTAK.map(function (a) { return a.f; }));
      SL_ABR_ID.forEach(function (id) { var o = SL.abr[id]; o.key = 'sl.abr.' + id; editable(o, SL_ABR_UYARAN.map(function (a) { return a.f; })); });
    }
    if (SL.olcer) { SL.olcer.key = 'sl.olcer'; editable(SL.olcer, SL_OLC_ALAN.map(function (a) { return a.f; })); }
    if (SL.vestib) {
      SL.vestib.key = 'sl.vestib'; SL.vestib.alan = slVsAlan(SL.vestib); editable(SL.vestib, SL.vestib.alan.map(function (a) { return a.f; }));
      SL_VS_GRUP.forEach(function (g) { SL.vestib[g].forEach(function (o) { o.key = 'sl.vestib.' + g + '.' + o.id; o.alan = slVsAlan(o); editable(o, o.alan.map(function (a) { return a.f; })); }); });
    }
    if (SL.sanal) {
      SL.sanal.key = 'sl.sanal'; SL.sanal.alan = slSanalAlan(SL.sanal); editable(SL.sanal, SL.sanal.alan.map(function (a) { return a.f; }));
      SL.sanal.vakalar.forEach(function (o) { o.key = 'sl.sanal.vaka.' + o.id; o.alan = slSanalAlan(o); editable(o, o.alan.map(function (a) { return a.f; })); });
    }
    if (SL.kupula) { SL.kupula.key = 'sl.kupula'; SL.kupula.alan = slSanalAlan(SL.kupula); editable(SL.kupula, SL.kupula.alan.map(function (a) { return a.f; })); }
    if (SL.kendi) { SL.kendi.key = 'sl.kendi'; SL.kendi.alan = slSanalAlan(SL.kendi); editable(SL.kendi, SL.kendi.alan.map(function (a) { return a.f; })); }
    if (SL.kabin) { SL.kabin.key = 'sl.kabin'; SL.kabin.alan = slSanalAlan(SL.kabin); editable(SL.kabin, SL.kabin.alan.map(function (a) { return a.f; })); }
    if (SL.duyum) {
      SL.duyum.key = 'sl.duyum'; editable(SL.duyum, SL_DUY_ORTAK.map(function (a) { return a.f; }));
      ['om', 'ic', 'ki', 'an'].forEach(function (id) { var o = SL.duyum[id]; o.key = 'sl.duyum.' + id; editable(o, SL_DUY_DURUM.map(function (a) { return a.f; })); });
    }
  }
  function slKartEki(tur, kimlik, yuva) {
    var a = null;
    if (tur === 'yapi' && SL.yapilar[kimlik]) a = adminPart(SL.yapilar[kimlik].key, SL.yapilar[kimlik], G3D_ALAN, 'Düzenle');
    else if (tur === 'yapi' && G3D && G3D.yapilar[kimlik]) a = adminPart(G3D.yapilar[kimlik].key, G3D.yapilar[kimlik], G3D_ALAN, 'Düzenle');
    else if (tur === 'sahne') { var o = SL.sahneler.concat(SL.denge ? SL.denge.sahneler : []).filter(function (b) { return b.id === kimlik; })[0]; if (o) a = adminPart(o.key, o, SL.sahneler.indexOf(o) >= 0 ? G3D_ALAN : SL_KUCUK_ALAN, 'Düzenle'); }
    else if (tur === 'adim' && SL.denge) {
      var p = kimlik.split('.'), ds = SL.denge.sahneler.filter(function (b) { return b.id === p[0]; })[0], ad = ds && ds.adimlar.filter(function (b) { return b.id === p[1]; })[0];
      if (ad) a = adminPart(ad.key, ad, SL_KUCUK_ALAN, 'Adımı düzenle');
    }
    else if (tur === 'metin') a = adminPart(SL.metinler.key, SL.metinler, SL_METIN_ALAN, 'Uyarı ve notları düzenle');
    else if (tur === 'dagilma' && SL.dagilma && SL.dagilma[kimlik]) {
      var ds2 = SL.dagilma[kimlik], a2 = adminPart(ds2.key, ds2, slDagAlan(ds2), 'Bu sahnenin yazılarını düzenle');
      if (a2) yuva.appendChild(a2);
      a = adminPart(SL.dagilma.key, SL.dagilma, SL_DAG_ORTAK, 'Ortak yazıları düzenle (iki sahne)');
    }
    else if (tur === 'duyum' && SL.duyum && SL.duyum[kimlik]) {
      var dd = SL.duyum[kimlik], a3 = adminPart(dd.key, dd, SL_DUY_DURUM, 'Bu benzetimin yazılarını düzenle');
      if (a3) yuva.appendChild(a3);
      a = adminPart(SL.duyum.key, SL.duyum, SL_DUY_ORTAK, 'Ortak yazıları düzenle (dört benzetim)');
    }
    else if (tur === 'kupula' && SL.kupula) a = adminPart(SL.kupula.key, SL.kupula, SL.kupula.alan, 'Kanalolitiazis/kupulolitiazis yazılarını düzenle');
    else if (tur === 'kendi' && SL.kendi) a = adminPart(SL.kendi.key, SL.kendi, SL.kendi.alan, 'Kendi işitme testi yazılarını düzenle');
    else if (tur === 'olcer' && SL.olcer) a = adminPart(SL.olcer.key, SL.olcer, SL_OLC_ALAN, 'Ses düzeyi ölçerin yazılarını düzenle');
    else if (tur === 'gelisim' && SL.gelisim) {
      var gn = slGelNesne(kimlik);
      if (gn) { var a5 = adminPart(gn.key, gn, kimlik.indexOf('ref.') === 0 ? SL_GEL_REF : kimlik.indexOf('bas.') === 0 ? SL_GEL_BAS : SL_GEL_EVRE, 'Bu bölümün yazılarını düzenle'); if (a5) yuva.appendChild(a5); }
      a = adminPart(SL.gelisim.key, SL.gelisim, SL_GEL_ORTAK, 'Ortak yazıları düzenle (Çocukta işitsel gelişim)');
    }
    else if (tur === 'timpan' && SL.timpan) {   // kimlik: tip.<id>, tip.B:<neden>, test.<id>
      var TP = SL.timpan, tk = kimlik.split(':'), tpa;
      if (tk[0].indexOf('test.') === 0) { var ts = slTpBul(TP.testler, tk[0].slice(5)); if (ts && (tpa = adminPart(ts.key, ts, SL_TP_TEST, 'Bu testin yazılarını düzenle'))) yuva.appendChild(tpa); }
      else { var tt = slTpBul(TP.tipler, tk[0].slice(4)); if (tt && (tpa = adminPart(tt.key, tt, SL_TP_TIP, 'Bu tipin yazılarını düzenle'))) yuva.appendChild(tpa); }
      if (tk[1]) { var tb = slTpBul(TP.bNedenler, tk[1]); if (tb && (tpa = adminPart(tb.key, tb, SL_TP_B, 'Bu nedenin yazılarını düzenle'))) yuva.appendChild(tpa); }
      a = adminPart(TP.key, TP, SL_TP_ORTAK, 'Ortak yazıları düzenle (Timpanometri)');
    }
    else if (tur === 'vestib' && SL.vestib) {
      // kimlik: 'kal:<durum>' | 'vhit:<durum>' | 'vemp:<tip>:<durum>' → o sekmenin seçenekleri + ortak yazılar
      var vp = kimlik.split(':'), VS = SL.vestib, gr = vp[0] === 'kal' ? [['kalDurumlar', vp[1]]] : vp[0] === 'vhit' ? [['vhitDurumlar', vp[1]]] : [['vempTipler', vp[1]], ['vempDurumlar', vp[2]]];
      gr.forEach(function (x) { var o = VS[x[0]].filter(function (b) { return b.id === x[1]; })[0]; var p2 = o && adminPart(o.key, o, o.alan, 'Bu seçeneğin yazılarını düzenle (' + o.ad + ')'); if (p2) yuva.appendChild(p2); });
      a = adminPart(VS.key, VS, VS.alan, 'Ortak yazıları düzenle (vestibüler testler)');
    }
    else if (tur === 'sanal' && SL.sanal) {
      var sv = SL.sanal.vakalar.filter(function (b) { return b.id === kimlik; })[0], a5 = sv && adminPart(sv.key, sv, sv.alan, 'Bu vakanın yazılarını düzenle (' + sv.ad + ')');
      if (a5) yuva.appendChild(a5);
      a = adminPart(SL.sanal.key, SL.sanal, SL.sanal.alan, 'Ortak yazıları düzenle (sanal hasta)');
      var a6 = SL.kabin && adminPart(SL.kabin.key, SL.kabin, SL.kabin.alan, 'Kabin modu yazılarını düzenle');
      if (a6) yuva.appendChild(a6);
    }
    else if (tur === 'abr' && SL.abr && SL.abr[kimlik]) {
      var ab = SL.abr[kimlik], a4 = adminPart(ab.key, ab, SL_ABR_UYARAN, 'Bu sekmenin yazılarını düzenle');
      if (a4) yuva.appendChild(a4);
      a = adminPart(SL.abr.key, SL.abr, SL_ABR_ORTAK, 'Ortak yazıları düzenle (ABR uyaranları)');
    }
    if (a) yuva.appendChild(a);
  }
  function kurSeslab() {
    if (sl || !SL || !window.SesLab) return;
    // Yapı adları 3D sayfasıyla ortak; bu sayfaya özgü yapılar (kepçe) SL.yapilar'dan gelir (sl.yapi.<id>).
    var yapilar = {}; if (G3D) Object.keys(G3D.yapilar).forEach(function (k) { yapilar[k] = G3D.yapilar[k]; });
    Object.keys(SL.yapilar).forEach(function (k) { yapilar[k] = SL.yapilar[k]; });
    sl = window.SesLab.kur($('sl-kok'), { veri: SL, yapilar: yapilar, veriYolu: 'gorsel3d/', kartEki: slKartEki });
  }
  // Seçim ekranı (kip yok) ya da laboratuvar (isitme/denge). Laboratuvar ilk seçimde kurulur; model o zaman iner.
  // Dağılma (dagilma) 3D modeli kullanmaz: ayrı kapta (#sl-dagilma) 2D animasyon; model indirilmez.
  function slKipGoster(kip) {
    var dag = kip === 'dagilma', duy = kip === 'duyum', cor = kip === 'corti', amp = kip === 'ampulla', abr = kip === 'abr', olc = kip === 'olcer', gel = kip === 'gelisim', tmp = kip === 'timpan', ves = kip === 'vestibuler', san = kip === 'sanalhasta', kt = kip === 'test', kpl = kip === 'kupula';
    $('sl-secim').hidden = !!kip; $('sl-kok').hidden = !kip || dag || duy || cor || amp || abr || san || ves || tmp || olc || gel || kt || kpl; $('sl-kupula').hidden = !kpl; $('sl-olcer').hidden = !olc; $('sl-test').hidden = !kt; $('sl-gelisim').hidden = !gel; $('sl-timpan').hidden = !tmp; $('sl-vestib').hidden = !ves; $('sl-sanal').hidden = !san; $('sl-dagilma').hidden = !dag; $('sl-abr').hidden = !abr; $('sl-duyum').hidden = !duy; $('sl-corti').hidden = !cor; $('sl-ampulla').hidden = !amp;
    var ad = $('sl-kip-ad'), M = SL ? SL.metinler : {};
    ad.hidden = !kip; ad.textContent = kpl ? $('sl-kupula-ad').textContent : kt ? $('sl-test-ad').textContent : olc ? $('sl-olcer-ad').textContent : gel ? $('sl-gelisim-ad').textContent : tmp ? $('sl-timpan-ad').textContent : ves ? $('sl-vestib-ad').textContent : san ? $('sl-sanal-ad').textContent : abr ? $('sl-abr-ad').textContent : dag ? $('sl-dagilma-ad').textContent : duy ? $('sl-duyum-ad').textContent : cor ? $('sl-corti-ad').textContent : amp ? $('sl-ampulla-ad').textContent : kip === 'denge' ? (M.modDenge || 'Denge') : kip ? (M.modIsitme || 'İşitme') : '';
    if (!dag && slG) slG.durdur();
    if (!abr && slB) slB.durdur();
    if (!olc && slO) slO.durdur();
    if (!kt && slKT) slKT.durdur();
    if (!kpl && slKP) slKP.durdur();
    if (!gel && slE) slE.durdur();
    if (!tmp && slT) slT.durdur();
    if (!duy && slD) slD.durdur();
    if (!ves && slV) slV.durdur();
    if (!cor && slC) slC.durdur();
    if (!amp && slA) slA.durdur();
    if (!san && slS) slS.durdur();
    if (!kip || dag || duy || cor || amp || abr || san || ves || tmp || olc || gel || kpl) { if (sl) sl.durdur(); }
    if (!kip) return;
    if (amp) {   // Ampulla (korti/ampulla3d.js -> Ampulla3D.kurAnim); yapılar 3D modelle ortak (icerik/ampulla3d.yapi.<id>)
      if (!slA && AMV && AMV.anim && window.Ampulla3D) slA = window.Ampulla3D.kurAnim($('sl-ampulla'), { veri: { genel: AMV.anim.genel, gruplar: AMV.gruplar, yapilar: AMV.yapilar, metinler: AMV.anim.metinler }, kartEki: amAnimKartEki });
      return;
    }
    if (cor) {   // Corti organı (korti/korti.js → Korti.kurAnim); yapılar 3D modelle ortak (icerik/korti.yapi.<id>)
      if (!slC && KT && KT.anim && window.Korti) slC = window.Korti.kurAnim($('sl-corti'), { veri: { genel: KT.anim.genel, gruplar: KT.gruplar, yapilar: KT.yapilar, metinler: KT.anim.metinler }, kartEki: ktAnimKartEki });
      return;
    }
    if (duy) {   // Hasta nasıl duyar? (seslab/duyum.js): 3D modeli kullanmaz; ses ilk çalışta hazırlanır
      if (!slD && SL && SL.duyum && window.SesLabDuyum) slD = window.SesLabDuyum.kur($('sl-duyum'), { veri: SL, kartEki: slKartEki });
      if (slD) slD.goster();
      return;
    }
    if (kpl) {   // Kanalolitiazis ve kupulolitiazis (seslab/kupula.js): 2D canvas
      if (!slKP && SL && SL.kupula && window.SesLabKupula) slKP = window.SesLabKupula.kur($('sl-kupula'), { veri: SL, kartEki: slKartEki });
      if (slKP) slKP.goster();
      return;
    }
    if (kt) {   // Kendi işitme testim (seslab/kendi.js): ses yalnızca düğmeyle çalar
      if (!slKT && SL && SL.kendi && window.SesLabKendi) slKT = window.SesLabKendi.kur($('sl-test'), { veri: SL, kartEki: slKartEki });
      if (slKT) slKT.goster();
      return;
    }
    if (olc) {   // Ses düzeyi ölçer (seslab/olcer.js): mikrofon yalnızca "Ölçmeye başla" ile açılır
      if (!slO && SL && SL.olcer && window.SesLabOlcer) slO = window.SesLabOlcer.kur($('sl-olcer'), { veri: SL, kartEki: slKartEki });
      if (slO) slO.goster();
      return;
    }
    if (gel) {   // Çocukta işitsel gelişim (seslab/gelisim.js): 2D canvas
      if (!slE && SL && SL.gelisim && window.SesLabGelisim) slE = window.SesLabGelisim.kur($('sl-gelisim'), { veri: SL, kartEki: slKartEki });
      if (slE) slE.goster();
      return;
    }
    if (tmp) {   // Timpanometri ve östaki (seslab/timpan.js): 2D canvas
      if (!slT && SL && SL.timpan && window.SesLabTimpan) slT = window.SesLabTimpan.kur($('sl-timpan'), { veri: SL, kartEki: slKartEki });
      if (slT) slT.goster();
      return;
    }
    if (ves) {   // Vestibüler testler (seslab/vestib.js): 2D, 3D modeli kullanmaz
      if (!slV && SL && SL.vestib && window.SesLabVestib) slV = window.SesLabVestib.kur($('sl-vestib'), { veri: SL, kartEki: slKartEki });
      if (slV) slV.goster();
      return;
    }
    if (san) {   // Sanal hasta (seslab/sanal.js): 3D modeli kullanmaz
      if (!slS && SL && SL.sanal && window.SesLabSanal && window.MaskelemeKural) slS = window.SesLabSanal.kur($('sl-sanal'), { veri: SL, kartEki: slKartEki });
      if (slS) slS.goster();
      return;
    }
    if (abr) {   // ABR uyaranları (seslab/abr.js): 2D, 3D modeli kullanmaz
      if (!slB && SL && SL.abr && window.SesLabAbr) slB = window.SesLabAbr.kur($('sl-abr'), { veri: SL, kartEki: slKartEki });
      if (slB) slB.goster();
      return;
    }
    if (dag) {
      if (!slG && SL && SL.dagilma && window.SesLabDagilma) slG = window.SesLabDagilma.kur($('sl-dagilma'), { veri: SL, kartEki: slKartEki });
      if (slG) slG.goster();
      return;
    }
    kurSeslab(); if (sl && sl.kip) sl.kip(kip);
  }
  function refreshSeslab() {
    if (!SL) return;
    SL.sahneler.forEach(function (b) { applyOv(b.key, b); });
    Object.keys(SL.yapilar).forEach(function (k) { applyOv(SL.yapilar[k].key, SL.yapilar[k]); });
    if (SL.denge) SL.denge.sahneler.forEach(function (s) { applyOv(s.key, s); s.adimlar.forEach(function (a) { applyOv(a.key, a); }); });
    applyOv(SL.metinler.key, SL.metinler);
    if (SL.dagilma) { applyOv(SL.dagilma.key, SL.dagilma); applyOv(SL.dagilma.duvar.key, SL.dagilma.duvar); applyOv(SL.dagilma.bas.key, SL.dagilma.bas); }
    if (SL.gelisim) { applyOv(SL.gelisim.key, SL.gelisim); ['evreler', 'refleksler', 'basamaklar'].forEach(function (l) { SL.gelisim[l].forEach(function (o) { applyOv(o.key, o); }); }); }
    if (SL.timpan) { applyOv(SL.timpan.key, SL.timpan); ['tipler', 'bNedenler', 'testler'].forEach(function (l) { SL.timpan[l].forEach(function (o) { applyOv(o.key, o); }); }); }
    if (SL.abr) { applyOv(SL.abr.key, SL.abr); SL_ABR_ID.forEach(function (id) { applyOv(SL.abr[id].key, SL.abr[id]); }); }
    if (SL.olcer) applyOv(SL.olcer.key, SL.olcer);
    if (SL.kendi) applyOv(SL.kendi.key, SL.kendi);
    if (SL.kupula) applyOv(SL.kupula.key, SL.kupula);
    if (SL.vestib) { applyOv(SL.vestib.key, SL.vestib); SL_VS_GRUP.forEach(function (g) { SL.vestib[g].forEach(function (o) { applyOv(o.key, o); }); }); }
    if (SL.sanal) { applyOv(SL.sanal.key, SL.sanal); SL.sanal.vakalar.forEach(function (o) { applyOv(o.key, o); }); }
    if (SL.kabin) applyOv(SL.kabin.key, SL.kabin);
    if (SL.duyum) { applyOv(SL.duyum.key, SL.duyum); ['om', 'ic', 'ki', 'an'].forEach(function (id) { applyOv(SL.duyum[id].key, SL.duyum[id]); }); }
    if (sl) sl.yenile();
    if (slG) slG.yenile();
    if (slB) slB.yenile();
    if (slO) slO.yenile();
    if (slKT) slKT.yenile();
    if (slKP) slKP.yenile();
    if (slE) slE.yenile();
    if (slT) slT.yenile();
    if (slD) slD.yenile();
    if (slV) slV.yenile();
    if (slS) slS.yenile();
    if (slC) slC.yenile();
    if (slA) slA.yenile();
  }

  // Açık/koyu görünüm değişince yapı renkleri (CSS değişkenleri) yeniden okunur.
  function g3dRenk() { if (g3d) g3d.yenile(); if (sl) sl.yenile(); if (slG) slG.yenile(); if (slB) slB.yenile(); if (slE) slE.yenile(); if (slT) slT.yenile(); if (slV) slV.yenile(); if (slD) slD.yenile(); if (kt) kt.yenile(); if (dn) dn.yenile(); if (slC) slC.yenile(); if (am) am.yenile(); if (slA) slA.yenile(); }
  new MutationObserver(g3dRenk).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (window.matchMedia) { var g3dMq = window.matchMedia('(prefers-color-scheme: dark)'); if (g3dMq.addEventListener) g3dMq.addEventListener('change', g3dRenk); }

  /* ---------- sayfadaki sabit metinler: index.html'de data-k="..." taşıyan her öğe ---------- */
  var STATIC = [];
  document.querySelectorAll('[data-k]').forEach(function (el) {
    var o = { key: 'metin.' + el.getAttribute('data-k'), metin: el.textContent.trim(), el: el };
    editable(o, ['metin']);
    STATIC.push(o);
  });
  // 2026-12-01: sayfaya "Düzenle" çubuğu eklenmez (sayfa kayıyordu). Düzenleme modunda görünen yazılar kesik çerçeveyle
  // işaretlenir (outline: yer kaplamaz) ve dokununca pencere açılır. Gizli yazı kutuları (.b-metinler: bot mesajları, forum
  // uyarıları vb.) sayfalarda hiç görünmez; hepsi Yönetim paneli → İçerik listesinde.
  var STATIC_ANAHTAR = {};
  STATIC.forEach(function (o) { STATIC_ANAHTAR[o.key] = o; });
  function refreshStatic() {
    var acik = duzenAcik();
    STATIC.forEach(function (o) {
      applyOv(o.key, o);
      o.el.textContent = o.metin;
      var isaret = acik && !o.el.closest('.b-metinler');
      o.el.classList.toggle('k-duz', isaret);
      o.el.classList.toggle('k-degisti', isaret && !!overrides[o.key]);
    });
  }
  // Pencerede başlık: data-etiket (yazının yeri belirsizse) ya da yazının başı
  function metinEtiket(o) {
    var e = o.el.getAttribute('data-etiket'); if (e) return e;
    var t = (o.metin || '').replace(/\s+/g, ' ');
    return t.length > 48 ? t.slice(0, 46) + '…' : t;
  }
  function metinDuzenle(key) {
    var o = STATIC_ANAHTAR[key]; if (!o || !canEdit) return;
    duzenleAc(o.key, o, [{ f: 'metin', ad: 'Metin', cok: true }], metinEtiket(o));
  }
  // Düzenleme modunda çerçeveli yazıya dokunma: bağlantı/düğme çalışmaz, pencere açılır
  document.addEventListener('click', function (e) {
    if (!duzenAcik() || !e.target || !e.target.closest) return;
    var el = e.target.closest('.k-duz'); if (!el) return;
    e.preventDefault(); e.stopPropagation();
    metinDuzenle('metin.' + el.getAttribute('data-k'));
  }, true);
  // Yönetim paneli (yonetim.js) için: bütün sayfa yazıları, bölüm adlarıyla
  var BOLUM_AD = { anasayfa: 'Ana sayfa', sozluk: 'Terimler sözlüğü', duyurular: 'Duyurular', seslab: 'Ses laboratuvarı', 'uc-boyut': '3D modeller',
    kutuphane: 'Kütüphane', topluluk: 'Topluluk', depo: 'Şemalar ve cihazlar', odybot: 'OdyoBOT', ayarlar: 'Ayarlar', giris: 'Giriş ve kayıt',
    yasal: 'Yasal metinler', hesap: 'Hesabım', notlar: 'Ders notları', manevralar: 'Vestibüler manevralar', klinikcihaz: 'Klinik cihazlar', odyoalistirma: 'Odyogram okuma alıştırması', abralistirma: 'ABR dalga işaretleme', sorubankasi: 'Soru bankası', sdsrt: 'Konuşma odyometrisi', hesaplayicilar: 'Odyoloji hesaplayıcıları', 'not-sayfa': 'Not sayfası', vakalarim: 'Vakalarım' };
  function metinGrup(el) {
    var b = el.closest('.b-metinler');
    if (b) { var s = b.querySelector('summary'); return s ? s.textContent.replace(/\s*\(yönetici\)\s*$/, '').trim() : 'Gizli yazılar'; }
    var sec = el.closest('section[data-tab]');
    return sec ? (BOLUM_AD[sec.id] || sec.id) : 'Genel';
  }
  window.OdyoUI.metinler = function () {
    return STATIC.map(function (o) {
      return { key: o.key, metin: o.metin, varsayilan: o._def.metin, degisti: !!overrides[o.key], grup: metinGrup(o.el), etiket: o.el.getAttribute('data-etiket') || '', gizli: !!o.el.closest('.b-metinler') };
    });
  };
  window.OdyoUI.metinDuzenle = metinDuzenle;
  /* Tanıtım sayfası (index.html, 2026-12-03) yazıları da yönetici tarafından düzenlenir. Sayfa ayrı olduğu için yönetici
     girince index.html okunur, data-k="tn.*" taşıyan her yazı gizli bir kutuya kopyalanıp buradaki listeye eklenir.
     Değişiklikler yine icerik/metin.<data-k> belgesine yazılır; tanıtım sayfası (tanitim.js) bunları kendisi okur. */
  var tanitimEklendi = false;
  function tanitimMetinleriEkle() {
    if (tanitimEklendi || !window.fetch || !window.DOMParser) return;
    tanitimEklendi = true;
    fetch('index.html', { cache: 'no-cache' }).then(function (r) { return r.text(); }).then(function (html) {
      var dis = new DOMParser().parseFromString(html, 'text/html');
      var kutu = h('details', { 'class': 'b-metinler', hidden: '' }, [h('summary', { text: 'Tanıtım sayfası (yönetici)' })]);
      dis.querySelectorAll('[data-k^="tn."]').forEach(function (k) {
        var e = h('p', { 'data-k': k.getAttribute('data-k'), text: k.textContent.trim() });
        if (k.getAttribute('data-etiket')) e.setAttribute('data-etiket', k.getAttribute('data-etiket'));
        kutu.appendChild(e);
        var o = { key: 'metin.' + k.getAttribute('data-k'), metin: e.textContent, el: e };
        editable(o, ['metin']);
        STATIC.push(o); STATIC_ANAHTAR[o.key] = o;
      });
      document.body.appendChild(kutu);
      refreshStatic(); bildir('odyo:metinler');
    }).catch(function () { tanitimEklendi = false; });
  }
  window.addEventListener('odyo:yetki', function (e) { if (e.detail) tanitimMetinleriEkle(); });
  window.OdyoUI.degisiklikSayisi = function () { return Object.keys(overrides).length; };
  window.OdyoUI.duzenModu = function (on) { if (on === undefined) return duzenModu; duzenModuAyarla(on); };
  // Tüm düzenlenebilir içeriği yeniden çizer (yönetici değişikliği geldiğinde, giriş/çıkışta).
  function refreshContent() { refreshPathway(); refreshReflex(); refreshTarama(); refreshNotes(); refreshDevices(); refresh3d(); refreshKorti(); refreshSeslab(); refreshStatic(); if (gorunen === 'uc-boyut') ucGoster((oncekiHash.split('/')[1]) || ''); bildir('odyo:metinler'); }

  /* ---------- Ayarlar: satırlardaki özet değerler (2026-12-09 sade düzen) ---------- */
  function ayarOzet() {
    function sec(q) { var e = document.querySelector(q); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }
    function yaz(id, t) { var e = $(id); if (e && e.textContent !== t) e.textContent = t; }   // değişmediyse yazma (gözlemci döngüye girmesin)
    yaz('ay-oz-tema', sec('#ayarlar [data-gorunum][aria-pressed="true"]'));
    yaz('ay-oz-renk', sec('#palettes-kisi [aria-pressed="true"]'));
    yaz('ay-oz-desen', sec('#ayarlar [data-desen-sec][aria-pressed="true"]'));
  }
  (function () {
    var sayfa = $('ayarlar'); if (!sayfa) return;
    var z = null; function sonra() { clearTimeout(z); z = setTimeout(ayarOzet, 30); }
    sayfa.addEventListener('click', sonra); sayfa.addEventListener('input', sonra); sayfa.addEventListener('change', sonra);
    window.addEventListener('hashchange', function () { if (location.hash === '#ayarlar') sonra(); });
    window.addEventListener('odyo:metinler', sonra); window.addEventListener('odyo:uye', sonra);
    if (window.MutationObserver) new MutationObserver(sonra).observe(sayfa, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'], childList: true });
    sonra();
  })();

  /* ---------- Ayarlar → Uygulama sürümü (2026-12-09) ----------
     Yüklü sürüm: sayfayı açan servis çalışanının VERSION'ı (açılışta sorulur). En son sürüm: sw.js internetten okunur
     (servis çalışanı sw.js'i önbelleğe almaz). Yeni sürüm varsa indirme başlatılır; etkinleşince "Şimdi yenile". */
  var swYuklu = '', swSon = '', swYeniHazir = false, srMesgul = false, srDurumK = '', srSonBakis = 0;
  function srMetin(k) { var e = document.querySelector('[data-sr="' + k + '"]'); return e ? e.textContent : ''; }
  function srKisa(v) { var m = /v(\d+)/.exec(v || ''); return m ? 'v' + m[1] : (v || '—'); }
  function srNo(v) { var m = /v(\d+)/.exec(v || ''); return m ? +m[1] : 0; }
  function surumSor() {
    var c = navigator.serviceWorker && navigator.serviceWorker.controller;
    if (!c || typeof MessageChannel === 'undefined') return;
    var kanal = new MessageChannel();
    kanal.port1.onmessage = function (e) { if (e.data && e.data.surum && !swYuklu) { swYuklu = e.data.surum; if (srDurumK === 'desteksiz' && swSon) srDurumK = srNo(swSon) > srNo(swYuklu) ? '' : 'guncel'; surumCiz(); } };
    c.postMessage({ tip: 'surum' }, [kanal.port2]);
  }
  function surumCiz() {
    var y = $('sr-yuklu'), s = $('sr-son'), d = $('sr-durum'), b = $('sr-btn'), by = $('sr-btn-yazi');
    if (!y) return;
    y.textContent = swYuklu ? srKisa(swYuklu) : '—';
    s.textContent = swSon ? srKisa(swSon) : '…';
    var kutu = b.closest('.sr-kutu');
    var yeni = swYuklu && swSon && srNo(swSon) > srNo(swYuklu);
    var durum = srMesgul ? 'kontrol' : swYeniHazir ? 'hazir' : yeni ? 'iniyor' : srDurumK;
    kutu.setAttribute('data-durum', durum || '');
    d.textContent = durum ? srMetin(durum) : '';
    b.classList.toggle('sr-donuyor', srMesgul || durum === 'iniyor');
    b.setAttribute('aria-busy', srMesgul ? 'true' : 'false');
    by.textContent = swYeniHazir ? srMetin('yenile') : (by.getAttribute('data-ilk') || by.textContent);
  }
  function surumKontrol(dugme) {
    if (srMesgul) return;
    if (swYeniHazir && dugme) { location.reload(); return; }
    srMesgul = true; srDurumK = ''; srSonBakis = Date.now(); surumCiz();
    fetch('sw.js?k=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('http');
      return r.text();
    }).then(function (t) {
      var m = /VERSION\s*=\s*'([^']+)'/.exec(t);
      swSon = m ? m[1] : '';
      if (!swYuklu) srDurumK = 'desteksiz';
      else if (swYuklu && srNo(swSon) > srNo(swYuklu)) {
        if (swKayit) swKayit.update().catch(function () {});
      } else if (swYuklu) srDurumK = 'guncel';
    }).catch(function () { srDurumK = 'internet'; })
      .then(function () {
        // Animasyon görünsün diye en az 0,7 sn
        setTimeout(function () { srMesgul = false; surumCiz(); var k = $('sr-btn') && $('sr-btn').closest('.sr-kutu');
          if (k && srDurumK === 'guncel' && dugme) { k.classList.remove('sr-pop'); void k.offsetWidth; k.classList.add('sr-pop'); } },
          Math.max(0, 700 - (Date.now() - srSonBakis)));
      });
  }
  (function () {
    var b = $('sr-btn'); if (!b) return;
    var by = $('sr-btn-yazi'); by.setAttribute('data-ilk', by.textContent);
    b.addEventListener('click', function () { surumKontrol(true); });
    // Ayarlar açılınca en son sürümü kendiliğinden göster (en çok dakikada bir)
    function bak() { if (location.hash === '#ayarlar' && Date.now() - srSonBakis > 60000) surumKontrol(false); }
    window.addEventListener('hashchange', bak); setTimeout(bak, 0);
    window.addEventListener('odyo:metinler', function () { by.setAttribute('data-ilk', $('sr-btn-yazi').textContent); surumCiz(); });
  })();

  /* ---------- servis çalışanı: internetsiz açılma (yalnızca https veya localhost'ta çalışır) ---------- */
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    var swOnceVardi = !!navigator.serviceWorker.controller, swKayit = null, swSonKontrol = Date.now();
    navigator.serviceWorker.register('sw.js').then(function (r) { swKayit = r; }).catch(function () { /* desteklenmiyorsa uygulama yine çalışır */ });
    // Hızlı açılış (2026-12-08): sayfa cihazdaki kopyadan açılır; yeni sürüm arka planda iner. Etkinleşince haber ver.
    // İlk kurulumda (önceden servis çalışanı yokken) uyarı çıkmaz.
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!swOnceVardi) { surumSor(); return; }   // ilk kurulum: sayfa zaten en son sürüm
      swYeniHazir = true; surumCiz();
      if ($('surum-hazir')) return;
      var b = h('div', { 'class': 'surum-hazir', id: 'surum-hazir', role: 'status' }, [
        h('span', { text: AM('surumHazir') }),
        h('button', { type: 'button', 'class': 'btn primary', text: AM('surumYenile') })]);
      b.querySelector('button').addEventListener('click', function () { location.reload(); });
      document.body.appendChild(b);
    });
    surumSor();
    // Uygulama uzun süre arka planda kaldıysa öne gelince yeni sürüm var mı bak (en çok saatte bir)
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible' || !swKayit || Date.now() - swSonKontrol < 3600000) return;
      swSonKontrol = Date.now(); swKayit.update().catch(function () {});
    });
  }

  /* ---------- bağlantı ----------
     Vaka kayıtları (Vakalarım): vakalarim.js, yalnızca bu cihazda.
     Ortak içerik (ana sayfa paylaşımları, not, tema): connectShared() Firebase Firestore'a bağlanır.
     Çevrimdışı önbellek açıktır: internet yokken son indirilen paylaşımlar ve notlar gösterilir.
     Düzenleme yetkisi (canEdit): yalnızca ODYOBOT_ADMIN_UID hesabıyla giriş yapılınca açılır.
     Bu yalnızca görünümü belirler; asıl koruma firestore.rules içindedir. */
  function connectShared() {
    if (!window.firebase || !window.ODYOBOT_FIREBASE) return Promise.reject(new Error('Firebase yüklenemedi'));
    firebase.initializeApp(window.ODYOBOT_FIREBASE);
    var db = firebase.firestore();
    var auth = null;
    try { auth = firebase.auth(); } catch (e) { /* giriş modülü yüklenemediyse yalnızca okuma */ }
    return db.enablePersistence({ synchronizeTabs: true })
      .catch(function () { /* önbellek desteklenmiyorsa (ör. gizli sekme) çevrimiçi devam et */ })
      .then(function () { return { db: db, auth: auth }; });
  }

  /* ---------- yönetici girişi ---------- */
  var authRef = null;
  function setEditMode(on, email) {
    canEdit = !!on;
    $('ayar-body').hidden = !canEdit;
    // Hesap grupları (giriş düğmesi, Hesabım) uye.js'te
    $('compose').hidden = !canEdit;
    // Yalnızca yöneticiye görünen bölümler (ör. OdyoBOT mesaj metinleri) CSS'te .yonetici ile açılır.
    document.documentElement.classList.toggle('yonetici', canEdit);
    document.documentElement.classList.toggle('duzen-modu', duzenAcik());
    $('duz-serit').hidden = !duzenAcik();
    if (!canEdit) { duzKapat(true); editingKey = null; }
    window.OdyoUI.yonetici = canEdit; window.OdyoUI.yetkiBilinen = true; bildir('odyo:yetki', canEdit);
    renderNoteAdmin(); refreshContent();
  }
  // Üstteki "Düzenleme modu açık" şeridi: Kapat düğmesi
  $('duz-serit-kapat').addEventListener('click', function () { duzenModuAyarla(false); });
  function authErrorText(err) {
    var c = (err && err.code) || '';
    if (/invalid-credential|wrong-password|user-not-found|invalid-login-credentials/.test(c)) return 'E-posta veya şifre yanlış.';
    if (/invalid-email/.test(c)) return 'E-posta adresi geçerli görünmüyor.';
    if (/too-many-requests/.test(c)) return 'Çok fazla deneme yapıldı. Biraz bekleyip tekrar dene.';
    if (/network-request-failed/.test(c)) return 'İnternet bağlantısı yok. Giriş için bağlantı gerekli.';
    if (/user-disabled/.test(c)) return 'Bu hesap devre dışı bırakılmış.';
    if (/operation-not-supported|unsupported/.test(c)) return 'Giriş, dosya olarak açılan sayfada çalışmaz. Uygulamayı web adresinden aç.';
    return 'Giriş yapılamadı.' + (c ? ' (' + c + ')' : '');
  }
  // Giriş, hesap oluşturma ve çıkış formları uye.js'te (2026-11-21, 4. adım). authErrorText oradan da kullanılır.
  window.OdyoUI.authHata = authErrorText;

  /* Kütüphane kart sırası (2026-12-07): yönetici Yönetim paneli → Ayarlar'dan değiştirir; Firestore ayar/kutuphane { sira: [adres] }.
     Koddaki sıra varsayılandır; listede olmayan (yeni eklenen) kart sona eklenir. Son sıra cihazda saklanır (açılışta sıçramasın). */
  var KP_SAKLA = 'odybot:kutuphaneSira';
  var kpKap = document.querySelector('#kutuphane .kp-kartlar');
  var kpVars = kpKap ? Array.prototype.map.call(kpKap.querySelectorAll(':scope > a.sl-secim-kart'), function (a) { return a.getAttribute('href'); }) : [];
  // Kartlar aynı kapta kalır, yönetici sırası filtre içinde de korunur.
  var kpGruplar = {
    'Tümü': [],
    'Öğren': ['#notlar', '#depo/sema', '#sozluk'],
    'Keşfet': ['#3d', '#seslab'],
    'Pratik yap': ['#manevralar', '#odyoalistirma', '#abralistirma', '#sorubankasi'],
    'Hesapla': ['#hesaplayicilar', '#sdsrt'],
    'Cihazlar': ['#depo/isitme', '#depo/implant', '#klinikcihaz']
  };
  var kpSecim = 'Tümü';
  function kpFiltrele() {
    var butonlar = $('kp-filtre').querySelectorAll('button');
    butonlar.forEach(function (b) {
      var adresler = kpGruplar[b.textContent];
      b.hidden = !ozYonetici() && adresler.length > 0 && adresler.every(ozGizli);
      if (b.hidden && kpSecim === b.textContent) kpSecim = 'Tümü';
    });
    butonlar.forEach(function (b) { b.setAttribute('aria-pressed', String(b.textContent === kpSecim)); });
    kpKap.querySelectorAll(':scope > a.sl-secim-kart').forEach(function (a) {
      a.hidden = kpSecim !== 'Tümü' && kpGruplar[kpSecim].indexOf(a.getAttribute('href')) < 0;
    });
  }
  if (kpKap && $('kp-filtre')) {
    Object.keys(kpGruplar).forEach(function (ad) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = ad;
      b.addEventListener('click', function () { kpSecim = ad; kpFiltrele(); });
      $('kp-filtre').appendChild(b);
    });
    kpFiltrele();
    window.addEventListener('odyo:ozellik-gizli', kpFiltrele);
  }
  function kpUygula(sira) {
    if (!kpKap) return;
    var hepsi = {}; Array.prototype.forEach.call(kpKap.querySelectorAll(':scope > a.sl-secim-kart'), function (a) { hepsi[a.getAttribute('href')] = a; });
    var l = (Array.isArray(sira) ? sira : []).filter(function (g) { return hepsi[g]; });
    kpVars.forEach(function (g) { if (l.indexOf(g) < 0) l.push(g); });
    l.forEach(function (g) { kpKap.appendChild(hepsi[g]); });
  }
  window.OdyoUI.kutuphaneKartlar = function () {
    return kpVars.map(function (g) { var a = kpKap.querySelector(':scope > a[href="' + g + '"]'), st = a && a.querySelector('strong'); return { git: g, ad: st ? st.textContent.trim() : g }; });
  };
  try { var kpS = JSON.parse(localStorage.getItem(KP_SAKLA) || 'null'); if (kpS) kpUygula(kpS); } catch (e) {}
  function kpDinle(db) {
    db.collection('ayar').doc('kutuphane').onSnapshot(function (s) {
      if (!s.exists && s.metadata && s.metadata.fromCache) return;   // internetsiz, önbellekte yok: son bilinen değer kalsın
      var sira = s.exists && Array.isArray((s.data() || {}).sira) ? s.data().sira.map(String) : null;
      kpUygula(sira || kpVars);
      try { if (sira) localStorage.setItem(KP_SAKLA, JSON.stringify(sira)); else localStorage.removeItem(KP_SAKLA); } catch (e) {}
      bildir('odyo:kutuphane-sira', sira);
    }, function () {});
  }

  connectShared().then(function (r) {
    var db = r.db;
    dbRef = db; authRef = r.auth;
    window.OdyoUI.db = db; bildir('odyo:db', db);
    setupAyarlar(db);
    kpDinle(db);
    db.collection('ayar').doc('gizli').onSnapshot(function (s) {
      if (!s.exists && s.metadata && s.metadata.fromCache) return;   // önbellekte yok ≠ sunucuda yok: cihazdaki son listeyi koru
      var l = s.exists && Array.isArray((s.data() || {}).adresler) ? s.data().adresler.map(String) : [];
      try { if (l.length) localStorage.setItem(OZ_SAKLA, JSON.stringify(l)); else localStorage.removeItem(OZ_SAKLA); } catch (e) {}
      ozUygula(l);
    }, function () {});
    if (authRef) authRef.onAuthStateChanged(function (u) {
      // 4. adım: üyeler de giriş yapabilir; düzenleme yetkisi yine yalnızca yönetici hesabında (asıl koruma firestore.rules)
      var isAdmin = !!u && u.uid === window.ODYOBOT_ADMIN_UID;
      setEditMode(isAdmin, u && u.email);
      window.OdyoUI.uye = u || null; bildir('odyo:uye', u || null);
      if (u && location.hash === '#giris') location.hash = '#ayarlar';
    });
  }, function () { window.OdyoUI.dbYok = true; bildir('odyo:db-yok'); });
})();
