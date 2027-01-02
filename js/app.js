import * as L from './logik.js';
import { mitSprache } from './sprachen/index.js';
import { uebersetze } from './sprachen/uebersetzer.js';
import { oeffne } from './daten/speicher.js';
import * as Liste from './ansichten/liste.js';
import { couponName, couponSeite, wocheVon } from './ansichten/coupon.js';
import * as Einkauf from './ansichten/einkauf.js';
import { abtWahl, bildFeld, formular, fuss, mengeLabel, preisPh, wegFrage, werte } from './ansichten/formular.js';
import { verlauf } from './ansichten/verlauf.js';
import * as Einst from './ansichten/einstellungen.js';
import { login } from './ansichten/login.js';
import * as Tresor from './ansichten/tresor.js';
import * as Inventur from './ansichten/inventur.js';
import { bildGross, esc, kopfzeile, seitenLeiste, vollFrage, wischKnopf } from './ansichten/teile.js';
import { richteWischenEin, wischt } from './wischen.js';
import { bestand, gehtAus, vollBei } from './vorrat.js';
import { istBild, verkleinere } from './bild.js';
import { ziehe } from './ziehen.js';

const $ = id => document.getElementById(id), dlg = $('dlg');
const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Was nur dieses Gerät betrifft: Sprache, Name, aufgeklappte Bereiche, laufender Einkauf
const GERAET = 'einkauf-geraet-v1';
let geraet = { sprache: 'de', name: '', offen: {}, einkauf: null };
try { geraet = { ...geraet, ...JSON.parse(localStorage.getItem(GERAET)) }; } catch { /* frisch anfangen */ }
const merke = o => { Object.assign(geraet, o); try { localStorage.setItem(GERAET, JSON.stringify(geraet)); } catch { /* gilt dann bis zum Schließen */ } };

let artikel = null, laeden = L.START_LAEDEN, abteilungen = [], vorrat = {}, konto, seite = 'liste', ansicht = 'diese', entwurf = null, speicher = null, fehler = '', uhr;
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
// Inventur mit Anzeigenamen. offen: steht diese Woche schon auf der Liste
function waren() {
  const offen = new Set(L.artikelDerWoche(artikel ?? [], 'diese', L.montag()).filter(a => !a.done).map(a => L.vergleich(a.name)));
  return bestand(artikel ?? [], vorrat).map(w => ({ ...mitAnzeige(w), offen: offen.has(w.key) }));
}
const imLaden = () => !!geraet.einkauf && !geraet.einkauf.pause;
const zustand = () => ({ artikel: artikel?.map(mitAnzeige), bestand: waren(), seite, laeden, abteilungen, abt, konto, ansicht, t, jetzt: L.montag(), offen: geraet.offen, sprache: geraet.sprache, name: geraet.name, einkauf: geraet.einkauf });
const abt = (id, ladenId) => L.abtName(id, abteilungen, t, ladenId);
const ladenMit = id => laeden.find(l => l.id === id) ?? { id: 'allgemein' };
const reiheIn = id => L.reihenfolge(ladenMit(id), abteilungen);
const finde = id => artikel.find(a => a.id === id);

function zeige() {
  if (gezeigt || wischt()) return;
  const z = zustand();
  document.documentElement.lang = geraet.sprache;
  if (geraet.einkauf && artikel && !laeden.some(l => l.id === geraet.einkauf.laden)) { merke({ einkauf: null }); z.einkauf = null; }
  // Das andere Handy kann inzwischen das Letzte abgehakt haben
  if (z.einkauf?.schritt === 'klaeren' && artikel && !Einkauf.lage(z).fehlt.length) { merke({ einkauf: { ...z.einkauf, schritt: 'kasse' } }); z.einkauf = geraet.einkauf; }
  const mussRein = speicher?.cloud && konto === null, zeigtCode = !!geraet.codeOffen && konto?.tresor === 'offen', gesperrt = Tresor.gesperrt(konto) || zeigtCode, kauft = !mussRein && !gesperrt && artikel && imLaden();
  document.body.classList.toggle('einkauf', !!kauft);
  const drin = !mussRein && !gesperrt && artikel, zeigtInventur = drin && !kauft && seite === 'inventur';
  const pausiert = drin && !kauft && z.einkauf;
  document.body.classList.toggle('mitnav', !!drin && !kauft);
  document.body.classList.toggle('pausiert', !!pausiert);

  const h = $('hinweis');
  // Safari und die App auf dem Home-Bildschirm haben getrennte Speicher
  h.textContent = fehler ? t(fehler) : navigator.standalone === false ? t('zumHome') : speicher?.cloud ? (navigator.onLine ? '' : t('offline')) : speicher ? t('test') : '';
  h.hidden = !h.textContent;
  h.classList.toggle('schlimm', !!fehler);

  const f = document.activeElement?.closest('[data-a]'), war = f && !dlg.open ? { ...f.dataset } : null;
  $('leiste').innerHTML = kauft ? Einkauf.leiste(z) : drin ? seitenLeiste(z, pausiert ? Einkauf.fortsetzen(z) : '') : '';
  if (mussRein || gesperrt) {
    $('kopf').innerHTML = `<div class="in"><div class="top stand"><h1>${t('titel')}</h1></div></div>`;
    // Nur neu zeichnen, wenn sich etwas geändert hat: Sonst ginge Eingetipptes verloren
    const seite = [gesperrt, zeigtCode && notfall, konto?.hatPw, geraet.sprache].join();
    if (gesperrt) {
      if ($('haupt').dataset.seite === seite) return;
      $('haupt').dataset.seite = seite;
      if (!zeigtCode) $('haupt').innerHTML = Tresor.zuSeite(z);
      else if (notfall) $('haupt').innerHTML = Tresor.codeSeite(t, notfall);
      else { $('haupt').innerHTML = `<p class="still">${t('laedt')}</p>`; holeCode().then(zeige); }
      return;
    }
    delete $('haupt').dataset.seite;
    if (!$('f-login')) $('haupt').innerHTML = login(z);
    return;
  }
  delete $('haupt').dataset.seite;
  $('kopf').innerHTML = kauft ? Einkauf.kopf(z) : zeigtInventur ? Inventur.kopf(z) : Liste.kopf(z);
  $('haupt').innerHTML = !artikel ? `<p class="still">${t('laedt')}</p>` : kauft ? Einkauf.einkauf(z) : zeigtInventur ? Inventur.inventur(z) : Liste.liste(z);
  setzeBilderEin();
  wischenBleibt();
  if (war) [...document.querySelectorAll(`[data-a="${war.a}"]`)].find(b => b.dataset.id === war.id && b.dataset.abt === war.abt && b.dataset.key === war.key)?.focus({ preventScroll: true });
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
const zeigeBildFeld = () => { $('f-bild').innerHTML = bildFeld(zustand(), entwurf); setzeBilderEin(); zeigeWerte(); };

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
  if (!dlg.open) { dlg.showModal(); gleite($('blatt')); }
  setzeBilderEin();
}

// Blätter gleiten von unten herein und nach unten hinaus
const ruhig = matchMedia('(prefers-reduced-motion:reduce)');
function gleite(el, hinaus) {
  if (ruhig.matches) return null;
  const weg = [{ transform: 'translateY(100%)' }, { transform: 'none' }];
  return el.animate(hinaus ? weg.reverse() : weg, { duration: hinaus ? 200 : 300, easing: hinaus ? 'ease-in' : 'cubic-bezier(.2,.8,.2,1)', fill: hinaus ? 'forwards' : 'none' });
}
const blende = (el, von, bis) => ruhig.matches ? null : el.animate([{ opacity: von }, { opacity: bis }], { duration: 200, fill: 'forwards' });
let schliesst = false;
function zu() {
  if (!dlg.open || schliesst) return;
  zeige();
  const bewegt = gleite($('blatt'), true);
  if (!bewegt) return schluss();
  schliesst = true;
  dlg.classList.add('geht');
  for (const el of dlg.querySelectorAll('.hinten')) gleite(el, true);
  for (const el of dlg.querySelectorAll('.schleier')) blende(el, 1, 0);
  bewegt.onfinish = schluss;
}
// Ein zweiter Tipp, während das Blatt schon hinausgleitet, darf nichts mehr auslösen
for (const was of ['click', 'submit', 'keydown']) dlg.addEventListener(was, e => { if (schliesst) { e.preventDefault(); e.stopPropagation(); } }, true);

