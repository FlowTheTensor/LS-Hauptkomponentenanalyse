// =============================================================================
//  mathe.js – Messdaten und Hauptkomponentenanalyse (ohne p5)
// =============================================================================
//  Gerechnet wird mit Prozent des Messbereichs: 0 % = min, 100 % = max.
//  So sind Ampere, mm/s und °C vergleichbar. Alle Werte sind simuliert.
// =============================================================================

const MERKMALE = {
  strom: { name: "Motorstrom", kurz: "I", einheit: "A", min: 0, max: 1.6, stellen: 2 },
  schwing: { name: "Schwingstärke", kurz: "v", einheit: "mm/s", min: 0, max: 10, stellen: 1 },
  temp: { name: "Lagertemperatur", kurz: "T", einheit: "°C", min: 20, max: 80, stellen: 0 },
  druck: { name: "Betriebsdruck", kurz: "p", einheit: "bar", min: 3, max: 7, stellen: 1 },
  zeit: { name: "Ausfahrzeit", kurz: "t", einheit: "ms", min: 200, max: 700, stellen: 0 },
  feuchte: { name: "Luftfeuchte", kurz: "φ", einheit: "%", min: 0, max: 100, stellen: 0 },
};

// Prozent des Messbereichs → Messwert mit Einheit
function messwert(m, prozentWert) {
  return m.min + ((m.max - m.min) * prozentWert) / 100;
}

// -----------------------------------------------------------------------------
// Statistik
// -----------------------------------------------------------------------------
function mittelwerte(P) {
  return P[0].map((_, j) => P.reduce((s, p) => s + p[j], 0) / P.length);
}

// Kovarianzmatrix, geteilt durch n − 1 (Stichprobe)
function kovarianz(P) {
  const m = mittelwerte(P);
  return m.map((_, i) => m.map((__, j) => P.reduce((s, p) => s + (p[i] - m[i]) * (p[j] - m[j]), 0) / (P.length - 1)));
}

// Eigenwerte und Eigenvektoren einer symmetrischen Matrix (Jacobi-Drehungen),
// größter Eigenwert zuerst, Vektoren mit Länge 1 und positiver Summe
function eigenSymmetrisch(M) {
  const n = M.length;
  const A = M.map((z) => z.slice());
  const V = M.map((_, i) => M.map((__, j) => (i === j ? 1 : 0)));
  for (let runde = 0; runde < 60; runde++) {
    let p = 0;
    let q = 1;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (Math.abs(A[i][j]) > Math.abs(A[p][q])) {
          p = i;
          q = j;
        }
      }
    }
    if (Math.abs(A[p][q]) < 1e-12) {
      break;
    }
    const w = 0.5 * Math.atan2(2 * A[p][q], A[q][q] - A[p][p]);
    const c = Math.cos(w);
    const s = Math.sin(w);
    for (let k = 0; k < n; k++) {
      [A[k][p], A[k][q]] = [c * A[k][p] - s * A[k][q], s * A[k][p] + c * A[k][q]];
    }
    for (let k = 0; k < n; k++) {
      [A[p][k], A[q][k]] = [c * A[p][k] - s * A[q][k], s * A[p][k] + c * A[q][k]];
      [V[k][p], V[k][q]] = [c * V[k][p] - s * V[k][q], s * V[k][p] + c * V[k][q]];
    }
  }
  return M.map((_, i) => i)
    .sort((a, b) => A[b][b] - A[a][a])
    .map((i) => {
      const v = V.map((z) => z[i]);
      const vz = v.reduce((a, b) => a + b, 0) < 0 ? -1 : 1;
      return { wert: A[i][i], v: v.map((x) => x * vz) };
    });
}

// komplette Hauptkomponentenanalyse
function pca(P) {
  const m = mittelwerte(P);
  const C = kovarianz(P);
  const e = eigenSymmetrisch(C);
  const summe = e.reduce((s, x) => s + x.wert, 0);
  return { m, C, e, summe, anteil: e.map((x) => x.wert / summe), z: P.map((p) => e.map((x) => skalar(x.v, p.map((v, j) => v - m[j])))) };
}

function skalar(a, b) {
  return a.reduce((s, v, i) => s + v * b[i], 0);
}

// Varianz der Punkte auf einer Achse mit diesem Winkel (Grad)
function varianzAuf(C, grad) {
  const u = richtung(grad);
  return u[0] * u[0] * C[0][0] + 2 * u[0] * u[1] * C[0][1] + u[1] * u[1] * C[1][1];
}

function richtung(grad) {
  return [Math.cos((grad * Math.PI) / 180), Math.sin((grad * Math.PI) / 180)];
}

function winkelVon(v) {
  return ((Math.atan2(v[1], v[0]) * 180) / Math.PI + 180) % 180;
}

// -----------------------------------------------------------------------------
// Messdaten (fester Startwert: bei jedem Start gleich)
// -----------------------------------------------------------------------------
function wolke(startwert, n, mitte, lang, rauschen) {
  const rnd = zufallsGenerator(startwert);
  const P = [];
  for (let i = 0; i < n; i++) {
    const t = gaussZahl(rnd);
    P.push(mitte.map((m, j) => begrenzen(m + lang[j] * t + rauschen * gaussZahl(rnd), 2, 98)));
  }
  return P;
}

