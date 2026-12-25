import de from './de.js';
import sq from './sq.js';

const TEXTE = { de, sq };
export const mitSprache = s => (k, w = {}) => (TEXTE[s]?.[k] ?? de[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => w[n] ?? '');
