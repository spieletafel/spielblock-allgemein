# Punkte-Zähler

Eine responsive Web-App (PWA) zum Zählen von Punkten je Runde, für beliebige Spiele wie **Skyjo** oder **Rommé**. Für 2 bis 8 Spieler, auf Handy, Tablet und Desktop, hoch- und querformat. Nach dem ersten Laden funktioniert sie offline und lässt sich auf den Startbildschirm legen.

Die App kennt keine Regeln eines bestimmten Spiels. Sie zählt nur: Jede Runde trägt man für alle Spieler ein, die Summen werden gebildet, und am Ende gewinnt die niedrigste oder die höchste Punktzahl.

## Funktionen

- **2 bis 8 Spieler** mit optionalen Namen (höchstens 20 Zeichen), in Sitzreihenfolge
- **Gewinnrichtung:** niedrigste Punktzahl gewinnt (zum Beispiel Skyjo, Rommé) oder höchste
- **Ziel:** ohne Ziel, 100, 200, 500 oder eigenes Ziel. Erreicht ein Spieler das Ziel, fragt die App nach der Runde, ob das Spiel endet oder weitergespielt wird
- **Runden eintragen:** pro Spieler eine ganze Zahl, auch negativ. Tasten +/− mit Halten zum schnellen Verändern, Tastatureingabe, Enter springt zum nächsten Feld
- **Korrigieren:** jede eingetragene Runde lässt sich im Verlauf ändern, die übrigen Runden bleiben gleich
- **Rückgängig:** die letzte Aktion (Runde, Korrektur, Spielende, Weiterspielen) lässt sich zurücknehmen
- **Verlauf** als Tabelle mit Summen und **Rechenschritte** mit Stand nach jedem Schritt
- **Endstand** mit Rangliste, Sieger oder geteiltem Sieg bei Gleichstand, und **Rückspiel** mit denselben Spielern
- **Automatisches Speichern** im Browser, auch nach dem Neuladen
- Hell und dunkel (folgt der Systemeinstellung)

Die Bedienung findet im Aktionsbereich unter dem Punktestand statt. Nur Löschen, Zurücknehmen und Spielende öffnen ein kleines Bestätigungsfenster.

Die Umsetzung aller Entscheidungen steht in [docs/regeln.md](docs/regeln.md).

## Starten

Die App besteht aus statischen Dateien ohne Build-Schritt.

```bash
npm start            # startet einen lokalen Server auf http://localhost:8080
npm test             # Tests der Zählregeln (node --test)
```

Oder mit einem beliebigen Webserver, zum Beispiel `python3 -m http.server 8080`.

### Auf dem Handy installieren

Die Installation als App und der Offline-Betrieb (Service Worker) brauchen einen **sicheren Kontext**: HTTPS oder `localhost`.

- **iPhone/iPad (Safari):** Teilen → „Zum Home-Bildschirm“
- **Android (Chrome):** Menü → „App installieren“

## Aufbau

| Datei | Aufgabe |
| --- | --- |
| `js/game.js` | Zählregeln: Spiel anlegen, Runden, Korrektur, Ziel, Rangliste, Speichern. Ohne DOM |
| `js/app.js` | Oberfläche: Einstellungen, Punktestand, Verlauf, Endstand, Speichern |
| `css/style.css` | Layout für Handy, Tablet und Desktop, Hell und Dunkel |
| `sw.js`, `manifest.webmanifest` | Offline-Betrieb und Installation |
| `icons/` | App-Icon als SVG und PNG (192, 512, iOS 180) |
| `test/game.test.js` | Tests zu Eingabe, Korrektur, Ziel, Rangliste und Speichern |

Ein Spiel ist eine Liste von Ereignissen. Der Stand wird bei jeder Anzeige aus dieser Liste berechnet. Dadurch genügt „Rückgängig“, indem der letzte Eintrag entfernt wird.

## Dokumentation

| Datei | Inhalt |
| --- | --- |
| [README.md](README.md) | Überblick, Start, Tests, Dateien |
| [docs/regeln.md](docs/regeln.md) | Umsetzung der Zählregeln, Beispiele, offene Punkte |
| [docs/architektur.md](docs/architektur.md) | Aufbau der Software, Ereignisse, Speicher, Service Worker |
| [docs/veroeffentlichen.md](docs/veroeffentlichen.md) | Veröffentlichung als GitHub Pages |

## Bekannte Grenzen

- Die App kennt keine Spielregeln. Strafpunkte, Verdopplungen und Sonderwertungen trägt man selbst als Punkte ein
- Keine Synchronisation zwischen Geräten. Das Spiel liegt nur im Browser des Geräts, auf dem es gestartet wurde
- Das Ziel wird nach einer Runde geprüft, nicht während einer Runde

## Marke und Hinweis

Namen wie „Skyjo“ oder „Rommé“ werden nur zur Orientierung genannt. Sie sind Marken bzw. geschützte Begriffe der jeweiligen Rechteinhaber. Diese App ist ein **inoffizielles** Hilfsmittel zum Zählen von Punkten. Sie wurde nicht von einem Hersteller entwickelt, geprüft oder unterstützt und steht in keiner Verbindung zu ihnen. Die App ist unter der MIT-Lizenz veröffentlicht (siehe `LICENSE`).
