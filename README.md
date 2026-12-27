# Einkaufsliste+

<img src="icons/icon-512.png" width="120" alt="Logo: weißer Einkaufswagen mit Checkliste und hellgrünem Plus auf dunkelgrünem Grund">

Gemeinsame Einkaufsliste fürs Handy: nach Laden und Abteilung sortiert, mit Coupons und Einkaufsmodus. Deutsch und Albanisch.

## Installieren
Seite auf dem iPhone in Safari öffnen, auf Teilen tippen, dann „Zum Home-Bildschirm“. Danach nur noch von dort öffnen, Safari und Home-Bildschirm haben getrennte Speicher.

Die Liste liegt verschlüsselt in Firebase, lesen kann sie nur der Haushalt. Anmelden können sich nur freigeschaltete Konten. Steht in `js/config.js` `null`, speichert die App nur auf dem jeweiligen Gerät.

## Aufbau

```
css/             Farben, Größen
icons/           App-Symbol
js/
  ansichten/     was man sieht
  daten/         wo gespeichert wird
  sprachen/      alle Texte, eine Datei pro Sprache
tests/           prüft die Regeln der App
docs/            Anleitungen und Notizen

angebote/        später: Angebote aus Prospekten
werkzeuge/       später: Hilfsprogramme für den Admin
server/          später: Benachrichtigungen und Ähnliches
ios/             später: native iPhone-App
```

## Wo finde ich was?

| Ich will ... | Datei |
|---|---|
| einen Text ändern | `js/sprachen/de.js` oder `sq.js` |
| ein Lebensmittel übersetzen | `js/sprachen/woerter.js` |
| Farben oder Größen ändern | `css/style.css` |
| ändern, wie ein Bildschirm aufgebaut ist | `js/ansichten/` |
| eine Regel ändern (Wochenwechsel, Sortierung) | `js/logik.js` |
| ändern, wann etwas als „voll“ oder „leer“ zählt | `js/vorrat.js` |
| ändern, wo gespeichert wird | `js/daten/` |
| Firebase verbinden, Leute freischalten oder entfernen | Anleitung in `docs/firebase.md` |
| ändern, wie verschlüsselt wird | `js/daten/krypto.js`, erklärt in `docs/firebase.md` |
| die Zugriffsregeln ändern | `firestore.rules`, danach testen (siehe `docs/firebase.md`) |

## Regeln
- Nach jeder Änderung `npm test` ausführen und in `sw.js` die `VERSION` hochzählen, sonst bekommen die Handys das Update nicht.
- Jeder Ordner hat genau eine Aufgabe.
- Keine Passwörter, keine Schlüssel und keine persönlichen Daten ins Repo.
