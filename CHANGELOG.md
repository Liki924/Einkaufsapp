# Changelog

Newest entry first. Updates before this file existed are only in the commit history.

## Version `einkaufsliste-24` – 2027-01-02

**Goal:** Gaps above and below the same element differed in many places, for example 50 px above a link and 31 px below it. They should look even everywhere.

**Changed:**
- Even gaps above and below buttons, links, lines, rows and boxes on all pages, sheets, questions and error messages
- Every sheet starts 20 px below its title, and the bar with the main buttons has 12 px above and below everywhere. Buttons no longer leave an empty gap for a message that is not there
- Selected buttons are as large as the ones next to them
- The sort handles end at the same right edge as everything else
- Kept on purpose: department headings have more room above than below, so they visibly belong to the items under them

**Files:** `css/style.css`, `js/ansichten/formular.js`, `js/ansichten/liste.js`, `js/ansichten/login.js`, `js/ansichten/tresor.js`, `js/ansichten/einstellungen.js`, `sw.js`

**Data:** Unchanged.

**Tested:**
- 77 screens and states measured before and after in Chromium at 320, 390 and 430 px, in German or Albanian, light or dark: nothing sticks out sideways, no text is covered, no small tap target got smaller
- `npm test` with the Firestore emulator: 97 passed, 0 failed, 0 skipped; all existing browser tests pass
- Real update from 23 to 24 and back: no data lost

**Open:** Not tested on a real iPhone. Differences of 1 to 3 px from line heights remain in some places.

**Roll back to:** `einkaufsliste-23`

## Version `einkaufsliste-23` – 2027-01-02

**Goal:** Show whether an item should be the store's own brand or a brand product, so the right one ends up in the cart.

**Changed:**
- New row "Marke" when adding or editing an item, also for spontaneous items: "Eigenmarke" or "Marke". At most one can be chosen, tapping it again clears it, and choosing nothing is fine
- The choice is shown in the list, the shared list, shopping mode, for coupons at checkout and in the price history
- The last choice for an item is preselected next time
- The same item can be on the list once as own brand and once as brand product
- Price history, last price and estimate keep the two apart. Without a price for the chosen kind, the last known price of the item is used as before

**Files:** `js/logik.js`, `js/app.js`, `js/ansichten/formular.js`, `js/ansichten/teile.js`, `js/ansichten/liste.js`, `js/ansichten/einkauf.js`, `js/ansichten/verlauf.js`, `js/sprachen/de.js`, `js/sprachen/sq.js`, `sw.js`, `tests/marke.test.js`

**Data:** New item field `marke` (`'eigen'`, `'marke'` or `null`). Existing items have no choice. No new Firestore rules. Older versions ignore the field and keep it. If an item is on the list as both kinds, older versions refuse to save edits to either one with the "already on the list" hint; nothing is lost.

**Tested:**
- `npm test` with the Firestore emulator: 97 passed, 0 failed, 0 skipped
- In Chromium at 320 and 390 px, both languages, light and dark: choosing, clearing, remembering, editing, list, shopping, spontaneous items, checkout, price history; all existing browser tests pass
- Versions 15 and 21 editing the same data in between, and a real update from 21 to 23 and back: no data lost

**Open:** Not tested on a real iPhone. "Marka e marketit" and "Markë" have not been checked by a native speaker.

**Roll back to:** `einkaufsliste-22`

## Version `einkaufsliste-22` – 2027-01-02

**Goal:** In shopping mode a tap anywhere on an item ticked it off. That happened by accident, and an item could not be edited while shopping.

**Changed:**
- Shopping mode: only the circle and the area around it, from the screen edge to the name, ticks an item off. From the name to the right, a tap opens the item for editing
- Items in the cart work the same way, and the hint there now says to tap the tick
- In the list, which already worked like this, the area around the circle now also reaches from the screen edge to the name

**Files:** `js/ansichten/einkauf.js`, `js/sprachen/de.js`, `js/sprachen/sq.js`, `css/style.css`, `sw.js`

**Data:** Unchanged.

**Tested:**
- `npm test` with the Firestore emulator: 93 passed, 0 failed, 0 skipped
- In Chromium at 320 and 390 px, both languages, light and dark: what lies under the finger from left to right, ticking, editing and deleting while shopping, cart; all existing browser tests pass, adapted to tap the circle

**Open:** Not tested on a real iPhone. The changed Albanian hint has not been checked by a native speaker.

**Roll back to:** `einkaufsliste-21` (commit `ee85f0d`)

## Version `einkaufsliste-21` – 2026-12-28

**Goal:** Drinks cost a deposit on top, which the app did not know. It must not count towards the total, because the minimum purchase of a coupon does not include it.

