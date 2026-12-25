// =============================================================================
//  Hauptkomponentenanalyse (PCA) · viele Merkmale auf wenige verkleinern
// =============================================================================
//  Dateien
//    basis.js       gemeinsame Grundlage (Layout, Farben, Kopfzeile, UI-Helfer)
//    themen.js      die sechs Themen der Leiste
//    mathe.js       Messdaten, Kovarianz, Eigenvektoren (ohne p5)
//    bausteine.js   Texte, Pfeile, Achsen, Kamera
//    kreis.js       Thema 1: von der Ellipse zum Kreis
//    ui.js          Knöpfe, Regler, Auswahllisten
//    sketch.js      Ablauf, Themen zeichnen, Erklärungen (diese Datei)
//
//  Bedienung
//    Leertaste abspielen / anhalten     R  von vorne     →  ein Schritt
//    Maus      Achse drehen, 3D-Wolke drehen, neue Messung ziehen
//
//  Farben: Messpunkte blau, 1. Hauptkomponente rot, 2. Hauptkomponente violett
// =============================================================================

const APP_TITEL = "Hauptkomponentenanalyse (PCA)";

// -----------------------------------------------------------------------------
// Zustand
// -----------------------------------------------------------------------------
let thema = "kreis";
let laeuft = false; // jede Bewegung wird bewusst gestartet
let zieht = null;

// Achse drehen
let datensatz = "motor";
let winkel = 0; // Grad, 0 … 180
let besucht = new Array(181).fill(false); // schon ausprobierte Winkel
let suchT = 0; // 0 … 1 einmal rundum, 1 … 2 zurück zur besten Achse

// Rechenweg
const RECHENSCHRITTE = [
  { name: "Messwerte" },
  { name: "Umrechnen in %" },
  { name: "Zentrieren" },
  { name: "Kovarianzmatrix" },
  { name: "Eigenvektoren" },
  { name: "Projizieren" },
];
const RECH_DAUER = [1, 3, 3, 9, 6, 4]; // Sekunden je Schritt
let rechS = 0;
let rechT = 1;
let rechEinzeln = true;
let rechPause = 0;

// Einheiten: weicher Übergang zwischen den Faktoren
let einheit = 0;
let einheitVon = EINHEITEN[0].f;
let einheitT = 1;

// Drei Merkmale: Anteil der 2. und 3. Hauptkomponente, der noch da ist
let behalten = 3;
let rest = [1, 1, 1];
let dreiAuto = false;
let dreiPause = 0;
let dreiDrehung = 0.55;

// Fehler erkennen
let grenze = 3;
let fehlerK = 0;
let handPunkt = null; // von Hand gezogene Messung

function setup() {
  ladeSchriften();
  const [cw, ch] = zeichenflaeche();
  cnv = createCanvas(cw, ch);
  S = width / W;
  erstelleUi();
  cnv.parent(huelle);
  layoutUi();
  vonVorne();
}

function nachFehler() {
  laeuft = false;
}

function draw() {
  try {
    aktualisiereViolett();
    logik(Math.min(0.05, deltaTime / 1000));
    zeichneRahmen(() => {
      zeichneStatusZeile(STATUS[thema]);
      cursor(ARROW);
      THEMA_ZEICHNEN[thema]();
    });
    aktualisiereUi();
  } catch (err) {
    behandleFehler(err);
  }
}

const STATUS = {
  kreis: "Mit „Weiter“ oder einem Klick auf die kleinen Bilder durch die fünf Schritte · die Ellipse lässt sich unten rechts verändern",
  achse: "Achse mit der Maus oder dem Regler drehen · Ziel: möglichst viel Streuung auf der Achse behalten",
  rechnen: "Mit „Weiter“ durch die sechs Schritte · alle Zahlen lassen sich auf Papier nachrechnen",
  einheiten: "Einheit wählen und beobachten, wohin sich die Hauptachse dreht · beide Achsen haben denselben Maßstab",
  drei: "Wolke mit der Maus drehen · unten wählen, wie viele Hauptkomponenten übrig bleiben",
  fehler: "Verlauf abspielen oder die orange Messung selbst an eine andere Stelle ziehen",
};

// =============================================================================
// Ablauf
// =============================================================================
function logik(dt) {
  if (!laeuft) {
    return;
  }
  if (thema === "kreis") {
    kreisLogik(dt);
  } else if (thema === "achse") {
    const best = DATEN[datensatz].best;
    suchT += dt / (suchT < 1 ? 7 : 2);
    if (suchT < 1) {
      setzeWinkel(180 * suchT);
    } else {
      setzeWinkel(180 + (best - 180) * weich(Math.min(1, suchT - 1)));
      if (suchT >= 2) {
        winkel = best;
        laeuft = false;
      }
    }
  } else if (thema === "rechnen") {
    if (rechT < 1) {
      rechT = Math.min(1, rechT + dt / RECH_DAUER[rechS]);
      rechPause = 0;
    } else if (rechEinzeln) {
      laeuft = false;
    } else {
      rechPause += dt;
      if (rechPause > 4) {
        if (rechS < RECHENSCHRITTE.length - 1) {
          rechS++;
          rechT = 0;
        } else {
          laeuft = false;
        }
      }
    }
  } else if (thema === "einheiten") {
    einheitT = Math.min(1, einheitT + dt / 1.6);
    if (einheitT >= 1) {
      laeuft = false;
    }
  } else if (thema === "drei") {
    let fertig = true;
    for (let j = 1; j < 3; j++) {
      const ziel = j < behalten ? 1 : 0;
      const d = ziel - rest[j];
      if (Math.abs(d) > 1e-9) {
        rest[j] += Math.sign(d) * Math.min(Math.abs(d), dt / 1.8);
        fertig = false;
      }
    }
    if (fertig) {
      dreiPause += dt;
      if (!dreiAuto || behalten === 1) {
        laeuft = false;
        dreiAuto = false;
      } else if (dreiPause > 3) {
        behalten--;
        dreiPause = 0;
      }
    }
  } else if (thema === "fehler") {
    fehlerK = Math.min(VERLAUF.length - 1, fehlerK + dt * 3);
    if (fehlerK >= VERLAUF.length - 1) {
      laeuft = false;
    }
  }
}

function themaWechseln(id) {
  thema = id;
  SZ = SZENARIEN[id];
  zieht = null;
  vonVorne();
}

function vonVorne() {
  laeuft = false;
  if (thema === "kreis") {
    kreisVonVorne();
  } else if (thema === "achse") {
    winkel = 0;
    besucht.fill(false);
    besucht[0] = true;
    suchT = 0;
  } else if (thema === "rechnen") {
    rechS = 0;
    rechT = 1;
    rechEinzeln = true;
    rechPause = 0;
  } else if (thema === "einheiten") {
    einheit = 0;
    einheitT = 1;
  } else if (thema === "drei") {
    behalten = 3;
    rest = [1, 1, 1];
    dreiAuto = false;
    dreiPause = 0;
    dreiDrehung = 0.55;
  } else if (thema === "fehler") {
    fehlerK = 0;
    handPunkt = null;
    laeuft = true;
  }
}

function laufUmschalten() {
  if (laeuft) {
    laeuft = false;
    return;
  }
  if (thema === "achse" && (suchT === 0 || suchT >= 2)) {
    sucheStarten();
    return;
  }
  if (thema === "kreis") {
    if (kreisFertig()) {
      kreisVonVorne();
    }
    kreisEinzeln = false;
    kreisPause = 2.5;
  } else if (thema === "rechnen") {
    if (rechS === RECHENSCHRITTE.length - 1 && rechT >= 1) {
      vonVorne();
    }
    rechEinzeln = false;
    rechPause = 3;
  } else if (thema === "einheiten" && einheitT >= 1) {
    einheitWaehlen((einheit + 1) % EINHEITEN.length);
  } else if (thema === "drei") {
    if (behalten === 1 && rest[1] === 0 && rest[2] === 0) {
      vonVorne();
    }
    dreiAuto = true;
    dreiPause = 2.5;
  } else if (thema === "fehler" && (handPunkt || fehlerK >= VERLAUF.length - 1)) {
    vonVorne();
  }
  laeuft = true;
}

