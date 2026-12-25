import * as L from './logik.js';
import { mitSprache } from './sprachen/index.js';
import { uebersetze } from './sprachen/uebersetzer.js';
import { oeffne } from './daten/speicher.js';
import * as Liste from './ansichten/liste.js';
import * as Einkauf from './ansichten/einkauf.js';
import { abtWahl, bildFeld, formular, preisPh, wegFrage } from './ansichten/formular.js';
import { verlauf } from './ansichten/verlauf.js';
import * as Einst from './ansichten/einstellungen.js';
import { login, nichtFrei } from './ansichten/login.js';
import { bildGross, esc } from './ansichten/teile.js';
import { istBild, verkleinere } from './bild.js';
import { ziehe } from './ziehen.js';

const $ = id => document.getElementById(id), dlg = $('dlg');
const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Was nur dieses Gerät betrifft: Sprache, Name, aufgeklappte Bereiche, laufender Einkauf
const GERAET = 'einkauf-geraet-v1';
let geraet = { sprache: 'de', name: '', offen: {}, einkauf: null };
try { geraet = { ...geraet, ...JSON.parse(localStorage.getItem(GERAET)) }; } catch { /* frisch anfangen */ }
const merke = o => { Object.assign(geraet, o); try { localStorage.setItem(GERAET, JSON.stringify(geraet)); } catch { /* gilt dann bis zum Schließen */ } };

let artikel = null, laeden = L.START_LAEDEN, abteilungen = [], konto, ansicht = 'diese', entwurf = null, speicher = null, fehler = '', uhr;
const t = (k, w) => mitSprache(geraet.sprache)(k, w);
// zeig: Name in der eingestellten Sprache. zusatz: so wie eingetragen, falls das anders ist (steht meist auf der Packung)
const uebersetzt = new Map();
function mitAnzeige(a) {
  const k = geraet.sprache + a.name;
  if (!uebersetzt.has(k)) uebersetzt.set(k, uebersetze(a.name, geraet.sprache));
  const neu = uebersetzt.get(k);
  return { ...a, zeig: neu ?? a.name, zusatz: neu ? a.name : '' };
}
const zeigName = a => mitAnzeige(a).zeig;
const zustand = () => ({ artikel: artikel?.map(mitAnzeige), laeden, abteilungen, abt, konto, ansicht, t, jetzt: L.montag(), offen: geraet.offen, sprache: geraet.sprache, name: geraet.name, einkauf: geraet.einkauf });
const abt = id => L.abtName(id, abteilungen, t);
const ladenMit = id => laeden.find(l => l.id === id) ?? { id: 'allgemein' };
const reiheIn = id => L.reihenfolge(ladenMit(id), abteilungen);
const finde = id => artikel.find(a => a.id === id);

function zeige() {
  if (pause) return;
  const z = zustand();
  document.documentElement.lang = geraet.sprache;
  if (geraet.einkauf && artikel && !laeden.some(l => l.id === geraet.einkauf.laden)) { merke({ einkauf: null }); z.einkauf = null; }
  // Das andere Handy kann inzwischen das Letzte abgehakt haben
  if (z.einkauf?.schritt === 'klaeren' && artikel && !Einkauf.lage(z).fehlt.length) { merke({ einkauf: { ...z.einkauf, schritt: 'kasse' } }); z.einkauf = geraet.einkauf; }
  const mussRein = speicher?.cloud && konto === null, gesperrt = konto?.haushalt === null, kauft = !mussRein && artikel && z.einkauf;
  document.body.classList.toggle('einkauf', !!kauft);

  const h = $('hinweis');
  // Safari und die App auf dem Home-Bildschirm haben getrennte Speicher
  h.textContent = fehler ? t(fehler) : navigator.standalone === false ? t('zumHome') : speicher?.cloud ? (navigator.onLine ? '' : t('offline')) : speicher ? t('test') : '';
  h.hidden = !h.textContent;
  h.classList.toggle('schlimm', !!fehler);

  const f = document.activeElement?.closest('[data-a]'), war = f && !dlg.open ? { ...f.dataset } : null;
  $('leiste').innerHTML = kauft ? Einkauf.leiste(z) : '';
  if (mussRein || gesperrt) {
    $('kopf').innerHTML = `<div class="in"><div class="top stand"><h1>${t('titel')}</h1></div></div>`;
    if (gesperrt) $('haupt').innerHTML = nichtFrei(z);
    else if (!$('f-login')) $('haupt').innerHTML = login(z);
    return;
  }
  $('kopf').innerHTML = kauft ? Einkauf.kopf(z) : Liste.kopf(z);
  $('haupt').innerHTML = !artikel ? `<p class="still">${t('laedt')}</p>` : kauft ? Einkauf.einkauf(z) : Liste.liste(z);
  setzeBilderEin();
  if (war) [...document.querySelectorAll(`[data-a="${war.a}"]`)].find(b => b.dataset.id === war.id && b.dataset.abt === war.abt)?.focus({ preventScroll: true });
}

