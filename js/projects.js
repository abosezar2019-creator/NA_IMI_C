// مشاريع المونتاج بتنحفظ على هالجهاز بس (IndexedDB): المشروع نفسه، وملفات تصويرك. ولا شي بينرفع لأي مكان.
let DB = null;
const db = () => DB ||= new Promise((res, rej) => {
  const r = indexedDB.open("naimi-edit", 1);
  r.onupgradeneeded = () => { const d = r.result; if (!d.objectStoreNames.contains("p")) d.createObjectStore("p", { keyPath: "id" }); if (!d.objectStoreNames.contains("m")) d.createObjectStore("m"); };
  r.onsuccess = () => res(r.result); r.onerror = () => { DB = null; rej(r.error); };
});
async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((res, rej) => { const t = d.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => res(q?.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
}
// بلا روابط الملفات المؤقتة (blob:) لأنها بتنتهي لما يتسكّر التطبيق
const clean = P => ({ ...P, clips: (P.clips || []).map(c => c.media ? { ...c, src: "" } : c) });
export const listP = () => tx("p", "readonly", s => s.getAll()).then(a => (a || []).sort((x, y) => (y.at || 0) - (x.at || 0))).catch(() => []);
export const getP = id => tx("p", "readonly", s => s.get(id));
export const putP = P => tx("p", "readwrite", s => s.put(clean(P)));
export const putM = (id, blob) => { navigator.storage?.persist?.().catch(() => {}); return tx("m", "readwrite", s => s.put(blob, id)); };
export const getM = id => tx("m", "readonly", s => s.get(id));
export async function delP(id) {
  await tx("p", "readwrite", s => s.delete(id)); await gc();
}
// بيمسح ملفات التصوير يلي ما عاد في مشروع بيستعملها
export async function gc() {
  try {
    const [ps, keys] = await Promise.all([listP(), tx("m", "readonly", s => s.getAllKeys())]);
    const used = new Set(ps.flatMap(p => (p.clips || []).map(c => c.media).filter(Boolean)));
    for (const k of keys || []) if (!used.has(k)) await tx("m", "readwrite", s => s.delete(k));
  } catch {}
}