function einzelSchritt() {
  if (thema === "kreis") {
    if (kreisS < KREIS_SCHRITTE.length - 1) {
      kreisZu(kreisS + 1);
    } else {
      kreisT = 1;
    }
  } else if (thema === "rechnen" && rechS < RECHENSCHRITTE.length - 1) {
    rechneZu(rechS + 1);
  } else if (thema === "rechnen") {
    rechT = 1;
  } else if (thema === "achse") {
    achseVonHand(Math.min(180, Math.round(winkel) + 1));
  } else if (thema === "einheiten") {
    einheitWaehlen((einheit + 1) % EINHEITEN.length);
  } else if (thema === "drei" && behalten > 1) {
    behalteWaehlen(behalten - 1);
  } else if (thema === "fehler") {
    laeuft = false;
    handPunkt = null;
    fehlerK = Math.min(VERLAUF.length - 1, Math.floor(fehlerK) + 1);
  }
}

function setzeWinkel(neu) {
  const a = Math.round(Math.min(winkel, neu));
  const b = Math.round(Math.max(winkel, neu));
  for (let i = a; i <= b; i++) {
    besucht[i] = true;
  }
  winkel = neu;
}

function achseVonHand(grad) {
  laeuft = false;
  suchT = 0;
  if (Math.abs(grad - winkel) > 90) {
    winkel = grad; // über 180° hinaus gedreht: nicht alles dazwischen markieren
  }
  setzeWinkel(grad);
}

function sucheStarten() {
  winkel = 0;
  suchT = 0;
  laeuft = true;
}

function rechneZu(i) {
  rechS = i;
  rechT = i === 0 ? 1 : 0;
  rechEinzeln = true;
  laeuft = true;
}

function einheitWaehlen(i) {
  einheitVon = einheitFaktor();
  einheit = i;
  einheitT = 0;
  laeuft = true;
}

// Faktoren im Übergang: geometrisch gemittelt, weil 1 → 1000 sehr weit ist
function einheitFaktor() {
  const t = weich(einheitT);
  return EINHEITEN[einheit].f.map((f, j) => Math.exp(Math.log(einheitVon[j]) * (1 - t) + Math.log(f) * t));
}

function behalteWaehlen(n) {
  behalten = n;
  dreiAuto = false;
  laeuft = true;
}

// =============================================================================
// Punktwolke im Messbereich 0 … 100 %, Achsen mit echten Einheiten
// =============================================================================
const R_WOLKE = { x: 100, y: 136, w: 640, h: 640 };

function wolkenEbene() {
  return ebene(R_WOLKE, [0, 100], [0, 100]);
}

function zeichneAchsen(r, mx, my) {
  feld(r);
  for (let i = 0; i <= 5; i++) {
    const x = r.x + (r.w * i) / 5;
    const y = r.y + r.h - (r.h * i) / 5;
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(x, r.y, x, r.y + r.h);
    line(r.x, y, r.x + r.w, y);
    schreibe(zahl(messwert(mx, i * 20), mx.stellen), x, r.y + r.h + 16, 13, FARBE.grau, { h: CENTER });
    schreibe(zahl(messwert(my, i * 20), my.stellen), r.x - 10, y, 13, FARBE.grau, { h: RIGHT });
  }
  schreibe(`${mx.name} ${mx.kurz} in ${mx.einheit}`, r.x + r.w / 2, r.y + r.h + 42, 14, FARBE.text, { h: CENTER, fett: true });
  achsenText(`${my.name} ${my.kurz} in ${my.einheit}`, r, 58);
}

// Gerade durch m in Richtung u, bis zum Rand des Rechtecks (wird abgeschnitten)
function achseDurch(e, m, u, farbe, dicke, strich) {
  const a = e.zu(m[0] - u[0] * 200, m[1] - u[1] * 200);
  const b = e.zu(m[0] + u[0] * 200, m[1] + u[1] * 200);
  gestrichelt(strich);
  stroke(...farbe);
  strokeWeight(dicke);
  line(...a, ...b);
  gestrichelt(false);
}

// Beschriftung einer Achse kurz vor dem Rand der Zeichnung
function achsenMarke(e, m, u, text, farbe, tiefer) {
  let s = 0;
  while (s < 150) {
    const p = [m[0] + u[0] * (s + 1), m[1] + u[1] * (s + 1)];
    if (p[0] < 13 || p[0] > 87 || p[1] < 4 || p[1] > 96) {
      break;
    }
    s++;
  }
  const [x, y] = e.zu(m[0] + u[0] * s, m[1] + u[1] * s);
  marke(text, x, Math.min(e.r.y + e.r.h - 14, y + (tiefer || 0)), farbe, CENTER);
}

// =============================================================================
// Thema 2: Achse drehen
// =============================================================================
const P_WOLKE = { x: 24, y: 84, w: 740, h: 800, titel: "Messungen und Achse" };
const P_STAPEL = { x: 780, y: 84, w: 796, h: 270, titel: "Die Achse waagrecht hingelegt: aus zwei Zahlen wird eine" };
const P_KURVE = { x: 780, y: 370, w: 796, h: 270, titel: "Streuung auf der Achse je nach Winkel" };
const P_ASTEUER = { x: 780, y: 656, w: 796, h: 228, titel: "Einstellen" };
const R_KURVE = { x: 850, y: 420, w: 700, h: 170 };

function zeichneAchse() {
  const d = DATEN[datensatz];
  const { m, C, e: komp, summe } = d.a;
  const u = richtung(winkel);
  const anteil = varianzAuf(C, winkel) / summe;
  const treffer = Math.abs(((winkel - d.best + 270) % 180) - 90) <= 1;
  const e = wolkenEbene();

  panel(P_WOLKE);
  zeichneAchsen(R_WOLKE, d.x, d.y);
  ausschnitt(R_WOLKE.x, R_WOLKE.y, R_WOLKE.w, R_WOLKE.h);
  if (treffer) {
    achseDurch(e, m, komp[1].v, VIOLETT, 2, true);
  }
  achseDurch(e, m, u, FARBE.akzent, 3);
  const z = d.P.map((p) => (p[0] - m[0]) * u[0] + (p[1] - m[1]) * u[1]);
  d.P.forEach((p, i) => {
    const a = e.zu(...p);
    const f = e.zu(m[0] + u[0] * z[i], m[1] + u[1] * z[i]);
    stroke(...FARBE.neutral, 170);
    strokeWeight(1);
    line(...a, ...f);
    noStroke();
    fill(...FARBE.akzent);
    circle(...f, 6);
    fill(...FARBE.blau);
    circle(...a, 9);
  });
  punkt(...e.zu(...m), 15, FARBE.text);
  if (treffer) {
    achsenMarke(e, m, u.map((v) => -v), "1. Hauptkomponente", FARBE.akzent, 46);
    achsenMarke(e, m, komp[1].v, "2. Hauptkomponente", VIOLETT);
  }
  ausschnittEnde();
  if (innen(R_WOLKE, mausX(), mausY())) {
    cursor("grab");
  }
  const ly = 858;
  punkt(108, ly, 11, FARBE.blau);
  schreibe("Messung", 120, ly, 13, FARBE.grau);
  punkt(208, ly, 11, FARBE.akzent);
  schreibe("Fußpunkt auf der Achse", 220, ly, 13, FARBE.grau);
  stroke(...FARBE.neutral);
  strokeWeight(1.5);
  line(396, ly, 418, ly);
  schreibe("geht verloren", 426, ly, 13, FARBE.grau);
  punkt(546, ly, 13, FARBE.text);
  schreibe("Mittelwert", 558, ly, 13, FARBE.grau);

  zeichneStapel(z, anteil);
  zeichneWinkelKurve(d, anteil);

  panel(P_ASTEUER);
  schreibe(`${Math.round(winkel)}°`, 1236, 757, 17, FARBE.akzent, { mono: true, fett: true });
  let text = `Bei diesem Winkel bleiben ${prozent(anteil, 0)} der Streuung übrig. Wo wird es mehr? Drehe die Achse und beobachte die Kurve.`;
  if (treffer) {
    text = `Gefunden: Das ist die 1. Hauptkomponente mit ${prozent(anteil, 0)} der Streuung. Senkrecht dazu liegt die 2. Hauptkomponente mit den restlichen ${prozent(1 - anteil, 0)}. ${d.text}`;
  }
  schreibeAbsatz(text, 798, 794, 760, 15, treffer ? FARBE.text : FARBE.grau);
}

