// Einkaufsmodus: drei Schritte, je ein Bildschirm. liste (einsammeln), klaeren (was fehlt?), kasse (App vorzeigen).
import { artikelDerWoche, einkaufsArtikel, gruppiere, istAlt, kassenCoupons, ladenVon, mengeFehlt, mengeText, reihenfolge, ohneApp, pfandSumme, preisUndNotiz, schaetzung, zeigeEuro, zeigeZahl } from '../logik.js';
import { couponName, standText, standVon, summeText } from './coupon.js';
import { HAKEN, PLUS, RUECK, ZU, abWert, anzahl, bildKnopf, esc, kopfzeile, markeText, pfandPlus, rabattName } from './teile.js';

// Was in diesem Laden zu holen ist, und was seit dem Start im Wagen liegt
export function lage(z) {
  const { laden, start, geklaert = [] } = z.einkauf;
  const da = artikelDerWoche(z.artikel, 'diese', z.jetzt).map(a => ({ ...a, laden: ladenVon(a, z.laeden) }));
  const offen = einkaufsArtikel(da.filter(a => !a.done), laden, start);
  const wagen = da.filter(a => a.done && a.erlLaden === laden && a.erlTs >= start).sort((a, b) => b.erlTs - a.erlTs);
  const fehlt = offen.filter(a => !geklaert.includes(a.id)).sort((a, b) => (a.laden === 'allgemein') - (b.laden === 'allgemein'));
  return { offen, wagen, fehlt };
}
const laden = z => z.laeden.find(l => l.id === z.einkauf.laden);
// Beim Einsammeln zählt, was man noch holen will. An der Kasse nur, was im Wagen liegt.
const standHier = (z, sachen) => standVon(z, laden(z), z.jetzt, sachen);
export function couponAnKasse(z) {
  const s = standHier(z, lage(z).wagen);
  return s && { ...s, gilt: !s.fehlt && s.summe + s.ohne > 0, aktiv: s.aktiv || ohneApp(laden(z).id) };
}
const nameMitMenge = a => `${a.kg || a.menge > 1 ? `<span class="mal">${mengeText(a, '×')}</span> ` : ''}${esc(a.zeig)}`;
const eingetragen = a => a.zusatz ? `<small class="orig">${esc(a.zusatz)}</small>` : '';

const mitDoppelpunkt = (t, a) => preisUndNotiz(t, a) ? `: ${esc(preisUndNotiz(t, a))}` : '';
function rabatt(z, a) {
  const { t } = z, marke = markeText(t, a), davor = marke && `<small>${marke}</small>`;
  if (a.art === 'normal') return `<small>${esc([marke, t(marke ? 'normalK' : 'normal'), preisUndNotiz(t, a)].filter(Boolean).join(', '))}</small>`;
  const alt = istAlt(a, z.jetzt);
  if (mengeFehlt(a)) return `${davor}<span class="tag ${a.art} ${alt ? 'alt' : ''} fehlt">${rabattName(t, a)}${alt ? `, ${t('alt')}` : ''}</span><small>${esc(preisUndNotiz(t, a, true))}</small>`;
  return `${davor}<span class="tag ${a.art} ${alt ? 'alt' : ''}">${rabattName(t, a)}${mitDoppelpunkt(t, a)}${alt ? `, ${t('alt')}` : ''}</span>`;
}

const nochOffen = (t, n) => n === 0 ? t('allesDa') : n === 1 ? t('noch1') : t('nochN', { n });

export function kopf(z) {
  const { t } = z, { offen, wagen } = lage(z), n = offen.length, schritt = z.einkauf.schritt, s = schritt ? null : standHier(z, [...offen, ...wagen]);
  const [gross, klein] = schritt === 'klaeren' ? [t('fehltNoch'), esc(laden(z).name)]
    : schritt === 'kasse' ? [t('anKasse'), esc(laden(z).name)]
    : [esc(laden(z).name), nochOffen(t, n)];
  return `<div class="in"><div class="top"><button class="rund" data-a="pause" aria-label="${t('pause')}">${RUECK}</button><h1>${gross}</h1></div><div class="top unter"><p class="gross">${klein}</p>${schritt ? '' : `<button data-a="start">${t('andererLaden')}</button>`}</div>${s ? `<p class="ekk">${[couponName(t, s), standText(t, s)].filter(Boolean).join(': ')}</p>` : ''}</div>`;
}
// Während der Pause über der Leiste im Hauptbildschirm
export function fortsetzen(z) {
  const { t } = z, stand = z.einkauf.schritt ? t(z.einkauf.schritt === 'kasse' ? 'anKasse' : 'fehltNoch') : nochOffen(t, lage(z).offen.length);
  return `<div class="weiter"><button class="main" data-a="weiter">${t('weiter')}<small>${esc(laden(z).name)}: ${stand}</small></button><button class="rund" data-a="abbruch" aria-label="${t('einkaufEnde')}">${ZU}</button></div>`;
}
export const abbruch = t => `${kopfzeile(t, t('abbruchT'))}<p class="hilf">${t('abbruchHilf')}</p><div class="unten halb"><button class="main" data-a="beenden">${t('einkaufEnde')}</button><button class="main sec" data-a="rueck">${t('dochKein')}</button></div>`;

