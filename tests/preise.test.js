import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logik.js';

const a = o => ({ ...L.LEER, id: 'x', name: 'Joghurt', laden: 'netto', woche: '2026-12-21', ts: 1, ...o });
const gekauft = o => a({ done: true, erlTs: 1, erlLaden: 'netto', ...o });
const t = (k, w = {}) => `${k}(${Object.values(w).join('|')})`;

test('Prozent: 0,69 € minus 20 % sind 0,55 €', () => {
  assert.equal(L.rabattPreis(0.69, 20), 0.55);
  assert.equal(L.rabattPreis(1.15, 50), 0.58, 'halbe Cent werden aufgerundet, auch wenn der Rechner 57,4999 daraus macht');
  assert.equal(L.rabattPreis(null, 20), null);
});
test('Prozent lesen', () => {
  assert.deepEqual(['20', '20 %', '12,5', '', '0', '100', 'abc', '-5'].map(L.leseProzent), [20, 20, 12.5, null, undefined, undefined, undefined, undefined]);
});
test('Schätzung: Menge mal Preis, ohne Preis wird gezählt und nicht geraten', () => {
  assert.deepEqual(L.schaetzung([a({ preis: 0.55, menge: 4 }), a({ name: 'Bananen', preis: 1.29, menge: 1.5, kg: true }), a({ name: 'Senf' })], []), { summe: 4.14, ohne: 1 });
});
test('Schätzung: letzter Preis ohne Rabatt, am liebsten aus demselben Laden', () => {
  const alt = [gekauft({ preis: 0.69, erlTs: 1 }), gekauft({ preis: 0.79, erlTs: 2, erlLaden: 'lidl' }), gekauft({ preis: 0.35, erlTs: 3, art: 'angebot' })];
  assert.equal(L.schaetzung([a()], alt).summe, 0.69);
  assert.equal(L.schaetzung([a({ laden: 'aldi' })], alt).summe, 0.79);
  assert.equal(L.schaetzung([a({ laden: 'allgemein' })], alt, 'lidl').summe, 0.79, 'im gewählten Laden');
  assert.equal(L.schaetzung([a({ art: 'coupon', prozent: 20 })], alt).summe, 0.55, 'Prozent gehen vom letzten Preis ab');
  assert.equal(L.schaetzung([a()], [gekauft({ preis: 0.55, grund: 0.69, prozent: 20, art: 'angebot' })]).summe, 0.69, 'der Preis vor dem Rabatt zählt');
});
test('Stückpreis und Kilopreis werden nie vermischt', () => {
  const alt = [gekauft({ name: 'Bananen', preis: 1.29, kg: true, erlTs: 2 }), gekauft({ name: 'Bananen', preis: 0.3, erlTs: 1 })];
  assert.equal(L.letzterPreis('Bananen', 'netto', alt, true), 1.29);
  assert.equal(L.letzterPreis('Bananen', 'netto', alt, false), 0.3);
  assert.deepEqual(L.preisverlauf(alt).map(p => p.mehr), [null, null]);
  assert.equal(L.letzteEinheit('bananen', [a({ name: 'Bananen', ts: 1 }), a({ name: 'Bananen', kg: true, ts: 2 })]), true);
});
test('Anzeige von Menge und Preis', () => {
  assert.equal(L.mengeText(a({ menge: 1.5, kg: true })), '1,5 kg');
  assert.equal(L.mengeText(a({ menge: 2 })), '2x');
  assert.equal(L.preisUndNotiz(t, a({ preis: 1.29, kg: true, menge: 1.5 })), '1,29 €/kg');
  assert.equal(L.preisUndNotiz(t, a({ preis: 0.55, grund: 0.69, menge: 4 }), true), 'statt(je(0,55 €)|0,69 €)');
});
test('Nächste Woche: kg bleibt, Prozent nicht', () => {
  const f = L.folge(a({ kg: true, menge: 1.5, art: 'angebot', prozent: 20, grund: 2, preis: 1.6, jede: true, vorrat: true }), '2026-12-28', 1);
  assert.deepEqual([f.kg, f.menge, f.prozent, f.grund, f.preis, f.vorrat], [true, 1.5, null, null, null, false]);
  const v = L.verlege(a({ art: 'angebot', prozent: 20, grund: 2, preis: 1.6 }), 'lidl', 'netto', 1);
  assert.deepEqual([v.prozent, v.grund, v.preis], [null, null, null]);
});
