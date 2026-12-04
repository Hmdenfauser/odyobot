// Odyo-DETECT kuralları (odyodetect-kural.js). Çalıştırma: node testler/odyodetect-test.js
// Karartma kararları her zaman denenir. Çerçeve bulma yalnızca örnek görseller bu bilgisayarda varsa denenir
// (ham-gorseller/ git dışı; Python + Pillow ile 1000 px'e küçültülür).
var K = require('../odyodetect-kural.js');
var gecen = 0, kalan = 0;
function bak(ad, kosul) { if (kosul) gecen++; else { kalan++; console.log('KALDI: ' + ad); } }
function k(metin, guven) { return K.kararmali({ metin: metin, guven: guven == null ? 90 : guven }).karart; }

// Karartılmalı
bak('TC kimlik', k('12345678901'));
bak('tarih noktalı', k('03.05.1986'));
bak('tarih eğik', k('3/5/86'));
bak('tarih ISO', k('1986-05-03'));
bak('telefon', k('05321234567'));
bak('protokol no', k('2026123'));
bak('doğum yılı', k('1986'));
bak('isim', k('Ahmet'));
bak('soyisim büyük harf', k('YILMAZ'));
bak('isim iki nokta ile', k('Ayşe:'));
bak('Hasta-3 gibi kod', k('Hasta-3'));
// Karartılmamalı
['125', '250', '500', '750', '1000', '1500', '2000', '3000', '4000', '6000', '8000', '0,125', '0.25', '1,5', '12'].forEach(function (s) { bak('frekans etiketi ' + s, !k(s)); });
['-10', '−10', '0', '10', '40', '65', '100', '120', '130'].forEach(function (s) { bak('dB etiketi ' + s, !k(s)); });
['Frekans', '(Hz)', 'dB', 'HL', 'Sağ', 'SOL', 'Right', 'Left', 'İŞİTME', 'DÜZEYİ', 'Rechts', 'Links', 'Hörverlust', 'ANSI', 'kHz'].forEach(function (s) { bak('terim ' + s, !k(s)); });
bak('tek harf X', !k('X'));
bak('iki harf OO', !k('OO'));
bak('düşük güvenli çöp', !k('XKX', 30));
bak('boş', !k(''));
bak('aynı girdi aynı sonuç', k('Mehmet') === k('Mehmet'));

// Çerçeve bulma (örnekler varsa)
var fs = require('fs'), path = require('path'), cp = require('child_process');
var ORNEK = path.join(__dirname, '..', 'ham-gorseller', 'odyogram-ornek', 'ai-deneme', 'gorsel');
var ORJ = path.join(__dirname, '..', 'ham-gorseller', 'odyogram-ornek');
function oku(dosya) {
  var py = 'import sys\nfrom PIL import Image\nim=Image.open(sys.argv[1]).convert("RGBA")\nW=1000;H=round(im.height*W/im.width)\nim=im.resize((W,H))\nsys.stdout.buffer.write(H.to_bytes(4,"little")+im.tobytes())';
  var b = cp.execFileSync('python', ['-c', py, dosya], { maxBuffer: 64 << 20 });
  return { w: 1000, h: b.readUInt32LE(0), data: b.subarray(4) };
}
var gazi = fs.existsSync(ORJ) ? fs.readdirSync(ORJ).filter(function (f) { return /\.(jpe?g|png)$/i.test(f); }) : [];
if (gazi.length) {
  var bulunan = 0;
  gazi.forEach(function (f) { var c = K.cerceveBul(oku(path.join(ORJ, f))); if (c && c.w > 0.4 && c.h > 0.2) bulunan++; });
  bak('Gazi formlarında çerçeve bulundu (' + bulunan + '/' + gazi.length + ')', bulunan === gazi.length);
  var yanlis = 0;
  ['w01', 'w02', 'w04', 'w05', 'w06', 'w08'].forEach(function (f) { var p = path.join(ORNEK, f + '.jpg'); if (fs.existsSync(p) && K.cerceveBul(oku(p))) yanlis++; });
  console.log('Bilgi: başka formlarda "buldum" deme sayısı ' + yanlis + '/6 (bulamazsa kullanıcı elle ayarlar).');
} else console.log('Bilgi: örnek görseller yok, çerçeve testi atlandı.');

console.log(gecen + '/' + (gecen + kalan) + ' geçti');
if (kalan) process.exit(1);
