// Gemeinsame Daten über Firebase. Jeder Artikel ist ein eigenes Dokument,
// damit zwei Leute gleichzeitig abhaken können, ohne sich zu überschreiben.
const V = 'https://www.gstatic.com/firebasejs/13.5.1/';

export async function oeffne(config, cb) {
  const [{ initializeApp }, A, F] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(`${V}firebase-${n}.js`)));
  const app = initializeApp(config);
  const auth = A.initializeAuth(app, { persistence: [A.indexedDBLocalPersistence, A.browserLocalPersistence] });
  const db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  if (config.emulator) {
    A.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    F.connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }

  const haus = F.doc(db, 'haushalt', 'main'), alle = F.collection(haus, 'artikel');
  const bildDok = id => F.doc(haus, 'bilder', id);
  const pruefe = p => p.catch(e => { console.error(e); cb.fehler(e.code === 'permission-denied' ? 'fRechte' : 'fSpeicher'); });
  let stopp = [], artikel = null, einst;

  A.onAuthStateChanged(auth, nutzer => {
    stopp.forEach(f => f());
    stopp = []; artikel = null; einst = undefined;
    cb.konto(nutzer && { email: nutzer.email });
    if (!nutzer) return;
    const melde = () => { if (artikel && einst) cb.daten({ artikel, laeden: einst.laeden ?? null, abteilungen: einst.abteilungen ?? null }); };
    const kaputt = e => { console.error(e); cb.fehler(e.code === 'permission-denied' ? 'fRechte' : 'fLaden'); };
    stopp = [
      F.onSnapshot(alle, s => { artikel = s.docs.map(d => d.data()); melde(); }, kaputt),
      F.onSnapshot(haus, s => { einst = s.data() ?? {}; melde(); }, kaputt)
    ];
  });

  return {
    cloud: true,
    setze: a => pruefe(F.setDoc(F.doc(alle, a.id), a)),
    loesche: id => pruefe(F.deleteDoc(F.doc(alle, id))),
    // Eigene Dokumente: Die Liste lädt ohne Bilder, jedes Bild erst, wenn es zu sehen ist
    bild: async id => (await F.getDoc(bildDok(id))).data()?.daten,
    setzeBild: (id, daten) => pruefe(F.setDoc(bildDok(id), { daten })),
    // Nur dieses eine Feld: Ein Handy mit altem Stand darf sonst nichts überschreiben oder Gelöschtes zurückholen
    ohneBild: id => F.updateDoc(F.doc(alle, id), { bild: null }).catch(e => { if (e.code !== 'not-found') console.error(e); }),
    loescheBild: id => pruefe(F.deleteDoc(bildDok(id))),
    setzeHaus: teil => pruefe(F.setDoc(haus, teil, { merge: true })),
    async spieleEin(liste, teil) {
      for (let i = 0; i < liste.length; i += 400) {
        const b = F.writeBatch(db);
        for (const a of liste.slice(i, i + 400)) b.set(F.doc(alle, a.id), a);
        pruefe(b.commit());
      }
      pruefe(F.setDoc(haus, teil, { merge: true }));
    },
    anmelden: (email, pw) => A.signInWithEmailAndPassword(auth, email, pw),
    passwortNeu: email => A.sendPasswordResetEmail(auth, email),
    abmelden: () => A.signOut(auth)
  };
}
