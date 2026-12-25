// Bilder im Testbetrieb: IndexedDB, weil localStorage dafür zu klein ist
const oeffne = () => new Promise((ja, nein) => {
  const r = indexedDB.open('einkauf-bilder-v1', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('bilder');
  r.onsuccess = () => ja(r.result);
  r.onerror = () => nein(r.error);
});
let db;
async function mach(modus, f) {
  const d = await (db ??= oeffne());
  return new Promise((ja, nein) => {
    const v = d.transaction('bilder', modus), r = f(v.objectStore('bilder'));
    v.oncomplete = () => ja(r.result);
    v.onerror = v.onabort = () => nein(v.error);
  });
}
export const lies = id => mach('readonly', s => s.get(id));
export const schreibe = (id, daten) => mach('readwrite', s => s.put(daten, id));
export const entferne = id => mach('readwrite', s => s.delete(id));