// Standbild des offenen Blatts. Ohne ids, damit $() immer das echte findet.
function standbild() {
  const echt = $('blatt'), bild = echt.cloneNode(true), felder = echt.querySelectorAll('input, select');
  bild.querySelectorAll('input, select').forEach((f, i) => { f.value = felder[i].value; });
  for (const el of [bild, ...bild.querySelectorAll('[id]')]) el.removeAttribute('id');
  bild.inert = true;
  bild.classList.add('hinten');
  return bild;
}
// Das bisherige Blatt bleibt abgedunkelt hinter dem neuen liegen
function legeDahinter() {
  const bild = standbild(), schleier = document.createElement('div'), y = $('blatt').scrollTop;
  schleier.className = 'schleier';
  $('blatt').before(bild, schleier);
  bild.scrollTop = y;
  blende(schleier, 0, 1);
}
// Das vorderste gleitet hinaus, darunter liegt schon das vorige
function nimmWeg() {
  const bild = standbild(), y = $('blatt').scrollTop, schleier = [...dlg.querySelectorAll('.schleier')].at(-1);
  schleier.previousElementSibling.remove();
  if (ruhig.matches) return schleier.remove();
  $('blatt').getAnimations().forEach(a => a.cancel());
  schleier.classList.replace('schleier', 'geht');
  $('blatt').after(schleier, bild);
  bild.scrollTop = y;
  blende(schleier, 1, 0);
  gleite(bild, true).onfinish = () => { schleier.remove(); bild.remove(); };
}

// Seiten, von denen es weitergeht, von außen nach innen: {zeichne, y, laden, neu, frage}
// neu: geändert, aber noch nicht gespeichert. danach: wohin es geht, sobald das geklärt ist
let pfad = [], danach = null;
const ebene = () => pfad.at(-1), ebeneVon = laden => pfad.find(p => p.laden === laden);
const ladenJetzt = id => ({ ...ladenMit(id), ...ebeneVon(id)?.neu });
function laedenJetzt() {
  const folge = ebeneVon('laeden')?.neu.folge, platz = l => folge.includes(l.id) ? folge.indexOf(l.id) : folge.length;
  return folge ? [...laeden].sort((a, b) => platz(a) - platz(b)) : laeden;
}
function geaendert(p) {
  if (p?.laden === 'laeden') return laedenJetzt().some((l, i) => l.id !== laeden[i].id);
  if (!p?.laden) return false;
  const alt = ladenMit(p.laden), { name, app, order } = p.neu;
  return (name !== undefined && name.trim() !== alt.name) || (app !== undefined && app.trim() !== (alt.app ?? '')) || (!!order && order.join() !== reiheIn(p.laden).join());
}
function zeichne(y = 0) {
  blatt(ebene().zeichne());
  zeigeLeiste();
  $('blatt').scrollTop = y;
}
function zeigeLeiste() {
  if (!$('e-fest')) return;
  $('e-fest').hidden = !geaendert(ebene());
  $('e-frage').hidden = !danach;
}
function geh(malen, laden) {
  const tiefer = pfad.length > 0;
  if (tiefer) { Object.assign(ebene(), { y: $('blatt').scrollTop, frage: false }); legeDahinter(); }
  pfad.push({ zeichne: malen, laden, neu: {} });
  zeichne();
  if (tiefer) gleite($('blatt'));
}
// Fragt nach, falls hier etwas noch nicht gespeichert ist
function haeltAuf(weiter) {
  danach = geaendert(ebene()) ? weiter : null;
  if (!danach) return false;
  zeigeLeiste();
  $('e-fest').querySelector('.main').focus({ preventScroll: true });
  return true;
}
function rueck() {
  if (haeltAuf(rueck)) return;
  if (pfad.length < 2) return zu();
  nimmWeg();
  pfad.pop();
  zeichne(ebene().y);
}
// Das X: alles schließen
function raus() {
  while (pfad.length) {
    if (haeltAuf(raus)) return;
    if (!pfad.slice(0, -1).some(geaendert)) break;
    nimmWeg();
    pfad.pop();
    zeichne(ebene().y);
  }
  zu();
}
function geklaert(meldung) {
  const weiter = danach;
  ebene().neu = {};
  danach = null;
  if (meldung) meldeOben(t(meldung));
  weiter ? weiter() : zeichne($('blatt').scrollTop);
}
function speichereSeite() {
  const { laden, neu } = ebene();
  if (laden === 'laeden') { setzeHaus({ laeden: laedenJetzt() }); return geklaert('gespeichert'); }
  const teil = { ...neu, ...(neu.app !== undefined && { app: neu.app.trim() }) };
  if (neu.name !== undefined) {
    teil.name = neu.name.trim();
    const fehlt = !teil.name ? 'fehltLaden' : laeden.some(l => l.id !== laden && l.name.toLowerCase() === teil.name.toLowerCase()) ? 'ladenDoppelt' : '';
    if (fehlt) { $('e-sagt').textContent = t(fehlt); return $('l-name').focus(); }
  }
  setzeHaus({ laeden: laeden.map(l => l.id === laden ? { ...l, ...teil } : l) });
  geklaert('gespeichert');
}
// Firebase meldet Änderungen erst einen Moment später zurück. Das Blatt wird aber sofort neu gezeichnet.
function setzeHaus(teil) {
  if (teil.laeden) laeden = teil.laeden;
  if (teil.abteilungen) abteilungen = teil.abteilungen;
  speicher.setzeHaus(teil);
}

// Das iPhone legt die Tastatur über die App, statt sie kleiner zu machen. Das Fenster nimmt deshalb nur den Platz darüber.
const sicht = window.visualViewport;
function weicheAus() {
  const tastatur = Math.abs(sicht.scale - 1) < 0.01 && document.documentElement.clientHeight - sicht.height > 120;
  dlg.classList.toggle('tastatur', tastatur);
  if (!tastatur) return;
  dlg.style.setProperty('--hoch', `${sicht.height}px`);
  dlg.style.setProperty('--oben', `${sicht.offsetTop}px`);
  zeigeFeld();
}
// Oben und unten im Fenster stehen feste Leisten, dazwischen soll das Feld zu sehen sein
function zeigeFeld() {
  const feld = document.activeElement, b = $('blatt');
  if (!dlg.classList.contains('tastatur') || !b.contains(feld) || !feld.matches('input,textarea,select') || feld.closest('.fest')) return;
  const r = feld.getBoundingClientRect(), leiste = b.querySelector('.fest:not([hidden])');
  const oben = b.querySelector('.bt').getBoundingClientRect().bottom + 36, unten = (leiste ? leiste.getBoundingClientRect().top : b.getBoundingClientRect().bottom) - 12;
  if (r.bottom > unten) b.scrollTop += r.bottom - unten;
  else if (r.top < oben) b.scrollTop -= oben - r.top;
}
dlg.addEventListener('focusin', () => requestAnimationFrame(zeigeFeld));
sicht?.addEventListener('resize', weicheAus);
sicht?.addEventListener('scroll', () => { if (dlg.classList.contains('tastatur')) dlg.style.setProperty('--oben', `${sicht.offsetTop}px`); });

