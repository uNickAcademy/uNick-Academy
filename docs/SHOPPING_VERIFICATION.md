# Shopping List verification

- 227 unique retail objects from the existing flashcards; source image paths verified. Every inclusion and exclusion has an audit entry.
- Local engine tests passed for 2, 3, 4, 5 and 6 players: 48 unique objects, eight disjoint targets each, hit/miss turns, repeated clicks, stale turn prevention, replay, and fair offline reconstruction preserving observed positions and collections.
- PostgreSQL tests passed complete games for all supported player counts, with hidden positions, host/credential checks, shared reveal settlement, full wins, fresh 48-item replays, rotated starter and direct-table denial.
- Six independent local browser players completed a full memory-only round in 60 turns and reached an eight-item winner; shared replay dealt fresh stock. A local refresh edge case was fixed and separately verified offline, at 320px and enlarged text, with an accessible list dialog.
- Home and three-game chooser passed all-image checks at 320/390/540/768/1024/1440px. Automated WCAG A/AA checks passed home, rules, lobby, active desktop/mobile boards, results and the offline list dialog. This does not replace a full manual screen-reader audit.
- Live backend verified with separate player credentials and a masked 48-card board. No Shopping findings in the database security advisor.
- Release verification uses `scripts/shopping/browser.mjs` against the published page, plus public navigation checks. Final results are saved in the authoring workspace release report.

The first public six-browser check completed the game, fresh replay and local continuation, then found a production-only offline-navigation issue with cached redirects. The worker now caches the canonical page, prioritises its current cache, strips redirect flags from fallback HTML and preserves existing picture caches during activation. Client room links use the canonical URL. Final public checks verify this path after release.
