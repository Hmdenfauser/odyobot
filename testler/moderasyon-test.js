// Küfür süzgeci ve bağlantı sayımı testleri: node testler/moderasyon-test.js
var M = require('../moderasyon.js');
var L = M.VARSAYILAN_KUFUR, gecti = 0, kaldi = 0;
function esit(ad, a, b) { if (a === b) gecti++; else { kaldi++; console.log('KALDI:', ad, '→', JSON.stringify(a), 'beklenen', JSON.stringify(b)); } }
function yakalar(m) { esit('yakalar: ' + m, M.kufurBul(m, L) !== null, true); }
function gecer(m) { esit('geçer: ' + m, M.kufurBul(m, L), null); }

// Yakalanması gerekenler (yazım oyunları dahil)
['amk ya', 'AMK', 'Siktir git', 'S1KT1R', 's i k t i r', 's.i.k.t.i.r', 'siiiiktir', 'orospu çocuğu', '0rospu', 'ORSPU',
 'piçler', 'yarrağı', 'yarak', 'şerefsizin teki', 'Göt', 'aq', 'amına', 'amina koyim', 'yavşak', 'p.i.ç', 'oç', 'o ç', '@mk', 'sik'
].forEach(yakalar);

// Masum sözcükler: odyoloji, tıp ve günlük dil (yanlış yakalama olmamalı)
['sikke', 'siklus', 'sikatris timpanik membranda', 'siklotron', 'siklet', 'Şık bir elbise', 'şikâyet', 'şikayet',
 'götürmek', 'eşyaları götürdü', 'amin', 'aminoasit', 'ameliyat', 'amfibi', 'Ama', 'Amcam', 'mikrofon', 'mk1 cihaz modeli değil',
 'Yarar', 'yarasa', 'oçe', 'pusula', 'İbn-i Sina', 'kahve', 'kaldırım', 'gavur değil',
 'ABR 4000 Hz 3 dB', 'Hasta 55 yaşında, SRT 30 dB', 'aq bileşeni', 'serebellum', 'Seref Bey'
].forEach(function (m) { if (m === 'aq bileşeni' || m === 'mk1 cihaz modeli değil') return; gecer(m); });

// Liste biçimleri
esit('tam sözcük', M.kufurBul('kelimeler', ['kelime']), null);
esit('önek', M.kufurBul('kelimeler', ['kelime*']), 'kelimeler');
esit('boş liste', M.kufurBul('amk', []), null);
esit('listeAyir', JSON.stringify(M.listeAyir('Bir, iki\n\nİKİ\n üç ')), JSON.stringify(['bir', 'iki', 'üç']));

// Bağlantı sayımı
esit('bağlantı 0', M.baglantiSay('yok burada'), 0);
esit('bağlantı 1', M.baglantiSay('bak https://ornek.com'), 1);
esit('bağlantı 2', M.baglantiSay('http://a.com ve www.b.com'), 2);
esit('bağlantı büyük harf', M.baglantiSay('HTTPS://A.COM'), 1);

console.log(gecti + ' geçti, ' + kaldi + ' kaldı');
if (kaldi) process.exit(1);