function zeichneStapel(z, anteil) {
  panel(P_STAPEL);
  const r = { x: 806, y: 128, w: 744, h: 122 };
  kugelStapel(r, z, 62, () => FARBE.akzent, 2);
  const y = r.y + r.h + 1;
  stroke(...FARBE.akzent);
  strokeWeight(3);
  line(r.x, y, r.x + r.w, y);
  const sd = Math.sqrt(z.reduce((s, v) => s + v * v, 0) / (z.length - 1));
  const cx = r.x + r.w / 2;
  const b = (sd * r.w) / 124;
  pfeil(cx, y + 17, cx - b, y + 17, FARBE.text, 2, 9);
  pfeil(cx, y + 17, cx + b, y + 17, FARBE.text, 2, 9);
  schreibe("± 1 Standardabweichung", cx + Math.max(b, 20) + 14, y + 17, 12.5, FARBE.grau);
  zeichneBalken(r.x, y + 38, r.w, 28, [
    [anteil, FARBE.akzent, "bleibt übrig"],
    [1 - anteil, FARBE.neutral, "geht verloren"],
  ]);
}

// gestapelter Balken mit Anteilen; Text nur, wenn er hineinpasst
function zeichneBalken(x, y, w, h, teile) {
  let bx = x;
  for (const [a, farbe, name] of teile) {
    const b = w * a;
    noStroke();
    fill(...farbe);
    rect(bx, y, b, h, 4);
    textFont(SCHRIFT);
    textStyle(BOLD);
    textSize(13.5);
    const voll = `${name} ${prozent(a, 0)}`;
    const text = [voll, prozent(a, 0)].find((s) => textWidth(s) < b - 10);
    if (text) {
      schreibe(text, bx + b / 2, y + h / 2, 13.5, FARBE.textInvers, { h: CENTER, fett: true });
    }
    bx += b;
  }
}

function zeichneWinkelKurve(d, anteil) {
  panel(P_KURVE);
  const r = R_KURVE;
  const e = ebene(r, [0, 180], [0, 1]);
  feld(r);
  for (const v of [0, 0.5, 1]) {
    const [, y] = e.zu(0, v);
    stroke(...FARBE.linie);
    line(r.x, y, r.x + r.w, y);
    schreibe(prozent(v, 0), r.x - 8, y, 13, FARBE.grau, { h: RIGHT });
  }
  for (let g = 0; g <= 180; g += 30) {
    schreibe(`${g}°`, e.zu(g, 0)[0], r.y + r.h + 15, 13, FARBE.grau, { h: CENTER });
  }
  // nur ausprobierte Winkel erscheinen: Die Kurve entsteht beim Drehen
  stroke(...FARBE.akzent);
  strokeWeight(3);
  for (let g = 0; g < 180; g++) {
    if (besucht[g] && besucht[g + 1]) {
      line(...e.zu(g, varianzAuf(d.a.C, g) / d.a.summe), ...e.zu(g + 1, varianzAuf(d.a.C, g + 1) / d.a.summe));
    }
  }
  if (besucht[Math.round(d.best)]) {
    const [x, y] = e.zu(d.best, d.a.anteil[0]);
    gestrichelt(true);
    stroke(...FARBE.text);
    strokeWeight(1.3);
    line(x, y, x, r.y + r.h);
    gestrichelt(false);
    marke(`Maximum bei ${Math.round(d.best)}°`, x, r.y + r.h - 18, FARBE.text, CENTER);
  }
  punkt(...e.zu(winkel, anteil), 15, FARBE.akzent);
  if (besucht.filter((b) => b).length < 8) {
    schreibe("Die Kurve entsteht beim Drehen der Achse.", r.x + r.w / 2, r.y + 26, 14, FARBE.grau, { h: CENTER });
  }
}

// =============================================================================
// Thema 3: Rechenweg
// =============================================================================
const P_RBILD = { x: 24, y: 84, w: 700, h: 640, titel: "" };
const P_RWAHL = { x: 24, y: 740, w: 700, h: 144, titel: "Sechs Schritte" };
const P_RTAB = { x: 740, y: 84, w: 836, h: 332, titel: "Tabelle" };
const P_RTEXT = { x: 740, y: 432, w: 836, h: 452, titel: "" };
const R_RECH = { x: 124, y: 132, w: 534, h: 534 };

function fertigBis(schritt) {
  return rechS > schritt ? 1 : rechS === schritt ? rechT : 0;
}

function zeichneRechnen() {
  zeichneRechenBild();
  panel(P_RWAHL);
  zeichneTabelle();
  zeichneRechenText();
}

function zeichneRechenBild() {
  const r = R_RECH;
  const e = ebene(r, [0, 100], [0, 100]);
  const { m, C, e: komp } = BSP;
  P_RBILD.titel = `Schritt ${rechS + 1}: ${RECHENSCHRITTE[rechS].name}`;
  panel(P_RBILD);
  feld(r);
  // Der Nullpunkt wandert beim Zentrieren in den Mittelwert
  const tz = weich(fertigBis(2));
  const o = [m[0] * tz, m[1] * tz];
  const roh = rechS === 0;
  for (let i = 0; i <= 5; i++) {
    const g = i * 20;
    const [x, y] = e.zu(g, g);
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(x, r.y, x, r.y + r.h);
    line(r.x, y, r.x + r.w, y);
    const wx = roh ? zahl(messwert(MERKMALE.strom, g), 2) : zahl(g - o[0], 0);
    const wy = roh ? zahl(messwert(MERKMALE.schwing, g), 0) : zahl(g - o[1], 0);
    schreibe(wx, x, r.y + r.h + 16, 13, FARBE.grau, { h: CENTER });
    schreibe(wy, r.x - 10, y, 13, FARBE.grau, { h: RIGHT });
  }
  const zusatz = rechS < 2 ? "" : " (Abstand zum Mittelwert)";
  schreibe(roh ? "Motorstrom I in A" : `Motorstrom x₁ in %${zusatz}`, r.x + r.w / 2, r.y + r.h + 42, 14, FARBE.text, { h: CENTER, fett: true });
  achsenText(roh ? "Schwingstärke v in mm/s" : `Schwingstärke x₂ in %${zusatz}`, r, 56);

  ausschnitt(r.x, r.y, r.w, r.h);
  if (rechS >= 2) {
    const [ox, oy] = e.zu(...o);
    stroke(...FARBE.text);
    strokeWeight(2);
    line(ox, r.y, ox, r.y + r.h);
    line(r.x, oy, r.x + r.w, oy);
  }
  const u = komp[0].v;
  if (rechS === 3) {
    zeichneProduktFlaechen(e, m);
  }
  if (rechS === 4) {
    zeichneEigenSuche(e, m, C, komp);
  }
  if (rechS === 5) {
    achseDurch(e, m, u, FARBE.akzent, 3);
  }
  BEISPIEL.forEach((p, i) => {
    const a = e.zu(...p);
    if (rechS === 5) {
      const z = BSP.z[i][0];
      const t = weich(begrenzen(rechT * 1.3, 0, 1));
      const f = [m[0] + u[0] * z, m[1] + u[1] * z];
      const q = e.zu(p[0] + (f[0] - p[0]) * t, p[1] + (f[1] - p[1]) * t);
      stroke(...FARBE.neutral);
      strokeWeight(2);
      line(...a, ...q);
      punkt(...a, 14, mische(FARBE.flaeche, FARBE.blau, 0.55));
      punkt(...q, 14, FARBE.akzent);
    } else {
      punkt(...a, 15, FARBE.blau);
    }
    // beim Projizieren weicht die Nummer auf die Seite des Originalpunkts aus
    const unten = rechS === 5 && BSP.z[i][1] * komp[1].v[1] < 0;
    schreibe(String(i + 1), a[0] + (unten ? 13 : -13), a[1] + (unten ? 14 : -14), 14, FARBE.text, { fett: true, h: CENTER });
  });
  if (rechS === 2) {
    const [mx, my] = e.zu(...m);
    punkt(mx, my, 15, FARBE.text);
    marke("Mittelwert = neuer Nullpunkt", mx + 12, my + 22, FARBE.text);
  }
  if (rechS === 5) {
    achsenMarke(e, m, u.map((v) => -v), "1. Hauptkomponente", FARBE.akzent);
  }
  ausschnittEnde();
}