// Setzt geladene Bilder ein. Bild-ids werden nie neu vergeben, deshalb darf alles im Zwischenspeicher bleiben.
const bilder = new Map(), laedtBild = new Set();
function setzeBilderEin() {
  for (const img of document.querySelectorAll('img[data-bild]:not([src])')) {
    const id = img.dataset.bild, da = bilder.get(id);
    if (da) { img.src = da; continue; }
    if (laedtBild.has(id) || !speicher) continue;
    laedtBild.add(id);
    speicher.bild(id).then(d => { if (istBild(d)) bilder.set(id, d); }, () => { /* offline und noch nie geladen */ })
      .finally(() => { laedtBild.delete(id); if (bilder.has(id)) setzeBilderEin(); });
  }
}
// Alte Bilder löschen, sobald eins der Handys die App öffnet. Jedes höchstens einmal versuchen.
const weggeraeumt = new Set();
function raeumeBilder() {
  if (!speicher || !artikel) return;
  for (const a of L.abgelaufeneBilder(artikel, L.montag())) {
    if (weggeraeumt.has(a.bild)) continue;
    weggeraeumt.add(a.bild);
    bilder.delete(a.bild);
    speicher.loescheBild(a.bild);
    speicher.ohneBild(a.id);
  }
}
function neuesBild(daten) {
  const id = neueId();
  bilder.set(id, daten);
  speicher.setzeBild(id, daten);
  return id;
}
async function waehleBild(datei) {
  const f = entwurf, sagt = $('f-sagt');
  sagt.classList.remove('f');
  sagt.textContent = t('bildLaedt');
  f.bildLaeuft = true;
  let daten = null;
  try { daten = await verkleinere(datei); } catch { /* Meldung unten */ }
  f.bildLaeuft = false;
  if (entwurf !== f) return;
  sagt.textContent = daten ? '' : t('fBild');
  sagt.classList.toggle('f', !daten);
  if (daten) f.bildNeu = daten;
  zeigeBildFeld();
}
const zeigeBildFeld = () => { $('f-bild').innerHTML = bildFeld(zustand(), entwurf); setzeBilderEin(); };

function sag(text, zurueck, dauer = 6000) {
  clearTimeout(uhr);
  const el = $('toast');
  el.innerHTML = `<span>${esc(text)}</span>${zurueck ? `<button>${t('undo')}</button>` : ''}`;
  el.hidden = false;
  if (zurueck) el.querySelector('button').onclick = () => { el.hidden = true; zurueck(); };
  uhr = setTimeout(() => { el.hidden = true; }, dauer);
}
// Kurze Meldung oben am Bildschirm. Als Popover liegt sie auch über dem offenen Blatt.
let uhrOben;
function meldeOben(text) {
  const el = $('oben');
  clearTimeout(uhrOben);
  el.hidePopover();
  el.textContent = text;
  el.showPopover();
  uhrOben = setTimeout(() => el.hidePopover(), 3000);
}
function blatt(html) {
  $('blatt').innerHTML = html;
  if (!dlg.open) dlg.showModal();
  setzeBilderEin();
}
const zu = () => dlg.close();
dlg.addEventListener('close', () => { entwurf = null; $('blatt').innerHTML = ''; zeige(); });
dlg.addEventListener('click', e => { if (e.target === dlg) zu(); });

// Tauscht den Inhalt aus, ohne dass das Blatt nach oben springt
function neuImBlatt(html, zeile) {
  const y = dlg.scrollTop;
  blatt(html);
  dlg.scrollTop = y;
  $('blatt').querySelectorAll('.griff')[zeile]?.focus({ preventScroll: true });
}

