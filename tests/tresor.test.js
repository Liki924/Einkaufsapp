import test from 'node:test';
import assert from 'node:assert/strict';
import { einstTeil, gesperrt } from '../js/ansichten/tresor.js';
import { mitSprache } from '../js/sprachen/index.js';

const teil = tresor => einstTeil({ t: mitSprache('de'), konto: { email: 'a@example.com', haushalt: 'test', tresor } });

test('Unverschlüsselter Haushalt: Einstellungen bieten das Einschalten nicht an, die Liste bleibt offen', () => {
  assert.equal(teil('alt'), '');
  assert.equal(gesperrt({ haushalt: 'test', tresor: 'alt' }), null);
});
test('Verschlüsselter Haushalt: Einladen und Notfall-Code bleiben', () => {
  assert.match(teil('offen'), /data-a="einladen"/);
  assert.match(teil('offen'), /data-a="code"/);
});
test('Ohne Konto steht nichts da', () => assert.equal(einstTeil({ t: mitSprache('de'), konto: undefined }), ''));
