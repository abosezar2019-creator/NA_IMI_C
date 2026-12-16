// يقفل بيانات الحساب الحقيقية بكلمة السر (AES-GCM + PBKDF2) قبل نشرها مع التطبيق.
// الاستخدام: APP_PASS=... node app/seal.mjs <videos.json> > vault.json
// كلمة السر بتجي من متغيّر البيئة فقط (سر APP_PASS بـ GitHub)، وما بتنكتب بأي ملف.
import { webcrypto as c } from "node:crypto";
import { readFileSync } from "node:fs";

const pass = process.env.APP_PASS || "";
if (!/^[A-Za-z0-9]{6,}$/.test(pass)) { console.error("APP_PASS لازم يكون 6 أرقام أو أحرف إنكليزي أو أكتر"); process.exit(2); }
const plain = new TextEncoder().encode(JSON.stringify(JSON.parse(readFileSync(process.argv[2], "utf8"))));

// الملح ثابت حتى يضل المفتاح نفسه بين النسخ (والبصمة المفعّلة تضل شغّالة)؛ ما لازم يكون سري.
const salt = new TextEncoder().encode("na-imi-vault-v1");
const iter = 600000;
const base = await c.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveBits"]);
const bits = await c.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, base, 256);
const key = await c.subtle.importKey("raw", bits, "AES-GCM", false, ["encrypt"]);
const iv = c.getRandomValues(new Uint8Array(12));
const ct = new Uint8Array(await c.subtle.encrypt({ name: "AES-GCM", iv }, key, plain));
const b64 = u => Buffer.from(u).toString("base64");
process.stdout.write(JSON.stringify({ v: 1, kdf: "PBKDF2-SHA256", iter, salt: b64(salt), iv: b64(iv), ct: b64(ct) }));