function sortiere(liste, von, nach, fokus) {
  if (liste === 'laeden') {
    speicher.setzeHaus({ laeden: L.verschiebe(laeden, von, nach - von) });
    return neuImBlatt(Einst.einstellungen(zustand()), fokus);
  }
  setzeLaden(liste, { order: L.verschiebe(reiheIn(liste), von, nach - von) });
  neuImBlatt(Einst.ladenSeite(zustand(), ladenMit(liste)), fokus);
}
dlg.addEventListener('pointerdown', e => {
  const griff = e.target.closest('.griff');
  if (griff && e.button === 0) ziehe(e, griff, dlg, (von, nach) => sortiere(griff.closest('.sortier').dataset.liste, von, nach));
});
// Ohne Finger geht es mit den Pfeiltasten
dlg.addEventListener('keydown', e => {
  const griff = e.target.closest('.griff'), um = { ArrowUp: -1, ArrowDown: 1 }[e.key];
  if (!griff || !um) return;
  e.preventDefault();
  const zeile = griff.closest('.ord'), alle = [...zeile.parentElement.children], von = alle.indexOf(zeile), nach = von + um;
  if (alle[nach]) sortiere(zeile.parentElement.dataset.liste, von, nach, nach);
});

// Abhaken und Zurücknehmen. Bei „Jede Woche“ gehört der Eintrag für die nächste Woche dazu.
const naechste = () => L.plusWochen(L.montag(), 1);
const nachfolger = a => { const n = finde(L.folgeId(a.id, naechste())); return n && !n.done ? n : null; };
function legeNach(a, woche) {
  const neu = L.folge(a, woche, Date.now());
  // Schon von Hand für später eingetragen: Dann läuft es mit dem Eintrag weiter
  const da = artikel.find(x => x.id !== a.id && !x.done && x.woche >= woche && x.laden === neu.laden && L.vergleich(x.name) === L.vergleich(a.name));
  if (!da) speicher.setze(neu);
  else if (!da.jede) speicher.setze({ ...da, jede: true });
}
function hakeAb(a, laden) {
  speicher.setze(L.hakeAb(a, L.montag(), laden, Date.now()));
  if (a.jede) legeNach(a, naechste());
}
function nimmZurueck(a) {
  const n = nachfolger(a);
  if (n) speicher.loesche(n.id);
  speicher.setze(a);
}

const druecke = (feld, wert) => { for (const b of $('blatt').querySelectorAll(`[data-feld="${feld}"]`)) b.setAttribute('aria-pressed', b.dataset.id === wert); };
// Kennt die App die Ware, ist die Abteilung vom letzten Mal ausgewählt, bis man selbst eine antippt
function schlageVor() {
  const f = entwurf;
  if (f.id) return;
  $('f-preis').placeholder = preisPh(t, L.letzterPreis($('f-name').value, f.laden, artikel));
  if (f.selbst) return;
  f.abt = L.gemerkteAbt($('f-name').value, f.laden, artikel, reiheIn(f.laden));
  druecke('abt', f.abt);
}

