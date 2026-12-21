/* Ses laboratuvarı → Sanal hasta (#seslab/sanalhasta, 2026-12-07): sanal odyometrede eşik bulma (Modified Hughson-Westlake) ve maskeleme.
   Yazılar seslab-veri.js → sanal (cümle–kaynak listesi orada). Vakalar kurgusal, yanıt modeli şematik.
   Maskeleme kararı OdyoBOT'un onaylı kurallarından (maskeleme-kural.js, Katz Bölüm 6) gelir.
   Hesaplar ekrandan bağımsız: Node'da require('./seslab/sanal.js') (test: testler/sanal-test.js). */
(function (kok) {
  'use strict';
  var MK = (typeof module !== 'undefined' && module.exports) ? require('../maskeleme-kural.js') : kok.MaskelemeKural;

  /* ---------- vakalar (gerçek eşikler; kurgusal) ---------- */
  var HAVA_F = [250, 500, 1000, 2000, 4000, 8000], KEMIK_F = [250, 500, 1000, 2000, 4000];
  var SINIR = { hava: 120, kemik: 70, maske: 110, enAz: -10 };
  function es(h, k) { var o = { hava: {}, kemik: {} }; HAVA_F.forEach(function (f, i) { o.hava[f] = h[i]; }); KEMIK_F.forEach(function (f, i) { o.kemik[f] = k[i]; }); return o; }
  var VAKALAR = {
    v1: { sag: es([10, 5, 5, 10, 10, 15], [5, 5, 5, 5, 10]), sol: es([5, 10, 5, 5, 15, 10], [5, 5, 0, 5, 10]) },
    v2: { sag: es([70, 75, 80, 85, 90, 95], [65, 70, 75, 80, 85]), sol: es([10, 10, 5, 10, 15, 20], [5, 5, 5, 10, 10]) },
    v3: { sag: es([10, 10, 5, 5, 10, 15], [5, 5, 0, 5, 5]), sol: es([45, 50, 45, 40, 35, 40], [5, 10, 5, 10, 10]) },
    v4: { sag: es([60, 65, 65, 70, 75, 80], [30, 35, 35, 40, 45]), sol: es([55, 60, 60, 65, 70, 75], [25, 30, 35, 35, 40]) },
    v5: { sag: es([10, 10, 15, 25, 60, 40], [10, 10, 15, 20, 55]), sol: es([10, 15, 15, 30, 65, 45], [10, 10, 15, 25, 60]) },
    // v6: fonksiyonel (organik olmayan) kayıp — burada hastanın BEYAN ettiği (davranışsal testte vereceği) eşikler; gerçek işitme GERCEK.v6
    v6: { sag: es([10, 10, 5, 10, 10, 15], [5, 5, 5, 5, 10]), sol: es([65, 65, 70, 65, 70, 70], [60, 60, 65, 60, 65]) },
    v7: { sag: es([45, 50, 50, 45, 45, 50], [40, 45, 45, 45, 40]), sol: es([10, 10, 5, 10, 10, 15], [5, 5, 5, 5, 10]) },
    v8: { sag: es([10, 5, 10, 10, 15, 15], [5, 5, 5, 10, 10]), sol: es([15, 20, 25, 40, 55, 60], [15, 15, 20, 35, 50]) }
  };
  // Gerçek işitmesi beyan ettiğinden farklı olan vakalar (Stenger ve konuşma testleri gerçek işitmeyi kullanır)
  var GERCEK = { v6: { sag: VAKALAR.v6.sag, sol: es([10, 5, 10, 10, 15, 15], [5, 5, 5, 10, 10]) } };
  function karsi(k) { return k === 'sag' ? 'sol' : 'sag'; }
  // 8000 Hz'de kemik yolu ölçülmez: koklea eşiği hava yolu eşiği sayılır (Katz kuralı da orada karşı kulağın hava eşiğine bakar; ikisi tutarlı kalsın)
  function bc(v, k, f) { var e = v[k]; return f in e.kemik ? e.kemik[f] : e.hava[f]; }
  function abg(v, k, f) { return v[k].hava[f] - bc(v, k, f); }

  /* ---------- yanıt modeli ----------
     Koklea düzeyinde düşünülür. Test kulağı (TK): ton hava yolunda L − ABG ile, kemikte L ile ulaşır.
     Karşı kulak (KK): hava yolunda L − KAA, kemikte L (+ maskeleme kulaklığı takılıysa tıkanma etkisi) ile ulaşır.
     Maskeleme (KK'ye M dB EM): KK koklesında M − ABG(KK); kafatasından TK koklesına M − KAA. Ton gürültünün 5 dB üstündeyse duyulur.
     marj = ton − eşik (iki kulaktan büyüğü). marj ≥ 5: her zaman yanıt; 0: çoğunlukla (%80); −5: nadiren (%10); daha aşağı: yok. */
  function marj(v, d) {
    var kul = MK.KULAKLIKLAR[d.kulaklik], tk = d.kulak, kk = karsi(tk), f = d.f, L = d.db, kaa = kul.kaaHava(f), mAcik = d.maske && d.maske.acik;
    var M = mAcik ? d.maske.db : -Infinity;
    var gurTk = M - kaa, gurKk = M - abg(v, kk, f);
    var tonTk = d.yol === 'hava' ? L - abg(v, tk, f) : L;
    var te = (d.yol === 'kemik' && mAcik && abg(v, kk, f) < MK.TE_ABG_SINIRI) ? (kul.te[f] || 0) : 0;
    var tonKk = d.yol === 'hava' ? L - kaa : L + te;
    var m1 = tonTk - Math.max(bc(v, tk, f), gurTk + 5), m2 = tonKk - Math.max(bc(v, kk, f), gurKk + 5);
    return { marj: Math.max(m1, m2), tk: m1, kk: m2 };
  }
  function olasilik(m) { return m >= 5 ? 1 : m >= 0 ? 0.8 : m >= -5 ? 0.1 : 0; }
  function rastgele(tohum) {   // mulberry32: aynı tohum aynı yanıt dizisi
    var a = tohum >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function sinir(yol) { return yol === 'kemik' ? SINIR.kemik : SINIR.hava; }
  // Maskesiz ölçülürse görülecek (görünür) eşik: iki kulaktan duyulabilen en düşük düzey
  function gorunur(v, kulaklik, k, yol, f) {
    for (var L = SINIR.enAz; L <= sinir(yol); L += 5) if (marj(v, { kulaklik: kulaklik, kulak: k, yol: yol, f: f, db: L }).marj >= 0) return { db: L };
    return { db: sinir(yol), nr: true };
  }
  function vakaNesnesi(esik) { return { esik: esik }; }
  // Gerçek odyogram (maskeleme gereken yerlerde maskeli işaretli)
  function gercek(v, kulaklik) {
    var ger = gerekenler(v, kulaklik), o = { sag: { hava: {}, kemik: {} }, sol: { hava: {}, kemik: {} } };
    ['sag', 'sol'].forEach(function (k) {
      ['hava', 'kemik'].forEach(function (y) {
        (y === 'hava' ? HAVA_F : KEMIK_F).forEach(function (f) {
          var t = v[k][y][f], nr = t > sinir(y);
          o[k][y][f] = { db: nr ? sinir(y) : t, maskeli: !!ger[k + '.' + y + '.' + f], nr: nr };
        });
      });
    });
    return o;
  }
  // Maskeleme gereken noktalar: maskesiz görünür eşiklerle Katz kuralı (maskeleme-kural.js → degerlendir)
  function gerekenler(v, kulaklik) {
    var e = { sag: { hava: {}, kemik: {} }, sol: { hava: {}, kemik: {} } };
    ['sag', 'sol'].forEach(function (k) {
      HAVA_F.forEach(function (f) { var g = gorunur(v, kulaklik, k, 'hava', f); e[k].hava[f] = { db: g.db, nr: !!g.nr }; });
      KEMIK_F.forEach(function (f) { var g = gorunur(v, kulaklik, k, 'kemik', f); e[k].kemik[f] = { db: g.db, nr: !!g.nr }; });
    });
    var d = MK.degerlendir(vakaNesnesi(e), kulaklik), o = {};
    d.hava.concat(d.kemik).forEach(function (s) { if (s.gerekli) o[s.kulak + '.' + s.yol + '.' + s.f] = true; });
    return o;
  }
  // Öğrencinin işaretlerini gerçekle karşılaştırır. isaret[k][yol][f] = {db, maskeli, nr}
  function kontrol(v, kulaklik, isaret) {
    var ger = gerekenler(v, kulaklik), l = [], dogru = 0;
    ['sag', 'sol'].forEach(function (k) {
      ['hava', 'kemik'].forEach(function (y) {
        (y === 'hava' ? HAVA_F : KEMIK_F).forEach(function (f) {
          var t = v[k][y][f], nr = t > sinir(y), m = isaret && isaret[k] && isaret[k][y] && isaret[k][y][f], gerek = !!ger[k + '.' + y + '.' + f];
          var s = { kulak: k, yol: y, f: f, gercek: t, nr: nr, gerek: gerek, isaret: m || null, durum: 'eksik', neden: [] };
          if (m) {
            if (nr) { s.durum = m.nr ? 'dogru' : 'yanlis'; if (!m.nr) s.neden.push('nr'); }
            else if (m.nr) { s.durum = 'yanlis'; s.neden.push('nrDegil'); }
            else {
              var yakin = Math.abs(m.db - t) <= 5;
              if (!yakin) s.neden.push('esik');
              if (gerek && !m.maskeli) s.neden.push('maske');
              s.durum = s.neden.length ? 'yanlis' : 'dogru';
              if (!gerek && m.maskeli) s.fazla = true;
            }
          }
          if (s.durum === 'dogru') dogru++;
          l.push(s);
        });
      });
    });
    return { liste: l, dogru: dogru, toplam: l.length };
  }
  // Hughson-Westlake: aynı noktadaki ve aynı maske düzeyindeki sunumlar.
  // Çıkış sunumu: bir önceki sunumda yanıt yoksa (ya da şiddet bir öncekinden yüksekse). Eşik adayı: çıkışlarda ≥ 2 yanıt ve yanıtlar ≥ %50.
  function hwOneri(gecmis) {
    if (!gecmis.length) return { tur: 'ilk' };
    var son = gecmis[gecmis.length - 1], say = {};
    for (var i = 1; i < gecmis.length; i++) {
      var o = gecmis[i - 1], s = gecmis[i];
      if (o.maske !== s.maske) continue;
      var cikis = !o.yanit || s.db > o.db; if (!cikis) continue;
      var x = say[s.db] || (say[s.db] = { n: 0, y: 0, maske: s.maske }); x.n++; if (s.yanit) x.y++;
    }
    var aday = null;
    Object.keys(say).forEach(function (d) { var x = say[d]; if (x.maske === son.maske && x.y >= 2 && x.y * 2 >= x.n && (aday === null || +d < aday)) aday = +d; });
    if (aday !== null) return { tur: 'esik', db: aday };
    return { tur: son.yanit ? 'azalt' : 'artir' };
  }

  var hesap = { VAKALAR: VAKALAR, GERCEK: GERCEK, HAVA_F: HAVA_F, KEMIK_F: KEMIK_F, SINIR: SINIR, marj: marj, olasilik: olasilik, rastgele: rastgele,
    gorunur: gorunur, gerekenler: gerekenler, gercek: gercek, kontrol: kontrol, hwOneri: hwOneri };
  if (typeof module !== 'undefined' && module.exports) { module.exports = hesap; return; }

  /* ---------- ekran ---------- */
  function el(ad, oz, cocuklar) {
    var e = document.createElement(ad);
    if (oz) Object.keys(oz).forEach(function (k) {
      if (k === 'text') e.textContent = oz[k]; else if (k === 'class') e.className = oz[k]; else e.setAttribute(k, oz[k]);
    });
    (cocuklar || []).forEach(function (c) { if (c) e.appendChild(c); });
    return e;
  }
  function yer(s, o) { return String(s || '').replace(/\{(\w+)\}/g, function (a, k) { return k in o ? o[k] : a; }); }
  function bul(l, id) { for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return l[0]; }
  function tus(metin, sinif) { return el('button', { type: 'button', 'class': 'sl-sh-tus ' + (sinif || ''), 'aria-pressed': 'false', text: metin || '' }); }
  function grup(et, cocuk, sinif) { return el('div', { 'class': 'sl-sh-grup' }, [el('span', { 'class': 'sl-sh-et', text: et }), el('div', { 'class': 'sl-sh-sira ' + (sinif || ''), role: 'group', 'aria-label': et }, cocuk)]); }

  function kur(kokEl, ayar) {
    var T = ayar.veri.sanal;
    var vakaId = 'v1', kulaklik = 'supra', kulak = 'sag', yol = 'hava', f = 1000, db = 30, mAcik = false, mDb = 40;
    var isaret = {}, gecmis = {}, sonuc = null, gercekGor = false, bekliyor = false, yanit = null, rnd = null, ipucuAcik = false, rehberAcik = true;
    function sifirla() { isaret = { sag: { hava: {}, kemik: {} }, sol: { hava: {}, kemik: {} } }; gecmis = {}; sonuc = null; gercekGor = false; yanit = null; db = 30; mAcik = false; mDb = 40; rnd = rastgele(+vakaId.slice(1) * 7919 + 17); }
    sifirla();
    function anahtar() { return kulak + '.' + yol + '.' + f; }

    var kap = el('div', { 'class': 'sl sl-sanal' });
    var giris = el('p', { 'class': 'sl-sh-giris' });
    // vaka ve kulaklık
    // Düzeyler alıştırma için öneridir. Vaka verisini ve kabin kurallarını değiştirmez.
    var seviye = { v1:1, v5:1, v2:2, v3:2, v7:2, v4:3, v6:3, v8:3 };
    var duzey = el('select', { 'aria-label':'Alıştırma düzeyi' },
      ['Tüm düzeyler','Başlangıç','Orta','İleri'].map(function (ad,i) { return el('option',{value:i,text:ad}); }));
    var karistir = el('button',{type:'button',class:'sl-sh-tus',text:'Rastgele vaka'});
    var secimler = el('div',{class:'sh-secimler'},[duzey,karistir]);
    var durum = el('div',{class:'sh-ilerleme'});
    function uygun(o) { return !+duzey.value || seviye[o.id] === +duzey.value; }
    function adet() {
      return ['sag','sol'].reduce(function (n,k) {
        return n + Object.keys(isaret[k].hava).length + Object.keys(isaret[k].kemik).length;
      },0);
    }
    function vakaDegistir(id) {
      if (vakaId === id) return true;
      if (bekliyor || ((adet() || Object.keys(gecmis).length) &&
          !window.confirm('Vaka değişince bu alıştırmadaki ölçümler ve denemeler silinecek. Devam edilsin mi?'))) return false;
      vakaId = id; ipucuAcik = false; sifirla(); yaz(); return true;
    }
    var sonDuzey = '0';
    duzey.addEventListener('change',function () {
      var adaylar = T.vakalar.filter(uygun);
      if (!adaylar.length || (!uygun(bul(T.vakalar,vakaId)) && !vakaDegistir(adaylar[0].id))) duzey.value = sonDuzey;
      sonDuzey = duzey.value; yaz();
    });
    karistir.addEventListener('click',function () {
      var adaylar = T.vakalar.filter(function (o) { return uygun(o) && o.id !== vakaId; });
      if (adaylar.length) vakaDegistir(adaylar[Math.floor(Math.random()*adaylar.length)].id);
    });
    var vTus = T.vakalar.map(function (o, i) {
      var b = tus(String(i+1),'sl-sh-vaka');
      b.addEventListener('click',function () { vakaDegistir(o.id); });
      return {o:o,b:b};
    });

    var vakaKisa = el('p', { 'class': 'sl-sh-not' });
    var kTus = ['supra', 'insert'].map(function (id) { var b = tus(id === 'supra' ? T.kulakUstu : T.insert); b.addEventListener('click', function () { kulaklik = id; sonuc = null; yaz(); }); return { id: id, b: b }; });
    var gVaka = grup('', vTus.map(function (x) { return x.b; }), 'sl-sh-bes'), gKul = grup('', kTus.map(function (x) { return x.b; }), 'sl-sh-iki');

    // odyometre
    var kuTus = ['sag', 'sol'].map(function (id) { var b = tus('', 'sl-sh-' + id); b.addEventListener('click', function () { kulak = id; noktaDegisti(); }); return { id: id, b: b }; });
    var yoTus = ['hava', 'kemik'].map(function (id) { var b = tus(''); b.addEventListener('click', function () { yol = id; if (yol === 'kemik' && KEMIK_F.indexOf(f) < 0) f = 4000; noktaDegisti(); }); return { id: id, b: b }; });
    var frTus = HAVA_F.map(function (x) { var b = tus(x >= 1000 ? (x / 1000) + 'k' : String(x), 'sl-sh-fr'); b.setAttribute('aria-label', x + ' Hz'); b.addEventListener('click', function () { if (!b.disabled) { f = x; noktaDegisti(); } }); return { f: x, b: b }; });
    function adimTus(d, hedef) { var b = tus((d > 0 ? '+' : '−') + Math.abs(d), 'sl-sh-adim'); b.addEventListener('click', function () { if (hedef === 'ton') db = sinirla(db + d, SINIR.enAz, sinir(yol)); else mDb = sinirla(mDb + d, 0, SINIR.maske); yanit = null; yaz(); }); return b; }
    function sinirla(x, a, b) { return Math.max(a, Math.min(b, x)); }
    var dbYaz = el('output', { 'class': 'sl-sh-db', 'aria-live': 'polite' }), mYaz = el('output', { 'class': 'sl-sh-db sl-sh-mdb' });
    var tonSatir = el('div', { 'class': 'sl-sh-dsatir' }, [adimTus(-10, 'ton'), adimTus(-5, 'ton'), dbYaz, adimTus(5, 'ton'), adimTus(10, 'ton')]);
    var mAcTus = el('button', { type: 'button', 'class': 'sl-sh-anahtar', role: 'switch', 'aria-checked': 'false' }, [el('span', { 'class': 'sl-sh-dugme' }), el('span', { 'class': 'sl-sh-ayaz' })]);
    mAcTus.addEventListener('click', function () { mAcik = !mAcik; yanit = null; yaz(); });
    var mSatir = el('div', { 'class': 'sl-sh-dsatir' }, [adimTus(-10, 'm'), adimTus(-5, 'm'), mYaz, adimTus(5, 'm'), adimTus(10, 'm')]);
    var k1 = el('section', { 'class': 'sl-sh-kanal' }), k2 = el('section', { 'class': 'sl-sh-kanal sl-sh-k2' });
    var k1B = el('h4'), k2B = el('h4');
    var gKu = grup('', kuTus.map(function (x) { return x.b; }), 'sl-sh-iki'), gYo = grup('', yoTus.map(function (x) { return x.b; }), 'sl-sh-iki'), gFr = grup('', frTus.map(function (x) { return x.b; }), 'sl-sh-alti');
    var gTon = grup('', [tonSatir]);
    [k1B, gKu, gYo, gFr, gTon].forEach(function (x) { k1.appendChild(x); });
    var gM = grup('', [mSatir]);
    [k2B, mAcTus, gM].forEach(function (x) { k2.appendChild(x); });
    var tonVer = el('button', { type: 'button', 'class': 'btn sl-sh-ton' });
    var hasta = el('div', { 'class': 'sl-sh-hasta', 'aria-live': 'polite' }, [el('span', { 'class': 'sl-sh-hik', 'aria-hidden': 'true' }), el('span', { 'class': 'sl-sh-hyaz' })]);
    hasta.querySelector('.sl-sh-hik').innerHTML = '<svg viewBox="0 0 24 24"><circle cx="9" cy="7" r="3.2"/><path d="M3 21v-2.5A5.5 5.5 0 0 1 8.5 13h1A5.5 5.5 0 0 1 15 18.5V21"/><path class="sl-sh-el" d="M17.5 12V4.5M15.5 6.5l2-2 2 2"/></svg>';
    var cihaz = el('div', { 'class': 'card sl-sh-cihaz' }, [k1, k2, el('div', { 'class': 'sl-sh-tonsatir' }, [tonVer, hasta])]);
    tonVer.addEventListener('click', function () {
      if (bekliyor) return;
      bekliyor = true; yanit = 'bekle'; yaz();
      var p = olasilik(marj(VAKALAR[vakaId], { kulaklik: kulaklik, kulak: kulak, yol: yol, f: f, db: db, maske: { acik: mAcik, db: mDb } }).marj), y = rnd() < p;
      var g = gecmis[anahtar()] || (gecmis[anahtar()] = []);
      g.push({ db: db, maske: mAcik ? mDb : null, yanit: y });
      setTimeout(function () { bekliyor = false; yanit = y ? 'var' : 'yok'; yaz(); }, 450 + Math.round(rnd() * 500));
    });

    // rehber ve işaretleme
    var rehber = el('section', { 'class': 'card sl-sh-rehber' });
    var rB = el('h3', { 'class': 'g3d-baslik' }), rAc = el('button', { type: 'button', 'class': 'sl-sh-anahtar', role: 'switch' }, [el('span', { 'class': 'sl-sh-dugme' }), el('span', { 'class': 'sl-sh-ayaz' })]);
    rAc.addEventListener('click', function () { rehberAcik = !rehberAcik; yaz(); });
    var rOneri = el('p', { 'class': 'sl-sh-oneri' }), rGB = el('p', { 'class': 'sl-sh-et' }), rListe = el('ol', { 'class': 'sl-sh-gecmis' });
    var isTus = el('button', { type: 'button', 'class': 'btn sl-sh-isaretle' }), nrTus = el('button', { type: 'button', 'class': 'btn ghost' }), silTus = el('button', { type: 'button', 'class': 'btn ghost' });
    isTus.addEventListener('click', function () { isaret[kulak][yol][f] = { db: db, maskeli: mAcik, maskDb: mAcik ? mDb : null, nr: false }; sonuc = null; gercekGor = false; yaz(); });
    nrTus.addEventListener('click', function () { isaret[kulak][yol][f] = { db: sinir(yol), maskeli: mAcik, maskDb: mAcik ? mDb : null, nr: true }; sonuc = null; gercekGor = false; yaz(); });
    silTus.addEventListener('click', function () { delete isaret[kulak][yol][f]; sonuc = null; yaz(); });
    var ipTus = el('button', { type: 'button', 'class': 'btn ghost sl-sh-iptus' }), ipSonuc = el('div', { 'class': 'sl-sh-ipucu', 'aria-live': 'polite' });
    ipTus.addEventListener('click', function () { ipucuAcik = !ipucuAcik; yaz(); });
    [el('div', { 'class': 'sl-sh-rbas' }, [rB, rAc]), rOneri, rGB, rListe, el('div', { 'class': 'sl-sh-islem' }, [isTus, nrTus, silTus]), ipTus, ipSonuc].forEach(function (x) { rehber.appendChild(x); });

    // odyogram ve sonuç
    var og = el('section', { 'class': 'card sl-sh-og' }), ogB = el('h3', { 'class': 'g3d-baslik' }), ogKap = el('div', { 'class': 'sl-sh-ogkap' });
    var konTus = el('button', { type: 'button', 'class': 'btn sl-sh-kontrol' }), gerTus = el('button', { type: 'button', 'class': 'btn ghost' }), bastanTus = el('button', { type: 'button', 'class': 'btn ghost' });
    konTus.addEventListener('click', function () { sonuc = kontrol(VAKALAR[vakaId], kulaklik, isaret); yaz(); sonucK.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
    gerTus.addEventListener('click', function () { gercekGor = !gercekGor; yaz(); });
    bastanTus.addEventListener('click', function () { sifirla(); yaz(); });
    var sonucK = el('div', { 'class': 'sl-sh-sonuc', 'aria-live': 'polite' });
    [ogB, ogKap, el('div', { 'class': 'sl-sh-islem' }, [konTus, gerTus, bastanTus]), sonucK].forEach(function (x) { og.appendChild(x); });

    var yontem = el('article', { 'class': 'card sl-sh-yontem' }), yB = el('h3', { 'class': 'g3d-baslik' }), yL = el('dl', { 'class': 'sl-vs-alanlar sl-sh-alanlar' });
    yontem.appendChild(yB); yontem.appendChild(yL);
    var uyari = el('p', { 'class': 'sl-g-uyari' }), kaynak = el('p', { 'class': 'sl-g-kaynak' }), duzen = el('div', { 'class': 'sl-sh-duzen' });
    // Kabin modu (seslab/kabin.js): seçili vaka ve kulaklıkla tam ekran açılır
    var TK = ayar.veri.kabin, kbT = el('button', { type: 'button', 'class': 'sl-sh-kabin' }, [el('span', { 'class': 'sl-sh-kabin-ik', 'aria-hidden': 'true' }), el('span', { 'class': 'sl-sh-kabin-yazi' }, [el('strong'), el('span')])]);
    kbT.querySelector('.sl-sh-kabin-ik').innerHTML = '<svg viewBox="0 0 24 24"><rect x="2" y="7" width="20" height="12" rx="2"/><path d="M5 11h4M5 15h2M13 11v5M17 11v5"/><circle cx="12" cy="4" r="2"/></svg>';
    kbT.addEventListener('click', function () { if (window.SesLabKabin && TK) window.SesLabKabin.ac({ veri: ayar.veri, vakaId: vakaId, kulaklik: kulaklik }); });
    [giris, secimler, gVaka, vakaKisa, gKul, kbT, cihaz, rehber, og, yontem, uyari, kaynak, duzen].forEach(function (x) { kap.appendChild(x); });
    kokEl.replaceChildren(kap);

    function noktaDegisti() { db = sinirla(db, SINIR.enAz, sinir(yol)); yanit = null; ipucuAcik = false; yaz(); }
    function basili(b, a) { b.setAttribute('aria-pressed', a ? 'true' : 'false'); }
    function anahtarYaz(b, acik, yazi) { b.setAttribute('aria-checked', acik ? 'true' : 'false'); b.querySelector('.sl-sh-ayaz').textContent = yazi; }
    function KA(k) { return k === 'sag' ? 'Sağ' : 'Sol'; }
    function YA(y) { return y === 'hava' ? T.hava : T.kemik; }

    function yaz() {
      var vo = bul(T.vakalar, vakaId);
      giris.textContent = T.giris;
      kbT.hidden = !TK || !window.SesLabKabin; if (TK) { kbT.querySelector('strong').textContent = TK.ac; kbT.querySelector('.sl-sh-kabin-yazi span').textContent = TK.acAlt; }
      gVaka.querySelector('.sl-sh-et').textContent = T.vakaSec; gKul.querySelector('.sl-sh-et').textContent = T.kulaklikSec;
      duzey.disabled = karistir.disabled = bekliyor;
      var toplam = 2 * (HAVA_F.length + KEMIK_F.length);
      durum.replaceChildren(el('span',{text:adet() + ' / ' + toplam + ' nokta işaretlendi'}),
        el('progress',{max:toplam,value:adet(),'aria-label':'İşaretlenen noktalar'}));
      vTus.forEach(function (x) { x.b.hidden = !uygun(x.o); x.b.disabled = bekliyor; basili(x.b, x.o.id === vakaId); x.b.setAttribute('aria-label', x.o.ad + ': ' + x.o.kisa); });
      vakaKisa.replaceChildren(el('strong', { text: vo.ad + ' · ' + duzey.options[seviye[vakaId]].text + ' — ' }), document.createTextNode(vo.kisa));
      kTus.forEach(function (x) { x.b.textContent = x.id === 'supra' ? T.kulakUstu : T.insert; x.b.setAttribute('aria-label', MK.KULAKLIKLAR[x.id].ad); basili(x.b, x.id === kulaklik); });
      k1B.textContent = T.kanal1; k2B.textContent = T.kanal2;
      gKu.querySelector('.sl-sh-et').textContent = T.kulak; gYo.querySelector('.sl-sh-et').textContent = T.yol; gFr.querySelector('.sl-sh-et').textContent = T.frekans + ' (Hz)'; gTon.querySelector('.sl-sh-et').textContent = T.siddet;
      gM.querySelector('.sl-sh-et').textContent = T.maskeDuzey + ' · ' + KA(karsi(kulak));
      kuTus.forEach(function (x) { x.b.textContent = KA(x.id); basili(x.b, x.id === kulak); });
      yoTus.forEach(function (x) { x.b.textContent = YA(x.id); basili(x.b, x.id === yol); });
      frTus.forEach(function (x) { var yok = yol === 'kemik' && KEMIK_F.indexOf(x.f) < 0; x.b.disabled = yok; basili(x.b, x.f === f); x.b.classList.toggle('sl-sh-isli', !!isaret[kulak][yol][x.f]); });
      dbYaz.textContent = db + ' dB HL'; mYaz.textContent = mDb + ' dB EM';
      kap.style.setProperty('--sh-kulak', kulak === 'sag' ? 'var(--right)' : 'var(--left)');
      anahtarYaz(mAcTus, mAcik, mAcik ? T.maskeAc : T.maskeKapali); gM.hidden = !mAcik; k2.classList.toggle('sl-sh-acik', mAcik);
      k2.style.setProperty('--sh-kk', kulak === 'sag' ? 'var(--left)' : 'var(--right)');
      tonVer.textContent = T.tonVer + ' · ' + KA(kulak) + ' ' + YA(yol).toLocaleLowerCase('tr-TR') + ' ' + f + ' Hz'; tonVer.disabled = bekliyor;
      hasta.className = 'sl-sh-hasta' + (yanit === 'var' ? ' sl-sh-var' : yanit === 'yok' ? ' sl-sh-yok' : yanit === 'bekle' ? ' sl-sh-bekle' : '');
      hasta.querySelector('.sl-sh-hyaz').textContent = yanit === 'var' ? T.hastaBasti : yanit === 'yok' ? T.hastaYok : yanit === 'bekle' ? '…' : T.hastaBekliyor;

      // rehber
      rB.textContent = T.rehber; anahtarYaz(rAc, rehberAcik, T.rehberAcik);
      var g = (gecmis[anahtar()] || []), o = hwOneri(g);
      var oy = o.tur === 'ilk' ? T.rIlk : o.tur === 'esik' ? yer(T.rEsik, { db: o.db }) : o.tur === 'azalt' ? T.rYanitVar : T.rYanitYok;
      if (o.tur === 'artir' && g.length && g[g.length - 1].db >= sinir(yol)) oy = T.rCihaz;
      rOneri.textContent = oy; rOneri.className = 'sl-sh-oneri' + (o.tur === 'esik' ? ' sl-sh-oesik' : ''); rOneri.hidden = !rehberAcik;
      rGB.textContent = T.gecmis + ' · ' + KA(kulak) + ' ' + YA(yol).toLocaleLowerCase('tr-TR') + ' ' + f + ' Hz';
      rListe.replaceChildren.apply(rListe, g.length ? g.slice(-8).map(function (x) {
        return el('li', { 'class': x.yanit ? 'sl-sh-gvar' : 'sl-sh-gyok' }, [el('span', { text: x.db + ' dB' }), el('span', { text: x.maske != null ? x.maske + ' dB EM' : '—' }), el('strong', { text: x.yanit ? '✓' : '✗', 'aria-label': x.yanit ? T.hastaBasti : T.hastaYok })]);
      }) : [el('li', { 'class': 'sl-sh-bos', text: T.gecmisBos })]);
      isTus.textContent = T.isaretle + ' · ' + db + ' dB' + (mAcik ? ' (M)' : ''); nrTus.textContent = T.nrIsaretle; silTus.textContent = T.sil; silTus.hidden = !isaret[kulak][yol][f];
      ipTus.textContent = T.maskeIpucu; ipTus.setAttribute('aria-expanded', ipucuAcik ? 'true' : 'false');
      ipSonuc.hidden = !ipucuAcik; if (ipucuAcik) ipucuYaz();

      // odyogram
      ogB.textContent = gercekGor ? T.gercekBaslik : T.odyogramBaslik;
      var esik = gercekGor ? gercek(VAKALAR[vakaId], kulaklik) : isaret, cz = window.Vakalarim && window.Vakalarim.cizOdyogram;
      ogKap.replaceChildren(cz ? cz({ esik: esik }) : el('p', { text: '—' }));
      konTus.textContent = T.kontrol; gerTus.textContent = gercekGor ? T.gercekGizle : T.gercekGoster; gerTus.hidden = !sonuc; bastanTus.textContent = T.yeniden;
      sonucYaz(vo);

      yB.textContent = T.yontemBaslik;
      yL.replaceChildren(el('dt', { text: T.yontemBaslik }), el('dd', { text: T.yontem }), el('dt', { text: 'Hughson-Westlake' }), el('dd', { text: T.yontemHW }),
        el('dt', { text: T.maskeIpucu }), el('dd', { text: T.yontemMaske }), el('dt', { text: T.kanal1 + ' / ' + T.kanal2 }), el('dd', { text: T.kanallar + ' ' + T.sinirNot }));
      yL.firstChild.hidden = true;
      uyari.textContent = T.uyari; kaynak.textContent = T.kaynakNot;
      duzen.replaceChildren(); if (ayar.kartEki) ayar.kartEki('sanal', vakaId, duzen);
    }
    function ipucuYaz() {
      var v = { esik: isaret }, d = MK.degerlendir(v, kulaklik), s = null;
      d[yol].forEach(function (x) { if (x.kulak === kulak && x.f === f) s = x; });
      var l = [];
      if (!s || s.gerekli == null) l.push(el('p', { 'class': 'sl-sh-not', text: T.mBilinmez }));
      else {
        l.push(el('p', { 'class': 'sl-sh-mkarar ' + (s.gerekli ? 'sl-sh-mgerek' : 'sl-sh-mgerekmez'), text: s.gerekli ? T.mGerek : T.mGerekmez }));
        if (s.gerekli) {
          if (s.baslangic != null) l.push(el('p', { 'class': 'sl-sh-not', text: yer(T.mBaslangic, { db: s.baslangic }) + (s.enCok != null ? ' · ' + yer(T.mEnCok, { db: s.enCok }) : '') }));
          l.push(el('p', { 'class': 'sl-sh-not', text: T.mPlato }));
        }
      }
      ipSonuc.replaceChildren.apply(ipSonuc, l);
    }
    function sonucYaz(vo) {
      if (!sonuc) { sonucK.replaceChildren(); return; }
      var l = [el('p', { 'class': 'sl-sh-puan', text: yer(T.puan, { dogru: sonuc.dogru, toplam: sonuc.toplam }) }),
        el('p', { 'class': 'sl-sh-tani' }, [el('strong', { text: vo.tani }), document.createTextNode(' ' + vo.aciklama)])];
      var yanlis = sonuc.liste.filter(function (s) { return s.durum === 'yanlis'; }).length;
      var eksik = sonuc.toplam - sonuc.dogru - yanlis;
      l.splice(1,0,el('div',{class:'sh-ozet'},[
        el('strong',{text:'%' + Math.round(100*sonuc.dogru/sonuc.toplam) + ' başarı'}),
        el('span',{text:yanlis + ' yanlış'}),el('span',{text:eksik + ' eksik'})]));
      var tablo = el('ul', { 'class': 'sl-sh-liste' });
      if (yanlis + eksik) {
        var filtre = el('input',{type:'checkbox'});
        filtre.addEventListener('change',function () { tablo.classList.toggle('sh-tekrar',filtre.checked); });
        l.push(el('label',{class:'sh-filtre'},[filtre,document.createTextNode('Yalnızca yanlış ve eksikleri göster')]));
      }
      sonuc.liste.forEach(function (s) {
        var n = [];
        if (s.durum === 'yanlis') {
          if (s.neden.indexOf('esik') >= 0) n.push(yer(T.sGercek, { db: s.gercek }));
          if (s.neden.indexOf('maske') >= 0) n.push(T.sMaskeGerek);
          if (s.neden.indexOf('nr') >= 0) n.push(T.sNr);
          if (s.neden.indexOf('nrDegil') >= 0) n.push(yer(T.sNrDegil, {}) + ', ' + yer(T.sGercek, { db: s.gercek }));
        }
        if (s.fazla) n.push(T.sMaskeGereksiz);
        var tekrar = null;
        if (s.durum !== 'dogru') {
          tekrar = el('button',{type:'button',class:'sh-git',text:s.isaret ? 'Tekrar ölç' : 'Ölç',
            'aria-label':KA(s.kulak)+' '+YA(s.yol)+' '+s.f+' Hz ölç'});
          tekrar.disabled = bekliyor;
          tekrar.addEventListener('click',function () {
            kulak = s.kulak; yol = s.yol; f = s.f;
            gercekGor = false; sonuc = null; mAcik = false; mDb = 40; db = 30;
            noktaDegisti();
            kuTus[kulak === 'sag' ? 0 : 1].b.focus({preventScroll:true});
            cihaz.scrollIntoView({block:'start'});
          });
          if (s.isaret) n.unshift('İşaretin: ' + (s.isaret.nr ? 'NR' : s.isaret.db + ' dB HL'));
        }
        var et = s.durum === 'dogru' ? T.dogru : s.durum === 'yanlis' ? T.yanlis : T.eksik;
        tablo.appendChild(el('li', { 'class': 'sl-sh-s-' + s.durum + ' sl-sh-' + s.kulak }, [
          el('span', { 'class': 'sl-sh-sn', text: KA(s.kulak) + ' ' + YA(s.yol).toLocaleLowerCase('tr-TR') + ' ' + s.f }),
          el('span', { 'class': 'sl-sh-sd', text: et }), n.length ? el('small', { text: n.join('; ') }) : null, tekrar]));
      });
      l.push(tablo);
      sonucK.replaceChildren.apply(sonucK, l);
    }
    og.insertBefore(durum, ogKap);
    yaz();
    return { goster: function () { yaz(); }, durdur: function () {}, yenile: function () { yaz(); } };
  }

  hesap.kur = kur;
  kok.SesLabSanal = hesap;
})(typeof window !== 'undefined' ? window : this);
