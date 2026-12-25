import test from 'node:test';
import assert from 'node:assert/strict';
import { WOERTER } from '../js/sprachen/woerter.js';
import { uebersetze as u } from '../js/sprachen/uebersetzer.js';

test('Deutsch nach Kosovarisch', () => {
  for (const [de, sq] of [['Brot', 'Bukë'], ['Milch', 'Tamël'], ['Hosen', 'Pantolla'], ['Sonnenblumenkernbrot', 'Bukë'], ['Bio-Milch 3,5 %', 'Tamël'], ['Milch laktosefrei', 'Tamël'], ['basmatireis', 'Oriz'], ['kaltgepresstes Olivenöl', 'Vaj ulliri'], ['Kaese', null], ['KÄSE', 'Djathë'], ['Käse für Pizza', 'Djathë'], ['T-Shirt', 'Maicë'], ['Brot und Milch', 'Bukë e tamël'], ['10 Eier', 'Vezë'], ['Eier 12 Pack', 'Vezë'], ['Ei', 'Vo'], ['Tomaten', 'Patlixhan'], ['Pizzateig', 'Brumë'], ['Kuchen', 'Tortë'], ['stilles Wasser', 'Ujë thjeshtë'], ['Mineralwasser', 'Ujë t’fartë'], ['saure Sahne', 'Pavllakë']])
    assert.equal(u(de, 'sq'), sq, de);
});
test('Fallen: enthält das Wort, ist aber etwas anderes', () => {
  for (const [de, sq] of [['Brotaufstrich', null], ['Milchreis', null], ['Reis', 'Oriz'], ['Schweinefleisch', null], ['Handschuhe', 'Dorëza'], ['Unterhosen', 'Brekë'], ['Strumpfhosen', null], ['Tischdecke', null], ['Glühbirne', null], ['Honigmelone', null], ['Wassermelone', 'Bostan'], ['Kartoffelsalat', null], ['Zahncreme', null], ['Frischkäse', null], ['Yufka', null], ['Blätterteig', null], ['Sonnenmilch', 'Krem dielli'], ['Leberkäse', null], ['Knoblauch', 'Hudhra'], ['Schnittlauch', null], ['Granatapfel', 'Shegë'], ['Thunfisch', 'Tuna'], ['Nutella', null], ['Preis-Leistung', null], ['Brot und Nutella', null], ['', null], ['123', null]])
    assert.equal(u(de, 'sq'), sq, de);
});
test('Kosovarisch nach Deutsch, auch ohne ë', () => {
  for (const [sq, de] of [['tamël', 'Milch'], ['tamel', 'Milch'], ['buk', 'Brot'], ['bukë me fara', 'Brot'], ['pantolla', 'Hosen'], ['domate', 'Tomaten'], ['patligjan', 'Tomaten'], ['patlixhan', 'Tomaten'], ['ve', 'Eier'], ['vezë', 'Eier'], ['ujë', 'Wasser'], ['ujë t’fartë', 'Mineralwasser'], ['kepë', 'Zwiebeln'], ['vaj ulliri', 'Olivenöl'], ['kesa t’bërllogut', 'Müllbeutel'], ["kesa t'berllogut", 'Müllbeutel'], ['Milch', null], ['Nutella', null]])
    assert.equal(u(sq, 'de'), de, sq);
  assert.equal(u('tamël', 'sq'), null);
});
test('Kein deutsches Wort steht doppelt in der Liste', () => {
  const alle = WOERTER.flatMap(([d]) => d.split('/'));
  assert.deepEqual(alle.filter((w, i) => alle.indexOf(w) !== i), []);
});
