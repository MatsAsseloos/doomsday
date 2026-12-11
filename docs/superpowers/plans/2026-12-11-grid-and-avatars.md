# Grid Layout and Character Avatars Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace sideways-scrolling phase rows with foldable grids, and let each person pick a unique Marvel character as their profile picture.

**Architecture:** The page stays one `index.html`; the Apps Script `Code.gs` gains a `pic` column and two actions. Server logic is tested in Node by running the real `Code.gs` against an in-memory sheet (`tests/harness.js`); the page is checked in the browser against a local server built on the same harness.

**Tech Stack:** Vanilla HTML/CSS/JS, Google Apps Script, Node 26 (`node:test`) for tests, Wikipedia API for character images.

**Spec:** `docs/superpowers/specs/2026-12-11-grid-and-avatars-design.md`

## Global Constraints

- UI text in English; chat with Mats in Dutch.
- Character ids (exact, 29): `ironman cap thor hulk widow hawkeye spidey panther strange wanda vision marvel antman wasp falcon bucky starlord gamora groot rocket loki thanos deadpool wolverine shangchi msmarvel moonknight fury doom`.
- One character per person; first come, first served.
- Data sheet columns, in order: `name, updated, seen, id, pin, pic`.
- Images hotlinked from `upload.wikimedia.org`; a failed image falls back to the coloured letter.
- The web app URL must not change: redeploy via Manage deployments → New version.

## Review Focus

- A tick saved from a page that doesn't know about pictures must keep the person's `pic` (every row write carries `pic`). → Task 1 test `save keeps pic`.
- Two people grab the same character at nearly the same time → second gets `taken`. → Task 1 test `second claim is taken`.
- A deleted profile frees its character. → Task 1 test `delete frees character`.
- A rename keeps the picture. → Task 1 test `rename keeps pic`.
- Old rows with only 5 columns read as `pic: ''`. → Task 1 test `old rows have empty pic`.

---

### Task 1: Server pictures (Code.gs + test harness)

**Files:**
- Create: `tests/harness.js` (fake SpreadsheetApp/Properties/Utilities/Lock/ContentService; `load(codePath, seedRows) -> { post(obj) -> object, get() -> object, rows() -> any[][] }`), lifted from scratchpad `mock/server.js`
- Create: `tests/sync.test.js`
- Modify: `Code.gs` (HEAD, loadRows, writeRow callers, readPeople, handle)

**Interfaces:**
- Produces: `CHARS` array of the 29 ids in Code.gs; people objects `{id, name, seen, pic}`; actions `{action:'avatar', id, pin, pic}` and admin `{action:'clearpic', id, pin, target}`; errors `taken`, `pic`.

- [ ] **Step 1: Write failing tests in `tests/sync.test.js`**

```js
test('avatar sets pic', ...)              // create Bob, avatar 'thor' → get().people Bob.pic === 'thor'
test('unknown pic rejected', ...)         // avatar 'batman' → {ok:false, error:'pic'}
test('second claim is taken', ...)        // Bob thor, Ann thor → Ann {ok:false,error:'taken'}
test('same person can switch', ...)       // Bob thor then hulk → ok, thor free
test('empty pic clears own', ...)         // avatar '' → pic ''
test('save keeps pic', ...)               // Bob thor, save seen ['im1'] → pic still 'thor'
test('rename keeps pic', ...)             // Mats renames Bob → pic 'thor'
test('delete frees character', ...)       // Mats deletes Bob → Ann can take thor
test('clearpic admin only', ...)          // Ann clearpic Bob → error 'admin'; Mats clearpic → Bob.pic ''
test('old rows have empty pic', ...)      // seed ['Lisa','',''] → people Lisa.pic === ''
```

- [ ] **Step 2:** Run `node --test tests/` → FAIL (no `pic` field).
- [ ] **Step 3:** In `Code.gs`: `HEAD` gains `'pic'`; header upgrade checks column 6; `loadRows` reads `pic: String(v[5]||'')`; every `writeRow` passes the row's `pic` as the 6th value; `readPeople` returns `pic`; add `avatar` (needs logged-in me; `pic===''` or in `CHARS`; reject if another row has it) and `clearpic` (admin, like `resetpin`).
- [ ] **Step 4:** Run `node --test tests/` → all PASS.
- [ ] **Step 5:** Commit `feat: character pictures in sync script`.

### Task 2: Character images

**Files:**
- Create: `tools/char-images.py` (one-off: Wikipedia `pageimages` lookup, `pilicense=any`, prints the JS map)
- Modify: `index.html` — add `const CHARS=[[id,'Name','wiki path'],...]` next to `IMG`

**Interfaces:**
- Produces: `CHARS` (same 29 ids, same order as Code.gs), `charPic(id) -> url|null`.

- [ ] **Step 1:** Run the tool with a 1 s delay between requests; prefer MCU character articles (e.g. "Tony Stark (Marvel Cinematic Universe)"), fall back to the comics article.
- [ ] **Step 2:** Check every id has an image and the face sits in the top of the picture; for any without, pick another article and note it.
- [ ] **Step 3:** Paste the map into `index.html`; `node -e` parse check of the script passes.
- [ ] **Step 4:** Commit `feat: character image list`.

### Task 3: Grid layout with folding phases

**Files:**
- Modify: `index.html` (shelf CSS, shelf markup, shelves click handler)

- [ ] **Step 1:** `.row` becomes `display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr))` (150px min from 700px wide); `.row.wide` uses `minmax(160px,1fr)` (240px from 700px). Remove scroll-snap, negative margins and the `.nav` arrows.
- [ ] **Step 2:** Section header becomes a `<button class="sh" aria-expanded>`; clicking toggles `.shelf.fold` (hides `.row`). On first `update()` only, shelves with all titles watched get `fold`.
- [ ] **Step 3:** Browser check at 375px and 1280px: 3 posters per row on phone, no sideways scroll anywhere (`document.documentElement.scrollWidth <= innerWidth`), folding works, ticking the last title of a phase does not fold it.
- [ ] **Step 4:** Commit `feat: poster grid with foldable phases`.

### Task 4: Avatar UI

**Files:**
- Modify: `index.html`

**Interfaces:**
- Consumes: people `pic` (Task 1), `CHARS`/`charPic` (Task 2).
- Produces: `avatarHTML(person, sizeClass) -> string` used by top avatar, picker profiles, crew faces, admin rows.

- [ ] **Step 1:** `avatarHTML` renders `<img>` of the character (object-fit:cover, object-position top) inside the existing circle; on image error the letter shows.
- [ ] **Step 2:** Top avatar click opens a small menu: "Change picture", "Switch profile".
- [ ] **Step 3:** "Change picture" opens a dialog grid of all 29; taken ones dimmed with the owner's name and not clickable; own current one marked; "No picture" option. Choosing calls `api({action:'avatar',id,pin,pic})`; `taken` shows "Someone just took that one."
- [ ] **Step 4:** Manage panel rows get a "Clear picture" button (`clearpic`) when that person has one.
- [ ] **Step 5:** Browser check against the local harness server (two profiles): pick, switch, taken, clear by admin, fallback letter when an image URL is broken.
- [ ] **Step 6:** Commit `feat: pick a character as profile picture`.

### Task 5: Ship

- [ ] **Step 1:** Mats pastes `Code.gs` into Apps Script and saves; deploy Manage deployments → edit → New version.
- [ ] **Step 2:** `curl` GET on the /exec URL shows `pic` on every person.
- [ ] **Step 3:** Push; wait for Pages; open live site at 375px: grid shows, no console errors.
- [ ] **Step 4:** Mats picks a picture on the live site; it shows in the crew row.
