// Inventur: was zuhause noch da ist. Ohne Anzeige und ohne Speicher, damit man es testen kann.
import { vergleich } from './logik.js';
import { uebersetze } from './sprachen/uebersetzer.js';

export const STAENDE = ['voll', 'da', 'fast', 'leer'];
export const gehtAus = stand => stand === 'fast' || stand === 'leer';

// Gekauftes steht von selbst mit „da“ drin. Gespeichert wird nur, was jemand angetippt hat: vorrat = { schlüssel: { name, stand, ts, abt, weg } }
export function bestand(artikel, vorrat) {
  const waren = new Map();
  for (const a of [...artikel].sort((x, y) => x.ts - y.ts)) {
    const key = vergleich(a.name), kauf = a.done ? a.erlTs ?? 0 : 0;
    waren.set(key, { key, name: a.name, letzter: a, gekauft: Math.max(kauf, waren.get(key)?.gekauft ?? 0) });
  }
  for (const [key, eintrag] of Object.entries(vorrat)) waren.set(key, { key, name: eintrag.name, gekauft: 0, ...waren.get(key), eintrag });
  return [...waren.values()].filter(w => w.eintrag ? !w.eintrag.weg : w.gekauft).map(w => {
    const { eintrag: e, gekauft } = w, gilt = e && (e.ts >= gekauft || e.stand === 'voll');
    return { ...w, stand: gilt ? e.stand : 'da', ts: gilt ? e.ts : gekauft, abt: e?.abt ?? w.letzter?.abt ?? 'sonst' };
  });
}

// „Eier“ und „vezë“ meinen „Eier 12 Pack“, „Milchreis“ meint nicht „Milch“: Es zählen ganze Wörter ohne Mengenangaben und Endung (Banane, Bananen).
const MASS = new Set(['pack', 'packung', 'packungen', 'stück', 'stk', 'er', 'g', 'gramm', 'kg', 'kilo', 'ml', 'l', 'liter', 'x', 'dose', 'dosen', 'flasche', 'flaschen', 'glas', 'gläser', 'becher', 'kasten']);
const gemerkt = new Map();
function kern(name) {
  if (!gemerkt.has(name)) {
    const vorn = vergleich(uebersetze(name, 'de') ?? name).split(/ (?:mit|ohne|für|von|aus|im|in) /)[0];
    gemerkt.set(name, vorn.split(/[^\p{L}]+/u).filter(w => w && !MASS.has(w)).map(w => w.replace(/(?<=..)(?:en|er|e|n)$/, '')));
  }
  return gemerkt.get(name);
}
export function vollBei(waren, name) {
  const n = kern(name);
  return waren.find(w => {
    if (w.stand !== 'voll') return false;
    const [kurz, lang] = [kern(w.name), n].sort((x, y) => x.length - y.length);
    return kurz.length > 0 && kurz.every(x => lang.includes(x));
  });
}
