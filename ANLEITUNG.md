# Tagesplan-Fotos – Anleitung

Diese Anleitung führt Sie in 5 Teilen von Ihrem PC bis zur App auf dem Pixel 8a.
Sie brauchen keine Programmierkenntnisse. Kästen mit `so einer Schrift` sind genau so einzutippen.

Spätere Adresse der App: **https://daffyduckbp.github.io/tagesplan-fotos/**
(Falls Sie ein anderes GitHub-Konto nehmen, ersetzen Sie `daffyduckbp` überall durch Ihren Kontonamen.)

---

## Teil 1 – Was ist in diesem Ordner?

| Datei | Zweck |
|---|---|
| `index.html`, `styles.css`, `js/…` | die App selbst |
| `config.js` | Ihre Einstellungen (Client-ID, Kalender) |
| `manifest.webmanifest`, `sw.js`, `icons/` | damit sich die App wie eine echte App installieren lässt |
| `server.js` | kleiner Testserver nur für Ihren PC |

---

## Teil 2 – App auf dem PC testen

1. Drücken Sie die **Windows-Taste**, tippen Sie `PowerShell` und drücken Sie **Enter**.
2. Tippen Sie (mit Anführungszeichen) und drücken Sie **Enter**:
   `cd "C:\Users\Laptop\Documents\Tagesplan App"`
3. Tippen Sie `node server.js` und drücken Sie **Enter**.
   Es erscheint: *Tagesplan-Fotos läuft: http://localhost:8000*. Das Fenster offen lassen.
4. Öffnen Sie Chrome und geben Sie oben ein: `http://localhost:8000`
5. **Prüfung:** Die App öffnet sich. Offene Tage zeigt sie erst nach dem Verbinden mit Google.
6. Zum Beenden des Servers im PowerShell-Fenster **Strg + C** drücken.

Solange noch keine Client-ID eingetragen ist, zeigt die App einen Hinweis. Das ist richtig so.

---

## Teil 3 – Google Cloud Console einrichten (einmalig, ca. 15 Minuten)

Melden Sie sich in Chrome mit **dem Google-Konto** an, in dem der Kalender „Arbeit Julian“ liegt
und in dessen Drive die Fotos landen sollen.

### 3.1 Projekt anlegen
1. Öffnen Sie https://console.cloud.google.com/
2. Beim ersten Besuch: Land wählen, Nutzungsbedingungen bestätigen.
3. Oben links neben „Google Cloud“ auf die **Projektauswahl** klicken → **Neues Projekt**.
4. Projektname: `Tagesplan-Fotos` → **Erstellen**.
5. Warten, bis die Glocke oben rechts „Projekt erstellt“ meldet. Dann oben in der Projektauswahl
   sicherstellen, dass **Tagesplan-Fotos** ausgewählt ist.

### 3.2 Die zwei Schnittstellen (APIs) einschalten
1. Öffnen Sie https://console.cloud.google.com/apis/library/calendar-json.googleapis.com
   → **Aktivieren**.
2. Öffnen Sie https://console.cloud.google.com/apis/library/drive.googleapis.com
   → **Aktivieren**.

### 3.3 Zustimmungsbildschirm („Google Auth Platform“)
1. Öffnen Sie https://console.cloud.google.com/auth/overview → **Jetzt starten** (Get started).
2. **App-Informationen:** App-Name `Tagesplan-Fotos`, Nutzer-Support-E-Mail: Ihre Adresse → **Weiter**.
3. **Zielgruppe:** **Extern** wählen → **Weiter**.
4. **Kontaktdaten:** Ihre E-Mail-Adresse → **Weiter**.
5. Richtlinie bestätigen → **Erstellen**.
6. Links auf **Zielgruppe** (Audience) klicken. Der Status muss **Test** sein (nicht veröffentlichen!).
   Unter **Testnutzer** → **Nutzer hinzufügen** → Ihre Google-Adresse eintragen → **Speichern**.
