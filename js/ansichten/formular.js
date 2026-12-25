import { ARTEN, brauchtApp, reihenfolge, zeigeEuro } from '../logik.js';
import { esc, kopfzeile } from './teile.js';

export function abtWahl(z, f) {
  const { t } = z, laden = z.laeden.find(l => l.id === f.laden) ?? { id: 'allgemein' };
  return `${reihenfolge(laden, z.abteilungen).map(a => `<button type="button" data-a="setz" data-feld="abt" data-id="${esc(a)}" aria-pressed="${f.abt === a}">${esc(z.abt(a))}</button>`).join('')}
  <button type="button" class="leer" data-a="abtneu">+ ${t('abtNeu')}</button>`;
}

export const bildFeld = ({ t }, f) => `${f.bildNeu || f.bild ? `<img class="vorschau" ${f.bildNeu ? `src="${esc(f.bildNeu)}"` : `data-bild="${esc(f.bild)}"`} alt="">` : ''}<div class="bildk"><label class="main sec">${t(f.bildNeu || f.bild ? 'bildAnders' : 'bildDazu')}<input type="file" id="f-datei" accept="image/*"></label>${f.bildNeu || f.bild ? `<button type="button" class="link" data-a="bildweg">${t('bildWeg')}</button>` : ''}</div>`;

export const preisPh = (t, zuletzt) => zuletzt ? t('zuletzt', { x: zeigeEuro(zuletzt) }) : t('preisPh');

// f: Entwurf des Artikels. Mit f.id wird geändert, ohne wird neu eingetragen.
export function formular(z, f) {
  const { t } = z, laden = z.laeden.find(l => l.id === f.laden), neu = !f.id;
  const wahl = (feld, werte, klasse = '') => `<div class="wahl ${klasse}" role="group" aria-labelledby="l-${feld}">${werte.map(([w, name]) => `<button type="button" data-a="setz" data-feld="${feld}" data-id="${esc(w)}" aria-pressed="${f[feld] === w}">${esc(name)}</button>`).join('')}</div>`;
  const lab = (feld, k) => `<p class="lab" id="l-${feld}">${t(k)}</p>`;
  const titel = neu ? (laden ? t('bei', { x: laden.name }) : t('allgemein')) : t('aendern');
  return `<form id="f-artikel" novalidate>${kopfzeile(t, titel).replace('data-a="zu"', 'type="button" data-a="zu"')}
  <label for="f-name">${t('name')}</label><input id="f-name" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="${esc(t('namePh'))}" value="${esc(f.name)}">
  <div class="mp"><div><p class="lab">${t('menge')}</p><div class="men"><button type="button" data-a="menge" data-id="-1" aria-label="${t('weniger')}">−</button><output id="f-menge">${esc(f.menge)}</output><button type="button" data-a="menge" data-id="1" aria-label="${t('mehr')}">+</button></div></div>
  <div><label for="f-preis">${t('preis')}</label><input id="f-preis" inputmode="decimal" maxlength="10" autocomplete="off" placeholder="${esc(preisPh(t, f.zuletzt))}" value="${esc(f.preis)}"></div></div>
  <label for="f-notiz">${t('notiz')}</label><input id="f-notiz" maxlength="60" autocomplete="off" placeholder="${esc(t('notizPh'))}" value="${esc(f.notiz)}">
  <label class="jede"><span>${t('jede')}<small>${t('jedeHilf')}</small></span><input type="checkbox" role="switch" id="f-jede" ${f.jede ? 'checked' : ''}></label>
  ${lab('abt', 'abt')}<div class="wahl" id="f-abt" role="group" aria-labelledby="l-abt">${abtWahl(z, f)}</div>
  ${neu ? '' : `${lab('laden', 'wo')}${wahl('laden', [['allgemein', t('allgemein')], ...z.laeden.map(l => [l.id, l.name])])}${lab('wann', 'wann')}${wahl('wann', ['diese', 'naechste'].map(w => [w, t(w)]), 'gleich')}`}
  <div id="f-rabatt" ${f.laden === 'allgemein' ? 'hidden' : ''}>${lab('art', 'art')}${wahl('art', ARTEN.map(a => [a, t(a)]), 'zwei')}
  <div id="f-coupon" ${brauchtApp(f.art) ? '' : 'hidden'}>${lab('aktiv', 'aktivF')}${wahl('aktiv', [['ja', t('aktivJa')], ['nein', t('aktivNein')]], 'gleich')}
  <label for="f-ab">${t('abF')}</label><input id="f-ab" inputmode="decimal" maxlength="10" autocomplete="off" placeholder="${esc(t('abPh'))}" value="${esc(f.ab)}"></div></div>
  <p class="lab">${t('bildF')}</p><div id="f-bild">${bildFeld(z, f)}</div>
  <div class="fest"><p class="sagt" id="f-sagt" role="status"></p><div class="unten"><button class="main">${t(neu ? 'eintragen' : 'speichern')}</button>
  <button type="button" class="main sec" data-a="${neu ? 'fertig' : 'weg'}">${t(neu ? 'fertig' : 'loeschen')}</button></div></div></form>`;
}

export const wegFrage = (t, f) => `<p class="sagt" id="f-sagt" role="status"></p><div class="frage"><p>${t('jedeFrage', { x: esc(f.zeig) })}</p><div class="unten"><button type="button" class="main sec" data-a="wegeinmal">${t(f.wann === 'naechste' ? 'nurNaechste' : 'nurDiese')}</button><button type="button" class="main" data-a="wegimmer">${t('nieMehr')}</button></div></div>`;
