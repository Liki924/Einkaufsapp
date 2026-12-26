import { gruppiere, reihenfolge } from '../logik.js';
import { STAENDE } from '../vorrat.js';
import { abtWahl } from './formular.js';
import { REGLER, esc, kopfzeile } from './teile.js';

export const kopf = ({ t }) => `<div class="in"><div class="top stand"><h1>${t('inventur')}</h1><button class="rund" data-a="einst" aria-label="${t('einst')}">${REGLER}</button></div></div>`;

const knoepfe = (t, aktion, key, stand) => STAENDE.map(s => `<button type="button" data-a="${aktion}" data-feld="stand" data-id="${s}" ${key ? `data-key="${esc(key)}"` : ''} aria-pressed="${stand === s}">${t('st_' + s)}</button>`).join('');

export function inventur(z) {
  const { t } = z, waren = [...z.bestand].sort((a, b) => a.zeig.localeCompare(b.zeig, z.sprache));
  // Abteilungen, die es nur in einem Laden gibt, sind hier auch dabei
  const order = reihenfolge({ id: 'allgemein' }, z.abteilungen.filter(e => !e.weg).map(e => ({ ...e, laden: null })));
  const ware = w => `<div class="iv"><button data-a="ware" data-key="${esc(w.key)}"><b>${esc(w.zeig)}</b>${w.offen ? `<small>${t('aufListe')}</small>` : ''}${w.zusatz ? `<small class="orig">${esc(w.zusatz)}</small>` : ''}</button><div class="st" role="group" aria-label="${esc(w.zeig)}">${knoepfe(t, 'stand', w.key, w.stand)}</div></div>`;
  return `${waren.length ? gruppiere(waren, order).map(([abt, l]) => `<section><div class="abt"><h3>${esc(z.abt(abt))}</h3></div>${l.map(ware).join('')}</section>`).join('') : `<p class="still">${t('vorratLeer')}</p>`}
  <button class="link neu" data-a="wareneu">${t('wareNeu')}</button>`;
}

// f: { key, zeig, laden: 'allgemein', abt, stand }. Ohne key wird etwas Neues dazugeschrieben.
export const wareBlatt = (z, f) => {
  const { t } = z, neu = !f.key;
  return `<form id="f-ware" novalidate>${kopfzeile(t, neu ? t('wareNeu') : f.zeig)}
  ${neu ? `<label for="v-name">${t('name')}</label><input id="v-name" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="${esc(t('namePh'))}">
  <p class="lab">${t('standF')}</p><div class="st" role="group" aria-label="${t('standF')}">${knoepfe(t, 'setz', '', f.stand)}</div>` : ''}
  <p class="lab" id="l-abt">${t('abt')}</p><div class="wahl" id="f-abt" role="group" aria-labelledby="l-abt">${abtWahl(z, f)}</div>
  <div class="fest"><p class="sagt" id="v-sagt" role="status"></p><div class="unten"><button class="main">${t(neu ? 'eintragen' : 'speichern')}</button>${neu ? `<button type="button" class="main sec" data-a="zu">${t('fertig')}</button>` : `<button type="button" class="main sec" data-a="wareweg">${t('wareWeg')}</button>`}</div></div></form>`;
};
