import test from 'node:test';
import assert from 'node:assert/strict';
import { LEER } from '../js/logik.js';
import { bestand, vollBei } from '../js/vorrat.js';

const a = o => ({ ...LEER, id: 'x', name: 'Eier 12 Pack', laden: 'netto', abt: 'kuehl', woche: '2026-12-21', ts: 1, ...o });
const kauf = (ts, o) => a({ done: true, erlTs: ts, ...o });
const stand = (artikel, vorrat = {}) => bestand(artikel, vorrat).map(w => [w.name, w.stand]);

test('Inventur füllt sich mit dem, was gekauft wurde', () => {
  assert.deepEqual(stand([kauf(5), a({ id: 'y', name: 'Senf' })]), [['Eier 12 Pack', 'da']]);
});
test('Nach dem Kauf ist Leeres wieder da, Volles bleibt voll', () => {
  const e = s => ({ 'eier 12 pack': { name: 'Eier 12 Pack', stand: s, ts: 10 } });
  assert.deepEqual(stand([kauf(5)], e('leer')), [['Eier 12 Pack', 'leer']]);
  assert.deepEqual(stand([kauf(15)], e('leer')), [['Eier 12 Pack', 'da']]);
  assert.deepEqual(stand([kauf(15)], e('voll')), [['Eier 12 Pack', 'voll']]);
});
test('Von Hand dazu und rausgenommen', () => {
  assert.deepEqual(stand([], { reis: { name: 'Reis', stand: 'voll', ts: 1, abt: 'grund' } }), [['Reis', 'voll']]);
  assert.deepEqual(stand([kauf(99)], { 'eier 12 pack': { name: 'Eier 12 Pack', stand: 'da', ts: 1, weg: true } }), []);
});
test('„voll“ wird auch anders geschrieben erkannt, aber nicht bei anderen Waren', () => {
  const voll = (drin, getippt) => !!vollBei(bestand([], { k: { name: drin, stand: 'voll', ts: 1 } }), getippt);
  for (const [d, g] of [['Eier 12 Pack', 'Eier'], ['Eier', 'eier 10er'], ['Eier 12 Pack', 'vezë'], ['Vezë', 'Eier'], ['Milch 3,5 %', 'Milch'], ['Milch', 'Milch laktosefrei'], ['Milch', 'Milch ohne Laktose'], ['Bananen', 'Banane'], ['Eier 12 Pack', 'Ei']]) assert.ok(voll(d, g), `${d} / ${g}`);
  for (const [d, g] of [['Milch', 'Milchreis'], ['Erdbeeren', 'Joghurt mit Erdbeeren'], ['Reis 500 g', 'Nudeln 500 g'], ['12 Pack', '12 Pack'], ['Brot', ''], ['Eier', 'Eis'], ['Reis', 'Eis']]) assert.ok(!voll(d, g), `${d} / ${g}`);
  assert.equal(vollBei(bestand([kauf(1)], {}), 'Eier'), undefined, 'da ist nicht voll');
});
