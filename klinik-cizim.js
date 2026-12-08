/* Klinik cihazlar → temsilî çizimler (2026-12-09, proje sahibinin isteği).
   Kural: hiçbir üreticinin fotoğrafı, logosu ya da birebir tasarımı kopyalanmaz. Her çizim yalnızca cihaz TÜRÜNÜ anlatan özgün, sade bir vektör
   çizimdir (masaüstü odyometre, el tipi tarayıcı, VNG gözlüğü…); ekranlarda yazı/marka yok, yalnızca eğri ve dalga. Kartta "Temsilî çizim" notu yazar.
   Renkler CSS değişkenleri: gövde --kc-g, çizgi --kc-s, ekran --kc-e, ekran çizgisi --kc-ec, tür rengi --k1/--k2 (seslab.css). */
(function () {
  'use strict';
  // --- ortak parçalar (viewBox 0 0 240 150) ---
  function kulaklik(x, y) {   // üstten kafa bandı + iki kulaklık
    return '<path class="kz-k" d="M' + (x - 22) + ' ' + (y + 18) + 'c0-26 44-26 44 0"/>' +
      '<rect class="kz-v" x="' + (x - 29) + '" y="' + (y + 14) + '" width="13" height="22" rx="6"/>' +
      '<rect class="kz-v2" x="' + (x + 16) + '" y="' + (y + 14) + '" width="13" height="22" rx="6"/>';
  }
  function prob(x, y) {   // elde tutulan prob: sap + uç + kablo
    return '<rect class="kz-g" x="' + x + '" y="' + y + '" width="11" height="26" rx="5"/>' +
      '<path class="kz-d" d="M' + (x + 2) + ' ' + y + 'l3.5-9 3.5 9z"/><circle class="kz-v" cx="' + (x + 5.5) + '" cy="' + (y - 9) + '" r="3"/>';
  }
  function kablo(d) { return '<path class="kz-k" d="' + d + '"/>'; }
  function ekran(x, y, w, h, ic) { return '<rect class="kz-e" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="3"/>' + (ic || ''); }
  function timpan(x, y, w, h) {   // ekranda timpanogram (tepe)
    var m = x + w / 2;
    return '<path class="kz-ec" d="M' + (x + 4) + ' ' + (y + h - 5) + 'C' + (m - w * .2) + ' ' + (y + h - 5) + ' ' + (m - 6) + ' ' + (y + 5) + ' ' + m + ' ' + (y + 5) +
      'S' + (m + w * .2) + ' ' + (y + h - 5) + ' ' + (x + w - 4) + ' ' + (y + h - 5) + '"/>';
  }
  function dalga(x, y, w, n) {   // ABR benzeri dalga dizisi, n satır
    var s = '';
    for (var i = 0; i < n; i++) {
      var yy = y + i * 9, d = 'M' + x + ' ' + yy;
      for (var j = 1; j <= 8; j++) d += 'L' + (x + j * w / 8) + ' ' + (yy + (j % 2 ? -3 - (j === 5 ? 3 : 0) : 2));
      s += '<path class="kz-ec" d="' + d + '"/>';
    }
    return s;
  }
  function cubuk(x, y, h, n) {   // OAE/REM benzeri sütunlar
    var s = '';
    for (var i = 0; i < n; i++) { var hh = h * (.35 + .55 * Math.abs(Math.sin(i * 1.7 + 1))); s += '<rect class="kz-v2" x="' + (x + i * 7) + '" y="' + (y + h - hh) + '" width="4.5" height="' + hh + '" rx="1"/>'; }
    return s;
  }
  function dugmeler(x, y, n, ara) { var s = ''; for (var i = 0; i < n; i++) s += '<rect class="kz-d" x="' + (x + i * ara) + '" y="' + y + '" width="' + (ara - 4) + '" height="6" rx="2"/>'; return s; }
  function topuz(x, y, r) { return '<circle class="kz-g" cx="' + x + '" cy="' + y + '" r="' + r + '"/><circle class="kz-v" cx="' + x + '" cy="' + y + '" r="' + (r * .55) + '"/><path class="kz-k" d="M' + x + ' ' + (y - r * .55) + 'v-' + (r * .35) + '"/>'; }
  function dizustu(x, y, ic) {   // dizüstü bilgisayar
    return '<rect class="kz-g" x="' + x + '" y="' + y + '" width="86" height="56" rx="4"/>' + ekran(x + 5, y + 5, 76, 46, ic) +
      '<path class="kz-g" d="M' + (x - 8) + ' ' + (y + 58) + 'h102l-6 8h-90z"/>';
  }
  function elektrot(x, y) { return '<circle class="kz-g" cx="' + x + '" cy="' + y + '" r="5"/><circle class="kz-v" cx="' + x + '" cy="' + y + '" r="2"/>'; }
  function uclar(kx, ky, jx, jy, el) {   // cihazdan (kx,ky) ortak noktaya (jx,jy) gövde kablosu, oradan her elektroda ayrı uç
    var s = kablo('M' + kx + ' ' + ky + 'Q' + kx + ' ' + jy + ' ' + jx + ' ' + jy);
    el.forEach(function (e) { s += kablo('M' + jx + ' ' + jy + 'Q' + ((jx + e[0]) / 2) + ' ' + jy + ' ' + e[0] + ' ' + (e[1] + (e[1] < jy ? 5 : -5))) + elektrot(e[0], e[1]); });
    return s;
  }
  function zemin() { return '<ellipse class="kz-z" cx="120" cy="138" rx="104" ry="7"/>'; }

  var C = {};
  // --- odyometreler ---
  C.ac40 = zemin() +
    '<path class="kz-g" d="M22 128l12-58h120l12 58z"/>' + ekran(44, 78, 40, 18, '<path class="kz-ec" d="M48 88h8M60 88h6M70 84v8"/>') +
    topuz(108, 90, 11) + topuz(140, 90, 11) + dugmeler(42, 106, 8, 13) + dugmeler(42, 116, 8, 13) +
    kulaklik(200, 54) + kablo('M177.5 90c0 12-4 20-14 23');
  C.ad629 = zemin() +
    '<path class="kz-g" d="M18 128l8-46h140l8 46z"/>' + ekran(34, 88, 66, 26, '<path class="kz-ec" d="M38 94h58M38 102h58M38 110h58M46 94v16M60 94v16M74 94v16M88 94v16"/><circle class="kz-v" cx="54" cy="98" r="2"/><circle class="kz-v" cx="67" cy="102" r="2"/><circle class="kz-v" cx="80" cy="106" r="2"/>') +
    topuz(146, 100, 12) + dugmeler(108, 118, 5, 14) +
    kablo('M180 74c0 12 6 20 16 24') + kablo('M206 74c0 12-4 20-10 24') + kablo('M196 98c-4 8-12 12-25 12') +
    '<circle class="kz-v" cx="180" cy="68" r="6"/><circle class="kz-v2" cx="206" cy="68" r="6"/>';
  C.audiostar = zemin() +
    '<path class="kz-g" d="M12 128l10-50h158l10 50z"/>' + ekran(76, 86, 50, 22, timpan(76, 86, 50, 22).replace('kz-ec', 'kz-ec') ) +
    topuz(38, 98, 12) + topuz(164, 98, 12) + dugmeler(28, 118, 11, 14) +
    kulaklik(214, 26) + kablo('M191.5 62c6 14 6 30-5 44');
  // --- immitans ---
  C.at235 = zemin() +
    '<rect class="kz-g" x="40" y="62" width="104" height="70" rx="8"/>' + ekran(52, 72, 60, 34, timpan(52, 72, 60, 34)) +
    dugmeler(52, 116, 4, 16) + '<rect class="kz-d" x="122" y="72" width="14" height="40" rx="7"/>' +
    prob(178, 78) + kablo('M183 104c0 18-18 26-39 20');
  C.tympstar = zemin() +
    '<path class="kz-g" d="M18 130l6-68h140l6 68z"/>' + ekran(34, 70, 92, 44, timpan(34, 70, 92, 44) + '<path class="kz-s" d="M38 104h84"/>') +
    dugmeler(36, 120, 7, 13) + topuz(148, 90, 10) + '<rect class="kz-d" x="138" y="108" width="20" height="10" rx="5"/>' +
    prob(196, 76) + kablo('M201 102c0 20-18 28-32 26');
  C.titan = zemin() +
    '<path class="kz-g" d="M40 132l8-22h78l8 22z"/>' +
    '<rect class="kz-g" x="62" y="22" width="52" height="96" rx="12"/>' + ekran(70, 32, 36, 50, timpan(70, 32, 36, 25) + cubuk(73, 60, 18, 4)) +
    '<circle class="kz-v" cx="88" cy="98" r="8"/><rect class="kz-d" x="70" y="94" width="8" height="8" rx="2"/><rect class="kz-d" x="98" y="94" width="8" height="8" rx="2"/>' +
    prob(166, 74) + kablo('M171 100c0 18-20 24-44 18');
  // --- OAE ---
  C.otoport = zemin() +
    '<rect class="kz-g" x="70" y="34" width="54" height="94" rx="14"/>' + ekran(78, 44, 38, 40, cubuk(81, 50, 30, 5)) +
    '<rect class="kz-v" x="80" y="94" width="34" height="10" rx="5"/><rect class="kz-d" x="84" y="110" width="12" height="7" rx="3"/><rect class="kz-d" x="98" y="110" width="12" height="7" rx="3"/>' +
    prob(166, 72) + kablo('M171 98c0 22-26 30-47 22');
  // --- uyarılmış potansiyeller ---
  C.eclipse = zemin() +
    dizustu(26, 44, dalga(36, 56, 60, 4)) +
    '<rect class="kz-g" x="140" y="92" width="58" height="36" rx="6"/><circle class="kz-v" cx="154" cy="110" r="5"/>' + dugmeler(166, 106, 3, 9) +
    kablo('M140 110c-12 0-20-2-26-4') + uclar(190, 92, 206, 80, [[194, 58], [214, 52], [226, 68]]);
  C.navigator = zemin() +
    '<rect class="kz-g" x="22" y="30" width="96" height="66" rx="5"/>' + ekran(28, 36, 84, 54, dalga(36, 46, 66, 4)) + '<path class="kz-g" d="M60 96h20l4 14H56z"/><rect class="kz-g" x="44" y="110" width="52" height="6" rx="3"/>' +
    '<rect class="kz-g" x="136" y="76" width="46" height="56" rx="6"/><rect class="kz-v" x="144" y="84" width="30" height="6" rx="3"/>' + dugmeler(144, 98, 3, 10) +
    kablo('M118 84c10 0 14 4 18 10') + uclar(176, 76, 200, 62, [[190, 40], [212, 38], [222, 54]]) + '<circle class="kz-v2" cx="222" cy="86" r="6"/>' + kablo('M182 112c20 4 36-6 40-20');
  // --- yenidoğan taraması ---
  C.beraphone = zemin() +
    '<rect class="kz-g" x="30" y="56" width="64" height="76" rx="8"/>' + ekran(38, 64, 48, 30, '<path class="kz-ec" d="M52 80l6 6 12-12"/>') + dugmeler(38, 104, 3, 16) +
    '<path class="kz-g" d="M140 40c20-6 44 4 50 26l6 26c4 16-6 30-22 34l-12 3c-10 2-18-4-20-14l-12-50c-2-12 2-22 10-25z"/>' +
    '<circle class="kz-v" cx="166" cy="66" r="10"/>' + elektrot(150, 110) + elektrot(186, 104) + elektrot(170, 40) +
    kablo('M152 124c-14 10-38 10-58 2');
  C.algo = zemin() +
    '<rect class="kz-g" x="56" y="30" width="78" height="102" rx="12"/>' + ekran(64, 40, 62, 50, '<circle class="kz-v2" cx="95" cy="62" r="13"/><path class="kz-ec" d="M88 62l5 5 9-10"/><path class="kz-s" d="M72 84h46"/>') +
    '<circle class="kz-v" cx="95" cy="110" r="9"/>' +
    kablo('M134 70c22 0 28 12 34 28') + '<rect class="kz-v" x="160" y="96" width="22" height="16" rx="8"/>' + uclar(134, 96, 176, 70, [[190, 44], [208, 54], [212, 76]]);
  // --- vestibüler ---
  C.visualeyes = zemin() +
    dizustu(130, 52, '<path class="kz-ec" d="M140 78l8-8 4 12 8-14 4 10 8-6 6 4 8-8 4 6 6-4"/><path class="kz-s" d="M138 86h72"/>') +
    '<path class="kz-g" d="M18 72c0-14 12-22 46-22s46 8 46 22v14c0 10-8 14-18 14H36c-10 0-18-4-18-14z"/>' +
    '<rect class="kz-e" x="28" y="64" width="30" height="24" rx="10"/><rect class="kz-e" x="70" y="64" width="30" height="24" rx="10"/>' +
    '<circle class="kz-v" cx="43" cy="76" r="5"/><circle class="kz-v" cx="85" cy="76" r="5"/><path class="kz-k" d="M18 80c-6 0-8-14 2-22M110 80c6 0 8-14-2-22"/>' +
    kablo('M64 100c4 22 40 30 66 14');
  C.icsimpulse = zemin() +
    '<path class="kz-k kz-kalin" d="M40 76c0-30 30-46 80-46s80 16 80 46"/>' +
    '<path class="kz-g" d="M54 70h132c6 0 10 4 10 10v8c0 10-8 16-18 16h-28c-8 0-12-10-20-10s-12 10-20 10H62c-10 0-18-6-18-16v-8c0-6 4-10 10-10z"/>' +
    '<rect class="kz-e" x="60" y="76" width="40" height="18" rx="8"/><rect class="kz-e" x="140" y="76" width="40" height="18" rx="8"/>' +
    '<rect class="kz-v" x="186" y="58" width="22" height="18" rx="4"/><circle class="kz-e" cx="200" cy="67" r="5"/>';
  // --- uyumlama ---
  C.affinity = zemin() +
    dizustu(22, 46, '<path class="kz-ec" d="M32 86c10-2 18-14 30-18s20-4 30 8"/><path class="kz-s kz-kesik" d="M32 82c10-4 20-16 32-18s18 0 28 6"/><path class="kz-s" d="M32 92h60"/>') +
    '<rect class="kz-g" x="136" y="96" width="44" height="32" rx="6"/><circle class="kz-v" cx="148" cy="112" r="4"/>' + dugmeler(158, 108, 2, 9) +
    '<path class="kz-g" d="M200 50c-10 0-16 8-16 18 0 8 4 12 4 20s-2 10 2 14c6 6 14 2 16-6l4-24c2-12-2-22-10-22z"/>' +
    '<path class="kz-v2" d="M206 58c6 2 8 8 6 16l-2 10-8-2 2-12c0-6 0-10 2-12z"/>' +
    kablo('M180 108c10 0 14-8 12-18') + kablo('M136 112c-10 0-16-2-22-4');

  window.KC_CIZIM = function (id) {
    var ic = C[id]; if (!ic) return '';
    return '<svg class="kc-cizim-svg" viewBox="0 0 240 150" role="img" aria-hidden="true" focusable="false">' + ic + '</svg>';
  };
})();
