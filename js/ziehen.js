// Zeilen einer Liste am Griff ziehen. fertig(von, nach) wird nur gerufen, wenn sich etwas geändert hat.
export function ziehe(e, griff, rahmen, fertig) {
  const zeile = griff.closest('.ord'), zeilen = [...zeile.parentElement.children], von = zeilen.indexOf(zeile);
  const mitte = zeilen.map(z => z.offsetTop + z.offsetHeight / 2), hoehe = zeile.offsetHeight;
  const startY = e.clientY, startScroll = rahmen.scrollTop, { top, bottom } = rahmen.getBoundingClientRect();
  let y = startY, nach = von, bild = 0;

  e.preventDefault();
  griff.setPointerCapture(e.pointerId);
  zeile.classList.add('zieht');

  const lege = () => {
    const weg = Math.max(mitte[0] - mitte[von], Math.min(mitte.at(-1) - mitte[von], y - startY + rahmen.scrollTop - startScroll));
    const jetzt = mitte[von] + weg;
    nach = mitte.filter((m, i) => i !== von && (i < von ? m < jetzt - hoehe / 2 + 1 : m < jetzt + hoehe / 2)).length;
    zeilen.forEach((z, i) => {
      const platz = i === von ? weg : i > von && i <= nach ? -hoehe : i < von && i >= nach ? hoehe : 0;
      z.style.transform = platz ? `translateY(${platz}px)` : '';
    });
  };
  // Am Rand scrollt die Liste weiter, solange der Finger dort bleibt
  const laufe = () => {
    const rand = 80, tempo = y < top + rand + 50 ? (y - top - rand - 50) / 8 : y > bottom - rand ? (y - bottom + rand) / 8 : 0;
    if (tempo) { rahmen.scrollTop += Math.max(-14, Math.min(14, tempo)); lege(); }
    bild = requestAnimationFrame(laufe);
  };
  const beweg = ev => { y = ev.clientY; lege(); };
  const ende = ev => {
    cancelAnimationFrame(bild);
    for (const [was, f] of [['pointermove', beweg], ['pointerup', ende], ['pointercancel', ende]]) griff.removeEventListener(was, f);
    zeile.classList.remove('zieht');
    for (const z of zeilen) z.style.transform = '';
    if (ev.type === 'pointerup' && nach !== von) fertig(von, nach);
  };
  for (const [was, f] of [['pointermove', beweg], ['pointerup', ende], ['pointercancel', ende]]) griff.addEventListener(was, f);
  bild = requestAnimationFrame(laufe);
}
