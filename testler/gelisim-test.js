// Çocukta işitsel gelişim (seslab/gelisim.js + seslab-veri.js → gelisim). Çalıştırma: node testler/gelisim-test.js
// Beklenenler: ders notu (Davranışsal Testler 3. hafta, Northern ve Downs 1991) lokalizasyon özeti; veri bütünlüğü.
var H = require('../seslab/gelisim.js');
global.window = {}; require('../seslab/seslab-veri.js'); var G = window.SESLAB_VERI.gelisim;
var gecen = 0, kalan = 0;
function bak(ad, k) { if (k) gecen++; else { kalan++; console.log('KALDI: ' + ad); } }
function yakin(a, b) { return Math.abs(a - b) < 1e-9; }

// Bakış yolu
var d = H.bakis('d', 'asagi', 1), i5 = H.bakis('i', 'asagi', 0.5), i1 = H.bakis('i', 'asagi', 1), y1 = H.bakis('y', 'yukari', 1), r1 = H.bakis('r', 'yan', 1);
bak('doğrudan: sonunda hedefte', yakin(d.x, H.HEDEF.asagi.x) && yakin(d.y, H.HEDEF.asagi.y));
bak('doğrudan: yolun ortasında hem yana hem aşağı', H.bakis('d', 'asagi', 0.5).y > 0 && H.bakis('d', 'asagi', 0.5).x > 0);
bak('dolaylı: yarıda yalnızca yana (aşağı 0)', yakin(i5.y, 0) && yakin(i5.x, H.HEDEF.asagi.x));
bak('dolaylı: sonunda hedefte', yakin(i1.y, H.HEDEF.asagi.y));
bak('yalnızca yana: yukarıya bakmaz', yakin(y1.y, 0) && y1.x > 0);
bak('refleks: hiç dönmez', yakin(r1.x, 0) && yakin(r1.y, 0));
bak('t sınır dışı güvenli', yakin(H.bakis('d', 'yan', 2).x, 1) && yakin(H.bakis('d', 'yan', -1).x, 0));

// Lokalizasyon tablosu (ders notu "Özetle")
var T = H.bulTablo(G.bulSatirlar);
function satir(yas) { return T.filter(function (r) { return r.yas === yas; })[0]; }
bak('7 satır', T.length === 7);
bak('0–4 ay: aramaz', satir('0–4 ay').yan === 'r');
bak('4–7 ay: yalnızca yana', satir('4–7 ay').yan === 'd' && satir('4–7 ay').asagi === 'y' && satir('4–7 ay').yukari === 'y');
bak('7–9 ay: yan doğrudan, aşağı dolaylı, yukarı yok', satir('7–9 ay').asagi === 'i' && satir('7–9 ay').yukari === 'y');
bak('9–13 ay: aşağı doğrudan', satir('9–13 ay').asagi === 'd' && satir('9–13 ay').yukari === 'y');
bak('13–16 ay: yukarı dolaylı', satir('13–16 ay').yukari === 'i');
bak('16–21 ay: her yön doğrudan', satir('16–21 ay').yukari === 'd');
bak('bozuk durum harfi → aramaz', H.bulTablo('x|q|d|d|')[0].yan === 'r');
bak('sıra: hiçbir yönde gerileme yok', T.every(function (r, i) {
  if (!i) return true; var s = { r: 0, y: 1, i: 2, d: 3 }, o = T[i - 1];
  return ['yan', 'asagi', 'yukari'].every(function (k) { return s[r[k]] >= s[o[k]]; });
}));

// dB aralıkları
bak('dB aralığı', JSON.stringify(H.dbAralik('80-90')) === '[80,90]' && H.dbAralik('esik') === 'esik' && H.dbAralik('') === null);
bak('refleks dB değerleri notla aynı', G.refleksler.filter(function (r) { return r.id === 'apr'; })[0].db === '105-115' && G.refleksler.filter(function (r) { return r.id === 'moro'; })[0].db === '80-90');

// Veri bütünlüğü
var SAHNE = ['karin', 'refleks', 'yan', 'asagi', 'dogru', 'yukari', 'cocuk'];
bak('9 evre, kimlikler tekil', G.evreler.length === 9 && new Set(G.evreler.map(function (e) { return e.id; })).size === 9);
bak('her evrenin sahnesi bilinen', G.evreler.every(function (e) { return SAHNE.indexOf(e.sahne) >= 0; }));
bak('her evrede yaş, ad, ipucu', G.evreler.every(function (e) { return e.yas && e.ad && e.ipucu; }));
bak('4 basamak sırası', G.basamaklar.map(function (b) { return b.id; }).join() === 'fark,ayirt,tanima,anlama');
bak('olgunlaşma satırları', H.satirlar(G.olgunlasma).length === 7);

console.log(gecen + ' geçti, ' + kalan + ' kaldı');
if (kalan) process.exit(1);
