// Hilfsfunktionen: Fehlerklasse, Datum, Meldungen, Sicherheitsabfrage
'use strict';

class AppFehler extends Error {
  // art: 'netz' | 'login' | 'berechtigung' | 'upload' | 'allgemein'
  constructor(text, art = 'allgemein', status = 0) {
    super(text);
    this.art = art;
    this.status = status;
  }
}

const U = (() => {
  const C = window.APP_CONFIG;

  const teileFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: C.ZEITZONE, year: 'numeric', month: '2-digit', day: '2-digit'
  });
  const anzeigeFmt = new Intl.DateTimeFormat('de-DE', {
    weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC'
  });
  const langFmt = new Intl.DateTimeFormat('de-DE', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
  });
  const uhrFmt = new Intl.DateTimeFormat('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: C.ZEITZONE });

  // Date -> "JJJJ-MM-TT" in Europe/Berlin
  function berlinDatum(d) {
    const t = {};
    for (const p of teileFmt.formatToParts(d)) t[p.type] = p.value;
    return `${t.year}-${t.month}-${t.day}`;
  }
  const heute = () => berlinDatum(new Date());
  const alsDate = iso => new Date(iso + 'T12:00:00Z');
  const anzeigeDatum = iso => anzeigeFmt.format(alsDate(iso));
  const langDatum = iso => langFmt.format(alsDate(iso));
  const uhrzeit = d => uhrFmt.format(d);
  const istDatum = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

  // Text auf eine Byte-Länge (UTF-8) kürzen – Drive erlaubt in appProperties nur wenige Bytes.
  function kuerzeBytes(text, max) {
    const enc = new TextEncoder();
    if (enc.encode(text).length <= max) return text;
    let out = '';
    for (const z of text) {
      if (enc.encode(out + z).length > max) break;
      out += z;
    }
    return out;
  }

  // Meldung im gerade offenen Dialog oder auf der Startseite anzeigen
  function meldung(text, art = 'fehler') {
    const offen = [...document.querySelectorAll('dialog[open] .dlg-meldung')].pop();
    const ziel = offen || document.getElementById('meldung');
    document.querySelectorAll('.dlg-meldung').forEach(m => { if (m !== ziel) m.hidden = true; });
    if (!text) { ziel.hidden = true; return; }
    ziel.className = 'meldung dlg-meldung ' + art;
    ziel.textContent = text;
    ziel.hidden = false;
    ziel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
  function meldungenLeeren() {
    document.querySelectorAll('.dlg-meldung').forEach(m => { m.hidden = true; });
  }

  let toastTimer = null;
  function toast(text) {
    const t = document.getElementById('toast');
    t.textContent = text;
    try { t.hidePopover(); } catch (_) {}
    try { t.showPopover(); } catch (_) { t.hidden = false; }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { try { t.hidePopover(); } catch (_) {} }, 2600);
  }

  // Sicherheitsabfrage -> Promise<boolean>
  function frage(text, jaText = 'Ja') {
    const dlg = document.getElementById('dlgFrage');
    document.getElementById('frageText').textContent = text;
    const ja = document.getElementById('frageJa');
    const nein = document.getElementById('frageNein');
    ja.textContent = jaText;
    return new Promise(resolve => {
      const fertig = wert => {
        ja.onclick = nein.onclick = null;
        dlg.onclose = null;
        if (dlg.open) dlg.close();
        resolve(wert);
      };
      ja.onclick = () => fertig(true);
      nein.onclick = () => fertig(false);
      dlg.onclose = () => fertig(false);
      dlg.showModal();
    });
  }

  function netzFehler(prefix = '') {
    return new AppFehler(
      prefix + (navigator.onLine
        ? 'Google ist gerade nicht erreichbar. Bitte in einem Moment erneut versuchen.'
        : 'Keine Internetverbindung. Bitte WLAN oder mobile Daten prüfen.'),
      'netz');
  }

  function el(tag, attrs = {}, ...kinder) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'text') e.textContent = v;
      else if (k === 'class') e.className = v;
      else e.setAttribute(k, v);
    }
    e.append(...kinder.filter(k => k != null));
    return e;
  }

  return {
    berlinDatum, heute, anzeigeDatum, langDatum, uhrzeit, istDatum, kuerzeBytes,
    meldung, meldungenLeeren, toast, frage, netzFehler, el
  };
})();
