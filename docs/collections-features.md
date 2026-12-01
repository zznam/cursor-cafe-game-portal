# Collections and session planning

Open **Player desk → Collections**, or visit `/collections`. Shelves and session history stay in this browser. The catalog supplies game titles, platform support, cover art and duration estimates. The passport supplies observed round starts and results.

The browser checks are in `e2e/collections.spec.ts`. The model checks are in `tests/collections.test.ts`.

| # | Player outcome | Reachable interaction | Behavioral check |
|---|---|---|---|
| 1 | Keep named, ordered shelves of hand-picked games | Your shelves → New collection → Hand-picked. Add or remove individual games. | Browser, “manual shelves combine favorites…” creates a shelf, changes its contents and reloads. |
| 2 | Keep a shelf up to date automatically | New collection → Smart shelf. Combine category, mood, maximum round length, touch support and unplayed status. | Browser, “smart shelves can be searched…” saves rules. Model, “catalog rules, favorites…” confirms membership recalculates as passport data changes. |
| 3 | Bring an existing Favorites list into a collection | Add games → Add browser favorites | Browser, “manual shelves combine favorites…” saves 2048 in the catalog before importing. Model verifies legacy IDs, unknown IDs and duplicates. |
| 4 | Add a filtered catalog selection in one action | Add games → enter a keyword or rules → Add all matches | Browser, “manual shelves combine favorites…” adds two matching Snake games together. |
| 5 | Arrange the order for a planned playthrough | Use a game's Move up or Move down button | Browser, “manual shelves combine favorites…” checks the new first game before and after a reload. Model checks order bounds. |
| 6 | Freeze a live smart shelf into an independently editable collection | Smart shelf rules → Save editable snapshot | Browser, “smart shelves can be searched…” opens the snapshot. Model verifies its members remain fixed when passport data changes. |
| 7 | Find a shelf by a game inside it | Find a shelf or game | Browser, “smart shelves can be searched…” finds the sampler by Coffee Connections. Model covers title, shelf name and unavailable slug lookup. |
| 8 | Compare two collections | Compare collections → Compare with | Browser, “smart shelves can be searched…” inspects the difference. Model verifies left-only, right-only and shared games. |
| 9 | Combine the missing games from another shelf, preserving order | In a hand-picked shelf's comparison choose Add missing games | Browser, “smart shelves can be searched…” verifies the difference reaches zero. Model checks the ordered union. |
| 10 | Clear a shelf from the workspace and recover it later | Manage collection → Archive collection. Open Archived shelves → Restore. | Browser, “manual shelves combine favorites…” restores the saved games in order. |
| 11 | Move a collection between browsers as a portable recipe | Share collection recipe → copy its text. On the destination, Import a recipe → Preview import → Import collection. | Browser, “recipe import previews…” exports a real shelf and rejects malformed input before accepting valid content. Model validates size, version, shape and slug format. |
| 12 | Reconcile a repeat import with local changes | Preview and import a recipe with an existing shelf name | Browser, “recipe import previews…” imports twice. Model verifies order-preserving manual reconciliation, archived restoration and idempotent smart-rule conflicts. |
| 13 | Track which games on a shelf have been played | Read coverage and Played labels on the selected shelf | Browser, “session planner optimizes…” starts a real Phaser round, then returns to the shelf and verifies its coverage. |
| 14 | Preserve a game reference when the catalog temporarily loses it | Import a manual recipe containing an unavailable slug. Inspect the shelf and its session preview. | Browser, “recipe import previews…” verifies the reference remains visible and unplayable while the queue excludes it. |
| 15 | Resume a persistent ordered play queue | Plan a session → Use shelf order → Start session. Return to Session planner after navigating or reloading. | Browser, “session planner optimizes…” reloads a modified queue and launches its next game. |
| 16 | Fit games into a break with a hard length and game limit | Session planner → Fit a time budget → choose minutes and maximum games. Optionally restrict touch support and unplayed games. | Browser exercises the constrained preview. Model, “time-budget optimizer…” verifies exact occupancy, count tie-breaking, feasibility and untimed game exclusion. |
| 17 | Shuffle a session without immediately repeating its opening game | Select Shuffle games, then Reshuffle queue. A new shuffle also accounts for the last finished session on this shelf. | Browser verifies the opening changes; model verifies the permutation and single-game behavior. |
| 18 | Advance progress from a real round | Launch the next game, press Play in its player, then return | Browser, “session planner optimizes…” verifies the played count after a real canvas starts. Model rejects bare launches, old rounds, duplicate runs and unrelated results. |
| 19 | Change course during a session | Move to end postpones the next game. Skip this game retains a skipped record for the recap. | Browser exercises both commands before a reload. Model checks the resulting order and status. |
| 20 | Review a completed or shortened session | After all queue entries, or via Finish session early, choose Save session recap. Open Session history. | Browser verifies real-round and skip counts. Model verifies paired recorded scores and excludes later rounds. |
| 21 | Replay a past session's full route | Session history → Replay session | Browser verifies that the original four games form a fresh queue after a three-game follow-up. |
| 22 | Branch to a follow-up containing only games still unplayed | Session history → Plan unfinished games | Browser verifies a three-game follow-up from a four-game queue with one observed play. Model verifies the specific unplayed and skipped slugs. |

The opening screen also offers an editable four-game café sampler. Storage failures leave a usable in-tab workspace with recipe export. Browser coverage includes this fallback.
