# Aufbau der Software

Die App ist eine Webseite ohne Build-Schritt. Sie besteht aus HTML, CSS und ES-Modulen. Die Zählregeln sind vollständig von der Oberfläche getrennt.

## Schichten

| Schicht | Datei | Aufgabe |
| --- | --- | --- |
| Regeln | `js/game.js` | Spiel anlegen, Runden, Korrektur, Ziel, Rangliste, Speichern als Text. Keine Abhängigkeit zum DOM |
| Oberfläche | `js/app.js` | Zeichnet den Zustand, nimmt Eingaben entgegen, ruft die Regeln auf, speichert |
| Darstellung | `css/style.css` | Layout, Farben, Responsive-Regeln, Dunkelmodus |
| Struktur | `index.html` | Einstellungen, Punktestand, Endstand |
| Offline | `sw.js`, `manifest.webmanifest` | Service Worker und Installation |

## Ereignisse

Ein Spiel ist eine Liste von Ereignissen. Jede Aktion hängt ein neues Ereignis an. Der Stand wird bei jeder Anzeige aus der Liste berechnet (`analyze`). „Rückgängig“ entfernt das letzte Ereignis.

| Ereignis | Bedeutung |
| --- | --- |
| `round` | Eine Runde wird mit Punkten je Spieler eingetragen |
| `edit` | Eine frühere Runde wird korrigiert (Index und neue Punkte) |
| `end` | Das Spiel wird beendet |
| `continue` | Nach Erreichen des Ziels wird ohne Ziel weitergespielt |

Die Regeln sind in `js/game.js` als öffentliche Funktionen umgesetzt: `createGame`, `addRound`, `editRound`, `endGame`, `continueGame`, `undo`, `analyze`, `standingsOf`, `serialize`, `deserialize`.

## Ablauf einer Aktion

1. Die Oberfläche ruft eine Funktion aus `game.js` auf, zum Beispiel `addRound(game, [12, -3])`.
2. Die Funktion prüft die Eingabe und gibt ein neues Spielobjekt zurück. Ungültige Eingaben werfen einen `RangeError` oder `Error` mit deutscher Meldung.
3. `app.js` speichert das Spiel und zeichnet den passenden Bildschirm neu. Fehler erscheinen als kurzer Hinweis.

## Speicher

- Schlüssel im `localStorage`: `punkte-zaehler:v1` für das laufende Spiel, `punkte-zaehler:setup:v1` für die letzten Einstellungen.
- Beschädigte Daten werden beim Laden verworfen. `deserialize` spielt die Ereignisse über die öffentlichen Funktionen erneut ab. Nur gültige Spiele entstehen so.
- Die Spieldaten bleiben im Browser des Geräts. Es gibt keinen Server.

## Bildschirme

- **Einstellungen** (`screen-setup`): Spielerzahl, Namen, Gewinnrichtung und Ziel.
- **Punktestand** (`screen-game`): Spielerkarten, Eingabe der Runde, Verlauf und Rechenschritte. Bei erreichtem Ziel erscheint nur der Hinweis mit zwei Möglichkeiten.
- **Endstand** (`screen-end`): Sieger, Rangliste, Verlauf und Rückspiel.

Welcher Bildschirm gezeigt wird, entscheidet `render()` aus dem Zustand des Spiels.

## Service Worker

`sw.js` liefert zuerst aus dem Netz und fällt auf den Cache zurück. Die Konstante `CACHE` bestimmt den Namen des Caches. Beim Aktivieren werden nur die eigenen alten Caches gelöscht (`PREFIX`), denn alle Apps der Spieletafel teilen sich auf derselben Adresse einen Cache-Speicher. Nach Änderungen an den App-Dateien den Namen erhöhen, damit alte Dateien aus dem Cache verschwinden.

## Tests

- `npm test` führt die Tests der Zählregeln mit dem Node-Test-Runner aus (Node ab 18, in der CI Node 22).
- Die Oberfläche ist nicht automatisch getestet. Sie wurde im Browser geprüft: Startseite, Runden, Stepper mit Maus und Tastatur, Ziel-Hinweis, Neuladen, Korrektur, Rückgängig, Endstand, Rückspiel, Handy-Breite und Dunkelmodus. Diese Browser-Tests liegen nicht im Repository.
