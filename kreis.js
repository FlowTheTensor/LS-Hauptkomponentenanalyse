// =============================================================================
//  kreis.js – Thema 1: von der Ellipse zum Kreis
// =============================================================================
//  Fünf Schritte: Daten → Verschieben → Eigenvektoren → Drehen → Skalieren.
//  Alles passiert im selben Koordinatensystem mit festem Maßstab, damit man
//  jede Bewegung wirklich sieht. Die Form der Ellipse ist per Regler wählbar.
// =============================================================================

const KREIS_SCHRITTE = [
  { name: "Daten", dauer: 1 },
  { name: "Verschieben", dauer: 2.5 },
  { name: "Eigenvektoren", dauer: 7 },
  { name: "Drehen", dauer: 3.5 },
  { name: "Skalieren", dauer: 5 },
];

// Kreisförmige Punktwolke mit Mittelwert 0 und Varianz genau 1 in jeder Richtung.
// Daraus entsteht die Ellipse; ihre Eigenwerte sind dadurch genau a² und b².
const KREIS_PUNKTE = (() => {
  const rnd = zufallsGenerator(20271);
  const roh = [];
  while (roh.length < 150) {
    const p = [gaussZahl(rnd), gaussZahl(rnd)];
    if (Math.hypot(...p) < 2.2) {
      roh.push(p);
    }
  }
  const a = pca(roh);
  return a.z.map((z) => z.map((v, j) => v / Math.sqrt(a.e[j].wert)));
})();
// ein Punkt, dessen Weg mitgerechnet wird
const KREIS_P = KREIS_PUNKTE.reduce((b, p, i) => (Math.hypot(p[0] - 1.3, p[1] - 1.2) < Math.hypot(KREIS_PUNKTE[b][0] - 1.3, KREIS_PUNKTE[b][1] - 1.2) ? i : b), 0);
const KREIS_MITTE = [4.6, 4.2];

let kreisS = 0;
let kreisT = 1;
let kreisEinzeln = true;
let kreisPause = 0;
let ellipse = { winkel: 40, lang: 1.9, breit: 0.6 };

const P_KBILD = { x: 24, y: 84, w: 740, h: 800, titel: "" };
const P_KFOLGE = { x: 780, y: 84, w: 796, h: 196, titel: "Der Weg von der Ellipse zum Kreis" };
const P_KACHSEN = { x: 780, y: 296, w: 796, h: 176, titel: "Eigenvektor und Eigenwert je Achse" };
const P_KRECH = { x: 780, y: 488, w: 796, h: 262, titel: "" };
const P_KEIN = { x: 780, y: 766, w: 796, h: 118, titel: "Form der Ellipse einstellen" };
const R_KREIS = { x: 54, y: 132, w: 680, h: 680 };
const KREIS_BEREICH = [-5.5, 9.5];

function kreisFelder() {
  return KREIS_SCHRITTE.map((s, i) => ({ x: 796 + i * 155, y: 126, w: 144, h: 142 }));
}

// ---- Ablauf ------------------------------------------------------------------
function kreisVonVorne() {
  kreisS = 0;
  kreisT = 1;
  kreisEinzeln = true;
  kreisPause = 0;
}

function kreisZu(i) {
  kreisS = i;
  kreisT = i === 0 ? 1 : 0;
  kreisEinzeln = true;
  laeuft = true;
}

function kreisFertig() {
  return kreisS === KREIS_SCHRITTE.length - 1 && kreisT >= 1;
}

function kreisLogik(dt) {
  if (kreisT < 1) {
    kreisT = Math.min(1, kreisT + dt / KREIS_SCHRITTE[kreisS].dauer);
    kreisPause = 0;
  } else if (kreisEinzeln || kreisFertig()) {
    laeuft = false;
  } else {
    kreisPause += dt;
    if (kreisPause > 3) {
      kreisS++;
      kreisT = 0;
    }
  }
}

// ---- Abbildung ---------------------------------------------------------------
// Lage der Wolke bei Schritt s und Fortschritt t: Mitte, Winkel, Länge, Breite
function kreisLage(s, t) {
  const teil = (k) => (s > k ? 1 : s === k ? t : 0);
  const weg = 1 - weich(teil(1));
  const g = 1 - weich(teil(3));
  // erst Achse 1, dann Achse 2
  const s1 = weich(begrenzen(teil(4) / 0.45, 0, 1));
  const s2 = weich(begrenzen((teil(4) - 0.5) / 0.45, 0, 1));
  return {
    m: KREIS_MITTE.map((v) => v * weg),
    winkel: ellipse.winkel * g,
    a: Math.pow(ellipse.lang, 1 - s1),
    b: Math.pow(ellipse.breit, 1 - s2),
  };
}

