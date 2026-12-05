// OdyoBOT · Odyo-DETECT · Supabase Edge Function "odyo-oku" (Aşama 3, 2026-12-05)
// Temizlenmiş odyogram görselini alır, yapay zekâya okutur, yalnızca eşik değerlerini (JSON) döndürür.
// Görsel hiçbir yere kaydedilmez ve günlüğe yazılmaz; yalnızca istek süresince bellekte durur.
//
// Gizli bilgiler YALNIZCA Supabase → Edge Functions → Secrets'ta durur (koda/GitHub'a yazılmaz):
//   OPENAI_API_KEY             OpenAI anahtarı
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY   Supabase kendiliğinden verir
// Ayarlar (servis, model, sınırlar, aç/kapa) tablo public.ayar → 'okuma' satırında (bkz. supabase/sql-editor.sql).
// Servis değiştirmek: ayar.okuma.saglayici + model. Yeni servis ya da kendi modelin: aşağıdaki SAGLAYICILAR'a bir giriş.
//
// Akış: CORS → Firebase giriş belgesi (ID token) doğrulama → ayarlar → Firestore ayar/odyodetect (mod: herkes / yonetici / kapali)
//       → görsel denetimi (≤2 MB JPEG) → günlük hak (kota_al) → yapay zekâ → değerleri düzenle → yanıt.
//       Yapay zekâ hata verirse hak geri verilir (kota_iade).
// Arşiv (Aşama 7, 2026-12-05): { islem: "arsiv", gorsel, fis, esikler, onay } — kullanıcı Ayarlar'da katkıyı açtıysa,
//       vakayı kaydedince. "fis" okuma yanıtında verilen imzalı makbuzdur (görselin özeti + yapay zekânın ham okuması + model
//       + zaman); yalnızca gerçekten okunmuş görsel, 48 saat içinde ve bir kez arşivlenebilir. Görsel depoda arsiv/<özet>.jpg.
// Yedek (2026-12-05): arşiv kaydında sahip = üye kimliğinin SHA-256 özeti. Yalnızca sahibi görür/siler:
//       { islem: "arsivim" } → kendi kayıtları (görseller için 1 saatlik imzalı adres), { islem: "arsivSil", id },
//       { islem: "hesapSil", bagis: true|false } → hesap silinmeden önce: bağışta sahip/eklenme NULL (anonim araştırma
//       verisi, geri alınamaz), değilse kayıtlar ve görseller silinir. Bu üç işlem Odyo-DETECT kapalıyken de çalışır.
// Vaka yedeği (2026-12-05): vakaCek / vakaYaz {kayitlar} / vakaSilHepsi; tablo vaka_yedek, veri AES-GCM şifreli, araştırmaya girmez.
// Yayın: "Verify JWT" KAPALI olmalı (giriş Firebase ile; Supabase girişi kullanılmıyor). Bkz. config.toml.

import { createRemoteJWKSet, jwtVerify } from "npm:jose@5.9.6";

const FIREBASE_PROJE = "odyobot-c7a30";
// Firebase web anahtarı gizli değildir (firebase-config.js ile aynı, herkese açık tanımlayıcı)
const FIREBASE_WEB_ANAHTAR = "AIzaSyAKs-ivOXgbQtY9ee20x9m5peLzvOUKsmY";
const YONETICI_UID = "gkXwWVHUirZTWZd7gYwRUqXUCUv2"; // firebase-config.js ve firestore.rules ile aynı
const IZINLI_KOKENLER = ["https://odyobot.com", "https://www.odyobot.com", "http://127.0.0.1:8765", "http://localhost:8765"];
const EN_COK_GORSEL = 2 * 1024 * 1024; // 2 MB (çözülmüş)
const YAPAY_ZEKA_SURE = 90_000; // ms
const KATKI_SURUMU = "k2";        // uygulamadaki arşiv katkı metninin sürümü (metin değişirse ikisi birlikte artar)
const ELLE_GUNLUK = 20;           // elle girilen vakaların fotoğrafı: üye başına 24 saatte en çok bu kadar yeni arşiv kaydı
const FIS_SURE = 365 * 24 * 3600_000;   // makbuz geçerliliği (Vakalarım → Senkronize et sonradan da gönderebilsin)

const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

