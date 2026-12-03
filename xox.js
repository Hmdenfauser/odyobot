/* Mola: XOX (#xox, 2026-12-03). Ana sayfadaki "Mola" kartından açılır.
   - X sol kulak (mavi, --left), O sağ kulak (kırmızı, --right): odyogram sembolleri.
   - OdyoBOT'a karşı: oyuncu X, OdyoBOT O. Kolay = rastgele; Orta = kazanabiliyorsa kazanır, gerekirse engeller, yoksa rastgele;
     Zor = minimax (hiç kaybetmez). İki kişi: aynı telefonda sırayla.
   - Her elde başlayan değişir. Skor yalnızca bu cihazda: localStorage 'odybot:xox' (kişisel veri yok).
   - Yazılar uygulama.html #xox-metinler (yönetici düzenler). */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  if (!$('xox')) return;
  var DEPO = 'odybot:xox';
  var CIZGILER = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  function M(ad) { var el = document.querySelector('#xox-metinler [data-m="' + ad + '"]'); return el ? el.textContent.trim() : ad; }

  var ayar = { mod: 'bot', zor: 'orta', skor: { bot: [0, 0, 0], iki: [0, 0, 0] }, basla: 'X' };   // skor: [berabere, X, O]
  try { var o = JSON.parse(localStorage.getItem(DEPO) || 'null'); if (o && typeof o === 'object') { ['mod', 'zor', 'basla'].forEach(function (k) { if (typeof o[k] === 'string') ayar[k] = o[k]; }); if (o.skor) ['bot', 'iki'].forEach(function (k) { if (Array.isArray(o.skor[k]) && o.skor[k].length === 3) ayar.skor[k] = o.skor[k].map(function (x) { return +x || 0; }); }); } } catch (e) {}
  if (['bot', 'iki'].indexOf(ayar.mod) < 0) ayar.mod = 'bot';
  if (['kolay', 'orta', 'zor'].indexOf(ayar.zor) < 0) ayar.zor = 'orta';
  if (ayar.basla !== 'O') ayar.basla = 'X';
  function kaydet() { try { localStorage.setItem(DEPO, JSON.stringify(ayar)); } catch (e) {} }

  var tahta = [], sira = 'X', bitti = false, kazananCizgi = null, botZaman = null;

  /* ---------- kurallar ---------- */
  function kazanan(t) {
    for (var i = 0; i < CIZGILER.length; i++) { var c = CIZGILER[i]; if (t[c[0]] && t[c[0]] === t[c[1]] && t[c[0]] === t[c[2]]) return { s: t[c[0]], c: c }; }
    return t.every(Boolean) ? { s: '-', c: null } : null;
  }
  function boslar(t) { var l = []; t.forEach(function (v, i) { if (!v) l.push(i); }); return l; }
  function rastgele(l) { return l[Math.floor(Math.random() * l.length)]; }
  function tamamlayan(t, s) {   // s'nin bir hamlede kazandığı kare
    var b = boslar(t);
    for (var i = 0; i < b.length; i++) { var k = t.slice(); k[b[i]] = s; var w = kazanan(k); if (w && w.s === s) return b[i]; }
    return -1;
  }
  function minimax(t, s, derinlik) {
    var w = kazanan(t);
    if (w) return { p: w.s === 'O' ? 10 - derinlik : w.s === 'X' ? derinlik - 10 : 0 };
    var en = { p: s === 'O' ? -99 : 99, i: -1 };
    boslar(t).forEach(function (i) {
      t[i] = s; var r = minimax(t, s === 'O' ? 'X' : 'O', derinlik + 1); t[i] = '';
      if (s === 'O' ? r.p > en.p : r.p < en.p) en = { p: r.p, i: i };
    });
    return en;
  }
  function botHamle(t) {
    var b = boslar(t);
    if (ayar.zor === 'kolay') { var k = tamamlayan(t, 'O'); return k >= 0 && Math.random() < 0.3 ? k : rastgele(b); }
    if (ayar.zor === 'orta') {
      var w = tamamlayan(t, 'O'); if (w >= 0) return w;
      var e = tamamlayan(t, 'X'); if (e >= 0 && Math.random() < 0.85) return e;
      return t[4] ? rastgele(b) : (Math.random() < 0.5 ? 4 : rastgele(b));
    }
    if (b.length === 9) return rastgele([0, 2, 4, 6, 8]);   // açılışta biraz çeşitlilik (hepsi kaybetmeyen hamle)
    return minimax(t.slice(), 'O', 0).i;
  }

  /* ---------- ekran ---------- */
  var hucreler = [];
  (function kur() {
    var kok = $('xox-tahta');
    for (var i = 0; i < 9; i++) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'xox-h'; b.setAttribute('data-i', i); b.setAttribute('role', 'gridcell');
      b.addEventListener('click', function () { oyna(+this.getAttribute('data-i'), false); });
      kok.appendChild(b); hucreler.push(b);
    }
  })();
  function ad(s) { return ayar.mod === 'bot' ? (s === 'X' ? M('sen') : M('bot')) : (s === 'X' ? M('oyuncuX') : M('oyuncuO')); }
  function ciz() {
    $('xox-mod-bot').setAttribute('aria-pressed', ayar.mod === 'bot' ? 'true' : 'false');
    $('xox-mod-iki').setAttribute('aria-pressed', ayar.mod === 'iki' ? 'true' : 'false');
    $('xox-zorluk').hidden = ayar.mod !== 'bot';
    document.querySelectorAll('#xox-zorluk [data-zor]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-zor') === ayar.zor ? 'true' : 'false'); });
    var sk = ayar.skor[ayar.mod];
    $('xox-ad1').textContent = ad('X'); $('xox-ad2').textContent = ad('O');
    $('xox-s0').textContent = sk[0]; $('xox-s1').textContent = sk[1]; $('xox-s2').textContent = sk[2];
    $('xox-o1').classList.toggle('sirada', !bitti && sira === 'X');
    $('xox-o2').classList.toggle('sirada', !bitti && sira === 'O');
    hucreler.forEach(function (b, i) {
      var v = tahta[i];
      b.className = 'xox-h' + (v ? ' dolu xox-' + v.toLowerCase() : '') + (kazananCizgi && kazananCizgi.indexOf(i) >= 0 ? ' kazanan' : '');
      b.disabled = !!v || bitti || (ayar.mod === 'bot' && sira === 'O');
      b.setAttribute('aria-label', M('hucre').replace('{s}', Math.floor(i / 3) + 1).replace('{u}', i % 3 + 1) + ': ' + (v || M('bos')));
    });
    var w = bitti ? kazanan(tahta) : null, d;
    if (w) d = w.s === '-' ? M('berabere') : ayar.mod === 'bot' ? (w.s === 'X' ? M('kazandin') : M('botKazandi')) : M('kazandi').replace('{ad}', ad(w.s));
    else d = ayar.mod === 'bot' ? (sira === 'X' ? M('siraSende') : M('botDusunuyor')) : M('sira').replace('{ad}', ad(sira));
    $('xox-durum').textContent = d;
    $('xox-durum').className = 'xox-durum' + (w ? (w.s === '-' ? ' bitti' : ' bitti xox-k-' + w.s.toLowerCase()) : '');
  }
  function yeniEl(baslayan) {
    clearTimeout(botZaman);
    tahta = ['', '', '', '', '', '', '', '', '']; bitti = false; kazananCizgi = null;
    sira = baslayan || ayar.basla;
    ciz();
    if (ayar.mod === 'bot' && sira === 'O') botSirasi();
  }
  function botSirasi() {
    clearTimeout(botZaman);
    botZaman = setTimeout(function () { if (!bitti && sira === 'O') oyna(botHamle(tahta), true); }, 550);
  }
  function oyna(i, botMu) {
    if (bitti || tahta[i] || i < 0) return;
    if (ayar.mod === 'bot' && sira === 'O' && !botMu) return;
    tahta[i] = sira;
    var w = kazanan(tahta);
    if (w) {
      bitti = true; kazananCizgi = w.c;
      var sk = ayar.skor[ayar.mod]; sk[w.s === '-' ? 0 : w.s === 'X' ? 1 : 2]++;
      ayar.basla = ayar.basla === 'X' ? 'O' : 'X'; kaydet();   // sonraki elde öbürü başlar
      ciz(); return;
    }
    sira = sira === 'X' ? 'O' : 'X';
    ciz();
    if (ayar.mod === 'bot' && sira === 'O') botSirasi();
  }

  $('xox-mod-bot').addEventListener('click', function () { if (ayar.mod !== 'bot') { ayar.mod = 'bot'; kaydet(); yeniEl(); } });
  $('xox-mod-iki').addEventListener('click', function () { if (ayar.mod !== 'iki') { ayar.mod = 'iki'; kaydet(); yeniEl(); } });
  document.querySelectorAll('#xox-zorluk [data-zor]').forEach(function (b) {
    b.addEventListener('click', function () { var z = b.getAttribute('data-zor'); if (z !== ayar.zor) { ayar.zor = z; kaydet(); yeniEl(); } });
  });
  $('xox-yeni').addEventListener('click', function () { yeniEl(); });
  $('xox-sifirla').addEventListener('click', function () { ayar.skor[ayar.mod] = [0, 0, 0]; kaydet(); ciz(); });
  $('xox-geri').addEventListener('click', function () { if (history.length > 1) history.back(); else location.hash = '#anasayfa'; });
  window.addEventListener('odyo:metinler', ciz);
  window.addEventListener('hashchange', function () { if (location.hash !== '#xox') clearTimeout(botZaman); else if (!bitti && ayar.mod === 'bot' && sira === 'O') botSirasi(); });
  yeniEl();

  window.OdyoXOX = { kazanan: kazanan, minimax: minimax, botHamle: botHamle };   // test için
})();
