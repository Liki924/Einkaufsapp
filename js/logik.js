// Alle Regeln der App ohne Anzeige und ohne Speicher, damit man sie testen kann.

// Reihenfolge = Standardweg durch den Laden. Die ids stehen in den Daten: nicht umbenennen.
export const ABTEILUNGEN = ['obst', 'brot', 'fruehstueck', 'backen', 'grund', 'gewuerz', 'fleisch', 'kuehl', 'tiefkuehl', 'suess', 'getraenke', 'drogerie', 'haushalt', 'nonfood', 'sonst'];
export const ARTEN = ['normal', 'angebot', 'coupon', 'gratis'];
export const START_LAEDEN = ['Netto', 'Lidl', 'Aldi', 'Kaufland'].map(name => ({ id: name.toLowerCase(), name, app: name === 'Lidl' ? 'Lidl Plus' : '' }));

// Coupon und Gratis laufen über die App des Ladens: vorher aktivieren, an der Kasse vorzeigen
export const brauchtApp = art => art === 'coupon' || art === 'gratis';
export const couponTeil = (art, ab, aktiv) => brauchtApp(art) ? { ab: ab ?? null, aktiv: !!aktiv } : { ab: null, aktiv: false };
export function kassenCoupons(wagen) {
  const c = wagen.filter(a => brauchtApp(a.art));
  return { bereit: c.filter(a => a.aktiv), fehlt: c.filter(a => !a.aktiv) };
}

// Welche Meldung zu einem Login-Fehler von Firebase gehört
export function loginFehler(code = '') {
  if (/(too-many-requests|quota-exceeded|resource-exhausted)/.test(code)) return 'loginZu';
  if (/(invalid-credential|wrong-password|user-not-found|invalid-email)$/.test(code)) return 'loginFalsch';
  return { 'auth/network-request-failed': 'loginNetz', 'auth/user-disabled': 'fRechte' }[code] ?? 'loginAus';
}

// null = nichts eingetragen, undefined = kein gültiger Betrag
export function leseEuro(text) {
  const s = text.replace(/[€\s]/g, '').replace(',', '.');
  if (!s) return null;
  const n = /^\d+(\.\d{1,2})?$/.test(s) ? Number(s) : 0;
  return n > 0 && n < 10000 ? n : undefined;
}
export const zeigeEuro = n => `${Number.isInteger(n) ? n : n.toFixed(2).replace('.', ',')} €`;

export const preisUndNotiz = a => [a.preis && zeigeEuro(a.preis), a.notiz].filter(Boolean).join(', ');

