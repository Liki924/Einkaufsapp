// Zeilen mit data-wisch nach links wischen: Der rote Knopf folgt dem Finger über die Zeile. Kurz bleibt er stehen, weit löscht sofort.
// Solange der Finger zieht oder etwas gleitet, zeichnet app.js die Liste nicht neu, sonst bricht die Bewegung ab.
// knopf(): HTML des Knopfs, loesche(id): gibt true zurück, wenn wirklich gelöscht wurde (und nicht erst gefragt wird), zeichne(): holt das Zeichnen nach
const BREIT = 112, GLEITEN = 200, ruhig = matchMedia('(prefers-reduced-motion: reduce)');
// offen: id der Zeile, deren Knopf gerade zu sehen ist. gleitet: wie viele Bewegungen laufen. verpasst: Es wäre neu gezeichnet worden.
let offen = null, zug = null, schlucke = false, gleitet = 0, verpasst = false;

export const wischt = () => !!(zug?.quer || gleitet) && (verpasst = true);
const zeileMit = id => [...document.querySelectorAll('[data-wisch]')].find(z => z.dataset.wisch === id);

export function richteWischenEin({ knopf, loesche, zeichne }) {
  const holeNach = () => { if (!verpasst || zug || gleitet) return; verpasst = false; zeichne(); };
  const nach = ms => { gleitet++; setTimeout(() => { gleitet--; holeNach(); }, ruhig.matches ? 0 : ms); };
  function lege(zeile, x, sanft) {
    let k = zeile.querySelector('.wisch-weg');
    if (!k && x) { zeile.insertAdjacentHTML('beforeend', knopf()); k = zeile.querySelector('.wisch-weg'); }
    zeile.classList.toggle('sanft', !!sanft && !ruhig.matches);
    if (!k) return;
    if (sanft) nach(GLEITEN);
    if (sanft) k.offsetWidth; // frisch eingesetzt: erst die alte Breite festhalten, sonst gleitet nichts
    k.style.width = `${x}px`;
    if (!x) sanft && !ruhig.matches ? setTimeout(() => { if (k.style.width === '0px') k.remove(); }, GLEITEN) : k.remove();
  }
  // Der Knopf läuft über die ganze Zeile, dann rücken die Zeilen darunter nach. Bleibt die Zeile (Nachfrage bei „Jede Woche“), gleitet er zurück.
  function raus(zeile) {
    offen = null;
    gleitet++; // Beim Löschen wird sofort neu gezeichnet, das muss warten
    const weg = loesche(zeile.dataset.wisch);
    gleitet--;
    if (!weg) { zeile.classList.remove('weit'); return lege(zeile, 0, true); }
    lege(zeile, zeile.offsetWidth, true);
    zeile.inert = true;
    nach(320);
    if (ruhig.matches) return;
    // War es das Letzte der Abteilung, geht die Überschrift mit
    const vor = zeile.previousElementSibling, allein = !vor?.matches('[data-wisch]') && !zeile.nextElementSibling?.matches('[data-wisch]');
    for (const el of allein && vor?.matches('.abt,.schild') ? [vor, zeile] : [zeile]) {
      const { paddingTop, paddingBottom, marginTop, marginBottom } = getComputedStyle(el), h = `${el.offsetHeight}px`;
      el.style.overflow = 'hidden';
      el.animate([{ height: h, minHeight: h, paddingTop, paddingBottom, marginTop, marginBottom },
        { height: 0, minHeight: 0, paddingTop: 0, paddingBottom: 0, marginTop: 0, marginBottom: 0, borderWidth: 0 }], { duration: 180, delay: 140, easing: 'ease-out', fill: 'forwards' });
    }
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
      if (Math.abs(dx) < dy * 1.5 || (dx < 0 && !zug.von)) { zug = null; setTimeout(holeNach); return; }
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
    const { zeile, um, quer, von } = zug;
    zug = null;
    // Kurz warten: Der Klick kommt erst noch und trifft sonst eine Zeile, die es nicht mehr gibt
    setTimeout(holeNach, 50);
    if (!quer) { if (von) zu(); return; }
    schlucke = true;
    if (e.type === 'pointerup' && um >= weit(zeile)) return raus(zeile);
    zeile.classList.remove('weit');
    if (e.type === 'pointerup' && um > BREIT / 2) { offen = zeile.dataset.wisch; lege(zeile, BREIT, true); }
    else { offen = null; lege(zeile, 0, true); }
  }
  document.addEventListener('pointerup', ende);
  document.addEventListener('pointercancel', ende);
  // Nach dem Wischen meldet der Browser manchmal noch einen Klick, der hakt sonst ab oder öffnet etwas
  document.addEventListener('click', e => {
    const zeile = e.target.closest('.wisch-weg')?.closest('[data-wisch]');
    if (zeile) { e.stopPropagation(); raus(zeile); }
    else if (schlucke) { e.preventDefault(); e.stopPropagation(); }
    schlucke = false;
  }, true);
  document.addEventListener('keydown', () => { schlucke = false; }, true);
  // Kommt etwas vom anderen Handy, wird die Liste neu gezeichnet. Der Knopf bleibt dabei stehen.
  return () => { const z = offen && zeileMit(offen); if (z) lege(z, BREIT); else offen = null; };
}
