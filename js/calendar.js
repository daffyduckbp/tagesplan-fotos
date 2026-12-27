// Dienste aus dem Google-Kalender "Arbeit Julian" lesen, Urlaub und Feiertage ausnehmen.
'use strict';

const Cal = (() => {
  const C = window.APP_CONFIG;
  const TAG = 86400000;

  // Alle Termine eines Kalenders ab dem Startdatum bis jetzt
  async function termine(kalenderId, suchtext = '') {
    // zwei Tage Puffer vor dem Startdatum, gefiltert wird danach exakt nach Berliner Datum
    const timeMin = new Date(Date.parse(C.STARTDATUM + 'T00:00:00Z') - 2 * TAG).toISOString();
    const timeMax = new Date().toISOString();
    const out = [];
    let seite = '';
    do {
      const p = new URLSearchParams({
        timeMin,
        timeMax,
        singleEvents: 'true',
        orderBy: 'startTime',
        maxResults: '2500',
        timeZone: C.ZEITZONE,
        fields: 'nextPageToken,items(status,summary,start,end)'
      });
      if (suchtext) p.set('q', suchtext);
      if (seite) p.set('pageToken', seite);
      const url = 'https://www.googleapis.com/calendar/v3/calendars/' +
        encodeURIComponent(kalenderId) + '/events?' + p;
      const r = await Api.json(url, {}, 'kalender');
      out.push(...(r.items || []).filter(e => e.status !== 'cancelled'));
      seite = r.nextPageToken;
    } while (seite);
    return out;
  }

  // Tage mit ganztägigem Termin "Urlaub" im Titel (Enddatum zählt bei Google nicht mit)
  function urlaubstage(liste) {
    const wort = String(C.URLAUB_STICHWORT || '').trim().toLowerCase();
    const tage = new Set();
    if (!wort) return tage;
    for (const e of liste) {
      if (!e.start || !e.start.date || !e.end || !e.end.date) continue;
      if (!(e.summary || '').toLowerCase().includes(wort)) continue;
      const ende = Date.parse(e.end.date + 'T00:00:00Z');
      for (let t = Date.parse(e.start.date + 'T00:00:00Z'); t < ende; t += TAG) {
        tage.add(new Date(t).toISOString().slice(0, 10));
      }
    }
    return tage;
  }

  // Gesetzliche Feiertage in Nordrhein-Westfalen
  function istFeiertag(datum) {
    if (['01-01', '05-01', '10-03', '11-01', '12-25', '12-26'].includes(datum.slice(5))) return true;
    const j = Number(datum.slice(0, 4));
    // Ostersonntag (gregorianischer Kalender)
    const a = j % 19, b = Math.floor(j / 100), c = j % 100;
    const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const n = h + l - 7 * m + 114;
    const ostern = Date.UTC(j, Math.floor(n / 31) - 1, (n % 31) + 1);
    // Karfreitag, Ostermontag, Himmelfahrt, Pfingstmontag, Fronleichnam
    return [-2, 1, 39, 50, 60].includes((Date.parse(datum + 'T00:00:00Z') - ostern) / TAG);
  }

  // Liefert [{datum, name, faellig}] für alle Dienste ab STARTDATUM, die bereits begonnen haben.
  // datum = Starttag in Europe/Berlin; faellig = Dienstende liegt in der Vergangenheit.
  // An Urlaubs- und Feiertagen zählt nur ein Notdienst.
  async function dienste() {
    const jetzt = new Date();
    const stichwort = String(C.DIENST_STICHWORT || '').trim().toLowerCase();
    const [arbeit, privat] = await Promise.all([
      termine(C.KALENDER_ID),
      C.URLAUB_STICHWORT ? termine(C.URLAUB_KALENDER_ID, C.URLAUB_STICHWORT) : []
    ]);
    const urlaub = urlaubstage([...arbeit, ...privat]);
    const liste = [];
    for (const e of arbeit) {
      if (!e.start || !e.start.dateTime || !e.end || !e.end.dateTime) continue; // ganztägig -> kein Dienst
      const titel = (e.summary || '').trim();
      if (stichwort && !titel.toLowerCase().includes(stichwort)) continue;    // kein Dienst (z. B. Körbe Tour)
      const datum = U.berlinDatum(new Date(e.start.dateTime));
      if (datum < C.STARTDATUM) continue;
      if ((urlaub.has(datum) || istFeiertag(datum)) && !titel.toLowerCase().includes('notdienst')) continue;
      liste.push({
        datum,
        name: titel || 'Dienst',
        faellig: new Date(e.end.dateTime) <= jetzt
      });
    }
    return liste;
  }

  return { dienste };
})();