function kreisOrt(l, q) {
  const [c, s] = richtung(l.winkel);
  return [l.m[0] + c * l.a * q[0] - s * l.b * q[1], l.m[1] + s * l.a * q[0] + c * l.b * q[1]];
}

// Umriss: 2 Standardabweichungen in jeder Richtung
function kreisUmriss(l) {
  const liste = [];
  for (let i = 0; i < 72; i++) {
    const w = (i / 72) * 2 * Math.PI;
    liste.push(kreisOrt(l, [2 * Math.cos(w), 2 * Math.sin(w)]));
  }
  return liste;
}

function kreisKovarianz(l) {
  const [c, s] = richtung(l.winkel);
  const A = l.a * l.a;
  const B = l.b * l.b;
  return [
    [c * c * A + s * s * B, c * s * (A - B)],
    [c * s * (A - B), s * s * A + c * c * B],
  ];
}

// ---- Zeichnen ----------------------------------------------------------------
function zeichneKreis() {
  const l = kreisLage(kreisS, kreisT);
  zeichneKreisBild(l);
  zeichneKreisFolge();
  zeichneKreisAchsen();
  zeichneKreisRechnung(l);
  panel(P_KEIN);
  const werte = [`${zahl(ellipse.winkel, 0)}°`, zahl(ellipse.lang, 1), zahl(ellipse.breit, 1)];
  ["Winkel", "Länge", "Breite"].forEach((s, i) => {
    schreibe(s, 798 + i * 194, 818, 14, FARBE.grau);
    schreibe(werte[i], 966 + i * 194, 818, 15, [FARBE.text, FARBE.akzent, VIOLETT][i], { mono: true, fett: true, h: RIGHT });
  });
}

