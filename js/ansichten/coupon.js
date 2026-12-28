// Coupon auf den ganzen Einkauf: „5 € ab 40 €“. Gehört zu einem Laden und einer Woche.
import { artikelDerWoche, couponDer, couponStand, ladenVon, ohneApp, plusWochen, schaetzung, zeigeEuro } from '../logik.js';
import { abWert, esc, kopfzeile } from './teile.js';

export const wocheVon = z => z.ansicht === 'naechste' ? plusWochen(z.jetzt, 1) : z.jetzt;
export const couponName = (t, c) => `${t('coupon')} ${zeigeEuro(c.wert)}${abWert(t, c)}`;
// Der Coupon eines Ladens und wie weit man mit diesen Sachen ist. null ohne Coupon
export function standVon(z, laden, woche, sachen) {
  const c = couponDer(laden, woche);
  return c && { ...c, ...couponStand(c, schaetzung(sachen, z.artikel, laden.id)) };
}
const ohneText = (t, s) => s.ohne ? `, ${t('ohnePreis', { n: s.ohne })}` : '';
export const standText = (t, s) => s.ab ? (s.fehlt ? t('nochEtwa', { x: zeigeEuro(s.fehlt) }) + ohneText(t, s) : t('erreicht')) : '';
export const summeText = (t, s) => t('deinEinkauf', { x: zeigeEuro(s.summe) }) + ohneText(t, s);

export function inDerListe(z, laden, hier) {
  const { t } = z, s = standVon(z, laden, wocheVon(z), hier);
  return s && `<button class="ek" data-a="ek" data-id="${esc(laden.id)}"><span class="tag coupon">${couponName(t, s)}</span><small>${standText(t, s)}</small></button>`;
}
// Was die Coupons von der Summe der offenen Sachen abziehen
export const abzug = (z, offen) => z.laeden.reduce((n, l) => n + (standVon(z, l, wocheVon(z), offen.filter(a => ladenVon(a, z.laeden) === l.id))?.weniger ?? 0), 0);

export function couponSeite(z, laden, f) {
  const { t } = z;
  const wahl = (feld, werte) => `<div class="wahl gleich" role="group" aria-labelledby="l-${feld}">${werte.map(([w, name]) => `<button type="button" data-a="ekwahl" data-feld="${feld}" data-id="${w}" aria-pressed="${f[feld] === w}">${t(name)}</button>`).join('')}</div>`;
  const feld = (id, name, wert, platz) => `<div><label for="${id}">${t(name)}</label><input id="${id}" inputmode="decimal" maxlength="10" autocomplete="off" enterkeyhint="done" value="${wert ? zeigeEuro(wert) : ''}" placeholder="${t(platz)}"></div>`;
  return `<form id="f-ek" novalidate>${kopfzeile(t, t('ekBei', { x: esc(laden.name) }))}
  <p class="hilf">${t('ekHilf')}</p>
  <div class="zwei">${feld('c-wert', 'ekWert', f.wert, 'ekWertPh')}${feld('c-ab', 'ekAb', f.ab, 'ekAbPh')}</div>
  <p class="lab" id="l-wann">${t('wannK')}</p>${wahl('wann', [['diese', 'diese'], ['naechste', 'naechste']])}
  ${ohneApp(laden.id) ? '' : `<p class="lab" id="l-aktiv">${t('aktivF')}</p>${wahl('aktiv', [['ja', 'aktivJa'], ['nein', 'aktivNein']])}`}
  <div class="fest"><p class="sagt" id="c-sagt" role="status"></p><div class="unten"><button class="main">${t('speichern')}</button>${f.alt ? `<button type="button" class="main sec" data-a="ekweg">${t('loeschen')}</button>` : ''}</div></div></form>`;
}
