# Heatpilot

Heizlast-Rechner für die Auslegung einer Wärmepumpe. Eine statische Webseite ohne Server, ohne Build-Schritt und ohne externe Abhängigkeiten.

## Was die Seite kann

- **Schnellschätzung** aus Haustyp, Wohnfläche, Baujahr, Dachgeschoss, Keller, nachträglicher Dämmung, Windlage und Postleitzahl
- **Haustypen:** freistehendes Haus, Doppelhaushälfte, Reihenendhaus, Reihenmittelhaus, Wohnung
- **Detailmodus** mit Abmessungen, Flächen und U-Werten je Bauteil, Wandaufbau (Material und Wandstärke), Luftwechsel, Wärmebrücken und Nachbartemperatur
- **Raumweise** (dritte Ebene): Heizlast je Raum mit Raumart, Raumtemperatur, Flächen zu außen, Dach, Keller, Nachbarn und unbeheizten Räumen; Start mit den Geschossen aus der Schnellschätzung
- **Gegenprobe** über den Jahresverbrauch der bisherigen Heizung (Gas, Öl, Flüssiggas, Pellets, Holz, Fernwärme, Strom, Wärmepumpe) mit Abzug des Warmwassers je nach bisheriger Bereitung
- **Wärmepumpen-Auslegung** mit Warmwasser-Zuschlag, Sperrzeiten, Bivalenzpunkt und Kennlinie über der Außentemperatur
- Helles und dunkles Farbschema, Bedienung auf Handy und Desktop
- Eingaben bleiben im Browser (localStorage), es werden keine Daten übertragen
- Zugang nur mit Token: Die veröffentlichte Seite ist verschlüsselt

## Zugangsschutz und Veröffentlichung

Die veröffentlichte Seite ist mit AES-256-GCM verschlüsselt. Der Schlüssel wird mit PBKDF2-SHA-256 (310.000 Runden) aus einem Zugangs-Token abgeleitet. Ohne Token enthält die Seite nur eine Entsperrmaske und unlesbare Daten.

- Der Workflow `.github/workflows/deploy-pages.yml` testet den Rechenkern, verschlüsselt mit `tools/encrypt.mjs` und veröffentlicht nur `dist/`.
- Das Token steht nie im Repository, sondern im GitHub-Secret `HEATPILOT_TOKEN` (Settings → Secrets and variables → Actions).
- Pages-Quelle: Settings → Pages → Source **GitHub Actions**.
- Zugangslink: `https://huk-bem.github.io/Heatpilot/?zugang=<TOKEN>`. Der Link entsperrt das Gerät dauerhaft; „Zugang auf diesem Gerät sperren“ unten auf der Seite hebt das wieder auf.
- Token wechseln: Secret ändern und den Workflow neu starten (Actions → Verschlüsselte Seite veröffentlichen → Run workflow). Alte Token gelten danach nicht mehr, auch nicht auf entsperrten Geräten.
- Das Repository ist privat, damit der Quelltext nicht offen liegt.

Lokal (ohne Verschlüsselung) genügt `python3 -m http.server` im Repo und der Aufruf von `index.html`. Die verschlüsselte Fassung lokal: `HEATPILOT_TOKEN=... node tools/encrypt.mjs`, danach `dist/index.html`.

## Aufbau

| Datei | Inhalt |
| --- | --- |
| `index.html` | Seite und Formular |
| `assets/heatpilot.css` | Gestaltung, Farben für hell und dunkel |
| `assets/heatpilot.js` | Kennwerte, Rechenkern (`Heat.calc`) und Oberfläche |
| `assets/fonts/` | Schrift Sofia Sans (SIL Open Font License, siehe `OFL.txt`) |
| `tools/encrypt.mjs`, `tools/loader.html` | Verschlüsselung und Entsperrseite für die Veröffentlichung |
| `test/heizlast.test.js` | Handproben für den Rechenkern, Aufruf mit `node test/heizlast.test.js` |

Alle Kennwerte stehen am Anfang von `assets/heatpilot.js` (`YEARS`, `WIN`, `WALLMAT`, `FUEL`, `PLZ`, `C`) und lassen sich dort anpassen.

## Rechenweg

**Gebäudehülle** (vereinfachtes Hüllflächenverfahren in Anlehnung an DIN EN 12831-1):

```
Φ = Σ (A · (U + ΔU_WB) · f) · (θ_innen − θ_außen) + 0,34 · n · V · (θ_innen − θ_außen)
```

- Flächen: im Schnellmodus aus Wohnfläche, Haustyp und Geschosszahl geschätzt, im Detailmodus einzeln überschreibbar
- U-Werte: typische Werte je Baualtersklasse, bis 2008 abgeglichen mit den Typgebäuden der IWU-Wohngebäudetypologie (TABULA, Ist-Zustand), danach EnEV 2009 und GEG; nachträgliche Dämmung mit λ = 0,035 W/(mK)
- Faktor f: 1,0 Außenluft, 0,8 unbeheizter Dachboden, 0,5 unbeheizter Keller, 0,3 Erdreich
- Nachbarn: Trennwände und Decken mit U = 0,9 W/(m²K) gegen 15 °C
- Luftwechsel n: 0,4 bis 0,6 1/h je nach Baujahr und Fenstern, 0,23 mit Wärmerückgewinnung; Windlage geschützt × 0,85, frei und windig × 1,3
- Wärmebrücken: ΔU = 0,10 W/(m²K), ab Baujahr 2009 0,05
- Himmelsrichtung: geht nicht ein. DIN EN 12831 rechnet den kältesten Tag ohne Sonne; der Sonnenkorrekturwert der alten DIN 4701 ist entfallen

**Verbrauch:**

```
Φ = (Menge · Heizwert · Nutzungsgrad − Warmwasser) / Vollbenutzungsstunden
```

- Warmwasser: 650 kWh je Person; mit Speicher 400 kWh mehr, mit Zirkulation weitere 500 kWh; bei separater Bereitung kein Abzug. Ein Sommermonatsverbrauch mal zwölf ersetzt die Schätzung.
- Vollbenutzungsstunden aus dem gemessenen Heizwärmeverbrauch je m²: linear von 1.400 h (40 kWh/m²a und weniger) bis 2.000 h (ab 160 kWh/m²a), unabhängig vom Baujahr.

**Auslegungswert:** Der Verbrauchswert ist die Untergrenze. Liegt die Hüllrechnung darüber, kommt die Hälfte der Differenz dazu, höchstens bis zum oberen Verbrauchswert (Stunden × 0,88). Die Regel ist stetig und steigt mit Verbrauch und Hüllrechnung, nie umgekehrt.

**Wärmepumpe:** Warmwasser-Zuschlag 0,25 kW je Person, Sperrzeitfaktor 24 / (24 − Sperrstunden), Kennlinie linear bis zur Heizgrenze von 15 °C.

## Grenzen

- Die Außentemperatur je Postleitzahl ist ein gerundeter Richtwert für die Leitregion (erste zwei Ziffern), kein Auszug aus DIN/TS 12831-1. Den genauen Wert liefert die [Klimakarte des Bundesverbands Wärmepumpe](https://www.waermepumpe.de/werkzeuge/klimakarte/); er lässt sich in der Seite eintragen.
- Das Ergebnis ist eine überschlägige Ermittlung für die Vorauswahl. Für Förderung und hydraulischen Abgleich ist eine raumweise Heizlastberechnung nach DIN EN 12831-1 durch einen Fachbetrieb nötig.
