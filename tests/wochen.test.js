import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logik.js';

const W = '2026-12-21', N = '2026-12-28', NN = '2027-01-04';
const a = o => ({ ...L.LEER, id: 'x', name: 'Eier 12 Pack', laden: 'netto', abt: 'kuehl', woche: W, von: 'Mama', ts: 1, ...o });

test('Jede Woche: der nächste Eintrag nimmt Laden, Abteilung, Menge und Notiz mit, aber nichts Einmaliges', () => {
  const f = L.folge(a({ jede: true, menge: 2, notiz: 'Bio', preis: 2.29, bild: 'b', spontan: true, done: true, erlWoche: W, erlLaden: 'netto', erlTs: 5, nichtIn: 'lidl', nichtTs: 3 }), N, 99);
  assert.deepEqual(f, { ...L.LEER, id: 'x_' + N, name: 'Eier 12 Pack', laden: 'netto', abt: 'kuehl', menge: 2, notiz: 'Bio', von: 'Mama', jede: true, woche: N, ts: 99 });
  assert.ok(Object.values(f).every(w => w !== undefined), 'Firestore nimmt kein undefined');
});
test('Jede Woche: Rabatt und Notiz dazu gelten nicht weiter', () => {
  const f = L.folge(a({ jede: true, art: 'coupon', notiz: '20 % weniger', ab: 20, aktiv: true }), N, 1);
  assert.deepEqual([f.art, f.notiz, f.ab, f.aktiv], ['normal', '', null, false]);
});
test('Jede Woche: beide Handys vergeben dieselbe id, und sie wird nicht immer länger', () => {
  assert.equal(L.folgeId('x', N), 'x_' + N);
  assert.equal(L.folgeId('x_' + N, NN), 'x_' + NN);
  assert.notEqual(L.folgeId('x_' + N, N), 'x_' + N, 'überschreibt sich nie selbst');
});
test('Jede Woche: einmal woanders gekauft, nächste Woche wieder im alten Laden', () => {
  const v = L.verlege(L.verlege(a({ jede: true }), 'lidl', 'netto', 5), 'aldi', 'lidl', 6);
  assert.equal(v.laden, 'aldi');
  assert.equal(L.folge(v, N, 1).laden, 'netto');
  assert.equal(L.folge(v, N, 1).heimat, null);
});
test('Nächste Woche zeigt nur die nächste, nicht die übernächste', () => {
  const l = [a({ id: '1', woche: N }), a({ id: '2', woche: NN })];
  assert.deepEqual(L.artikelDerWoche(l, 'naechste', W).map(x => x.id), ['1']);
  assert.deepEqual(L.artikelDerWoche(l, 'naechste', N).map(x => x.id), ['2']);
});
test('Preisverlauf: nur Abgehaktes mit Preis, neuester zuerst, Unterschied zum vorigen Kauf', () => {
  const k = (id, preis, ts, o) => a({ id, preis, done: true, erlTs: ts, erlLaden: 'netto', ...o });
  const v = L.preisverlauf([
    k('1', 1.99, 10, { erlLaden: 'lidl', art: 'angebot' }), k('2', 2.29, 20, { name: ' eier 12  pack' }), k('3', null, 30), a({ id: '4', preis: 9 }),
    k('5', 1.2, 5, { name: 'Eier' }), k('6', 3, 1, { name: 'Butter' }), k('7', 3, 2, { name: 'Butter' })
  ]);
  const eier = v.find(p => p.eintraege.length === 2 && p.eintraege[0].id === '2');
  assert.deepEqual(eier.eintraege.map(x => x.id), ['2', '1']);
  assert.equal(eier.mehr, 0.3);
  assert.equal(v.find(p => p.eintraege[0].id === '5').mehr, null, 'erster Kauf hat keinen Vergleich');
  assert.equal(v.find(p => p.eintraege[0].id === '7').mehr, 0);
  assert.equal(v.length, 3);
});
test('Letzter Preis: erst dieser Laden, sonst irgendeiner', () => {
  const l = [a({ id: '1', preis: 1.99, done: true, erlTs: 9, erlLaden: 'lidl' }), a({ id: '2', preis: 2.29, done: true, erlTs: 5, erlLaden: 'netto' })];
  assert.equal(L.letzterPreis('eier 12 pack', 'netto', l), 2.29);
  assert.equal(L.letzterPreis('Eier 12 Pack', 'allgemein', l), 1.99);
  assert.equal(L.letzterPreis('Eier', 'netto', l), null);
});