function cors(koken: string | null): Record<string, string> {
  const k = koken && IZINLI_KOKENLER.includes(koken) ? koken : IZINLI_KOKENLER[0];
  return {
    "Access-Control-Allow-Origin": k,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, content-type, x-client-info, apikey",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}
function yanit(govde: unknown, durum: number, koken: string | null) {
  return new Response(JSON.stringify(govde), { status: durum, headers: { ...cors(koken), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}
function hata(kod: string, durum: number, koken: string | null) { return yanit({ hata: kod }, durum, koken); }

function onaltilik(b: ArrayBuffer) { return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join(""); }
async function ozet(metin: string | Uint8Array) {
  return onaltilik(await crypto.subtle.digest("SHA-256", typeof metin === "string" ? new TextEncoder().encode(metin) : metin));
}
// İmzalı makbuz: base64url(JSON) + "." + HMAC-SHA256 (anahtar: service_role anahtarından türetilir, tarayıcı bilmez)
async function imzaAnahtari() {
  return crypto.subtle.importKey("raw", new TextEncoder().encode("odyo-fis:" + (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "")),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
function b64url(b: Uint8Array) { return btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
function b64urlCoz(t: string) { return Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)); }
async function fisYap(veri: unknown) {
  const g = new TextEncoder().encode(JSON.stringify(veri));
  const imza = new Uint8Array(await crypto.subtle.sign("HMAC", await imzaAnahtari(), g));
  return b64url(g) + "." + b64url(imza);
}
async function fisCoz(fis: string): Promise<Record<string, unknown> | null> {
  try {
    const [a, b] = fis.split(".");
    const g = b64urlCoz(a);
    if (!(await crypto.subtle.verify("HMAC", await imzaAnahtari(), b64urlCoz(b), g))) return null;
    return JSON.parse(new TextDecoder().decode(g));
  } catch { return null; }
}
function base64Bayt(t: string) { const s = atob(t); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }

// Supabase REST (service_role ile; tarayıcıdan bu tablolara erişim yok)
const SB_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SB_ANAHTAR = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
async function sb(yol: string, govde?: unknown) {
  const r = await fetch(SB_URL + "/rest/v1/" + yol, {
    method: govde === undefined ? "GET" : "POST",
    headers: { apikey: SB_ANAHTAR, Authorization: "Bearer " + SB_ANAHTAR, "Content-Type": "application/json" },
    body: govde === undefined ? undefined : JSON.stringify(govde),
  });
  const t = await r.text();
  if (!r.ok) throw new Error("SB:" + t.slice(0, 200));
  return t ? JSON.parse(t) : null;
}

// Firestore ayar/odyodetect { mod: herkes | yonetici | kapali, acik } — herkese açık okunur (yönetim paneli → Ayarlar).
// Eski kayıt yalnızca acik içerir: true = herkes, false = yonetici. Okunamazsa en kısıtlı güvenli hâl: yonetici.
async function firestoreMod(): Promise<"herkes" | "yonetici" | "kapali"> {
  try {
    const r = await fetch(`https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJE}/databases/(default)/documents/ayar/odyodetect`);
    if (!r.ok) return "yonetici";
    const j = await r.json();
    const m = j?.fields?.mod?.stringValue;
    if (m === "herkes" || m === "yonetici" || m === "kapali") return m;
    return j?.fields?.acik?.booleanValue === true ? "herkes" : "yonetici";
  } catch { return "yonetici"; }
}

// --- DUZEN BASI --- (testler/odyooku-test.mjs bu bloğu ayrıca dener; içinde dışarıya bağımlılık olmamalı)
const FREKANSLAR = [125, 250, 500, 750, 1000, 1500, 2000, 3000, 4000, 6000, 8000];
function noktalariDuzenle(ham: unknown) {
  const liste = Array.isArray(ham) ? ham : [];
  const sonuc: { kulak: string; yol: string; frekans: number; db: number; maskeli: boolean; yanitYok: boolean }[] = [];
  const gorulen = new Set<string>();
  for (const n of liste.slice(0, 200)) {
    if (!n || typeof n !== "object") continue;
    const o = n as Record<string, unknown>;
    const kulak = o.kulak === "sag" || o.kulak === "sol" ? o.kulak : null;
    const yol = o.yol === "hava" || o.yol === "kemik" ? o.yol : null;
    const f = Number(o.frekans), d = Number(o.db);
    if (!kulak || !yol || !Number.isFinite(f) || !Number.isFinite(d)) continue;
    // En yakın standart frekans (±%8 içinde), değilse at
    let frekans = 0;
    for (const s of FREKANSLAR) if (Math.abs(f - s) <= s * 0.08) frekans = s;
    if (!frekans) continue;
    const db = Math.round(d / 5) * 5;
    if (db < -10 || db > 120) continue;
    const anahtar = kulak + "|" + yol + "|" + frekans;
    if (gorulen.has(anahtar)) continue; // aynı yerde ikinci sembol: ilki kalır (kontrol ekranında düzeltilir)
    gorulen.add(anahtar);
    sonuc.push({ kulak, yol, frekans, db, maskeli: o.maskeli === true, yanitYok: o.yanitYok === true });
  }
  return sonuc;
}
// --- DUZEN SONU ---

// Yapay zekâ servisleri. Her biri: (görsel data URL, model, ayar) → ham nokta listesi. Yeni servis buraya eklenir.
const YONERGE = `This is a pure-tone audiogram image (hand-drawn or printed). Report ONLY the marked thresholds; no interpretation or diagnosis.
For every symbol give: kulak (sag = right, sol = left), yol (hava = air, kemik = bone), frekans in Hz, db (dB HL, multiple of 5), maskeli (true/false), yanitYok (no response, true/false).
Standard symbols: O right air, X left air, < right bone, > left bone, Δ right masked air, □ left masked air, [ right masked bone, ] left masked bone. A downward slanted arrow attached to a symbol = no response (threshold = level of the symbol).
If colour is used: red = right, blue = left. Without colour decide by symbol shape; if the form has two separate graphs, use their titles (R/L, Rechts/Links).
Bone symbols are drawn beside the frequency line: assign them to the nearest frequency. Include inter-octave frequencies (750, 1500, 3000, 6000) if plotted. Read the dB labels printed on the left of each graph.`;
const SEMA = { type: "object", additionalProperties: false, required: ["noktalar"], properties: { noktalar: { type: "array", items: {
  type: "object", additionalProperties: false, required: ["kulak", "yol", "frekans", "db", "maskeli", "yanitYok"],
  properties: { kulak: { type: "string", enum: ["sag", "sol"] }, yol: { type: "string", enum: ["hava", "kemik"] },
    frekans: { type: "integer" }, db: { type: "integer" }, maskeli: { type: "boolean" }, yanitYok: { type: "boolean" } } } } } };

type Saglayici = (gorsel: string, model: string, ayar: Record<string, unknown>, sinyal: AbortSignal) => Promise<unknown>;
const SAGLAYICILAR: Record<string, Saglayici> = {
  openai: async (gorsel, model, _ayar, sinyal) => {
    const anahtar = Deno.env.get("OPENAI_API_KEY");
    if (!anahtar) throw new Error("ANAHTAR_YOK");
    const r = await fetch("https://api.openai.com/v1/responses", {
      method: "POST", signal: sinyal,
      headers: { Authorization: "Bearer " + anahtar, "Content-Type": "application/json" },
      body: JSON.stringify({
        model, store: false,
        input: [{ role: "user", content: [{ type: "input_image", image_url: gorsel, detail: "high" }, { type: "input_text", text: YONERGE }] }],
        text: { format: { type: "json_schema", name: "odyogram", schema: SEMA, strict: true } },
      }),
    });
    if (!r.ok) throw new Error("OPENAI_" + r.status);
    const j = await r.json();
    const metin = j.output_text ?? (j.output ?? []).flatMap((o: { content?: { type: string; text?: string }[] }) => o.content ?? []).find((c: { type: string }) => c.type === "output_text")?.text;
    return JSON.parse(metin ?? "{}").noktalar;
  },
  // İleride kendi modelin: ayar.okuma = {"saglayici": "ozel", "model": "<ad>", "url": "https://..."}; anahtar secrets'ta OZEL_MODEL_ANAHTARI.
  ozel: async (gorsel, model, ayar, sinyal) => {
    const url = String(ayar.url ?? "");
    if (!url.startsWith("https://")) throw new Error("OZEL_URL_YOK");
    const r = await fetch(url, {
      method: "POST", signal: sinyal,
      headers: { Authorization: "Bearer " + (Deno.env.get("OZEL_MODEL_ANAHTARI") ?? ""), "Content-Type": "application/json" },
      body: JSON.stringify({ model, gorsel }),
    });
    if (!r.ok) throw new Error("OZEL_" + r.status);
    return (await r.json()).noktalar;
  },
};

Deno.serve(async (istek) => {
  const koken = istek.headers.get("Origin");
  if (istek.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(koken) });
  if (istek.method !== "POST") return hata("YONTEM", 405, koken);
  if (koken && !IZINLI_KOKENLER.includes(koken)) return hata("KOKEN", 403, koken);

  // 1) Giriş: Firebase ID token (imza, proje, süre)
  const belge = (istek.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  let uid = "", dogrulandi = false;
  try {
    const { payload } = await jwtVerify(belge, JWKS, { issuer: "https://securetoken.google.com/" + FIREBASE_PROJE, audience: FIREBASE_PROJE });
    uid = String(payload.sub ?? "");
    const saglayici = (payload.firebase as { sign_in_provider?: string } | undefined)?.sign_in_provider;
    dogrulandi = payload.email_verified === true || saglayici === "google.com";
  } catch { return hata("GIRIS", 401, koken); }
  if (!uid) return hata("GIRIS", 401, koken);
  const yonetici = uid === YONETICI_UID;
  const kim = await ozet(uid);

  // İstek gövdesi (görsel varsa ≤ 2 MB)
  const uzunluk = Number(istek.headers.get("Content-Length") ?? 0);
  if (uzunluk > EN_COK_GORSEL * 1.4 + 100_000) return hata("BUYUK", 413, koken);
  let govde: Record<string, unknown>;
  try { govde = (await istek.json()) ?? {}; } catch { return hata("ISTEK", 400, koken); }

  // Yedek işlemleri: yalnızca kendi kayıtları; doğrulama/aç-kapa gerekmez (silme ve erişim hakkı her zaman)
  if (govde.islem === "arsivim") return arsivim(kim, koken);
  if (govde.islem === "arsivSil") return arsivSil(kim, String(govde.id ?? ""), koken, String(govde.g ?? ""));
  if (govde.islem === "hesapSil") return hesapSil(kim, govde.bagis === true, koken);
  // Vaka yedeği (Vakalarım → "Vakalarımı hesabımla eşitle"): Odyo-DETECT aç/kapasından bağımsız
  if (govde.islem === "vakaCek") return vakaCek(kim, koken);
  if (govde.islem === "vakaYaz") return (dogrulandi || yonetici) ? vakaYaz(kim, govde.kayitlar, koken) : hata("DOGRULANMAMIS", 403, koken);
  if (govde.islem === "vakaSilHepsi") return vakaSilHepsi(kim, koken);

  if (!dogrulandi && !yonetici) return hata("DOGRULANMAMIS", 403, koken);

  // 2) Ayarlar
  let ayar: Record<string, unknown>;
  try {
    const satir = await sb("ayar?anahtar=eq.okuma&select=deger");
    ayar = satir?.[0]?.deger ?? {};
  } catch { return hata("SUNUCU", 500, koken); }
  if (ayar.acik === false) return hata("KAPALI", 503, koken);
  const mod = await firestoreMod();   // kapali: yönetici de okuyamaz; yonetici: yalnızca yönetici
  if (mod === "kapali" || (mod === "yonetici" && !yonetici)) return hata("KAPALI", 503, koken);
  // Yeni hesap bekleme süresi (ayar.yeniHesapSaat): hesabın oluşturulma zamanı Firebase'den sorulur
  const bekle = Number(ayar.yeniHesapSaat ?? 0);
  if (!yonetici && bekle > 0) {
    try {
      const r = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + FIREBASE_WEB_ANAHTAR, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: belge }) });
      const olusturma = Number((await r.json())?.users?.[0]?.createdAt ?? 0);
      if (!olusturma || Date.now() - olusturma < bekle * 3600_000) return hata("YENI_HESAP", 403, koken);
    } catch { return hata("SUNUCU", 500, koken); }
  }

  // 3) Görsel: { gorsel: "data:image/jpeg;base64,..." }, ≤ 2 MB, gerçekten JPEG
  const gorsel = String(govde.gorsel ?? "");
  const on = "data:image/jpeg;base64,";
  if (!gorsel.startsWith(on)) return hata("BICIM", 400, koken);
  let bayt: Uint8Array;
  try { bayt = Uint8Array.from(atob(gorsel.slice(on.length, on.length + 16)), (c) => c.charCodeAt(0)); } catch { return hata("BICIM", 400, koken); }
  if (bayt[0] !== 0xff || bayt[1] !== 0xd8 || bayt[2] !== 0xff) return hata("BICIM", 400, koken);
  if ((gorsel.length - on.length) * 0.75 > EN_COK_GORSEL) return hata("BUYUK", 413, koken);

  if (govde.islem === "arsiv") return arsivle(govde, gorsel.slice(on.length), kim, koken);

  // 4) Günlük hak
  const kisi = yonetici ? 1000 : Number(ayar.kisiGunluk ?? 3);
  const toplam = Number(ayar.toplamGunluk ?? 100);
  let kalan = 0;
  try { kalan = await sb("rpc/kota_al", { p_kim: kim, p_kisi: kisi, p_toplam: toplam }); }
  catch (e) {
    const m = String((e as Error).message);
    if (m.includes("KOTA_KISI")) return hata("KOTA_KISI", 429, koken);
    if (m.includes("KOTA_TOPLAM")) return hata("KOTA_TOPLAM", 429, koken);
    return hata("SUNUCU", 500, koken);
  }

  // 5) Yapay zekâ
  const saglayiciAd = String(ayar.saglayici ?? "openai"), model = String(ayar.model ?? "");
  const calistir = SAGLAYICILAR[saglayiciAd];
  const iptal = new AbortController(); const sayac = setTimeout(() => iptal.abort(), YAPAY_ZEKA_SURE);
  try {
    if (!calistir || !model) throw new Error("AYAR");
    const ham = await calistir(gorsel, model, ayar, iptal.signal);
    const noktalar = noktalariDuzenle(ham);
    const hamListe = Array.isArray(ham) ? ham.slice(0, 200) : [];
    const fis = await fisYap({ g: await ozet(base64Bayt(gorsel.slice(on.length))), h: hamListe, m: model, t: Date.now(), k: kim });
    return yanit({ noktalar, ham: hamListe, model, saglayici: saglayiciAd, kalan: yonetici ? null : kalan, fis }, 200, koken);
  } catch (e) {
    console.error("okuma hatası:", String((e as Error).message).slice(0, 120)); // görsel ya da kimlik yazılmaz
    try { await sb("rpc/kota_iade", { p_kim: kim }); } catch { /* yoksay */ }
    return hata(iptal.signal.aborted ? "ZAMAN" : "OKUMA", 502, koken);
  } finally { clearTimeout(sayac); }
});

// Arşive ekleme: makbuz doğrulanır, görsel özeti makbuzdakiyle aynı olmalı; görsel depoya, kayıt arsiv tablosuna.
// Aynı görsel ikinci kez gelirse depo "zaten var" der ve yeni kayıt açılmaz.
// kaynak "elle" (2026-12-05): elle girilmiş vakanın teyit fotoğrafı; okuma makbuzu yok, model "elle", günlük sınırlı.
async function arsivle(govde: Record<string, unknown>, b64: string, kim: string, koken: string | null) {
  if (govde.onay !== KATKI_SURUMU) return hata("ONAY", 400, koken);
  const elle = govde.kaynak === "elle";
  const veri = base64Bayt(b64);
  let g: string, ham: unknown[] = [], model: string;
  if (elle) {
    g = await ozet(veri); model = "elle";
  } else {
    const f = await fisCoz(String(govde.fis ?? ""));
    if (!f || typeof f.g !== "string" || typeof f.m !== "string" || typeof f.t !== "number") return hata("FIS", 403, koken);
    if (f.k !== kim) return hata("FIS", 403, koken);   // makbuz yalnızca okumayı yapan üyenin
    if (Date.now() - f.t > FIS_SURE) return hata("FIS_ESKI", 403, koken);
    if ((await ozet(veri)) !== f.g) return hata("FIS", 403, koken);
    g = f.g; model = f.m; ham = Array.isArray(f.h) ? f.h : [];
  }
  const esikler = noktalariDuzenle(govde.esikler);
  if (!esikler.length) return hata("ESIK", 400, koken);
  const ad = g + ".jpg";
  if (elle) {
    try {
      const once = new Date(Date.now() - 24 * 3600_000).toISOString();
      const son = await sb("arsiv?sahip=eq." + kim + "&model=eq.elle&eklenme=gte." + encodeURIComponent(once) + "&select=gorsel");
      if ((son ?? []).length >= ELLE_GUNLUK && !(son ?? []).some((x: { gorsel: string }) => x.gorsel === ad)) return hata("KOTA_KISI", 429, koken);
    } catch { return hata("SUNUCU", 500, koken); }
  }
  try {
    const r = await fetch(SB_URL + "/storage/v1/object/arsiv/" + ad, {
      method: "POST", body: veri,
      headers: { apikey: SB_ANAHTAR, Authorization: "Bearer " + SB_ANAHTAR, "Content-Type": "image/jpeg", "x-upsert": "false" },
    });
    if (!r.ok) {
      const t = await r.text();
      if (!(r.status === 409 || /Duplicate|already exists/i.test(t))) throw new Error("DEPO_" + r.status + " " + t.slice(0, 80));
    }
    // Aynı görselin kaydı zaten varsa yeni kayıt açılmaz (önceki denemede kayıt yazılamadıysa şimdi yazılır).
    // Kayıt bu üyeninse eşikleri güncellenir (vaka düzeltilip yeniden senkronize edilince). 2026-12-05: görsel depoda
    // yoksa (yukarıda yeniden yüklendi) da buraya gelinir; kayıt ikilenmez.
    const var_ = await sb("arsiv?gorsel=eq." + ad + "&select=id,sahip&limit=1");
    if (var_?.length) {
      if (var_[0].sahip !== kim) return yanit({ tamam: true, zaten: true }, 200, koken);
      const g = await sbIstek("/rest/v1/arsiv?id=eq." + var_[0].id + "&sahip=eq." + kim, "PATCH", { esikler }, { Prefer: "return=minimal" });
      if (!g.ok) throw new Error("GUNCELLE_" + g.status);
      return yanit({ tamam: true, guncellendi: true }, 200, koken);
    }
    const k = await fetch(SB_URL + "/rest/v1/arsiv", {
      method: "POST",
      headers: { apikey: SB_ANAHTAR, Authorization: "Bearer " + SB_ANAHTAR, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ gorsel: ad, esikler, ham_okuma: ham, model, onay_surumu: KATKI_SURUMU, sahip: kim }),
    });
    if (!k.ok) throw new Error("KAYIT_" + k.status + " " + (await k.text()).slice(0, 80));
    return yanit({ tamam: true }, 200, koken);
  } catch (e) {
    console.error("arşiv hatası:", String((e as Error).message).slice(0, 120));
    return hata("ARSIV", 502, koken);
  }
}

// ---- Yedek işlemleri (yalnızca sahibin kendi kayıtları) ----
function sbIstek(yol: string, yontem: string, govde?: unknown, ek: Record<string, string> = {}) {
  return fetch(SB_URL + yol, {
    method: yontem, body: govde === undefined ? undefined : JSON.stringify(govde),
    headers: { apikey: SB_ANAHTAR, Authorization: "Bearer " + SB_ANAHTAR, "Content-Type": "application/json", ...ek },
  });
}
async function gorselleriSil(adlar: string[]) {
  // 2026-12-05: aynı görsel başka bir arşiv kaydında da kullanılıyorsa dosya silinmez (o kayıt görselsiz kalmasın).
  adlar = [...new Set(adlar.filter((a) => /^[0-9a-f]{64}\.jpg$/.test(a)))];
  if (!adlar.length) return;
  const kalan = await sb("arsiv?gorsel=in.(" + adlar.join(",") + ")&select=gorsel");
  const kullanilan = new Set((kalan ?? []).map((k: { gorsel: string }) => k.gorsel));
  adlar = adlar.filter((a) => !kullanilan.has(a));
  if (!adlar.length) return;
  const r = await sbIstek("/storage/v1/object/arsiv", "DELETE", { prefixes: adlar });
  if (!r.ok) throw new Error("DEPO_SIL_" + r.status);
}
async function arsivim(kim: string, koken: string | null) {
  try {
    const kayitlar = await sb("arsiv?sahip=eq." + kim + "&select=id,ay,eklenme,esikler,model,gorsel&order=eklenme.desc&limit=200");
    const adlar = (kayitlar ?? []).map((k: { gorsel: string }) => k.gorsel);
    let adres: Record<string, string> = {};
    const eksik: Record<string, boolean> = {};   // kaydı olup dosyası depoda olmayan (uygulama görseli cihazdaysa yeniden yükler)
    if (adlar.length) {
      const r = await sbIstek("/storage/v1/object/sign/arsiv", "POST", { expiresIn: 3600, paths: adlar });
      if (r.ok) for (const x of await r.json()) {
        if (x.signedURL) adres[x.path] = SB_URL + "/storage/v1" + x.signedURL;
        else if (x.path && x.error) eksik[x.path] = true;   // ör. "Either the object does not exist…"
      }
    }
    return yanit({ kayitlar: (kayitlar ?? []).map((k: Record<string, unknown>) => ({
      id: k.id, ay: k.ay, eklenme: k.eklenme, esikler: k.esikler, model: k.model, g: String(k.gorsel).replace(/\.jpg$/, ""),
      gorsel: adres[String(k.gorsel)] ?? null, eksik: eksik[String(k.gorsel)] === true })) }, 200, koken);
  } catch (e) { console.error("arşivim hatası:", String((e as Error).message).slice(0, 120)); return hata("SUNUCU", 500, koken); }
}
// id ile (Arşivim) ya da g = görsel özeti ile (Vakalarım'da fotoğraf değiştirilince eskisi)
async function arsivSil(kim: string, id: string, koken: string | null, g = "") {
  const filtre = /^[0-9a-f-]{36}$/i.test(id) ? "id=eq." + id : /^[0-9a-f]{64}$/.test(g) ? "gorsel=eq." + g + ".jpg" : "";
  if (!filtre) return hata("ISTEK", 400, koken);
  try {
    const r = await sbIstek("/rest/v1/arsiv?" + filtre + "&sahip=eq." + kim, "DELETE", undefined, { Prefer: "return=representation" });
    if (!r.ok) throw new Error("SIL_" + r.status);
    const silinen = await r.json();
    if (!silinen.length) return hata("YOK", 404, koken);
    await gorselleriSil(silinen.map((k: { gorsel: string }) => k.gorsel));
    return yanit({ tamam: true }, 200, koken);
  } catch (e) { console.error("silme hatası:", String((e as Error).message).slice(0, 120)); return hata("SUNUCU", 500, koken); }
}
async function hesapSil(kim: string, bagis: boolean, koken: string | null) {
  try {
    const v = await sbIstek("/rest/v1/vaka_yedek?sahip=eq." + kim, "DELETE", undefined, { Prefer: "return=minimal" });   // vaka yedeği hiçbir zaman bağışlanmaz
    if (!v.ok) throw new Error("VAKA_SIL_" + v.status);
    if (bagis) {
      const r = await sbIstek("/rest/v1/arsiv?sahip=eq." + kim, "PATCH", { sahip: null, eklenme: null }, { Prefer: "return=minimal" });
      if (!r.ok) throw new Error("BAGIS_" + r.status);
      return yanit({ tamam: true, bagis: true }, 200, koken);
    }
    const r = await sbIstek("/rest/v1/arsiv?sahip=eq." + kim, "DELETE", undefined, { Prefer: "return=representation" });
    if (!r.ok) throw new Error("SIL_" + r.status);
    await gorselleriSil((await r.json()).map((k: { gorsel: string }) => k.gorsel));
    return yanit({ tamam: true, bagis: false }, 200, koken);
  } catch (e) { console.error("hesap silme hatası:", String((e as Error).message).slice(0, 120)); return hata("SUNUCU", 500, koken); }
}

// ---- Vaka yedeği (2026-12-05) ----
// Vaka JSON'u AES-GCM ile şifrelenir; anahtar service_role anahtarından türetilir (tabloda durmaz). Tarayıcı yalnızca
// kendi satırlarını çeker ve yazar. Son değişen kazanır: birleştirmeyi uygulama yapar, sunucu gelen hâli yazar.
const VAKA_EN_COK = 5000, VAKA_BOYUT = 64 * 1024, VAKA_PARTI = 200;
let vakaAnahtar: CryptoKey | null = null;
async function vakaAnahtari() {
  if (!vakaAnahtar) {
    const ham = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("odyo-vaka:" + (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "")));
    vakaAnahtar = await crypto.subtle.importKey("raw", ham, { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
  }
  return vakaAnahtar;
}
async function sifrele(metin: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const s = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await vakaAnahtari(), new TextEncoder().encode(metin)));
  return b64url(iv) + "." + b64url(s);
}
async function coz(t: string) {
  const [a, b] = t.split(".");
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64urlCoz(a) }, await vakaAnahtari(), b64urlCoz(b)));
}
async function vakaCek(kim: string, koken: string | null) {
  try {
    const satirlar = await sb("vaka_yedek?sahip=eq." + kim + "&select=vaka,guncelleme,silindi,veri&limit=" + VAKA_EN_COK);
    const kayitlar = [];
    for (const s of satirlar ?? []) {
      let veri = null;
      if (!s.silindi && s.veri) { try { veri = JSON.parse(await coz(s.veri)); } catch { continue; } }
      kayitlar.push({ id: s.vaka, guncelleme: Number(s.guncelleme), silindi: !!s.silindi, veri });
    }
    return yanit({ kayitlar }, 200, koken);
  } catch (e) { console.error("vaka çekme hatası:", String((e as Error).message).slice(0, 120)); return hata("SUNUCU", 500, koken); }
}
async function vakaYaz(kim: string, gelen: unknown, koken: string | null) {
  if (!Array.isArray(gelen) || gelen.length > VAKA_PARTI) return hata("ISTEK", 400, koken);
  const satirlar = [];
  for (const k of gelen) {
    const o = (k ?? {}) as Record<string, unknown>;
    const id = String(o.id ?? ""), g = Number(o.guncelleme);
    if (!/^[\w-]{1,64}$/.test(id) || !Number.isFinite(g) || g <= 0) return hata("ISTEK", 400, koken);
    if (o.silindi === true) { satirlar.push({ sahip: kim, vaka: id, guncelleme: Math.round(g), silindi: true, veri: null }); continue; }
    const metin = JSON.stringify(o.veri ?? null);
    if (!o.veri || typeof o.veri !== "object" || metin.length > VAKA_BOYUT) return hata("BUYUK", 413, koken);
    satirlar.push({ sahip: kim, vaka: id, guncelleme: Math.round(g), silindi: false, veri: await sifrele(metin) });
  }
  if (!satirlar.length) return yanit({ tamam: true }, 200, koken);
  try {
    const var_ = await sb("vaka_yedek?sahip=eq." + kim + "&select=vaka&limit=" + (VAKA_EN_COK + 1));
    const olan = new Set((var_ ?? []).map((x: { vaka: string }) => x.vaka));
    const yeni = satirlar.filter((x) => !olan.has(x.vaka)).length;
    if (olan.size + yeni > VAKA_EN_COK) return hata("KOTA_KISI", 429, koken);
    const r = await sbIstek("/rest/v1/vaka_yedek?on_conflict=sahip,vaka", "POST", satirlar, { Prefer: "resolution=merge-duplicates,return=minimal" });
    if (!r.ok) throw new Error("VAKA_YAZ_" + r.status + " " + (await r.text()).slice(0, 80));
    return yanit({ tamam: true, yazilan: satirlar.length }, 200, koken);
  } catch (e) { console.error("vaka yazma hatası:", String((e as Error).message).slice(0, 120)); return hata("SUNUCU", 500, koken); }
}
async function vakaSilHepsi(kim: string, koken: string | null) {
  try {
    const r = await sbIstek("/rest/v1/vaka_yedek?sahip=eq." + kim, "DELETE", undefined, { Prefer: "return=minimal" });
    if (!r.ok) throw new Error("VAKA_SIL_" + r.status);
    return yanit({ tamam: true }, 200, koken);
  } catch (e) { console.error("vaka silme hatası:", String((e as Error).message).slice(0, 120)); return hata("SUNUCU", 500, koken); }
}