// Produkt der beiden Abweichungen als Rechteck: rechts oben und links unten positiv
function zeichneProduktFlaechen(e, m) {
  const jetzt = Math.min(5, Math.floor(rechT * 6));
  const [ox, oy] = e.zu(...m);
  BEISPIEL.forEach((p, i) => {
    if (i > jetzt) {
      return;
    }
    const [x, y] = e.zu(...p);
    const produkt = (p[0] - m[0]) * (p[1] - m[1]);
    const aktiv = i === jetzt && rechT < 1;
    const f = produkt >= 0 ? FARBE.gruen : FARBE.akzent;
    stroke(...f);
    strokeWeight(aktiv ? 2.5 : 1);
    fill(...f, aktiv ? 90 : 34);
    rect(Math.min(x, ox), Math.min(y, oy), Math.abs(x - ox), Math.abs(y - oy));
    if (aktiv) {
      const w = p.map((v, j) => zahl(v - m[j], 0));
      marke(`${w[0]} · ${klammer(w[1])} = ${zahl(produkt, 0)}`, ox + (x <= ox ? -110 : 110), oy + (y <= oy ? 24 : -24), f, CENTER);
    }
  });
}

function klammer(s) {
  return s.startsWith("−") ? `(${s})` : s;
}

// w dreht sich, C·w wird mitgezeichnet: beim Eigenvektor zeigen beide gleich
function zeichneEigenSuche(e, m, C, komp) {
  const ziel = winkelVon(komp[0].v);
  const g = ziel * weich(begrenzen(rechT / 0.75, 0, 1));
  const w = richtung(g);
  const Cw = [skalar(C[0], w), skalar(C[1], w)];
  const L = 42;
  const mitte = e.zu(...m);
  const zu = (v, l) => e.zu(m[0] + v[0] * l, m[1] + v[1] * l);
  if (rechT < 0.78) {
    pfeil(...mitte, ...zu(Cw, L / komp[0].wert), FARBE.senf, 4, 15);
    pfeil(...mitte, ...zu(w, L * 0.6), FARBE.akzent, 5, 15);
    marke("w", ...zu(w, L * 0.6 + 5), FARBE.akzent, CENTER);
    marke("C·w", ...zu(Cw, L / komp[0].wert + 0.012), FARBE.senf, CENTER);
    return;
  }
  const t = weich(begrenzen((rechT - 0.78) / 0.2, 0, 1));
  achseDurch(e, m, komp[0].v, mische(FARBE.flaeche, FARBE.akzent, 0.45), 1.5, true);
  achseDurch(e, m, komp[1].v, mische(FARBE.flaeche, VIOLETT, 0.45), 1.5, true);
  // Pfeillänge = Standardabweichung in dieser Richtung
  pfeil(...mitte, ...zu(komp[0].v, Math.sqrt(komp[0].wert)), FARBE.akzent, 5, 16);
  pfeil(...mitte, ...zu(komp[1].v, Math.max(0.1, Math.sqrt(komp[1].wert) * t)), VIOLETT, 5, 12);
  achsenMarke(e, m, komp[0].v, "v₁", FARBE.akzent);
  if (t > 0.5) {
    achsenMarke(e, m, komp[1].v, "v₂", VIOLETT);
  }
}

function zeichneTabelle() {
  const p = P_RTAB;
  panel(p);
  const { m, z } = BSP;
  // [Überschrift, ab Schritt, Wert, Stellen, Mittelwert/Summe, Farbe]
  const spalten = [
    ["Nr.", 0, (q, i) => i + 1, 0, null, FARBE.grau],
    ["I in A", 0, (q) => messwert(MERKMALE.strom, q[0]), 2, null, FARBE.text],
    ["v in mm/s", 0, (q) => messwert(MERKMALE.schwing, q[1]), 1, null, FARBE.text],
    ["x₁ in %", 1, (q) => q[0], 0, m[0], FARBE.blau],
    ["x₂ in %", 1, (q) => q[1], 0, m[1], FARBE.blau],
    [`x₁ − ${m[0]}`, 2, (q) => q[0] - m[0], 0, null, FARBE.blau],
    [`x₂ − ${m[1]}`, 2, (q) => q[1] - m[1], 0, null, FARBE.blau],
    ["Produkt", 3, (q) => (q[0] - m[0]) * (q[1] - m[1]), 0, null, FARBE.gruen],
    ["z₁", 5, (q, i) => z[i][0], 1, null, FARBE.akzent],
  ];
  const breit = [50, 86, 104, 90, 90, 94, 94, 94, 94];
  const y0 = p.y + 58;
  const zeile = 32;
  if (rechS === 3 && rechT < 1) {
    noStroke();
    fill(...FARBE.gruenFlaeche);
    rect(p.x + 14, y0 + 8 + Math.min(5, Math.floor(rechT * 6)) * zeile + 8, p.w - 28, zeile, 6);
  }
  let x = p.x + 20;
  spalten.forEach(([titel, ab, wert, stellen, mw, farbe], s) => {
    const rechts = x + breit[s] - 14;
    x += breit[s];
    if (rechS < ab) {
      return;
    }
    schreibe(titel, rechts, y0, 14, farbe, { h: RIGHT, fett: rechS === ab });
    BEISPIEL.forEach((q, i) => {
      const da = rechS > ab || (ab === 3 ? rechT * 6 >= i + 0.5 : rechT * 6.5 >= i);
      if (da) {
        schreibe(zahl(wert(q, i), stellen), rechts, y0 + 32 + i * zeile, 15, farbe, { h: RIGHT, mono: true, fett: rechS === ab });
      }
    });
    if (mw !== null) {
      schreibe(zahl(mw, 0), rechts, y0 + 36 + 6 * zeile, 15, FARBE.text, { h: RIGHT, mono: true, fett: true });
    }
    if (ab === 3 && fertigBis(3) >= 1) {
      schreibe("1 800", rechts, y0 + 36 + 6 * zeile, 15, FARBE.text, { h: RIGHT, mono: true, fett: true });
    }
  });
  stroke(...FARBE.linie);
  strokeWeight(1);
  line(p.x + 20, y0 + 15, p.x + p.w - 20, y0 + 15);
  line(p.x + 20, y0 + 20 + 6 * zeile, p.x + p.w - 20, y0 + 20 + 6 * zeile);
  if (rechS >= 1) {
    schreibe(fertigBis(3) >= 1 ? "Mittelwert (x₁, x₂) und Summe (Produkt)" : "Mittelwert", p.x + 34, y0 + 36 + 6 * zeile, 13, FARBE.grau);
  }
}

function zeichneMatrix2(M, x, y, stellen, farbe) {
  const b = 84;
  const h = 32;
  stroke(...FARBE.text);
  strokeWeight(1.8);
  noFill();
  for (const [kx, r] of [[x, 1], [x + 2 * b, -1]]) {
    line(kx, y, kx + 8 * r, y);
    line(kx, y, kx, y + 2 * h);
    line(kx, y + 2 * h, kx + 8 * r, y + 2 * h);
  }
  M.forEach((z, i) => {
    z.forEach((v, j) => {
      schreibe(zahl(v, stellen), x + b * (j + 0.5), y + h * (i + 0.5), 17, i === j ? FARBE.text : farbe, { h: CENTER, mono: true, fett: true });
    });
  });
}

