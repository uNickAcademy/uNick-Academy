# Memory release verification · 15 December 2026

- 29 included topics, 562 unique picture files, each 300 × 300 PNG.
- Numbers, Colours, Shapes, Time and Calendar excluded at the user's request.
- Original source PDF variants consolidated by topic; revised decks used where available.
- Every exported image has source/page/row provenance and SHA256 in crop-audit.json.
- All topics visually reviewed; three embedded-text corrections documented separately.
- Local PostgreSQL tests passed: topic sizes, two copies per picture, credentials,
  joins, host rights, hidden-card protection, turn order, mismatch timing, repeated
  clicks, duplicate concurrent requests, scoring, finish, replay, stale-round and
  malformed-input handling, anonymous RPC and private-table isolation.
- Four shared-engine tests passed, including offline reconstruction without losing
  visible cards or scores.
- Independent desktop host and mobile guest passed a complete local browser round,
  live scores, results, replay, out-of-turn blocking and guest restrictions.
- Offline continuation and offline refresh passed. Adding local players passed.
- 320px layout and 200% root text size passed without horizontal page overflow.
- WCAG A/AA automated checks passed on home, topic picker, lobby, game and results.
- Two browser clients completed a real Supabase game, with five mismatches, server
  turn changes, final score total eight, host replay and player reconnect.

Initial production deployment: READY, commit 4e9e36a, deployment dpl_9N58EZBYEiUiS6BAWe37Ss1AZ8V2.
The public https://unick-academy.pl/games two-player check passed: room 3Q5C,
five mismatches, server turn changes, final score total eight, host replay and reconnect.

Optional legacy-table grant revocation was rejected by automatic approval review
because other clients might still use it. No legacy grants were changed.
The new game uses isolated private tables and its own credential-validated RPC.

Final mobile refinement: 64 Food pictures / 128-card board passed scrolling with
pinned turn/scores, no page overflow, automated WCAG checks, offline refresh and
flipping a cached 300px picture. A concurrent reception-access update was preserved.