**Changed:**
- Items in the drinks department ask for the deposit per bottle: none (preselected), 8, 15 or 25 cents
- For drinks the quantity is the number of bottles and can be typed in. Everything else keeps plus and minus only
- "Crate" is a checkbox below the price, off by default, 1.50 € each, with a counter for more than one
- For drinks the price is either per bottle or for all together. Ticking the crate switches to "all"
- List and store selection show the deposit in grey next to the total, the checkout in a line of its own. It is left out of totals, coupons, discounts and price history
- The deposit per bottle is remembered for each item, the crate is not
- A crate appears in the price history as a whole, with the number of bottles

**Files:** `js/logik.js`, `js/app.js`, `js/ansichten/formular.js`, `js/ansichten/liste.js`, `js/ansichten/einkauf.js`, `js/ansichten/verlauf.js`, `js/ansichten/teile.js`, `js/sprachen/de.js`, `js/sprachen/sq.js`, `css/style.css`, `sw.js`, `tests/pfand.test.js` (new)

**Data:** Three new item fields: `pfand` (cents per bottle, default 0), `kasten` (number of crates, default 0), `zusammen` (price was given for all bottles, default `false`). `preis` and `grund` still hold the price of one piece, so older versions calculate the same total. They keep the new fields but do not show the deposit. Editing a crate there rounds the price per bottle to whole cents, so the total can move by a few cents. Existing items are not changed. No new rules needed.

**Tested:**
- `npm test` with the Firestore emulator: 93 passed, 0 failed, 0 skipped
- In Chromium at phone width with made-up data, both languages, light and dark, with a simulated keyboard: crate, single bottles, discount on a crate, coupon limit, unplanned purchase, checkout, price history; all existing browser tests pass
- This version writing to the same data in turns with `einkaufsliste-15` and `einkaufsliste-20`: nothing lost
- Update from `einkaufsliste-20` and back: data unchanged

**Open:** Not tested on a real iPhone. The Albanian texts have not been checked by a native speaker, "Pfand" is not translated there.

**Roll back to:** `einkaufsliste-20` (commit `629e93e`)

## Version `einkaufsliste-20` – 2026-12-28

**Goal:** For an unknown item the department section opens by itself 0.7 seconds after typing. It pushed everything below it away by about 500 pixels, so a tap on a discount button could hit a department instead.

**Changed:**
- The department section still opens by itself, but a section that is already open further down stays where it is

**Files:** `js/app.js`, `sw.js`

**Data:** Unchanged.

**Tested:**
- Reproduced in `einkaufsliste-15` and `einkaufsliste-19`, gone in this version: discount and note, two phone widths, both languages, with and without animations
- `npm test` with the Firestore emulator: 86 passed, 0 failed, 0 skipped; all browser tests pass
- Update from `einkaufsliste-15` and back with made-up data: data unchanged

**Open:** Not tested on a real iPhone.

**Roll back to:** `einkaufsliste-19` (commit `f4c4897`)

## Version `einkaufsliste-19` – 2026-12-28

**Goal:** Stores hand out coupons for the whole purchase ("5 € off from 40 €"). They could not be entered, and nobody could see how much was missing to reach the minimum.

**Changed:**
- Each store has a link "coupon for the whole purchase" with amount, minimum purchase, week and, except at Aldi, whether it is activated in the app. One coupon per store and week
- The list shows the coupon below the store name with roughly how much is missing. Only that store's items count, not "Allgemein"
- Once the minimum is reached, the estimate and the store selection subtract the coupon
- Shopping mode shows the same in the header, there including the items from "Allgemein" to buy in this store
- Checkout: reminder to activate and show the coupon, or how much is missing. Only items in the cart count
- After a checkout where the coupon applied it is removed. Otherwise it disappears after its week

**Files:** `js/logik.js`, `js/app.js`, `js/ansichten/coupon.js` (new), `js/ansichten/liste.js`, `js/ansichten/einkauf.js`, `js/sprachen/de.js`, `js/sprachen/sq.js`, `css/style.css`, `sw.js`, `tests/coupon.test.js` (new)

**Data:** New optional field `coupons` inside each store. Existing stores are not changed until someone adds a coupon. Older versions do not show coupons but keep them when stores are saved. No new rules needed.

**Tested:**
- `npm test` with the Firestore emulator: 86 passed, 0 failed, 0 skipped
- In Chromium at phone width with made-up data, both languages, light and dark, with a simulated keyboard: adding, editing, deleting, both weeks, shopping, checkout, week change
- This version and `einkaufsliste-15` writing to the same data in turns: coupon kept
- All existing browser tests pass, except one run of the "Rette mich" test. The cause is an older problem, fixed in the next version