function einsammeln(z) {
  const { t } = z, { offen, wagen } = lage(z);
  // Links bis zum Namen hakt ab, ab dem Namen öffnet sich die Ware. So legt ein Tipp daneben nichts in den Wagen.
  const ware = (a, k) => `<div class="wz" data-wisch="${esc(a.id)}"><div class="ware ${a.done ? 'drin' : ''}" data-id="${esc(a.id)}"><button class="hk" data-a="hake" data-id="${esc(a.id)}" aria-label="${t(k, { x: esc(a.zeig) })}"><i>${HAKEN}</i></button><button class="wt" data-a="aendern" data-id="${esc(a.id)}"><b>${nameMitMenge(a)}</b>${eingetragen(a)}${a.done ? (a.spontan ? `<small>${t('spontan')}</small>` : '') : rabatt(z, a)}</button></div>${a.done ? '' : bildKnopf(t, a)}${!a.done && a.prozent && !a.preis ? `<button class="rp" data-a="regal" data-id="${esc(a.id)}" aria-label="${esc(a.zeig)}: ${t('preisRein')}">${t('preisRein')}</button>` : ''}</div>`;
  return `${gruppiere(offen, reihenfolge(laden(z), z.abteilungen)).map(([abt, l]) => `<section><h2 class="schild"><span>${esc(z.abt(abt, laden(z).id))}</span></h2>${l.map(a => ware(a, 'abhaken')).join('')}</section>`).join('')}
    ${wagen.length ? `<section class="wagen"><h2>${t('wagen')}</h2><p class="hilf">${t('wagenHilf')}</p>${wagen.map(a => ware(a, 'zurueck')).join('')}</section>` : ''}`;
}

function klaeren(z) {
  const { t } = z, [a, ...rest] = lage(z).fehlt, id = esc(a.id);
  const knopf = (aktion, gross, klein, klasse = '', daten = '') => `<button class="antwort ${klasse}" data-a="${aktion}" data-id="${id}" ${daten}>${gross}${klein ? `<small>${klein}</small>` : ''}</button>`;
  const ware = `<div class="frageW"><h2>${nameMitMenge(a)}</h2>${eingetragen(a)}${rabatt(z, a)}${bildKnopf(t, a)}</div>`;
  if (z.einkauf.woanders === a.id) {
    const ziele = z.laeden.filter(l => l.id !== z.einkauf.laden);
    return `${ware}<p class="satz">${t('woStatt')}${a.art === 'normal' ? '' : ` ${t('rabattWeg', { x: esc(laden(z).name) })}`}</p>
    ${knopf('verlege', t('egalWo'), '', '', 'data-ziel="allgemein"')}${ziele.map(l => knopf('verlege', esc(l.name), '', '', `data-ziel="${esc(l.id)}"`)).join('')}`;
  }
  return `${ware}<p class="satz">${t('hastDu')}</p>
  ${knopf('dochda', t('ja'), '', 'gut')}${knopf('vergessen', t('neinV'), t('neinVK'))}${knopf('nichtda', t('neinN'), t('neinNK'))}
  ${rest.length ? `<p class="danach">${t('danach', { x: rest.map(r => esc(r.zeig)).join(', ') })}</p><button class="link" data-a="restlassen">${t('restLassen')}</button>` : ''}`;
}

