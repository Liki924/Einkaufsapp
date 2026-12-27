// Ende-zu-Ende-Verschlüsselung mit dem, was der Browser mitbringt (WebCrypto).
// Jeder Haushalt hat einen Schlüssel. Firebase bekommt ihn nur verschlossen mit dem Passwort eines Kontos.
const ein = new TextEncoder(), aus = new TextDecoder(), K = crypto.subtle;
const RUNDEN = 600000; // bremst das Durchprobieren von Passwörtern
const ZEICHEN = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // ohne I, L, O, U: beim Abschreiben nicht zu verwechseln

const alsText = b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const alsBytes = s => Uint8Array.from(atob(s), z => z.charCodeAt(0));
export function alsCode(bytes) {
  let s = '', zahl = 0, bits = 0;
  for (const b of bytes) {
    zahl = (zahl << 8 | b) & 0xffff; bits += 8;
    while (bits >= 5) { bits -= 5; s += ZEICHEN[zahl >> bits & 31]; }
  }
  return bits ? s + ZEICHEN[zahl << 5 - bits & 31] : s;
}
export function ausCode(s) {
  const b = [];
  let zahl = 0, bits = 0;
  for (const z of s) {
    zahl = (zahl << 5 | ZEICHEN.indexOf(z)) & 0xffff; bits += 5;
    if (bits >= 8) { bits -= 8; b.push(zahl >> bits & 255); }
  }
  return new Uint8Array(b);
}
const saubere = s => s.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');

export const zufall = n => crypto.getRandomValues(new Uint8Array(n));
export const neuerSchluessel = () => zufall(16);

// Aus den 16 zufälligen Bytes entstehen getrennte Schlüssel für Inhalte und Namen
export async function schluessel(roh) {
  const basis = await K.importKey('raw', roh, 'HKDF', false, ['deriveKey', 'deriveBits']);
  const art = info => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: ein.encode('einkaufsliste/' + info) });
  const [inhalt, namen, kennung] = await Promise.all([
    K.deriveKey(art('inhalt'), basis, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']),
    K.deriveKey(art('namen'), basis, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign']),
    K.deriveBits(art('kennung'), basis, 64)
  ]);
  // kennung: daran erkennt man den richtigen Schlüssel, ohne etwas über ihn zu verraten
  return { roh, inhalt, namen, kennung: alsCode(new Uint8Array(kennung)) };
}

async function zumachen(key, bytes, ort) {
  const iv = zufall(12), c = new Uint8Array(await K.encrypt({ name: 'AES-GCM', iv, additionalData: ein.encode(ort) }, key, bytes));
  const alles = new Uint8Array(12 + c.length);
  alles.set(iv); alles.set(c, 12);
  return alsText(alles);
}
async function aufmachen(key, text, ort) {
  const b = alsBytes(text);
  return new Uint8Array(await K.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: ein.encode(ort) }, key, b.subarray(12)));
}
// ort bindet den Inhalt an seinen Platz: An eine andere Stelle kopiert, lässt er sich nicht mehr öffnen.
// Aufgefüllt auf volle 256 Bytes, damit die Länge nicht verrät, wie lang der Name einer Ware ist.
export async function verschluessle(s, ort, wert) {
  const b = ein.encode(JSON.stringify(wert)), voll = new Uint8Array(Math.ceil(b.length / 256) * 256).fill(32);
  voll.set(b);
  return zumachen(s.inhalt, voll, ort);
}
export const entschluessle = async (s, ort, text) => JSON.parse(aus.decode(await aufmachen(s.inhalt, text, ort)));
export const verdecke = async (s, name) => alsCode(new Uint8Array(await K.sign('HMAC', s.namen, ein.encode(name))).subarray(0, 16));

async function ausPasswort(pw, salz, runden) {
  const basis = await K.importKey('raw', ein.encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return K.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salz, iterations: runden }, basis, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function verschliesse(roh, pw, ort) {
  const salz = zufall(16);
  return { salz: alsText(salz), runden: RUNDEN, c: await zumachen(await ausPasswort(pw, salz, RUNDEN), roh, ort) };
}
// null: Das Passwort passt nicht (mehr)
export async function schliesseAuf(d, pw, ort) {
  try { return await aufmachen(await ausPasswort(pw, alsBytes(d.salz), d.runden), d.c, ort); } catch { return null; }
}

// Notfall-Code: der Schlüssel selbst mit Prüfzeichen gegen Tippfehler, 7 Blöcke zu 4 Zeichen
async function mitPruefung(roh) {
  const p = new Uint8Array(await K.digest('SHA-256', roh)), b = new Uint8Array(18);
  b.set(roh); b[16] = p[0]; b[17] = p[1] & 0xf0;
  return alsCode(b).slice(0, 28);
}
export const notfallCode = async roh => (await mitPruefung(roh)).match(/.{4}/g).join('-');
export async function leseNotfallCode(text) {
  const s = saubere(text);
  if (s.length !== 28 || [...s].some(z => !ZEICHEN.includes(z))) return null;
  const roh = ausCode(s).slice(0, 16);
  return await mitPruefung(roh) === s ? roh : null;
}

// Einladung: Haushalt, Nummer der Einladung und der Schlüssel. Nur Buchstaben und Ziffern, damit kein Messenger etwas umformatiert.
export const neueEinladung = () => alsCode(zufall(16));
export const einladungText = async (haus, id, roh) => `EL1-${alsCode(ein.encode(haus))}-${id}-${await mitPruefung(roh)}`;
export async function leseEinladung(text) {
  const m = /EL1-([0-9A-Z]+)-([0-9A-Z]{26})-([0-9A-Z]{28})(?![0-9A-Z])/i.exec(text), roh = m && await leseNotfallCode(m[3]);
  return roh ? { haus: aus.decode(ausCode(m[1].toUpperCase())), id: m[2].toUpperCase(), roh } : null;
}
