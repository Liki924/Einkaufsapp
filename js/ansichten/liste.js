import { alsDatum, artikelDerWoche, gruppiere, istAlt, ladenVon, mengeText, pfandSumme, plusWochen, preisUndNotiz, reihenfolge, schaetzung, zeigeEuro } from '../logik.js';
import { vollBei } from '../vorrat.js';
import { abzug, inDerListe } from './coupon.js';
import { PLUS, REGLER, TEILEN, esc, markeText, pfandPlus, rabattName, zeile } from './teile.js';

const spanne = w => {
  const f = d => `${d.getDate()}.${d.getMonth() + 1}.`, von = alsDatum(w), bis = alsDatum(w);
  bis.setDate(bis.getDate() + 6);
  return `${f(von)} – ${f(bis)}`;
};

export function kopf(z) {
  const { t } = z, tab = (id, w) => `<button role="tab" data-a="woche" data-id="${id}" aria-selected="${z.ansicht === id}">${t(id)}<small>${spanne(w)}</small></button>`;
  return `<div class="in"><div class="top"><h1>${t('titel')}</h1><div class="rechts">${z.artikel ? `<button class="rund" data-a="teilen" aria-label="${t('teilen')}">${TEILEN}</button>` : ''}<button class="rund" data-a="einst" aria-label="${t('einst')}">${REGLER}</button></div></div>
  <div class="tabs" role="tablist">${tab('diese', z.jetzt)}${tab('naechste', plusWochen(z.jetzt, 1))}</div></div>`;
}

// Offene Sachen der angezeigten Woche als Text zum Verschicken. Leer, wenn nichts offen ist.
export function teilText(z) {
  const { t } = z, offen = artikelDerWoche(z.artikel, z.ansicht, z.jetzt).filter(a => !a.done);
  const punkt = a => {
    const rabatt = a.art === 'normal' ? '' : ` (${rabattName(t, a)}${istAlt(a, z.jetzt) ? `, ${t('alt')}` : ''})`;
    return `• ${a.kg || a.menge > 1 ? `${mengeText(a)} ` : ''}${[a.zeig, a.zusatz, markeText(t, a), preisUndNotiz(t, a)].filter(Boolean).join(', ')}${rabatt}`;
  };
  const teile = [...z.laeden, { id: 'allgemein', name: t('allgemein') }].map(l => {
    const hier = gruppiere(offen.filter(a => ladenVon(a, z.laeden) === l.id), reihenfolge(l, z.abteilungen)).flatMap(([, liste]) => liste);
    return hier.length ? [l.name, ...hier.map(punkt)].join('\n') : '';
  }).filter(Boolean);
  const woche = z.ansicht === 'naechste' ? plusWochen(z.jetzt, 1) : z.jetzt;
  return teile.length ? [`${t('teilTitel')} ${spanne(woche)}`, ...teile].join('\n\n') : '';
}

function kosten(z, offen) {
  const { t } = z, { summe, ohne } = schaetzung(offen, z.artikel);
  if (!summe) return `<p class="kosten"><small>${t('kostenLeer')}</small></p>`;
  const weniger = abzug(z, offen);
  return `<p class="kosten"><b>${t('kosten', { x: zeigeEuro(Math.round((summe - weniger) * 100) / 100) })}</b>${pfandPlus(t, pfandSumme(offen))}${weniger ? `<small>${t('ekWeniger', { x: zeigeEuro(weniger) })}</small>` : ''}${ohne ? `<small>${ohne === 1 ? t('kostenOhne1') : t('kostenOhne', { n: ohne })}</small>` : ''}</p>`;
}

export function liste(z) {
  const { t } = z, diese = z.ansicht === 'diese';
  const da = artikelDerWoche(z.artikel, z.ansicht, z.jetzt), offen = da.filter(a => !a.done), fertig = da.filter(a => a.done);
  const bereich = (laden, name) => {
    const hier = offen.filter(a => ladenVon(a, z.laeden) === laden.id), id = esc(laden.id);
    const coupon = laden.id === 'allgemein' ? '' : inDerListe(z, laden, hier), auf = z.offen[laden.id] ?? (hier.length > 0 || !!coupon);
    const plusText = laden.id === 'allgemein' ? t('plusA') : t('plus', { x: esc(name) });
    return `<section class="bereich"><div class="bk"><button data-a="klapp" data-id="${id}" aria-expanded="${auf}"><i class="pf"></i><h2>${esc(name)}</h2><span class="z">${hier.length || t('leer')}</span></button>
    <button class="plus" data-a="neu" data-id="${id}" aria-label="${plusText}">${PLUS}</button></div>
    ${auf ? `<div class="in-b">${coupon || ''}${gruppiere(hier, reihenfolge(laden, z.abteilungen)).map(([abt, l]) => `<div class="abt"><h3>${esc(z.abt(abt, laden.id))}</h3><button data-a="neu" data-id="${id}" data-abt="${abt}" aria-label="${plusText}, ${esc(z.abt(abt, laden.id))}">${PLUS}</button></div>${l.map(a => zeile(t, a, { haken: diese, alt: istAlt(a, z.jetzt), voll: vollBei(z.bestand, a.name) })).join('')}`).join('')
      || `<button class="link" data-a="neu" data-id="${id}">${plusText}</button>`}${coupon === null ? `<br><button class="link" data-a="ekneu" data-id="${id}">${t('ekNeu')}</button>` : ''}</div>` : ''}</section>`;
  };
  return `${diese && offen.length ? `${kosten(z, offen)}${z.einkauf ? '' : `<button class="main" data-a="start">${t('start')}</button>`}` : ''}
  ${bereich({ id: 'allgemein' }, t('allgemein'))}${z.laeden.map(l => bereich(l, l.name)).join('')}
  <button class="link neu" data-a="neuladen">${t('neuLaden')}</button><br><button class="link neu" data-a="verlauf">${t('verlauf')}</button>
  ${fertig.length ? `<details class="erl" id="erl" ${z.offen._erl ? 'open' : ''}><summary><i class="pf"></i>${t('erledigt')} (${fertig.length})</summary>${fertig.map(a => zeile(t, a, { haken: diese })).join('')}</details>` : ''}`;
}
