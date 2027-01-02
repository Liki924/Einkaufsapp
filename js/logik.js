// Alle Regeln der App ohne Anzeige und ohne Speicher, damit man sie testen kann.

// Reihenfolge = Standardweg durch den Laden. Die ids stehen in den Daten: nicht umbenennen.
export const ABTEILUNGEN = ['obst', 'brot', 'fruehstueck', 'backen', 'grund', 'gewuerz', 'fleisch', 'kuehl', 'tiefkuehl', 'suess', 'getraenke', 'drogerie', 'haushalt', 'nonfood', 'sonst'];
export const ARTEN = ['normal', 'angebot', 'coupon', 'gratis'];
export const LEER = { preis: null, notiz: '', art: 'normal', abt: 'sonst', menge: 1, kg: false, prozent: null, grund: null, rette: false, abMenge: 1, mengenPreis: null, pfand: 0, kasten: 0, zusammen: false, marke: null, vorrat: false, ab: null, aktiv: false, spontan: false, jede: false, heimat: null, bild: null, done: false, erlWoche: null, erlLaden: null, erlTs: null };
export const START_LAEDEN = ['Netto', 'Lidl', 'Aldi', 'Kaufland'].map(name => ({ id: name.toLowerCase(), name, app: name === 'Lidl' ? 'Lidl Plus' : '' }));

