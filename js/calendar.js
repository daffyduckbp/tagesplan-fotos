// Dienste aus dem Google-Kalender "Arbeit Julian" lesen.
'use strict';

const Cal = (() => {
  const C = window.APP_CONFIG;

  // Liefert [{datum, name, faellig}] für alle Dienste ab STARTDATUM, die bereits begonnen haben.
  // datum = Starttag in Europe/Berlin; faellig = Dienstende liegt in der Vergangenheit.
  async function dienste() {
    const jetzt = new Date();
    const stichwort = String(C.DIENST_STICHWORT || '').trim().toLowerCase();
    // zwei Tage Puffer vor dem Startdatum, gefiltert wird danach exakt nach Berliner Datum
    const timeMin = new Date(Date.parse(C.STARTDATUM + 'T00:00:00Z') - 2 * 86400000).toISOString();
    const liste = [];
    let seite = '';
    do {
      const p = new URLSearchParams({
        timeMin,
        timeMax: jetzt.toISOString(),
        singleEvents: 'true',
        orderBy: 'startTime',
        maxResults: '2500',
        timeZone: C.ZEITZONE,
        fields: 'nextPageToken,items(status,summary,start,end)'
      });
      if (seite) p.set('pageToken', seite);
      const url = 'https://www.googleapis.com/calendar/v3/calendars/' +
        encodeURIComponent(C.KALENDER_ID) + '/events?' + p;
      const r = await Api.json(url, {}, 'kalender');
      for (const e of r.items || []) {
        if (e.status === 'cancelled') continue;
        if (!e.start || !e.start.dateTime || !e.end || !e.end.dateTime) continue; // ganztägig -> ignorieren
        const titel = (e.summary || '').trim();
        if (stichwort && !titel.toLowerCase().includes(stichwort)) continue;    // kein Dienst (z. B. Körbe Tour)
        const datum = U.berlinDatum(new Date(e.start.dateTime));
        if (datum < C.STARTDATUM) continue;
        liste.push({
          datum,
          name: titel || 'Dienst',
          faellig: new Date(e.end.dateTime) <= jetzt
        });
      }
      seite = r.nextPageToken;
    } while (seite);
    return liste;
  }

  return { dienste };
})();