// Räumt sofort auf und nicht erst beim close-Ereignis: Das kommt später und könnte ein neu geöffnetes Blatt treffen
function schluss() {
  dlg.close();
  entwurf = null; pfad = []; danach = null; schliesst = false;
  dlg.classList.remove('geht');
  $('blatt').getAnimations().forEach(a => a.cancel());
  $('blatt').innerHTML = '';
  dlg.replaceChildren($('blatt'));
  zeige();
}
dlg.addEventListener('close', () => { if (!dlg.open && $('blatt').innerHTML) schluss(); });
// Auf das Menü dahinter getippt: einen Schritt zurück
dlg.addEventListener('click', e => { if (!e.target.closest('.blatt')) rueck(); });
dlg.addEventListener('cancel', e => { if (e.target === dlg) { e.preventDefault(); rueck(); } });

// Sortiert wird erst nur hier auf dem Handy, verschickt wird beim Speichern
function sortiere(liste, von, nach, fokus) {
  const { neu } = ebene();
  if (liste === 'laeden') neu.folge = L.verschiebe(laedenJetzt(), von, nach - von).map(l => l.id);
  else neu.order = L.verschiebe(L.reihenfolge(ladenJetzt(liste), abteilungen), von, nach - von);
  danach = null;
  zeichne($('blatt').scrollTop);
  $('blatt').querySelectorAll('.griff')[fokus]?.focus({ preventScroll: true });
}
dlg.addEventListener('pointerdown', e => {
  const griff = e.target.closest('.griff');
  if (griff && e.button === 0) ziehe(e, griff, $('blatt'), (von, nach) => sortiere(griff.closest('.sortier').dataset.liste, von, nach));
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
function setzeMenge(n) {
  entwurf.menge = n;
  $('f-menge').textContent = L.zeigeZahl(n);
  if (Number($('f-flaschen').value) !== n) $('f-flaschen').value = n;
  if (entwurf.einheit === 'alle') zeigeLetztenPreis();
  zeigeAbMenge();
  zeigePfand();
}
// Getränke: Menge zum Reinschreiben, Preis für alle, Kasten und Pfand. Bei allem anderen bleibt das Formular, wie es war.
function zeigeGetraenk() {
  const f = entwurf, da = L.istGetraenk(f.abt, f.einheit === 'kg');
  if (!$('f-getraenk')) return;
  const neu = da && $('f-getraenk').hidden, zweite = $('blatt').querySelector('.sr button:last-child');
  $('f-getraenk').hidden = $('f-flaschen').hidden = !da;
  $('f-menge').hidden = da;
  zweite.dataset.id = da ? 'alle' : 'kg';
  zweite.textContent = da ? t('alle') : 'kg';
  if (!da && f.einheit === 'alle') { f.kasten = 0; setzeEinheit('stk'); zeigeLetztenPreis(); }
  if (da && !f.id && !f.pfandSelbst) f.pfand = L.letztesPfand($('f-name').value, artikel);
  zeigePfand();
  return neu;
}
function zeigePfand() {
  const f = entwurf, n = L.pfandVon({ ...f, kg: f.einheit === 'kg' });
  druecke('pfand', String(f.pfand));
  $('f-kasten').setAttribute('aria-checked', !!f.kasten);
  $('f-kaesten').hidden = !f.kasten;
  $('f-kzahl').textContent = f.kasten;
  $('f-pfsumme').textContent = n ? t('pfandPlus', { x: L.zeigeEuro(n) }) : '';
}
// Mengenrabatt: ab wie viel Stück, und ob die Menge dafür reicht
function zeigeAbMenge() {
  const f = entwurf;
  if (!$('f-abmenge')) return;
  $('f-abmenge').hidden = !L.rabattWahl(f).abMenge;
  $('f-abzahl').textContent = f.abMenge;
  $('f-abhilf').hidden = f.abMenge <= f.menge;
  $('f-abhilf').textContent = t('abMengeFehlt', { n: L.zeigeZahl(f.menge) });
  zeigeZahlst();
}
function setzeEinheit(einheit) {
  const kg = einheit === 'kg';
  entwurf.einheit = einheit;
  druecke('einheit', einheit);
  $('l-menge').textContent = mengeLabel(t, kg);
  if (!kg) setzeMenge(Math.max(1, Math.round(entwurf.menge))); else zeigeAbMenge();
  zeigeWerte();
}
const zeigeLetztenPreis = () => { const f = entwurf; $('f-preis').placeholder = preisPh(t, L.alsGanzes({ zusammen: f.einheit === 'alle', menge: f.menge }, L.letzterPreis($('f-name').value, f.laden, artikel, f.einheit === 'kg', f.marke))); };
const zahlst = (preis, prozent) => { const p = L.leseEuro(preis), n = L.leseProzent(String(prozent)); return p && n ? L.zeigeEuro(L.rabattPreis(p, n)) : '–'; };
const zeigeZahlst = () => { const f = entwurf, zuWenig = L.rabattWahl(f).abMenge && f.abMenge > f.menge, p = L.leseEuro($('f-preis').value); $('f-zahlst').textContent = zuWenig && p ? L.zeigeEuro(p) : zahlst($('f-preis').value, $('f-prozent').value); };
// Welche Rabattfelder zur Auswahl gehören
function zeigeRabattFelder() {
  const f = entwurf;
  let da = L.rabattWahl(f);
  // In diesen Laden verschoben, und den Rabatt gibt es hier so nicht
  if (!da.arten.includes(f.art) || (da.prozent && !f.rette && !da.wie)) { Object.assign(f, { art: 'normal', wie: 'preis' }); da = L.rabattWahl(f); }
  druecke('art', f.rette ? null : f.art);
  druecke('wie', f.wie);
  for (const b of $('blatt').querySelectorAll('[data-feld="art"]')) b.hidden = !da.arten.includes(b.dataset.id);
  $('blatt').querySelector('.rette')?.setAttribute('aria-pressed', !!f.rette);
  $('k-rabatt').hidden = f.laden === 'allgemein';
  $('f-wieviel').hidden = !da.wie;
  $('f-prozente').hidden = !da.prozent;
  $('f-coupon').hidden = !da.coupon;
  zeigeAbMenge();
}

// Klappbare Zeilen im Artikel-Formular. Das Fenster zu einer Ware hat keine, dort passiert nichts.
function zeigeWerte() {
  if (!$('f-artikel')) return;
  const w = werte(zustand(), { ...entwurf, notiz: $('f-notiz')?.value ?? '', prozent: $('f-prozent').value, ab: $('f-ab').value });
  for (const id in w) if ($('w-' + id)) $('w-' + id).textContent = w[id];
}
function klappe(id, auf) {
  const k = $('k-' + id);
  if (!k) return;
  if (!auf && k.contains(document.activeElement)) k.querySelector('summary').focus({ preventScroll: true });
  k.open = auf;
}
const zeigeGanz = id => requestAnimationFrame(() => $('k-' + id)?.scrollIntoView({ block: 'nearest' }));
// Eine unbekannte Ware braucht eine Abteilung. Erst nach einer Pause beim Tippen, sonst zappelt es bei jedem Buchstaben.
let abtUhr;
function klappeAbteilung() {
  const f = entwurf;
  clearTimeout(abtUhr);
  if (f.abt || !$('f-name').value.trim()) { if (f.vonSelbst) klappe('abteilung', f.vonSelbst = false); return; }
  abtUhr = setTimeout(() => {
    if (entwurf !== f || f.abt || !$('k-abteilung') || $('k-abteilung').open) return;
    f.vonSelbst = true;
    // Ist weiter unten schon etwas offen, bleibt es unter dem Finger stehen
    const b = $('blatt'), offen = b.querySelector('.kl[open]'), oben = () => offen.getBoundingClientRect().top, vorher = offen && oben();
    klappe('abteilung', true);
    if (!offen) return;
    // Reicht das Scrollen nicht, war vorher unten Luft. Die bleibt dann stehen.
    const fehlt = oben() - vorher, rest = fehlt - (b.scrollHeight - b.clientHeight - b.scrollTop);
    if (rest > 0) b.querySelector('.kls').style.paddingBottom = `${Math.ceil(rest)}px`;
    b.scrollTop += fehlt;
  }, 700);
}

// Etwas ist zuhause voll: erst fragen. weiter: was bei „Trotzdem eintragen“ passiert, lass: bei „Doch nicht“
let frage = null;
function frageNach(weiter, lass) { frage = { weiter, lass }; $('blatt').querySelector('[data-a="dochkein"]').focus({ preventScroll: true }); }

// Kennt die App die Ware, ist die Abteilung vom letzten Mal ausgewählt, bis man selbst eine antippt
function schlageVor() {
  const f = entwurf;
  if (f.id) return;
  if (!f.einheitSelbst) setzeEinheit(L.letzteEinheit($('f-name').value, artikel) ? 'kg' : 'stk');
  if (!f.markeSelbst) { f.marke = L.letzteMarke($('f-name').value, artikel); druecke('marke', f.marke); zeigeWerte(); }
  zeigeLetztenPreis();
  if (f.selbst) return zeigeGetraenk();
  f.abt = L.gemerkteAbt($('f-name').value, f.laden, artikel, reiheIn(f.laden));
  druecke('abt', f.abt);
  zeigeGetraenk();
  zeigeWerte();
  klappeAbteilung();
}

// imWagen zählt nur beim Spontankauf: sonst kommt es offen auf die Liste dieses Ladens
function trageEin(e, sicher = false, imWagen = true) {
  e?.preventDefault();
  const f = entwurf, name = $('f-name').value.trim(), notiz = $('f-notiz')?.value.trim() ?? '', sagt = $('f-sagt');
  const melde = (k, falsch) => { sagt.textContent = t(k, { x: name }); sagt.classList.toggle('f', falsch); if (falsch) $('f-name').focus(); };
  if (!name) return melde('fehltName', true);
  const jetzt = L.montag(), woche = f.wann === 'naechste' ? L.plusWochen(jetzt, 1) : jetzt;
  const art = f.laden === 'allgemein' ? 'normal' : f.art, abteilung = reiheIn(f.laden).includes(f.abt) ? f.abt : 'sonst';
  const gleich = f.sofort ? Einkauf.lage(zustand()).offen.filter(a => a.name.toLowerCase() === name.toLowerCase()) : [], geplant = gleich.find(a => (a.marke ?? null) === f.marke) ?? gleich[0];
  const doppelt = f.sofort ? geplant && !imWagen : L.artikelDerWoche(artikel, f.wann, jetzt).some(a => !a.done && a.id !== f.id && L.ladenVon(a, laeden) === f.laden && (a.marke ?? null) === f.marke && a.name.toLowerCase() === name.toLowerCase());
  if (doppelt) return melde('doppelt', true);
  const ab = L.brauchtApp(art) ? L.leseEuro($('f-ab').value) : null;
  if (ab === undefined) { melde('fEuro', true); klappe('rabatt', true); return $('f-ab').focus(); }
  const preis = L.leseEuro($('f-preis').value);
  if (preis === undefined) { melde('fPreis', true); return $('f-preis').focus(); }
  const rette = art === 'angebot' && !!f.rette;
  let prozent = L.hatPreisrabatt(art) && f.wie === 'prozent' ? L.leseProzent($('f-prozent').value) : null;
  // Klebt bei „Rette mich“ gleich der neue Preis drauf, reicht der
  if (prozent === null && f.wie === 'prozent' && L.hatPreisrabatt(art) && !(rette && preis)) prozent = undefined;
  if (prozent === undefined) { melde('fProzent', true); klappe('rabatt', true); return $('f-prozent').focus(); }
  if (f.bildLaeuft) return melde('bildLaedt', false);
  const voll = !f.id && !sicher && !geplant && vollBei(waren(), name);
  if (voll) {
    $('blatt').querySelector('.fest').innerHTML = `<p class="sagt" id="f-sagt" role="status"></p>${vollFrage(t, voll)}`;
    return frageNach(() => { zeigeFuss(); trageEin(null, true, imWagen); }, f.sofort ? zu : () => { zeigeFuss(); leereFormular(); });
  }
  const altesBild = finde(f.id)?.bild, bild = f.bildNeu ? neuesBild(f.bildNeu) : f.bild ?? null;
  if (altesBild && altesBild !== bild) speicher.loescheBild(altesBild);
  const coupon = { ...L.couponTeil(art, ab, f.aktiv === 'ja'), bild, kg: f.einheit === 'kg', prozent, grund: prozent && preis, rette, vorrat: false, marke: f.marke, ...pfandTeil(f, abteilung), abMenge: art !== 'normal' && L.rabattWahl(f).abMenge ? f.abMenge : 1 };
  coupon.mengenPreis = coupon.abMenge > 1 && !prozent ? preis : null;
  // Preis für alle: gespeichert wird, was davon auf ein Stück kommt
  if (coupon.zusammen && coupon.grund) coupon.grund /= f.menge;
  const zahle = coupon.zusammen ? (prozent ? L.nachRabatt({ ...coupon, menge: f.menge }, coupon.grund) : preis && preis / f.menge) : L.mitMengenrabatt({ ...coupon, art, menge: f.menge, preis: prozent ? L.rabattPreis(preis, prozent) : preis }).preis, jede = !!$('f-jede')?.checked;

  if (f.id) {
    const alt = finde(f.id);
    if (alt) {
      const neu = { ...alt, ...coupon, name, preis: zahle, notiz, art, abt: abteilung, woche, menge: f.menge, laden: f.laden, jede, heimat: alt.laden === f.laden ? alt.heimat ?? null : null };
      speicher.setze(neu);
      if (alt.done && jede !== !!alt.jede) { const n = nachfolger(alt); if (jede) legeNach(neu, naechste()); else if (n) speicher.loesche(n.id); }
    }
    return zu();
  }
  const neu = { ...L.LEER, ...coupon, id: neueId(), name, preis: zahle, notiz, art, abt: abteilung, woche, menge: f.menge, laden: f.laden, jede, von: geraet.name, ts: Date.now() };
  if (f.sofort) {
    zu();
    if (geplant) {
      // Stand doch schon drauf: abhaken und nur übernehmen, was gerade eingetragen wurde
      const alt = finde(geplant.id), { kg, prozent, abMenge, mengenPreis, zusammen } = coupon;
      // Ohne eigene Menge gilt die von der Liste, und der Preis für alle verteilt sich auf die
      const teil = p => zusammen && p && !f.mengeSelbst ? p * f.menge / alt.menge : p, zahl = teil(zahle), grund = teil(coupon.grund);
      hakeAb(L.mitMengenrabatt({ ...alt, ...(preis && { preis: zahl, prozent, grund, kg, abMenge, mengenPreis, zusammen }), ...(art !== 'normal' && { ...L.couponTeil(art, ab, f.aktiv === 'ja'), art, rette, preis: zahl ?? alt.preis, prozent, grund, abMenge, mengenPreis }), ...(f.mengeSelbst && { menge: f.menge, kg }), ...(f.markeSelbst && { marke: f.marke }), ...((f.pfandSelbst || f.kasten) && { pfand: coupon.pfand, kasten: coupon.kasten }), ...(f.selbst && { abt: abteilung }) }), f.laden);
      return sag(t('imWagenM', { x: name }), () => nimmZurueck(alt));
    }
    neu.spontan = true;
    speicher.setze(imWagen ? L.hakeAb(neu, jetzt, f.laden, Date.now()) : neu);
    return sag(t(imWagen ? 'imWagenM' : 'aufListeM', { x: name }), () => speicher.loesche(neu.id));
  }
  speicher.setze(neu);
  meldeOben(t('hinzugefuegt', { n: L.mengeText({ menge: f.menge, kg: f.einheit === 'kg' }), x: name }));
  merke({ offen: { ...geraet.offen, [f.laden]: true } });
  leereFormular();
}
const pfandTeil = (f, abteilung) => L.istGetraenk(abteilung, f.einheit === 'kg') ? { pfand: f.pfand, kasten: f.kasten, zusammen: f.einheit === 'alle' } : { pfand: 0, kasten: 0, zusammen: false };
const zeigeFuss = () => { $('blatt').querySelector('.fest').innerHTML = fuss(t, true, entwurf.sofort); };
// Für die nächste Ware ist alles wieder leer
function leereFormular() {
  const f = entwurf;
  clearTimeout(abtUhr);
  Object.assign(f, { vonSelbst: false, abt: null, selbst: false, einheitSelbst: false, art: 'normal', rette: false, wie: 'preis', aktiv: 'nein', menge: 1, abMenge: 1, pfand: 0, kasten: 0, pfandSelbst: false, mengeSelbst: false, marke: null, markeSelbst: false, bild: null, bildNeu: null });
  for (const feld of ['abt', 'art', 'wie', 'aktiv', 'marke']) druecke(feld, f[feld]);
  $('blatt').querySelector('.kls').style.paddingBottom = '';
  setzeEinheit('stk');
  setzeMenge(1);
  zeigeGetraenk();
  zeigeRabattFelder();
  zeigeBildFeld();
  for (const id of ['f-name', 'f-preis', 'f-notiz', 'f-ab', 'f-prozent']) $(id).value = '';
  zeigeZahlst();
  $('f-jede').checked = false;
  for (const k of $('blatt').querySelectorAll('.kl')) k.open = false;
  zeigeWerte();
  $('f-preis').placeholder = t('preisPh');
  $('f-sagt').textContent = '';
  $('f-name').focus();
}

function neuerLaden(e) {
  e.preventDefault();
  const name = $('l-neu').value.trim();
  if (!name) return $('l-neu').focus();
  if (laeden.some(l => l.name.toLowerCase() === name.toLowerCase())) { $('l-sagt').textContent = t('ladenDoppelt'); return; }
  const id = neueId();
  setzeHaus({ laeden: [...laeden, { id, name, app: '' }] });
  merke({ offen: { ...geraet.offen, [id]: true } });
  pfad.length ? zeichne($('blatt').scrollTop) : zu();
}

const tauscheCoupon = (id, alt, neu) => setzeHaus({ laeden: laeden.map(l => l.id === id ? L.setzeCoupon(l, alt, neu, L.montag()) : l) });
function speichereCoupon(e) {
  e.preventDefault();
  const f = entwurf, sagt = (k, id) => { $('c-sagt').textContent = t(k); $('c-sagt').classList.add('f'); if (id) $(id).focus(); };
  const wert = L.leseEuro($('c-wert').value), ab = L.leseEuro($('c-ab').value), woche = f.wann === 'naechste' ? L.plusWochen(L.montag(), 1) : L.montag();
  if (!wert) return sagt('fEuro', 'c-wert');
  if (ab === undefined) return sagt('fEuro', 'c-ab');
  if (woche !== f.alt && L.couponDer(ladenMit(f.laden), woche)) return sagt('ekDa');
  tauscheCoupon(f.laden, f.alt, { woche, wert, ab, aktiv: f.aktiv === 'ja' });
  zu();
}

async function meldeAn(e) {
  e.preventDefault();
  $('a-sagt').textContent = '';
  try { await speicher.anmelden($('a-mail').value.trim(), $('a-pw').value); }
  catch (x) { $('a-sagt').textContent = t(L.loginFehler(x.code)); }
}

// Schlüssel des Haushalts. notfall: der Notfall-Code, nur solange er zu sehen ist
let notfall = null, einl = {};
const holeCode = async () => { notfall = await speicher.notfallCode(); };
const grund = x => x.schluessel ?? (x.code === 'permission-denied' ? 'fRegeln' : x.code === 'unavailable' ? 'loginNetz' : L.loginFehler(x.code));
async function macheWeiter(e) {
  e.preventDefault();
  const form = e.target, knopf = form.querySelector('.main'), sagt = form.querySelector('.sagt'), name = knopf.textContent;
  const text = $('x-text')?.value.trim(), passwort = $('x-pw')?.value;
  if (knopf.disabled) return;
  if ($('x-text') && !text) return $('x-text').focus();
  if ($('x-pw') && !passwort) return $('x-pw').focus();
  sagt.textContent = '';
  knopf.disabled = true;
  knopf.textContent = t('moment');
  try {
    await speicher.weiter({ passwort, text });
    if (form.id === 'f-dicht') zu();
  } catch (x) {
    console.error(x);
    if (form.isConnected) sagt.textContent = t(grund(x));
  }
  knopf.disabled = false;
  knopf.textContent = name;
}
async function kopiere(text) {
  try { await navigator.clipboard.writeText(text); meldeOben(t('kopiert')); } catch { meldeOben(t('teilNicht')); }
}

// Inventur. w: Ware, wie sie waren() liefert
const merkeWare = (w, neu) => speicher.setzeVorrat(w.key, { name: w.name, abt: w.eintrag?.abt ?? null, weg: false, stand: w.stand, ts: w.ts, ...neu });
const findeWare = key => waren().find(w => w.key === key);
function setzeStand(w, stand) {
  const zurueck = () => merkeWare(w), offen = L.artikelDerWoche(artikel, 'diese', L.montag()).filter(a => !a.done && L.vergleich(a.name) === w.key);
  merkeWare(w, { stand, ts: Date.now() });
  if (gehtAus(stand)) {
    if (offen.length) return;
    const a = w.letzter, laden = a ? L.ladenVon({ laden: a.heimat ?? a.laden }, laeden) : 'allgemein';
    const neu = { ...L.LEER, id: neueId(), name: w.name, laden, abt: w.abt, kg: !!a?.kg, pfand: L.letztesPfand(w.name, artikel), marke: L.letzteMarke(w.name, artikel), vorrat: true, woche: L.montag(), von: geraet.name, ts: Date.now() };
    speicher.setze(neu);
    return sag(t('aufListeM', { x: zeigName(w) }), () => { zurueck(); speicher.loesche(neu.id); });
  }
  // Nur was von hier auf die Liste kam, geht auch wieder runter
  const auto = offen.filter(a => a.vorrat);
  for (const a of auto) speicher.loesche(a.id);
  if (auto.length) sag(t('vonListe', { x: zeigName(w) }), () => { zurueck(); auto.forEach(a => speicher.setze(a)); });
}
function speichereWare(e) {
  e.preventDefault();
  const f = entwurf;
  if (f.key) { const w = findeWare(f.key); if (w) merkeWare(w, { abt: f.abt }); return zu(); }
  const name = $('v-name').value.trim(), key = L.vergleich(name), sagt = k => { $('v-sagt').textContent = t(k, { x: name }); $('v-sagt').classList.add('f'); $('v-name').focus(); };
  if (!name) return sagt('fehltName');
  if (findeWare(key)) return sagt('wareDa');
  const letzter = artikel.filter(a => L.vergleich(a.name) === key).sort((a, b) => b.ts - a.ts)[0];
  setzeStand({ key, name, letzter, eintrag: { abt: f.abt }, abt: f.abt ?? 'sonst', stand: f.stand, ts: Date.now() }, f.stand);
  zu();
}

function regalpreis(e) {
  e.preventDefault();
  const a = finde(e.target.dataset.id);
  let grund = L.leseEuro($('r-preis').value);
  if (!grund) { $('r-sagt').textContent = t('fPreis'); return $('r-preis').focus(); }
  zu();
  if (!a) return;
  if (a.zusammen) grund /= a.menge;
  const { preis } = L.mitMengenrabatt({ ...a, grund, preis: L.nachRabatt(a, grund) });
  speicher.setze({ ...a, grund, preis });
  sag(t('kostet', { x: zeigName(a), y: L.preisText({ ...a, preis }) }), () => speicher.setze({ ...finde(a.id) ?? a, grund: null, preis: null }));
}

const abtDoppelt = (name, ladenId, ausser) => (ladenId ? [ladenId] : ['allgemein', ...laeden.map(l => l.id)]).some(l => reiheIn(l).some(a => a !== ausser && abt(a, l).toLowerCase() === name.toLowerCase()));
function neueAbteilung(name, ladenId, platzIn, nach) {
  const id = 'x' + neueId(), neu = { abteilungen: [...abteilungen, { id, name, laden: ladenId }] };
  if (platzIn) neu.laeden = laeden.map(l => l.id === platzIn ? { ...l, order: L.setzeNach(reiheIn(platzIn), id, nach) } : l);
  setzeHaus(neu);
  const offen = platzIn && ebeneVon(platzIn)?.neu;
  if (offen?.order) offen.order = L.setzeNach(offen.order, id, nach);
  return id;
}
function abteilungDazu(e) {
  e.preventDefault();
  const hier = e.target.dataset.laden, name = $('n-name').value.trim();
  const nur = e.target.querySelector('[data-a="gilt"][aria-pressed="true"]').dataset.id || null;
  if (!name) return $('n-name').focus();
  if (abtDoppelt(name, nur)) { $('n-sagt').textContent = t('abtDoppelt'); return; }
  neueAbteilung(name, nur, hier, $('n-nach').value);
  rueck();
}
function abteilungNennen(e) {
  e.preventDefault();
  const { id, laden } = e.target.dataset, name = $('n-name').value.trim();
  if (!name) return $('n-name').focus();
  if (abtDoppelt(name, laden, id)) { $('n-sagt').textContent = t('abtDoppelt'); return; }
  if (name !== abt(id, laden)) setzeHaus({ abteilungen: L.nenneAbt(abteilungen, id, name, laden, t) });
  rueck();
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

// true: ist gelöscht. Sonst wird erst gefragt.
function wischeWeg(id) {
  const a = finde(id);
  if (!a?.jede) { loesche(a); return true; }
  entwurf = { id, zeig: zeigName(a), wann: a.woche > L.montag() ? 'naechste' : 'diese' };
  blatt(`${kopfzeile(t, entwurf.zeig)}${wegFrage(t, entwurf)}`);
}
const wischenBleibt = richteWischenEin({ knopf: () => wischKnopf(t), loesche: wischeWeg, zeichne: () => zeige() });

// Kurz zeigen, dass der Haken sitzt, bevor die Zeile verschwindet. Gespeichert ist sofort.
let gezeigt = 0;
function inDenWagen(a) {
  document.querySelector(`.ware[data-id="${CSS.escape(a.id)}"]`)?.classList.add('drin');
  clearTimeout(gezeigt);
  gezeigt = setTimeout(() => { gezeigt = 0; zeige(); }, 600);
  hakeAb(a, geraet.einkauf.laden);
  sag(t('imWagenM', { x: zeigName(a) }), () => nimmZurueck(a), 4000);
}

// Wechselt den Bildschirm im Einkauf. Ist nichts mehr zu klären, geht es von selbst zur Kasse.
function schritt(neu) {
  const e = { ...geraet.einkauf, ...neu };
  if (e.schritt === 'klaeren' && !Einkauf.lage({ ...zustand(), einkauf: e }).fehlt.length) e.schritt = 'kasse';
  merke({ einkauf: e });
  clearTimeout(gezeigt); gezeigt = 0;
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
  if (!imLaden() || document.hidden || sperre || !navigator.wakeLock) return;
  try {
    sperre = await navigator.wakeLock.request('screen');
    sperre.addEventListener('release', () => { sperre = null; });
  } catch { sperre = null; }
}

const leer = (laden, mehr) => ({ laden, selbst: false, abt: null, name: '', preis: '', notiz: '', menge: 1, abMenge: 1, pfand: 0, kasten: 0, marke: null, einheit: 'stk', wie: 'preis', prozent: '', art: 'normal', ab: '', aktiv: 'nein', wann: 'diese', jede: false, ...mehr });
const AKTION = {
  woche(d) { ansicht = d.id; zeige(); scrollTo(0, 0); },
  klapp(d) { merke({ offen: { ...geraet.offen, [d.id]: event.target.closest('button').getAttribute('aria-expanded') !== 'true' } }); zeige(); },
  neu(d) {
    entwurf = leer(d.id, { selbst: !!d.abt, abt: d.abt ?? null, wann: ansicht });
    blatt(formular(zustand(), entwurf));
    $('f-name').focus();
  },
  aendern(d) {
    const a = finde(d.id), feld = a.grund ?? a.mengenPreis ?? a.preis;
    entwurf = { ...a, abMenge: a.abMenge ?? 1, pfand: a.pfand ?? 0, kasten: a.kasten ?? 0, marke: a.marke ?? null, zeig: zeigName(a), zuletzt: L.alsGanzes(a, L.letzterPreis(a.name, L.ladenVon(a, laeden), artikel, a.kg, a.marke)), einheit: a.kg ? 'kg' : a.zusammen && L.istGetraenk(a.abt) ? 'alle' : 'stk', wie: a.prozent || a.rette ? 'prozent' : 'preis', war: { laden: L.ladenVon(a, laeden), art: a.art, prozent: a.prozent, rette: a.rette }, prozent: a.prozent ? L.zeigeZahl(a.prozent) : '', laden: L.ladenVon(a, laeden), ab: a.ab ? L.zeigeEuro(a.ab) : '', preis: feld ? L.zeigeEuro(L.alsGanzes(a, feld)) : '', aktiv: a.aktiv ? 'ja' : 'nein', wann: a.woche > L.montag() ? 'naechste' : 'diese' };
    blatt(formular(zustand(), entwurf));
    zeigeZahlst();
    zeigePfand();
  },
  ekneu(d) { entwurf = { laden: d.id, wann: ansicht, aktiv: 'nein', alt: null }; blatt(couponSeite(zustand(), ladenMit(d.id), entwurf)); $('c-wert').focus({ preventScroll: true }); },
  ek(d) {
    const alt = wocheVon(zustand()), c = L.couponDer(ladenMit(d.id), alt);
    if (!c) return;
    entwurf = { ...c, laden: d.id, wann: ansicht, aktiv: c.aktiv ? 'ja' : 'nein', alt };
    blatt(couponSeite(zustand(), ladenMit(d.id), entwurf));
  },
  ekwahl(d) { entwurf[d.feld] = d.id; druecke(d.feld, d.id); $('c-sagt').textContent = ''; },
  ekweg() {
    const { laden, alt } = entwurf, c = L.couponDer(ladenMit(laden), alt);
    tauscheCoupon(laden, alt, null);
    zu();
    if (c) sag(t('geloescht', { x: couponName(t, c) }), () => tauscheCoupon(laden, alt, c));
  },
  ekaktiv() { const id = geraet.einkauf.laden, c = L.couponDer(ladenMit(id), L.montag()); if (c) tauscheCoupon(id, c.woche, { ...c, aktiv: true }); },
  abmenge(d) { entwurf.abMenge = Math.max(1, Math.min(99, entwurf.abMenge + Number(d.id))); zeigeAbMenge(); zeigeWerte(); },
  setz(d) {
    entwurf[d.feld] = d.id;
    if (d.feld === 'abt') entwurf.selbst = true;
    if (d.feld === 'art' && entwurf.rette) Object.assign(entwurf, { rette: false, wie: 'preis' });
    druecke(d.feld, d.id);
    if (d.feld === 'einheit') { entwurf.einheitSelbst = true; setzeEinheit(d.id); zeigeGetraenk(); zeigeLetztenPreis(); }
    if (['art', 'wie', 'laden'].includes(d.feld)) zeigeRabattFelder();
    if (d.feld === 'wie' && d.id === 'prozent') { zeigeZahlst(); $('f-prozent').focus(); }
    if (d.feld === 'laden') { zeigeLetztenPreis(); $('f-abt').innerHTML = abtWahl(zustand(), entwurf); if (!reiheIn(d.id).includes(entwurf.abt)) klappe('abteilung', true); }
    // Hier ist man mit einem Tipp fertig. Beim Rabatt kommt danach noch etwas.
    const fertig = { abt: 'abteilung', laden: 'wo', wann: 'wann' }[d.feld] ?? (d.feld === 'art' && d.id === 'normal' && 'rabatt');
    if (fertig) klappe(fertig, false);
    // Jetzt fragt das Formular nach dem Pfand. Das steht weiter oben, also hinscrollen
    if (d.feld === 'abt' && zeigeGetraenk()) requestAnimationFrame(() => $('f-getraenk')?.scrollIntoView({ block: 'center' }));
    else if (d.feld === 'art') zeigeGanz('rabatt');
    zeigeWerte();
  },
  rette() {
    const p = L.RETTE_PROZENT[entwurf.laden];
    Object.assign(entwurf, { rette: true, art: 'angebot', wie: 'prozent' });
    $('f-prozent').value = p ?? '';
    zeigeRabattFelder();
    zeigeZahlst();
    zeigeWerte();
    zeigeGanz('rabatt');
    if (!p) $('f-prozent').focus();
  },
  abtneu() {
    $('f-abt').querySelector('.leer').outerHTML = `<div class="bwf voll"><input id="f-neu" maxlength="40" autocomplete="off" aria-label="${t('abtName')}" placeholder="${esc(t('abtPh'))}"><button type="button" class="main" data-a="abtsetz">${t('eintragen')}</button></div>`;
    $('f-neu').focus();
  },
  abtsetz() {
    const name = $('f-neu').value.trim(), nur = entwurf.laden === 'allgemein' ? null : entwurf.laden;
    if (!name) return $('f-neu').focus();
    const da = reiheIn(entwurf.laden).find(a => abt(a, entwurf.laden).toLowerCase() === name.toLowerCase());
    entwurf.abt = da ?? neueAbteilung(name, nur);
    entwurf.selbst = true;
    $('f-abt').innerHTML = abtWahl(zustand(), entwurf);
    klappe('abteilung', false);
    zeigeGetraenk();
    zeigeWerte();
    $('f-abt').querySelector('[aria-pressed="true"]').focus();
  },
  menge(d) { entwurf.mengeSelbst = true; const um = entwurf.einheit === 'kg' ? 0.25 : 1; setzeMenge(Math.max(um, Math.min($('f-flaschen').hidden ? 99 : 999, entwurf.menge + um * Number(d.id)))); },
  // Höchstens eins. Noch mal antippen wählt es wieder ab, dann ist die Marke egal
  marke(d) {
    const f = entwurf;
    f.marke = f.marke === d.id ? null : d.id;
    f.markeSelbst = true;
    druecke('marke', f.marke);
    if (f.marke) klappe('marke', false);
    zeigeLetztenPreis();
    zeigeWerte();
  },
  pfand(d) { Object.assign(entwurf, { pfand: Number(d.id), pfandSelbst: true }); zeigePfand(); },
  // Beim Kasten steht der Preis für den ganzen Kasten am Regal. Wieder abgehakt, ist auch das zurück.
  kasten() {
    const f = entwurf, an = !f.kasten;
    f.kasten = an ? 1 : 0;
    if (an && f.einheit === 'stk') { f.wegenKasten = f.einheitSelbst = true; setzeEinheit('alle'); zeigeLetztenPreis(); }
    else if (!an && f.wegenKasten && f.einheit === 'alle') { setzeEinheit('stk'); zeigeLetztenPreis(); }
    if (!an) f.wegenKasten = false;
    zeigePfand();
  },
  kaesten(d) { entwurf.kasten = Math.max(1, Math.min(20, entwurf.kasten + Number(d.id))); zeigePfand(); },
  trotzdem() { frage.weiter(); },
  dochkein() { frage.lass(); },
  regal(d) { blatt(Einkauf.regal(zustand(), mitAnzeige(finde(d.id)))); $('r-preis').focus({ preventScroll: true }); },

  seite(d) { seite = d.id; zeige(); scrollTo(0, 0); },
  stand(d) { const w = findeWare(d.key); if (w && w.stand !== d.id) setzeStand(w, d.id); },
  ware(d) { const w = findeWare(d.key); entwurf = { key: w.key, zeig: w.zeig, laden: 'allgemein', abt: w.abt }; blatt(Inventur.wareBlatt(zustand(), entwurf)); },
  wareneu() { entwurf = { laden: 'allgemein', abt: null, stand: 'da' }; blatt(Inventur.wareBlatt(zustand(), entwurf)); $('v-name').focus({ preventScroll: true }); },
  wareweg() { const w = findeWare(entwurf.key); zu(); if (!w) return; merkeWare(w, { weg: true }); sag(t('wareWegM', { x: w.zeig }), () => merkeWare(w)); },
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
    if (imLaden() && !a.done) return inDenWagen(a);
    // Doppelt getippt: Die Zeile ist schon abgehakt, steht aber noch oben
    if (imLaden() && !event.target.closest('.wagen')) return;
    if (!a.done) return hakeAb(a, null);
    // Ohne Nachfolger wurde „Jede Woche“ inzwischen beendet oder läuft mit einem anderen Eintrag weiter
    nimmZurueck({ ...L.machAuf(a), jede: !!nachfolger(a)?.jede });
  },

  start() { blatt(Einkauf.ladenWahl(zustand())); },
  los(d) { merke({ einkauf: { laden: d.id, start: Date.now() } }); ansicht = 'diese'; seite = 'liste'; $('toast').hidden = true; zu(); scrollTo(0, 0); wach(); },
  // Kurz raus aus dem Einkauf. Laden, Schritt und Wagen bleiben gemerkt.
  pause() { merke({ einkauf: { ...geraet.einkauf, pause: true } }); sperre?.release(); ansicht = 'diese'; seite = 'liste'; $('toast').hidden = true; clearTimeout(gezeigt); gezeigt = 0; zeige(); scrollTo(0, 0); },
  weiter() { merke({ einkauf: { ...geraet.einkauf, pause: false } }); ansicht = 'diese'; seite = 'liste'; $('toast').hidden = true; zeige(); scrollTo(0, 0); wach(); },
  abbruch() { blatt(Einkauf.abbruch(t)); },
  aktiviert(d) { speicher.setze({ ...finde(d.id), aktiv: true }); },
  // Ungeplantes im Laden: direkt in den Wagen, oder noch auf die Liste dieses Ladens
  spontan() {
    entwurf = leer(geraet.einkauf.laden, { sofort: true });
    blatt(formular(zustand(), entwurf));
    $('f-name').focus({ preventScroll: true });
  },
  spontanspaeter() { trageEin(null, false, false); },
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
    const z = zustand(), { offen, wagen } = Einkauf.lage(z), id = geraet.einkauf.laden, c = geraet.einkauf.schritt === 'kasse' && Einkauf.couponAnKasse(z), benutzt = !!c?.gilt && c.aktiv;
    merke({ einkauf: null });
    if (benutzt) tauscheCoupon(id, c.woche, null); // gilt nur einmal
    zu();
    sperre?.release();
    ansicht = 'diese';
    zeige();
    scrollTo(0, 0);
    sag([t('ende', { a: wagen.length, b: offen.length }), benutzt && t('ekBenutzt')].filter(Boolean).join(' '));
  },

  zu,
  rueck,
  raus,
  speichern: speichereSeite,
  verwerfen() { geklaert(); },
  bleib() { ebene().frage = false; zeichne($('blatt').scrollTop); },
  einst() { geh(() => Einst.einstellungen({ ...zustand(), laeden: laedenJetzt() }), 'laeden'); },
  neuladen() { blatt(Einst.ladenDazu(zustand())); $('l-neu').focus({ preventScroll: true }); },
  sprache(d) { merke({ sprache: d.id }); zeige(); zeichne($('blatt').scrollTop); },
  laden(d) { geh(() => Einst.ladenSeite(zustand(), ladenJetzt(d.id), ebene().frage), d.id); },
  ladenfrage() { ebene().frage = true; zeichne($('blatt').scrollHeight); },
  ladenweg(d) {
    for (const a of artikel) if (a.laden === d.id) speicher.setze({ ...a, ...L.couponTeil('normal'), laden: 'allgemein', art: 'normal', rette: false, abMenge: 1, mengenPreis: null, prozent: null, grund: null, preis: a.grund ?? a.preis ?? null, notiz: [a.art !== 'normal' && t(a.rette ? 'rette' : a.art) + (a.prozent ? ` −${L.zeigeZahl(a.prozent)} %` : ''), a.notiz].filter(Boolean).join(' ').slice(0, 60) });
    ebene().neu = {};
    setzeHaus({ laeden: laeden.filter(l => l.id !== d.id), abteilungen: abteilungen.filter(e => e.laden !== d.id) });
    rueck();
  },
  abtseite(d) { geh(() => Einst.abtDazu(zustand(), ladenJetzt(d.laden))); $('n-name').focus({ preventScroll: true }); },
  gilt(d) { for (const b of $('blatt').querySelectorAll('[data-a="gilt"]')) b.setAttribute('aria-pressed', b.dataset.id === d.id); },
  abt(d) { geh(() => Einst.abtSeite(zustand(), d.id, ladenJetzt(d.laden), ebene().frage)); },
  abtfrage() { ebene().frage = true; zeichne($('blatt').scrollTop); },
  abtalt(d) { setzeHaus({ abteilungen: abteilungen.filter(e => e.id !== d.id || e.laden !== d.laden) }); rueck(); },
  abtweg(d) {
    const rest = abteilungen.filter(e => e.id !== d.id || e.laden !== d.laden), auchSonst = rest.some(e => e.id === d.id && !e.laden);
    setzeHaus({ abteilungen: auchSonst ? [...rest, { id: d.id, name: abt(d.id), laden: d.laden, weg: true }] : rest });
    rueck();
  },
  abtueberall(d) { setzeHaus({ abteilungen: abteilungen.filter(e => e.id !== d.id) }); rueck(); },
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
  abmelden() { zu(); merke({ codeOffen: false }); notfall = null; speicher.abmelden(); },
  dichtseite() { geh(() => Tresor.dichtSeite(zustand())); },
  async code() { await holeCode(); geh(() => Tresor.codeBlatt(t, notfall)); },
  codekopie() { kopiere(notfall); },
  codeda() { merke({ codeOffen: false }); notfall = null; zeige(); scrollTo(0, 0); },
  async einladen() {
    const diese = einl = {};
    geh(() => Tresor.einladung(t, einl.text, einl.fehler));
    const blattDazu = ebene();
    try { diese.text = t('einlText', { x: location.origin + location.pathname, y: await speicher.einladen() }); }
    catch (x) { console.error(x); diese.fehler = grund(x); }
    if (ebene() === blattDazu) zeichne($('blatt').scrollTop);
  },
  async einlteilen() {
    if (!navigator.share) return kopiere(einl.text);
    try { await navigator.share({ text: einl.text }); } catch (e) { if (e.name !== 'AbortError') kopiere(einl.text); }
  },
  einlkopie() { kopiere(einl.text); },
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
document.addEventListener('click', e => {
  const k = e.target.closest('.kl>summary')?.parentElement, feld = k?.id === 'k-notiz' && $('f-notiz');
  if (!k || k.open) return;
  if (k.id === 'k-abteilung') entwurf.vonSelbst = false;
  // Bei der Notiz gleich lostippen können. Das iPhone öffnet die Tastatur nur, wenn das Feld noch im Tipp den Fokus bekommt.
  if (feld) { e.preventDefault(); k.open = true; feld.focus(); }
  zeigeGanz(k.id.slice(2));
});
document.addEventListener('submit', e => ({ 'f-artikel': trageEin, 'f-ware': speichereWare, 'f-regal': regalpreis, 'f-laden': neuerLaden, 'f-ek': speichereCoupon, 'f-abteilung': abteilungDazu, 'f-abtname': abteilungNennen, 'f-login': meldeAn, 'f-tresor': macheWeiter, 'f-dicht': macheWeiter })[e.target.id]?.(e));
document.addEventListener('input', e => {
  if (e.target.id === 'f-name') { schlageVor(); if (e.target.form.querySelector('.warn')) zeigeFuss(); }
  if (e.target.id === 's-name') merke({ name: e.target.value.trim() });
  const teil = { 'l-name': 'name', 'l-app': 'app' }[e.target.id];
  if (teil) { ebene().neu[teil] = e.target.value; danach = null; $('e-sagt').textContent = ''; zeigeLeiste(); }
  if (e.target.id === 'f-flaschen') { const n = Number(e.target.value.replace(/\D/g, '')); if (n) { entwurf.mengeSelbst = true; setzeMenge(n); } }
  if (e.target.id === 'f-preis' || e.target.id === 'f-prozent') zeigeZahlst();
  if (['f-notiz', 'f-prozent', 'f-ab'].includes(e.target.id)) zeigeWerte();
  if (e.target.id === 'r-preis') $('r-zahlst').textContent = zahlst(e.target.value, e.target.dataset.prozent);
  if (e.target.id === 'v-name' && !entwurf.selbst) { entwurf.abt = L.gemerkteAbt(e.target.value, null, artikel, reiheIn('allgemein')); druecke('abt', entwurf.abt); }
  const m = e.target.closest('form')?.querySelector('.sagt'); if (m) { m.textContent = ''; } });
// Antippen markiert die Zahl, dann überschreibt man sie einfach. Leer gelassen gilt wieder die alte.
document.addEventListener('focusin', e => { if (e.target.id === 'f-flaschen') setTimeout(() => e.target.setSelectionRange(0, 9)); });
document.addEventListener('focusout', e => { if (e.target.id === 'f-flaschen' && entwurf) e.target.value = entwurf.menge; });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'f-flaschen') { e.preventDefault(); $('f-preis').focus(); }
  if (e.key === 'Enter' && e.target.id === 'f-neu') { e.preventDefault(); AKTION.abtsetz(); }
  // Beim Spontankauf nicht aus Versehen sofort eintragen, der Preis kommt ja noch
  if (e.key === 'Enter' && e.target.id === 'f-name' && entwurf?.sofort && $('f-name').value.trim()) { e.preventDefault(); $('f-preis').focus(); } });