function zeichneKreisBild(l) {
  P_KBILD.titel = `Schritt ${kreisS + 1}: ${KREIS_SCHRITTE[kreisS].name}`;
  panel(P_KBILD);
  const r = R_KREIS;
  const e = ebene(r, KREIS_BEREICH, KREIS_BEREICH);
  feld(r);
  ausschnitt(r.x, r.y, r.w, r.h);
  for (let v = -5; v <= 9; v++) {
    stroke(...FARBE.linie);
    strokeWeight(1);
    line(...e.zu(v, -9), ...e.zu(v, 12));
    line(...e.zu(-9, v), ...e.zu(12, v));
  }
  // Achsenkreuz bleibt stehen, bewegt werden nur die Punkte
  pfeil(...e.zu(-5.3, 0), ...e.zu(9.3, 0), FARBE.text, 2, 13);
  pfeil(...e.zu(0, -5.3), ...e.zu(0, 9.3), FARBE.text, 2, 13);
  for (const v of [-4, -2, 2, 4, 6, 8]) {
    schreibe(zahl(v, 0), e.zu(v, 0)[0], e.zu(0, 0)[1] + 15, 12.5, FARBE.grau, { h: CENTER });
    schreibe(zahl(v, 0), e.zu(0, 0)[0] - 9, e.zu(0, v)[1], 12.5, FARBE.grau, { h: RIGHT });
  }
  const gedreht = kreisS > 3 || (kreisS === 3 && kreisT >= 1);
  const namen = gedreht ? ["z₁", "z₂"] : ["x₁", "x₂"];
  schreibe(namen[0], e.zu(9.1, 0)[0], e.zu(0, 0)[1] - 18, 17, FARBE.text, { h: CENTER, fett: true });
  schreibe(namen[1], e.zu(0, 0)[0] + 22, e.zu(0, 9.0)[1], 17, FARBE.text, { h: CENTER, fett: true });

  // Umriss der Ausgangslage als Vergleich
  if (kreisS > 0) {
    linienzug(kreisUmriss(kreisLage(kreisS - 1, 1)).map((p) => e.zu(...p)), FARBE.neutral, 1.6, 0.7, true);
  }
  const umriss = kreisUmriss(l).map((p) => e.zu(...p));
  const c = drawingContext;
  c.save();
  c.fillStyle = rgb(FARBE.blau, 0.1);
  c.beginPath();
  umriss.forEach((p, i) => (i === 0 ? c.moveTo(...p) : c.lineTo(...p)));
  c.fill();
  c.restore();
  linienzug(umriss, FARBE.blau, 2.6, 1, true);
  const mitte = e.zu(...l.m);

  // Schritt 3: Punkte auf eine Achse loten, die Breite dort ergibt den Eigenwert
  const phase = kreisS === 2 ? (kreisT < 0.48 ? 0 : kreisT < 0.96 ? 1 : 2) : -1;
  if (phase === 0 || phase === 1) {
    const t = weich(begrenzen(((kreisT - phase * 0.48) / 0.48) * 1.8, 0, 1));
    const f = phase === 0 ? FARBE.akzent : VIOLETT;
    const rand = [0, 0];
    rand[phase] = 12;
    linienzug([rand.map((v) => -v), rand].map((q) => e.zu(...kreisOrt({ ...l, a: 1, b: 1 }, q))), f, 1.5, 0.6);
    for (const q of KREIS_PUNKTE) {
      const ziel = q.slice();
      ziel[1 - phase] *= 1 - t;
      const p = e.zu(...kreisOrt(l, q));
      const z = e.zu(...kreisOrt(l, ziel));
      stroke(...FARBE.neutral, 110);
      strokeWeight(1);
      line(...p, ...z);
      noStroke();
      fill(...f);
      circle(...z, 6);
    }
  }
  noStroke();
  fill(...FARBE.blau, phase === 0 || phase === 1 ? 90 : 220);
  for (const q of KREIS_PUNKTE) {
    circle(...e.zu(...kreisOrt(l, q)), 8);
  }

  // Eigenvektoren mit der Länge √λ, sobald sie bekannt sind
  const bekannt = [kreisS > 2 || (kreisS === 2 && kreisT > 0.25), kreisS > 2 || (kreisS === 2 && kreisT > 0.73)];
  [[1, 0], [0, 1]].forEach((q, j) => {
    if (!bekannt[j]) {
      return;
    }
    const f = j === 0 ? FARBE.akzent : VIOLETT;
    const ende = e.zu(...kreisOrt(l, q));
    pfeil(...mitte, ...ende, f, 5, 14);
    const lang = Math.hypot(ende[0] - mitte[0], ende[1] - mitte[1]) || 1;
    // Schild außerhalb des Umrisses
    const spitze = e.zu(...kreisOrt(l, [q[0] * 2, q[1] * 2]));
    const text = kreisS === 4 && kreisT >= (j === 0 ? 0.45 : 0.95) ? "Breite 1" : `√λ${j === 0 ? "₁" : "₂"} = ${zahl(j === 0 ? l.a : l.b, 2)}`;
    marke(text, spitze[0] + ((ende[0] - mitte[0]) / lang) * 46, spitze[1] + ((ende[1] - mitte[1]) / lang) * 22, f, CENTER);
  });
  if (kreisS < 2) {
    punkt(...mitte, 15, FARBE.text);
    marke("Mittelwert", mitte[0] + 14, mitte[1] + 24, FARBE.text);
  }
  const p = e.zu(...kreisOrt(l, KREIS_PUNKTE[KREIS_P]));
  punkt(...p, 15, FARBE.senf);
  marke("P", p[0] + 12, p[1] - 14, FARBE.senf);
  ausschnittEnde();
  stroke(...FARBE.blau);
  strokeWeight(2.6);
  line(60, 846, 84, 846);
  schreibe("Umriss: 2 Standardabweichungen", 92, 846, 13, FARBE.grau);
  stroke(...FARBE.neutral);
  strokeWeight(1.6);
  line(330, 846, 354, 846);
  schreibe("vorheriger Schritt", 362, 846, 13, FARBE.grau);
  punkt(504, 846, 12, FARBE.senf);
  schreibe("P: dieser Punkt wird mitgerechnet", 516, 846, 13, FARBE.grau);
}

