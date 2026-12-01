# Discovery desk and play journal

Open **Player desk** in the portal navigation. All local-history tools read the passport events generated during actual play. Browser-local data stays on the device unless the player uses an explicit export or share control.

| # | Capability | Where to use it | Behavioral evidence |
|---|---|---|---|
| D1 | Explainable recommendations weighted by plays, saved games and taste votes | Discovery desk → For you | Recommendations unit case checks cross-game affinity and the named reason |
| D2 | Pairwise taste training with balanced exposure, unseen matchups and reversible votes | Taste training | Recommendations unit case and persisted vote browser journey |
| D3 | Timed game snoozes with automatic expiry and early restoration across recommendations | For you → Snooze a week | Snoozes unit case and reload/restore browser journey |
| D4 | Side-by-side cabinet comparison including personal play counts and differences-only mode | Compare | Comparison browser journey checks a shared lineup and identical-row suppression |
| D5 | Portable comparison links that rebuild the selected lineup on another browser | Compare → Share comparison | Comparison link unit case and direct-link browser journey reject duplicate and unavailable slugs |
| D6 | Similar-game search using weighted shared tags, category, mood and session length | Similar games | Similarity unit case and reference-selection browser journey |
| D7 | Catalog coverage by category, with direct launches into unplayed games | Explore → Unplayed by category | Coverage unit case and browser launch of an unplayed puzzle |
| D8 | Rediscovery queue ordered by inactivity with adjustable absence threshold | Explore → Rediscover past games | Rediscovery unit case verifies real starts and time boundaries |
| D9 | Daily no-repeat discovery deck with eligibility constraints and persistent draw history | Discovery draw | Seeded draw unit case and draw/reload browser journey |
| J1 | Searchable round explorer matching actual starts to results, with mode, outcome, date and keyword filters | Play journal → Rounds | Journal join/filter unit case and archive-backed browser journey |
| J2 | Per-round personal notes searchable alongside game names and results | Rounds → Add note | Journal browser journey writes a note, searches it and reloads |
| J3 | Downloadable CSV of the filtered rounds and notes, with spreadsheet-safe escaping | Rounds → Export filtered CSV | CSV unit case and browser download inspection |
| J4 | Monthly UTC activity calendar with drilldown into the selected day’s rounds | Calendar → an active date | Leap-year/calendar unit case and date drilldown browser journey |
| J5 | Reconstruction of play sittings with adjustable idle threshold and expandable timeline | Sittings | Idle-gap unit case and browser grouping assertions |
| J6 | Equal-window comparison of finishes, active days, completion and breadth | Performance → Compare periods | Period comparison unit case covers exact interval boundaries |
| J7 | Score timeline and record progression respecting each game’s score direction and tiebreakers | Performance → Score progression | Record timeline unit case and records-only browser journey |
| J8 | Head-to-head comparison of two runs of the same game, including numeric margin and duration | Performance → Compare two rounds | Comparison unit case and lower-is-better browser result |
| J9 | Daily debrief pairing official and practice bests by seed date with an exact replay link | Daily practice | Seed debrief unit case and dated link browser assertion |
| J10 | Portable journal backup and staged, idempotent merge preserving existing notes and runs | Backup → Preview journal file → Merge missing records | Archive validation/conflict unit case and repeated file import browser journey |

Unit cases live in `tests/player-desk.test.ts`. Browser journeys live in `e2e/player-desk.spec.ts`.
