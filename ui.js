// =============================================================================
//  ui.js – HTML-Bedienelemente über der Zeichenfläche
// =============================================================================
//  Positionen im logischen 1600×900-Raster (Helfer in basis.js).
//  gruppe[thema] enthält die Elemente, die nur bei diesem Thema sichtbar sind.
// =============================================================================
const gruppe = { kreis: [], achse: [], rechnen: [], einheiten: [], drei: [], fehler: [] };

function regler(von, bis, wert, schritt, x, y, w, beiAenderung) {
  const el = platziere(createSlider(von, bis, wert, schritt), x, y, w);
  el.input(() => beiAenderung(Number(el.value())));
  el.changed(() => el.elt.blur());
  return el;
}

function erstelleUi() {
  erstelleHuelle();
  erstelleBeispielReiter(themaWechseln);
  for (const id of Object.keys(ui.beispiele)) {
    ui.beispiele[id].attribute("title", SZENARIEN[id].untertitel);
  }
  ui.lauf = knopf(1216, 12, 160, "", laufUmschalten, "kopf");
  ui.neu = knopf(1384, 12, 152, "↺ Von vorne (R)", vonVorne, "kopf");

  // --- Ellipse zum Kreis ------------------------------------------------------------
  ui.kreisWeiter = knopf(1386, 818, 172, "Weiter ▶ (→)", einzelSchritt, "primaer");
  ui.kreisRegler = [
    ["winkel", -80, 80, 1],
    ["lang", 1.2, 2, 0.1],
    ["breit", 0.3, 1, 0.1],
  ].map(([k, von, bis, schritt], i) => regler(von, bis, ellipse[k], schritt, 798 + i * 194, 842, 168, (v) => {
    ellipse[k] = v;
  }));
  gruppe.kreis.push(ui.kreisWeiter, ...ui.kreisRegler);

  // --- Achse drehen --------------------------------------------------------------
  ui.daten = auswahl(890, 703, 410, Object.keys(DATEN).map((k) => [DATEN[k].name, k]), datensatz, (v) => {
    datensatz = v;
    vonVorne();
  });
  ui.winkel = regler(0, 180, 0, 1, 890, 748, 330, (v) => {
    achseVonHand(v);
  });
  ui.suche = knopf(1320, 701, 236, "▶ Beste Achse suchen", sucheStarten, "primaer");
  gruppe.achse.push(platziere(createSpan("Messdaten"), 798, 703, 90), platziere(createSpan("Winkel"), 798, 742, 90), ui.daten, ui.winkel, ui.suche);

  // --- Rechenweg -----------------------------------------------------------------
  ui.schritte = RECHENSCHRITTE.map((s, i) => {
    const el = knopf(42 + (i % 3) * 222, 784 + Math.floor(i / 3) * 44, 212, `${i + 1} · ${s.name}`, () => rechneZu(i), "kopf");
    gruppe.rechnen.push(el);
    return el;
  });
  ui.weiter = knopf(1376, 840, 182, "Weiter ▶ (→)", einzelSchritt, "primaer");
  gruppe.rechnen.push(ui.weiter);

  // --- Einheiten -----------------------------------------------------------------
  ui.einheiten = EINHEITEN.map((e, i) => {
    const el = knopf(798 + i * 191, 134, 181, e.name, () => einheitWaehlen(i), "kopf");
    gruppe.einheiten.push(el);
    return el;
  });

  // --- Drei Merkmale ---------------------------------------------------------------
  ui.behalten = [
    [3, "alle drei Achsen"],
    [2, "2 Hauptkomponenten"],
    [1, "1 Hauptkomponente"],
  ].map(([n, name], i) => {
    const el = knopf(42 + i * 250, 786, 240, name, () => behalteWaehlen(n), "kopf");
    gruppe.drei.push(el);
    return [n, el];
  });

  // --- Fehler erkennen ---------------------------------------------------------------
  ui.grenze = regler(1, 5, 3, 0.1, 890, 716, 330, (v) => {
    grenze = v;
  });
  ui.verlauf = knopf(1320, 703, 236, "▶ Verlauf abspielen", vonVorne, "primaer");
  gruppe.fehler.push(platziere(createSpan("Grenze"), 798, 710, 90), ui.grenze, ui.verlauf);
}

// wird in jedem Frame aufgerufen
function aktualisiereUi() {
  beschrifte(ui.lauf, laeuft ? "❚❚ Anhalten" : "▶ Abspielen");
  klasse(ui.lauf, "aktiv", !laeuft);
  aktualisiereBeispielReiter(thema, false);
  for (const id of Object.keys(gruppe)) {
    for (const el of gruppe[id]) {
      const soll = id === thema ? "" : "none";
      if (el.elt.style.display !== soll) {
        el.elt.style.display = soll;
      }
    }
  }
  sperre(ui.kreisWeiter, kreisFertig());
  if (Number(ui.winkel.value()) !== Math.round(winkel)) {
    ui.winkel.value(Math.round(winkel));
  }
  ui.schritte.forEach((el, i) => klasse(el, "aktiv", i === rechS));
  sperre(ui.weiter, rechS === RECHENSCHRITTE.length - 1 && rechT >= 1);
  ui.einheiten.forEach((el, i) => klasse(el, "aktiv", i === einheit));
  for (const [n, el] of ui.behalten) {
    klasse(el, "aktiv", n === behalten);
  }
}