7. Links auf **Datenzugriff** (Data Access) → **Bereiche hinzufügen oder entfernen**.
   Ins Filterfeld nacheinander eintragen und jeweils das Häkchen setzen:
   - `https://www.googleapis.com/auth/calendar.readonly`
   - `https://www.googleapis.com/auth/drive.file`
   → **Aktualisieren** → unten **Speichern**.

### 3.4 Client-ID erstellen
1. Links auf **Clients** → **Client erstellen**.
2. Anwendungstyp: **Webanwendung**. Name: `Tagesplan-Fotos Web`.
3. Unter **Autorisierte JavaScript-Quellen** zweimal **URI hinzufügen** und eintragen
   (genau so, **ohne** Schrägstrich am Ende):
   - `http://localhost:8000`
   - `https://daffyduckbp.github.io`
4. „Autorisierte Weiterleitungs-URIs“ leer lassen → **Erstellen**.
5. Es erscheint die **Client-ID** (endet auf `.apps.googleusercontent.com`). Kopieren.
   Ein „Clientschlüssel“ (Secret) wird **nicht** gebraucht.

### 3.5 Client-ID in config.js eintragen
1. Im Explorer `C:\Users\Laptop\Documents\Tagesplan App` öffnen.
2. Rechtsklick auf `config.js` → **Öffnen mit** → **Editor**.
3. In der Zeile `CLIENT_ID:` den Text `HIER-IHRE-CLIENT-ID-EINTRAGEN.apps.googleusercontent.com`
   durch Ihre Client-ID ersetzen. Die Anführungszeichen bleiben stehen:
   `CLIENT_ID: "123456-abc….apps.googleusercontent.com",`
4. **Strg + S** (Speichern), Editor schließen.

### 3.6 Test mit Google auf dem PC
1. Server starten (Teil 2, Schritte 1–3), Chrome: `http://localhost:8000`, Seite mit **F5** neu laden.
2. **Mit Google verbinden** antippen.
3. Konto wählen. Google warnt: *„Google hat diese App nicht überprüft“* – das ist bei privaten
   Test-Apps normal → **Weiter**.
4. **Beide Häkchen setzen** (Kalender ansehen, Drive-Dateien dieser App) → **Weiter**.
5. Die App lädt. Danach:
   - In Google Drive gibt es jetzt den Ordner **Tagesplan-Fotos**.
   - Bei den Tagen stehen die Dienstnamen aus dem Kalender.
   - Neue Diensttage seit dem 18.11. tauchen auf, sobald der Dienst vorbei ist.
   - Urlaubstage (ganztägiger Termin mit „Urlaub“ im Titel, in Ihrem Hauptkalender oder in
     „Arbeit Julian“) und Feiertage in NRW werden ausgelassen. Ein Notdienst zählt immer.
6. Probe: einen Tag antippen → **Aus Galerie wählen** → ein beliebiges Bild → nach dem Upload
   **Alle ok** → **Status speichern**. Der Tag wandert nach unten zu „erledigt“.
   (Das Testbild danach in Drive löschen; der Tag wird beim nächsten Aktualisieren wieder rot.)

---

## Teil 4 – Veröffentlichen auf GitHub Pages

Ihr PC ist bereits mit dem GitHub-Konto `daffyduckbp` angemeldet. Am einfachsten erledigt
Claude diesen Teil für Sie (Repository `tagesplan-fotos` anlegen, hochladen, Pages einschalten).
Wichtig: Das Repository ist **öffentlich** (kostenlose GitHub Pages verlangen das). Sichtbar sind
damit der Programmcode, die Client-ID und die Kalender-ID – **keine Fotos,
keine Patientendaten**. Die Kalender-ID allein gibt niemandem Zugriff auf Ihren Kalender.

Von Hand ginge es so:
1. https://github.com/new → Name `tagesplan-fotos` → **Public** → **Create repository**.
2. Auf der neuen Seite: **uploading an existing file** → alle Dateien und die Ordner `js` und
   `icons` aus `C:\Users\Laptop\Documents\Tagesplan App` hineinziehen → **Commit changes**.
