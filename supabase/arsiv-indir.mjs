// Odyo-DETECT arşivini bilgisayara indirme betiği (Aşama 7, 2026-12-05).
// Kullanım (proje klasöründe, PowerShell):   node supabase/arsiv-indir.mjs
//   İsteğe bağlı: node supabase/arsiv-indir.mjs <çıktı klasörü>   (varsayılan: ham-gorseller/odyo-detect-arsiv, git dışı)
// Gizli anahtar (service_role ya da "secret" anahtar) HİÇBİR DOSYAYA YAZILMAZ: betik çalışınca ekranda göstermeden sorar
// (ya da SUPABASE_SERVICE_ROLE_KEY ortam değişkeninden okur). Anahtarı sohbete ya da depoya yapıştırma.
//
// Ne indirir (yalnızca okur; sunucuda hiçbir şeyi değiştirmez):
//   gorseller/<özet>.jpg  — arşivdeki odyogram görselleri (zaten inmiş olanlar yeniden indirilmez)
//   arsiv.json            — her kayıt: id, ay, kaynak (yapay-zeka / elle), model, onay sürümü, onaylı eşikler, yapay zekânın ilk okuması
//   esikler.csv           — her eşik ayrı satır (Excel'de açılır); yapay zekânın okuduğu değer yanında
//   OZET.txt              — kayıt sayısı ve modele göre okuma doğruluğu (tam / ±5 dB / eksik / fazla)
// Gizlilik (KVKK metnindeki söz): üye kodu (sahip) ve ekleme zamanı (eklenme) İNDİRİLMEZ. Arşivden silinmiş kayıtların
// görselleri bu klasörden de silinir; böylece kullanıcının "Arşivim"den sildiği kayıt bilgisayarda kalmaz.
import { mkdir, writeFile, readdir, unlink, access } from "node:fs/promises";
import { join, resolve } from "node:path";
import readline from "node:readline";

const SB_URL = (process.env.SUPABASE_URL || "https://qyfdfbkwxywovbuvmtsg.supabase.co").replace(/\/$/, "");
const CIKTI = resolve(process.argv[2] || "ham-gorseller/odyo-detect-arsiv");
const SAYFA = 1000, AYNI_ANDA = 4;

function gizliSor(soru) {   // yazılanı ekranda göstermeden okur
  return new Promise((tamam) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let sessiz = false;
    rl._writeToOutput = (s) => { if (!sessiz) rl.output.write(s); };
    rl.question(soru, (c) => { rl.close(); process.stdout.write("\n"); tamam(c.trim()); });
    sessiz = true;
  });
}
function basliklar(anahtar) {
  const b = { apikey: anahtar };
  if (anahtar.startsWith("eyJ")) b.Authorization = "Bearer " + anahtar;   // eski tür (JWT) anahtar; yeni "sb_secret_" yalnızca apikey ile
  return b;
}
async function var_(yol) { try { await access(yol); return true; } catch { return false; } }

