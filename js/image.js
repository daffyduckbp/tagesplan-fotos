// Foto vor dem Upload verkleinern (längste Kante max. MAX_KANTE, JPEG).
// Alles passiert nur im Arbeitsspeicher; nichts wird auf dem Gerät gespeichert.
'use strict';

const Bild = (() => {
  const C = window.APP_CONFIG;

  async function laden(datei) {
    try {
      const b = await createImageBitmap(datei, { imageOrientation: 'from-image' });
      return { quelle: b, w: b.width, h: b.height, weg: () => b.close() };
    } catch (_) {
      const url = URL.createObjectURL(datei);
      try {
        const img = await new Promise((res, rej) => {
          const i = new Image();
          i.onload = () => res(i);
          i.onerror = rej;
          i.src = url;
        });
        return { quelle: img, w: img.naturalWidth, h: img.naturalHeight, weg: () => URL.revokeObjectURL(url) };
      } catch (_) {
        URL.revokeObjectURL(url);
        throw new AppFehler('Das Bild konnte nicht gelesen werden. Bitte ein normales Foto (JPEG/PNG) wählen.');
      }
    }
  }

  async function verkleinern(datei) {
    const { quelle, w, h, weg } = await laden(datei);
    const f = Math.min(1, C.MAX_KANTE / Math.max(w, h));
    const cw = Math.round(w * f), ch = Math.round(h * f);
    const c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, cw, ch);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(quelle, 0, 0, cw, ch);
    weg();
    const blob = await new Promise(res => c.toBlob(res, 'image/jpeg', C.JPEG_QUALITAET));
    c.width = c.height = 0; // Speicher freigeben
    if (!blob) throw new AppFehler('Das Bild konnte nicht umgewandelt werden (zu wenig Speicher?).');
    return blob;
  }

  return { verkleinern };
})();