function zeichneRechenText() {
  const p = P_RTEXT;
  p.titel = ["Sechs Messungen am Förderband", "Beide Merkmale vergleichbar machen", "Nullpunkt in den Mittelwert legen", "Wie hängen die Merkmale zusammen?", "Richtungen mit der größten und kleinsten Streuung", "Aus zwei Zahlen wird eine"][rechS];
  panel(p);
  const x = p.x + 20;
  const b = p.w - 40;
  const absatz = (s, y) => schreibeAbsatz(s, x, y, b, 15.5, FARBE.text) + 10;
  const formel = (s, y, farbe) => schreibe(s, x + 10, y, 16, farbe || FARBE.text, { mono: true });
  const { C, e, m, z, anteil } = BSP;
  const [l1, l2] = e.map((q) => q.wert);
  const [v1, v2] = e.map((q) => q.v);
  let y = p.y + 50;
  if (rechS === 0) {
    y = absatz("Bei jeder Messung werden zwei Werte aufgeschrieben: der Motorstrom I und die Schwingstärke v am Lager. Im Bild ist jede Messung ein Punkt.", y);
    y = absatz("Die Punkte liegen ungefähr auf einer schrägen Linie. Die Frage der Hauptkomponentenanalyse: Reicht eine Zahl pro Messung, nämlich die Stelle auf dieser Linie?", y);
    absatz("Mit „Weiter“ wird gerechnet.", y);
  } else if (rechS === 1) {
    y = absatz("Ampere und mm/s kann man nicht direkt vergleichen. Darum wird jeder Wert in Prozent seines Messbereichs umgerechnet. Der Messbereich geht beim Strom bis 1,6 A und bei der Schwingstärke bis 10 mm/s.", y);
    formel("Messung 1:  x₁ = 0,32 A / 1,6 A · 100 % = 20 %", y + 14, FARBE.blau);
    formel("            x₂ = 2,0 mm/s / 10 mm/s · 100 % = 20 %", y + 42, FARBE.blau);
    absatz("Die Punkte bleiben im Bild an derselben Stelle, nur die Beschriftung der Achsen ändert sich. Was ohne Umrechnen passiert, zeigt das Thema „Einheiten“.", y + 74);
  } else if (rechS === 2) {
    y = absatz("Von jedem Wert wird der Mittelwert abgezogen. Im Bild wandert der Nullpunkt mitten in die Punktwolke. Die Abstände zwischen den Punkten ändern sich nicht.", y);
    formel("Mittelwert x₁ = (20 + 30 + 50 + 60 + 60 + 80) / 6 = 50", y + 14, FARBE.blau);
    formel("Mittelwert x₂ = (20 + 30 + 30 + 50 + 40 + 70) / 6 = 40", y + 42, FARBE.blau);
    formel("Messung 1:  20 − 50 = −30     20 − 40 = −20", y + 84, FARBE.blau);
  } else if (rechS === 3) {
    y = absatz("Für jede Messung werden die beiden Abweichungen malgenommen: Das ist die Fläche des Rechtecks. Viele grüne Flächen bedeuten: Steigt x₁, steigt auch x₂. Rote Flächen würden das Gegenteil anzeigen.", y);
    if (rechT >= 1) {
      formel("Kovarianz = 1 800 / (6 − 1) = 360", y + 12, FARBE.gruen);
      formel("Varianz x₁ = (900 + 400 + 0 + 100 + 100 + 900) / 5 = 480", y + 38);
      formel("Varianz x₂ = (400 + 100 + 100 + 100 + 0 + 900) / 5 = 320", y + 64);
      schreibe("C =", x + 10, y + 124, 18, FARBE.text, { mono: true, fett: true });
      zeichneMatrix2(C, x + 60, y + 92, 0, FARBE.gruen);
      schreibeAbsatz("Schwarz: Streuung jedes Merkmals für sich. Grün: gemeinsame Streuung der beiden Merkmale. Ohne Zusammenhang stünde dort 0.", x + 260, y + 96, 510, 15, FARBE.grau);
      schreibe("Geteilt wird durch n − 1, weil es eine Stichprobe ist.", x + 10, y + 188, 13.5, FARBE.grau);
    } else {
      let summe = 0;
      const n = Math.min(6, Math.floor(rechT * 6 + 0.5));
      for (let i = 0; i < n; i++) {
        summe += (BEISPIEL[i][0] - m[0]) * (BEISPIEL[i][1] - m[1]);
      }
      formel(`Summe der Produkte bisher: ${tausender(summe)}`, y + 14, FARBE.gruen);
    }
  } else if (rechS === 4) {
    y = absatz("Der Pfeil w dreht sich, der orange Pfeil ist C·w. Meistens zeigen sie in verschiedene Richtungen. Bei einem Eigenvektor zeigen beide in dieselbe Richtung: Die Matrix ändert nur die Länge. Das sind die Hauptkomponenten.", y);
    if (rechT >= 0.78) {
      formel("λ = (480 + 320)/2 ± √( ((480 − 320)/2)² + 360² ) = 400 ± 368,8", y + 12);
      formel(`λ₁ = ${zahl(l1, 1)}   v₁ = (${zahl(v1[0], 2)} | ${zahl(v1[1], 2)})`, y + 46, FARBE.akzent);
      formel(`λ₂ =  ${zahl(l2, 1)}   v₂ = (${zahl(v2[0], 2)} | ${zahl(v2[1], 2)})`, y + 72, VIOLETT);
      schreibe(`Der Eigenwert λ ist die Varianz in dieser Richtung. λ₁ + λ₂ = 800, genau wie 480 + 320.`, x + 10, y + 106, 15, FARBE.grau);
      zeichneBalken(x + 10, y + 128, b - 20, 30, [
        [anteil[0], FARBE.akzent, "1. Hauptkomponente"],
        [anteil[1], VIOLETT, "2."],
      ]);
      formel(`Anteil = ${zahl(l1, 1)} / 800 = ${prozent(anteil[0], 1)}`, y + 182, FARBE.akzent);
    }
  } else {
    y = absatz("Jeder Punkt wandert senkrecht auf die 1. Hauptkomponente. Seine Stelle auf dieser Achse ist die neue Zahl z₁. Dazu nimmt man die Abweichungen mit v₁ mal.", y);
    formel(`z₁ = ${zahl(v1[0], 2)} · (x₁ − 50) + ${zahl(v1[1], 2)} · (x₂ − 40)`, y + 12, FARBE.akzent);
    formel(`Messung 1:  ${zahl(v1[0], 2)} · (−30) + ${zahl(v1[1], 2)} · (−20) ≈ ${zahl(z[0][0], 1)}`, y + 40, FARBE.akzent);
    y = absatz(`Statt zwei Zahlen pro Messung speichert man jetzt eine und behält ${prozent(anteil[0], 1)} der Streuung. Die grauen Strecken gehen verloren.`, y + 68);
    absatz("z₁ hat keine eigene Einheit mehr. Man kann es hier als „Belastung des Antriebs“ lesen: Strom und Schwingstärke steigen gemeinsam.", y);
  }
}

// =============================================================================
// Thema 4: Einheiten
// =============================================================================
const P_EBILD = { x: 24, y: 84, w: 740, h: 800, titel: "Dieselben 120 Messungen" };
const P_EWAHL = { x: 780, y: 84, w: 796, h: 254, titel: "In welcher Einheit wird gerechnet?" };
const P_ETAB = { x: 780, y: 354, w: 796, h: 334, titel: "Welches Merkmal bestimmt die 1. Hauptkomponente?" };
const P_EMERK = { x: 780, y: 704, w: 796, h: 180, titel: "Merksatz" };

function zeichneEinheiten() {
  const ein = EINHEITEN[einheit];
  const f = einheitFaktor();
  const P = MOTOR_ROH.map((p) => [p[0] * f[0], p[1] * f[1]]);
  const a = pca(P);
  const halb = 1.12 * Math.max(...P.map((p) => Math.max(Math.abs(p[0] - a.m[0]), Math.abs(p[1] - a.m[1]))));
  const r = R_WOLKE;
  const e = ebene(r, [a.m[0] - halb, a.m[0] + halb], [a.m[1] - halb, a.m[1] + halb]);
  panel(P_EBILD);
  feld(r);
  const tx = teilstriche(...e.bx, 5);
  const ty = teilstriche(...e.by, 5);
  for (const v of tx.liste) {
    const x = e.zu(v, 0)[0];
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(x, r.y, x, r.y + r.h);
    schreibe(zahl(v, tx.stellen), x, r.y + r.h + 16, 13, FARBE.grau, { h: CENTER });
  }
  for (const v of ty.liste) {
    const y = e.zu(0, v)[1];
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(r.x, y, r.x + r.w, y);
    schreibe(zahl(v, ty.stellen), r.x - 10, y, 13, FARBE.grau, { h: RIGHT });
  }
  schreibe(ein.x, r.x + r.w / 2, r.y + r.h + 42, 14, FARBE.text, { h: CENTER, fett: true });
  achsenText(ein.y, r, 58);
  const u = a.e[0].v;
  const [mx, my] = e.zu(...a.m);
  ausschnitt(r.x, r.y, r.w, r.h);
  stroke(...FARBE.akzent);
  strokeWeight(3);
  line(mx - u[0] * 900, my + u[1] * 900, mx + u[0] * 900, my - u[1] * 900);
  noStroke();
  fill(...FARBE.blau);
  for (const p of P) {
    circle(...e.zu(...p), 9);
  }
  punkt(mx, my, 15, FARBE.text);
  ausschnittEnde();
  schreibe("Der Bildausschnitt passt sich an. 1 Einheit ist waagrecht und senkrecht gleich lang.", r.x, 858, 13, FARBE.grau);

  panel(P_EWAHL);
  schreibeAbsatz(ein.text, 798, 190, 760, 15.5, FARBE.text);
  schreibe(`Richtung der 1. Hauptkomponente: ${zahl(winkelVon(u), winkelVon(u) < 1 ? 2 : 0)}°`, 798, 304, 17, FARBE.akzent, { fett: true });

  panel(P_ETAB);
  schreibe("Anteil an der Richtung (Quadrate der Einträge von v₁, zusammen 100 %)", 798, 406, 13.5, FARBE.grau);
  EINHEITEN.forEach((q, i) => {
    const y = 432 + i * 60;
    if (i === einheit) {
      noStroke();
      fill(...FARBE.flaeche2);
      rect(790, y - 6, 776, 52, 8);
    }
    schreibe(q.name, 804, y + 20, 15, FARBE.text, { fett: i === einheit });
    zeichneBalken(960, y + 5, 596, 30, [
      [q.gewicht[0], FARBE.blau, "Motorstrom"],
      [q.gewicht[1], FARBE.senf, "Schwingstärke"],
    ]);
  });

  panel(P_EMERK);
  schreibeAbsatz("Erst skalieren, dann Hauptkomponenten berechnen. Die Hauptkomponentenanalyse sucht nur nach großen Zahlenunterschieden. Sie weiß nicht, dass 1 000 mA dasselbe ist wie 1 A. Das Gleiche gilt für k-Means und kNN, weil auch dort Abstände gerechnet werden.", 798, 754, 760, 15.5, FARBE.text);
}

