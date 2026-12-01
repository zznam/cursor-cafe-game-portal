# Challenge Studio acceptance
Open **Challenge Studio** at `/challenges`. Runs use this browser’s existing passport records. Starting a run takes a baseline. Opening a game alone earns nothing. Multiple active runs may track the same new round independently. Run history and records stay on the device; sharing transmits a blueprint only.

The engine tests live in `tests/challenges.test.ts`. The browser checks in `e2e/challenges.spec.ts` include a relay completed through actual Phaser interactions. Both suites use the regular portal activity format.

| # | Player workflow | Acceptance evidence |
|---|---|---|
| 1 | **Serial game relays.** Preview Opening double, start, and follow the active game link. A round can clear one stage and older sessions cannot clear a new run. | Unit “relay advances”; browser “authored relay advances” uses two actual games. |
| 2 | **Score-target trials.** Choose a minimum score or maximum rotations, strokes or time according to the game. Qualifying finishes clear the stage. | Unit “score trials respect”; browser “score contracts and attempt budgets”. |
| 3 | **Genre expeditions.** Genre hopper counts distinct categories and offers the remaining genres after each stamp. | Unit “genre expedition needs distinct categories”. |
| 4 | **Consecutive-day training.** A return stage counts UTC days, tolerates multiple sessions on a day and resets after a missed day. | Unit “daily streak resets on a gap”. |
| 5 | **Timed sprints.** Start Stack sprint or build a timed route. The run clock persists on reload and ignores late finishes. | Unit “sprints complete at the deadline”. |
| 6 | **Route authoring.** Build up to eight ordered stages, restrict their games, change their order, and preview or edit an independent blueprint before play. | Unit “blueprint builder rules”; browser “authored relay advances”. |
| 7 | **Portable challenge exchange.** Copy the complete link and import it in another browser. Unicode titles and stage rules round-trip. Invalid payloads and unavailable games receive actionable errors. | Unit “portable exchange”; browser “authored relay advances” checks invalid/valid imports. |
| 8 | **Checkpoint forks.** From a reached checkpoint start a separate attempt at that stage without inheriting credit or changing the original. | Unit “checkpoint forks”; browser “authored relay advances”. |
| 9 | **Run history and retries.** Filter previous runs by outcome, inspect their checkpoint logs and start clean retries. Retirement freezes an attempt while preserving its history. | Units “checkpoint forks” and “history merges”; browser “authored relay advances”. |
| 10 | **Date archive.** Select a current or historical UTC date and play its reproducible rotation of games in order. | Units “date archives are deterministic” and “UTC streaks and dated archives” cover leap days and year boundaries; browser “date archive and personalized generators”. |
| 11 | **Personal-record challenges.** A record stage snapshots the player’s earlier best, accepts an initial finish for new players and compares tie-break scores. | Unit “personal best trials freeze”. |
| 12 | **Cumulative score banks.** Accumulate points across independent finished rounds in one game. Duplicate results contribute once. | Unit “score banks count independent finishes”. |
| 13 | **Consecutive-hit drills.** Reach a target on successive finishes. A miss breaks the combo and later hits begin a fresh chain. | Unit “consecutive-hit drills reset”. |
| 14 | **Daily-only campaigns.** Follow the current Daily Brew from a daily stage. Normal play and dated practice runs receive no credit. | Unit “daily goals require an eligible current daily”. |
| 15 | **First-discovery hunts.** Select a pool of games and earn new stamps. The run excludes historical stamps and disables impossible discovery starts with an explanation. | Unit “discovery goals exclude historically stamped games”. |
| 16 | **Adaptive training routes.** Generate a route from the player’s least-played games, drawing each stop from a different genre. | Unit “training chooses underplayed genres”; browser “date archive and personalized generators”. |
| 17 | **Ghost racing.** Race a completed run’s own split times and receive an ahead, behind or matched comparison at each checkpoint. | Unit “split ghosts start fresh”; browser “authored relay advances”. |
| 18 | **Limited-attempt contracts.** Play One shot or set an attempt budget. A started round spends an attempt and unrelated games spend none. A final open attempt can finish in its game tab, or the player can retire it and retry. | Unit “attempt contracts allow their final finish”; browser “score contracts and attempt budgets”. |
| 19 | **Session-budget route planning.** Generate a playable route that fits estimated session lengths, a selected genre and touch requirements. Impossible combinations offer recovery. | Unit “break planner obeys estimated minutes”; browser “date archive and personalized generators”. |

Starting and retiring runs writes independent records. Cross-tab notifications merge those records; corrupt entries are skipped individually. The multi-tab browser check and the “history merges” unit exercise these behaviors.
