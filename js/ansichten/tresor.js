// Alles rund um den Schlüssel des Haushalts: einrichten, aufschließen, einladen, Notfall-Code
import { esc, kopfzeile } from './teile.js';

// Was gebraucht wird, bevor die Liste zu sehen ist. text: Einladung oder Notfall-Code einfügen
const SEITEN = {
  kein: { titel: 'nichtFrei', hilf: 'nichtFreiHilf', text: 'einlF', knopf: 'beitreten' },
  schluessel: { titel: 'zuT', hilf: 'zuHilf', text: 'einlCodeF', knopf: 'aufmachen' },
  passwort: { titel: 'pwT', hilf: 'pwHilf', knopf: 'aufmachen', pw: true },
  neu: { titel: 'neuT', hilf: 'neuHilf', knopf: 'einrichten', pw: true }
};
export const gesperrt = konto => konto?.haushalt === null ? 'kein' : SEITEN[konto?.tresor] ? konto.tresor : null;

// Die E-Mail steht unsichtbar mit drin, damit das Handy das richtige Passwort vorschlägt
const pwFeld = (t, konto) => `<input type="email" autocomplete="username" value="${esc(konto.email)}" readonly hidden><label for="x-pw">${t('passwort')}</label><input id="x-pw" type="password" autocomplete="current-password">`;

export function zuSeite({ t, konto }) {
  const s = SEITEN[gesperrt(konto)];
  return `<form id="f-tresor" class="login" novalidate><h2>${t(s.titel)}</h2><p class="hilf">${t(s.hilf)}</p>
  ${s.text ? `<label for="x-text">${t(s.text)}</label><textarea id="x-text" rows="3" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${t('einlPh')}"></textarea>` : ''}
  ${s.pw || !konto.hatPw ? pwFeld(t, konto) : ''}
  <p class="sagt f" id="x-sagt" role="status"></p><button class="main">${t(s.knopf)}</button>
  <p class="hilf" style="margin-top:24px">${esc(konto.email)}</p><button type="button" class="link" data-a="abmelden">${t('abmelden')}</button></form>`;
}

const codeBlock = code => `<p class="code">${code.split('-').map(x => `<span>${x}</span>`).join('')}</p>`;
export const codeSeite = (t, code) => `<div class="login"><h2>${t('codeT')}</h2><p class="hilf">${t('codeNeu')}</p>${codeBlock(code)}<p class="hilf">${t('codeHilf')}</p>
  <button class="main sec" data-a="codekopie">${t('kopieren')}</button><button class="main" data-a="codeda">${t('codeDa')}</button></div>`;
export const codeBlatt = (t, code) => `${kopfzeile(t, t('codeT'))}${codeBlock(code)}<p class="hilf">${t('codeHilf')}</p><button class="main sec" style="margin-top:16px" data-a="codekopie">${t('kopieren')}</button>`;

// text: fertige Einladung, null solange sie entsteht. fehler: warum es nicht geklappt hat
export const einladung = (t, text, fehler) => `${kopfzeile(t, t('einladen'))}<p class="hilf">${t('einlHilf')}</p>
  ${fehler ? `<p class="sagt f" role="status">${t(fehler)}</p>` : text ? `<div class="unten halb"><button class="main" data-a="einlteilen">${t('einlTeilen')}</button><button class="main sec" data-a="einlkopie">${t('kopieren')}</button></div>` : `<p class="sagt" role="status">${t('moment')}</p>`}
  <p class="hilf" style="margin-top:16px">${t('einlSicher')}</p>`;

export const dichtSeite = ({ t, konto }) => `<form id="f-dicht" novalidate>${kopfzeile(t, t('dichtT'))}<p class="hilf">${t('dichtHilf')}</p>
  <ul class="punkte"><li>${t('dicht1')}</li><li>${t('dicht2')}</li><li>${t('dicht3')}</li></ul>${pwFeld(t, konto)}
  <p class="sagt f" id="x-sagt" role="status"></p><button class="main">${t('dichtAn')}</button></form>`;

// Einschalten bei einer bestehenden Liste steht absichtlich nicht da, bis die App für andere aufgeht: Es lässt sich nicht zurücknehmen.
// Der Rest ist noch da: Ein Knopf mit data-a="dichtseite" bei konto.tresor 'alt' öffnet dichtSeite.
export const einstTeil = ({ t, konto }) => konto?.tresor === 'offen' ? `<section><h3>${t('haushalt')}</h3><p class="hilf">${t('dichtJa')}</p><button class="main sec" style="margin-top:12px" data-a="einladen">${t('einladen')}</button><button class="link" data-a="code">${t('codeZeigen')}</button></section>` : '';
