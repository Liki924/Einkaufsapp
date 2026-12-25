// Prüft firestore.rules im Firebase-Emulator. Ohne laufenden Emulator werden diese Tests übersprungen.
// Start: npx firebase-tools emulators:exec --only firestore --project demo-einkauf "npm test"
import test, { before } from 'node:test';
import assert from 'node:assert/strict';

const host = process.env.FIRESTORE_EMULATOR_HOST, skip = !host && 'Emulator läuft nicht';
const P = 'demo-einkauf', WURZEL = `http://${host}/v1/projects/${P}/databases/(default)/documents`;
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const ausweis = uid => {
  const n = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ iss: `https://securetoken.google.com/${P}`, aud: P, sub: uid, user_id: uid, iat: n, exp: n + 3600, auth_time: n, firebase: { sign_in_provider: 'password', identities: {} } })}.`;
};
const ADMIN = 'owner'; // umgeht im Emulator die Regeln, wie die Firebase-Konsole
async function ruf(wer, art, pfad, felder) {
  const r = await fetch(`${WURZEL}${pfad}`, {
    method: art, headers: wer ? { authorization: `Bearer ${wer === ADMIN ? wer : ausweis(wer)}` } : {},
    body: felder && JSON.stringify(felder)
  });
  await r.text();
  return r.status;
}
const text = o => ({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { stringValue: v }])) });
const lies = (wer, pfad) => ruf(wer, 'GET', pfad);
const schreib = (wer, pfad, o = { name: 'Milch' }) => ruf(wer, 'PATCH', pfad, text(o));
const weg = (wer, pfad) => ruf(wer, 'DELETE', pfad);
const alleArtikel = wer => ruf(wer, 'POST', ':runQuery', { structuredQuery: { from: [{ collectionId: 'artikel', allDescendants: true }] } });
const ja = async p => assert.equal(await p, 200), nein = async p => assert.equal(await p, 403);

before(async () => {
  if (skip) return;
  await fetch(`http://${host}/emulator/v1/projects/${P}/databases/(default)/documents`, { method: 'DELETE' });
  for (const [uid, haushalt] of [['mutter', 'familie'], ['sohn', 'familie'], ['fremd', 'nachbarn']]) await ja(schreib(ADMIN, `/konten/${uid}`, { haushalt }));
  await ja(schreib(ADMIN, '/konten/ohnefeld', { notiz: 'Haushalt vergessen' }));
  await ja(schreib(ADMIN, '/konten/leer', { haushalt: '' }));
  for (const h of ['familie', 'nachbarn']) {
    await ja(schreib(ADMIN, `/haushalt/${h}`, { x: '1' }));
    await ja(schreib(ADMIN, `/haushalt/${h}/artikel/a1`));
    await ja(schreib(ADMIN, `/haushalt/${h}/bilder/b1`, { daten: 'x' }));
  }
});

test('Eigener Haushalt: beide dürfen alles', { skip }, async () => {
  for (const wer of ['mutter', 'sohn']) {
    for (const p of ['', '/artikel', '/artikel/a1', '/bilder/b1']) await ja(lies(wer, '/haushalt/familie' + p));
    for (const p of ['', '/artikel/neu', '/bilder/neu']) await ja(schreib(wer, '/haushalt/familie' + p));
    for (const p of ['/artikel/neu', '/bilder/neu']) await ja(weg(wer, '/haushalt/familie' + p));
  }
});
const verboten = async (wer, h) => {
  for (const p of ['', '/artikel', '/artikel/a1', '/bilder', '/bilder/b1']) await nein(lies(wer, `/haushalt/${h}${p}`));
  for (const p of ['', '/artikel/a1', '/artikel/neu', '/bilder/neu']) await nein(schreib(wer, `/haushalt/${h}${p}`));
  for (const p of ['', '/artikel/a1', '/bilder/b1']) await nein(weg(wer, `/haushalt/${h}${p}`));
};
test('Fremder Haushalt: kein Lesen, Schreiben, Löschen', { skip }, async () => {
  await verboten('fremd', 'familie');
  await verboten('mutter', 'nachbarn');
});
test('Ohne Eintrag, ohne Haushalt im Eintrag, ohne Login: nichts', { skip }, async () => {
  for (const wer of ['unbekannt', 'ohnefeld', 'leer', null]) { await verboten(wer, 'familie'); await nein(schreib(wer, '/haushalt/eigener')); }
});
test('Niemand kann alle Haushalte oder alle Artikel auflisten', { skip }, async () => {
  for (const wer of ['mutter', 'unbekannt', null]) { await nein(lies(wer, '/haushalt')); await nein(alleArtikel(wer)); }
});
test('Freigabeliste: nur den eigenen Eintrag lesen, nie schreiben', { skip }, async () => {
  await ja(lies('mutter', '/konten/mutter'));
  assert.equal(await lies('unbekannt', '/konten/unbekannt'), 404); // darf nachsehen, es steht nur nichts da
  await nein(lies('mutter', '/konten/sohn'));
  await nein(lies('mutter', '/konten'));
  await nein(lies(null, '/konten/mutter'));
  await nein(schreib('unbekannt', '/konten/unbekannt', { haushalt: 'familie' }));
  await nein(schreib('fremd', '/konten/fremd', { haushalt: 'familie' }));
  await nein(schreib('mutter', '/konten/unbekannt', { haushalt: 'familie' }));
  await nein(weg('mutter', '/konten/mutter'));
  await nein(schreib('unbekannt', '/konten/unbekannt/tief/drin', { haushalt: 'familie' }));
});
test('Freigabe weg: sofort kein Zugriff mehr', { skip }, async () => {
  await ja(schreib(ADMIN, '/konten/gast', { haushalt: 'familie' }));
  await ja(lies('gast', '/haushalt/familie/artikel'));
  await ja(weg(ADMIN, '/konten/gast'));
  await verboten('gast', 'familie');
});
test('Andere Orte in der Datenbank sind zu', { skip }, async () => { await nein(lies('mutter', '/sonstwas/x')); await nein(schreib('mutter', '/sonstwas/x')); });
// Ein Sammel-Schreibvorgang darf höchstens 20 verschiedene Dokumente nachschlagen. Hier ist es immer derselbe Eintrag.
const sammel = (wer, h, n) => ruf(wer, 'POST', ':commit', { writes: Array.from({ length: n }, (_, i) => ({ update: { name: `projects/${P}/databases/(default)/documents/haushalt/${h}/artikel/s${i}`, ...text({ name: 'Ware ' + i }) } })) });
test('Sicherung einspielen: 400 Waren auf einmal, aber nur im eigenen Haushalt', { skip }, async () => {
  await ja(sammel('mutter', 'familie', 400));
  await nein(sammel('mutter', 'nachbarn', 20));
  assert.notEqual(await sammel('mutter', 'nachbarn', 400), 200); // der Emulator meldet hier 500 statt 403, weil die Fehlermeldung zu lang wird
  assert.equal(await lies(ADMIN, '/haushalt/nachbarn/artikel/s0'), 404);
});
test('Haushalt selbst nicht löschbar, andere Untersammlungen zu', { skip }, async () => {
  await nein(weg('mutter', '/haushalt/familie'));
  await nein(schreib('mutter', '/haushalt/familie/sonstwas/x'));
});
