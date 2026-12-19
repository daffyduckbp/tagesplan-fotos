// Tagesplan-Fotos – Oberfläche und Tageslogik
'use strict';

(() => {
  const C = window.APP_CONFIG;
  const $ = id => document.getElementById(id);

  const S = {
    geladen: false,        // Daten aus Google geladen?
    laedt: false,
    loginNoetig: false,
    stand: null,
    dienstNamen: {},       // datum -> [Dienstnamen]
    faellig: new Set(),    // Tage mit beendetem Dienst
    fotos: {},             // datum -> [foto]
    ohneFoto: {},          // datum -> {markiert}
    aktTag: null,
    wahl: null,            // 'ok' | 'nachhaken'
    hochladen: false
  };

  // ---------------------------------------------------------------- Berechnung
  function tagesStatus(fotos) {
    if (fotos.some(f => f.status === 'nachhaken')) return 'nachhaken';
    if (fotos.every(f => f.status === 'ok')) return 'ok';
    return 'fehlt';
  }

  // Offene Tage = (Alttage ∪ fällige Diensttage) − Tage mit Foto − "ohne Foto erledigt"
  function einteilen() {
    const heute = U.heute();
    const tage = new Set();
    const nimm = d => { if (U.istDatum(d) && d >= C.STARTDATUM && d <= heute) tage.add(d); };
    C.OFFENE_ALTTAGE.forEach(nimm);
    S.faellig.forEach(nimm);
    Object.keys(S.fotos).forEach(nimm);
    Object.keys(S.ohneFoto).forEach(nimm);

    const rot = [], gelb = [], gruen = [];
    for (const d of [...tage].sort()) {
      const fotos = S.fotos[d] || [];
      const e = { datum: d, dienst: (S.dienstNamen[d] || []).join(' + ') || '–', fotos };
      if (fotos.length) {
        e.status = tagesStatus(fotos);
        (e.status === 'ok' ? gruen : gelb).push(e);
      } else if (S.ohneFoto[d]) {
        e.status = 'ohneFoto';
        gruen.push(e);
      } else {
        rot.push(e);
      }
    }
    gruen.reverse(); // erledigte: neueste zuerst
    return { rot, gelb, gruen };
  }

  // ---------------------------------------------------------------- Anzeige
  function zusatzText(e) {
    if (e.status === 'ohneFoto') return 'ohne Foto erledigt';
    if (!e.fotos.length) return '';
    const teile = [e.fotos.length === 1 ? '1 Foto' : `${e.fotos.length} Fotos`];
    if (e.status === 'nachhaken') teile.push('nachhaken');
    if (e.status === 'fehlt') teile.push('Status noch nicht gesetzt');
    const notiz = e.fotos.map(f => f.notiz).find(Boolean);
    if (notiz) teile.push('„' + notiz + '“');
    return teile.join(' · ');
  }

  function listeFuellen(ul, eintraege) {
    ul.replaceChildren(...eintraege.map(e => {
      const z = zusatzText(e);
      return U.el('li', {},
        U.el('button', { class: 'tag', 'data-datum': e.datum, type: 'button' },
          U.el('span', { class: 'datum', text: U.anzeigeDatum(e.datum) }),
          U.el('span', { class: 'dienst', text: e.dienst }),
          z ? U.el('span', { class: 'zusatz', text: z }) : null));
    }));
  }

  function render() {
    const { rot, gelb, gruen } = einteilen();
    $('titelRot').textContent = rot.length ? `${rot.length} offen` : 'Offen';
    document.title = rot.length ? `(${rot.length}) Tagesplan-Fotos` : 'Tagesplan-Fotos';
    listeFuellen($('listeRot'), rot);
    $('leerRot').hidden = rot.length > 0;

    $('bereichGelb').hidden = !gelb.length;
    $('titelGelb').textContent = `${gelb.length} nachhaken`;
    listeFuellen($('listeGelb'), gelb);

    $('bereichGruen').hidden = !gruen.length;
    $('titelGruen').textContent = `${gruen.length} erledigt`;
    listeFuellen($('listeGruen'), gruen);

    $('laden').hidden = !S.laedt;
    $('stand').textContent = S.geladen && S.stand ? `Stand: ${U.uhrzeit(S.stand)} Uhr` : '';

    // Verbinden-Kasten
    const kasten = $('verbinden');
    if (Auth.clientIdFehlt()) {
      kasten.hidden = false;
      $('verbindenText').textContent =
        'Angezeigt werden die offenen Alttage aus config.js. Für Kalender und Drive fehlt noch die Client-ID in config.js (siehe ANLEITUNG.md).';
      $('btnVerbinden').hidden = true;
    } else if ((!S.geladen || S.loginNoetig) && !S.laedt) {
      kasten.hidden = false;
      $('btnVerbinden').hidden = false;
      $('verbindenText').textContent = S.geladen
        ? 'Die Google-Sitzung ist abgelaufen. Bitte kurz neu verbinden.'
        : (Auth.warVerbunden()
          ? 'Bitte kurz mit Google verbinden, um Kalender und Fotos abzugleichen.'
          : 'Angezeigt werden die offenen Alttage. Verbinden Sie die App mit Google, um Kalender und Fotos abzugleichen.');
    } else {
      kasten.hidden = true;
    }
    if ($('dlgTag').open) tagRender();
    if ($('dlgEinst').open) einstRender();
  }

  function zeigeFehler(e, vorsatz = '') {
    if (!(e instanceof AppFehler)) {
      console.error(e);
      e = new AppFehler('Unerwarteter Fehler: ' + (e && e.message ? e.message : e));
    }
    if (e.art === 'login') S.loginNoetig = true;
    U.meldung(vorsatz + e.message, 'fehler');
    render();
  }

  // ---------------------------------------------------------------- Laden
  async function laden() {
    if (S.laedt) return;
    S.laedt = true;
    S.loginNoetig = false;
    U.meldung(null);
    render();
    try {
      await Drive.ordnerSicherstellen();
      const [dienste, fotos, ohne] = await Promise.all([
        Cal.dienste(), Drive.fotosListen(), Drive.statusLesen()
      ]);
      S.dienstNamen = {};
      S.faellig = new Set();
      for (const d of dienste) {
        const l = (S.dienstNamen[d.datum] = S.dienstNamen[d.datum] || []);
        if (!l.includes(d.name)) l.push(d.name);
        if (d.faellig) S.faellig.add(d.datum);
      }
      S.fotos = fotos;
      S.ohneFoto = ohne;
      S.geladen = true;
      S.stand = new Date();
    } catch (e) {
      S.laedt = false;
      zeigeFehler(e);
    } finally {
      S.laedt = false;
      render();
    }
  }

  // Muss direkt aus einem Fingertipp laufen (sonst blockiert Chrome das Google-Fenster)
  function verbindenUndLaden() {
    U.meldungenLeeren();
    Auth.anfordern().then(laden).catch(zeigeFehler);
  }

  // ---------------------------------------------------------------- Tag-Dialog
  function tagOeffnen(datum) {
    Auth.vorab();
    S.aktTag = datum;
    const fotos = S.fotos[datum] || [];
    const st = fotos.length ? tagesStatus(fotos) : null;
    S.wahl = st === 'ok' || st === 'nachhaken' ? st : null;
    $('inNotiz').value = fotos.map(f => f.notiz).find(Boolean) || '';
    U.meldungenLeeren();
    tagRender();
    if (!$('dlgTag').open) $('dlgTag').showModal();
  }

  function tagRender() {
    const d = S.aktTag;
    if (!d) return;
    const fotos = S.fotos[d] || [];
    const bereit = S.geladen && !S.loginNoetig;

    $('tagTitel').textContent = U.langDatum(d);
    $('tagDienst').textContent = 'Dienst: ' + ((S.dienstNamen[d] || []).join(' + ') || '–');
    $('tagHinweis').hidden = bereit;

    const box = $('tagFotos');
    if (fotos.length) {
      box.replaceChildren(U.el('ul', { class: 'fotoliste' }, ...fotos.map(f => {
        const st = { ok: 'alle ok', nachhaken: 'nachhaken' }[f.status] || 'Status fehlt';
        return U.el('li', {},
          U.el('span', { class: 'name', text: f.name }),
          U.el('span', { class: 'etikett ' + f.status, text: st }),
          f.link ? U.el('a', { href: f.link, target: '_blank', rel: 'noopener', text: 'Ansehen' }) : null,
          f.notiz ? U.el('span', { class: 'notiz', text: 'Notiz: ' + f.notiz }) : null);
      })));
    } else {
      box.replaceChildren(U.el('p', { class: 'grau', text: bereit ? 'Noch kein Foto für diesen Tag.' : '' }));
    }

    const aus = !bereit || S.hochladen;
    for (const [lbl, inp] of [['lblKamera', 'inKamera'], ['lblGalerie', 'inGalerie']]) {
      $(lbl).classList.toggle('aus', aus);
      $(inp).disabled = aus;
    }

    $('statusBox').hidden = !fotos.length || !bereit;
    $('btnOk').classList.toggle('gewaehlt', S.wahl === 'ok');
    $('btnNachhaken').classList.toggle('gewaehlt', S.wahl === 'nachhaken');
    $('btnStatusSpeichern').disabled = S.hochladen;

    const ohne = S.ohneFoto[d];
    $('ohneFotoBox').hidden = !bereit || fotos.length > 0;
    $('btnOhneFoto').hidden = !!ohne;
    $('ohneFotoInfo').hidden = !ohne;
    $('btnOhneFotoZurueck').hidden = !ohne;
    if (ohne) {
      const wann = ohne.markiert ? ` (markiert am ${U.anzeigeDatum(U.berlinDatum(new Date(ohne.markiert)))})` : '';
      $('ohneFotoInfo').textContent = '✔ Als „ohne Foto erledigt“ markiert' + wann + '.';
    }
  }

  function fortschritt(anteil, text) {
    $('fortschritt').hidden = false;
    $('fortBalken').value = Math.round(anteil * 100);
    $('fortText').textContent = text;
  }

  async function dateienGewaehlt(ev) {
    const dateien = [...ev.target.files];
    ev.target.value = ''; // keine Referenz behalten
    if (!dateien.length || !S.aktTag) return;
    const datum = S.aktTag;
    S.hochladen = true;
    U.meldungenLeeren();
    tagRender();
    let fertig = 0;
    try {
      fortschritt(0, 'Vorbereiten …');
      let nr = await Drive.naechsteNummer(datum, S.fotos[datum] || []);
      for (let i = 0; i < dateien.length; i++) {
        const vor = dateien.length > 1 ? `Foto ${i + 1} von ${dateien.length}: ` : '';
        fortschritt(0, vor + 'Bild wird verkleinert …');
        let blob = await Bild.verkleinern(dateien[i]);
        dateien[i] = null;
        fortschritt(0, vor + 'Hochladen …');
        const foto = await Drive.fotoHochladen(datum, nr, blob,
          a => fortschritt(a, `${vor}Hochladen … ${Math.round(a * 100)} %`));
        blob = null;
        nr++;
        fertig++;
        (S.fotos[datum] = S.fotos[datum] || []).push(foto);
        render();
      }
      U.toast(fertig === 1 ? '✔ Foto hochgeladen' : `✔ ${fertig} Fotos hochgeladen`);
      S.wahl = null;
      U.meldung('Bitte jetzt „Alle ok“ oder „Nachhaken“ wählen und speichern.', 'info');
    } catch (e) {
      zeigeFehler(e, fertig ? `${fertig} von ${dateien.length} Fotos wurden hochgeladen. ` : '');
    } finally {
      S.hochladen = false;
      $('fortschritt').hidden = true;
      render();
      if (fertig) $('statusBox').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  async function statusSpeichern() {
    Auth.vorab();
    if (!S.wahl) { U.meldung('Bitte zuerst „Alle ok“ oder „Nachhaken“ wählen.', 'info'); return; }
    const datum = S.aktTag;
    const fotos = S.fotos[datum] || [];
    const notiz = U.kuerzeBytes($('inNotiz').value.trim(), 110);
    const btn = $('btnStatusSpeichern');
    btn.disabled = true;
    try {
      for (const f of fotos) {
        await Drive.statusSetzen(f.id, S.wahl, notiz);
        f.status = S.wahl;
        f.notiz = notiz;
      }
      U.toast('✔ Status gespeichert');
      $('dlgTag').close();
    } catch (e) {
      zeigeFehler(e);
    } finally {
      btn.disabled = false;
      render();
    }
  }

  async function ohneFotoSetzen(datum, markieren) {
    Auth.vorab();
    const ok = await U.frage(markieren
      ? `${U.langDatum(datum)} wirklich als „ohne Foto erledigt“ markieren?`
      : `${U.langDatum(datum)} wieder als offen führen?`,
    markieren ? 'Ja, erledigt' : 'Ja, wieder offen');
    if (!ok) return false;
    try {
      S.ohneFoto = await Drive.statusAendern(o => {
        if (markieren) o[datum] = { markiert: new Date().toISOString() };
        else delete o[datum];
      });
      U.toast(markieren ? '✔ Als erledigt markiert' : '✔ Wieder offen');
      return true;
    } catch (e) {
      zeigeFehler(e);
      return false;
    } finally {
      render();
    }
  }

  // ---------------------------------------------------------------- Einstellungen
  function einstRender() {
    const verbunden = S.geladen && !S.loginNoetig;
    $('einstStatus').textContent = Auth.clientIdFehlt()
      ? 'Noch nicht eingerichtet: Client-ID fehlt in config.js.'
      : (verbunden ? '✔ Mit Google verbunden.' : 'Nicht verbunden.');
    const link = Drive.ordnerLink();
    $('lnkOrdner').hidden = !link;
    if (link) $('lnkOrdner').href = link;
    $('btnNeuVerknuepfen').disabled = !verbunden;
    $('btnAbmelden').disabled = !Auth.warVerbunden() && !verbunden;

    const tage = Object.keys(S.ohneFoto).sort().reverse();
    const ul = $('listeOhneFoto');
    if (!S.geladen) {
      ul.replaceChildren(U.el('li', {}, U.el('span', { class: 'grau', text: 'Erst nach dem Verbinden sichtbar.' })));
    } else if (!tage.length) {
      ul.replaceChildren(U.el('li', {}, U.el('span', { class: 'grau', text: 'Keine.' })));
    } else {
      ul.replaceChildren(...tage.map(d => U.el('li', {},
        U.el('span', { text: U.anzeigeDatum(d) }),
        U.el('button', { type: 'button', 'data-zurueck': d, text: 'Rückgängig' }))));
    }
  }

  async function abmelden() {
    if (!await U.frage('Wirklich abmelden? Ihre Fotos bleiben in Google Drive.', 'Abmelden')) return;
    await Auth.abmelden();
    Drive.vergessen();
    Object.assign(S, {
      geladen: false, loginNoetig: false, stand: null, dienstNamen: {}, faellig: new Set(),
      fotos: {}, ohneFoto: {}
    });
    $('dlgEinst').close();
    U.toast('Abgemeldet');
    render();
  }

  function neuVerknuepfen() {
    U.meldungenLeeren();
    Auth.anfordern()
      .then(() => Drive.ordnerSicherstellen(true))
      .then(() => { $('dlgEinst').close(); return laden(); })
      .then(() => U.toast('✔ Ordner verknüpft'))
      .catch(zeigeFehler);
  }

  // ---------------------------------------------------------------- Ereignisse
  function verdrahten() {
    $('btnVerbinden').addEventListener('click', verbindenUndLaden);
    $('btnAktualisieren').addEventListener('click', () => {
      if (Auth.clientIdFehlt()) { render(); return; }
      verbindenUndLaden();
    });
    $('btnEinstellungen').addEventListener('click', () => { U.meldungenLeeren(); einstRender(); $('dlgEinst').showModal(); });

    $('haupt').addEventListener('click', ev => {
      const b = ev.target.closest('button.tag');
      if (b) tagOeffnen(b.dataset.datum);
    });

    document.querySelectorAll('[data-schliessen]').forEach(b =>
      b.addEventListener('click', () => b.closest('dialog').close()));
    $('dlgTag').addEventListener('close', () => { if (!S.hochladen) S.aktTag = null; U.meldungenLeeren(); });

    for (const id of ['lblKamera', 'lblGalerie']) $(id).addEventListener('click', () => Auth.vorab());
    $('inKamera').addEventListener('change', dateienGewaehlt);
    $('inGalerie').addEventListener('change', dateienGewaehlt);

    $('btnOk').addEventListener('click', () => { S.wahl = 'ok'; tagRender(); });
    $('btnNachhaken').addEventListener('click', () => { S.wahl = 'nachhaken'; tagRender(); });
    $('btnStatusSpeichern').addEventListener('click', statusSpeichern);

    $('btnOhneFoto').addEventListener('click', async () => {
      if (await ohneFotoSetzen(S.aktTag, true)) $('dlgTag').close();
    });
    $('btnOhneFotoZurueck').addEventListener('click', () => ohneFotoSetzen(S.aktTag, false));

    $('btnAndererTag').addEventListener('click', () => {
      const inp = $('inDatum');
      inp.min = C.STARTDATUM;
      inp.max = U.heute();
      if (!inp.value) inp.value = U.heute();
      $('dlgAnderer').showModal();
    });
    $('btnDatumOk').addEventListener('click', () => {
      const d = $('inDatum').value;
      if (!U.istDatum(d) || d < C.STARTDATUM || d > U.heute()) {
        $('inDatum').setCustomValidity('Bitte ein Datum zwischen Startdatum und heute wählen.');
        $('inDatum').reportValidity();
        return;
      }
      $('inDatum').setCustomValidity('');
      $('dlgAnderer').close();
      tagOeffnen(d);
    });

    $('btnNeuVerknuepfen').addEventListener('click', neuVerknuepfen);
    $('btnAbmelden').addEventListener('click', abmelden);
    $('listeOhneFoto').addEventListener('click', ev => {
      const b = ev.target.closest('button[data-zurueck]');
      if (b) ohneFotoSetzen(b.dataset.zurueck, false);
    });

    // Beim Zurückkehren in die App still aktualisieren, falls die Sitzung noch gültig ist
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && S.geladen && Auth.gueltig() &&
          !S.hochladen && (!S.stand || Date.now() - S.stand > 5 * 60 * 1000)) {
        laden();
      }
    });
    window.addEventListener('online', () => U.meldungenLeeren());
  }

  // Google-Skript wird asynchron geladen – kurz warten und Token-Client vorbereiten
  function gisVorbereiten(versuche = 0) {
    if (Auth.clientIdFehlt() || Auth.bereit()) return;
    if (versuche > 100) {
      U.meldung('Die Google-Anmeldung konnte nicht geladen werden. Besteht eine Internetverbindung?', 'fehler');
      return;
    }
    setTimeout(() => gisVorbereiten(versuche + 1), 150);
  }

  function start() {
    verdrahten();
    if (Auth.gueltig()) laden(); // gemerkte Sitzung (< 1 Std.) -> sofort abgleichen
    else render();
    gisVorbereiten();
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('sw.js').catch(e => console.warn('Service Worker:', e));
    }
  }

  start();
})();
