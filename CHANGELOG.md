# Changelog

Newest entry first. Updates before this file existed are only in the commit history.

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
