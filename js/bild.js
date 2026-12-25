// Foto oder Screenshot verkleinern, damit es in ein Firestore-Dokument passt (höchstens 1 MB)
const MAX = 350_000;

export async function verkleinere(datei) {
  const url = URL.createObjectURL(datei);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    let faktor = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    for (let i = 0; i < 6; i++, faktor *= 0.75) {
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * faktor));
      c.height = Math.max(1, Math.round(img.naturalHeight * faktor));
      const x = c.getContext('2d');
      x.fillStyle = '#fff';
      x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, 0, c.width, c.height);
      const daten = c.toDataURL('image/jpeg', 0.72);
      if (daten.length < MAX) return daten;
    }
    throw new Error('Bild bleibt zu groß');
  } finally { URL.revokeObjectURL(url); }
}
export const istBild = s => typeof s === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(s);
