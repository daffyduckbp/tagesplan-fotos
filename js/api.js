// Gemeinsamer Zugriff auf Google-APIs mit verständlichen Fehlermeldungen.
'use strict';

const Api = (() => {
  const PREFIX = { upload: 'Upload fehlgeschlagen: ', speichern: 'Speichern fehlgeschlagen: ' };

  // HTTP-Fehler -> deutsche Meldung
  function fehler(status, text, kontext = 'allgemein') {
    let grund = '', nachricht = '';
    try {
      const j = JSON.parse(text);
      const e = j.error || {};
      grund = (e.errors && e.errors[0] && e.errors[0].reason) || e.status || '';
      nachricht = e.message || '';
      if (Array.isArray(e.details)) {
        for (const d of e.details) if (d.reason) grund = d.reason;
      }
    } catch (_) {}
    const p = PREFIX[kontext] || '';
    const g = String(grund);

    if (status === 401) {
      return new AppFehler(p + 'Die Google-Sitzung ist abgelaufen. Bitte „Mit Google verbinden“ tippen.', 'login', status);
    }
    if (status === 403 || status === 400) {
      if (/accessNotConfigured|SERVICE_DISABLED/i.test(g) || /has not been used|is disabled/i.test(nachricht)) {
        const api = kontext === 'kalender' ? 'Google Calendar API' : 'Google Drive API';
        return new AppFehler(p + `Die ${api} ist im Google-Cloud-Projekt noch nicht aktiviert (ANLEITUNG.md, Teil 3).`, 'berechtigung', status);
      }
      if (/insufficient|SCOPE/i.test(g)) {
        return new AppFehler(p + 'Keine Berechtigung. Bitte in den Einstellungen abmelden, neu verbinden und alle Häkchen setzen.', 'berechtigung', status);
      }
      if (/rateLimit|RATE_LIMIT|quota/i.test(g)) {
        return new AppFehler(p + 'Zu viele Anfragen an Google. Bitte eine Minute warten.', 'netz', status);
      }
      if (/storageQuota/i.test(g)) {
        return new AppFehler(p + 'Ihr Google-Speicher ist voll.', 'upload', status);
      }
      if (status === 403) {
        return new AppFehler(p + 'Keine Berechtigung (' + (g || nachricht || status) + ').', 'berechtigung', status);
      }
    }
    if (status === 404) {
      if (kontext === 'kalender') {
        return new AppFehler('Der Kalender „Arbeit Julian“ wurde nicht gefunden. Sind Sie mit dem richtigen Google-Konto verbunden?', 'berechtigung', status);
      }
      return new AppFehler(p + 'Datei oder Ordner in Google Drive nicht gefunden. Ggf. in den Einstellungen „Ordner neu verknüpfen“.', 'allgemein', status);
    }
    if (status === 429 || status >= 500) {
      return new AppFehler(p + 'Google ist vorübergehend nicht erreichbar. Bitte gleich noch einmal versuchen.', 'netz', status);
    }
    return new AppFehler(p + `Unerwarteter Fehler von Google (${status}${nachricht ? ': ' + nachricht : ''}).`, 'allgemein', status);
  }

  async function antwort(url, opts = {}, kontext = 'allgemein') {
    for (let versuch = 0; ; versuch++) {
      const tok = await Auth.anfordern();
      let r;
      try {
        r = await fetch(url, {
          ...opts,
          cache: 'no-store',
          headers: { ...(opts.headers || {}), Authorization: 'Bearer ' + tok }
        });
      } catch (_) {
        throw U.netzFehler(PREFIX[kontext] || '');
      }
      if (r.status === 401 && versuch === 0) { Auth.verwerfen(); continue; }
      if (!r.ok) throw fehler(r.status, await r.text().catch(() => ''), kontext);
      return r;
    }
  }

  const json = async (url, opts, kontext) => (await antwort(url, opts, kontext)).json();

  return { antwort, json, fehler };
})();