function dogruluk(esikler, ham) {   // onaylı değer = doğru kabul edilir
  const h = new Map(), e = new Set();
  for (const n of ham || []) h.set(n.kulak + "|" + n.yol + "|" + n.frekans, n);
  let tam = 0, bes = 0, eksik = 0;
  for (const n of esikler || []) {
    const k = n.kulak + "|" + n.yol + "|" + n.frekans; e.add(k);
    const o = h.get(k);
    if (!o) { eksik++; continue; }
    const fark = Math.abs(o.db - n.db);
    if (fark === 0) tam++;
    if (fark <= 5) bes++;
  }
  let fazla = 0; for (const k of h.keys()) if (!e.has(k)) fazla++;
  return { nokta: (esikler || []).length, tam, bes, eksik, fazla };
}
const yuzde = (a, b) => (b ? (100 * a / b).toFixed(1).replace(".", ",") + " %" : "-");
const csvAlan = (x) => { const s = x == null ? "" : String(x); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

async function main() {
  const anahtar = process.env.SUPABASE_SERVICE_ROLE_KEY || await gizliSor("Supabase gizli anahtarını yapıştır (ekranda görünmez) ve Enter'a bas: ");
  if (!anahtar) { console.error("Anahtar girilmedi; çıkılıyor."); process.exit(1); }
  const B = basliklar(anahtar);

  // 1) Kayıtlar (sayfa sayfa). sahip ve eklenme bilerek seçilmiyor.
  const kayitlar = [];
  for (let bas = 0; ; bas += SAYFA) {
    const r = await fetch(SB_URL + "/rest/v1/arsiv?select=id,ay,gorsel,esikler,ham_okuma,model,onay_surumu&order=ay.asc,id.asc&limit=" + SAYFA + "&offset=" + bas, { headers: B });
    if (r.status === 401 || r.status === 403) { console.error("Anahtar kabul edilmedi (" + r.status + "). service_role / secret anahtarı doğru mu?"); process.exit(1); }
    if (!r.ok) { console.error("Kayıtlar okunamadı: " + r.status + " " + (await r.text()).slice(0, 200)); process.exit(1); }
    const parca = await r.json();
    kayitlar.push(...parca);
    if (parca.length < SAYFA) break;
  }
  console.log("Arşivde " + kayitlar.length + " kayıt var.");

  // 2) Görseller
  const klasor = join(CIKTI, "gorseller");
  await mkdir(klasor, { recursive: true });
  const gerekli = new Set(kayitlar.map((k) => String(k.gorsel)));
  let indi = 0, vardi = 0, hata = 0;
  const kuyruk = [...gerekli];
  async function isci() {
    for (let ad = kuyruk.shift(); ad; ad = kuyruk.shift()) {
      if (!/^[0-9a-f]{64}\.jpg$/.test(ad)) { hata++; console.warn("Beklenmeyen görsel adı atlandı: " + ad.slice(0, 80)); continue; }
      const yol = join(klasor, ad);
      if (await var_(yol)) { vardi++; continue; }
      try {
        const r = await fetch(SB_URL + "/storage/v1/object/arsiv/" + ad, { headers: B });
        if (!r.ok) {   // depo "bulunamadı"yı 400 + {error:"not_found"} olarak döndürür
          const govde = (await r.text()).slice(0, 300);
          throw new Error(/not_found|not found/i.test(govde) ? "kayıt var ama görsel depoda yok" : r.status + " " + govde);
        }
        await writeFile(yol, Buffer.from(await r.arrayBuffer()));
        indi++;
      } catch (e) {
        hata++;
        const k = kayitlar.find((x) => x.gorsel === ad);
        console.warn("Görsel inmedi: " + ad + " — " + e.message + (k ? " [kayıt id " + k.id + ", " + (k.model === "elle" ? "elle girilen" : "yapay zekâ") + ", " + k.ay + "]" : ""));
      }
    }
  }
  await Promise.all(Array.from({ length: AYNI_ANDA }, isci));
  // Arşivden silinmiş kayıtların görselleri burada da silinir.
  let silindi = 0;
  for (const ad of await readdir(klasor)) if (ad.endsWith(".jpg") && !gerekli.has(ad)) { await unlink(join(klasor, ad)); silindi++; }

  // 3) arsiv.json ve esikler.csv
  const liste = kayitlar.map((k) => ({
    id: k.id, ay: k.ay, gorsel: "gorseller/" + k.gorsel, kaynak: k.model === "elle" ? "elle" : "yapay-zeka",
    model: k.model, onay_surumu: k.onay_surumu, esikler: k.esikler, ham_okuma: k.ham_okuma,
  }));
  await writeFile(join(CIKTI, "arsiv.json"), JSON.stringify(liste, null, 1), "utf8");
  const satirlar = [["id", "ay", "kaynak", "model", "kulak", "yol", "frekans", "db", "maskeli", "yanit_yok", "yapay_zeka_db"].join(";")];
  for (const k of liste) {
    const h = new Map((k.ham_okuma || []).map((n) => [n.kulak + "|" + n.yol + "|" + n.frekans, n]));
    for (const n of k.esikler || []) {
      const o = h.get(n.kulak + "|" + n.yol + "|" + n.frekans);
      satirlar.push([k.id, k.ay, k.kaynak, k.model, n.kulak, n.yol, n.frekans, n.db, n.maskeli ? 1 : 0, n.yanitYok ? 1 : 0, o ? o.db : ""].map(csvAlan).join(";"));
    }
  }
  await writeFile(join(CIKTI, "esikler.csv"), "﻿" + satirlar.join("\r\n") + "\r\n", "utf8");   // BOM: Excel Türkçe harfleri doğru açsın

  // 4) Özet: modele göre doğruluk (elle girilenlerde yapay zekâ okuması yok)
  const modeller = new Map();
  for (const k of liste) {
    if (k.kaynak === "elle") continue;
    const d = dogruluk(k.esikler, k.ham_okuma), m = modeller.get(k.model) || { kayit: 0, nokta: 0, tam: 0, bes: 0, eksik: 0, fazla: 0 };
    m.kayit++; for (const a of ["nokta", "tam", "bes", "eksik", "fazla"]) m[a] += d[a];
    modeller.set(k.model, m);
  }
  const elle = liste.filter((k) => k.kaynak === "elle").length;
  const ozet = [
    "Odyo-DETECT arşivi — indirme: " + new Date().toLocaleString("tr-TR"),
    "Toplam kayıt: " + liste.length + " (yapay zekâ ile okunan " + (liste.length - elle) + ", elle girilen vakaya eklenen " + elle + ")",
    "Görseller: " + indi + " yeni indi, " + vardi + " zaten vardı, " + silindi + " arşivden silindiği için kaldırıldı" + (hata ? ", " + hata + " hata" : ""),
    "",
    "Okuma doğruluğu (onaylanan değerler doğru kabul edilir):",
  ];
  if (!modeller.size) ozet.push("  Yapay zekâ ile okunmuş kayıt yok.");
  for (const [ad, m] of modeller) ozet.push("  " + ad + ": " + m.kayit + " kayıt, " + m.nokta + " nokta — tam " + yuzde(m.tam, m.nokta) + ", ±5 dB " + yuzde(m.bes, m.nokta) +
    ", okunamayan (eksik) " + m.eksik + ", fazladan okunan " + m.fazla);
  ozet.push("", "Not: üye kodu ve ekleme zamanı indirilmez. Bu klasörü paylaşırken yine de görselleri kişisel bilgi açısından kontrol et.");
  await writeFile(join(CIKTI, "OZET.txt"), "﻿" + ozet.join("\r\n") + "\r\n", "utf8");
  console.log(ozet.join("\n"));
  console.log("\nKlasör: " + CIKTI);
}
main().catch((e) => { console.error("Beklenmeyen hata: " + (e && e.message)); process.exit(1); });
