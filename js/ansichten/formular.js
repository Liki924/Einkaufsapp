import { ARTEN, brauchtApp, hatPreisrabatt, reihenfolge, zeigeEuro, zeigeZahl } from '../logik.js';
import { esc, kopfzeile } from './teile.js';

export function abtWahl(z, f) {
  const { t } = z, laden = z.laeden.find(l => l.id === f.laden) ?? { id: 'allgemein' };
  return `${reihenfolge(laden, z.abteilungen).map(a => `<button type="button" data-a="setz" data-feld="abt" data-id="${esc(a)}" aria-pressed="${f.abt === a}">${esc(z.abt(a, laden.id))}</button>`).join('')}
  <button type="button" class="leer" data-a="abtneu">+ ${t('abtNeu')}</button>`;
}

export const bildFeld = ({ t }, f) => `${f.bildNeu || f.bild ? `<img class="vorschau" ${f.bildNeu ? `src="${esc(f.bildNeu)}"` : `data-bild="${esc(f.bild)}"`} alt="">` : ''}<div class="bildk"><label class="main sec">${t(f.bildNeu || f.bild ? 'bildAnders' : 'bildDazu')}<input type="file" id="f-datei" accept="image/*"></label>${f.bildNeu || f.bild ? `<button type="button" class="link" data-a="bildweg">${t('bildWeg')}</button>` : ''}</div>`;

export const preisPh = (t, zuletzt) => zuletzt ? t('zuletzt', { x: zeigeEuro(zuletzt) }) : t('preisPh');
export const mengeLabel = (t, kg) => t(kg ? 'mengeKg' : 'menge');

export const fuss = (t, neu) => `<p class="sagt" id="f-sagt" role="status"></p><div class="unten"><button class="main">${t(neu ? 'eintragen' : 'speichern')}</button>
  <button type="button" class="main sec" data-a="${neu ? 'fertig' : 'weg'}">${t(neu ? 'fertig' : 'loeschen')}</button></div>`;

// f: Entwurf des Artikels. Mit f.id wird geändert, ohne wird neu eingetragen.
export function formular(z, f) {
  const { t } = z, laden = z.laeden.find(l => l.id === f.laden), neu = !f.id, kg = f.einheit === 'kg';
  const knoepfe = (feld, werte) => werte.map(([w, name]) => `<button type="button" data-a="setz" data-feld="${feld}" data-id="${esc(w)}" aria-pressed="${f[feld] === w}">${esc(name)}</button>`).join('');
  const wahl = (feld, werte, klasse = '') => `<div class="wahl ${klasse}" role="group" aria-labelledby="l-${feld}">${knoepfe(feld, werte)}</div>`;
  const lab = (feld, k) => `<p class="lab" id="l-${feld}">${t(k)}</p>`;
  const titel = neu ? (laden ? t('bei', { x: laden.name }) : t('allgemein')) : t('aendern');
  return `<form id="f-artikel" novalidate>${kopfzeile(t, titel)}
  <label for="f-name">${t('name')}</label><input id="f-name" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="${esc(t('namePh'))}" value="${esc(f.name)}">
  <div class="zwei"><div><p class="lab" id="l-menge">${mengeLabel(t, kg)}</p><div class="men"><button type="button" data-a="menge" data-id="-1" aria-label="${t('weniger')}">−</button><output id="f-menge">${zeigeZahl(f.menge)}</output><button type="button" data-a="menge" data-id="1" aria-label="${t('mehr')}">+</button></div></div>
  <div><div class="pk"><label for="f-preis">${t('preis')}</label><div class="sr" role="group" aria-label="${t('einheit')}">${knoepfe('einheit', [['stk', t('stueck')], ['kg', 'kg']])}</div></div><input id="f-preis" inputmode="decimal" maxlength="10" autocomplete="off" placeholder="${esc(preisPh(t, f.zuletzt))}" value="${esc(f.preis)}"></div></div>
  <div id="f-rabatt" ${f.laden === 'allgemein' ? 'hidden' : ''}>${lab('art', 'art')}${wahl('art', ARTEN.map(a => [a, t(a)]), 'zwei')}
  <div id="f-wieviel" ${hatPreisrabatt(f.art) ? '' : 'hidden'}>${lab('wie', 'wieF')}${wahl('wie', [['preis', t('wiePreis')], ['prozent', t('wieProzent')]], 'gleich')}
  <div class="zwei" id="f-prozente" ${f.wie === 'prozent' ? '' : 'hidden'}><div class="pz"><label for="f-prozent">${t('prozentF')}</label><input id="f-prozent" inputmode="decimal" maxlength="5" autocomplete="off" value="${esc(f.prozent)}"></div><div class="zahlst"><p class="lab">${t('duZahlst')}</p><output id="f-zahlst" for="f-preis f-prozent">–</output></div></div></div>
  <div id="f-coupon" ${brauchtApp(f.art) ? '' : 'hidden'}>${lab('aktiv', 'aktivF')}${wahl('aktiv', [['ja', t('aktivJa')], ['nein', t('aktivNein')]], 'gleich')}
  <label for="f-ab">${t('abF')}</label><input id="f-ab" inputmode="decimal" maxlength="10" autocomplete="off" placeholder="${esc(t('abPh'))}" value="${esc(f.ab)}"></div></div>
  <label for="f-notiz">${t('notiz')}</label><input id="f-notiz" maxlength="60" autocomplete="off" placeholder="${esc(t('notizPh'))}" value="${esc(f.notiz)}">
  <label class="jede"><span>${t('jede')}<small>${t('jedeHilf')}</small></span><input type="checkbox" role="switch" id="f-jede" ${f.jede ? 'checked' : ''}></label>
  ${lab('abt', 'abt')}<div class="wahl" id="f-abt" role="group" aria-labelledby="l-abt">${abtWahl(z, f)}</div>
  ${neu ? '' : `${lab('laden', 'wo')}${wahl('laden', [['allgemein', t('allgemein')], ...z.laeden.map(l => [l.id, l.name])])}${lab('wann', 'wann')}${wahl('wann', ['diese', 'naechste'].map(w => [w, t(w)]), 'gleich')}`}
  <p class="lab">${t('bildF')}</p><div id="f-bild">${bildFeld(z, f)}</div>
  <div class="fest">${fuss(t, neu)}</div></form>`;
}

export const wegFrage = (t, f) => `<p class="sagt" id="f-sagt" role="status"></p><div class="frage"><p>${t('jedeFrage', { x: esc(f.zeig) })}</p><div class="unten"><button type="button" class="main sec" data-a="wegeinmal">${t(f.wann === 'naechste' ? 'nurNaechste' : 'nurDiese')}</button><button type="button" class="main" data-a="wegimmer">${t('nieMehr')}</button></div></div>`;