document.addEventListener('change', e => {
  if (e.target.id === 'f-datei' && e.target.files[0]) waehleBild(e.target.files[0]);
});
document.addEventListener('toggle', e => { if (e.target.id === 'erl') merke({ offen: { ...geraet.offen, _erl: e.target.open } }); }, true);
for (const [ziel, was] of [[document, 'visibilitychange'], [window, 'online'], [window, 'offline']]) ziel.addEventListener(was, () => { if (!document.hidden) { zeige(); wach(); raeumeBilder(); } });

zeige();
wach();
oeffne({
  daten(d) { artikel = d.artikel.map(a => a.prozent ? L.mitMengenrabatt(a) : a); laeden = d.laeden ?? L.START_LAEDEN; abteilungen = L.jeLaden(d.abteilungen ?? [], laeden); vorrat = d.vorrat ?? {}; fehler = ''; zeige(); raeumeBilder(); },
  konto(k) {
    if (!k || k.haushalt !== konto?.haushalt || (Tresor.gesperrt(k) && artikel)) { artikel = null; fehler = ''; if (dlg.open) schluss(); }
    konto = k; zeige();
  },
  fehler(k) { fehler = k; zeige(); },
  // Gerade eingerichtet: Der Notfall-Code bleibt stehen, bis jemand bestätigt, dass er gespeichert ist
  codeOffen() { merke({ codeOffen: true }); }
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
