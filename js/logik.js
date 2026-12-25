// Alle Regeln der App ohne Anzeige und ohne Speicher, damit man sie testen kann.

// Reihenfolge = Standardweg durch den Laden. Die ids stehen in den Daten: nicht umbenennen.
export const ABTEILUNGEN = ['obst', 'brot', 'fruehstueck', 'backen', 'grund', 'gewuerz', 'fleisch', 'kuehl', 'tiefkuehl', 'suess', 'getraenke', 'drogerie', 'haushalt', 'nonfood', 'sonst'];
export const ARTEN = ['normal', 'angebot', 'coupon', 'gratis'];
export const LEER = { preis: null, notiz: '', art: 'normal', abt: 'sonst', menge: 1, ab: null, aktiv: false, spontan: false, jede: false, heimat: null, bild: null, done: false, erlWoche: null, erlLaden: null, erlTs: null };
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

// Der Preis gilt pro Stück
export const preisUndNotiz = (t, a) => [a.preis && (a.menge > 1 ? t('je', { x: zeigeEuro(a.preis) }) : zeigeEuro(a.preis)), a.notiz].filter(Boolean).join(', ');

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
    ? artikel.filter(a => a.woche === plusWochen(jetzt, 1))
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
export const vergleich = s => s.trim().toLowerCase().replace(/\s+/g, ' ');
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
export const verlege = (a, nach, hier, ts) => ({ ...a, laden: nach, art: 'normal', notiz: a.art === 'normal' ? a.notiz : '', preis: a.art === 'normal' ? a.preis ?? null : null, ab: null, aktiv: false, heimat: a.jede ? a.heimat ?? a.laden : null, nichtIn: hier, nichtTs: ts });

export const hakeAb = (a, jetzt, ladenId, ts) => ({ ...a, done: true, erlWoche: jetzt, erlLaden: ladenId, erlTs: ts });
export const machAuf = a => ({ ...a, done: false, erlWoche: null, erlLaden: null, erlTs: null });

// Was jede Woche gebraucht wird, bekommt beim Abhaken gleich den Eintrag für die nächste Woche. So muss montags kein Handy etwas anlegen.
// Die id ergibt sich aus der alten: Haken beide Handys dasselbe ab, entsteht trotzdem nur ein Eintrag.
export function folgeId(id, woche) {
  const neu = `${id.replace(/_\d{4}-\d\d-\d\d$/, '')}_${woche}`;
  return neu === id ? `${id}_${woche}` : neu;
}
export const folge = (a, woche, ts) => ({ ...LEER, id: folgeId(a.id, woche), name: a.name, laden: a.heimat ?? a.laden, abt: a.abt, menge: a.menge, notiz: a.art === 'normal' ? a.notiz : '', von: a.von ?? '', jede: true, woche, ts });

export const kaufLaden = a => a.erlLaden ?? a.laden;
const kaeufe = artikel => artikel.filter(a => a.done && a.preis).sort((a, b) => b.erlTs - a.erlTs);
// Je Ware alle bezahlten Preise. mehr: Unterschied zum Kauf davor, null beim ersten
export function preisverlauf(artikel) {
  const waren = new Map();
  for (const a of kaeufe(artikel)) waren.set(vergleich(a.name), [...waren.get(vergleich(a.name)) ?? [], a]);
  return [...waren.values()].map(eintraege => ({ eintraege, mehr: eintraege[1] ? Math.round((eintraege[0].preis - eintraege[1].preis) * 100) / 100 : null }));
}
export function letzterPreis(name, ladenId, artikel) {
  const alle = kaeufe(artikel).filter(a => vergleich(a.name) === vergleich(name));
  return (alle.find(a => kaufLaden(a) === ladenId) ?? alle[0])?.preis ?? null;
}

export function verschiebe(liste, i, um) {
  const neu = [...liste], [x] = neu.splice(i, 1);
  neu.splice(Math.max(0, Math.min(neu.length, i + um)), 0, x);
  return neu;
}
