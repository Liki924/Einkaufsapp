# Einkaufsliste+

Shared shopping list for the phone, used in German and Kosovar Albanian. Plain JavaScript modules, no build step, no dependencies. `README.md` says which file to edit for what.

`main` is live: GitHub Pages serves it at https://liki924.github.io/Einkaufsapp/ and people use it with real data.

## Working with the owner

- He decides what gets built and does not read code. Explain in German, without jargon.
- Never push without his explicit yes to that specific update.
- For bigger changes, show a short plan first. One update, one topic.
- Write commit messages and `CHANGELOG.md` in English. Existing names and comments in the code are German: match them, don't translate them.

## Product rules

- The main user is not tech-savvy. Shopping mode has to work one-handed in a store: few taps, large targets, no questions while shopping. Unchecked items are sorted out after shopping, not one by one.
- In the list, "Allgemein" and the stores stay strictly separate. Only shopping mode mixes them.
- People stay logged in until they log out themselves.
- No self-registration. The owner creates accounts.
- Albanian means Kosovar (Gheg) as people speak it, not standard Albanian. If unsure about a word, ask him instead of guessing.

## Commands

- `npm test` runs all tests. Without the Firestore emulator, the tests in `tests/regeln.test.js` are skipped, so a green run says nothing about `firestore.rules`.
- With the emulator (needs Java): `npx firebase-tools emulators:exec --only firestore --project demo-einkauf "npm test"`
- Run locally: `python3 -m http.server 8000`, then open http://localhost:8000. Opening `index.html` directly does not work.

## Pitfalls

**Local runs hit the real database.** `js/config.js` points to the live Firebase project, on localhost too. Before testing by hand, set `firebaseConfig = null` (data stays in this browser, no login). To test login or sync, use the emulators and add `emulator: true` to the config. Undo either change before committing.

**Bump `VERSION` in `sw.js` with every app change.** Files are served from the cache first, so without a new version phones never get the update.

**`firestore.rules` does not deploy with a push.** The owner has to paste it into the Firebase console. If an update needs new rules, they go live first, and the current app has to keep working with them.

**A new top-level field on the household document needs new rules.** `hausVerschluesselt` only allows the listed keys and rejects everything else. New fields inside an item are fine.

**Two app versions write at the same time.** Phones update when they are next opened. Data written by the new version must not break the old one. Give new item fields a default in `LEER` (`js/logik.js`).

**There is no backup.** The app has no export, and a commit only saves code. Before any change to stored data, tell the owner what could be lost and wait for his answer.

**Encryption is a one-way switch per household.** The code is in the app since commit `8188d6d`. New, empty households are encrypted automatically; an existing one only when someone turns it on. The button for that is hidden since `einkaufsliste-14` (`einstTeil` in `js/ansichten/tresor.js`), the code behind it is still there. The owner wants his own household to stay unencrypted until he opens the app to others: don't bring the button back, turn it on or prompt people to.

**Rolling back depends on that switch.** Versions before `8188d6d` cannot read encrypted households, so don't go back past it once any household is encrypted. Ask the owner, the repo doesn't show it. Undo single updates with `git revert`, never with a force push.

**Encryption (`js/daten/krypto.js`, `js/daten/firebase.js`).** Changing the format, key derivation or document paths can make existing data unreadable for good. Don't touch it as a side effect of another task. Never log or store passwords, keys, invitations or emergency codes.

**Ids are stored in the data.** Don't rename the ids in `ABTEILUNGEN` or the ids of the default stores.

**Escape user text.** Views build HTML strings, so everything a person typed goes through `esc()` from `js/ansichten/teile.js`.

**Empty entries in `js/sprachen/woerter.js` are intentional.** They stop wrong partial matches, such as "Milchreis" being translated as rice.

## Conventions

- Rules and calculations go into `js/logik.js` or `js/vorrat.js`, without display or storage, and get a test.
- Every visible text exists in both `de.js` and `sq.js`.
- Views only return HTML. Shared data goes through `js/daten/speicher.js`. A new data function there needs its counterpart in `js/daten/firebase.js`.
- Check changes at phone width, in light and dark mode, in both languages. Safari on iPhone matters most. Say so if it was not tested on a real one.

## This repo is public

No names, email addresses, real shopping data, passwords or service account keys, not even in tests or commit messages. The Firebase block in `js/config.js` is meant to be public. Access is controlled by `firestore.rules`.
