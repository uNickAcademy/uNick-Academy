# Signals

A cooperative word-association game for two teens or adults, designed for B2+ English practice. The shared board has 25 words; each player receives a different private key. Review the exact 25 mission words and their English meanings first. Both players mark themselves ready before their secret keys appear. Then give one English word and a number, alternate roles, and find 15 targets together. Nine turns by default; eleven for practice. Danger ends the mission. When turns run out, players may make final guesses without new clues; one miss ends the round.

## Vocabulary

192 original entries across eight editorial domains, 24 each. Concrete nouns anchor the deck; 181 entries include a second sense. Familiar headwords are intentional: the challenge is connecting meanings in English, not deciphering abstract business vocabulary. B2+ describes the activity and associations, not an independently certified CEFR classification of every headword. Meanings and examples are original editorial copy, available in the vocabulary check before each mission and again after the round.

Edit `scripts/signals/words-source.txt` (word, definition, example, second definition, second example, separated by pipes), then run `python3 scripts/signals/build-deck.py`. This validates uniqueness, domain coverage and multiple-sense coverage, and generates the word bank, deck metadata and SQL seed. Publish seed changes through a new Supabase migration. Both players judge English usage and fair associations; the server checks clue format and common forms of unrevealed board words, rather than claiming automatic language recognition.

## Architecture

- `/games/library` chooses Memory or Signals. Existing Memory remains at `/games`.
- `/games/signals`: static HTML/CSS/ES modules, no client build or new runtime dependency.
- `app.mjs`: session, polling and actions; `views.mjs`: escaped markup; `api.mjs`: transport.
- `signals_private`: isolated word bank and rooms with RLS and no direct anonymous table access. A public invoker RPC calls a private, fixed-search-path engine that validates a random player capability for every room action. Tokens are stored hashed in the database; a player's browser stores only their own credential. Room codes alone cannot read a key.
- Row locking serialises moves. Responses expose only the requesting player's key, with definitions available during preparation and after completion. Both keys are exposed only after completion. Starting or replaying a round opens vocabulary preparation; the exact board stays fixed when both players become ready. Repeated ready requests are idempotent and only mark the requesting player. Old clients can finish their existing flow; new clients opt into preparation. Starting a new round excludes the previous board. A board contains three or four words from each domain.
- Polling every second; reconnection pauses moves to protect private information and prevent divergent play. Separate screens and a shared connection are required. No same-device offline fallback, because showing both keys would reveal the puzzle.
- Rooms close after six hours without a move; expired rooms are removed when a room is created. The store caps active rooms at 2,000. Current status is not a permanent learning record. Player names should be nicknames; no accounts or contact details are collected for this game.

## Verification

Development tools stay outside `public` and are not deployed. Local tests use PGlite 0.6.3, Playwright 1.62.1 and @axe-core/playwright 4.14.1 from a temporary package directory. The environment variables `SIGNALS_PGLITE_MODULE`, `SIGNALS_PLAYWRIGHT_MODULE` and `SIGNALS_AXE_MODULE` can point at installed module entrypoints.

- `node scripts/signals/sql.mjs`: transitions, credentials, private projections, key distributions, replay, final chance and table isolation.
- `node scripts/signals/dev-server.mjs`: isolated ephemeral local engine at port 8788.
- `node scripts/signals/browser.mjs`: independent desktop/mobile players, complete win, review, replay, reconnection, small screens and automated WCAG checks. Set `SIGNALS_BASE_URL` to test a deployed page. Screenshots go to `docs/signals/review` (local only).

Future word packs can use the existing domain field. Add packs only when players need that choice; keep one simple default deck for now.

## Branding

The home hero uses an original uNickorn agent illustration derived from the established mascot reference, with transparent WebP variants at 480/768px. The existing approved Academy wordmark is reused unchanged. The large illustration appears on the welcome screen, with a small guide during vocabulary preparation; the word board stays clear. The image prompt and original PNG are retained in the authoring workspace under `generated_images/unickorn-secret-agent-v1*`.

The approved logo and an explicit Academy home link (`/`, the main website) live in the static header of the chooser, Memory and Signals, outside the per-step application content. In-game reset controls are labelled Game home. Shared navigation styles are in `public/games/navigation.css`; Memory caches them and the logo for offline use.