function trageEin(e) {
  e?.preventDefault();
  const f = entwurf, name = $('f-name').value.trim(), notiz = $('f-notiz').value.trim(), sagt = $('f-sagt');
  const melde = (k, falsch) => { sagt.textContent = t(k, { x: name }); sagt.classList.toggle('f', falsch); if (falsch) $('f-name').focus(); };
  if (!name) return melde('fehltName', true);
  const jetzt = L.montag(), woche = f.wann === 'naechste' ? L.plusWochen(jetzt, 1) : jetzt;
  const art = f.laden === 'allgemein' ? 'normal' : f.art, abteilung = reiheIn(f.laden).includes(f.abt) ? f.abt : 'sonst';
  const doppelt = L.artikelDerWoche(artikel, f.wann, jetzt).some(a => !a.done && a.id !== f.id && L.ladenVon(a, laeden) === f.laden && a.name.toLowerCase() === name.toLowerCase());
  if (doppelt) return melde('doppelt', true);
  const ab = L.brauchtApp(art) ? L.leseEuro($('f-ab').value) : null;
  if (ab === undefined) { melde('fEuro', true); return $('f-ab').focus(); }
  const preis = L.leseEuro($('f-preis').value);
  if (preis === undefined) { melde('fPreis', true); return $('f-preis').focus(); }
  if (f.bildLaeuft) return melde('bildLaedt', false);
  const altesBild = finde(f.id)?.bild, bild = f.bildNeu ? neuesBild(f.bildNeu) : f.bild ?? null;
  if (altesBild && altesBild !== bild) speicher.loescheBild(altesBild);
  const coupon = { ...L.couponTeil(art, ab, f.aktiv === 'ja'), bild }, jede = $('f-jede').checked;

  if (f.id) {
    const alt = finde(f.id);
    if (alt) {
      const neu = { ...alt, ...coupon, name, preis, notiz, art, abt: abteilung, woche, menge: f.menge, laden: f.laden, jede, heimat: alt.laden === f.laden ? alt.heimat ?? null : null };
      speicher.setze(neu);
      if (alt.done && jede !== !!alt.jede) { const n = nachfolger(alt); if (jede) legeNach(neu, naechste()); else if (n) speicher.loesche(n.id); }
    }
    return zu();
  }
  speicher.setze({ ...L.LEER, ...coupon, id: neueId(), name, preis, notiz, art, abt: abteilung, woche, menge: f.menge, laden: f.laden, jede, von: geraet.name, ts: Date.now() });
  meldeOben(t('hinzugefuegt', { n: f.menge, x: name }));
  // Für die nächste Ware ist alles wieder leer
  Object.assign(f, { abt: null, selbst: false, art: 'normal', aktiv: 'nein' });
  for (const feld of ['abt', 'art', 'aktiv']) druecke(feld, f[feld]);
  $('f-coupon').hidden = true;
  merke({ offen: { ...geraet.offen, [f.laden]: true } });
  f.menge = 1;
  f.bild = f.bildNeu = null;
  zeigeBildFeld();
  $('f-menge').textContent = 1;
  $('f-name').value = $('f-preis').value = $('f-notiz').value = $('f-ab').value = '';
  $('f-jede').checked = false;
  $('f-preis').placeholder = t('preisPh');
  sagt.textContent = '';
  $('f-name').focus();
}

function neuerLaden(e) {
  e.preventDefault();
  const name = $('l-neu').value.trim();
  if (!name) return $('l-neu').focus();
  if (laeden.some(l => l.name.toLowerCase() === name.toLowerCase())) { $('l-sagt').textContent = t('ladenDoppelt'); return; }
  const id = neueId(), ausEinst = !!$('s-name');
  speicher.setzeHaus({ laeden: [...laeden, { id, name, app: '' }] });
  merke({ offen: { ...geraet.offen, [id]: true } });
  ausEinst ? neuImBlatt(Einst.einstellungen(zustand())) : zu();
}

// Ungeplantes: direkt in den Wagen, oder noch auf die Liste dieses Ladens
function spontanRein(e, imWagen = true) {
  e?.preventDefault();
  const name = $('sp-name').value.trim(), { laden } = geraet.einkauf, jetzt = L.montag();
  if (!name) { $('sp-sagt').textContent = t('fehltName'); return $('sp-name').focus(); }
  zu();
  const schon = Einkauf.lage(zustand()).offen.find(a => a.name.toLowerCase() === name.toLowerCase());
  if (schon) {
    if (!imWagen) return sag(t('doppelt', { x: name }));
    const a = finde(schon.id);
    hakeAb(a, laden);
    return sag(t('imWagenM', { x: name }), () => nimmZurueck(a));
  }
  const neu = { ...L.LEER, id: neueId(), name, laden, abt: L.gemerkteAbt(name, laden, artikel, reiheIn(laden)) ?? 'sonst', woche: jetzt, von: geraet.name, ts: Date.now(), spontan: true };
  speicher.setze(imWagen ? L.hakeAb(neu, jetzt, laden, Date.now()) : neu);
  sag(t(imWagen ? 'imWagenM' : 'aufListeM', { x: name }), () => speicher.loesche(neu.id));
}

