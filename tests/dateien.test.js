import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const wurzel = new URL('../', import.meta.url), lies = p => readFileSync(new URL(p, wurzel), 'utf8');
const offline = [...lies('sw.js').match(/DATEIEN = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
test('Alle App-Dateien sind offline dabei und vorhanden', () => {
  const da = ['js', 'css', 'icons'].flatMap(o => readdirSync(new URL(o + '/', wurzel), { recursive: true }).filter(f => /\.\w+$/.test(f)).map(f => `${o}/${f}`));
  assert.deepEqual(da.filter(f => !offline.includes(f)), []);
  assert.deepEqual(offline.filter(f => f !== './' && !existsSync(new URL(f, wurzel))), []);
});
