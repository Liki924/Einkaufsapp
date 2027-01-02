import { ARTEN, MARKEN, PFAND, brauchtApp, hatPreisrabatt, istGetraenk, leseEuro, leseProzent, rabattWahl, reihenfolge, zeigeEuro, zeigeZahl } from '../logik.js';
import { HAKEN, esc, kopfzeile, markeText } from './teile.js';

export function abtWahl(z, f) {
  const { t } = z, laden = z.laeden.find(l => l.id === f.laden) ?? { id: 'allgemein' };
  return `${reihenfolge(laden, z.abteilungen).map(a => `<button type="button" data-a="setz" data-feld="abt" data-id="${esc(a)}" aria-pressed="${f.abt === a}">${esc(z.abt(a, laden.id))}</button>`).join('')}
  <button type="button" class="leer" data-a="abtneu">+ ${t('abtNeu')}</button>`;
}

export const bildFeld = ({ t }, f) => `${f.bildNeu || f.bild ? `<img class="vorschau" ${f.bildNeu ? `src="${esc(f.bildNeu)}"` : `data-bild="${esc(f.bild)}"`} alt="">` : ''}<div class="bildk"><label class="main sec">${t(f.bildNeu || f.bild ? 'bildAnders' : 'bildDazu')}<input type="file" id="f-datei" accept="image/*"></label>${f.bildNeu || f.bild ? `<button type="button" class="link" data-a="bildweg">${t('bildWeg')}</button>` : ''}</div>`;

export const preisPh = (t, zuletzt) => zuletzt ? t('zuletzt', { x: zeigeEuro(zuletzt) }) : t('preisPh');
export const mengeLabel = (t, kg) => t(kg ? 'mengeKg' : 'menge');

// Nur bei Getränken: Kasten und Pfand pro Flasche. Kein Pfand ist vorausgewählt, wer nichts antippt, ist fertig.
const PFAND_ART = { 0: 'pfOhne', 8: 'pfBier', 15: 'pfMehrweg', 25: 'pfEinweg' };
const pfandFeld = (t, f, da) => `<div id="f-getraenk" ${da ? '' : 'hidden'}><div class="zwei kz"><div class="men" id="f-kaesten" role="group" aria-label="${t('kastenF')}" ${f.kasten ? '' : 'hidden'}><button type="button" data-a="kaesten" data-id="-1" aria-label="${t('weniger')}">−</button><output id="f-kzahl">${f.kasten}</output><button type="button" data-a="kaesten" data-id="1" aria-label="${t('mehr')}">+</button></div>
  <button type="button" class="kast" id="f-kasten" role="checkbox" aria-checked="${!!f.kasten}" data-a="kasten"><i>${HAKEN}</i><span>${t('kasten')} <small>+1,50 €</small></span></button></div>
  <div class="pfk"><p class="lab" id="l-pfand">${t('pfandF')}</p><output id="f-pfsumme"></output></div>
  <div class="pfw" role="group" aria-labelledby="l-pfand">${PFAND.map(c => `<button type="button" data-a="pfand" data-feld="pfand" data-id="${c}" aria-pressed="${f.pfand === c}">${c ? `${c} Cent` : t('pfKein')}<small>${t(PFAND_ART[c])}</small></button>`).join('')}</div></div>`;

// sofort: Spontankauf, landet gleich im Wagen oder auf der Liste dieses Ladens
export const fuss = (t, neu, sofort) => sofort ? `<p class="sagt" id="f-sagt" role="status"></p><div class="unten breit"><button class="main">${t('spontanJa')}</button><button type="button" class="main sec" data-a="spontanspaeter">${t('spontanNein')}</button></div>`
  : `<p class="sagt" id="f-sagt" role="status"></p><div class="unten"><button class="main">${t(neu ? 'eintragen' : 'speichern')}</button>
  <button type="button" class="main sec" data-a="${neu ? 'fertig' : 'weg'}">${t(neu ? 'fertig' : 'loeschen')}</button></div>`;