export const appName = (t, l) => l.app || t('appVon', { x: l.name });
function kasse(z) {
  const { t } = z, { bereit, fehlt } = kassenCoupons(lage(z).wagen), app = esc(appName(t, laden(z))), s = couponAnKasse(z);
  const zuWenig = s?.fehlt ? `<p class="satz">${t('ekFehlt', { x: zeigeEuro(s.wert), y: zeigeEuro(s.fehlt) })}</p><p class="hilf">${summeText(t, s)}</p>` : '';
  const ganz = knopf => `<div class="gilt"><div><b>${t('ekGanz', { x: zeigeEuro(s.wert) })}</b>${s.ab ? `<p class="abwert">${t('ab', { x: zeigeEuro(s.ab) })}</p>` : ''}<small>${summeText(t, s)}</small></div>${knopf}</div>`;
  const ersNoch = s?.gilt && !s.aktiv, mitApp = bereit.length || fehlt.length || !ohneApp(laden(z).id);
  if (!bereit.length && !fehlt.length && !s?.gilt) return zuWenig || `<p class="satz">${t('keinCoupon')}</p>`;
  const reihe = (a, knopf) => `<div class="gilt"><div><b>${nameMitMenge(a)}</b>${eingetragen(a)}<small>${a.marke ? `${markeText(t, a)}, ` : ''}${rabattName(t, { ...a, ab: null })}${mitDoppelpunkt(t, a)}</small>${a.ab ? `<p class="abwert">${t('giltAb', { x: esc(abWert(t, a).trim()) })}</p>` : ''}</div>${knopf}</div>`;
  return `${zuWenig}${fehlt.length || ersNoch ? `<p class="satz">${t('ersAktivieren', { x: app })}</p>${ersNoch ? ganz(`<button class="main" data-a="ekaktiv" aria-label="${t('ekGanz', { x: zeigeEuro(s.wert) })}: ${t('istAktiv')}">${t('istAktiv')}</button>`) : ''}${fehlt.map(a => reihe(a, `<button class="main" data-a="aktiviert" data-id="${esc(a.id)}" aria-label="${esc(a.zeig)}: ${t('istAktiv')}">${t('istAktiv')}</button>`)).join('')}` : ''}
  <div class="bon"><h2>${mitApp ? t('zeigApp', { x: app }) : t('ekZeig')}</h2>${mitApp ? `<p>${t('zeigAppK')}</p>` : ''}</div>
  ${bereit.length || (s?.gilt && s.aktiv) ? `<p class="satz">${t('damitGilt')}</p>${s?.gilt && s.aktiv ? ganz(`<i class="ok">${HAKEN}</i>`) : ''}${bereit.map(a => reihe(a, `<i class="ok">${HAKEN}</i>`)).join('')}` : ''}`;
}

function kasseMitPfand(z) {
  const n = pfandSumme(lage(z).wagen);
  return `${kasse(z)}${n ? `<p class="hilf">${z.t('pfandDazu', { x: zeigeEuro(n) })}</p>` : ''}`;
}

export const einkauf = z => (z.einkauf.schritt === 'klaeren' ? klaeren : z.einkauf.schritt === 'kasse' ? kasseMitPfand : einsammeln)(z);

export function leiste(z) {
  const { t } = z, s = z.einkauf.schritt;
  // Solange ein Coupon nicht aktiviert ist, ist das der nächste Schritt und nicht das Beenden
  const c = s === 'kasse' && couponAnKasse(z), ende = s === 'kasse' && (kassenCoupons(lage(z).wagen).fehlt.length || (c?.gilt && !c.aktiv)) ? 'sec' : '';
  const zurueck = `<button class="main sec" data-a="zurliste">${t('zurListe')}</button>`;
  return `<div class="fuss"><div class="in">${s === 'klaeren' && z.einkauf.woanders ? `<button class="main sec" data-a="dochnicht">${t('zurueckK')}</button>` : s === 'klaeren' ? zurueck : s === 'kasse' ? `${zurueck}<button class="main ${ende}" data-a="beenden">${t('einkaufEnde')}</button>` : `<button class="main sec" data-a="spontan">${PLUS}${t('spontan')}</button><button class="main" data-a="zurkasse">${t('zurKasse')}</button>`}</div></div>`;
}

// Prozent stehen auf dem Coupon, den Preis dazu erfährt man erst am Regal
export const regal = ({ t }, a) => `<form id="f-regal" data-id="${esc(a.id)}" novalidate>${kopfzeile(t, a.zeig)}
  <div class="zwei"><div><label for="r-preis">${t(a.kg ? 'amRegalKg' : a.zusammen && a.menge > 1 ? 'amRegalAlle' : 'amRegal')}</label><input id="r-preis" data-prozent="${a.prozent}" inputmode="decimal" maxlength="10" autocomplete="off" enterkeyhint="done" placeholder="${t('preisPh')}"></div>
  <div class="zahlst"><p class="lab">${t('mitRabatt', { n: zeigeZahl(a.prozent) })}</p><output id="r-zahlst" for="r-preis">–</output></div></div>
  <p class="sagt f" id="r-sagt" role="status"></p><button class="main">${t('uebernehmen')}</button></form>`;

export function ladenWahl(z) {
  const { t } = z, offen = artikelDerWoche(z.artikel, 'diese', z.jetzt).filter(a => !a.done);
  return `${kopfzeile(t, t('woBist'))}${z.laeden.map(l => {
    const hier = offen.filter(a => [l.id, 'allgemein'].includes(ladenVon(a, z.laeden))), { summe: voll, ohne } = schaetzung(hier, z.artikel, l.id), weniger = standVon(z, l, z.jetzt, hier)?.weniger ?? 0, summe = Math.round((voll - weniger) * 100) / 100;
    return `<button class="lw" data-a="los" data-id="${esc(l.id)}">${esc(l.name)}<span>${summe ? `<b>${t('etwa', { x: zeigeEuro(summe) })}</b>` : ''}<small>${anzahl(t, hier.length)}${ohne ? `, ${t('ohnePreis', { n: ohne })}` : ''}${weniger ? `, ${t('ekMit')}` : ''}</small>${pfandPlus(t, pfandSumme(hier), 'pf1')}</span></button>`;
  }).join('')}`;
}