// Coupon und Gratis laufen über die App des Ladens: vorher aktivieren, an der Kasse vorzeigen
export const brauchtApp = art => art === 'coupon' || art === 'gratis';
// „Gratis dazu“ macht nichts billiger
export const hatPreisrabatt = art => art === 'angebot' || art === 'coupon';
export const couponTeil = (art, ab, aktiv) => brauchtApp(art) ? { ab: ab ?? null, aktiv: !!aktiv } : { ab: null, aktiv: false };
// Aldi hat keine Coupons in einer App, und im Prospekt stehen dort Preise und keine Prozente
export const ohneApp = ladenId => ladenId === 'aldi';
// „Rette mich“: kurz vor Ablauf günstiger, gespeichert als Angebot mit rette: true. Was meistens draufsteht, sonst schreibt man es rein.
export const RETTE_PROZENT = { aldi: 30, lidl: 20 };
// Was beim Rabatt zur Wahl steht. f.war: wie der Artikel gespeichert ist, das bleibt in seinem Laden wählbar
export function rabattWahl(f) {
  const war = f.war?.laden === f.laden ? f.war : {}, schlicht = ohneApp(f.laden);
  return {
    arten: ARTEN.filter(a => !schlicht || !brauchtApp(a) || a === war.art),
    rette: !!(f.sofort || f.war?.rette),
    wie: hatPreisrabatt(f.art) && !f.rette && (!schlicht || !!war.prozent),
    prozent: hatPreisrabatt(f.art) && f.wie === 'prozent',
    abMenge: hatPreisrabatt(f.art) && !f.rette && !['kg', 'alle'].includes(f.einheit),
    coupon: brauchtApp(f.art)
  };
}
export function kassenCoupons(wagen) {
  const c = wagen.filter(a => brauchtApp(a.art) && !mengeFehlt(a));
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

export function leseProzent(text) {
  const s = text.replace(/[%\s]/g, '').replace(',', '.');
  if (!s) return null;
  const n = /^\d{1,2}(\.\d)?$/.test(s) ? Number(s) : 0;
  return n > 0 ? n : undefined;
}
// Auf ganze Cent. toFixed fängt ab, dass 1.15 * 50 im Rechner 57.4999 ist
export const rabattPreis = (grund, prozent) => grund ? Math.round(Number((grund * (100 - prozent)).toFixed(6))) / 100 : null;

// Getränke: Die Menge sind Flaschen. pfand: Cent pro Flasche, kasten: Anzahl Kästen.
// Pfand steckt nie im Preis und nie in Summen: Bei einem Mindesteinkauf zählt es nicht mit.
export const PFAND = [0, 8, 15, 25];
export const KASTEN_PFAND = 150;
export const istGetraenk = (abt, kg) => abt === 'getraenke' && !kg;
export const pfandVon = a => istGetraenk(a.abt, a.kg) ? ((a.pfand ?? 0) * a.menge + (a.kasten ?? 0) * KASTEN_PFAND) / 100 : 0;
export const pfandSumme = liste => Math.round(liste.reduce((n, a) => n + pfandVon(a), 0) * 100) / 100;
// Was bei dieser Ware zuletzt gewählt war. Den Kasten merkt sich die App nicht, den hakt man selbst an.
export const letztesPfand = (name, artikel) => artikel.filter(a => istGetraenk(a.abt, a.kg) && vergleich(a.name) === vergleich(name)).sort((a, b) => b.ts - a.ts)[0]?.pfand ?? 0;
// 'eigen' (Eigenmarke), 'marke' oder null, wenn es egal ist. Auch hier zählt, was bei dieser Ware zuletzt gewählt war.
export const MARKEN = ['eigen', 'marke'];
export const letzteMarke = (name, artikel) => artikel.filter(a => vergleich(a.name) === vergleich(name)).sort((a, b) => b.ts - a.ts)[0]?.marke ?? null;
// zusammen: Der Preis galt für alle Flaschen, etwa für den Kasten. Gespeichert ist trotzdem der Preis pro Stück,
// damit überall „Preis mal Menge“ stimmt, auch in älteren App-Versionen. alsGanzes macht daraus wieder den Preis für alle.
export const alsGanzes = (a, preis) => a.zusammen && preis ? Math.round(preis * a.menge * 100) / 100 : preis;
export const nachRabatt = (a, grund) => a.zusammen && grund ? rabattPreis(alsGanzes(a, grund), a.prozent) / a.menge : rabattPreis(grund, a.prozent);

// Mengenrabatt: gilt erst ab a.abMenge Stück, dann für alle. a.preis ist immer das, was man bei a.menge wirklich zahlt.
// mengenPreis: der Preis aus dem Prospekt, wenn dort keine Prozente stehen. Was ein Stück allein kostet, weiß man dann nicht.
// Eine ältere App-Version kann den Rabatt wegnehmen und abMenge stehen lassen, darum zählt auch art.
const hatMengenrabatt = a => hatPreisrabatt(a.art) && !a.rette && !a.kg && (a.abMenge ?? 1) > 1;
export const mengeFehlt = a => hatMengenrabatt(a) && a.abMenge > a.menge;
export function mitMengenrabatt(a) {
  if (!hatMengenrabatt(a)) return a;
  if (a.prozent) return a.grund ? { ...a, preis: mengeFehlt(a) ? a.grund : rabattPreis(a.grund, a.prozent) } : a;
  return a.mengenPreis ? { ...a, preis: mengeFehlt(a) ? null : a.mengenPreis } : a;
}

export const zeigeZahl = n => String(n).replace('.', ',');
export const mengeText = (a, mal = 'x') => a.kg ? `${zeigeZahl(a.menge)} kg` : `${a.menge}${mal}`;
// preis: was man pro Stück oder kg zahlt. grund: Preis vor Abzug der Prozente
export const preisText = a => zeigeEuro(alsGanzes(a, a.preis)) + (a.kg ? '/kg' : '');
export function preisUndNotiz(t, a, mitStatt) {
  let preis = a.preis ? preisText(a) : '';
  if (preis && !a.kg && !a.zusammen && a.menge > 1) preis = t('je', { x: preis });
  if (preis && mitStatt && a.grund && !mengeFehlt(a)) preis = t('statt', { x: preis, y: zeigeEuro(alsGanzes(a, a.grund)) });
  if (preis && a.zusammen && a.menge > 1) preis = t('zusammen', { x: preis });
  const kasten = istGetraenk(a.abt, a.kg) && a.kasten ? t(a.kasten === 1 ? 'kasten' : 'kaesten', { n: a.kasten }) : '';
  const besser = mitStatt && a.grund && mengeFehlt(a) && t('mitStueck', { n: a.abMenge, x: zeigeEuro(rabattPreis(a.grund, a.prozent)) });
  return [kasten, preis, besser, a.notiz].filter(Boolean).join(', ');
}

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

// eigene: [{id, name, laden, weg}]. laden = null: Abteilung in allen Läden. Mit laden: gibt es nur dort,
// oder sie heißt dort anders als sonst (eingebaut oder auch mit laden = null vorhanden). weg: gibt es dort nicht.
export function reihenfolge(laden, eigene = []) {
  const hier = e => !!e.laden && e.laden === laden?.id, weg = eigene.filter(e => e.weg && hier(e)).map(e => e.id);
  const extra = [...new Set(eigene.filter(e => !ABTEILUNGEN.includes(e.id) && !weg.includes(e.id) && (!e.laden || hier(e))).map(e => e.id))];
  let order = [...new Set((laden?.order || []).filter(id => ABTEILUNGEN.includes(id) || extra.includes(id)))];
  if (!order.includes('sonst')) order = [...new Set([...order, ...ABTEILUNGEN])];
  // Was der Laden noch nicht kennt, kommt vor Sonstiges
  order.splice(order.indexOf('sonst'), 0, ...[...ABTEILUNGEN, ...extra].filter(id => !order.includes(id)));
  return order;
}
// Name, den die Abteilung ohne Umbenennung in einem Laden hätte. null: Es gibt sie nur in einem Laden.
export const abtGrundname = (id, eigene, t) => eigene.find(e => e.id === id && !e.laden)?.name ?? (ABTEILUNGEN.includes(id) ? t('a_' + id) : null);
export const abtName = (id, eigene, t, ladenId) => (ladenId && eigene.find(e => e.id === id && e.laden === ladenId))?.name ?? abtGrundname(id, eigene, t) ?? eigene.find(e => e.id === id)?.name ?? t('a_' + id);
export function nenneAbt(eigene, id, name, ladenId, t) {
  const rest = eigene.filter(e => e.id !== id || e.laden !== ladenId);
  return name === abtGrundname(id, eigene, t) ? rest : [...rest, { id, name, laden: ladenId }];
}
// Früher galt eine Umbenennung in allen Läden. Jetzt hat jeder Laden seine eigene.
export function jeLaden(eigene, laeden) {
  const alt = e => !e.laden && ABTEILUNGEN.includes(e.id);
  return [...eigene.filter(e => !alt(e)), ...eigene.filter(alt).flatMap(e => laeden.filter(l => !eigene.some(x => x.id === e.id && x.laden === l.id)).map(l => ({ ...e, laden: l.id })))];
}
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
export const verlege = (a, nach, hier, ts) => ({ ...a, laden: nach, art: 'normal', rette: false, abMenge: 1, mengenPreis: null, notiz: a.art === 'normal' ? a.notiz : '', preis: a.art === 'normal' ? a.preis ?? null : null, prozent: null, grund: null, ab: null, aktiv: false, heimat: a.jede ? a.heimat ?? a.laden : null, nichtIn: hier, nichtTs: ts });

export const hakeAb = (a, jetzt, ladenId, ts) => ({ ...a, done: true, erlWoche: jetzt, erlLaden: ladenId, erlTs: ts });
export const machAuf = a => ({ ...a, done: false, erlWoche: null, erlLaden: null, erlTs: null });

// Was jede Woche gebraucht wird, bekommt beim Abhaken gleich den Eintrag für die nächste Woche. So muss montags kein Handy etwas anlegen.
// Die id ergibt sich aus der alten: Haken beide Handys dasselbe ab, entsteht trotzdem nur ein Eintrag.
export function folgeId(id, woche) {
  const neu = `${id.replace(/_\d{4}-\d\d-\d\d$/, '')}_${woche}`;
  return neu === id ? `${id}_${woche}` : neu;
}
export const folge = (a, woche, ts) => ({ ...LEER, id: folgeId(a.id, woche), name: a.name, laden: a.heimat ?? a.laden, abt: a.abt, menge: a.menge, kg: !!a.kg, pfand: a.pfand ?? 0, kasten: a.kasten ?? 0, zusammen: !!a.zusammen, marke: a.marke ?? null, notiz: a.art === 'normal' ? a.notiz : '', von: a.von ?? '', jede: true, woche, ts });

export const kaufLaden = a => a.erlLaden ?? a.laden;
const kaeufe = artikel => artikel.filter(a => a.done && a.preis).sort((a, b) => b.erlTs - a.erlTs);
const gleicheWare = (a, name, kg) => !!a.kg === !!kg && vergleich(a.name) === vergleich(name);
// Je Ware alle bezahlten Preise. Stück und kg, Eigenmarke und Marke getrennt. mehr: Unterschied zum Kauf davor, null beim ersten
export function preisverlauf(artikel) {
  const waren = new Map(), key = a => `${a.kg ? 'kg' : 'st'} ${a.marke ?? ''} ${vergleich(a.name)}`;
  for (const a of kaeufe(artikel)) waren.set(key(a), [...waren.get(key(a)) ?? [], a]);
  return [...waren.values()].map(eintraege => ({ eintraege, mehr: eintraege[1] ? Math.round((eintraege[0].preis - eintraege[1].preis) * (eintraege[0].zusammen ? eintraege[0].menge : 1) * 100) / 100 : null }));
}
// Letzter Preis ohne Rabatt: erst dieselbe Marke, dann dieser Laden, sonst irgendeiner
function normalpreis(name, ladenId, gekauft, kg, marke) {
  const da = gekauft.filter(a => gleicheWare(a, name, kg) && (a.grund || a.art === 'normal')), gleich = marke ? da.filter(a => a.marke === marke) : [], alle = gleich.length ? gleich : da, a = alle.find(x => kaufLaden(x) === ladenId) ?? alle[0];
  return a ? a.grund || a.preis : null;
}
export const letzterPreis = (name, ladenId, artikel, kg, marke) => normalpreis(name, ladenId, kaeufe(artikel), kg, marke);
export const letzteEinheit = (name, artikel) => !!artikel.filter(a => vergleich(a.name) === vergleich(name)).sort((a, b) => b.ts - a.ts)[0]?.kg;

// Was offene Sachen etwa kosten. ohne: Anzahl, zu der es keinen Preis gibt. ladenId: Laden, in dem man einkaufen will
export function schaetzung(offen, artikel, ladenId) {
  const gekauft = kaeufe(artikel);
  let cent = 0, ohne = 0;
  for (const a of offen) {
    const normal = a.preis ? null : normalpreis(a.name, ladenId ?? a.laden, gekauft, a.kg, a.marke), preis = a.preis || (a.prozent && !mengeFehlt(a) ? nachRabatt(a, normal) : normal);
    if (preis) cent += Math.round(preis * a.menge * 100); else ohne++;
  }
  return { summe: cent / 100, ohne };
}

// Coupon auf den ganzen Einkauf. Steht beim Laden: coupons: [{woche, wert, ab, aktiv}], höchstens einer je Woche
export const couponDer = (laden, woche) => (laden.coupons ?? []).find(c => c.woche === woche) ?? null;
// Tauscht den Coupon der Woche alt gegen neu (null: nur weg). Vergangene Wochen fliegen dabei raus.
export const setzeCoupon = (laden, alt, neu, jetzt) => ({ ...laden, coupons: [...(laden.coupons ?? []).filter(c => c.woche !== alt && c.woche >= jetzt), ...(neu ? [neu] : [])] });
// fehlt: wie viel Euro bis zum Mindesteinkauf, weniger: was der Coupon abzieht
export function couponStand(c, { summe, ohne }) {
  const fehlt = Math.max(0, Math.round((c.ab ?? 0) * 100 - summe * 100) / 100);
  return { summe, ohne, fehlt, weniger: fehlt ? 0 : Math.min(c.wert, summe) };
}

export function verschiebe(liste, i, um) {
  const neu = [...liste], [x] = neu.splice(i, 1);
  neu.splice(Math.max(0, Math.min(neu.length, i + um)), 0, x);
  return neu;
}