// fünf kleine Bilder, anklickbar
function zeichneKreisFolge() {
  panel(P_KFOLGE);
  kreisFelder().forEach((r, i) => {
    const aktiv = i === kreisS;
    const b = { x: r.x + 17, y: r.y + 4, w: 110, h: 110 };
    if (aktiv) {
      noStroke();
      fill(...FARBE.akzentFlaeche);
      rect(r.x, r.y - 2, r.w, r.h, 8);
    }
    const e = ebene(b, KREIS_BEREICH, KREIS_BEREICH);
    const l = kreisLage(i, 1);
    stroke(...FARBE.grau);
    strokeWeight(1.2);
    line(...e.zu(-5, 0), ...e.zu(9, 0));
    line(...e.zu(0, -5), ...e.zu(0, 9));
    ausschnitt(b.x, b.y, b.w, b.h);
    linienzug(kreisUmriss(l).map((p) => e.zu(...p)), FARBE.blau, 2.2, 1, true);
    if (i >= 2) {
      [[2, 0], [0, 2]].forEach((q, j) => {
        linienzug([l.m, kreisOrt(l, q)].map((p) => e.zu(...p)), j === 0 ? FARBE.akzent : VIOLETT, 2.4, 1);
      });
    }
    ausschnittEnde();
    schreibe(`${i + 1} · ${KREIS_SCHRITTE[i].name}`, r.x + r.w / 2, r.y + 127, 13.5, aktiv ? FARBE.akzent : FARBE.text, { h: CENTER, fett: aktiv });
    if (innen(r, mausX(), mausY())) {
      cursor(HAND);
    }
  });
}

function zeichneKreisAchsen() {
  const p = P_KACHSEN;
  panel(p);
  const w = ellipse.winkel;
  const wert = [ellipse.lang, ellipse.breit];
  [richtung(w), richtung(w + 90)].forEach((v, j) => {
    const x = p.x + 20 + j * 394;
    const f = j === 0 ? FARBE.akzent : VIOLETT;
    const i = j === 0 ? "₁" : "₂";
    const da = kreisS > 2 || (kreisS === 2 && kreisT > (j === 0 ? 0.25 : 0.73));
    schreibe(j === 0 ? "Achse 1: lange Richtung" : "Achse 2: kurze Richtung", x, p.y + 56, 15, da ? f : FARBE.blass, { fett: true });
    if (!da) {
      schreibe("wird in Schritt 3 bestimmt", x, p.y + 86, 14, FARBE.blass);
      return;
    }
    schreibe(`Eigenvektor v${i} = (${zahl(v[0], 2)} | ${zahl(v[1], 2)})`, x, p.y + 84, 15, FARBE.text, { mono: true });
    schreibe(`Eigenwert   λ${i} = ${zahl(wert[j] * wert[j], 2)}`, x, p.y + 110, 15, FARBE.text, { mono: true });
    schreibe(`Breite     √λ${i} = ${zahl(wert[j], 2)}`, x, p.y + 136, 15, f, { mono: true, fett: true });
  });
  schreibe("Eigenvektor: Richtung der Achse · Eigenwert: Varianz in dieser Richtung", p.x + 20, p.y + 161, 13, FARBE.grau);
}