const DATEN = {
  motor: {
    name: "Förderband: Motorstrom und Schwingstärke",
    x: MERKMALE.strom,
    y: MERKMALE.schwing,
    P: wolke(20261, 120, [48, 40], [16, 10], 4),
    text: "Mehr Last auf dem Band: Der Strom steigt und der Motor schwingt stärker. Beide Merkmale erzählen fast dasselbe, darum reicht eine Achse.",
  },
  pneumatik: {
    name: "Pneumatikzylinder: Druck und Ausfahrzeit",
    x: MERKMALE.druck,
    y: MERKMALE.zeit,
    P: wolke(20262, 120, [54, 46], [-9.5, 15.5], 4),
    text: "Weniger Druck, längere Ausfahrzeit: Der Zusammenhang läuft andersherum, die beste Achse fällt nach rechts ab.",
  },
  feuchte: {
    name: "Ohne Zusammenhang: Motorstrom und Luftfeuchte",
    x: MERKMALE.strom,
    y: MERKMALE.feuchte,
    P: wolke(20263, 120, [50, 50], [0, 0], 13),
    text: "Die Wolke ist fast rund. Keine Achse ist viel besser als die anderen: Hier kann man kein Merkmal einsparen.",
  },
};
for (const k of Object.keys(DATEN)) {
  DATEN[k].a = pca(DATEN[k].P);
  DATEN[k].best = winkelVon(DATEN[k].a.e[0].v);
}

// Rechenbeispiel mit runden Zahlen (Prozent des Messbereichs)
const BEISPIEL = [
  [20, 20],
  [30, 30],
  [50, 30],
  [60, 50],
  [60, 40],
  [80, 70],
];
const BSP = pca(BEISPIEL);

// Einheiten: Faktoren, mit denen die Messwerte (A, mm/s) malgenommen werden
const MOTOR_ROH = DATEN.motor.P.map((p) => [messwert(MERKMALE.strom, p[0]), messwert(MERKMALE.schwing, p[1])]);
const ROH_STREUUNG = kovarianz(MOTOR_ROH).map((z, i) => Math.sqrt(z[i]));
const EINHEITEN = [
  { id: "roh", name: "A und mm/s", f: [1, 1], x: "Motorstrom in A", y: "Schwingstärke in mm/s", text: "Die Zahlen der Schwingstärke sind größer (bis 10) als die des Stroms (bis 1,6). Darum bestimmt die Schwingstärke die Achse fast allein." },
  { id: "milli", name: "mA und mm/s", f: [1000, 1], x: "Motorstrom in mA", y: "Schwingstärke in mm/s", text: "Nur die Einheit ist anders, gemessen wurde dasselbe. Jetzt hat der Strom die größeren Zahlen und bestimmt die Achse allein. Die Schwingstärke geht unter." },
  { id: "prozent", name: "% vom Messbereich", f: [100 / 1.6, 10], x: "Motorstrom in %", y: "Schwingstärke in %", text: "Beide Merkmale laufen von 0 bis 100 %. Beide zählen mit, und die Einheit spielt keine Rolle mehr. So rechnen die anderen Themen." },
  { id: "z", name: "z-Werte", f: ROH_STREUUNG.map((s) => 1 / s), x: "Motorstrom als z-Wert", y: "Schwingstärke als z-Wert", text: "Jedes Merkmal wird durch seine Standardabweichung geteilt. Das ist in der Praxis üblich (StandardScaler). Bei genau zwei Merkmalen liegt die Achse dann immer bei 45° oder 135°." },
];
for (const e of EINHEITEN) {
  e.a = pca(MOTOR_ROH.map((p) => [p[0] * e.f[0], p[1] * e.f[1]]));
  e.gewicht = e.a.e[0].v.map((v) => v * v); // Summe ist 1
}

// Drei Merkmale, drei Betriebszustände (PCA kennt die Zustände nicht)
const ZUSTAENDE = [
  { name: "Leerlauf", mitte: [15, 13, 18], n: 60 },
  { name: "Mit Werkstück", mitte: [72, 34, 52], n: 60 },
  { name: "Lagerschaden", mitte: [34, 66, 60], n: 60 },
];
const DREI = { M: [MERKMALE.strom, MERKMALE.schwing, MERKMALE.temp], P: [], art: [] };
ZUSTAENDE.forEach((z, i) => {
  const P = wolke(777 + i, z.n, z.mitte, [0, 0, 0], 4.5);
  DREI.P.push(...P);
  DREI.art.push(...P.map(() => i));
});
DREI.a = pca(DREI.P);

// Lagerschaden, der langsam entsteht: 60 Messungen nacheinander
const NORMALDATEN = DATEN.motor;
const VERLAUF = (() => {
  const rnd = zufallsGenerator(4711);
  const P = [];
  for (let i = 0; i < 60; i++) {
    const t = begrenzen(gaussZahl(rnd), -1.4, 1.4);
    const schaden = Math.max(0, i - 19) * 0.95;
    P.push([48 + 16 * t + 2.5 * gaussZahl(rnd), 40 + 10 * t + 2.5 * gaussZahl(rnd) + schaden]);
  }
  return P;
})();
const NORMAL_BEREICH = [0, 1].map((j) => [Math.min(...NORMALDATEN.P.map((p) => p[j])), Math.max(...NORMALDATEN.P.map((p) => p[j]))]);

// Abstand zur Hauptachse in Standardabweichungen der 2. Hauptkomponente
function achsenAbstand(p) {
  const { m, e } = NORMALDATEN.a;
  return Math.abs(skalar(e[1].v, [p[0] - m[0], p[1] - m[1]])) / Math.sqrt(e[1].wert);
}

function einzelnNormal(p, j) {
  return p[j] >= NORMAL_BEREICH[j][0] && p[j] <= NORMAL_BEREICH[j][1];
}
