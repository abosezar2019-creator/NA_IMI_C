// يقفل بيانات الحساب الحقيقية بكلمة السر (AES-GCM + PBKDF2) قبل نشرها مع التطبيق.
// الاستخدام: APP_PASS=... node app/seal.mjs <data.json> [مجلد-الصفحة] > vault.json
// كلمة السر بتجي من متغيّر البيئة فقط (سر APP_PASS بـ GitHub)، وما بتنكتب بأي ملف.
// مع مجلد الصفحة: كل فيديو بـ v/*.mp4 وغلافه v/*-p.jpg بيتشفّروا لـ v/*.bin بمفاتيح خاصة فيهم، والمفاتيح بتتخبّى جوّا القفل.
// التشفير ثابت لنفس الفيديو ونفس كلمة السر، فالفيديو يلي ما تغيّر ما بينرفع من جديد.
import { webcrypto as c, createHmac, createHash } from "node:crypto";
import { readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";

const pass = process.env.APP_PASS || "";
if (!/^[A-Za-z0-9]{6,}$/.test(pass)) { console.error("APP_PASS لازم يكون 6 أرقام أو أحرف إنكليزي أو أكتر"); process.exit(2); }
const data = JSON.parse(readFileSync(process.argv[2], "utf8")), site = process.argv[3];

// الملح ثابت حتى يضل المفتاح نفسه بين النسخ (والبصمة المفعّلة تضل شغّالة)؛ ما لازم يكون سري.
const salt = new TextEncoder().encode("na-imi-vault-v1");
const iter = 600000;
const base = await c.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveBits"]);
const bits = await c.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, base, 256);
const b64 = u => Buffer.from(u).toString("base64");

if (site) {
  const mac = (what, h) => createHmac("sha256", Buffer.from(bits)).update(`na-imi-video-${what}|${h}`).digest();
  const videos = data.accounts ? data.accounts.flatMap(a => a.videos || []) : data.videos;
  // كل ملف (فيديو أو غلاف) بيتشفّر بمفتاح خاص فيه، والمفتاح بيتخبّى جوّا القفل
  const seal = async (rel, tag) => {
    const f = `${site}/${rel}`, pt = readFileSync(f), h = createHash("sha256").update(pt).digest("hex");
    const k = mac(`${tag}key`, h), iv = mac(`${tag}iv`, h).subarray(0, 12), name = mac(`${tag}name`, h).toString("hex").slice(0, 20);
    const ck = await c.subtle.importKey("raw", k, "AES-GCM", false, ["encrypt"]);
    writeFileSync(`${site}/v/${name}.bin`, Buffer.from(await c.subtle.encrypt({ name: "AES-GCM", iv }, ck, pt)));
    rmSync(f);
    return { out: `v/${name}.bin`, k: b64(k), iv: b64(iv) };
  };
  for (const v of videos) {
    if (/^v\/[0-9a-f]+\.mp4$/.test(v.output || "") && existsSync(`${site}/${v.output}`)) {
      const s = await seal(v.output, "");
      Object.assign(v, { output: s.out, vk: s.k, vi: s.iv });
    }
    if (/^v\/[0-9a-f]+-p\.jpg$/.test(v.poster || "") && existsSync(`${site}/${v.poster}`)) {
      const s = await seal(v.poster, "poster-");
      Object.assign(v, { poster: s.out, pk: s.k, pi: s.iv });
    }
  }
}

const plain = new TextEncoder().encode(JSON.stringify(data));
const key = await c.subtle.importKey("raw", bits, "AES-GCM", false, ["encrypt"]);
const iv = c.getRandomValues(new Uint8Array(12));
const ct = new Uint8Array(await c.subtle.encrypt({ name: "AES-GCM", iv }, key, plain));
process.stdout.write(JSON.stringify({ v: 1, kdf: "PBKDF2-SHA256", iter, salt: b64(salt), iv: b64(iv), ct: b64(ct) }));
