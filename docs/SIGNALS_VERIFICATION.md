# Signals verification · 15 December 2026

- 192 concrete word cards; 181 with multiple senses; eight domains of 24 entries.
- Local PostgreSQL tests passed: 25 unique balanced words, independent 9-target/3-danger keys, 15 shared targets, role and host restrictions, credential validation, clue forms, green/neutral/danger transitions, repeat guesses, full win, replay, no immediate word repeats, final chance, anonymous RPC and private-table isolation.
- Two independent browser contexts passed a complete mission, private-key presentation, invalid clue feedback, synchronised guesses, after-round meanings/examples, host-only replay and automatic reconnection.
- 320px layout and 200% root text passed without horizontal page overflow. Automated WCAG A/AA checks passed home, rules, lobby, private-key board, mobile guessing and word review. This does not substitute for a full manual screen-reader audit.
- Real shared Supabase backend verified with separate player credentials, matching boards and isolated keys. Active responses omit definitions and the other key; finished responses include word review. No Signals findings in the database security advisor.
- Release check: after deployment, verify `/games/library`, `/games/signals`, the materials links and existing Memory publicly. Deployment results are recorded in the release report.