async function meldeAn(e) {
  e.preventDefault();
  $('a-sagt').textContent = '';
  try { await speicher.anmelden($('a-mail').value.trim(), $('a-pw').value); }
  catch (x) { $('a-sagt').textContent = t(L.loginFehler(x.code)); }
}

const setzeLaden = (id, neu) => speicher.setzeHaus({ laeden: laeden.map(l => l.id === id ? { ...l, ...neu } : l) });

const abtDoppelt = (name, ladenId, ausser) => (ladenId ? [ladenId] : ['allgemein', ...laeden.map(l => l.id)]).some(l => reiheIn(l).some(a => a !== ausser && abt(a).toLowerCase() === name.toLowerCase()));
function neueAbteilung(name, ladenId, platzIn, nach) {
  const id = 'x' + neueId(), neu = { abteilungen: [...abteilungen, { id, name, laden: ladenId }] };
  if (platzIn) neu.laeden = laeden.map(l => l.id === platzIn ? { ...l, order: L.setzeNach(reiheIn(platzIn), id, nach) } : l);
  speicher.setzeHaus(neu);
  return id;
}
function abteilungDazu(e) {
  e.preventDefault();
  const hier = e.target.dataset.laden, name = $('n-name').value.trim();
  const nur = e.target.querySelector('[data-a="gilt"][aria-pressed="true"]').dataset.id || null;
  if (!name) return $('n-name').focus();
  if (abtDoppelt(name, nur)) { $('n-sagt').textContent = t('abtDoppelt'); return; }
  neueAbteilung(name, nur, hier, $('n-nach').value);
  blatt(Einst.ladenSeite(zustand(), ladenMit(hier)));
}
function abteilungNennen(e) {
  e.preventDefault();
  const { id, laden } = e.target.dataset, name = $('n-name').value.trim(), da = abteilungen.find(x => x.id === id);
  if (!name) return $('n-name').focus();
  if (abtDoppelt(name, da?.laden ?? null, id)) { $('n-sagt').textContent = t('abtDoppelt'); return; }
  if (name !== abt(id)) speicher.setzeHaus({ abteilungen: da ? abteilungen.map(x => x === da ? { ...x, name } : x) : [...abteilungen, { id, name, laden: null }] });
  blatt(Einst.ladenSeite(zustand(), ladenMit(laden)));
}

// dazu: Eintrag, der dafür entstanden ist. mit: Eintrag, der mit gelöscht wurde. „Rückgängig“ dreht beides um.
function loesche(a, meldung = 'geloescht', dazu, mit) {
  const daten = bilder.get(a?.bild);
  zu();
  if (!a) return;
  speicher.loesche(a.id);
  if (a.bild) speicher.loescheBild(a.bild);
  sag(t(meldung, { x: zeigName(a) }), () => {
    if (dazu && finde(dazu)) speicher.loesche(dazu);
    if (mit) speicher.setze(mit);
    if (daten) speicher.setzeBild(a.bild, daten);
    speicher.setze(a);
  });
}

// Kurz zeigen, dass der Haken sitzt, bevor die Zeile verschwindet. Gespeichert ist sofort.
let pause = 0;
function inDenWagen(a) {
  document.querySelector(`.ware[data-id="${CSS.escape(a.id)}"]`)?.classList.add('drin');
  clearTimeout(pause);
  pause = setTimeout(() => { pause = 0; zeige(); }, 600);
  hakeAb(a, geraet.einkauf.laden);
  sag(t('imWagenM', { x: zeigName(a) }), () => nimmZurueck(a), 4000);
}

// Wechselt den Bildschirm im Einkauf. Ist nichts mehr zu klären, geht es von selbst zur Kasse.
function schritt(neu) {
  const e = { ...geraet.einkauf, ...neu };
  if (e.schritt === 'klaeren' && !Einkauf.lage({ ...zustand(), einkauf: e }).fehlt.length) e.schritt = 'kasse';
  merke({ einkauf: e });
  clearTimeout(pause); pause = 0;
  $('toast').hidden = true;
  zeige();
  scrollTo(0, 0);
}
function zurueck(id, a) {
  if (a) nimmZurueck(a);
  if (geraet.einkauf) schritt({ schritt: 'klaeren', geklaert: (geraet.einkauf.geklaert ?? []).filter(x => x !== id) });
}

