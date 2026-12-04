/* OdyoBOT: düğmeli sohbet ekranı (vaka yorumlama asistanı). Görevler: maskeleme kararları, akustik refleks örüntüsü.
   Vaka geldikten sonra kullanıcı görevi seçer; vaka sırasında görev değiştirilebilir.
   Kural tabanlıdır: yapay zekâ yok, serbest metin yorumlanmaz; aynı seçimler her zaman aynı sonucu verir (CLAUDE.md §7).
   Eşikler Vakalarım'dan gelir (window.OdyoVaka); vaka verisi cihazdan çıkmaz.
   Mesaj metinleri index.html'deki #b-metinler içinde durur; yönetici uygulamadan düzenler.
   Maskeleme kuralları maskeleme-kural.js içinde (Katz, 7. baskı, Bölüm 6; proje sahibiyle doğrulandı).
   Akustik refleks örüntüsü refleks-kural.js içinde (Jerger ve Jerger 1977; proje sahibinin isteğiyle, 2026-11-17). */
(function () {
  'use strict';
  var U = window.OdyoUI, V = window.OdyoVaka;
  if (!U || !V || !document.getElementById('b-sohbet')) return;
  var h = U.h, $ = U.$;

  var KULAKLIKLAR = [
    { id: 'supra', ad: 'Kulak üstü (supra-aural)' },
    { id: 'insert', ad: 'Insert (kulak içi)' }
  ];

  /* ---------- mesaj metinleri ---------- */
  function m(ad, degerler) {
    var el = document.querySelector('#b-metinler [data-m="' + ad + '"]');
    var t = el ? el.textContent.trim() : '';
    return t.replace(/\{(\w+)\}/g, function (x, k) { return degerler && degerler[k] != null ? String(degerler[k]) : x; });
  }

  /* ---------- sohbet balonları ve seçenek düğmeleri ---------- */
  // Sohbetin sonuna kaydır: yalnızca OdyoBOT sekmesi açıkken. (Sekme kapalıyken de çalışınca uygulama açılışta ana sayfanın en altına kayıyordu, 2026-11-15.)
  function asagi() { setTimeout(function () { var s = document.getElementById('odybot'); if (!s || s.hidden) return; try { window.scrollTo(0, document.body.scrollHeight); } catch (e) {} }, 30); }
  function bot(icerik) {
    var kids = typeof icerik === 'string' ? [h('p', { text: icerik })] : icerik;
    $('b-sohbet').appendChild(h('div', { 'class': 'balon bot' }, kids));
    asagi();
  }
  function botGenis(kids) {   // grafikli panel: balon tam genişlikte
    $('b-sohbet').appendChild(h('div', { 'class': 'balon bot genis' }, kids));
    asagi();
  }
  function ben(metin) { $('b-sohbet').appendChild(h('div', { 'class': 'balon ben' }, [h('p', { text: metin })])); }
  function temizle() { $('b-sohbet').replaceChildren(); $('b-secenek').replaceChildren(); }
  // Üstteki 3 adım göstergesi: 1 vaka seç, 2 görev seç, 3 sonuç. Önceki adımlar tamamlandı (✓) görünür.
  function adim(n) {
    document.querySelectorAll('#b-adimlar li').forEach(function (li) {
      var a = +li.getAttribute('data-adim');
      li.className = a < n ? 'tamam' : a === n ? 'simdi' : '';
      if (a === n) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
  }
  // secenekler: [{ metin, fn, ana (vurgulu), yazma (kullanıcı balonu yazılmasın), alt (açıklama), ikon (svg yolları) }]
  function secenek(liste) {
    var kap = $('b-secenek');
    kap.classList.toggle('kartli', liste.some(function (x) { return x.alt; }));
    kap.replaceChildren.apply(kap, liste.map(function (x) {
      var b = x.alt
        ? h('button', { 'class': 'btn b-gorev', type: 'button' }, [
            x.ikon ? ikonSvg(x.ikon) : null,
            h('span', { 'class': 'b-gorev-yazi' }, [h('b', { text: x.metin }), h('small', { text: x.alt })])])
        : h('button', { 'class': 'btn' + (x.ana ? ' primary' : ''), type: 'button', text: x.metin });
      if (x.kapali) b.disabled = true;
      b.addEventListener('click', function () {
        if (!x.yazma) ben(x.metin);
        kap.replaceChildren();
        x.fn();
      });
      return b;
    }));
    asagi();
  }

  function ikonSvg(yollar) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'b-gorev-ik');
    yollar.forEach(function (d) { var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.appendChild(p); });
    return s;
  }

  /* ---------- akış ---------- */
  var durum = { kuyruk: [], i: 0, kulaklik: null, gorev: null };   // gorev: 'maskeleme' | 'refleks'

  function basla() {
    temizle(); adim(1);
    bot(m('merhaba'));
    V.hepsi().then(function (l) {
      if (!l.length) {
        bot(m('vakaYok'));
        secenek([{ metin: 'Vakalarım\'a git', ana: true, yazma: true, fn: function () { location.hash = '#vakalarim'; basla(); } }]);
        return;
      }
      secenek([{ metin: 'Vakalarım\'dan vaka seç', ana: true, fn: secimEkrani }]);
    }, function () { bot(m('vakaYok')); });
  }

  // Sohbet içinde vaka seçimi: her vaka bir aç/kapa düğmesi.
  function secimEkrani() {
    adim(1);
    V.hepsi().then(function (l) {
      bot(m('secim'));
      var secilen = [];
      var kap = $('b-secenek');
      var baslat = h('button', { 'class': 'btn primary', type: 'button', text: 'Seçilenlerle başla', disabled: '' });
      function guncelle() {
        baslat.disabled = !secilen.length;
        baslat.textContent = 'Seçilenlerle başla' + (secilen.length ? ' (' + secilen.length + ')' : '');
      }
      var dugmeler = l.map(function (v) {
        // Vaka kartı: küçük odyogram + ad, tarih ve kısa özet (Vakalarım listesindekiyle aynı)
        var b = h('button', { 'class': 'btn b-vaka', type: 'button', 'aria-pressed': 'false' }, [
          h('span', { 'class': 'b-vaka-kutu', 'aria-hidden': 'true' }),
          V.kucukGrafik(v),
          h('span', { 'class': 'b-vaka-yazi' }, [
            h('span', { 'class': 'b-vaka-ad', text: v.kimlik }),
            h('span', { 'class': 'b-vaka-tarih', text: U.fmtDate(v.tarih) || 'tarihsiz' }),
            h('span', { 'class': 'b-vaka-ozet', text: V.ozetMetni(v) })])
        ]);
        b.addEventListener('click', function () {
          var i = secilen.indexOf(v.id);
          if (i === -1) secilen.push(v.id); else secilen.splice(i, 1);
          b.setAttribute('aria-pressed', i === -1 ? 'true' : 'false');
          guncelle();
        });
        return b;
      });
      baslat.addEventListener('click', function () {
        var adlar = l.filter(function (v) { return secilen.indexOf(v.id) !== -1; }).map(function (v) { return v.kimlik; });
        ben(adlar.join(', '));
        kap.replaceChildren();
        // Liste sırası korunur (en yeni vaka önce).
        vakalarGeldi(l.filter(function (v) { return secilen.indexOf(v.id) !== -1; }).map(function (v) { return v.id; }), true);
      });
      kap.classList.remove('kartli');
      kap.replaceChildren.apply(kap, [h('div', { 'class': 'b-vaka-liste' }, dugmeler), baslat]);
      asagi();
    });
  }

  function vakalarGeldi(idler, sohbetiKoru) {
    if (!sohbetiKoru) temizle();
    durum = { kuyruk: idler.slice(), i: 0, kulaklik: null, gorev: null };
    bot(m('geldi', { n: idler.length }));
    gorevSor();
  }
  // Ne yapılacağı seçilir. Maskeleme kulaklık sorusuyla başlar; refleks yorumu doğrudan vakaya geçer.
  var GOREVLER = [
    { id: 'maskeleme', metin: function () { return m('gorevMaskeleme') || 'Maskeleme kararları'; } },
    { id: 'refleks', metin: function () { return m('gorevRefleks') || 'Akustik refleks yorumu'; } }
  ];
  var GOREV_IKON = {
    maskeleme: ['M3 12h3l2-5 3 10 2-6 2 3h6', 'M17 5v4M19 7h-4'],
    refleks: ['M4 17c2-6 4-9 8-9s6 3 8 9', 'M8 13l-2 4M16 13l2 4', 'M12 8V4']
  };
  function gorevSor(v) {
    adim(2);
    bot(m('gorev'));
    secenek(GOREVLER.map(function (g) {
      return { metin: g.metin(), alt: m(g.id === 'maskeleme' ? 'gorevMaskelemeAlt' : 'gorevRefleksAlt'), ikon: GOREV_IKON[g.id], fn: function () { gorevBaslat(g.id, v); } };
    }));
  }
  // v verilirse aynı vakada görev değişir; verilmezse kuyruktaki vaka gösterilir.
  function gorevBaslat(id, v) {
    durum.gorev = id;
    function devam() { if (v) gorevCalistir(v); else vakaGoster(); }
    if (id === 'maskeleme' && !durum.kulaklik) {
      bot(m('kulaklik'));
      secenek(KULAKLIKLAR.map(function (k) { return { metin: k.ad, fn: function () { durum.kulaklik = k.id; devam(); } }; }));
      return;
    }
    devam();
  }
  function gorevCalistir(v) {
    adim(3);
    if (durum.gorev === 'refleks') { refleksGoster(v); return; }   // refleksGoster seçenekleri kendisi çizer
    sonucGoster(v);
    sonrakiSecenekler(v);
  }

  function vakaGoster() {
    var n = durum.kuyruk.length, id = durum.kuyruk[durum.i];
    V.hepsi().then(function (l) {
      var v = null;
      l.forEach(function (x) { if (x.id === id) v = x; });
      if (!v) bot(m('bulunamadi'));
      else {
        bot([
          h('p', { 'class': 'b-vaka-baslik', text: m('vaka', { i: durum.i + 1, n: n, vaka: v.kimlik }) }),
          h('div', { 'class': 'meta', text: U.fmtDate(v.tarih) || 'Tarih yok' }),
          V.kucukGrafik(v),
          h('div', { 'class': 'meta', text: V.ozetMetni(v) })
        ]);
        gorevCalistir(v);
        return;
      }
      sonrakiSecenekler(null);
    });
  }

  /* ---------- maskeleme sonuçları (kurallar maskeleme-kural.js'te) ---------- */
  var MK = window.MaskelemeKural;
  var YOL_BASLIK = { hava: 'Saf ses, hava yolu', kemik: 'Saf ses, kemik yolu' };
  function kulakAd(k) { return V.KULAK_AD[k]; }
  function esikYazi(s) { return s.esik + (s.nr ? ' (NR)' : ''); }
  function duzeyYazi(s) {
    var p = [];
    if (s.baslangic != null) p.push('Başlangıç ' + s.baslangic + ' dB EM');
    if (s.enCok != null) p.push('en çok ' + s.enCok.db + ' dB EM' + (s.enCok.tahmini ? '†' : ''));
    return p.join(' · ');
  }
  function uyariYazi(s) {
    return s.uyarilar.map(function (u) { return m(u); }).filter(Boolean);
  }
  function konusmaBalonu(l) {
    var parca = [h('p', { 'class': 'b-vaka-baslik', text: 'Konuşma odyometrisi' })];
    l.forEach(function (s) {
      parca.push(h('div', { 'class': 'og-baslik ' + s.kulak, text: kulakAd(s.kulak) + ' kulak' }));
      var ul = h('ul', { 'class': 'b-liste' });
      if (s.srt) {
        var r = s.srt, t;
        if (r.gerekli == null) t = 'KAE: karar verilemedi (karşı kulakta kemik eşiği ya da KAE yok).';
        else t = 'KAE: ' + r.duzey + ' − ' + r.karsi.db + ' (karşı kulak ' + (r.karsi.tur === 'kemik' ? 'en iyi kemik' : 'KAE') + ') = ' + r.fark +
          (r.gerekli ? ' ≥ ' : ' < ') + s.kaa + ' → maskeleme ' + (r.gerekli ? 'gerekli' : 'gerekmiyor') + (r.onKarar ? ' *' : '') + '.' +
          (r.gerekli && r.baslangic != null ? ' Plato yöntemiyle başlangıç ' + r.baslangic + ' dB EM.' : '');
        ul.appendChild(h('li', { text: t }));
      }
      if (s.sds) {
        var u = s.sds, li;
        if (u.gerekli == null) li = h('li', { text: 'Eşik üstü (sunum ' + u.duzey + ' dB HL): karar verilemedi (karşı kulakta kemik eşiği yok).' });
        else {
          li = h('li', null, [h('div', { text: 'Eşik üstü: sunum ' + u.duzey + ' − ' + u.karsi.db + ' (karşı kulak en iyi kemik) = ' + u.fark +
            (u.gerekli ? ' ≥ ' : ' < ') + s.kaa + ' → maskeleme ' + (u.gerekli ? 'gerekli' : 'gerekmiyor') + '.' })]);
          if (u.gerekli) {
            li.appendChild(h('div', { text: 'En az ' + (u.enAz != null ? u.enAz : '?') + ' · en çok ' + (u.enCok != null ? u.enCok : '?') +
              ' · orta (önerilen) ' + (u.orta != null ? u.orta : '?') + ' dB EM' }));
            var kosul = [];
            if (!u.sadeKosul.abgYok) kosul.push('kulaklardan birinde ABG ≥ 15 dB olabilir');
            if (!u.sadeKosul.slUygun) kosul.push(u.sadeKosul.sl == null ? 'KAE girilmemiş, SL bilinmiyor' : 'SL ' + u.sadeKosul.sl + ' dB (30–40 dışında)');
            li.appendChild(h('div', { 'class': 'meta', text: 'Sadeleştirilmiş yol (sunum − 20): ' + u.sade + ' dB EM' +
              (u.sadeUygun ? ' (ön koşullar sağlanıyor)' : ' (uygun değil: ' + kosul.join('; ') + ')') }));
          }
        }
        uyariYazi(s).forEach(function (x) { li.appendChild(h('div', { 'class': 'b-uyari', text: x })); });
        ul.appendChild(li);
      }
      parca.push(ul);
    });
    if (l.some(function (s) { return s.srt && s.srt.onKarar; })) parca.push(h('p', { 'class': 'note', text: m('onKarar') }));
    return parca;
  }
  /* ---------- maskeleme paneli (2026-12-04, sadeleştirme): özet tablosu + canlı grafik + seçilen frekansın açıklaması ----------
     Proje sahibinin isteği: sonuç ekranı karışıktı. Hesap değişmedi (maskeleme-kural.js); yalnızca gösterim.
     Özet: satır = kulak × yol, sütun = frekans; turuncu M gerekli, yeşil ✓ gerekmiyor, gri ? karar verilemedi.
     Grafik (odyogram gibi, dB aşağı doğru artar): hava yolunda test kulağının eşikleri ve "çapraz geçiş sınırı" (karşı kulak + KAA);
     sınırın altındaki (daha kötü) eşiklerde maskeleme gerekir. Kemik yolunda hava ve kemik eşiği arasındaki ABG çubuğu. */
  function mkSv(ad, ozellik, cocuk) {
    var e = document.createElementNS('http://www.w3.org/2000/svg', ad);
    Object.keys(ozellik || {}).forEach(function (k) { e.setAttribute(k, ozellik[k]); });
    (cocuk || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function mkDurum(s) { return !s ? 'bos' : s.gerekli === true ? 'gerek' : s.gerekli === false ? 'yok' : 'belirsiz'; }
  function mkPanel(d) {
    var tum = d.hava.concat(d.kemik);
    var frek = []; tum.forEach(function (s) { if (frek.indexOf(s.f) === -1) frek.push(s.f); });
    frek.sort(function (a, b) { return a - b; });
    function bul(k, y, f) { var l = y === 'hava' ? d.hava : d.kemik; for (var i = 0; i < l.length; i++) if (l[i].kulak === k && l[i].f === f) return l[i]; return null; }
    var ilk = tum.filter(function (s) { return s.gerekli === true; })[0] || tum[0];
    var sec = { k: ilk.kulak, y: ilk.yol, f: ilk.f };
    var kap = h('div', { 'class': 'mk' });

    // 1) Özet tablosu
    var tablo = h('div', { 'class': 'mk-tablo', role: 'grid', style: '--mk-sutun:' + frek.length });
    function tabloCiz() {
      var kids = [h('span', { 'class': 'mk-kose' })].concat(frek.map(function (f) { return h('span', { 'class': 'mk-hz', text: f >= 1000 ? (f / 1000) + 'k' : String(f) }); }));
      V.KULAKLAR.forEach(function (k) {
        ['hava', 'kemik'].forEach(function (y) {
          var var_ = frek.some(function (f) { return bul(k, y, f); });
          if (!var_) return;
          kids.push(h('span', { 'class': 'mk-satir-ad ' + k, text: kulakAd(k) + ' ' + (y === 'hava' ? 'hava' : 'kemik') }));
          frek.forEach(function (f) {
            var s = bul(k, y, f), dr = mkDurum(s);
            if (!s) { kids.push(h('span', { 'class': 'mk-hucre bos' })); return; }
            var b = h('button', { type: 'button', 'class': 'mk-hucre ' + dr + (sec.k === k && sec.y === y && sec.f === f ? ' secili' : ''),
              'aria-label': kulakAd(k) + ' ' + y + ' ' + f + ' Hz: ' + (dr === 'gerek' ? 'maskeleme gerekli' : dr === 'yok' ? 'gerekmiyor' : 'karar verilemedi'),
              text: dr === 'gerek' ? 'M' : dr === 'yok' ? '✓' : '?' });
            b.addEventListener('click', function () { sec = { k: k, y: y, f: f }; ciz(); });
            kids.push(b);
          });
        });
      });
      tablo.replaceChildren.apply(tablo, kids);
    }
    var lejant = h('div', { 'class': 'mk-lejant' }, [
      h('span', null, [h('i', { 'class': 'mk-nokta gerek' }), h('span', { text: 'Maskeleme gerekli' })]),
      h('span', null, [h('i', { 'class': 'mk-nokta yok' }), h('span', { text: 'Gerekmiyor' })]),
      h('span', null, [h('i', { 'class': 'mk-nokta belirsiz' }), h('span', { text: 'Karar yok' })])
    ]);

    // 2) Kulak ve yol seçimi + grafik
    function segDugme(metin, aktif, fn, sinif) { var b = h('button', { type: 'button', 'class': 'mk-seg-d' + (sinif ? ' ' + sinif : ''), 'aria-pressed': aktif ? 'true' : 'false', text: metin }); b.addEventListener('click', fn); return b; }
    var segler = h('div', { 'class': 'mk-segler' });
    var grafik = h('div', { 'class': 'mk-grafik' });
    var ayrinti = h('div', { 'class': 'mk-ayrinti', 'aria-live': 'polite' });
    function segCiz() {
      var kulaklar = V.KULAKLAR.filter(function (k) { return tum.some(function (s) { return s.kulak === k; }); });
      var yollar = ['hava', 'kemik'].filter(function (y) { return (y === 'hava' ? d.hava : d.kemik).some(function (s) { return s.kulak === sec.k; }); });
      segler.replaceChildren(
        h('div', { 'class': 'mk-seg' }, kulaklar.map(function (k) { return segDugme(kulakAd(k), sec.k === k, function () { kulakSec(k); }, k); })),
        h('div', { 'class': 'mk-seg' }, yollar.map(function (y) { return segDugme(y === 'hava' ? 'Hava yolu' : 'Kemik yolu', sec.y === y, function () { yolSec(y); }); })));
    }
    function ilkFrek(k, y) {
      var l = (y === 'hava' ? d.hava : d.kemik).filter(function (s) { return s.kulak === k; });
      var g = l.filter(function (s) { return s.gerekli === true; })[0] || l[0];
      return g ? g.f : null;
    }
    function kulakSec(k) { var y = ilkFrek(k, sec.y) != null ? sec.y : (sec.y === 'hava' ? 'kemik' : 'hava'); sec = { k: k, y: y, f: bul(k, y, sec.f) ? sec.f : ilkFrek(k, y) }; ciz(); }
    function yolSec(y) { sec = { k: sec.k, y: y, f: bul(sec.k, y, sec.f) ? sec.f : ilkFrek(sec.k, y) }; ciz(); }

    var G = { w: 340, h: 230, sol: 38, sag: 12, ust: 12, alt: 26, dbMin: -10, dbMax: 120 };
    function gx(f) { var i = Math.log(f / 250) / Math.log(32); return G.sol + i * (G.w - G.sol - G.sag); }
    function gy(db) { return G.ust + (db - G.dbMin) / (G.dbMax - G.dbMin) * (G.h - G.ust - G.alt); }
    function grafikCiz() {
      var k = sec.k, y = sec.y;
      var svg = mkSv('svg', { viewBox: '0 0 ' + G.w + ' ' + G.h, 'class': 'mk-svg', role: 'img',
        'aria-label': kulakAd(k) + ' kulak, ' + (y === 'hava' ? 'hava yolu: eşikler ve çapraz geçiş sınırı' : 'kemik yolu: hava-kemik aralığı') });
      // ızgara
      for (var db = 0; db <= 120; db += 20) {
        svg.appendChild(mkSv('line', { x1: G.sol, x2: G.w - G.sag, y1: gy(db), y2: gy(db), 'class': 'mk-izgara' }));
        svg.appendChild(mkSv('text', { x: G.sol - 6, y: gy(db) + 4, 'class': 'mk-eksen', 'text-anchor': 'end' }, [String(db)]));
      }
      [250, 500, 1000, 2000, 4000, 8000].forEach(function (f) {
        svg.appendChild(mkSv('line', { x1: gx(f), x2: gx(f), y1: G.ust, y2: G.h - G.alt, 'class': 'mk-izgara' }));
        svg.appendChild(mkSv('text', { x: gx(f), y: G.h - 8, 'class': 'mk-eksen', 'text-anchor': 'middle' }, [f >= 1000 ? (f / 1000) + 'k' : String(f)]));
      });
      // seçili frekans sütunu
      if (sec.f) svg.appendChild(mkSv('rect', { x: gx(sec.f) - 13, y: G.ust, width: 26, height: G.h - G.ust - G.alt, rx: 6, 'class': 'mk-sec-sutun' }));
      var l = (y === 'hava' ? d.hava : d.kemik).filter(function (s) { return s.kulak === k; }).sort(function (a, b) { return a.f - b.f; });
      if (y === 'hava') {
        // Çapraz geçiş sınırı: karşı kulak (kemik, yoksa hava) + KAA. Altındaki bölge turuncu: buradaki eşiklerde ses karşı kulağa geçebilir.
        var sinir = l.filter(function (s) { return s.karsi; }).map(function (s) { return { f: s.f, db: Math.min(s.karsi.db + s.kaa, G.dbMax) }; });
        if (sinir.length) {
          var ust = sinir.map(function (p, i) { return (i ? 'L' : 'M') + gx(p.f).toFixed(1) + ' ' + gy(p.db).toFixed(1); }).join(' ');
          var x0 = gx(sinir[0].f), x1 = gx(sinir[sinir.length - 1].f);
          if (sinir.length === 1) { x0 -= 14; x1 += 14; ust = 'M' + x0 + ' ' + gy(sinir[0].db) + ' L' + x1 + ' ' + gy(sinir[0].db); }
          svg.appendChild(mkSv('path', { d: ust + ' L' + x1 + ' ' + gy(G.dbMax) + ' L' + x0 + ' ' + gy(G.dbMax) + ' Z', 'class': 'mk-bolge' }));
          svg.appendChild(mkSv('path', { d: ust, 'class': 'mk-sinir' }));
          // yazı sınırın üstünde, en yüksek (en küçük dB) noktanın hizasında; eşik noktalarına binmesin
          var tepe = Math.min.apply(null, sinir.map(function (p) { return p.db; }));
          svg.appendChild(mkSv('text', { x: G.w - G.sag - 2, y: Math.max(gy(tepe) - 8, G.ust + 10), 'class': 'mk-sinir-yazi', 'text-anchor': 'end' }, ['Çapraz geçiş sınırı']));
        }
        // test kulağının hava eşikleri (sağ O kırmızı, sol X mavi), çizgiyle birleşik
        var yol = l.map(function (s, i) { return (i ? 'L' : 'M') + gx(s.f).toFixed(1) + ' ' + gy(s.esik).toFixed(1); }).join(' ');
        if (l.length > 1) svg.appendChild(mkSv('path', { d: yol, 'class': 'mk-cizgi ' + k }));
        l.forEach(function (s) { svg.appendChild(sembol(s, k, 'hava')); });
      } else {
        // kemik: her frekansta hava eşiği ile kemik referansı arasındaki ABG çubuğu; ABG ≥ eşik ise turuncu
        l.forEach(function (s) {
          if (s.havaEsik != null) {
            svg.appendChild(mkSv('line', { x1: gx(s.f), x2: gx(s.f), y1: gy(s.kemikRef), y2: gy(s.havaEsik), 'class': 'mk-abg ' + mkDurum(s) }));
            svg.appendChild(sembol({ f: s.f, esik: s.havaEsik, gerekli: null }, k, 'hava', true));
          }
          svg.appendChild(sembol(s, k, 'kemik'));
        });
      }
      grafik.replaceChildren(svg, h('p', { 'class': 'mk-grafik-not', text: y === 'hava'
        ? 'Turuncu bölge: test kulağının eşiği karşı kulak + KAA (' + (l[0] ? l[0].kaa : '') + (l.length && l[0].kaa !== l[l.length - 1].kaa ? '/' + l[l.length - 1].kaa : '') + ' dB) sınırının altındaysa ses karşı kulağa geçebilir; orada maskeleme gerekir.'
        : 'Dikey çubuk: hava–kemik aralığı (ABG). ' + MK.KEMIK_ABG_ESIGI + ' dB ve üstü turuncu: kemik yolunda maskeleme gerekir.' }));
    }
    function sembol(s, k, yol, soluk) {
      var x = gx(s.f), y = gy(s.esik), g = mkSv('g', { 'class': 'mk-sembol ' + k + (soluk ? ' soluk' : '') + (s.gerekli === true ? ' gerek' : '') + (sec.f === s.f && !soluk ? ' secili' : '') });
      if (s.gerekli === true && !soluk) g.appendChild(mkSv('circle', { cx: x, cy: y, r: 11, 'class': 'mk-hale' }));
      if (yol === 'hava') {
        if (k === 'sag') g.appendChild(mkSv('circle', { cx: x, cy: y, r: 5.5 }));
        else g.appendChild(mkSv('path', { d: 'M' + (x - 5) + ' ' + (y - 5) + 'L' + (x + 5) + ' ' + (y + 5) + 'M' + (x + 5) + ' ' + (y - 5) + 'L' + (x - 5) + ' ' + (y + 5) }));
      } else {
        var dx = k === 'sag' ? -1 : 1;   // sağ "<" eşiğin solunda, sol ">" sağında
        g.appendChild(mkSv('path', { d: 'M' + (x + dx * 2) + ' ' + (y - 6) + 'L' + (x + dx * 8) + ' ' + y + 'L' + (x + dx * 2) + ' ' + (y + 6) }));
      }
      if (!soluk) {
        g.appendChild(mkSv('rect', { x: x - 13, y: G.ust, width: 26, height: G.h - G.ust - G.alt, 'class': 'mk-dokun' }));
        g.addEventListener('click', function () { sec = { k: k, y: yol, f: s.f }; ciz(); });
      }
      return g;
    }

    // 3) Seçilen frekansın açıklaması: büyük durum yazısı, tek satır hesap, düzeyler
    function ayrintiCiz() {
      var s = bul(sec.k, sec.y, sec.f);
      if (!s) { ayrinti.replaceChildren(); return; }
      var dr = mkDurum(s);
      var bas = h('div', { 'class': 'mk-a-bas ' + dr }, [
        h('span', { 'class': 'mk-a-ik', text: dr === 'gerek' ? 'M' : dr === 'yok' ? '✓' : '?' }),
        h('span', null, [h('b', { text: kulakAd(s.kulak) + ' kulak · ' + (s.yol === 'hava' ? 'hava' : 'kemik') + ' · ' + s.f + ' Hz' }),
          h('span', { text: dr === 'gerek' ? 'Maskeleme gerekli' : dr === 'yok' ? 'Maskeleme gerekmiyor' : 'Karar verilemedi' })])
      ]);
      var kids = [bas], neden;
      if (dr === 'belirsiz') neden = s.yol === 'hava' ? 'Karşı kulakta bu frekansta eşik yok.' : 'Bu kulakta bu frekansta hava eşiği yok.';
      else if (s.yol === 'hava') neden = 'Eşik ' + esikYazi(s) + ' − karşı kulak ' + (s.karsi.tur === 'kemik' ? 'kemik' : 'hava') + ' ' + s.karsi.db + ' = ' + s.fark + (s.gerekli ? ' ≥ ' : ' < ') + 'KAA ' + s.kaa + (s.onKarar ? ' *' : '');
      else neden = 'ABG: hava ' + s.havaEsik + ' − kemik ' + s.kemikRef + ' = ' + s.abg + (s.gerekli ? ' ≥ ' : ' < ') + MK.KEMIK_ABG_ESIGI;
      kids.push(h('p', { 'class': 'mk-a-hesap', text: neden }));
      if (s.gerekli) {
        kids.push(h('div', { 'class': 'mk-duzeyler' }, [
          h('div', { 'class': 'mk-duzey' }, [h('span', { text: 'Başlangıç' }), h('b', { text: s.baslangic != null ? String(s.baslangic) : '–' }), h('small', { text: 'dB EM' })]),
          h('div', { 'class': 'mk-duzey' }, [h('span', { text: 'En çok' }), h('b', { text: s.enCok ? s.enCok.db + (s.enCok.tahmini ? '†' : '') : '–' }), h('small', { text: 'dB EM' })])
        ]));
        var ek = [];
        if (s.yol === 'kemik' && s.te) ek.push('Tıkanma etkisi ' + s.te + ' dB eklendi.');
        if (s.teAtlandi) ek.push('Tıkanma etkisi eklenmedi (karşı kulakta ABG ≥ ' + MK.TE_ABG_SINIRI + ').');
        if (s.maskeli) ek.push('Kayıt maskeli' + (s.maskDb != null ? ' (' + s.maskDb + ' dB EM)' : '') + '.');
        if (s.baslangic == null) ek.push('Karşı kulağın hava eşiği yok: başlangıç düzeyi hesaplanamadı.');
        ek.forEach(function (t) { kids.push(h('p', { 'class': 'mk-a-ek', text: t })); });
        uyariYazi(s).forEach(function (u) { kids.push(h('p', { 'class': 'b-uyari', text: u })); });
        if (s.onKarar) kids.push(h('p', { 'class': 'note', text: m('onKarar') }));
        if (s.enCok && s.enCok.tahmini) kids.push(h('p', { 'class': 'note', text: '† ' + m('tahmini') }));
      }
      ayrinti.replaceChildren.apply(ayrinti, kids);
    }
    function ciz() { tabloCiz(); segCiz(); grafikCiz(); ayrintiCiz(); }
    ciz();
    kap.append(h('p', { 'class': 'b-vaka-baslik', text: 'Özet' }), tablo, lejant,
      h('p', { 'class': 'b-vaka-baslik mk-ara', text: 'Grafik' }), h('p', { 'class': 'note', text: 'Tablodaki bir kutuya ya da grafikteki bir noktaya dokun; açıklaması aşağıda çıkar.' }),
      segler, grafik, ayrinti);
    return [kap];
  }
  var sonDegerlendirme = null;
  function sonucGoster(v) {
    sonDegerlendirme = MK.degerlendir(v, durum.kulaklik);   // kulaklık gorevBaslat'ta sorulur
    var d = sonDegerlendirme;
    bot([h('p', { text: m('sonucGiris', { kulaklik: MK.KULAKLIKLAR[durum.kulaklik].ad }) }), h('p', { 'class': 'note', text: 'Kaynak: ' + MK.KAYNAK })]);
    if (d.hava.length || d.kemik.length) botGenis(mkPanel(d));
    if (d.konusma.length) bot(konusmaBalonu(d.konusma));
    if (!d.hava.length && !d.kemik.length && !d.konusma.length) bot('Bu vakada eşik girilmemiş.');
    else bot([h('p', { text: m('santral') }), h('p', { 'class': 'note', text: m('taniYok') })]);
  }

  /* ---------- plato (Hood) rehberi ---------- */
  function platoAdaylari() {
    if (!sonDegerlendirme) return [];
    return sonDegerlendirme.hava.concat(sonDegerlendirme.kemik).filter(function (s) { return s.gerekli && s.baslangic != null; });
  }
  function platoSec(v) {
    bot('Hangi ölçüm için plato rehberini başlatalım?');
    secenek(platoAdaylari().map(function (s) {
      return { metin: kulakAd(s.kulak) + ' ' + (s.yol === 'hava' ? 'hava' : 'kemik') + ' ' + s.f + ' Hz', fn: function () { platoBaslat(v, s); } };
    }).concat([{ metin: 'Vazgeç', yazma: true, fn: function () { sonrakiSecenekler(v); } }]));
  }
  function platoBaslat(v, s) {
    bot(m('platoGiris'));
    platoAdim(v, s, MK.platoBasla(s.esik, s.baslangic, s.enCok ? s.enCok.db : null));
  }
  function platoAdim(v, s, d) {
    if (d.bitti) {
      if (d.sonuc.tur === 'plato') bot(m('platoBulundu', { esik: d.sonuc.esik, maske: d.sonuc.maske }));
      else bot(m('platoCevapYok', { ton: d.sonuc.ton }));
      sonrakiSecenekler(v);
      return;
    }
    if (d.asiriUyari && !d.asiriYazildi) { bot(m('platoAsiri', { enCok: d.enCok })); d.asiriYazildi = true; }
    bot(m('platoSoru', { ton: d.ton, maske: d.maske }));
    function ilerle(duydu) { var n = MK.platoCevap(d, duydu); n.asiriYazildi = d.asiriYazildi; platoAdim(v, s, n); }
    secenek([
      { metin: 'Duydu', ana: true, fn: function () { ilerle(true); } },
      { metin: 'Duymadı', fn: function () { ilerle(false); } },
      { metin: 'Rehberi bırak', yazma: true, fn: function () { sonrakiSecenekler(v); } }
    ]);
  }

  /* ---------- akustik refleks örüntüsü (kurallar refleks-kural.js'te) ----------
     Şema: Görsel depodaki refleks arkının sade hâli. Renk uyarılan kulak (sağ kırmızı, sol mavi), noktalı ipsilateral,
     düz kontralateral; "yok" yollar gri kesikli; olası bölge turuncu. Sağ taraf solda çizilir (Görsel depodaki gibi). */
  var RK = window.RefleksKural;
  var SVGNS = 'http://www.w3.org/2000/svg';
  function sv(tag, a, ana) { var e = document.createElementNS(SVGNS, tag); for (var k in a) { if (k === 'text') e.textContent = a[k]; else e.setAttribute(k, a[k]); } if (ana) ana.appendChild(e); return e; }
  var RK_DUGUM = [
    { id: 'orta', x: 62, y: 262, w: 92, ad: 'Orta kulak' },
    { id: 'koklea', x: 62, y: 208, w: 92, ad: 'Koklea' },
    { id: 'n8', x: 62, y: 154, w: 92, ad: '8. sinir' },
    { id: 'kn', x: 62, y: 100, w: 92, ad: 'Koklear çek.' },
    { id: 'soc', x: 104, y: 40, w: 84, ad: 'Süp. olivar' },
    { id: 'n7', x: 140, y: 154, w: 56, ad: '7. sinir' }
  ];
  function rkTaraf(X) { return X === 'sag' ? 'sağ' : 'sol'; }
  function rkBuyuk(X) { return X === 'sag' ? 'Sağ' : 'Sol'; }
  function rkYolAd(y) { var p = y.split('-'); return rkTaraf(p[0]) + ' ' + p[1]; }
  function rkSema(s) {
    var vurgu = {};
    (s.adaylar || []).forEach(function (a) { a.dugumler.forEach(function (d) { vurgu[d] = true; }); });
    (s.birlesimler || []).forEach(function (c) { c.forEach(function (a) { a.dugumler.forEach(function (d) { vurgu[d] = true; }); }); });
    var svg = sv('svg', { viewBox: '0 0 360 300', 'class': 'rk-sema', role: 'img' });
    var ozet = RK.YOLLAR.map(function (y) { return rkYolAd(y) + ' ' + s.durumlar[y].durum; }).join(', ');
    svg.setAttribute('aria-label', 'Refleks arkı: ' + ozet + (Object.keys(vurgu).length ? '. Olası bölge vurgulandı.' : ''));
    function mx(x, X) { return X === 'sag' ? x : 360 - x; }
    function cizgi(X, pts, sinif) { sv('polyline', { points: pts.map(function (p) { return mx(p[0], X) + ',' + p[1]; }).join(' '), 'class': sinif }, svg); }
    ['sag', 'sol'].forEach(function (X) {
      var renk = X === 'sag' ? ' sag' : ' sol';
      var ip = s.durumlar[X + '-ipsi'].durum, ko = s.durumlar[X + '-kontra'].durum;
      function sinif(d, ipsi) { return 'rk-yol' + renk + (ipsi ? ' ip' : '') + (d === 'yok' ? ' yok' : ''); }
      cizgi(X, [[56, 262], [56, 100], [98, 40], [134, 154], [104, 262]], sinif(ip, true));
      cizgi(X, [[68, 262], [68, 100], [110, 40], [180, 92], [220, 154], [256, 262]], sinif(ko, false));
      if (vurgu[X + '.gecis']) cizgi(X, [[110, 40], [180, 92]], 'rk-vurgu');
    });
    var oh = sv('g', { 'class': 'rk-dugum' + (vurgu.ortaHat ? ' aday' : '') }, svg);
    sv('rect', { x: 154, y: 79, width: 52, height: 26, rx: 6 }, oh);
    sv('text', { x: 180, y: 96, 'text-anchor': 'middle', text: 'Orta hat' }, oh);
    ['sag', 'sol'].forEach(function (X) {
      RK_DUGUM.forEach(function (d) {
        var g = sv('g', { 'class': 'rk-dugum' + (vurgu[X + '.' + d.id] ? ' aday' : '') }, svg);
        sv('rect', { x: mx(d.x, X) - d.w / 2, y: d.y - 13, width: d.w, height: 26, rx: 6 }, g);
        sv('text', { x: mx(d.x, X), y: d.y + 4, 'text-anchor': 'middle', text: d.ad }, g);
      });
      sv('text', { x: mx(62, X), y: 294, 'text-anchor': 'middle', 'class': 'rk-taraf ' + X, text: rkBuyuk(X) + ' kulak' }, svg);
    });
    return svg;
  }
  function rkNot(n) {
    return m('rk_' + n.kod, { taraf: rkTaraf(n.taraf), Taraf: rkBuyuk(n.taraf), tip: n.tip, db: n.db, abg: n.abg != null ? String(n.abg).replace('.', ',') : '' });
  }
  function rkAdayAd(a) { return m('rkAday_' + a.id, { taraf: a.taraf ? rkTaraf(a.taraf) : '', Taraf: a.taraf ? rkBuyuk(a.taraf) : '' }); }
  function rkOruntuAd(a) { return m('rkAd_' + a.oruntu, { taraf: a.taraf ? rkTaraf(a.taraf) : '' }); }
  function rkNotlar(a, ana) { a.notlar.forEach(function (n) { ana.appendChild(h('div', { 'class': 'meta', text: rkNot(n) })); }); }
  function refleksGoster(v) {
    var s = RK.degerlendir(v);
    var durumSatir = h('ul', { 'class': 'b-liste' }, RK.YOLLAR.map(function (y) {
      var d = s.durumlar[y];
      return h('li', { text: rkYolAd(y) + ': ' + d.durum + (d.girilmedi ? ' (' + (m('rkGirilmediKisa') || 'girilmedi') + ')' : '') });
    }));
    bot([h('p', { 'class': 'b-vaka-baslik', text: m('rkBaslik') }), h('p', { text: m('rkGiris') }), durumSatir]);
    if (s.kod === 'veriYok') { bot(m('rkVeriYok')); sonrakiSecenekler(v); return; }   // refleks girilmemiş vaka
    var parca = [rkSema(s), h('p', { 'class': 'note', text: m('rkLejant') })];
    if (s.girilmedi.length) parca.push(h('p', { 'class': 'b-uyari', text: m('rkGirilmedi', { liste: s.girilmedi.map(rkYolAd).join(', ') }) }));
    if (s.kod === 'hepsiVar') parca.push(h('p', { text: m('rkHepsiVar') }));
    else if (s.kod === 'eslesti') {
      parca.push(h('p', { 'class': 'b-vaka-baslik', text: m('rkOruntu_' + s.oruntu, { taraf: s.taraf ? rkTaraf(s.taraf) : '' }) }));
      parca.push(h('p', { text: m('rkOlasi') }));
      parca.push(h('ul', { 'class': 'b-liste' }, s.adaylar.map(function (a) {
        var li = h('li', null, [h('strong', { text: rkAdayAd(a) })]);
        rkNotlar(a, li);
        return li;
      })));
    } else if (s.kod === 'birlesim' || s.kod === 'hepsiYok') {
      parca.push(h('p', { 'class': 'b-vaka-baslik', text: m(s.kod === 'hepsiYok' ? 'rkHepsiYokBaslik' : 'rkBirlesimBaslik') }));
      parca.push(h('p', { text: m(s.kod === 'hepsiYok' ? 'rkHepsiYok' : 'rkBirlesim') }));
      parca.push(h('ul', { 'class': 'b-liste' }, s.birlesimler.map(function (c) {
        var li = h('li', null, [h('strong', { text: rkAdayAd(c[0]) + ' + ' + rkAdayAd(c[1]) }),
          h('div', { 'class': 'meta', text: rkOruntuAd(c[0]) + ' + ' + rkOruntuAd(c[1]) })]);
        var gor = {};
        c.forEach(function (a) { a.notlar.forEach(function (n) { var k = JSON.stringify(n); if (gor[k]) return; gor[k] = 1; li.appendChild(h('div', { 'class': 'meta', text: rkNot(n) })); }); });
        return li;
      })));
      if (s.kod === 'hepsiYok') parca.push(h('ul', { 'class': 'b-liste' }, s.notlar.map(function (n) { return h('li', { text: rkNot(n) }); })));
    } else if (s.kod === 'ipsiTek') {
      parca.push(h('p', { 'class': 'b-vaka-baslik', text: m('rkIpsiTekBaslik', { liste: s.adaylar.map(function (a) { return rkTaraf(a.taraf) + ' ipsi'; }).join(' ve ') }) }));
      parca.push(h('p', { text: m('rkIpsiTek') }));
    }
    if (s.kismi.length) parca.push(h('p', { 'class': 'note', text: m('rkKismi', { liste: s.kismi.map(function (k) { return rkYolAd(k.yol) + ' ' + k.frekanslar.join(', ') + ' Hz'; }).join('; ') }) }));
    bot(parca);
    bot([h('p', { 'class': 'note', text: m('rkKaynak') }), h('p', { 'class': 'note', text: m('taniYok') })]);
    sonrakiSecenekler(v);
  }

  function sonrakiSecenekler(v) {
    var n = durum.kuyruk.length;
    var l = [];
    if (v && durum.gorev === 'maskeleme' && platoAdaylari().length) l.push({ metin: 'Plato rehberini başlat', fn: function () { platoSec(v); } });
    // Aynı vakada diğer göreve geç
    if (v && durum.gorev === 'maskeleme' && RK) l.push({ metin: m('gecRefleks') || 'Bu vakada refleks yorumu', fn: function () { gorevBaslat('refleks', v); } });
    if (v && durum.gorev === 'refleks') l.push({ metin: m('gecMaskeleme') || 'Bu vakada maskeleme', fn: function () { gorevBaslat('maskeleme', v); } });
    if (durum.i + 1 < n) l.push({ metin: 'Sonraki vaka (' + (durum.i + 2) + '/' + n + ')', ana: true, fn: function () { durum.i++; vakaGoster(); } });
    else l.push({ metin: 'Bitir', ana: true, fn: function () {
      bot(m('bitti'));
      secenek([
        { metin: 'Başka vaka seç', ana: true, fn: secimEkrani },
        { metin: 'Baştan başla', yazma: true, fn: basla }
      ]);
    } });
    l.push({ metin: 'Baştan başla', yazma: true, fn: basla });
    secenek(l);
  }

  /* ---------- Vakalarım'dan gönderilen vakalar ---------- */
  function gonderileniAl() {
    var ham = null;
    try { ham = sessionStorage.getItem(V.GONDERILEN_ANAHTAR); sessionStorage.removeItem(V.GONDERILEN_ANAHTAR); } catch (e) {}
    try { var l = JSON.parse(ham); return Array.isArray(l) ? l.filter(function (x) { return typeof x === 'string'; }) : []; } catch (e) { return []; }
  }
  window.addEventListener('odyobot:vakalar', function (e) {
    gonderileniAl();   // aynı gönderim ikinci kez işlenmesin
    var l = (e.detail || []).filter(function (x) { return typeof x === 'string'; });
    if (l.length) vakalarGeldi(l, false);
  });

  var ilk = gonderileniAl();   // sayfa yenilendiyse bekleyen gönderim
  $('b-yeniden').addEventListener('click', function () { basla(); });
  if (ilk.length) vakalarGeldi(ilk, false); else basla();
})();
