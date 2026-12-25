// =============================================================================
//  themen.js – die sechs Themen in der roten Leiste
// =============================================================================
const LEISTEN_TITEL = "Thema";

const SZENARIEN = {
  kreis: {
    name: "Ellipse zum Kreis",
    untertitel: "Verschieben, Eigenvektoren bestimmen, drehen, skalieren: Was die Hauptkomponentenanalyse mit den Daten macht",
  },
  achse: {
    name: "Achse drehen",
    untertitel: "Aus zwei Merkmalen wird eins: Auf welcher Achse bleibt am meisten Streuung übrig?",
  },
  rechnen: {
    name: "Rechenweg",
    untertitel: "Sechs Messungen von Hand: zentrieren, Kovarianzmatrix, Eigenvektoren, projizieren",
  },
  einheiten: {
    name: "Einheiten",
    untertitel: "Dieselben Messungen in Ampere oder Milliampere: Warum man vorher skalieren muss",
  },
  drei: {
    name: "Drei Merkmale",
    untertitel: "Strom, Schwingstärke und Temperatur auf zwei Hauptkomponenten verkleinern",
  },
  fehler: {
    name: "Fehler erkennen",
    untertitel: "Ein Lagerschaden fällt am Abstand zur Hauptachse auf, bevor ein einzelner Messwert zu hoch ist",
  },
};

let SZ = SZENARIEN.kreis;
