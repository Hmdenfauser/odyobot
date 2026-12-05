// Odyo-DETECT Edge Function'daki değer düzenleme bloğu (supabase/functions/odyo-oku/index.ts, DUZEN BASI–SONU).
// Çalıştırma: node testler/odyooku-test.mjs   (Node 22.6+; TypeScript türleri kaldırılarak çalıştırılır)
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
const kaynak = fs.readFileSync(new URL('../supabase/functions/odyo-oku/index.ts', import.meta.url), 'utf8');
const blok = kaynak.slice(kaynak.indexOf('// --- DUZEN BASI ---'), kaynak.indexOf('// --- DUZEN SONU ---'));
const noktalariDuzenle = new Function(stripTypeScriptTypes(blok) + '\nreturn noktalariDuzenle;')();
let gecti = 0, kaldi = 0;
function esit(ad, a, b) { const ok = JSON.stringify(a) === JSON.stringify(b); ok ? gecti++ : (kaldi++, console.log('KALDI:', ad, JSON.stringify(a), '≠', JSON.stringify(b))); }
const n = (kulak, yol, frekans, db, maskeli = false, yanitYok = false) => ({ kulak, yol, frekans, db, maskeli, yanitYok });
esit('boş', noktalariDuzenle(undefined), []);
esit('dizi değil', noktalariDuzenle({ a: 1 }), []);
esit('normal', noktalariDuzenle([n('sag', 'hava', 1000, 30)]), [n('sag', 'hava', 1000, 30)]);
esit('5e yuvarla', noktalariDuzenle([n('sol', 'kemik', 2000, 33)]), [n('sol', 'kemik', 2000, 35)]);
esit('yakın frekans', noktalariDuzenle([n('sag', 'hava', 1020, 20)]), [n('sag', 'hava', 1000, 20)]);
esit('uzak frekans atılır', noktalariDuzenle([n('sag', 'hava', 1250, 20)]), []);
esit('ara frekans', noktalariDuzenle([n('sag', 'hava', 6000, 40)]), [n('sag', 'hava', 6000, 40)]);
esit('sınır dışı dB', noktalariDuzenle([n('sag', 'hava', 500, 125), n('sag', 'hava', 250, -15)]), []);
esit('-10 kalır', noktalariDuzenle([n('sag', 'hava', 250, -10)]), [n('sag', 'hava', 250, -10)]);
esit('yanlış kulak', noktalariDuzenle([n('R', 'hava', 500, 20)]), []);
esit('yanlış yol', noktalariDuzenle([n('sag', 'air', 500, 20)]), []);
esit('yinelenen: ilki kalır', noktalariDuzenle([n('sag', 'hava', 500, 20), n('sag', 'hava', 500, 40)]), [n('sag', 'hava', 500, 20)]);
esit('maskeli/NR yalnız true', noktalariDuzenle([{ kulak: 'sol', yol: 'hava', frekans: 4000, db: 90, maskeli: 'evet', yanitYok: true }]), [n('sol', 'hava', 4000, 90, false, true)]);
esit('metin sayı', noktalariDuzenle([{ kulak: 'sol', yol: 'hava', frekans: '8000', db: '55' }]), [n('sol', 'hava', 8000, 55)]);
esit('null öğe', noktalariDuzenle([null, 5, n('sag', 'kemik', 500, 10)]), [n('sag', 'kemik', 500, 10)]);
esit('en çok 200', noktalariDuzenle(Array.from({ length: 500 }, () => n('sag', 'hava', 500, 10))).length, 1);
console.log(`${gecti}/${gecti + kaldi} geçti`);
if (kaldi) process.exit(1);