const zwei = n => String(n).padStart(2, '0');
const alsText = d => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`;
export const alsDatum = s => { const [j, m, t] = s.split('-').map(Number); return new Date(j, m - 1, t); };

export function montag(d = new Date()) {
  return alsText(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() + 6) % 7));
}
export function plusWochen(woche, n) {
  const d = alsDatum(woche);
  d.setDate(d.getDate() + 7 * n);
  return alsText(d);
}

// Der Wochenwechsel wird beim Lesen berechnet. So muss montags niemand etwas umschreiben.
export function artikelDerWoche(artikel, ansicht, jetzt) {
  const liste = ansicht === 'naechste'
    ? artikel.filter(a => a.woche > jetzt)
    : artikel.filter(a => a.woche <= jetzt && (!a.done || a.erlWoche === jetzt));
  return liste.sort((a, b) => a.ts - b.ts);
}
// Bilder werden nur für die Woche gebraucht, für die die Ware eingetragen ist
export const abgelaufeneBilder = (artikel, jetzt) => artikel.filter(a => a.bild && a.woche < jetzt);
export const istAlt = (a, jetzt) => !a.done && a.art !== 'normal' && a.woche < jetzt;

// eigene: [{id, name, laden}]. laden = null gilt überall. Trägt id einen eingebauten Namen, ist es nur eine Umbenennung.
export function reihenfolge(laden, eigene = []) {
  const extra = eigene.filter(e => !ABTEILUNGEN.includes(e.id) && (!e.laden || e.laden === laden?.id)).map(e => e.id);
  let order = [...new Set((laden?.order || []).filter(id => ABTEILUNGEN.includes(id) || extra.includes(id)))];
  if (!order.includes('sonst')) order = [...new Set([...order, ...ABTEILUNGEN])];
  // Was der Laden noch nicht kennt, kommt vor Sonstiges
  order.splice(order.indexOf('sonst'), 0, ...[...ABTEILUNGEN, ...extra].filter(id => !order.includes(id)));
  return order;
}
export const abtName = (id, eigene, t) => eigene.find(e => e.id === id)?.name ?? t('a_' + id);
export function setzeNach(order, id, nach) {
  const neu = order.filter(x => x !== id);
  neu.splice(neu.indexOf(nach) + 1, 0, id);
  return neu;
}
export function gruppiere(artikel, order) {
  const abt = a => order.includes(a.abt) ? a.abt : 'sonst';
  return order.map(id => [id, artikel.filter(a => abt(a) === id)]).filter(([, l]) => l.length);
}

// Das Gedächtnis sind die alten Einträge selbst: erst dieser Laden, sonst irgendeiner, jeweils der neueste.
const vergleich = s => s.trim().toLowerCase().replace(/\s+/g, ' ');
export function gemerkteAbt(name, ladenId, artikel, erlaubt) {
  const n = vergleich(name);
  if (!n) return null;
  const treffer = artikel.filter(a => a.abt !== 'sonst' && erlaubt.includes(a.abt) && vergleich(a.name) === n)
    .sort((a, b) => (b.laden === ladenId) - (a.laden === ladenId) || b.ts - a.ts);
  return treffer[0]?.abt ?? null;
}

export const ladenVon = (a, laeden) => laeden.some(l => l.id === a.laden) ? a.laden : 'allgemein';
export const einkaufsArtikel = (artikel, ladenId, start = Infinity) => artikel.filter(a =>
  (a.laden === ladenId || a.laden === 'allgemein') && !(a.nichtIn === ladenId && a.nichtTs >= start));
// Hier ausverkauft: Rabatt und Notiz dazu galten nur in diesem Laden
export const verlege = (a, nach, hier, ts) => ({ ...a, laden: nach, art: 'normal', notiz: a.art === 'normal' ? a.notiz : '', preis: a.art === 'normal' ? a.preis ?? null : null, ab: null, aktiv: false, nichtIn: hier, nichtTs: ts });

export const hakeAb = (a, jetzt, ladenId, ts) => ({ ...a, done: true, erlWoche: jetzt, erlLaden: ladenId, erlTs: ts });
export const machAuf = a => ({ ...a, done: false, erlWoche: null, erlLaden: null, erlTs: null });

export function verschiebe(liste, i, um) {
  const neu = [...liste], [x] = neu.splice(i, 1);
  neu.splice(Math.max(0, Math.min(neu.length, i + um)), 0, x);
  return neu;
}

export const macheSicherung = (artikel, laeden, abteilungen) => JSON.stringify({ app: 'einkauf', artikel, laeden, abteilungen });
export function pruefeSicherung(text) {
  let s;
  try { s = JSON.parse(text); } catch { return null; }
  if (s?.app !== 'einkauf' || !Array.isArray(s.artikel)) return null;
  const txt = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
  const istId = v => typeof v === 'string' && /^[\w-]{1,60}$/.test(v);
  const istTag = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v);
  const abteilungen = (Array.isArray(s.abteilungen) ? s.abteilungen : []).filter(e => istId(e?.id) && txt(e.name, 40).trim())
    .map(e => ({ id: e.id, name: txt(e.name, 40), laden: istId(e.laden) ? e.laden : null }));
  const kennt = id => ABTEILUNGEN.includes(id) || abteilungen.some(e => e.id === id);
  return {
    abteilungen,
    artikel: s.artikel.filter(a => istId(a?.id) && txt(a.name, 80).trim()).map(a => ({
      id: a.id, name: txt(a.name, 80), notiz: txt(a.notiz, 60), von: txt(a.von, 30),
      preis: typeof a.preis === 'number' && a.preis > 0 && a.preis < 10000 ? a.preis : null,
      menge: Number.isInteger(a.menge) && a.menge > 0 ? Math.min(a.menge, 99) : 1,
      laden: istId(a.laden) ? a.laden : 'allgemein',
      abt: kennt(a.abt) ? a.abt : 'sonst',
      art: ARTEN.includes(a.art) ? a.art : 'normal',
      ab: typeof a.ab === 'number' && a.ab > 0 ? a.ab : null, aktiv: a.aktiv === true, spontan: a.spontan === true, bild: istId(a.bild) ? a.bild : null,
      woche: istTag(a.woche) ? a.woche : montag(),
      ts: Number.isFinite(a.ts) ? a.ts : 0,
      done: a.done === true,
      erlWoche: istTag(a.erlWoche) ? a.erlWoche : null,
      erlLaden: istId(a.erlLaden) ? a.erlLaden : null,
      erlTs: Number.isFinite(a.erlTs) ? a.erlTs : null
    })),
    laeden: Array.isArray(s.laeden)
      ? s.laeden.filter(l => istId(l?.id) && l.id !== 'allgemein' && txt(l.name, 30).trim()).map(l => ({ id: l.id, name: txt(l.name, 30), app: txt(l.app, 30), order: reihenfolge({ id: l.id, order: Array.isArray(l.order) ? l.order : [] }, abteilungen) }))
      : null
  };
}
