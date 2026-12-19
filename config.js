// ============================================================
//  Tagesplan-Fotos – Einstellungen
//  Nur CLIENT_ID muss von Ihnen ausgefüllt werden (siehe ANLEITUNG.md, Teil 3).
// ============================================================
window.APP_CONFIG = {
  // Aus der Google Cloud Console (endet auf .apps.googleusercontent.com)
  CLIENT_ID: "657188883534-kr2hgl9vm03ov4162icv9od0a185d4km.apps.googleusercontent.com",

  // Google-Kalender "Arbeit Julian"
  KALENDER_ID: "tm2rpohfr0kke8p78e8qriae7s@group.calendar.google.com",
  ZEITZONE: "Europe/Berlin",

  // Nur Termine, deren Titel dieses Wort enthält, zählen als Dienst
  // (Groß-/Kleinschreibung egal): Frühdienst, Spätdienst, Notdienst …
  // Andere Termine im Kalender (z. B. "Körbe Tour") werden ignoriert.
  DIENST_STICHWORT: "dienst",

  // Alles vor diesem Tag gilt als erledigt und wird nie angezeigt.
  STARTDATUM: "2026-11-18",

  // Altbestand (Stand 19.12.2026): diese Tage fehlen noch und erscheinen sofort als offen.
  OFFENE_ALTTAGE: [
    "2026-11-18", "2026-11-19", "2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27",
    "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04",
    "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11",
    "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"
  ],

  // Google-Drive-Ordner im Hauptverzeichnis
  ORDNER_NAME: "Tagesplan-Fotos",

  // Bildverkleinerung vor dem Upload
  MAX_KANTE: 2500,
  JPEG_QUALITAET: 0.85
};
