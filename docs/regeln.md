# Umsetzung der Zählregeln

Die App kennt die Regeln keines bestimmten Spiels. Sie zählt Punkte je Runde und ermittelt den Sieger nach festen Regeln. Dieses Dokument beschreibt, wie die Entscheidungen umgesetzt sind.

## Spiel anlegen

| Einstellung | Auswahl | Hinweis |
| --- | --- | --- |
| Spielerzahl | 2 bis 8 | Die Reihenfolge der Namen ist die Sitzreihenfolge |
| Namen | optional, höchstens 20 Zeichen | Leer heißt „Spieler N“. Namen müssen sich unterscheiden, auch ohne Beachtung von Groß- und Kleinschreibung |
| Gewinnt | niedrigste oder höchste Punktzahl | Standard: niedrigste |
| Ziel | ohne Ziel, 100, 200, 500 oder eigenes Ziel | Eigenes Ziel: ganze Zahl von 1 bis 9999 |

Die Einstellungen bleiben gespeichert und sind beim nächsten Spiel vorbelegt.

## Runden

- Für jede Runde trägt man für **jeden** Spieler eine ganze Zahl von −999 bis 999 ein. Null ist erlaubt, Negativpunkte auch
- Eine Runde lässt sich erst speichern, wenn alle Felder ausgefüllt und gültig sind
- Die Summe je Spieler ist die Summe aller Runden
- Eine Runde wird mit „Runde speichern“ eingetragen. Vorher ist nichts verbucht

### Korrigieren

- Jede Runde im Verlauf lässt sich mit „Korrigieren“ ändern
- Die Anzahl der Runden bleibt gleich. Die Summen und die Rangliste werden neu berechnet
- Korrekturen erscheinen in den Rechenschritten und lassen sich zurücknehmen

### Rückgängig

„Letzte Aktion“ nimmt das letzte Ereignis zurück. Das kann eine Runde, eine Korrektur, das Spielende oder das Weiterspielen sein. Vor dem Zurücknehmen fragt die App nach.

## Ziel und Spielende

- Das Ziel ist erreicht, sobald ein Spielstand **mindestens** das Ziel erreicht hat. Das gilt für beide Gewinnrichtungen
- Die Prüfung findet nach dem Speichern einer Runde statt. Während einer Runde gibt es keine Unterbrechung
- Nach Erreichen des Ziels erscheint ein Hinweis mit zwei Möglichkeiten:
  - **Spiel beenden:** der Endstand wird angezeigt
  - **Weiterspielen:** der Hinweis verschwindet, und das Spiel läuft ohne Ziel weiter
- Ohne Ziel endet das Spiel nur, wenn man „Spiel beenden“ wählt. Dafür muss mindestens eine Runde eingetragen sein
- Nach dem Beenden lassen sich keine Runden mehr eintragen. Korrekturen sind weiterhin möglich

## Sieger und Rangliste

- Bei **niedrigster** Punktzahl steht der niedrigste Stand oben, bei **höchster** der höchste
- Gleiche Stände teilen sich einen Platz. Zum Beispiel: 1, 1, 3, 4
- Bei Gleichstand an der Spitze gibt es einen **geteilten Sieg**. Das Spiel geht nicht weiter
- Solange noch keine Runde eingetragen ist, zeigt die App keinen Führenden

## Rechenschritte

Jede Aktion erzeugt einen Eintrag mit Titel, Rechenweg und Stand nach dem Schritt. Die neuesten Schritte stehen oben.

## Offene Punkte

Diese Punkte sind bewusst nicht umgesetzt. Man trägt sie als Punkte selbst ein:

- **Sonderwertungen** wie Verdopplung, Strafpunkte oder Bonus für eine bestimmte Karte
- **Rundenende durch einen Spieler** mit Abzug oder Bonus. Das lässt sich durch eine eigene Zahl in der Runde abbilden
- **Gleichstand am Ziel:** Manche Spiele verlangen eine Zusatzrunde. Die App entscheidet mit einem geteilten Sieg
- **Phasen oder Aufgaben statt Punkten** (zum Beispiel Phase 10). Die App zählt nur Zahlen, eine Phase kann man als Ganzzahl eintragen
