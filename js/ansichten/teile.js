import { brauchtApp, mengeFehlt, mengeText, preisUndNotiz, zeigeEuro, zeigeZahl } from '../logik.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
export const PLUS = svg('M12 5v14M5 12h14'), REGLER = svg('M4 7h9M17 7h3M4 17h3M11 17h9M15 4.8v4.4M9 14.8v4.4'), HAKEN = svg('m5 12.5 4.5 4.5L19 7.5'), RUECK = svg('M14.5 5l-7 7 7 7'), ZU = svg('M6 6l12 12M18 6 6 18'), TEILEN = svg('M12 15V3.5M7.5 8 12 3.5 16.5 8M7 11.5H5.5v9h13v-9H17'), GRIFF = svg('M5 7.5h14M5 12h14M5 16.5h14'), KORB = svg('M3 4h2.5l2.2 11h10l2-8H6.3M9 19.5h.01M16.5 19.5h.01'), REGAL = svg('M4 3v18M20 3v18M4 11h16M4 19h16M8 11V6h4v5M14 19v-4h3v4');

export const pfandPlus = (t, n, klasse = 'pf0') => n ? `<span class="${klasse}">${t('pfandPlus', { x: zeigeEuro(n) })}</span>` : '';
export const markeText = (t, a) => a.marke ? t(a.marke === 'eigen' ? 'eigenmarke' : 'marke') : '';
export const abWert = (t, a) => a.ab ? ` ${t('ab', { x: zeigeEuro(a.ab) })}` : '';
export const rabattName = (t, a) => mengeFehlt(a)
  ? `${a.art === 'angebot' ? '' : `${t(a.art)} `}${a.mengenPreis ? t('abStueckJe', { n: a.abMenge, x: zeigeEuro(a.mengenPreis) }) : t('abStueck', { n: a.abMenge })}${a.prozent ? ` −${zeigeZahl(a.prozent)} %` : ''}${abWert(t, a)}`
  : `${t(a.rette ? 'rette' : a.art)}${a.prozent ? ` −${zeigeZahl(a.prozent)} %` : ''}${abWert(t, a)}`;
export const anzahl = (t, n) => n === 1 ? t('sache1') : t('sachen', { n });
export const kopfzeile = (t, titel) => `<div class="bt"><button type="button" data-a="rueck" aria-label="${t('zurueckK')}">${RUECK}</button><h2>${esc(titel)}</h2><button type="button" data-a="raus" aria-label="${t('schliessen')}">${ZU}</button></div>`;

// Die Bilddaten setzt app.js ein, sobald sie geladen sind
export const bildKnopf = (t, a) => a.bild ? `<button class="bk-bild" data-a="bild" data-id="${esc(a.id)}" aria-label="${t('bildZeig', { x: esc(a.zeig) })}"><img data-bild="${esc(a.bild)}" alt=""></button>` : '';
export const bildGross = (t, a) => `${kopfzeile(t, a.zeig)}<img class="gross-bild" data-bild="${esc(a.bild)}" alt="${esc(a.zeig)}">`;

// opt: {haken, alt, voll}
export function zeile(t, a, opt) {
  const info = [a.zusatz, markeText(t, a), preisUndNotiz(t, a, true), opt.voll && t('zuhauseVoll'), a.jede && t('jedeKlein'), a.von && t('von', { x: a.von })].filter(Boolean).join(', ');
  const tag = a.art !== 'normal'
    ? `<span class="tag ${a.art} ${opt.alt ? 'alt' : ''} ${mengeFehlt(a) ? 'fehlt' : ''}">${rabattName(t, a)}${opt.alt ? `, ${t('alt')}` : brauchtApp(a.art) && !a.aktiv && !a.done ? `, ${t('nichtAktiv')}` : ''}</span>`
    : '';
  const id = esc(a.id), n = esc(a.zeig);
  return `<div class="row ${a.done ? 'done' : ''}" data-wisch="${id}">${opt.haken ? `<button class="chk" data-a="hake" data-id="${id}" aria-label="${t(a.done ? 'zurueck' : 'abhaken', { x: n })}"><i>${HAKEN}</i></button>` : ''}
  <button class="txt" data-a="aendern" data-id="${id}"><b>${n}</b>${a.kg || a.menge > 1 ? ` <span class="mg">${mengeText(a, '×')}</span>` : ''}${tag}${info ? `<small>${esc(info)}</small>` : ''}</button>${bildKnopf(t, a)}</div>`;
}

// oben: was über den Knöpfen steht
export const seitenLeiste = ({ t, seite }, oben = '') => `<nav class="nav">${oben}<div class="in">${[['liste', KORB, 'einkaufen'], ['inventur', REGAL, 'inventur']].map(([id, bild, k]) => `<button data-a="seite" data-id="${id}" ${seite === id ? 'aria-current="page"' : ''}>${bild}${t(k)}</button>`).join('')}</div></nav>`;

export const wischKnopf = t => `<button class="wisch-weg"><span>${t('loeschen')}</span></button>`;

// Nachfrage, wenn etwas Volles auf die Liste soll. ware: Eintrag aus der Inventur
export function vollFrage(t, ware) {
  const d = new Date(ware.ts);
  return `<p class="warn"><b>${t('vollFrage')}</b>${t('vollText')}</p><p class="hilf">${t('vollSeit', { x: esc(ware.zeig), y: `${d.getDate()}.${d.getMonth() + 1}.` })}</p>
  <div class="unten halb"><button type="button" class="main" data-a="dochkein">${t('dochKein')}</button><button type="button" class="main sec" data-a="trotzdem">${t('trotzdem')}</button></div>`;
}