3. **Settings** → links **Pages** → *Source*: **Deploy from a branch**, Branch **main**, Ordner
   **/ (root)** → **Save**.
4. Nach 1–2 Minuten ist die App erreichbar unter https://daffyduckbp.github.io/tagesplan-fotos/

**Später etwas ändern** (z. B. config.js): Datei im Repository anklicken → Stift-Symbol →
ändern → **Commit changes**. Nach 1–2 Minuten ist die neue Version online; die App holt sie
beim nächsten Öffnen automatisch.

---

## Teil 5 – App auf dem Pixel 8a installieren

1. Auf dem Pixel **Chrome** öffnen und eingeben: `daffyduckbp.github.io/tagesplan-fotos`
2. Prüfen: Die App mit dem Knopf **Mit Google verbinden** wird angezeigt.
3. Oben rechts auf **⋮** (drei Punkte) tippen → **Zum Startbildschirm hinzufügen**
   (oder **App installieren**) → **Installieren**.
4. Auf dem Startbildschirm erscheint das Symbol **Tagesplan**. Ab jetzt immer darüber öffnen.
5. Beim ersten Öffnen: **Mit Google verbinden** → Konto wählen → „Weiter“ → beide Häkchen.
6. Beim ersten Foto fragt Android, ob Chrome die Kamera benutzen darf → **Bei Nutzung der App**.

### Täglicher Ablauf
1. App öffnen → ggf. **Mit Google verbinden** (das Fenster schließt sich meist sofort von selbst).
2. Den roten Tag antippen → **Foto aufnehmen** → Foto machen → bestätigen.
3. Weitere Fotos desselben Tages: einfach noch einmal **Foto aufnehmen**.
4. **Alle ok** oder **Nachhaken** (+ kurze Notiz) → **Status speichern**.
5. Foto für einen Tag, der nicht in der Liste steht: unten **Foto für anderen Tag**.
6. Tag anders kontrolliert: Tag antippen → **Ohne Foto erledigt** → bestätigen.
   Rückgängig: Tag (unter „erledigt“) antippen → **Rückgängig**, oder in den Einstellungen (⚙).

---

## Datenschutz – was die App tut und was nicht
- Fotos gehen direkt vom Handy in **Ihr** Google Drive. Es gibt keinen fremden Server.
- Die App darf nur **ihre eigenen** Drive-Dateien sehen (nicht Ihr übriges Drive) und den Kalender
  nur **lesen**.
- Auf dem Handy werden **keine Fotos** gespeichert oder zwischengespeichert. Gemerkt werden nur
  „war schon verbunden“, die ID des Drive-Ordners und der Google-Zugang für höchstens eine Stunde
  (damit ein Neustart der App kein erneutes Verbinden braucht). Danach verfällt er automatisch;
  „Abmelden“ löscht ihn sofort.
- Der Ordner wird von der App **nie freigegeben**. Bitte auch selbst nicht freigeben.
- Fotos, die Sie direkt in Drive (nicht über die App) hochladen, sieht die App nicht.
- Im Testmodus funktioniert die Anmeldung nur für die eingetragenen Testnutzer – das ist gewollt.

## Häufige Meldungen
| Meldung | Lösung |
|---|---|
| „Client-ID fehlt in config.js“ | Teil 3.5 |
| „… API ist nicht aktiviert“ | Teil 3.2 |
| „Fehler 400: redirect_uri_mismatch“ / „origin_mismatch“ | In Teil 3.4 fehlt die Adresse oder hat einen `/` am Ende. Änderungen brauchen bis zu 5 Minuten. |
| „Zugriff blockiert: … nicht abgeschlossen“ (403 access_denied) | Ihre Adresse fehlt unter Testnutzer (Teil 3.3, Schritt 6). |
| „Es fehlt eine Berechtigung“ | Einstellungen → Abmelden → neu verbinden, beide Häkchen setzen. |
| „Kalender nicht gefunden“ | Mit dem falschen Google-Konto verbunden. |
| „Anmeldefenster blockiert“ | Einfach „Mit Google verbinden“ antippen. |
