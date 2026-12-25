# Hauptkomponentenanalyse (PCA) · aus vielen Merkmalen werden wenige

Motorstrom und Schwingstärke steigen meistens gemeinsam. Braucht man dann beide Zahlen? Die Hauptkomponentenanalyse (Principal Component Analysis, PCA) sucht die Richtung, in der die Messwerte am weitesten streuen, und fasst zusammenhängende Merkmale zu wenigen neuen Zahlen zusammen. Sie braucht keine Labels und gehört zum **unüberwachten Lernen**, wie k-Means.

Erstellt für den Unterricht an der Jakob-Preh-Schule ([bsnes.de](https://www.bsnes.de)) im Fach Konzepte der KI (KoKI).

**Live-Version:** [Hier direkt anschauen](https://flowthetensor.github.io/LS-Hauptkomponentenanalyse/)

---

## Die sechs Themen

| Thema | Was man macht | Kernaussage |
|---|---|---|
| **1 · Ellipse zum Kreis** | eine schräge, längliche Punktwolke verschieben, drehen und skalieren; Form per Regler | Eigenvektoren geben die Achsen an, Eigenwerte die Streuung darauf |
| **2 · Achse drehen** | eine Achse durch die Punktwolke drehen, bis möglichst viel Streuung übrig bleibt | diese Achse ist die 1. Hauptkomponente |
| **3 · Rechenweg** | sechs Messungen mit runden Zahlen Schritt für Schritt nachrechnen | zentrieren, Kovarianzmatrix, Eigenvektoren, projizieren |
| **4 · Einheiten** | dieselben Messungen in A, mA, Prozent und z-Werten | erst skalieren, dann rechnen |
| **5 · Drei Merkmale** | eine 3D-Wolke auf zwei oder eine Hauptkomponente verkleinern | zwei reichen hier, eine ist zu wenig |
| **6 · Fehler erkennen** | einen Lagerschaden verfolgen, Grenze einstellen, Messung selbst verschieben | die Kombination ist auffällig, bevor ein einzelner Wert es ist |

## Von der Ellipse zum Kreis

| Schritt | Was passiert | Kovarianzmatrix |
|---|---|---|
| 1 · Daten | schräge Ellipse irgendwo im Koordinatensystem | alle Einträge ungleich 0 |
| 2 · Verschieben | Mittelwert abziehen | unverändert |
| 3 · Eigenvektoren | je Achse Richtung v und Varianz λ bestimmen | C·v = λ·v |
| 4 · Drehen | mit den Eigenvektoren malnehmen: z₁ und z₂ | λ₁ und λ₂ auf der Diagonale, sonst 0 |
| 5 · Skalieren | jede Achse durch √λ teilen | Einheitsmatrix |

Die Hauptkomponentenanalyse selbst endet nach dem Drehen: Zum Verkleinern lässt man dort z₂ weg. Das Skalieren zum Kreis heißt **Whitening** und ist ein zusätzlicher Schritt.

## Rechenweg

| Schritt | Rechnung | Ergebnis im Beispiel |
|---|---|---|
| Umrechnen | Messwert in Prozent des Messbereichs | Messung 1: 20 % und 20 % |
| Zentrieren | Mittelwert abziehen | Mittelwerte 50 und 40 |
| Kovarianzmatrix | Produkte der Abweichungen, Summe durch n − 1 | C = [[480, 360], [360, 320]] |
| Eigenwerte | 400 ± √(80² + 360²) | λ₁ = 768,8 und λ₂ = 31,2 |
| Anteil | λ₁ / (λ₁ + λ₂) | 96,1 % |
| Projizieren | z₁ = 0,78 · (x₁ − 50) + 0,63 · (x₂ − 40) | Messung 1: z₁ = −35,9 |

## Bedienung

| Aktion | Wirkung |
|---|---|
| **Leertaste** | abspielen / anhalten |
| **R** | von vorne |
| **→** | ein Schritt weiter |
| Ziehen | Achse drehen, 3D-Wolke drehen, neue Messung verschieben |
| Mond / Sonne | dunkles oder helles Farbschema, gilt für alle Lernsituationen |

## Ideen für den Unterricht

- **Wettbewerb:** Wer findet die beste Achse nur mit Augenmaß? Erst schätzen, dann drehen.
- **Nachrechnen:** Tabelle im Rechenweg mit Papier und Taschenrechner füllen, danach mit „Weiter“ vergleichen.
- **Einheiten:** Vor dem Umschalten auf Milliampere vorhersagen, wohin die Achse kippt.
- **Eine Zahl zu wenig:** Welche zwei Zustände fallen bei einer Hauptkomponente zusammen, und warum?
- **Fehlalarm oder zu spät:** Welche Grenze ist für ein Förderband sinnvoll? Was kostet ein Fehlalarm, was ein Ausfall?
- **Anschluss an k-Means:** Bei vielen Merkmalen erst mit der Hauptkomponentenanalyse verkleinern, dann Gruppen suchen.
- **Anschluss an die Optimierungsverfahren:** Auch bei der Hesse-Matrix kommen Eigenwerte vor. Dort zeigen sie Krümmungen, hier Streuungen.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html`, `style.css` | Seite und Gestaltung im Corporate Design der Schule |
| `basis.js` | gemeinsame Grundlage der KI-Lernsituationen |
| `themen.js` | die sechs Themen |
| `mathe.js` | Messdaten, Kovarianz, Eigenvektoren, ohne p5 |
| `bausteine.js` | Texte, Pfeile, Achsen, 3D-Kamera |
| `kreis.js` | Thema 1, von der Ellipse zum Kreis |
| `ui.js`, `sketch.js` | Bedienelemente, Ablauf, Zeichnen, Erklärtexte |

Eigene Messdaten: Eintrag in `DATEN` in `mathe.js` mit Merkmalen `x`, `y`, den Punkten `P` (in Prozent des Messbereichs) und einem Erklärtext.

## Lokal starten

Ordner in VS Code öffnen und `index.html` mit Live Server starten. p5.js liegt bei; ohne Internet werden Systemschriften verwendet.

## Technische Hinweise

- Alle Messwerte sind simuliert und bei jedem Start gleich.
- Gerechnet wird in Prozent des Messbereichs, außer im Thema „Einheiten“. In Python ist die Skalierung auf z-Werte üblich (`StandardScaler`, danach `PCA` aus scikit-learn).
- Die Hauptkomponentenanalyse findet nur gerade Richtungen. Gebogene Zusammenhänge erkennt sie nicht.
- Der Abstand zur Hauptachse wird in Standardabweichungen quer zur Achse gemessen (σ).

## Lizenz

[![CC BY 4.0](https://img.shields.io/badge/Lizenz-CC%20BY%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by/4.0/deed.de)

**Hauptkomponentenanalyse (PCA)** von **Christoph Rothaug, Jakob-Preh-Schule Bad Neustadt**, steht unter der Lizenz [Creative Commons Namensnennung 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/deed.de). Der vollständige Lizenztext steht in der Datei [`LICENSE`](LICENSE).

Du darfst das Material (Quellcode, Texte, Aufgaben und Grafiken) kopieren, weitergeben und verändern, auch kommerziell. Dafür musst du

- den Urheber nennen: *Christoph Rothaug, Jakob-Preh-Schule Bad Neustadt*,
- auf die Lizenz verlinken: <https://creativecommons.org/licenses/by/4.0/deed.de>,
- angeben, ob du etwas verändert hast.

Vorschlag für die Namensnennung: *„Hauptkomponentenanalyse (PCA)“ von Christoph Rothaug, Jakob-Preh-Schule Bad Neustadt, CC BY 4.0, https://github.com/FlowTheTensor/LS-Hauptkomponentenanalyse*

**Ausgenommen** von dieser Lizenz sind:

| Bestandteil | Rechte |
|---|---|
| `libraries/p5.min.js` | [p5.js](https://p5js.org), GNU LGPL 2.1 |
| `assets/logo-jps.png`, `assets/logo-jps-hell.png` | Logo der Jakob-Preh-Schule – alle Rechte bei der Schule |
| Schriften Quicksand, Inter, JetBrains Mono | über Google Fonts eingebunden, SIL Open Font License 1.1 |
