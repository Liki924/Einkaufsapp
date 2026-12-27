// Gemeinsame Daten über Firebase. Jeder Artikel ist ein eigenes Dokument,
// damit zwei Leute gleichzeitig abhaken können, ohne sich zu überschreiben.
// Verschlüsselt wird hier auf dem Handy, Firebase bekommt nur {v: 1, c: Geheimtext}. Wie, steht in krypto.js.
import * as K from './krypto.js';
const V = 'https://www.gstatic.com/firebasejs/13.5.1/';
const FACH = 'einkauf-schluessel-v1'; // {uid: {haus, k}}, gilt bis zum Abmelden

const fach = () => { try { return JSON.parse(localStorage.getItem(FACH)) ?? {}; } catch { return {}; } };
const lege = o => { try { localStorage.setItem(FACH, JSON.stringify(o)); } catch { /* gilt dann bis zum Schließen */ } };
class Fehler extends Error { constructor(schluessel) { super(schluessel); this.schluessel = schluessel; } }
const hoechstens = (p, ms = 15000) => Promise.race([p, new Promise((_, nein) => setTimeout(() => nein(new Fehler('loginNetz')), ms))]);

export async function oeffne(config, cb) {
  const [{ initializeApp }, A, F] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(`${V}firebase-${n}.js`)));
  const app = initializeApp(config);
  const auth = A.initializeAuth(app, { persistence: [A.indexedDBLocalPersistence, A.browserLocalPersistence] });
  const db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  if (config.emulator) {
    A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    F.connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }

  let nutzer = null, stoppKonto = null, pw = null; // pw: nur zwischen Anmelden und Aufschließen, nie gespeichert
  // Der offene Haushalt: {id, haus, alle, stopp, dicht, k, zustand, hs, as}
  // dicht: verschlüsselt. k: sein Schlüssel. hs und as: letzter Stand von Haushalt und Artikeln, so wie sie in Firebase stehen
  let s = null;
  const meldeFehler = sonst => e => { console.error(e); cb.fehler(e.code === 'permission-denied' ? 'fRechte' : sonst); };
  const pruefe = p => p.catch(meldeFehler('fSpeicher'));
  const wohin = (art, id = '', h = s) => `${h.id}/${art}/${id}`;
  const schluesselDok = () => F.doc(db, 'schluessel', nutzer.uid), kontoDok = () => F.doc(db, 'konten', nutzer.uid);

  // zustand: offen | alt (noch unverschlüsselt) | neu (leer, wird eingerichtet) | passwort | schluessel (Einladung oder Notfall-Code nötig)
  function setzeZustand(z, haushalt = s.id) {
    if (s) { if (s.zustand === z) return; s.zustand = z; }
    cb.konto({ email: nutzer.email, haushalt, tresor: z, hatPw: !!pw });
  }

  // ---------- Lesen
  const gelesen = new Map(); // Geheimtext -> Inhalt, damit nicht bei jeder Änderung alles neu entschlüsselt wird
  async function lies(h, ort, c) {
    if (!gelesen.has(c)) gelesen.set(c, await K.entschluessle(h.k, ort, c));
    return gelesen.get(c);
  }
  async function liesHaus(h, d) {
    const einst = {};
    for (const f of ['laeden', 'abteilungen']) if (d[f]) einst[f] = await lies(h, wohin(f, '', h), d[f]);
    if (d.vorrat) einst.vorrat = Object.fromEntries(await Promise.all(Object.entries(d.vorrat).map(async ([v, c]) => { const { key, ...e } = await lies(h, wohin('vorrat', v, h), c); return [key, e]; })));
    return einst;
  }
  async function liesArtikel(h, dok) {
    const d = dok.data();
    // Lesbar kommt nur noch etwas von einem Handy mit alter App-Version
    if (!d.c) { verschluessleNach(h, dok.ref, 'artikel')?.catch(() => {}); return d; }
    try { const a = await lies(h, wohin('artikel', dok.id, h), d.c); return d.ohneBild ? { ...a, bild: null } : a; }
    catch (e) { console.error(e); return null; }
  }
  let liest = false, nochmal = false;
  async function bewerte() {
    if (liest) { nochmal = true; return; }
    liest = true;
    do {
      nochmal = false;
      try { if (s) await bewerteEinmal(s); } catch (e) { meldeFehler('fLaden')(e); }
    } while (nochmal);
    liest = false;
  }
  async function bewerteEinmal(h) {
    const d = h.hs?.data();
    if (d?.v === 1) h.dicht = true;
    if (h.dicht) {
      if (d?.v !== 1) return; // eigene Umstellung ist durch, die Meldung davon kommt gleich
      if (h.k && h.k.kennung !== d.kennung) vergiss(h);
      if (!h.k && !await schliesseAuf(h)) return;
      if (h !== s || !h.as) return;
      const [einst, liste] = await Promise.all([liesHaus(h, d), Promise.all(h.as.docs.map(x => liesArtikel(h, x)))]);
      if (h !== s) return;
      setzeZustand('offen');
      gib(einst, liste.filter(Boolean));
      if (liste.includes(null)) cb.fehler('fUnlesbar');
      if (d.rest && !h.hs.metadata.fromCache) wandleRest(h);
    } else if (h.k) {
      // Dieses Handy hat schon einen Schlüssel: nie wieder etwas Lesbares schreiben, egal was der Server sagt
      if (h.hs && !h.hs.metadata.fromCache) cb.fehler('fLaden');
    } else if (h.as?.docs.some(x => x.data().c)) {
      return; // Artikel kamen vor dem Haushalt an
    } else if (h.hs && h.as && (h.hs.exists() || h.as.size)) {
      if (h.zustand !== 'alt') pw = null;
      setzeZustand('alt');
      gib(d ?? {}, h.as.docs.map(x => x.data()));
    } else if (h.hs && h.as && !h.hs.metadata.fromCache && !h.as.metadata.fromCache) {
      if (!pw || h.richtetEin) return setzeZustand('neu');
      h.richtetEin = true;
      try { await richteEin(h); } catch (e) { h.richtetEin = false; console.error(e); setzeZustand('neu'); }
    }
  }
  const gib = (e, artikel) => cb.daten({ artikel, laeden: e.laeden ?? null, abteilungen: e.abteilungen ?? null, vorrat: e.vorrat ?? null });

  // ---------- Schlüssel
  const ortDes = (h, uid = nutzer.uid) => `${uid}/${h.id}`;
  function merkeSchluessel(haus, roh) { lege({ ...fach(), [nutzer.uid]: { haus, k: K.alsCode(roh) } }); }
  function vergiss(h) { h.k = null; const f = fach(); delete f[nutzer?.uid]; lege(f); }
  const verschlossen = async (h, roh) => ({ haushalt: h.id, ...await K.verschliesse(roh, pw, ortDes(h)) });
  // Versucht es mit dem Passwort von eben. Klappt es nicht, sagt der Zustand, was gebraucht wird.
  async function schliesseAuf(h) {
    const d = (await F.getDoc(schluesselDok())).data();
    if (h !== s) return false;
    if (d?.haushalt !== h.id) { setzeZustand('schluessel'); return false; }
    if (!pw) { setzeZustand('passwort'); return false; }
    const roh = await K.schliesseAuf(d, pw, ortDes(h)), k = roh && await K.schluessel(roh);
    if (h !== s) return false;
    if (k?.kennung !== h.hs.data().kennung) { setzeZustand('schluessel'); return false; }
    merkeSchluessel(h.id, roh);
    h.k = k;
    pw = null;
    return true;
  }
  // Nach „Passwort vergessen“ kennt das Handy den Schlüssel noch, aber das Schloss in Firebase gehört zum alten Passwort
  async function erneuereSchloss(h) {
    if (!pw || !h.k) return;
    const d = (await F.getDocFromServer(schluesselDok())).data(), geht = d?.haushalt === h.id && await K.schliesseAuf(d, pw, ortDes(h));
    if (!geht && pw && h === s) await F.setDoc(schluesselDok(), await verschlossen(h, h.k.roh));
    pw = null;
  }
  async function beweise(p) {
    try { await hoechstens(A.reauthenticateWithCredential(nutzer, A.EmailAuthProvider.credential(nutzer.email, p))); }
    catch (e) { throw /(invalid-credential|wrong-password|missing-password)$/.test(e.code) ? new Fehler('pwFalsch') : e; }
    pw = p;
  }

  // ---------- Verschlüsselung einschalten
  async function hausZu(h, k, d) {
    const neu = { v: 1, kennung: k.kennung, rest: true };
    for (const f of ['laeden', 'abteilungen']) if (d[f]) neu[f] = await K.verschluessle(k, wohin(f, '', h), d[f]);
    if (d.vorrat) neu.vorrat = Object.fromEntries(await Promise.all(Object.entries(d.vorrat).map(([key, e]) => vorratZu(h, k, key, e))));
    return neu;
  }
  async function vorratZu(h, k, key, e) { const v = await K.verdecke(k, key); return [v, await K.verschluessle(k, wohin('vorrat', v, h), { key, ...e })]; }
  async function richteEin(h) {
    await kette;
    await hoechstens(F.waitForPendingWrites(db));
    const roh = K.neuerSchluessel(), k = await K.schluessel(roh), schloss = await verschlossen(h, roh);
    // In einem Rutsch: Entweder ist der Haushalt verschlüsselt und der Schlüssel abgelegt, oder es ist nichts passiert
    await hoechstens(F.runTransaction(db, async tx => {
      const d = (await tx.get(h.haus)).data() ?? {};
      if (d.v === 1) throw new Fehler('schonAn');
      tx.set(h.haus, await hausZu(h, k, d));
      tx.set(schluesselDok(), schloss);
    }));
    merkeSchluessel(h.id, roh);
    h.dicht = true;
    h.k = k;
    pw = null;
    cb.codeOffen();
    bewerte();
  }
  const inArbeit = new Set();
  // Als Transaktion, damit nichts zurückkommt, was ein anderes Handy inzwischen gelöscht oder geändert hat
  function verschluessleNach(h, ref, art) {
    if (inArbeit.has(ref.path)) return null;
    inArbeit.add(ref.path);
    return F.runTransaction(db, async tx => {
      const d = (await tx.get(ref)).data();
      if (d && !d.c) tx.set(ref, { v: 1, c: await K.verschluessle(h.k, wohin(art, ref.id, h), art === 'bilder' ? d.daten : d) });
    }).catch(e => { console.error(e); throw e; }).finally(() => inArbeit.delete(ref.path));
  }
  // Macht weiter, falls die App mittendrin geschlossen wurde
  async function wandleRest(h) {
    if (h.wandelt) return;
    h.wandelt = true;
    try {
      for (const art of ['artikel', 'bilder']) for (const x of (await F.getDocsFromServer(F.collection(h.haus, art))).docs) if (!x.data().c) await verschluessleNach(h, x.ref, art);
      await F.updateDoc(h.haus, { rest: F.deleteField() });
    } catch (e) { console.error(e); h.wandelt = false; }
  }

  // ---------- Schreiben
  // Verschlüsseln dauert einen Moment. Die Kette hält die Reihenfolge ein, wartet aber nicht auf den Server.
  let kette = Promise.resolve();
  function schreibe(f) {
    const h = s;
    kette = kette.then(async () => {
      if (h.dicht ? !h.k : h.zustand !== 'alt') return;
      const los = await f(h);
      pruefe(los());
    }).catch(meldeFehler('fSpeicher'));
    return kette;
  }
  const inhalt = async (h, art, id, wert, offen) => h.dicht ? { v: 1, c: await K.verschluessle(h.k, wohin(art, id, h), wert) } : offen;
  const dok = (h, art, id) => F.doc(h.haus, art, id);

  // ---------- Konto und Haushalt
  function schliesse() {
    s?.stopp.forEach(f => f());
    s = null;
    gelesen.clear();
  }
  async function betrete(id) {
    const haus = F.doc(db, 'haushalt', id), h = s = { id, haus, alle: F.collection(haus, 'artikel'), stopp: [], k: null };
    const da = fach()[nutzer.uid];
    if (da?.haus === id) h.k = await K.schluessel(K.ausCode(da.k));
    if (h !== s) return;
    let letzter;
    h.stopp = [
      F.onSnapshot(h.alle, { includeMetadataChanges: true }, x => { const neu = !h.as || x.docChanges().length || h.as.metadata.fromCache !== x.metadata.fromCache; h.as = x; if (neu) bewerte(); }, meldeFehler('fLaden')),
      F.onSnapshot(haus, { includeMetadataChanges: true }, x => { const jetzt = JSON.stringify([x.data(), x.metadata.fromCache]); h.hs = x; if (jetzt !== letzter) bewerte(); letzter = jetzt; }, meldeFehler('fLaden'))
    ];
    erneuereSchloss(h).catch(e => console.error(e));
  }

  A.onAuthStateChanged(auth, n => {
    stoppKonto?.(); stoppKonto = null;
    schliesse();
    nutzer = n;
    cb.konto(n && { email: n.email });
    if (!n) { pw = null; return; }
    let bisher; // undefined = noch nicht nachgesehen, null = nicht freigeschaltet
    // Auch Metadaten: Sonst käme nichts an, wenn erst offline und dann vom Server „kein Eintrag“ gemeldet wird
    stoppKonto = F.onSnapshot(kontoDok(), { includeMetadataChanges: true }, x => {
      // Offline und nie geladen heißt nicht, dass das Konto gesperrt ist
      if (!x.exists() && x.metadata.fromCache) { if (bisher === undefined) cb.fehler('fLaden'); return; }
      const h = x.data()?.haushalt, id = typeof h === 'string' && h && !h.includes('/') ? h : null;
      if (id === bisher) return;
      bisher = id;
      schliesse();
      cb.konto({ email: n.email, haushalt: id, hatPw: !!pw });
      if (id) betrete(id).catch(meldeFehler('fLaden'));
    }, meldeFehler('fLaden'));
  });

  async function nimmAn(e) {
    if (s) {
      // Gehört schon dazu, es fehlt nur der Schlüssel
      if (e.haus !== s.id) throw new Fehler('einlAnders');
      await uebernimm(e.roh);
      return F.deleteDoc(F.doc(s.haus, 'einladungen', e.id)).catch(() => { /* schon verbraucht */ });
    }
    const h = { id: e.haus }, schloss = await verschlossen(h, e.roh);
    merkeSchluessel(e.haus, e.roh);
    try {
      await hoechstens(F.runTransaction(db, async tx => {
        tx.set(kontoDok(), { haushalt: e.haus, einladung: e.id });
        tx.set(schluesselDok(), schloss);
        tx.delete(F.doc(db, 'haushalt', e.haus, 'einladungen', e.id));
      }));
    } catch (x) {
      lege({ ...fach(), [nutzer.uid]: undefined });
      throw x.code === 'permission-denied' ? new Fehler('einlAlt') : x;
    }
    pw = null;
  }
  async function uebernimm(roh) {
    const h = s, k = await K.schluessel(roh);
    if (k.kennung !== h.hs.data().kennung) throw new Fehler('codeAnders');
    await hoechstens(F.setDoc(schluesselDok(), await verschlossen(h, roh)));
    merkeSchluessel(h.id, roh);
    h.k = k;
    pw = null;
    bewerte();
  }

  return {
    cloud: true,
    setze: a => schreibe(async h => { const d = await inhalt(h, 'artikel', a.id, a, a); return () => F.setDoc(dok(h, 'artikel', a.id), d); }),
    loesche: id => schreibe(h => () => F.deleteDoc(dok(h, 'artikel', id))),
    // Eigene Dokumente: Die Liste lädt ohne Bilder, jedes Bild erst, wenn es zu sehen ist
    async bild(id) {
      const h = s, d = (await F.getDoc(dok(h, 'bilder', id))).data();
      return d?.c ? K.entschluessle(h.k, wohin('bilder', id, h), d.c) : d?.daten;
    },
    setzeBild: (id, daten) => schreibe(async h => { const d = await inhalt(h, 'bilder', id, daten, { daten }); return () => F.setDoc(dok(h, 'bilder', id), d); }),
    // Nur dieses eine Feld: Ein Handy mit altem Stand darf sonst nichts überschreiben oder Gelöschtes zurückholen
    ohneBild: id => schreibe(h => () => F.updateDoc(dok(h, 'artikel', id), h.dicht ? { ohneBild: true } : { bild: null }).catch(e => { if (e.code !== 'not-found') console.error(e); })),
    loescheBild: id => schreibe(h => () => F.deleteDoc(dok(h, 'bilder', id))),
    setzeHaus: teil => schreibe(async h => {
      const d = !h.dicht ? teil : Object.fromEntries(await Promise.all(Object.entries(teil).map(async ([f, w]) => [f, await K.verschluessle(h.k, wohin(f, '', h), w)])));
      return () => F.setDoc(h.haus, d, { merge: true });
    }),
    // merge greift auch innerhalb von vorrat: Zwei Handys können gleichzeitig Verschiedenes antippen
    setzeVorrat: (key, eintrag) => schreibe(async h => {
      const [k, e] = h.dicht ? await vorratZu(h, h.k, key, eintrag) : [key, eintrag];
      return () => F.setDoc(h.haus, { vorrat: { [k]: e } }, { merge: true });
    }),

    async anmelden(email, p) {
      pw = p;
      try { await A.signInWithEmailAndPassword(auth, email, p); } catch (e) { pw = null; throw e; }
    },
    passwortNeu: email => A.sendPasswordResetEmail(auth, email),
    abmelden() { if (nutzer) lege({ ...fach(), [nutzer.uid]: undefined }); pw = null; return A.signOut(auth); },

    // Was der jeweilige Zustand braucht: Passwort, Einladung oder Notfall-Code. Wirft Fehler mit .schluessel oder .code.
    async weiter({ passwort, text }) {
      const einladung = text ? await K.leseEinladung(text) : null, code = text && !einladung ? await K.leseNotfallCode(text) : null;
      const zustand = s ? s.zustand : 'kein';
      if (zustand === 'kein' && !einladung) throw new Fehler('einlFalsch');
      if (zustand === 'schluessel' && !einladung && !code) throw new Fehler('codeFalsch');
      if (passwort) await beweise(passwort);
      if (zustand === 'kein' || einladung) return nimmAn(einladung);
      if (zustand === 'schluessel') return uebernimm(code);
      if (zustand === 'passwort') return bewerte();
      return richteEin(s);
    },
    notfallCode: () => K.notfallCode(s.k.roh),
    async einladen() {
      const h = s, id = K.neueEinladung(), sammlung = F.collection(h.haus, 'einladungen');
      await hoechstens(F.setDoc(F.doc(sammlung, id), { bis: F.Timestamp.fromMillis(Date.now() + 864e5) }));
      F.getDocs(sammlung).then(x => x.docs.filter(d => d.data().bis?.toMillis() < Date.now()).forEach(d => F.deleteDoc(d.ref).catch(() => {})), () => {});
      return K.einladungText(h.id, id, h.k.roh);
    }
  };
}
