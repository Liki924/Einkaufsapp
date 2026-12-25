import test from 'node:test';
import assert from 'node:assert/strict';
import de from '../js/sprachen/de.js';
import sq from '../js/sprachen/sq.js';
import { mitSprache } from '../js/sprachen/index.js';

const platzhalter = s => (s.match(/\{\w+\}/g) || []).sort();
test('Beide Sprachen haben dieselben Texte und Platzhalter',()=>{
  assert.deepEqual(Object.keys(sq).sort(),Object.keys(de).sort());
  for(const k in de)assert.deepEqual(platzhalter(sq[k]),platzhalter(de[k]),k);
});
test('Platzhalter werden ersetzt',()=>assert.equal(mitSprache('de')('bei',{x:'Netto'}),'Bei Netto'));
