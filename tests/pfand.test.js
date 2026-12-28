import test from 'node:test';
import assert from 'node:assert/strict';
import { LEER, couponStand, folge, hakeAb, letztesPfand, nachRabatt, pfandSumme, pfandVon, preisUndNotiz, preisverlauf, schaetzung, verlege } from '../js/logik.js';
import { mitSprache } from '../js/sprachen/index.js';

const de = mitSprache('de'), g = mehr => ({ ...LEER, id: 'g', name: 'Bier', laden: 'netto', abt: 'getraenke', ...mehr });
const kasten = g({ menge: 20, pfand: 8, kasten: 1, zusammen: true, preis: 15.99 / 20 });
test('Pfand: Flaschen und Kasten auf den Cent', () => {
  assert.equal(pfandVon(kasten), 3.1);
  assert.equal(pfandVon(g({ menge: 12, pfand: 15, kasten: 1 })), 3.3);
  assert.equal(pfandVon(g({ menge: 40, pfand: 8, kasten: 2 })), 6.2);
  assert.equal(pfandVon(g({ menge: 6, pfand: 25 })), 1.5);
  assert.equal(pfandSumme([kasten, g({ menge: 3, pfand: 15 }), g({})]), 3.55);
});
test('Pfand gibt es nur bei Getränken, alte Einträge haben keins', () => {
  assert.equal(pfandVon({ ...kasten, abt: 'kuehl' }), 0);
  assert.equal(pfandVon({ name: 'Bier', abt: 'getraenke', menge: 2 }), 0);
});
test('Pfand zählt nicht in die Summe und nicht für den Mindesteinkauf', () => {
  const s = schaetzung([kasten, g({ preis: 23.01 })], []);
  assert.equal(s.summe, 39);
  assert.equal(couponStand({ wert: 5, ab: 40 }, s).fehlt, 1);
});
test('Preis für alle: 20 Flaschen für 15,99 € bleiben 15,99 €', () => {
  for (const [menge, preis] of [[20, 15.99], [11, 13.49], [6, 3.49], [18, 9.99], [7, .99]]) assert.equal(schaetzung([g({ menge, zusammen: true, preis: preis / menge })], []).summe, preis);
  assert.equal(preisUndNotiz(de, kasten), 'Kasten, 15,99 € zusammen');
  assert.equal(preisUndNotiz(de, { ...kasten, kasten: 2, menge: 40 }), '2 Kästen, 31,98 € zusammen');
  assert.equal(preisUndNotiz(de, g({ menge: 6, preis: .89 })), 'je 0,89 €');
  const a = { ...kasten, art: 'angebot', prozent: 33, grund: 15.99 / 20 };
  a.preis = nachRabatt(a, a.grund);
  assert.equal(preisUndNotiz(de, a, true), 'Kasten, 10,71 € statt 15,99 € zusammen');
});
test('Pfand merkt sich die App je Ware, den Kasten nicht', () => {
  const alt = [g({ ts: 1, pfand: 25 }), g({ ts: 2, pfand: 8, kasten: 1 }), g({ ts: 3, pfand: 15, abt: 'kuehl' })];
  assert.equal(letztesPfand('bier', alt), 8);
  assert.equal(letztesPfand('Saft', alt), 0);
});
test('Pfand: jede Woche und in einen anderen Laden bleibt es dabei', () => {
  const f = folge(kasten, '2027-01-04', 1);
  assert.deepEqual([f.pfand, f.kasten, f.zusammen, f.menge], [8, 1, true, 20]);
  assert.equal(pfandVon(verlege(kasten, 'lidl', 'netto', 1)), 3.1);
  assert.deepEqual((({ pfand, kasten: k, zusammen }) => [pfand, k, zusammen])(folge({ id: 'x', name: 'Bier', laden: 'netto', abt: 'getraenke', menge: 1 }, '2027-01-04', 1)), [0, 0, false]);
});
test('Preisverlauf beim Kasten: Unterschied für den ganzen Kasten', () => {
  const kauf = (preis, ts) => ({ ...hakeAb({ ...kasten, preis: preis / 20 }, '2026-12-21', 'netto', ts) });
  assert.equal(preisverlauf([kauf(14.99, 1), kauf(15.99, 2)])[0].mehr, 1);
});
