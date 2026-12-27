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
test('Haushalt selbst nicht löschbar, andere Untersammlungen zu', { skip }, async () => {
  await nein(weg('mutter', '/haushalt/familie'));
  await nein(schreib('mutter', '/haushalt/familie/sonstwas/x'));
});

// Verschlüsselte Haushalte und Einladungen
const wert = v => v === null ? { nullValue: null } : typeof v === 'number' ? { integerValue: v } : v instanceof Date ? { timestampValue: v.toISOString() } : typeof v === 'object' ? { mapValue: { fields: felder(v) } } : { stringValue: v };
const felder = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, wert(v)]));
const setz = (wer, pfad, o) => ruf(wer, 'PATCH', pfad, { fields: felder(o) });
const NAME = `projects/${P}/databases/(default)/documents`;
const zusammen = (wer, ...teile) => ruf(wer, 'POST', ':commit', { writes: teile.map(([pfad, o]) => o ? { update: { name: NAME + pfad, fields: felder(o) } } : { delete: NAME + pfad }) });
const inTagen = n => new Date(Date.now() + n * 864e5), ID = n => String(n).padStart(26, '0');
const ZU = { v: 1, kennung: 'ABC' }, GEHEIM = { v: 1, c: 'xyz' };

test('Verschlüsselt: nichts Lesbares mehr, kein Zurück', { skip }, async () => {
  await ja(setz(ADMIN, '/konten/anna', { haushalt: 'dicht' }));
  await ja(setz('anna', '/haushalt/dicht', { laeden: 'alt' }));
  await ja(setz('anna', '/haushalt/dicht/artikel/a1', { name: 'Milch' })); // vorher geht es noch
  await nein(setz('anna', '/haushalt/dicht', { ...ZU, notiz: 'lesbar' }));
  await nein(setz('anna', '/haushalt/dicht', { ...ZU, laeden: { a: 'lesbar' } }));
  await ja(setz('anna', '/haushalt/dicht', { ...ZU, laeden: 'c', vorrat: { x: 'c' }, rest: 1 }));
  for (const p of ['/artikel/a1', '/artikel/neu', '/bilder/neu']) {
    await nein(setz('anna', '/haushalt/dicht' + p, { name: 'Milch' }));
    await nein(setz('anna', '/haushalt/dicht' + p, { ...GEHEIM, name: 'Milch' }));
    await ja(setz('anna', '/haushalt/dicht' + p, GEHEIM));
    await ja(lies('anna', '/haushalt/dicht' + p));
  }
  await ja(setz('anna', '/haushalt/dicht/artikel/a1', { ...GEHEIM, ohneBild: 1 }));
  await nein(setz('anna', '/haushalt/dicht', { laeden: 'wieder offen' }));
  await nein(setz('anna', '/haushalt/dicht', { ...ZU, kennung: 'anderer Schlüssel' }));
  await ja(setz('anna', '/haushalt/dicht', ZU));
  await nein(setz('fremd', '/haushalt/dicht/artikel/a1', GEHEIM));
});
test('Schlüssel: jeder nur den eigenen', { skip }, async () => {
  const s = { haushalt: 'familie', salz: 's', runden: 600000, c: 'c' };
  await ja(setz('mutter', '/schluessel/mutter', s));
  await ja(lies('mutter', '/schluessel/mutter'));
  for (const wer of ['sohn', 'fremd', null]) { await nein(lies(wer, '/schluessel/mutter')); await nein(setz(wer, '/schluessel/mutter', s)); await nein(weg(wer, '/schluessel/mutter')); }
  await nein(lies('mutter', '/schluessel'));
  await nein(setz('mutter', '/schluessel/mutter', { ...s, passwort: 'x' }));
});
test('Einladung: gilt einmal, nur mit der richtigen Nummer, nur kurz', { skip }, async () => {
  const E = '/haushalt/familie/einladungen/', rein = (wer, id, haushalt = 'familie') => [[`/konten/${wer}`, { haushalt, einladung: id }], [`/haushalt/${haushalt}/einladungen/${id}`]];
  await nein(setz('fremd', E + ID(1), { bis: inTagen(1) }));
  await nein(setz('mutter', E + ID(1), { bis: inTagen(30) }));
  await nein(setz('mutter', E + ID(1), { bis: inTagen(1), schluessel: 'x' }));
  await ja(setz('mutter', E + ID(1), { bis: inTagen(1) }));
  await nein(lies('gast2', E + ID(1)));
  await nein(ruf('gast2', 'GET', E.slice(0, -1)));
  await nein(zusammen('gast2', ...rein('gast2', ID(2)))); // falsche Nummer
  await nein(zusammen('gast2', rein('gast2', ID(1))[0])); // ohne sie zu verbrauchen
  await nein(zusammen('gast2', ...rein('gast2', ID(1), 'nachbarn'))); // anderer Haushalt
  await nein(zusammen('gast2', ...rein('gast3', ID(1)))); // für jemand anderen
  await nein(weg('gast2', E + ID(1)));
  await nein(zusammen('fremd', ...rein('fremd', ID(1)))); // hat schon einen Haushalt
  await ja(zusammen('gast2', ...rein('gast2', ID(1)), ['/schluessel/gast2', { haushalt: 'familie', salz: 's', runden: 600000, c: 'c' }]));
  await ja(lies('gast2', '/haushalt/familie/artikel'));
  await nein(zusammen('gast3', ...rein('gast3', ID(1)))); // verbraucht
  await ja(setz(ADMIN, E + ID(3), { bis: inTagen(-1) }));
  await nein(zusammen('gast3', ...rein('gast3', ID(3)))); // abgelaufen
  await ja(ruf('mutter', 'GET', E.slice(0, -1)));
  await ja(weg('mutter', E + ID(3)));
});
