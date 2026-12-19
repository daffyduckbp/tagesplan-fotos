// Google-Anmeldung über Google Identity Services (Token-Client).
// Das Zugriffstoken liegt nur im Arbeitsspeicher, nie in localStorage.
'use strict';

const Auth = (() => {
  const C = window.APP_CONFIG;
  const SCOPES = [
    'https://www.googleapis.com/auth/calendar.readonly',
    'https://www.googleapis.com/auth/drive.file'
  ];
  const MERKER = 'tp.warVerbunden'; // nur "ja/nein", kein Token

  let client = null;
  let token = null;
  let ablauf = 0;
  let warte = null; // laufende Anfrage {promise, resolve, reject}

  function clientIdFehlt() {
    return !C.CLIENT_ID || C.CLIENT_ID.includes('HIER-IHRE');
  }

  function init() {
    if (client) return true;
    if (clientIdFehlt() || !window.google?.accounts?.oauth2) return false;
    client = google.accounts.oauth2.initTokenClient({
      client_id: C.CLIENT_ID,
      scope: SCOPES.join(' '),
      callback: beiToken,
      error_callback: beiFehler
    });
    return true;
  }

  function beiToken(r) {
    const w = warte; warte = null;
    if (!w) return;
    if (r.error) {
      w.reject(new AppFehler(r.error === 'access_denied'
        ? 'Sie haben den Zugriff nicht erlaubt. Ohne Zugriff auf Kalender und Drive kann die App nicht arbeiten.'
        : 'Google-Anmeldung fehlgeschlagen (' + r.error + ').', 'login'));
      return;
    }
    if (!google.accounts.oauth2.hasGrantedAllScopes(r, ...SCOPES)) {
      w.reject(new AppFehler(
        'Es fehlt eine Berechtigung. Bitte erneut verbinden und im Google-Fenster BEIDE Häkchen setzen (Kalender ansehen und Drive-Dateien dieser App).',
        'berechtigung'));
      return;
    }
    token = r.access_token;
    ablauf = Date.now() + (Number(r.expires_in || 3600) - 60) * 1000;
    localStorage.setItem(MERKER, '1');
    w.resolve(token);
  }

  function beiFehler(e) {
    const w = warte; warte = null;
    if (!w) return;
    const text = {
      popup_failed_to_open: 'Das Google-Anmeldefenster wurde blockiert. Bitte auf „Mit Google verbinden“ tippen.',
      popup_closed: 'Die Anmeldung wurde abgebrochen. Bitte erneut „Mit Google verbinden“ tippen.'
    }[e && e.type] || 'Google-Anmeldung fehlgeschlagen. Bitte erneut versuchen.';
    w.reject(new AppFehler(text, 'login'));
  }

  const gueltig = (puffer = 0) => !!token && Date.now() + puffer < ablauf;

  // Liefert ein gültiges Token. Ist keins da, wird Google gefragt – das öffnet ggf.
  // kurz ein Fenster. Am zuverlässigsten direkt aus einem Fingertipp aufgerufen.
  function anfordern() {
    if (gueltig()) return Promise.resolve(token);
    if (clientIdFehlt()) {
      return Promise.reject(new AppFehler('In config.js ist noch keine Client-ID eingetragen (siehe ANLEITUNG.md).', 'login'));
    }
    if (!init()) {
      return Promise.reject(new AppFehler('Die Google-Anmeldung konnte nicht geladen werden. Bitte Internetverbindung prüfen und die App neu öffnen.', 'netz'));
    }
    if (warte) return warte.promise;
    let res, rej;
    const p = new Promise((a, b) => { res = a; rej = b; });
    warte = { promise: p, resolve: res, reject: rej };
    const ersteAnmeldung = !localStorage.getItem(MERKER);
    client.requestAccessToken({ prompt: ersteAnmeldung ? 'consent' : '' });
    return p;
  }

  // Bei einem Fingertipp aufrufen: erneuert ein bald ablaufendes Token still im Voraus.
  function vorab() {
    if (token && !gueltig(5 * 60 * 1000) && !warte) anfordern().catch(() => {});
  }

  function verwerfen() { token = null; ablauf = 0; }

  function abmelden() {
    return new Promise(resolve => {
      const t = token;
      verwerfen();
      localStorage.removeItem(MERKER);
      if (t && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(t, () => resolve());
      else resolve();
    });
  }

  return {
    init, anfordern, vorab, verwerfen, abmelden, gueltig, clientIdFehlt,
    warVerbunden: () => !!localStorage.getItem(MERKER),
    bereit: () => init()
  };
})();
