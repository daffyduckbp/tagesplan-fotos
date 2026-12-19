// Google Drive: Ordner, Fotos, Status (appProperties) und status.json.
// Scope drive.file: die App sieht nur Dateien, die sie selbst angelegt hat.
'use strict';

const Drive = (() => {
  const C = window.APP_CONFIG;
  const D = 'https://www.googleapis.com/drive/v3';
  const UP = 'https://www.googleapis.com/upload/drive/v3';
  const ORDNER_MIME = 'application/vnd.google-apps.folder';
  const ORDNER_MERKER = 'tp.ordnerId'; // nur die Ordner-ID, keine Inhalte
  const FOTO_FELDER = 'id,name,appProperties,webViewLink,createdTime';
  const NAME_RE = /^(\d{4}-\d{2}-\d{2})_Tagesplan_(\d+)/;

  let ordnerId = null;
  let statusId = null;
  const monatsOrdner = {};

  const esc = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

  async function suchen(q, felder = 'id,name', orderBy = '') {
    const out = [];
    let seite = '';
    do {
      const p = new URLSearchParams({
        q, fields: `nextPageToken,files(${felder})`, pageSize: '1000', spaces: 'drive'
      });
      if (orderBy) p.set('orderBy', orderBy);
      if (seite) p.set('pageToken', seite);
      const r = await Api.json(`${D}/files?${p}`);
      out.push(...(r.files || []));
      seite = r.nextPageToken;
    } while (seite);
    return out;
  }

  async function ordnerAnlegen(name, eltern, art) {
    const r = await Api.json(`${D}/files?fields=id`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({ name, mimeType: ORDNER_MIME, parents: [eltern], appProperties: { tpTyp: art } })
    }, 'speichern');
    return r.id;
  }

  // Hauptordner finden oder anlegen. neu=true: gemerkte ID vergessen und neu suchen.
  async function ordnerSicherstellen(neu = false) {
    if (neu) { localStorage.removeItem(ORDNER_MERKER); ordnerId = null; }
    let id = ordnerId || localStorage.getItem(ORDNER_MERKER);
    statusId = null;
    for (const k of Object.keys(monatsOrdner)) delete monatsOrdner[k];

    if (id) {
      try {
        const f = await Api.json(`${D}/files/${encodeURIComponent(id)}?fields=id,trashed`);
        if (f.trashed) id = null;
      } catch (e) {
        if (e.status === 404) id = null; else throw e;
      }
    }
    if (!id) {
      const treffer = await suchen(
        `name='${esc(C.ORDNER_NAME)}' and mimeType='${ORDNER_MIME}' and 'root' in parents and trashed=false`,
        'id,name', 'createdTime');
      id = treffer.length ? treffer[0].id : await ordnerAnlegen(C.ORDNER_NAME, 'root', 'hauptordner');
    }
    ordnerId = id;
    localStorage.setItem(ORDNER_MERKER, id);
    return id;
  }

  async function monatsordner(monat) {
    if (monatsOrdner[monat]) return monatsOrdner[monat];
    const treffer = await suchen(
      `name='${esc(monat)}' and '${esc(ordnerId)}' in parents and mimeType='${ORDNER_MIME}' and trashed=false`,
      'id', 'createdTime');
    const id = treffer.length ? treffer[0].id : await ordnerAnlegen(monat, ordnerId, 'monat');
    monatsOrdner[monat] = id;
    return id;
  }

  function fotoAusDatei(f) {
    const ap = f.appProperties || {};
    const m = NAME_RE.exec(f.name || '');
    return {
      id: f.id,
      name: f.name,
      datum: ap.tpDatum || (m && m[1]) || null,
      nummer: m ? Number(m[2]) : 0,
      status: ap.tpStatus || 'offen',
      notiz: ap.tpNotiz || '',
      link: f.webViewLink || ''
    };
  }

  // Alle Fotos der App -> { 'JJJJ-MM-TT': [foto, ...] }
  async function fotosListen() {
    const dateien = await suchen("mimeType contains 'image/' and trashed=false", FOTO_FELDER);
    const nachTag = {};
    for (const f of dateien) {
      const foto = fotoAusDatei(f);
      if (!U.istDatum(foto.datum)) continue;
      (nachTag[foto.datum] = nachTag[foto.datum] || []).push(foto);
    }
    for (const l of Object.values(nachTag)) l.sort((a, b) => a.nummer - b.nummer);
    return nachTag;
  }

  async function naechsteNummer(datum, bekannte = []) {
    const dateien = await suchen(
      `appProperties has { key='tpDatum' and value='${esc(datum)}' } and trashed=false`, 'id,name');
    let max = 0;
    for (const f of [...dateien, ...bekannte]) {
      const m = NAME_RE.exec(f.name || '');
      if (m) max = Math.max(max, Number(m[2]));
    }
    return max + 1;
  }

  function xhrSenden(url, body, typ, tok, beiFortschritt) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open('POST', url);
      x.setRequestHeader('Authorization', 'Bearer ' + tok);
      x.setRequestHeader('Content-Type', typ);
      x.timeout = 180000;
      x.upload.onprogress = e => { if (e.lengthComputable && beiFortschritt) beiFortschritt(e.loaded / e.total); };
      x.onload = () => resolve({ status: x.status, text: x.responseText });
      x.onerror = () => reject(U.netzFehler('Upload fehlgeschlagen: '));
      x.ontimeout = () => reject(new AppFehler('Upload fehlgeschlagen: Zeitüberschreitung. Bitte bei besserem Empfang erneut versuchen.', 'netz'));
      x.send(body);
    });
  }

  // Ein Foto hochladen (Blob = bereits verkleinertes JPEG)
  async function fotoHochladen(datum, nummer, blob, beiFortschritt) {
    const monat = await monatsordner(datum.slice(0, 7));
    const meta = {
      name: `${datum}_Tagesplan_${nummer}.jpg`,
      parents: [monat],
      mimeType: 'image/jpeg',
      appProperties: { tpTyp: 'foto', tpDatum: datum, tpStatus: 'offen' }
    };
    const grenze = 'tagesplan' + Math.random().toString(36).slice(2);
    const body = new Blob([
      `--${grenze}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
      `--${grenze}\r\nContent-Type: image/jpeg\r\n\r\n`,
      blob,
      `\r\n--${grenze}--`
    ]);
    const url = `${UP}/files?uploadType=multipart&fields=${encodeURIComponent(FOTO_FELDER)}`;
    for (let versuch = 0; ; versuch++) {
      const tok = await Auth.anfordern();
      const r = await xhrSenden(url, body, `multipart/related; boundary=${grenze}`, tok, beiFortschritt);
      if (r.status === 401 && versuch === 0) { Auth.verwerfen(); continue; }
      if (r.status >= 200 && r.status < 300) return fotoAusDatei(JSON.parse(r.text));
      throw Api.fehler(r.status, r.text, 'upload');
    }
  }

  // Status/Notiz eines Fotos in dessen appProperties speichern
  async function statusSetzen(fotoId, status, notiz) {
    await Api.antwort(`${D}/files/${encodeURIComponent(fotoId)}?fields=id`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({ appProperties: { tpStatus: status, tpNotiz: notiz || null } })
    }, 'speichern');
  }

  // ---------- status.json ("ohne Foto erledigt")
  async function statusDateiId() {
    if (statusId) return statusId;
    const t = await suchen(
      `name='status.json' and '${esc(ordnerId)}' in parents and trashed=false`, 'id', 'createdTime');
    statusId = t.length ? t[0].id : null;
    return statusId;
  }

  async function statusRoh() {
    const id = await statusDateiId();
    if (!id) return { version: 1, ohneFoto: {} };
    const r = await Api.antwort(`${D}/files/${encodeURIComponent(id)}?alt=media`);
    let j;
    try { j = JSON.parse(await r.text()); } catch (_) {
      throw new AppFehler('Die Datei status.json im Drive-Ordner ist beschädigt. Bitte nicht von Hand bearbeiten.');
    }
    if (!j || typeof j !== 'object') j = {};
    j.version = 1;
    if (!j.ohneFoto || typeof j.ohneFoto !== 'object') j.ohneFoto = {};
    return j;
  }

  async function statusSchreiben(obj) {
    const text = JSON.stringify(obj, null, 2);
    const id = await statusDateiId();
    if (id) {
      await Api.antwort(`${UP}/files/${encodeURIComponent(id)}?uploadType=media&fields=id`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json; charset=UTF-8' }, body: text
      }, 'speichern');
      return;
    }
    const grenze = 'tagesplan' + Math.random().toString(36).slice(2);
    const meta = { name: 'status.json', parents: [ordnerId], mimeType: 'application/json', appProperties: { tpTyp: 'status' } };
    const body =
      `--${grenze}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
      `--${grenze}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${text}\r\n--${grenze}--`;
    const r = await Api.json(`${UP}/files?uploadType=multipart&fields=id`, {
      method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${grenze}` }, body
    }, 'speichern');
    statusId = r.id;
  }

  const statusLesen = async () => (await statusRoh()).ohneFoto;

  // Lesen – ändern – schreiben (frisch gelesen, damit andere Geräte nichts verlieren)
  async function statusAendern(aenderung) {
    const st = await statusRoh();
    aenderung(st.ohneFoto);
    await statusSchreiben(st);
    return st.ohneFoto;
  }

  return {
    ordnerSicherstellen, fotosListen, naechsteNummer, fotoHochladen, statusSetzen,
    statusLesen, statusAendern,
    ordnerLink: () => (ordnerId ? `https://drive.google.com/drive/folders/${ordnerId}` : ''),
    vergessen: () => { ordnerId = null; statusId = null; localStorage.removeItem(ORDNER_MERKER); }
  };
})();