// Bildschirm bleibt beim Einkaufen an
let sperre = null;
async function wach() {
  if (!geraet.einkauf || document.hidden || sperre || !navigator.wakeLock) return;
  try {
    sperre = await navigator.wakeLock.request('screen');
    sperre.addEventListener('release', () => { sperre = null; });
  } catch { sperre = null; }
}

const AKTION = {
  woche(d) { ansicht = d.id; zeige(); scrollTo(0, 0); },
  klapp(d) { merke({ offen: { ...geraet.offen, [d.id]: event.target.closest('button').getAttribute('aria-expanded') !== 'true' } }); zeige(); },
  neu(d) {
    entwurf = { laden: d.id, selbst: !!d.abt, abt: d.abt ?? null, name: '', preis: '', notiz: '', menge: 1, art: 'normal', ab: '', aktiv: 'nein', wann: geraet.einkauf ? 'diese' : ansicht, jede: false };
    blatt(formular(zustand(), entwurf));
    $('f-name').focus();
  },
  aendern(d) {
    const a = finde(d.id);
    entwurf = { ...a, zeig: zeigName(a), zuletzt: L.letzterPreis(a.name, L.ladenVon(a, laeden), artikel), laden: L.ladenVon(a, laeden), ab: a.ab ? L.zeigeEuro(a.ab) : '', preis: a.preis ? L.zeigeEuro(a.preis) : '', aktiv: a.aktiv ? 'ja' : 'nein', wann: a.woche > L.montag() ? 'naechste' : 'diese' };
    blatt(formular(zustand(), entwurf));
  },
  setz(d) {
    entwurf[d.feld] = d.id;
    if (d.feld === 'abt') entwurf.selbst = true;
    druecke(d.feld, d.id);
    if (d.feld === 'art') $('f-coupon').hidden = !L.brauchtApp(d.id);
    if (d.feld === 'laden') { $('f-preis').placeholder = preisPh(t, L.letzterPreis($('f-name').value, d.id, artikel)); $('f-rabatt').hidden = d.id === 'allgemein'; $('f-abt').innerHTML = abtWahl(zustand(), entwurf); }
  },
  abtneu() {
    $('f-abt').querySelector('.leer').outerHTML = `<div class="bwf voll"><input id="f-neu" maxlength="40" autocomplete="off" aria-label="${t('abtName')}" placeholder="${esc(t('abtPh'))}"><button type="button" class="main" data-a="abtsetz">${t('eintragen')}</button></div>`;
    $('f-neu').focus();
  },
  abtsetz() {
    const name = $('f-neu').value.trim(), nur = entwurf.laden === 'allgemein' ? null : entwurf.laden;
    if (!name) return $('f-neu').focus();
    const da = reiheIn(entwurf.laden).find(a => abt(a).toLowerCase() === name.toLowerCase());
    entwurf.abt = da ?? neueAbteilung(name, nur);
    entwurf.selbst = true;
    $('f-abt').innerHTML = abtWahl(zustand(), entwurf);
    $('f-abt').querySelector('[aria-pressed="true"]').focus();
  },
  menge(d) { entwurf.menge = Math.max(1, Math.min(99, entwurf.menge + Number(d.id))); $('f-menge').textContent = entwurf.menge; },
  // Steht noch etwas im Feld, wird es erst eingetragen
  fertig() {
    const etwas = () => entwurf && ($('f-name').value.trim() || entwurf.bildNeu || entwurf.bildLaeuft);
    if (etwas()) trageEin();
    if (!etwas()) zu();
  },
  weg() {
    const a = finde(entwurf.id);
    if (!a?.jede) return loesche(a);
    $('blatt').querySelector('.fest').innerHTML = wegFrage(t, entwurf);
    $('blatt').querySelector('.frage button').focus();
  },
  // Abgehaktes hat den Eintrag für die nächste Woche schon. Sonst entsteht er jetzt, eine Woche nach dem gelöschten.
  wegeinmal() {
    const a = finde(entwurf.id);
    if (!a || a.done) return loesche(a);
    const heute = L.montag(), woche = L.plusWochen(a.woche > heute ? a.woche : heute, 1);
    legeNach(a, woche);
    loesche(a, 'ausgelassen', L.folgeId(a.id, woche));
  },
  wegimmer() { const a = finde(entwurf.id), n = a && nachfolger(a); if (n) speicher.loesche(n.id); loesche(a, 'geloescht', null, n); },
  verlauf() { blatt(verlauf(zustand())); },
  bild(d) { blatt(bildGross(t, mitAnzeige(finde(d.id)))); },
  bildweg() { entwurf.bild = entwurf.bildNeu = null; zeigeBildFeld(); },
  hake(d) {
    const a = finde(d.id);
    if (geraet.einkauf && !a.done) return inDenWagen(a);
    // Doppelt getippt: Die Zeile ist schon abgehakt, steht aber noch oben
    if (geraet.einkauf && !event.target.closest('.wagen')) return;
    if (!a.done) return hakeAb(a, null);
    // Ohne Nachfolger wurde „Jede Woche“ inzwischen beendet oder läuft mit einem anderen Eintrag weiter
    nimmZurueck({ ...L.machAuf(a), jede: !!nachfolger(a)?.jede });
  },

  start() { blatt(Einkauf.ladenWahl(zustand())); },
  los(d) { merke({ einkauf: { laden: d.id, start: Date.now() } }); ansicht = 'diese'; $('toast').hidden = true; zu(); scrollTo(0, 0); wach(); },
  aktiviert(d) { speicher.setze({ ...finde(d.id), aktiv: true }); },
  spontan() { blatt(Einkauf.spontan(zustand())); $('sp-name').focus(); },
  spontanspaeter() { spontanRein(null, false); },
  zurkasse() { schritt({ schritt: 'klaeren', geklaert: [] }); },
  zurliste() { schritt({ schritt: null, geklaert: [], woanders: null }); },
  dochda(d) { const a = finde(d.id); hakeAb(a, geraet.einkauf.laden); schritt({}); sag(t('imWagenM', { x: zeigName(a) }), () => zurueck(d.id, a)); },
  vergessen(d) { schritt({ geklaert: [...geraet.einkauf.geklaert, d.id] }); sag(t('vergessenM', { x: zeigName(finde(d.id)) }), () => zurueck(d.id)); },
  restlassen() { schritt({ geklaert: artikel.map(a => a.id) }); },
  nichtda(d) { schritt({ woanders: d.id }); },
  dochnicht() { schritt({ woanders: null }); },
  verlege(d) {
    const a = finde(d.id), name = d.ziel === 'allgemein' ? t('allgemein') : ladenMit(d.ziel).name;
    speicher.setze(L.verlege(a, d.ziel, geraet.einkauf.laden, Date.now()));
    schritt({ woanders: null });
    sag(t('verlegt', { x: zeigName(a), y: name }), () => zurueck(d.id, a));
  },
  beenden() {
    const { offen, wagen } = Einkauf.lage(zustand());
    merke({ einkauf: null });
    sperre?.release();
    ansicht = 'diese';
    zeige();
    scrollTo(0, 0);
    sag(t('ende', { a: wagen.length, b: offen.length }));
  },

  zu,
  einst() { blatt(Einst.einstellungen(zustand())); },
  neuladen() { blatt(Einst.ladenDazu(zustand())); $('l-neu').focus(); },
  sprache(d) { merke({ sprache: d.id }); zeige(); neuImBlatt(Einst.einstellungen(zustand())); },
  laden(d) { blatt(Einst.ladenSeite(zustand(), laeden.find(l => l.id === d.id))); },
  ladenfrage(d) { neuImBlatt(Einst.ladenSeite(zustand(), laeden.find(l => l.id === d.id), true)); dlg.scrollTop = dlg.scrollHeight; },
  ladenweg(d) {
    for (const a of artikel) if (a.laden === d.id) speicher.setze({ ...a, ...L.couponTeil('normal'), laden: 'allgemein', art: 'normal', notiz: [a.art !== 'normal' && t(a.art), a.notiz].filter(Boolean).join(' ').slice(0, 60) });
    speicher.setzeHaus({ laeden: laeden.filter(l => l.id !== d.id), abteilungen: abteilungen.filter(e => e.laden !== d.id) });
    blatt(Einst.einstellungen(zustand()));
  },
  abtseite(d) { blatt(Einst.abtDazu(zustand(), ladenMit(d.laden))); $('n-name').focus(); },
  gilt(d) { for (const b of $('blatt').querySelectorAll('[data-a="gilt"]')) b.setAttribute('aria-pressed', b.dataset.id === d.id); },
  abt(d) { blatt(Einst.abtSeite(zustand(), d.id, ladenMit(d.laden))); },
  abtfrage(d) { blatt(Einst.abtSeite(zustand(), d.id, ladenMit(d.laden), true)); },
  abtweg(d) { speicher.setzeHaus({ abteilungen: abteilungen.filter(e => e.id !== d.id) }); blatt(Einst.ladenSeite(zustand(), ladenMit(d.laden))); },
  async teilen() {
    const text = Liste.teilText(zustand());
    if (!text) return sag(t('teilLeer'));
    if (navigator.share) {
      try { return await navigator.share({ text }); }
      catch (e) { if (e.name === 'AbortError') return; /* selbst abgebrochen, sonst kopieren */ }
    }
    try { await navigator.clipboard.writeText(text); sag(t('teilKopiert')); }
    catch { sag(t('teilNicht')); }
  },
  abfrage() { $('s-ab').innerHTML = Einst.abfrage(t); },
  abmelden() { zu(); speicher.abmelden(); },
  async pwneu() {
    const mail = $('a-mail').value.trim();
    if (!mail) { $('a-sagt').textContent = t('pwErst'); return $('a-mail').focus(); }
    try { await speicher.passwortNeu(mail); } catch (x) {
      // Ob es das Konto gibt, verrät die App nicht
      const f = L.loginFehler(x.code);
      if (f !== 'loginFalsch' && f !== 'fRechte') { $('a-sagt').textContent = t(f); return; }
    }
    $('a-sagt').textContent = t('pwMail');
  }
};

