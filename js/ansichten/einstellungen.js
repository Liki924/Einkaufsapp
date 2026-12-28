import { ABTEILUNGEN, abtGrundname, ohneApp, reihenfolge } from '../logik.js';
import { einstTeil } from './tresor.js';
import { GRIFF, esc, kopfzeile } from './teile.js';

// liste: 'laeden' oder die id des Ladens, dessen Abteilungen sortiert werden
const griff = (t, name) => `<button class="griff" aria-label="${t('zieh', { x: esc(name) })}">${GRIFF}</button>`;

// Erscheint, sobald etwas geändert ist. Die Frage kommt dazu, wenn jemand ohne Speichern weg will.
const leiste = t => `<div class="fest e-fest" id="e-fest" hidden><p class="warn" id="e-frage"><b>${t('speichernFrage')}</b></p><p class="sagt f" id="e-sagt" role="status"></p><div class="unten"><button class="main" data-a="speichern">${t('speichern')}</button><button class="main sec" data-a="verwerfen">${t('verwerfen')}</button></div></div>`;

// Läden erst, wenn die Liste geladen ist: Sonst würden die Start-Läden die echten überschreiben
export function einstellungen(z) {
  const { t } = z;
  return `${kopfzeile(t, t('einst'))}
  <p class="lab">${t('sprache')}</p><div class="wahl gleich"><button data-a="sprache" data-id="de" aria-pressed="${z.sprache === 'de'}">Deutsch</button><button data-a="sprache" data-id="sq" aria-pressed="${z.sprache === 'sq'}">Shqip</button></div>
  <label for="s-name">${t('deinName')}</label><input id="s-name" maxlength="30" autocomplete="given-name" value="${esc(z.name)}"><p class="hilf">${t('nameHilf')}</p>
  ${z.artikel ? `<section><h3>${t('laeden')}</h3><p class="hilf">${t('ladenHilf')}</p><div class="sortier" data-liste="laeden">${z.laeden.map(l => `<div class="ord"><button data-a="laden" data-id="${esc(l.id)}">${esc(l.name)}</button>${griff(t, l.name)}</div>`).join('')}</div>${ladenNeu(z)}</section>` : ''}
  ${einstTeil(z)}
  ${z.konto ? `<section><h3>${t('konto')}</h3><p class="hilf">${esc(z.konto.email)}</p><div id="s-ab"><button class="link rot" data-a="abfrage">${t('abmelden')}</button></div></section>` : ''}${leiste(t)}`;
}
export const abfrage = t => `<div class="frage"><p>${t('abmeldenFrage')}</p><div class="unten"><button class="main sec" data-a="bleib">${t('schliessen')}</button><button class="main" data-a="abmelden">${t('abmelden')}</button></div></div>`;

export const ladenNeu = ({ t }) => `<form id="f-laden" class="bwf"><label for="l-neu" style="margin:0">${t('neuLaden')}<input id="l-neu" maxlength="30" autocomplete="off" placeholder="${esc(t('ladenName'))}"></label><button class="main">${t('eintragen')}</button></form><p class="sagt f" id="l-sagt" role="status"></p>`;
export const ladenDazu = z => kopfzeile(z.t, z.t('neuLaden')) + ladenNeu(z);

