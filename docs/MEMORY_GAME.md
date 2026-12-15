# uNick Memory

One static page, plain HTML/CSS/JavaScript. No build step, framework or browser SDK.

29 active topics / 550 pictures. Every picture in the selected topic appears exactly twice.
Excluded by request: Numbers, Colours, Shapes, Time and Calendar.

## Run locally

The complete no-build development package, original PDF extractor, local server and
visual QA artifacts are saved in the companion `uNick Graphics/games` workspace.
From that folder, Node.js 22+: `node server/server.mjs`, then open
`http://127.0.0.1:8787/games`. Its local room data is never deployed.
This repository keeps the production static files, database migration and tests.

## Production

Static files live in the Academy site's `public/games` directory. `config.js` uses
the existing Supabase project's `memory_command` RPC. Its publishable key is public;
player credentials are separate random capabilities kept in browser localStorage.

`supabase/migrations/20261215093454_memory_transactional_rooms_v2.sql` defines the isolated `memory_private` schema, exact topic IDs
and transactional room API. Every action locks one room row. The server validates
topic, name, host rights, current turn, round and card index. Face-down identities
and other players' credentials are never returned. Private tables have RLS and no
client table grants. Default-deny RLS is intentional; the credential-validating
function is the only access path. Room codes are invitations, not private passwords.

Rooms expire after six hours without a game action. Expired data is cleared on the
next create request. Maximum 12 players per room; 2,000 stored active rooms. Do not
collect sensitive information in names. A first name or nickname is sufficient.

The original legacy `public.memory_rooms` table remains unchanged. Automatic review
blocked optional retirement because other clients might still use it. The new game
never accesses that store; retiring it needs separate compatibility review and approval.

## Offline behaviour

A failed connection pauses this client's online room. “Play on this device” creates
a separate local continuation with the same players, points and visible cards.
Only unknown positions are reshuffled. It never writes local progress back into
the online room. The selected topic is preloaded and cached. The service worker
caches the shell and topic thumbnails, supports offline reload, and never caches
room requests. Unvisited topic pictures need an initial internet connection.

Solo practice is supported. In local mode add players in the lobby and pass the
device on each turn. The host can help an absent player skip an untouched turn.

## Artwork and review

`scripts/prepare_assets.py` extracts the illustration panels from the existing PDF
decks, removes PDF text, trims white margins and fits each illustration inside a
300 × 300 PNG with consistent padding. Original PDFs remain unchanged. The revised
decks are used where available. Three source illustrations had embedded raster text;
`scripts/text-cleanups` contains constrained edits removing “Sorry”, a calculator
zero and watch numerals. Source artwork, poses and framing were preserved.

`public/games/topics.json` is the canonical browser catalogue. `docs/MEMORY_CROP_AUDIT.json` records
source/page/row, crop bounds and final SHA256 for every exported card. Review sample
sheets at `/games/review/index.html`; every topic also has a sheet showing every picture.
To add a topic, extend the extractor, regenerate topics and update the database
catalogue together. Never silently shorten the deck or mix topics.

## Verification

`node --test tests/memory/engine.test.mjs` verifies turn and offline rules.
`tests/memory/sql.mjs` verifies the PostgreSQL implementation with test-only PGlite.
The companion workspace `tests/browser.mjs` runs Playwright with isolated host/guest contexts and axe checks.
Playwright, PGlite and axe are temporary development dependencies, not app dependencies.
No test credentials or room data should be committed or deployed.

On phones, the score strip stays pinned while scrolling large boards and repeats
the current turn. The horizontal player list can be focused and scrolled by keyboard.

## Food topics

Fruit & Vegetables: 29 pairs / 58 cards. Food: 35 pairs / 70 cards, including
drinks and all remaining food pictures. Together they use every original Food
illustration once. The original 64-pair Food topic is archived from the picker
and retained for existing rooms and saved games. Archived entries are also
excluded from topic counts and keyboard navigation. New catalogue rows are in
`supabase/seeds/memory-food-topics.sql`. The crop source images are unchanged.

The materials-page Games tile uses the existing waving uNickorn at
`/games/assets/unickorn.png`; it no longer references the removed preview file.

Quantities is archived from the game picker; existing rooms and saved games can
still finish. Flashcards without an active game: Colours, Numbers, Shapes, Time
and Calendar, and Quantities. The flashcard catalogue itself is unchanged.
