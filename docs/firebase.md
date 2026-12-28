# Firebase einrichten und Leute freischalten

Alles hier passiert in der [Firebase-Konsole](https://console.firebase.google.com). Google benennt Menüs manchmal um, dann nach dem ähnlichsten Namen suchen.

## Einmal einrichten

1. **Projekt anlegen.** Gratis-Tarif (Spark) behalten, keine Karte hinterlegen. Google Analytics aus.
2. **Datenbank anlegen:** Firestore Database > Datenbank erstellen. Standort `europe-west3` (Frankfurt), Produktionsmodus. Der Standort lässt sich später nicht mehr ändern.
3. **Regeln einsetzen:** Firestore Database > Regeln. Alles dort löschen, den Inhalt von `firestore.rules` einfügen, „Veröffentlichen“.
4. **Login einschalten:** Authentication > Anmeldemethode > nur „E-Mail-Adresse/Passwort“. Den Link ohne Passwort auslassen.
5. **Login absichern:** Authentication > Einstellungen
   - Nutzeraktionen: Registrieren („Enable create (sign-up)“) ausschalten
   - Schutz vor E-Mail-Aufzählung einschalten
   - Passwortrichtlinie: erzwingen, mindestens 14 Zeichen
6. **Sprache der E-Mails:** Authentication > Vorlagen > Sprache auf Deutsch stellen. Sonst kommt „Passwort vergessen“ auf Englisch.
7. **App verbinden:** Projekteinstellungen > Meine Apps > Web-App hinzufügen (ohne Hosting). Den angezeigten Block in `js/config.js` eintragen:

   ```js
   export const firebaseConfig = { apiKey: '…', authDomain: '…', projectId: '…', appId: '…' };
   ```

   Dieser Block darf öffentlich sein, geschützt wird über die Regeln. Dienstkonto-Schlüssel (JSON-Dateien zum Herunterladen) gehören dagegen nie ins Repo.
8. In `sw.js` die `VERSION` hochzählen und hochladen.

## Jemanden freischalten

1. Authentication > Nutzer > Nutzer hinzufügen: E-Mail und ein langes Zufallspasswort. Das Passwort braucht danach niemand mehr.
2. Die **Nutzer-UID** in der Liste kopieren.
3. Firestore Database > Daten > Sammlung `konten`. Beim ersten Mal „Sammlung starten“ und `konten` eintragen. Dann ein Dokument hinzufügen:
   - Dokument-ID: die UID
   - Feld `haushalt`, Typ `string`, Wert `main` für unseren Haushalt, für einen anderen ein eigener Name, zum Beispiel `kumpel1`
4. Die Person öffnet die App, trägt ihre E-Mail ein, tippt auf „Passwort vergessen“ und legt über die E-Mail ihr eigenes Passwort fest.

Gleicher Wert bei `haushalt` heißt gemeinsame Liste. Der Wert muss Buchstabe für Buchstabe gleich sein, auch groß und klein, und darf keinen Schrägstrich enthalten. Ein neuer Haushalt entsteht von selbst, sobald sich jemand mit dem neuen Wert anmeldet. Er ist von Anfang an verschlüsselt.

Für einen Haushalt, der schon verschlüsselt ist, reichen die Schritte 1 und 4. Statt des Eintrags in `konten` verschickt jemand aus dem Haushalt eine Einladung (Einstellungen > „Jemanden einladen“). Die trägt das Konto ein und bringt den Schlüssel mit. Ein Eintrag von Hand gibt keinen Schlüssel.

Steht in der App „Noch in keinem Haushalt“, fehlt der Eintrag, die UID ist falsch kopiert oder das Feld heißt nicht genau `haushalt`. Sobald der Eintrag stimmt, geht die Liste von selbst auf.

## Jemanden entfernen

1. In `konten` das Dokument mit der UID löschen. Das wirkt sofort.
2. In `schluessel` das Dokument mit derselben UID löschen.
3. Unter Authentication > Nutzer das Konto löschen.

Den Schlüssel des Haushalts kennt das Handy der Person womöglich noch. An die Daten kommt sie damit nicht mehr, weil die Regeln sie nicht lassen. Einen neuen Schlüssel vergeben kann die App noch nicht.

Die Liste des Haushalts bleibt stehen. Soll sie auch weg: in Firestore `haushalt/{Name}` samt Untersammlungen löschen.

## Verschlüsselung

Jeder Haushalt hat einen eigenen Schlüssel. Er entsteht auf dem Handy und liegt in Firebase nur verschlossen, für jedes Konto einmal mit dessen Passwort (Sammlung `schluessel`). Beim Anmelden schließt das Handy ihn auf und merkt ihn sich bis zum Abmelden.

**Einschalten bei einer bestehenden Liste** geht zurzeit nicht: Der Knopf ist seit `einkaufsliste-14` ausgeblendet, bis die App für andere aufgeht. Ist er wieder da (`einstTeil` in `js/ansichten/tresor.js`), genau in dieser Reihenfolge:

1. Neue Regeln einsetzen (siehe oben, Schritt 3). Die alte App-Version läuft damit weiter.
2. Neue App-Version hochladen und auf allen Handys des Haushalts einmal mit Internet öffnen.
3. Auf einem Handy: Einstellungen > „Verschlüsselung einschalten“, Passwort eingeben, Notfall-Code sicher ablegen.
4. Allen anderen im Haushalt je eine Einladung schicken. Sie fügen sie in der App ein.

Ausschalten geht nicht.

**Was in Firebase noch lesbar ist:** E-Mail-Adressen der Konten, wer zu welchem Haushalt gehört, wie viele Artikel und Fotos es gibt und wann sich etwas geändert hat. Namen, Preise, Notizen, Fotos, Läden und Inventur sind verschlüsselt.

**Passwort neu gesetzt:** Auf einem Handy, das noch nicht abgemeldet wurde, geht es nach dem Anmelden normal weiter. Auf einem neuen Handy fehlt der Schlüssel, dann hilft eine Einladung oder der Notfall-Code.

**Grenzen:** Der Schutz ist so gut wie die Passwörter, deshalb die 14 Zeichen. Die Einladung enthält den Schlüssel, also nur direkt an die Person schicken. Und wer die App veröffentlicht, könnte sie theoretisch so ändern, dass sie Schlüssel verrät. Dagegen hilft Verschlüsselung in einer Website nicht.

Technik: `js/daten/krypto.js`. AES-GCM mit 256 Bit für Inhalte, PBKDF2-SHA256 mit 600.000 Runden für das Passwort.

## Viele Login-Versuche

Firebase bremst zu viele Versuche selbst aus. Die App zeigt dann „Gerade ungewöhnlich viele Login-Versuche. Probier es in ein paar Minuten nochmal.“ Wer schon angemeldet ist, bleibt drin.

- **Grenze enger stellen:** Google Cloud Console > Identity Toolkit API > Kontingente, Limit pro Minute senken. Ob das im Gratis-Tarif geht, ist nicht geprüft.
- **Notschalter:** Authentication > Anmeldemethode > E-Mail/Passwort ausschalten. Danach kann sich niemand neu anmelden, die App sagt „Anmelden geht gerade nicht“.

## Regeln testen

Braucht Java. Der Emulator läuft nur auf dem eigenen Rechner, die echte Datenbank bleibt unberührt:

```
npx firebase-tools emulators:exec --only firestore --project demo-einkauf "npm test"
```

Mit einer älteren Java-Version als 25 `firebase-tools@14` nehmen. Ohne Emulator überspringt `npm test` diese Prüfungen.