// =============================================================================
// Thema 5: drei Merkmale
// =============================================================================
const P_D3 = { x: 24, y: 84, w: 780, h: 640, titel: "180 Messungen mit drei Merkmalen" };
const P_DWAHL = { x: 24, y: 740, w: 780, h: 144, titel: "Wie viele Zahlen pro Messung bleiben übrig?" };
const P_DKARTE = { x: 820, y: 84, w: 756, h: 480, titel: "" };
const P_DANTEIL = { x: 820, y: 580, w: 756, h: 304, titel: "Wie viel Streuung steckt in welcher Hauptkomponente?" };

function zustandFarbe(i) {
  return [FARBE.blau, FARBE.gruen, FARBE.akzent][i];
}

function kompFarbe(j) {
  return [FARBE.akzent, VIOLETT, FARBE.neutral][j];
}

function zeichneDrei() {
  zeichneDreiRaum();
  zeichneDreiKarte();
  zeichneDreiAnteile();
  panel(P_DWAHL);
  const text = {
    3: "Jede Messung besteht aus drei Zahlen: Strom, Schwingstärke und Temperatur.",
    2: "Die Punkte fallen auf die Ebene der ersten beiden Hauptkomponenten. Alle drei Zustände bleiben gut getrennt.",
    1: "Alles auf einer Linie: „Mit Werkstück“ und „Lagerschaden“ liegen übereinander. Eine Zahl ist hier zu wenig.",
  }[behalten];
  schreibeAbsatz(text, 42, 836, 744, 15, FARBE.text);
}

function dreiKamera() {
  const r = { x: P_D3.x + 20, y: P_D3.y + 12, w: P_D3.w - 40, h: P_D3.h - 130 };
  const k = kamera(r, 1.14, 0.95, 0, dreiDrehung, 0.42);
  // Prozent des Messbereichs → Bildpunkte
  return (p) => k.zu(p[0] / 50 - 1, p[1] / 50 - 1, p[2] / 50 - 1);
}

function zeichneDreiRaum() {
  panel(P_D3);
  const zu = dreiKamera();
  ausschnitt(P_D3.x + 2, P_D3.y + KOPF_H + 1, P_D3.w - 4, P_D3.h - KOPF_H - 4);
  // Bodengitter und die drei Merkmalsachsen ab derselben Ecke
  for (let i = 0; i <= 5; i++) {
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(...zu([i * 20, 0, 0]), ...zu([i * 20, 100, 0]));
    line(...zu([0, i * 20, 0]), ...zu([100, i * 20, 0]));
  }
  DREI.M.forEach((mk, j) => {
    const ende = [0, 0, 0];
    ende[j] = 108;
    pfeil(...zu([0, 0, 0]), ...zu(ende), FARBE.text, 2, 10);
  });

  const { m, e, z } = DREI.a;
  const ort = (w) => m.map((v, j) => v + e.reduce((s, q, i) => s + q.v[j] * w[i], 0));
  // Ebene der ersten beiden Hauptkomponenten, solange die dritte wegfällt
  const sicht = (1 - rest[2]) * rest[1];
  if (sicht > 0.02) {
    const c = drawingContext;
    c.save();
    c.fillStyle = rgb(FARBE.senf, 0.16 * sicht);
    c.strokeStyle = rgb(FARBE.senf, 0.8 * sicht);
    c.lineWidth = 1.5;
    c.beginPath();
    [[-56, -44], [56, -44], [56, 44], [-56, 44]].forEach(([a, b], i) => {
      const q = zu(ort([a, b, 0]));
      if (i === 0) {
        c.moveTo(...q);
      } else {
        c.lineTo(...q);
      }
    });
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }
  const punkte = z.map((w, i) => ({ i, a: zu(DREI.P[i]), q: zu(ort([w[0], w[1] * rest[1], w[2] * rest[2]])) }));
  if (rest[1] < 1 || rest[2] < 1) {
    stroke(...FARBE.neutral, 120);
    strokeWeight(1);
    for (const p of punkte) {
      line(...p.a, ...p.q);
    }
    for (let j = 0; j < 2; j++) {
      if (j === 0 || rest[1] > 0.02) {
        const l = (j === 0 ? 56 : 44) * (j === 0 ? 1 : rest[1]);
        const w = [0, 0, 0];
        w[j] = l;
        pfeil(...zu(m), ...zu(ort(w)), kompFarbe(j), 3.5, 13);
        marke(`${j + 1}. Hauptkomponente`, ...zu(ort(w.map((v) => v * 1.1))), kompFarbe(j), CENTER);
      }
    }
  }
  for (const p of punkte) {
    stroke(...FARBE.flaeche);
    strokeWeight(1);
    fill(...zustandFarbe(DREI.art[p.i]));
    circle(...p.q, 10);
  }
  // Achsennamen stecken fest im Raum am Ende der Achsen
  DREI.M.forEach((mk, j) => {
    const ende = [0, 0, 0];
    ende[j] = j === 2 ? 116 : 114;
    marke(mk.name, ...zu(ende), FARBE.text, CENTER);
  });
  ausschnittEnde();
  let lx = P_D3.x + 24;
  ZUSTAENDE.forEach((q, i) => {
    punkt(lx, 704, 12, zustandFarbe(i));
    schreibe(q.name, lx + 12, 704, 14, FARBE.text);
    lx += 140;
  });
  schreibe("Die Farben kennt das Verfahren nicht.", lx + 10, 704, 13, FARBE.grau);
  if (innen(P_D3, mausX(), mausY())) {
    cursor("grab");
  }
}

