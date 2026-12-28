import test from 'node:test';
import assert from 'node:assert/strict';
import { LEER, RETTE_PROZENT, folge, hakeAb, kassenCoupons, letzterPreis, mitMengenrabatt, preisUndNotiz, rabattPreis, rabattWahl, schaetzung, verlege } from '../js/logik.js';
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
  assert.deepEqual(wahl({ laden: 'aldi', art: 'coupon', wie: 'prozent', war }), { arten: ['normal', 'angebot', 'coupon'], rette: false, wie: true, prozent: true, abMenge: true, coupon: true });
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

const de = mitSprache('de'), eis = (menge, mehr) => mitMengenrabatt({ ...LEER, id: 'e', name: 'Eis', laden: 'netto', art: 'angebot', prozent: 33, grund: 3, abMenge: 2, menge, ...mehr });
test('Mengenrabatt mit Prozent: erst ab 2 Stück, dann für alle', () => {
  assert.deepEqual([1, 2, 3].map(n => eis(n).preis), [3, 2.01, 2.01]);
  assert.equal(schaetzung([eis(2)], []).summe, 4.02);
  assert.equal(schaetzung([eis(1)], []).summe, 3);
  assert.equal(rabattName(de, eis(1)), 'ab 2 Stück −33 %');
  assert.equal(preisUndNotiz(de, eis(1), true), '3 €, mit 2 Stück je 2,01 €');
  assert.equal(rabattName(de, eis(2)), 'Angebot −33 %');
  assert.equal(preisUndNotiz(de, eis(2), true), 'je 2,01 € statt 3 €');
});
test('Mengenrabatt mit Preis: Was ein Stück allein kostet, kommt von früher oder fehlt', () => {
  const nur = { prozent: null, grund: null, mengenPreis: 1.99 }, frueher = hakeAb({ ...LEER, id: 'f', name: 'Eis', laden: 'netto', preis: 2.79 }, '2026-12-14', 'netto', 1);
  assert.equal(eis(2, nur).preis, 1.99);
  assert.equal(eis(1, nur).preis, null);
  assert.equal(rabattName(de, eis(1, nur)), 'ab 2 Stück je 1,99 €');
  assert.deepEqual(schaetzung([eis(1, nur)], []), { summe: 0, ohne: 1 });
  assert.equal(schaetzung([eis(1, nur)], [frueher]).summe, 2.79);
});
test('Mengenrabatt ohne Preis: schätzt nur mit Rabatt, wenn die Menge reicht', () => {
  const frueher = hakeAb({ ...LEER, id: 'f', name: 'Eis', laden: 'netto', preis: 3 }, '2026-12-14', 'netto', 1);
  assert.deepEqual([1, 2].map(n => schaetzung([eis(n, { grund: null })], [frueher]).summe), [3, 4.02]);
});
test('Mengenrabatt: Coupon mit zu wenig Stück gilt an der Kasse nicht, gekauft zählt der bezahlte Preis', () => {
  assert.deepEqual(kassenCoupons([eis(1, { art: 'coupon', aktiv: true })]), { bereit: [], fehlt: [] });
  assert.equal(kassenCoupons([eis(2, { art: 'coupon', aktiv: true })]).bereit.length, 1);
  assert.equal(letzterPreis('Eis', 'netto', [hakeAb(eis(2), '2026-12-21', 'netto', 1)]), 3);
});
test('Mengenrabatt: Alte Einträge ohne die neuen Felder, kg und nächste Woche', () => {
  const alt = { id: 'a', name: 'Eis', art: 'angebot', prozent: 33, grund: 3, preis: 2.01, menge: 1 };
  assert.equal(mitMengenrabatt(alt), alt);
  const weg = eis(1, { art: 'normal', prozent: null, grund: null, preis: 3 }); // alte Version nimmt nur den Rabatt weg
  assert.equal(rabattName(de, { ...weg, art: 'gratis' }), 'Gratis dazu');
  assert.equal(preisUndNotiz(de, weg, true), '3 €');
  assert.equal(rabattName(de, alt), 'Angebot −33 %');
  assert.equal(rabattWahl({ laden: 'netto', art: 'angebot', wie: 'preis', einheit: 'kg' }).abMenge, false);
  assert.equal(folge(eis(2), '2027-01-04', 1).abMenge, 1);
  assert.deepEqual((({ abMenge, mengenPreis, preis }) => [abMenge, mengenPreis, preis])(verlege(eis(2), 'lidl', 'netto', 1)), [1, null, null]);
});
