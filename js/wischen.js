// Zeilen mit data-wisch nach links wischen: Der rote Knopf folgt dem Finger über die Zeile. Kurz bleibt er stehen, weit löscht sofort.
// knopf(id): HTML des Knopfs, loesche(id): wird beim weiten Wischen gerufen, gezeichnet(): war das Zeichnen aufgeschoben, holt es das nach
const BREIT = 112, ruhig = matchMedia('(prefers-reduced-motion: reduce)');
let offen = null, zug = null, schlucke = false; // offen: id der Zeile, deren Knopf gerade zu sehen ist

export const wischt = () => !!zug?.quer;
const zeileMit = id => [...document.querySelectorAll('[data-wisch]')].find(z => z.dataset.wisch === id);

export function richteWischenEin({ knopf, loesche, gezeichnet }) {
  // weit: So weit, dass beim Loslassen gelöscht wird
  function lege(zeile, x, sanft) {
    let k = zeile.querySelector('.wisch-weg');
    if (!k && x) { zeile.insertAdjacentHTML('beforeend', knopf(zeile.dataset.wisch)); k = zeile.querySelector('.wisch-weg'); }
    zeile.classList.toggle('sanft', !!sanft && !ruhig.matches);
    if (!k) return;
    if (sanft) k.offsetWidth; // frisch eingesetzt: erst die alte Breite festhalten, sonst gleitet nichts
    k.style.width = `${x}px`;
    if (!x) sanft && !ruhig.matches ? setTimeout(() => { if (k.style.width === '0px') k.remove(); }, 200) : k.remove();
  }
  const zu = () => { const z = offen && zeileMit(offen); offen = null; if (z) lege(z, 0, true); };
  const weit = zeile => zeile.offsetWidth * 0.55;

  document.addEventListener('pointerdown', e => {
    schlucke = false;
    if (zug || e.button || e.target.closest('.wisch-weg')) return;
    const zeile = e.target.closest('[data-wisch]'), war = offen;
    if (war && zeile?.dataset.wisch !== war) { zu(); schlucke = true; }
    if (!zeile) return;
    zug = { id: e.pointerId, zeile, x: e.clientX, y: e.clientY, von: war === zeile.dataset.wisch ? BREIT : 0, um: 0, quer: false };
    if (zug.von) schlucke = true;
  }, true);
  document.addEventListener('pointermove', e => {
    if (zug?.id !== e.pointerId) return;
    const dx = zug.x - e.clientX, dy = Math.abs(zug.y - e.clientY);
    if (!zug.quer) {
      if (Math.max(Math.abs(dx), dy) < 10) return;
      if (Math.abs(dx) < dy * 1.5 || (dx < 0 && !zug.von)) { zug = null; return; }
      zug.quer = true;
      zug.x -= Math.sign(dx) * 10; // ohne Ruck ab der Stelle, an der es als Wischen gilt
      zug.zeile.setPointerCapture?.(e.pointerId);
    }
    zug.um = Math.max(0, zug.von + zug.x - e.clientX);
    lege(zug.zeile, zug.um);
    zug.zeile.classList.toggle('weit', zug.um >= weit(zug.zeile));
  });
  // Sonst hält der Browser es für Schwungscrollen und verschluckt den nächsten Tipp, etwa auf „Rückgängig“
  document.addEventListener('touchmove', e => { if (zug?.quer && e.cancelable) e.preventDefault(); }, { passive: false });
  function ende(e) {
    if (zug?.id !== e.pointerId) return;
    const { zeile, um, quer, von } = zug, id = zeile.dataset.wisch;
    zug = null;
    if (!quer) { if (von) zu(); return; }
    schlucke = true;
    zeile.classList.remove('weit');
    if (e.type === 'pointerup' && um >= weit(zeile)) {
      // Ganz hinaus. Steht die Zeile danach noch da (Nachfrage bei „Jede Woche“), kommt sie zurück.
      offen = null;
      lege(zeile, zeile.offsetWidth, true);
      loesche(id);
      setTimeout(() => { if (zeile.isConnected && zug?.zeile !== zeile) lege(zeile, 0, true); }, 400);
    }
    else if (e.type === 'pointerup' && um > BREIT / 2) { offen = id; lege(zeile, BREIT, true); }
    else { offen = null; lege(zeile, 0, true); }
    gezeichnet();
  }
  document.addEventListener('pointerup', ende);
  document.addEventListener('pointercancel', ende);
  // Nach dem Wischen meldet der Browser manchmal noch einen Klick, der hakt sonst ab oder öffnet etwas
  document.addEventListener('click', e => {
    if (e.target.closest('.wisch-weg')) setTimeout(zu);
    else if (schlucke) { e.preventDefault(); e.stopPropagation(); }
    schlucke = false;
  }, true);
  document.addEventListener('keydown', () => { schlucke = false; }, true);
  // Kommt etwas vom anderen Handy, wird die Liste neu gezeichnet. Der Knopf bleibt dabei stehen.
  return () => { const z = offen && zeileMit(offen); if (z) lege(z, BREIT); else offen = null; };
}
