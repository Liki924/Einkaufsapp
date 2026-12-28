import test from 'node:test';
import assert from 'node:assert/strict';
import { LEER, couponDer, couponStand, setzeCoupon } from '../js/logik.js';
import { mitSprache } from '../js/sprachen/index.js';
import { abzug, couponName, standText } from '../js/ansichten/coupon.js';

const de = mitSprache('de'), c = { woche: '2026-12-28', wert: 5, ab: 40, aktiv: false }, netto = { id: 'netto', name: 'Netto', app: '', order: ['obst'] };
test('Coupon auf den ganzen Einkauf: was noch fehlt und was er abzieht', () => {
  const stand = (summe, mehr) => (({ fehlt, weniger }) => [fehlt, weniger])(couponStand({ ...c, ...mehr }, { summe, ohne: 0 }));
  assert.deepEqual(stand(27.99), [12.01, 0]);
  assert.deepEqual(stand(39.99), [.01, 0]);
  assert.deepEqual(stand(40), [0, 5]);
  assert.deepEqual(stand(3, { ab: null }), [0, 3]); // nie unter null
});
test('Coupon steht beim Laden, einer je Woche, der Rest des Ladens bleibt', () => {
  const mit = setzeCoupon(netto, null, c, '2026-12-28');
  assert.deepEqual(mit, { ...netto, coupons: [c] });
  assert.equal(couponDer(netto, c.woche), null);
  assert.equal(couponDer(mit, '2027-01-04'), null);
  const zwei = setzeCoupon(mit, null, { ...c, woche: '2027-01-04', wert: 10 }, '2026-12-28');
  assert.equal(zwei.coupons.length, 2);
  assert.deepEqual(setzeCoupon(zwei, c.woche, { ...c, wert: 7 }, '2026-12-28').coupons.map(x => x.wert), [10, 7]);
  assert.deepEqual(setzeCoupon(zwei, c.woche, null, '2026-12-28').coupons.map(x => x.wert), [10]);
  assert.deepEqual(setzeCoupon(zwei, null, null, '2027-01-04').coupons.map(x => x.wert), [10]); // vergangene Woche weg
});
test('Coupon zählt nur, was in diesem Laden steht, nicht „Allgemein“', () => {
  const l = [{ ...netto, coupons: [c] }, { id: 'lidl', name: 'Lidl' }], a = (laden, preis) => ({ ...LEER, id: laden + preis, name: 'x' + preis, laden, preis });
  const z = offen => abzug({ laeden: l, artikel: [], ansicht: 'diese', jetzt: c.woche }, offen);
  assert.equal(z([a('netto', 30), a('allgemein', 30), a('lidl', 30)]), 0);
  assert.equal(z([a('netto', 30), a('netto', 10)]), 5);
});
test('Coupon in Worten', () => {
  assert.equal(couponName(de, c), 'Coupon 5 € ab 40 €');
  assert.equal(standText(de, { ...c, ...couponStand(c, { summe: 27.99, ohne: 2 }) }), 'noch etwa 12,01 €, 2 ohne Preis');
  assert.equal(standText(de, { ...c, ...couponStand(c, { summe: 41, ohne: 2 }) }), 'erreicht');
  assert.equal(standText(de, { ...c, ab: null, ...couponStand({ ...c, ab: null }, { summe: 1, ohne: 0 }) }), '');
});
