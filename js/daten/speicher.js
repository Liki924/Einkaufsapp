// Einziger Ort, der weiß, wo die Daten liegen. Die Cloud-Variante hat dieselben Funktionen.
// cb.daten({artikel, laeden, abteilungen, vorrat}), cb.konto(null | {email, haushalt}), haushalt: undefined = wird geladen, null = nicht freigeschaltet, cb.fehler(schluessel), cb.codeOffen()
// konto.tresor: offen | alt | neu | passwort | schluessel, siehe firebase.js
import { firebaseConfig } from '../config.js';
import * as Bilder from './bilder-lokal.js';

const KEY = 'einkauf-daten-v1';

export async function oeffne(cb) {
  if (firebaseConfig) return (await import('./firebase.js')).oeffne(firebaseConfig, cb);

  let d = { artikel: {}, laeden: null, abteilungen: null, vorrat: null };
  const lies = () => {
    const roh = localStorage.getItem(KEY);
    if (roh) d = JSON.parse(roh);
  };
  const melde = () => cb.daten({ artikel: Object.values(d.artikel), laeden: d.laeden, abteilungen: d.abteilungen, vorrat: d.vorrat });
  const schreib = () => {
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { cb.fehler('fSpeicher'); }
    melde();
  };
  try { lies(); } catch { cb.fehler('fSpeicher'); }
  addEventListener('storage', e => { if (e.key === KEY) { try { lies(); melde(); } catch { /* andere Version offen */ } } });
  melde();

  return {
    cloud: false,
    setze(a) { d.artikel[a.id] = a; schreib(); },
    loesche(id) { delete d.artikel[id]; schreib(); },
    bild: id => Bilder.lies(id),
    setzeBild: (id, daten) => Bilder.schreibe(id, daten).catch(() => cb.fehler('fSpeicher')),
    ohneBild(id) { if (d.artikel[id]) { d.artikel[id] = { ...d.artikel[id], bild: null }; schreib(); } },
    loescheBild: id => Bilder.entferne(id).catch(() => {}),
    setzeHaus(teil) { Object.assign(d, teil); schreib(); },
    setzeVorrat(key, eintrag) { d.vorrat = { ...d.vorrat, [key]: eintrag }; schreib(); }
  };
}
