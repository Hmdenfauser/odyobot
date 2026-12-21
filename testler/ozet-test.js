const assert = require('node:assert/strict');
const H = require('../odyo-hesap');
const A = require('../alistirma/alistirma-hesap');
function yol(db) {
  return Object.fromEntries([500,1000,2000,4000].map(f => [f,{db}]));
}
const hava = yol(10);
hava[8000] = {db:80};
let r = H.degerlendir({hava},4);
assert.equal(r.hava.deger,10);
assert.match(H.kisaOzet(r),/8000 Hz/);
assert.match(r.uyarilar[0],/80 dB/);
hava[4000] = {db:30,nr:true};
r = H.degerlendir({hava},4);
assert.equal(r.tip.kod,'belirsiz');
assert.match(H.kisaOzet(r),/NR/);
assert.match(H.kisaOzet(H.degerlendir({hava},3)),/NR/);
r = H.degerlendir({hava:yol(45),kemik:yol(60)},4);
assert.equal(r.tip.kod,'belirsiz');
assert.equal(r.tip.abg,-15);
assert.match(r.uyarilar[0],/maskelemeyi/);
assert.equal(H.degerlendir({hava:yol(45),kemik:yol(45)},4).tip.kod,'sensorinoral');
assert.equal(H.timpanTipi({basinc:0,kompliyans:.37}).kod,'A');
assert.equal(A.srtUyum(40,30).uyumlu,false);
console.log('Vaka özeti ve sınır kontrolleri geçti');