document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) AKTION[b.dataset.a](b.dataset); });
document.addEventListener('submit', e => ({ 'f-artikel': trageEin, 'f-spontan': spontanRein, 'f-laden': neuerLaden, 'f-abteilung': abteilungDazu, 'f-abtname': abteilungNennen, 'f-login': meldeAn })[e.target.id]?.(e));
document.addEventListener('input', e => {
  if (e.target.id === 'f-name') schlageVor();
  const m = e.target.closest('form')?.querySelector('.sagt'); if (m) { m.textContent = ''; } });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'f-neu') { e.preventDefault(); AKTION.abtsetz(); } });
document.addEventListener('change', e => {
  if (e.target.id === 'f-datei' && e.target.files[0]) waehleBild(e.target.files[0]);
  if (e.target.id === 's-name') merke({ name: e.target.value.trim() });
  if (e.target.id === 'l-app') setzeLaden(e.target.dataset.id, { app: e.target.value.trim() });
  if (e.target.id === 'l-name' && e.target.value.trim()) setzeLaden(e.target.dataset.id, { name: e.target.value.trim() });
});
document.addEventListener('toggle', e => { if (e.target.id === 'erl') merke({ offen: { ...geraet.offen, _erl: e.target.open } }); }, true);
for (const [ziel, was] of [[document, 'visibilitychange'], [window, 'online'], [window, 'offline']]) ziel.addEventListener(was, () => { if (!document.hidden) { zeige(); wach(); raeumeBilder(); } });

zeige();
wach();
oeffne({
  daten(d) { artikel = d.artikel; laeden = d.laeden ?? L.START_LAEDEN; abteilungen = d.abteilungen ?? []; fehler = ''; zeige(); raeumeBilder(); },
  konto(k) {
    if (!k || k.haushalt !== konto?.haushalt) { artikel = null; fehler = ''; if (dlg.open) zu(); }
    konto = k; zeige();
  },
  fehler(k) { fehler = k; zeige(); }
}).then(s => { speicher = s; zeige(); raeumeBilder(); }, e => { console.error(e); fehler = 'fLaden'; zeige(); });

navigator.storage?.persist?.().catch(() => {});

// Neue Version: beim Zurückkommen danach schauen und neu laden, aber nicht mitten im Eintragen
if (navigator.serviceWorker) {
  const lief = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(r => document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); }), () => { /* ohne geht es auch, nur nicht offline */ });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!lief) return;
    dlg.open ? dlg.addEventListener('close', () => location.reload(), { once: true }) : location.reload();
  });
}
