import test from 'node:test';
import assert from 'node:assert/strict';
import { teilText } from '../js/ansichten/liste.js';
import { mitSprache } from '../js/sprachen/index.js';

const W = '2026-12-21', N = '2026-12-28';
const a = o => ({ id: 'x', name: 'Brot', zusatz: '', menge: 1, laden: 'netto', abt: 'sonst', art: 'normal', preis: null, notiz: '', ab: null, woche: W, done: false, ts: 1, von: 'Mama', bild: 'b1', ...o });
const z = (artikel, o = {}) => ({ artikel: artikel.map(x => ({ zeig: x.name, ...x })), laeden: [{ id: 'netto', name: 'Netto', order: ['kuehl', 'brot'] }, { id: 'lidl', name: 'Lidl' }, { id: 'aldi', name: 'Aldi' }], abteilungen: [], ansicht: 'diese', jetzt: W, t: mitSprache('de'), ...o });

test('Geteilte Liste: nach Läden, in Laufrichtung, Allgemein zuletzt, leere Läden fehlen', () => {
  assert.equal(teilText(z([
    a({ name: 'Müllbeutel', laden: 'allgemein' }), a({ name: 'Brot', abt: 'brot', ts: 1 }), a({ name: 'Milch', laden: 'lidl', notiz: 'laktosefrei' }),
    a({ name: 'Eier 12 Pack', abt: 'kuehl', menge: 2, preis: 1.99, art: 'coupon', ab: 20, ts: 2 })
  ])), `Einkaufsliste 21.12. – 27.12.

Netto
• 2x Eier 12 Pack, je 1,99 € (Coupon ab 20 €)
• Brot

Lidl
• Milch, laktosefrei

Allgemein
• Müllbeutel`);
});
test('Geteilte Liste: Abgehaktes und die andere Woche fehlen, nichts offen gibt leeren Text', () => {
  const alle = [a({ name: 'Offen' }), a({ name: 'Fertig', done: true, erlWoche: W }), a({ name: 'Später', woche: N })];
  assert.match(teilText(z(alle)), /Offen$/);
  assert.doesNotMatch(teilText(z(alle)), /Fertig|Später|Mama|b1/);
  assert.equal(teilText(z(alle, { ansicht: 'naechste' })), 'Einkaufsliste 28.12. – 3.1.\n\nNetto\n• Später');
  assert.equal(teilText(z([alle[1]])), '');
});
test('Geteilte Liste: übersetzt mit Original, alter Rabatt markiert, gelöschter Laden unter Allgemein, Zeichen bleiben wie getippt', () => {
  const text = teilText(z([a({ name: 'Eier 12 Pack', zeig: 'Vezë', zusatz: 'Eier 12 Pack' }), a({ name: 'A & <B>', laden: 'weg' }), a({ name: 'Käse', art: 'angebot', woche: '2026-12-14' })], { t: mitSprache('sq') }));
  assert.match(text, /• Vezë, Eier 12 Pack\n/);
  assert.match(text, /• Käse \(Aksion, nashta ka skadu\)/);
  assert.match(text, /T’përgjithshme\n• A & <B>$/);
});
