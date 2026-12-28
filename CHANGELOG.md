# Changelog

Newest entry first. Updates before this file existed are only in the commit history.

## Version `einkaufsliste-15` – 2026-12-28

**Goal:** Swiping to delete should feel smooth. The red button used to jump back the moment the finger was lifted.

**Changed:**
- Swiped too short: the button glides back
- Swiped halfway: it glides to the spot where it stays
- Swiped far, or button tapped: red runs across the row, then the rows below move up softly
- Weekly items: the row glides back while the app asks what to delete
- With "reduce motion" switched on there is still no animation

**Files:** `js/wischen.js`, `js/app.js`, `js/ansichten/teile.js`, `css/style.css`, `sw.js`

**Data:** Unchanged. Items are still deleted at the moment the finger is lifted.

**Tested:**
- `npm test` with the Firestore emulator: 72 passed, 0 failed, 0 skipped
- In Chromium at phone width with simulated touch and made-up data: movement measured frame by frame in the list and in shopping mode, quick swipes in a row, undo while moving, weekly items; all existing browser tests pass
- Update from version 14 arrives, stored items are unchanged

**Open:** Not tested on a real iPhone.

**Roll back to:** `einkaufsliste-14` (commit `0af4bf9`)

## Project notes – 2026-12-28 (app stays at `einkaufsliste-14`)

**Goal:** Give Claude the project's rules and known pitfalls in every session, so nobody has to explain them again and live data stays safe.

**Changed:**
- Nothing for users
- `CLAUDE.md` added: working rules, product rules, commands, pitfalls

**Files:** `CLAUDE.md`

**Data:** Unchanged.

**Tested:** Commands, ids, field names and encryption notes compared with the code.

**Open:** Nothing.

**Roll back to:** commit `14fb4d9`

## Version `einkaufsliste-14` – 2026-12-28

**Goal:** Nobody can turn on encryption for an existing list by accident, because it cannot be undone. It stays off until the app opens to others.

**Changed:**
- An unencrypted household no longer sees the "Verschlüsselung" section with its button in the settings
- The code behind it is still there, only the way to it is gone
- Encrypted households keep their invitation and emergency code buttons. New, empty households are still encrypted automatically

**Files:** `js/ansichten/tresor.js`, `sw.js`, `docs/firebase.md`, `tests/tresor.test.js`

**Data:** Unchanged.

**Tested:**
- `npm test`: 61 passed, 0 failed, 11 skipped (`firestore.rules`, not changed)
- In Chrome at phone width with made-up data and a stand-in for Firebase: section gone in German and Albanian, light and dark; list, shopping mode, reload and empty start work
- Update from version 13 to 14 arrives, stored data is unchanged

**Open:** Not tested on a real iPhone or against the real Firebase login.

**Roll back to:** `einkaufsliste-13` (commit `1964493`)
