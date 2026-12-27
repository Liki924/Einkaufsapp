import test from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../js/daten/krypto.js';

const roh = K.neuerSchluessel(), s = await K.schluessel(roh);
test('Verschlüsseln und wieder lesen', async () => {
  const a = { id: 'a1', name: 'Käse „Gouda“ 🧀', preis: 1.99, bild: null }, c = await K.verschluessle(s, 'familie/artikel/a1', a);
  assert.deepEqual(await K.entschluessle(s, 'familie/artikel/a1', c), a);
  assert.notEqual(c, await K.verschluessle(s, 'familie/artikel/a1', a)); // jedes Mal anders
  assert.deepEqual(await K.entschluessle(await K.schluessel(roh), 'familie/artikel/a1', c), a); // anderes Handy, gleicher Schlüssel
  const bild = 'data:image/jpeg;base64,' + 'A'.repeat(350000), g = await K.verschluessle(s, 'b', bild);
  assert.equal(await K.entschluessle(s, 'b', g), bild);
  assert.ok(g.length < 900000);
});
test('Länge verrät den Namen nicht', async () => {
  const l = async name => (await K.verschluessle(s, 'x', { name })).length;
  assert.equal(await l('Ei'), await l('Vollkornbrot mit Sonnenblumenkernen'));
});
test('Falscher Schlüssel, falscher Platz oder verändert: geht nicht auf', async () => {
  const c = await K.verschluessle(s, 'familie/artikel/a1', { name: 'Milch' });
  await assert.rejects(K.entschluessle(await K.schluessel(K.neuerSchluessel()), 'familie/artikel/a1', c));
  await assert.rejects(K.entschluessle(s, 'familie/artikel/a2', c));
  await assert.rejects(K.entschluessle(s, 'familie/artikel/a1', c.slice(0, 30) + (c[30] === 'A' ? 'B' : 'A') + c.slice(31)));
});
test('Mit dem Passwort verschlossen', async () => {
  const d = await K.verschliesse(roh, 'ganz geheimes Wört', 'mutter/familie');
  assert.deepEqual(await K.schliesseAuf(d, 'ganz geheimes Wört', 'mutter/familie'), roh);
  assert.equal(await K.schliesseAuf(d, 'ganz geheimes Wort', 'mutter/familie'), null);
  assert.equal(await K.schliesseAuf(d, 'ganz geheimes Wört', 'sohn/familie'), null);
  assert.ok(d.runden >= 600000);
  assert.ok(!JSON.stringify(d).includes(Buffer.from(roh).toString('base64').slice(0, 20)));
});
test('Notfall-Code: abschreiben, Tippfehler, Verwechsler', async () => {
  for (let i = 0; i < 50; i++) {
    const r = K.neuerSchluessel(), c = await K.notfallCode(r);
    assert.match(c, /^([0-9A-Z]{4}-){6}[0-9A-Z]{4}$/);
    assert.deepEqual(await K.leseNotfallCode(` ${c.toLowerCase().replace(/0/g, 'o').replace(/1/g, 'l').replace(/-/g, ' ')} `), r);
    assert.equal(await K.leseNotfallCode((c[0] === 'A' ? 'B' : 'A') + c.slice(1)), null);
  }
  for (const x of ['', 'abc', 'Ü'.repeat(28)]) assert.equal(await K.leseNotfallCode(x), null);
});
test('Einladung aus einer ganzen Nachricht lesen', async () => {
  for (const haus of ['main', 'kumpel1', 'Müllers Haus']) {
    const id = K.neueEinladung(), e = await K.einladungText(haus, id, roh);
    assert.match(id, /^[0-9A-Z]{26}$/);
    assert.deepEqual(await K.leseEinladung(`Komm in unseren Haushalt!\n\n${e}\n\nBis gleich`), { haus, id, roh });
    assert.deepEqual(await K.leseEinladung(e.toLowerCase()), { haus, id, roh });
    assert.equal(await K.leseEinladung(e.slice(0, -1)), null);
  }
  assert.equal(await K.leseEinladung('Hallo'), null);
});
test('Namen in der Inventur sind verdeckt, aber immer gleich', async () => {
  assert.equal(await K.verdecke(s, 'milch'), await K.verdecke(await K.schluessel(roh), 'milch'));
  assert.notEqual(await K.verdecke(s, 'milch'), await K.verdecke(s, 'brot'));
  assert.notEqual(await K.verdecke(s, 'milch'), await K.verdecke(await K.schluessel(K.neuerSchluessel()), 'milch'));
});