// Neue Abteilung in Laden l
export function abtDazu(z, l) {
  const { t } = z, r = reihenfolge(l, z.abteilungen);
  return `<form id="f-abteilung" data-laden="${esc(l.id)}" novalidate>${kopfzeile(t, t('abtDazu'))}
  <label for="n-name">${t('abtName')}</label><input id="n-name" maxlength="40" autocomplete="off" placeholder="${esc(t('abtPh'))}">
  <label for="n-nach">${t('abtNach')}</label><select id="n-nach"><option value="">${t('ganzVorn')}</option>${r.map(a => `<option value="${esc(a)}" ${a === r.at(-2) ? 'selected' : ''}>${t('nach', { x: esc(z.abt(a, l.id)) })}</option>`).join('')}</select>
  <p class="lab" id="l-gilt">${t('gilt')}</p><div class="wahl gleich" role="group" aria-labelledby="l-gilt"><button type="button" data-a="gilt" data-id="${esc(l.id)}" aria-pressed="true">${t('nurBei', { x: esc(l.name) })}</button><button type="button" data-a="gilt" data-id="" aria-pressed="false">${t('alleLaeden')}</button></div>
  <p class="sagt f" id="n-sagt" role="status"></p><button class="main">${t('eintragen')}</button></form>`;
}
// Abteilung id umbenennen oder löschen, aufgerufen von der Seite des Ladens l. Namen gelten nur dort.
export function abtSeite(z, id, l, frage) {
  const { t } = z, grund = abtGrundname(id, z.abteilungen, t), eingebaut = ABTEILUNGEN.includes(id), anders = grund && z.abteilungen.some(e => e.id === id && e.laden === l.id), daten = `data-id="${esc(id)}" data-laden="${esc(l.id)}"`;
  return `<form id="f-abtname" ${daten} novalidate>${kopfzeile(t, z.abt(id, l.id))}
  <label for="n-name">${t('abtName')}</label><input id="n-name" maxlength="40" autocomplete="off" value="${esc(z.abt(id, l.id))}"><p class="hilf">${t(grund ? 'giltName' : 'giltNur', { x: esc(l.name) })}</p>
  <p class="sagt f" id="n-sagt" role="status"></p><button class="main">${t('speichern')}</button></form>
  ${anders ? `<button class="link" data-a="abtalt" ${daten}>${t('abtAlt', { x: esc(grund) })}</button><br>` : ''}
  ${frage ? `<div class="frage"><p>${t('abtWegFrage')}</p>${grund ? `<button class="main" data-a="abtweg" ${daten}>${t('abtWegHier', { x: esc(l.name) })}</button><button class="main" data-a="abtueberall" ${daten}>${t('abtWegAlle')}</button><button class="main sec" data-a="bleib">${t('behalten')}</button>`
    : `<div class="unten"><button class="main sec" data-a="bleib">${t('behalten')}</button><button class="main" data-a="abtweg" ${daten}>${t('loeschen')}</button></div>`}</div>`
    : !eingebaut ? `<button class="link rot" data-a="abtfrage" ${daten}>${t('abtWeg')}</button>` : ''}`;
}

export function ladenSeite(z, l, frage) {
  const { t } = z, r = reihenfolge(l, z.abteilungen), id = esc(l.id);
  return `${kopfzeile(t, l.name)}
  <label for="l-name">${t('ladenName')}</label><input id="l-name" data-id="${id}" maxlength="30" autocomplete="off" value="${esc(l.name)}">
  ${ohneApp(l.id) ? '' : `<label for="l-app">${t('appF')}</label><input id="l-app" data-id="${id}" maxlength="30" autocomplete="off" placeholder="${esc(t('appVon', { x: l.name }))}" value="${esc(l.app ?? '')}"><p class="hilf">${t('appHilf')}</p>`}
  <section><h3>${t('reihe')}</h3><p class="hilf">${t('reiheHilf')}</p><div class="sortier" data-liste="${id}">${r.map(a => `<div class="ord"><button data-a="abt" data-id="${esc(a)}" data-laden="${id}">${esc(z.abt(a, l.id))}${abtGrundname(a, z.abteilungen, t) === null ? `<small>${t('nurHier')}</small>` : ''}</button>${griff(t, z.abt(a, l.id))}</div>`).join('')}</div>
  <button class="main sec" style="margin-top:14px" data-a="abtseite" data-laden="${id}">${t('abtDazu')}</button></section>
  ${frage ? `<div class="frage"><p>${t('ladenWegFrage')}</p><div class="unten"><button class="main sec" data-a="bleib">${t('behalten')}</button><button class="main" data-a="ladenweg" data-id="${id}">${t('loeschen')}</button></div></div>`
    : `<button class="link rot" style="margin-top:12px" data-a="ladenfrage" data-id="${id}">${t('ladenWeg')}</button>`}${leiste(t)}`;
}
