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

  // Ganztägige Termine mit diesem Wort im Titel gelten als Urlaub: dann wird kein Tagesplan erwartet.
  // "primary" = Hauptkalender des angemeldeten Google-Kontos ("Privat Julian").
  // Feiertage in NRW werden ebenfalls ausgenommen. Ein Notdienst zählt immer.
  URLAUB_STICHWORT: "urlaub",
  URLAUB_KALENDER_ID: "primary",

  // Alles vor diesem Tag gilt als erledigt und wird nie angezeigt.
  STARTDATUM: "2026-11-18",

  // Google-Drive-Ordner im Hauptverzeichnis
  ORDNER_NAME: "Tagesplan-Fotos",

  // Bildverkleinerung vor dem Upload
  MAX_KANTE: 2500,
  JPEG_QUALITAET: 0.85
};
