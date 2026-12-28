import test from 'node:test';
import assert from 'node:assert/strict';
import { LEER, RETTE_PROZENT, folge, rabattPreis, rabattWahl, verlege } from '../js/logik.js';
import { mitSprache } from '../js/sprachen/index.js';
import { rabattName } from '../js/ansichten/teile.js';

const wahl = mehr => rabattWahl({ laden: 'netto', art: 'normal', wie: 'preis', ...mehr });

test('Aldi: weder Coupon noch Gratis noch die Frage nach Prozent', () => {
  assert.deepEqual(wahl({ laden: 'aldi' }).arten, ['normal', 'angebot']);
  assert.equal(wahl({ laden: 'aldi', art: 'angebot' }).wie, false);
});
test('Andere Läden: alles wie bisher', () => {
  assert.deepEqual(wahl({}).arten, ['normal', 'angebot', 'coupon', 'gratis']);
  assert.equal(wahl({ art: 'angebot' }).wie, true);
  assert.equal(wahl({ art: 'gratis' }).coupon, true);
});
test('Aldi: Was schon mit Coupon oder Prozent gespeichert ist, bleibt wählbar', () => {
  const war = { laden: 'aldi', art: 'coupon', prozent: 10 };
  assert.deepEqual(wahl({ laden: 'aldi', art: 'coupon', wie: 'prozent', war }), { arten: ['normal', 'angebot', 'coupon'], rette: false, wie: true, prozent: true, coupon: true });
  assert.deepEqual(wahl({ laden: 'aldi', war: { ...war, laden: 'lidl' } }).arten, ['normal', 'angebot']);
});
test('Rette mich gibt es nur beim Spontankauf, und solange es schon eingetragen ist', () => {
  assert.equal(wahl({}).rette, false);
  assert.equal(wahl({ sofort: true }).rette, true);
  assert.equal(wahl({ war: { laden: 'netto', rette: true } }).rette, true);
  const f = wahl({ laden: 'aldi', sofort: true, rette: true, art: 'angebot', wie: 'prozent' });
  assert.deepEqual([f.wie, f.prozent, f.coupon], [false, true, false]);
  assert.deepEqual(RETTE_PROZENT, { aldi: 30, lidl: 20 });
  assert.equal(rabattPreis(1.99, 30), 1.39);
});
test('Rette mich: eigener Name, gilt nur für dieses eine Mal', () => {
  const a = { ...LEER, id: 'x', name: 'Joghurt', laden: 'aldi', art: 'angebot', rette: true, prozent: 30, jede: true };
  assert.equal(rabattName(mitSprache('de'), a), 'Rette mich −30 %');
  assert.equal(folge(a, '2027-01-04', 1).rette, false);
  assert.equal(verlege(a, 'lidl', 'aldi', 1).rette, false);
});