function zeichneDreiKarte() {
  const p = P_DKARTE;
  const { z } = DREI.a;
  p.titel = { 3: "Drei Merkmale passen nicht in ein flaches Bild: nur paarweise", 2: "Die Ebene flach hingelegt: eine Karte aller Messungen", 1: "Nur noch eine Linie" }[behalten];
  panel(p);
  if (behalten === 3) {
    [[0, 1], [0, 2], [1, 2]].forEach(([a, b], n) => {
      const r = { x: p.x + 44 + n * 240, y: p.y + 84, w: 194, h: 194 };
      feld(r);
      const e = ebene(r, [0, 100], [0, 100]);
      DREI.P.forEach((q, i) => {
        noStroke();
        fill(...zustandFarbe(DREI.art[i]));
        circle(...e.zu(q[a], q[b]), 6);
      });
      schreibe(DREI.M[a].name, r.x + r.w / 2, r.y + r.h + 18, 13.5, FARBE.text, { h: CENTER, fett: true });
      achsenText(DREI.M[b].name, r, 16);
    });
    schreibeAbsatz("Bei drei Merkmalen gibt es 3 Bilder, bei 10 Merkmalen schon 45. Die Hauptkomponentenanalyse sucht die eine Ansicht, in der die Punkte am weitesten auseinanderliegen.", p.x + 24, p.y + 340, p.w - 48, 15, FARBE.text);
    return;
  }
  const r = { x: p.x + 58, y: p.y + 52, w: 670, h: 372 };
  const bereich = 76;
  if (behalten === 2) {
    const e = ebene(r, [-bereich, bereich], [(-bereich * r.h) / r.w, (bereich * r.h) / r.w]);
    feld(r);
    stroke(...FARBE.linie);
    strokeWeight(1.5);
    line(...e.zu(-bereich, 0), ...e.zu(bereich, 0));
    line(...e.zu(0, e.by[0]), ...e.zu(0, e.by[1]));
    z.forEach((w, i) => {
      punkt(...e.zu(w[0], w[1]), 11, zustandFarbe(DREI.art[i]));
    });
    ZUSTAENDE.forEach((q, i) => {
      const g = z.filter((_, k) => DREI.art[k] === i);
      const mitte = mittelwerte(g);
      const oben = Math.max(...g.map((w) => w[1]));
      const [x, y] = e.zu(mitte[0], oben);
      marke(q.name, x, Math.max(r.y + 14, y - 18), zustandFarbe(i), CENTER);
    });
    achsenText("2. Hauptkomponente z₂", r, 22);
  } else {
    kugelStapel({ x: r.x, y: r.y + 60, w: r.w, h: r.h - 60 }, z.map((w) => w[0]), bereich, (i) => zustandFarbe(DREI.art[i]), 2.4);
    stroke(...FARBE.akzent);
    strokeWeight(3);
    line(r.x, r.y + r.h + 1, r.x + r.w, r.y + r.h + 1);
  }
  schreibe("1. Hauptkomponente z₁", r.x + r.w / 2, r.y + r.h + 26, 14, FARBE.akzent, { h: CENTER, fett: true });
}

function zeichneDreiAnteile() {
  const p = P_DANTEIL;
  panel(p);
  const { anteil } = DREI.a;
  let summe = 0;
  anteil.forEach((a, j) => {
    const y = p.y + 54 + j * 44;
    const da = j < behalten;
    summe += da ? a : 0;
    schreibe(`${j + 1}. Hauptkomponente`, p.x + 20, y + 14, 15, da ? FARBE.text : FARBE.blass, { fett: da });
    noStroke();
    fill(...FARBE.flaeche2);
    rect(p.x + 190, y, 450, 28, 5);
    fill(...(da ? kompFarbe(j) : mische(FARBE.flaeche, FARBE.neutral, 0.45)));
    rect(p.x + 190, y, Math.max(3, 450 * a), 28, 5);
    schreibe(prozent(a, 1), p.x + 654, y + 14, 16, da ? FARBE.text : FARBE.blass, { mono: true, fett: da });
  });
  schreibe(`Übrig: ${prozent(summe, 1)} der Streuung`, p.x + 20, p.y + 206, 18, FARBE.akzent, { fett: true });
  const n = DREI.P.length;
  schreibe(`Zahlen in der Tabelle: ${n} · ${behalten} = ${n * behalten}${behalten < 3 ? ` statt ${n * 3}` : ""}`, p.x + 380, p.y + 206, 16, FARBE.text, { fett: true });
  schreibeAbsatz("Bei drei Merkmalen spart das wenig. Bei Bildern oder Schwingungsspektren mit Hunderten Merkmalen bleiben oft nur wenige Hauptkomponenten übrig, wenn viele Merkmale zusammenhängen.", p.x + 20, p.y + 236, p.w - 40, 14, FARBE.grau);
}

// =============================================================================
// Thema 6: Fehler erkennen
// =============================================================================
const P_FBILD = { x: 24, y: 84, w: 740, h: 800, titel: "Normale Messungen und eine neue Messung" };
const P_FURTEIL = { x: 780, y: 84, w: 796, h: 252, titel: "" };
const P_FVERLAUF = { x: 780, y: 352, w: 796, h: 290, titel: "Abstand zur Hauptachse im Lauf der Zeit" };
const P_FSTEUER = { x: 780, y: 658, w: 796, h: 226, titel: "Einstellen" };
const R_FVER = { x: 844, y: 402, w: 706, h: 186 };

function neueMessung() {
  return handPunkt || VERLAUF[Math.floor(fehlerK)];
}

function zeichneFehler() {
  const { m, e: komp } = NORMALDATEN.a;
  const e = wolkenEbene();
  const r = R_WOLKE;
  const p = neueMessung();
  const d = achsenAbstand(p);
  const alarm = d > grenze;
  panel(P_FBILD);
  zeichneAchsen(r, NORMALDATEN.x, NORMALDATEN.y);
  ausschnitt(r.x, r.y, r.w, r.h);
  // Band um die Hauptachse: innerhalb der Grenze gilt eine Messung als normal
  const [u, v] = komp.map((q) => q.v);
  const b = grenze * Math.sqrt(komp[1].wert);
  const c = drawingContext;
  c.save();
  c.fillStyle = rgb(FARBE.gruen, 0.14);
  c.beginPath();
  [[-200, -b], [200, -b], [200, b], [-200, b]].forEach(([s, t], i) => {
    const q = e.zu(m[0] + u[0] * s + v[0] * t, m[1] + u[1] * s + v[1] * t);
    if (i === 0) {
      c.moveTo(...q);
    } else {
      c.lineTo(...q);
    }
  });
  c.fill();
  c.restore();
  // üblicher Bereich jedes einzelnen Merkmals
  const [x0, y0] = e.zu(NORMAL_BEREICH[0][0], NORMAL_BEREICH[1][1]);
  const [x1, y1] = e.zu(NORMAL_BEREICH[0][1], NORMAL_BEREICH[1][0]);
  noFill();
  stroke(...FARBE.neutral);
  strokeWeight(1.6);
  gestrichelt(true);
  rect(x0, y0, x1 - x0, y1 - y0);
  gestrichelt(false);
  achseDurch(e, m, u, FARBE.akzent, 3);
  noStroke();
  fill(...FARBE.blau, 150);
  for (const q of NORMALDATEN.P) {
    circle(...e.zu(...q), 8);
  }
  if (!handPunkt) {
    const k = Math.floor(fehlerK);
    for (let i = Math.max(0, k - 8); i < k; i++) {
      noStroke();
      fill(...FARBE.senf, 60 + 14 * (i - k + 8));
      circle(...e.zu(...VERLAUF[i]), 11);
    }
  }
  const s = skalar(u, [p[0] - m[0], p[1] - m[1]]);
  const farbe = alarm ? FARBE.akzent : FARBE.gruen;
  stroke(...farbe);
  strokeWeight(3);
  line(...e.zu(...p), ...e.zu(m[0] + u[0] * s, m[1] + u[1] * s));
  punkt(...e.zu(...p), 20, FARBE.senf);
  ausschnittEnde();
  if (innen(r, mausX(), mausY())) {
    cursor("grab");
  }
  const ly = 858;
  punkt(108, ly, 11, FARBE.blau);
  schreibe("normal (gelernt)", 120, ly, 13, FARBE.grau);
  punkt(248, ly, 14, FARBE.senf);
  schreibe("neue Messung", 262, ly, 13, FARBE.grau);
  noStroke();
  fill(...mische(FARBE.flaeche, FARBE.gruen, 0.25));
  rect(370, ly - 7, 22, 14, 3);
  schreibe("innerhalb der Grenze", 400, ly, 13, FARBE.grau);
  noFill();
  stroke(...FARBE.neutral);
  gestrichelt(true);
  rect(546, ly - 7, 22, 14);
  gestrichelt(false);
  schreibe("Bereich einzeln betrachtet", 576, ly, 13, FARBE.grau);

  zeichneUrteil(p, d, alarm);
  zeichneVerlauf(d);
  zeichneFehlerSteuerung();
}

