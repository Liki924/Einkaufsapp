import test from 'node:test';
import assert from 'node:assert/strict';
import { LEER, folge, hakeAb, letzteMarke, letzterPreis, preisverlauf, schaetzung, verlege } from '../js/logik.js';

const n = (marke, preis, ts, mehr) => ({ ...LEER, id: `n${ts}`, name: 'Nudeln', laden: 'netto', marke, preis, ts, ...mehr });
const kauf = (marke, preis, ts, laden = 'netto') => hakeAb(n(marke, preis, ts), '2026-12-28', laden, ts);
test('Marke: merkt sich die letzte Auswahl je Ware, auch „egal“', () => {
  assert.equal(letzteMarke('nudeln', [n('marke', 2, 1), n('eigen', 1, 2)]), 'eigen');
  assert.equal(letzteMarke('nudeln', [n('marke', 2, 1), n(null, 1, 2)]), null);
  assert.equal(letzteMarke('Reis', [n('marke', 2, 1)]), null);
  assert.equal(letzteMarke('Nudeln', [{ name: 'Nudeln', ts: 1 }]), null); // alter Eintrag ohne das Feld
});
test('Marke: letzter Preis nimmt zuerst dieselbe Sorte, auch aus einem anderen Laden', () => {
  const alt = [kauf('eigen', .79, 1), kauf('marke', 1.99, 2), kauf('eigen', .85, 3, 'lidl')];
  assert.equal(letzterPreis('Nudeln', 'netto', alt, false, 'eigen'), .79);
  assert.equal(letzterPreis('Nudeln', 'netto', alt, false, 'marke'), 1.99);
  assert.equal(letzterPreis('Nudeln', 'lidl', alt, false, 'marke'), 1.99);
  assert.equal(letzterPreis('Nudeln', 'netto', alt, false, null), 1.99);
  assert.equal(letzterPreis('Nudeln', 'netto', [kauf(null, 1.2, 1)], false, 'eigen'), 1.2); // sonst irgendeiner
  assert.equal(schaetzung([n('eigen', null, 9)], alt).summe, .79);
});
test('Marke: im Preisverlauf getrennt', () => {
  const v = preisverlauf([kauf('eigen', .79, 1), kauf('marke', 1.99, 2), kauf('eigen', .85, 3)]);
  assert.deepEqual(v.map(x => [x.eintraege[0].marke, x.eintraege.length, x.mehr]), [['eigen', 2, .06], ['marke', 1, null]]);
});
test('Marke bleibt bei „Jede Woche“ und in einem anderen Laden', () => {
  assert.equal(folge(n('eigen', 1, 1), '2027-01-04', 1).marke, 'eigen');
  assert.equal(folge({ id: 'x', name: 'Nudeln', laden: 'netto', menge: 1 }, '2027-01-04', 1).marke, null);
  assert.equal(verlege(n('marke', 1, 1), 'lidl', 'netto', 1).marke, 'marke');
});