// Was in den zugeklappten Zeilen steht. „–“ heißt: nichts eingestellt
export function werte(z, f) {
  const { t } = z, laden = z.laeden.find(l => l.id === f.laden) ?? { id: 'allgemein', name: t('allgemein') };
  const prozent = hatPreisrabatt(f.art) && f.wie === 'prozent' && leseProzent(String(f.prozent)), ab = brauchtApp(f.art) && leseEuro(f.ab);
  return {
    rabatt: f.art === 'normal' || f.laden === 'allgemein' ? t('keiner') : [t(f.rette ? 'rette' : f.art), [prozent && `${zeigeZahl(prozent)} %`, rabattWahl(f).abMenge && f.abMenge > 1 && t('abStueck', { n: f.abMenge })].filter(Boolean).join(' '), ab && t('ab', { x: zeigeEuro(ab) })].filter(Boolean).join(', '),
    abteilung: reihenfolge(laden, z.abteilungen).includes(f.abt) ? z.abt(f.abt, laden.id) : '–',
    marke: markeText(t, f) || '–', notiz: f.notiz.trim() || '–', foto: f.bildNeu || f.bild ? t('dabei') : '–', wo: laden.name, wann: t(f.wann)
  };
}

// f: Entwurf des Artikels. Mit f.id wird geändert, ohne wird neu eingetragen. f.sofort: Spontankauf, nur das Nötigste.
export function formular(z, f) {
  const { t } = z, laden = z.laeden.find(l => l.id === f.laden), neu = !f.id, kg = f.einheit === 'kg', da = rabattWahl(f);
  const knoepfe = (feld, werte) => werte.map(([w, name]) => `<button type="button" data-a="setz" data-feld="${feld}" data-id="${esc(w)}" aria-pressed="${f[feld] === w}">${esc(name)}</button>`).join('');
  const wahl = (feld, werte, klasse = '', name = feld) => `<div class="wahl ${klasse}" role="group" aria-labelledby="l-${name}">${knoepfe(feld, werte)}</div>`;
  const lab = (feld, k) => `<p class="lab" id="l-${feld}">${t(k)}</p>`;
  const stand = werte(z, f), klapp = (id, name, inhalt, mehr = '') => `<details class="kl" id="k-${id}" ${mehr}><summary><span id="l-${id}">${t(name)}</span><span class="wert" id="w-${id}">${esc(stand[id])}</span><i class="pf"></i></summary><div class="kl-in">${inhalt}</div></details>`;
  const getraenk = istGetraenk(f.abt, f.einheit === 'kg');
  const titel = f.sofort ? t('spontan') : neu ? (laden ? t('bei', { x: laden.name }) : t('allgemein')) : t('aendern');
  return `<form id="f-artikel" novalidate>${kopfzeile(t, titel)}
  <label for="f-name">${t('name')}</label><input id="f-name" maxlength="80" autocomplete="off" enterkeyhint="${f.sofort ? 'next' : 'done'}" placeholder="${esc(t(f.sofort ? 'spontanPh' : 'namePh'))}" value="${esc(f.name)}">
  <div class="zwei"><div><p class="lab pk" id="l-menge">${mengeLabel(t, kg)}</p><div class="men"><button type="button" data-a="menge" data-id="-1" aria-label="${t('weniger')}">−</button><output id="f-menge" ${getraenk ? 'hidden' : ''}>${zeigeZahl(f.menge)}</output><input id="f-flaschen" inputmode="numeric" maxlength="3" autocomplete="off" aria-labelledby="l-menge" value="${f.menge}" ${getraenk ? '' : 'hidden'}><button type="button" data-a="menge" data-id="1" aria-label="${t('mehr')}">+</button></div></div>
  <div><div class="pk"><label for="f-preis">${t('preis')}</label><div class="sr" role="group" aria-label="${t('einheit')}">${knoepfe('einheit', [['stk', t('stueck')], getraenk ? ['alle', t('alle')] : ['kg', 'kg']])}</div></div><input id="f-preis" inputmode="decimal" maxlength="10" autocomplete="off" placeholder="${esc(preisPh(t, f.zuletzt))}" value="${esc(f.preis)}"></div></div>
  ${pfandFeld(t, f, getraenk)}
  ${f.sofort ? '' : `<label class="jede"><span>${t('jede')}<small>${t('jedeHilf')}</small></span><input type="checkbox" role="switch" id="f-jede" ${f.jede ? 'checked' : ''}></label>`}
  <div class="kls">
  ${neu ? '' : `${klapp('wo', 'laden', wahl('laden', [['allgemein', t('allgemein')], ...z.laeden.map(l => [l.id, l.name])], '', 'wo'))}${klapp('wann', 'wannK', wahl('wann', ['diese', 'naechste'].map(w => [w, t(w)]), 'gleich'))}`}
  ${klapp('abteilung', 'abt', `<div class="wahl" id="f-abt" role="group" aria-labelledby="l-abteilung">${abtWahl(z, f)}</div>`)}
  ${klapp('marke', 'marke', `<div class="wahl gleich" role="group" aria-labelledby="l-marke">${MARKEN.map(m => `<button type="button" data-a="marke" data-feld="marke" data-id="${m}" aria-pressed="${f.marke === m}">${markeText(t, { marke: m })}</button>`).join('')}</div>`)}
  ${klapp('rabatt', 'rabatt', `<div class="wahl zwei" role="group" aria-labelledby="l-rabatt">${ARTEN.map(a => `<button type="button" data-a="setz" data-feld="art" data-id="${a}" aria-pressed="${f.art === a && !f.rette}" ${da.arten.includes(a) ? '' : 'hidden'}>${t(a)}</button>`).join('')}</div>
  ${da.rette ? `<button type="button" class="rette" data-a="rette" aria-pressed="${!!f.rette}"><b>${t('rette')}</b> ${t('retteHilf')}</button>` : ''}
  <div id="f-wieviel" ${da.wie ? '' : 'hidden'}>${lab('wie', 'wieF')}${wahl('wie', [['preis', t('wiePreis')], ['prozent', t('wieProzent')]], 'gleich')}</div>
  <div class="zwei" id="f-prozente" ${da.prozent ? '' : 'hidden'}><div class="pz"><label for="f-prozent">${t('prozentF')}</label><input id="f-prozent" inputmode="decimal" maxlength="5" autocomplete="off" value="${esc(f.prozent)}"></div><div class="zahlst"><p class="lab">${t('duZahlst')}</p><output id="f-zahlst" for="f-preis f-prozent">–</output></div></div>
  <div id="f-abmenge" ${da.abMenge ? '' : 'hidden'}><div class="abm" role="group" aria-labelledby="l-abmenge"><p class="lab" id="l-abmenge">${t('abMengeF')}</p><div class="men"><button type="button" data-a="abmenge" data-id="-1" aria-label="${t('weniger')}">−</button><output id="f-abzahl">${f.abMenge}</output><button type="button" data-a="abmenge" data-id="1" aria-label="${t('mehr')}">+</button></div></div>
  <p class="hilf" id="f-abhilf" role="status" ${f.abMenge > f.menge ? '' : 'hidden'}>${t('abMengeFehlt', { n: zeigeZahl(f.menge) })}</p></div>
  <div id="f-coupon" ${da.coupon ? '' : 'hidden'}>${lab('aktiv', 'aktivF')}${wahl('aktiv', [['ja', t('aktivJa')], ['nein', t('aktivNein')]], 'gleich')}
  <label for="f-ab">${t('abF')}</label><input id="f-ab" inputmode="decimal" maxlength="10" autocomplete="off" placeholder="${esc(t('abPh'))}" value="${esc(f.ab)}"></div>`, f.laden === 'allgemein' ? 'hidden' : '')}
  ${f.sofort ? '' : `${klapp('notiz', 'notiz', `<input id="f-notiz" aria-labelledby="l-notiz" maxlength="60" autocomplete="off" placeholder="${esc(t('notizPh'))}" value="${esc(f.notiz)}">`)}
  ${klapp('foto', 'foto', `<p class="hilf">${t('fotoHilf')}</p><div id="f-bild">${bildFeld(z, f)}</div>`)}`}
  </div>
  <div class="fest">${fuss(t, neu, f.sofort)}</div></form>`;
}

export const wegFrage = (t, f) => `<p class="sagt" id="f-sagt" role="status"></p><div class="frage"><p>${t('jedeFrage', { x: esc(f.zeig) })}</p><div class="unten"><button type="button" class="main sec" data-a="wegeinmal">${t(f.wann === 'naechste' ? 'nurNaechste' : 'nurDiese')}</button><button type="button" class="main" data-a="wegimmer">${t('nieMehr')}</button></div></div>`;