function zeichneUrteil(p, d, alarm) {
  const q = P_FURTEIL;
  q.titel = handPunkt ? "Prüfung deiner Messung" : `Prüfung von Messung ${Math.floor(fehlerK) + 1} von ${VERLAUF.length}`;
  panel(q);
  const zeilen = [NORMALDATEN.x, NORMALDATEN.y].map((mk, j) => {
    const ok = einzelnNormal(p, j);
    const ber = NORMAL_BEREICH[j].map((v) => zahl(messwert(mk, v), mk.stellen));
    return [mk.name + " allein", `${zahl(messwert(mk, p[j]), mk.stellen)} ${mk.einheit}`, `üblich ${ber[0]} bis ${ber[1]}`, ok];
  });
  zeilen.push(["Abstand zur Hauptachse", `${zahl(d, 1)} σ`, `Grenze ${zahl(grenze, 1)} σ`, !alarm]);
  zeilen.forEach(([name, wert, soll, ok], i) => {
    const y = q.y + 64 + i * 38;
    const f = ok ? FARBE.gruen : FARBE.akzent;
    schreibe(name, q.x + 20, y, 16, FARBE.text, { fett: i === 2 });
    schreibe(wert, q.x + 340, y, 17, FARBE.text, { mono: true, fett: true, h: RIGHT });
    schreibe(soll, q.x + 364, y, 14.5, FARBE.grau);
    schreibe(`${haken(ok)} ${ok ? "unauffällig" : "auffällig"}`, q.x + 610, y, 16, f, { fett: true });
  });
  const einzeln = zeilen[0][3] && zeilen[1][3];
  let text = "Alles normal: Strom und Schwingstärke passen zusammen.";
  if (alarm && einzeln) {
    text = "Jeder Wert für sich ist in Ordnung, aber die Kombination passt nicht: zu viel oder zu wenig Schwingung für diesen Strom.";
  } else if (alarm) {
    text = "Jetzt ist auch ein einzelner Wert außerhalb. Der Abstand zur Hauptachse zeigt den Fehler ebenfalls an.";
  } else if (!einzeln) {
    text = "Die Kombination passt, aber ein Wert liegt außerhalb des bisher gemessenen Bereichs, z. B. bei ungewohnt hoher Last.";
  }
  schreibeAbsatz(text, q.x + 20, q.y + 184, q.w - 40, 15.5, alarm ? FARBE.akzent : FARBE.text);
}

// erste Messung, bei der ein Verfahren Alarm gibt (−1: gar nicht)
function ersterAlarm(pruefung) {
  return VERLAUF.findIndex(pruefung);
}

function zeichneVerlauf(d) {
  panel(P_FVERLAUF);
  const r = R_FVER;
  const oben = 9;
  const e = ebene(r, [0, VERLAUF.length + 1], [0, oben]);
  feld(r);
  for (let v = 0; v <= oben; v += 3) {
    const y = e.zu(0, v)[1];
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(r.x, y, r.x + r.w, y);
    schreibe(`${v} σ`, r.x - 8, y, 13, FARBE.grau, { h: RIGHT });
  }
  for (let i = 10; i <= 60; i += 10) {
    schreibe(String(i), e.zu(i, 0)[0], r.y + r.h + 14, 13, FARBE.grau, { h: CENTER });
  }
  schreibe("Nummer der Messung", r.x + r.w, r.y + r.h + 34, 13, FARBE.grau, { h: RIGHT });
  const k = Math.floor(fehlerK);
  const werte = VERLAUF.map(achsenAbstand);
  const stelle = (i) => e.zu(i + 1, Math.min(oben, werte[i]));
  linienzug(werte.slice(0, k + 1).map((_, i) => stelle(i)), FARBE.neutral, 1.5, 1);
  for (let i = 0; i <= k; i++) {
    noStroke();
    fill(...(werte[i] > grenze ? FARBE.akzent : FARBE.gruen));
    circle(...stelle(i), 8);
  }
  const gy = e.zu(0, grenze)[1];
  stroke(...FARBE.akzent);
  strokeWeight(2);
  gestrichelt(true);
  line(r.x, gy, r.x + r.w, gy);
  gestrichelt(false);
  if (handPunkt) {
    const y = e.zu(0, Math.min(oben, d))[1];
    marke(`deine Messung: ${zahl(d, 1)} σ`, r.x + r.w - 8, Math.max(r.y + 12, y), FARBE.senf, RIGHT);
  }
}

function zeichneFehlerSteuerung() {
  const p = P_FSTEUER;
  panel(p);
  schreibe(`${zahl(grenze, 1)} σ`, 1236, 725, 17, FARBE.akzent, { mono: true, fett: true });
  const falsch = NORMALDATEN.P.filter((q) => achsenAbstand(q) > grenze).length;
  const pcaAlarm = ersterAlarm((q) => achsenAbstand(q) > grenze) + 1;
  const einzelAlarm = ersterAlarm((q) => !einzelnNormal(q, 0) || !einzelnNormal(q, 1)) + 1;
  schreibe(`Fehlalarme bei den ${NORMALDATEN.P.length} normalen Messungen: ${falsch}`, 798, 762, 15.5, falsch > 0 ? FARBE.akzent : FARBE.gruen, { fett: true });
  let text = "Ab Messung 21 nutzt sich das Lager langsam ab: Die Schwingstärke steigt stärker, als es zum Strom passt. Kleine Grenze: früher Alarm, aber mehr Fehlalarme. Große Grenze: weniger Fehlalarme, aber später Alarm. σ ist die Streuung quer zur Hauptachse.";
  if (!handPunkt && fehlerK >= VERLAUF.length - 1) {
    const a = pcaAlarm > 0 ? `Der Abstand zur Hauptachse meldet sich zum ersten Mal bei Messung ${pcaAlarm}` : "Der Abstand zur Hauptachse meldet sich gar nicht";
    text = `${a}, ein einzelner Messwert verlässt seinen üblichen Bereich erst bei Messung ${einzelAlarm}. ${pcaAlarm > 0 && pcaAlarm < 21 ? "Achtung: Vor Messung 21 war noch gar kein Schaden da, das war ein Fehlalarm. " : ""}Verschiebe die Grenze und vergleiche.`;
    if (pcaAlarm === 0 || pcaAlarm >= einzelAlarm) {
      text = text.replace("erst bei", "bei");
    }
  }
  schreibeAbsatz(text, 798, 786, 760, 15, FARBE.text);
}

const THEMA_ZEICHNEN = {
  kreis: zeichneKreis,
  achse: zeichneAchse,
  rechnen: zeichneRechnen,
  einheiten: zeichneEinheiten,
  drei: zeichneDrei,
  fehler: zeichneFehler,
};

// =============================================================================
// Maus und Tastatur
// =============================================================================
function mousePressed(ev) {
  if (ev && ev.target && cnv && ev.target !== cnv.elt) {
    return;
  }
  const mx = mausX();
  const my = mausY();
  if (thema === "kreis") {
    const i = kreisFelder().findIndex((r) => innen(r, mx, my));
    if (i >= 0) {
      kreisZu(i);
    }
  } else if (thema === "achse") {
    zieht = innen(R_WOLKE, mx, my) ? "achse" : innen(R_KURVE, mx, my) ? "kurve" : null;
  } else if (thema === "drei") {
    zieht = innen(P_D3, mx, my) ? "dreh" : null;
  } else if (thema === "fehler") {
    zieht = innen(R_WOLKE, mx, my) ? "messung" : null;
  }
  ziehen();
}

function mouseDragged() {
  if (zieht === "dreh") {
    dreiDrehung += ((mouseX - pmouseX) / S) * 0.008;
    return false;
  }
  ziehen();
  return zieht ? false : undefined;
}

function mouseReleased() {
  zieht = null;
}

function ziehen() {
  if (zieht === "achse") {
    const m = DATEN[datensatz].a.m;
    const p = wolkenEbene().von(mausX(), mausY());
    if (Math.hypot(p[0] - m[0], p[1] - m[1]) > 3) {
      achseVonHand(winkelVon([p[0] - m[0], p[1] - m[1]]));
    }
  } else if (zieht === "kurve") {
    achseVonHand(begrenzen(ebene(R_KURVE, [0, 180], [0, 1]).von(mausX(), mausY())[0], 0, 180));
  } else if (zieht === "messung") {
    laeuft = false;
    handPunkt = wolkenEbene().von(mausX(), mausY()).map((v) => begrenzen(v, 1, 99));
  }
}

function keyPressed() {
  if (!tastaturFrei()) {
    return;
  }
  if (key === " ") {
    laufUmschalten();
    return false;
  }
  if (key === "r" || key === "R") {
    vonVorne();
  } else if (keyCode === 39 || key === "ArrowRight") {
    einzelSchritt();
    return false;
  }
}
