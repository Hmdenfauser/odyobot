const assert = require('node:assert/strict');
const {karsilastir} = require('../odyo-hesap');
const a = {250:{db:0},500:{db:30},750:{db:35},1000:{db:40,nr:true},2000:{db:20},4000:{db:30}};
const b = {250:{db:-5},500:{db:30},1000:{db:50},2000:{db:60,nr:true},4000:{db:45,maskeli:true}};
const f = [250,500,750,1000,2000,4000];
assert.deepEqual(karsilastir(a,b,f).map(r=>r.fark),[-5,0,null,null,null,15]);
assert.deepEqual(karsilastir(b,a,f).map(r=>r.fark),[5,0,null,null,null,-15]);
assert.deepEqual(karsilastir({},{},f),[]);
console.log('Karşılaştırma kontrolleri geçti');
