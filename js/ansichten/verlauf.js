import { kaufLaden, mengeFehlt, preisText, preisverlauf, zeigeEuro } from '../logik.js';
import { esc, kopfzeile, markeText, rabattName } from './teile.js';

const datum = ts => { const d = new Date(ts); return `${d.getDate()}.${d.getMonth() + 1}.${String(d.getFullYear()).slice(2)}`; };

export function verlauf(z) {
  const { t } = z, name = a => z.laeden.find(l => l.id === kaufLaden(a))?.name ?? t('allgemein');
  const waren = preisverlauf(z.artikel).sort((a, b) => a.eintraege[0].zeig.localeCompare(b.eintraege[0].zeig, z.sprache) || (a.eintraege[0].marke ?? '').localeCompare(b.eintraege[0].marke ?? ''));
  const alle = e => e.zusammen && e.menge > 1 ? t('nStueck', { n: e.menge }) : '';
  const anders = m => m === null ? '' : m === 0 ? t('preisGleich') : `${m > 0 ? '+' : '−'}${zeigeEuro(Math.abs(m))}`;
  return `${kopfzeile(t, t('verlauf'))}${waren.length ? `<p class="hilf">${t('verlaufHilf')}</p>` : `<p class="hilf">${t('verlaufLeer')}</p>`}
  ${waren.map(({ eintraege: [a, ...alt], mehr }) => `<details class="pv"><summary><i class="pf"></i><span><b>${esc(a.zeig)}</b>${a.zusatz || a.marke ? `<small>${esc([a.zusatz, markeText(t, a)].filter(Boolean).join(', '))}</small>` : ''}</span><span class="pr"><b>${preisText(a)}</b>${mehr === null && !alle(a) ? '' : `<small>${[alle(a), anders(mehr)].filter(Boolean).join(', ')}</small>`}</span></summary>
    <ul>${[a, ...alt].map(e => `<li><span>${datum(e.erlTs)}</span><span>${esc(name(e))}${alle(e) && `, ${alle(e)}`}${e.art === 'normal' || mengeFehlt(e) ? '' : `, ${rabattName(t, { ...e, ab: null })}`}</span><b>${preisText(e)}</b></li>`).join('')}</ul></details>`).join('')}`;
}