**Open:** Not tested on a real iPhone. The amount is an estimate: deposit and excluded goods are not known. The Albanian texts have not been checked by a native speaker.

**Roll back to:** `einkaufsliste-18` (commit `80554d8`)

## Version `einkaufsliste-18` – 2026-12-28

**Goal:** Offers like "33 % off each if you buy 2" could not be entered. The app showed the lower price even for a single piece.

**Changed:**
- Discount: new line "from how many pieces?" for offers and coupons, starting at 1, which changes nothing
- With enough pieces the discount counts for all of them. With too few, the normal price counts and the list shows a grey "from 2 pieces −33 %" with the price you would get
- At Aldi it works with the leaflet price. If the price of a single piece is unknown, the estimate uses the last one paid or says that a price is missing
- A coupon with too few pieces is not shown at the checkout
- Not offered for goods by weight or for "Rette mich"

**Files:** `js/logik.js`, `js/app.js`, `js/ansichten/formular.js`, `js/ansichten/einkauf.js`, `js/ansichten/teile.js`, `js/ansichten/verlauf.js`, `js/sprachen/de.js`, `js/sprachen/sq.js`, `css/style.css`, `sw.js`, `tests/rabatt.test.js`

**Data:** Two new item fields, `abMenge` (default 1) and `mengenPreis` (default `null`). Existing items are not changed. Older versions keep the fields but ignore them: they show the discount without the minimum quantity, and changing the quantity there does not update the price. With a percentage, this version corrects that when reading. No new rules needed.

**Tested:**
- `npm test` with the Firestore emulator: 82 passed, 0 failed, 0 skipped
- In Chromium at phone width with made-up data, both languages, light and dark: entering, editing, moving, shopping, checkout, price history; all existing browser tests pass
- This version and `einkaufsliste-15` writing to the same data in turns: nothing lost

**Open:** Not tested on a real iPhone. The Albanian texts have not been checked by a native speaker.

**Roll back to:** `einkaufsliste-17` (commit `c763be7`)

## Version `einkaufsliste-17` – 2026-12-28

**Goal:** The example in the name field should match what is on the shelf: eggs come in packs of 10, not 12.

**Changed:**
- Grey example text when adding an item now says 10 instead of 12, in German and Albanian

**Files:** `js/sprachen/de.js`, `js/sprachen/sq.js`, `sw.js`

**Data:** Unchanged.

**Tested:**
- `npm test`: 66 passed, 0 failed, 11 skipped (`firestore.rules`, not changed)
- Text checked in Chromium at phone width in both languages; all browser tests that run without the emulator pass

**Open:** Nothing.

**Roll back to:** `einkaufsliste-16` (commit `20b349d`)

## Version `einkaufsliste-16` – 2026-12-28

**Goal:** Aldi has no app coupons and its leaflet shows prices, not percentages, so those choices only got in the way there. Items reduced shortly before their best-before date ("Rette mich") can now be entered while shopping.

**Changed:**
- Aldi: only "no discount" and "offer" to choose from. No coupon, no freebie, no question about percent, no app field in the store settings
- Unplanned purchase, all stores: a small "Rette mich" link below the discount buttons. Aldi starts with 30 %, Lidl with 20 %, other stores with an empty field. If the sticker only shows the new price, the percentage can stay empty
- List, shopping mode and price history show "Rette mich −30 %"
- Not offered when planning ahead, because nobody knows then what will be reduced

**Files:** `js/logik.js`, `js/app.js`, `js/ansichten/formular.js`, `js/ansichten/einstellungen.js`, `js/ansichten/teile.js`, `js/sprachen/de.js`, `js/sprachen/sq.js`, `css/style.css`, `sw.js`, `tests/rabatt.test.js`

**Data:** New item field `rette` (default `false`), stored next to the existing type `angebot`. Older versions ignore it and show "offer −30 %". Aldi items already saved with a coupon or percentage stay as they are until someone changes them. Moving an item with a coupon or percentage to Aldi in the form removes that discount.

**Tested:**
- `npm test` with the Firestore emulator: 77 passed, 0 failed, 0 skipped
- In Chromium at phone width with made-up data, both languages, light and dark: Aldi, Lidl, Netto and Kaufland, items from before this update, moving an item to Aldi, editing afterwards; all existing browser tests pass
- Update from version 15 and going back to it: stored items unchanged both ways

**Open:** Not tested on a real iPhone. Albanian hint "skadon shpejt" needs a check by the owner.

**Roll back to:** `einkaufsliste-15` (commit `0d4ebb3`)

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
