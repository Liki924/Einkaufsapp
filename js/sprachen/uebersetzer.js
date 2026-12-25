// Übersetzt Warennamen mit der Wörterliste. Gibt null zurück, wenn nichts passt.
import { WOERTER } from './woerter.js';

const glatt = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[’'`-]/g, '').replace(/\s+/g, ' ').trim();
const ohneE = s => s.replace(/(\w{2,})e\b/g, '$1');
const gross = s => s[0].toUpperCase() + s.slice(1);

const deutsch = new Map(), kosovo = new Map();
for (const [de, sq] of WOERTER) {
  const d = de.split('/'), k = sq.split('/');
  for (const w of d) deutsch.set(glatt(w), k[0]);
  if (sq) for (const w of k) if (!kosovo.has(ohneE(glatt(w)))) kosovo.set(ohneE(glatt(w)), d[0]);
}

// Im Deutschen steht das Entscheidende hinten: Vollkornbrot ist Brot, Brotaufstrich nicht.
function vonDeutsch(teil) {
  if (deutsch.has(teil)) return deutsch.get(teil);
  const woerter = teil.split(/ (?:fur|mit|ohne|von|aus|im|in|zum|zur) /)[0].split(/[^a-z]+/).filter(Boolean);
  for (const w of woerter.reverse()) {
    for (let i = 0; i <= w.length - 2; i++) {
      const ende = w.slice(i);
      if ((i === 0 || ende.length > 2) && deutsch.has(ende)) return deutsch.get(ende);
    }
  }
  return undefined;
}
// Im Albanischen steht es vorne: bukë me fara ist bukë.
function vonKosovo(teil) {
  const w = ohneE(teil).split(/[^a-z]+/).filter(Boolean);
  for (let i = 0; i < w.length; i++) for (let j = Math.min(w.length, i + 4); j > i; j--) {
    const treffer = kosovo.get(w.slice(i, j).join(' '));
    if (treffer) return treffer;
  }
  return undefined;
}

export function uebersetze(name, nach) {
  const teile = glatt(name).split(/ (?:und|oder|e|edhe) | ?[&+] ?|, /).filter(Boolean);
  if (!teile.length) return null;
  const de = teile.map(vonDeutsch);
  if (nach === 'de' && de.some(x => x !== undefined)) return null;
  const neu = nach === 'de' ? teile.map(vonKosovo) : de;
  if (!neu.every(Boolean)) return null;
  const text = gross([...new Set(neu)].join(nach === 'de' ? ' und ' : ' e '));
  return glatt(text) === glatt(name) ? null : text;
}