function zeichneKreisRechnung(l) {
  const p = P_KRECH;
  p.titel = ["Eine schräge, längliche Punktwolke", "Mittelwert abziehen", "Pro Achse Richtung und Breite bestimmen", "Auf das Achsenkreuz drehen", "Jede Achse durch ihre Breite teilen"][kreisS];
  panel(p);
  const x = p.x + 20;
  const [v1, v2] = [richtung(ellipse.winkel), richtung(ellipse.winkel + 90)];
  const q = KREIS_PUNKTE[KREIS_P];
  const ort = (s) => kreisOrt(kreisLage(s, 1), q);
  const z2 = (v) => zahl(v, 2);
  const kl = (v) => klammer(z2(v));
  const d = ort(1);
  const z = ort(3);
  const ziel = ort(4);
  const start = ort(0);
  const ganz = kreisT >= 1;
  const texte = [
    "Die Daten liegen irgendwo im Koordinatensystem und streuen in einer Richtung stark, in der anderen wenig. x₁ und x₂ hängen zusammen: Ist x₁ groß, ist meist auch x₂ groß.",
    "Die ganze Wolke rutscht in den Nullpunkt. Ihre Form ändert sich dabei nicht.",
    "Alle Punkte werden senkrecht auf eine Achse gelotet. Wie weit sie dort streuen, sagt der Eigenwert. Der Pfeil zeigt in Richtung des Eigenvektors und ist √λ lang.",
    `Die Wolke wird um ${zahl(Math.abs(ellipse.winkel), 0)}° zurückgedreht. Aus x₁ und x₂ werden die Hauptkomponenten z₁ und z₂. Sie hängen nicht mehr zusammen: Die Werte neben der Diagonale von C werden 0.`,
    "Achse 1 wird gestaucht, Achse 2 gestreckt. Danach ist die Streuung in jeder Richtung 1: Aus der Ellipse ist ein Kreis geworden. Das nennt man Whitening.",
  ];
  if (kreisS === 0 && Math.abs(ellipse.winkel) < 1) {
    texte[0] = "Die Daten streuen in einer Richtung stark, in der anderen wenig. Die Ellipse liegt gerade: x₁ und x₂ hängen hier nicht zusammen.";
  } else if (kreisS === 0 && ellipse.winkel < 0) {
    texte[0] = texte[0].replace("meist auch x₂ groß", "x₂ meist klein");
  }
  schreibeAbsatz(texte[kreisS], x, p.y + 46, p.w - 40, 15, FARBE.text);
  const y = p.y + 126;
  const formel = (s, i, f) => schreibe(s, x, y + i * 26, 15, f || FARBE.text, { mono: true });
  if (kreisS === 0) {
    formel(`P = (${z2(start[0])} | ${z2(start[1])})`, 0, FARBE.senf);
    formel(`Mittelwert m = (${z2(KREIS_MITTE[0])} | ${z2(KREIS_MITTE[1])})`, 1);
  } else if (kreisS === 1) {
    formel(`P: x₁ = ${z2(start[0])} − ${z2(KREIS_MITTE[0])} = ${z2(d[0])}`, 0, FARBE.senf);
    formel(`   x₂ = ${z2(start[1])} − ${z2(KREIS_MITTE[1])} = ${z2(d[1])}`, 1, FARBE.senf);
  } else if (kreisS === 2) {
    formel("Eigenvektor heißt: C·v = λ·v", 0);
    const C = kreisKovarianz(l);
    if (kreisT > 0.25) {
      formel(`C·v₁ = (${z2(skalar(C[0], v1))} | ${z2(skalar(C[1], v1))}) = ${z2(ellipse.lang ** 2)}·v₁`, 1, FARBE.akzent);
    }
    if (kreisT > 0.73) {
      formel(`C·v₂ = (${z2(skalar(C[0], v2))} | ${z2(skalar(C[1], v2))}) = ${z2(ellipse.breit ** 2)}·v₂`, 2, VIOLETT);
    }
  } else if (kreisS === 3) {
    formel(`z₁ = ${kl(v1[0])}·${kl(d[0])} + ${kl(v1[1])}·${kl(d[1])} = ${z2(z[0])}`, 0, FARBE.akzent);
    formel(`z₂ = ${kl(v2[0])}·${kl(d[0])} + ${kl(v2[1])}·${kl(d[1])} = ${z2(z[1])}`, 1, VIOLETT);
    schreibeAbsatz(`Zum Verkleinern der Daten hört man hier auf und lässt z₂ weg: ${prozent(ellipse.lang ** 2 / (ellipse.lang ** 2 + ellipse.breit ** 2), 0)} der Streuung bleiben.`, x, y + 48, 480, 14, FARBE.grau);
  } else {
    formel(`P: z₁ / √λ₁ = ${z2(z[0])} / ${z2(ellipse.lang)} = ${z2(ziel[0])}`, 0, FARBE.akzent);
    formel(`   z₂ / √λ₂ = ${z2(z[1])} / ${z2(ellipse.breit)} = ${z2(ziel[1])}`, 1, VIOLETT);
    schreibeAbsatz("Nützlich vor k-Means oder kNN: Kein Merkmal zählt mehr als das andere.", x, y + 48, 480, 14, FARBE.grau);
  }
  schreibe("Kovarianzmatrix", p.x + 608, y - 6, 13, FARBE.grau);
  schreibe("C =", p.x + 554, y + 46, 16, FARBE.text, { mono: true, fett: true });
  zeichneMatrix2(kreisKovarianz(l), p.x + 604, y + 12, 2, FARBE.gruen);
  const fertig = { 3: "unkorreliert ✓", 4: "Kreis ✓" }[kreisS];
  if (fertig && ganz) {
    schreibe(fertig, p.x + 688, y + 96, 15, FARBE.gruen, { fett: true, h: CENTER });
  }
}
