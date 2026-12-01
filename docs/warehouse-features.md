# Crate workshop

Open **Player desk → Crate workshop**. The workshop uses Sokoban rules. The porter can walk onto an empty tile or push one crate into an empty tile. A delivery finishes when every crate occupies a loading bay.

| # | Player feature | Where to use it | Acceptance evidence |
|---|---|---|---|
| 1 | Play a six-room delivery campaign and track cleared rooms | Delivery routes → choose a room | Model proves that all six rooms have legal solutions. Browser finishes Counter service and finds it marked delivered. |
| 2 | Replay a dated, procedurally generated dispatch | Delivery routes → Dispatch date | The generator reverses legal pushes from a solved board. Model checks multiple years, a leap day, layout variation and solvability. Browser reopens a dated dispatch. |
| 3 | Navigate directly to a chosen floor tile | Tap the warehouse floor | Walking search routes around walls and crates. Walking never pushes a crate. |
| 4 | Plan and execute a selected crate’s delivery around obstacles | Select a crate and destination on the floor, or use the labeled destination controls | Model verifies that every other crate stays in place. Browser plans and completes a delivery. |
| 5 | Rewind a move, redo it or branch onto a different route | Route controls | Browser verifies redo availability and its removal after a different move. The attempt stores both the route and the cursor. |
| 6 | Save and restore a named room’s mid-run checkpoint across visits | Set checkpoint → reload → Restore checkpoint | Browser restores the exact pre-push position and finishes. |
| 7 | Find a minimum-push solution and play one suggested push at a time | Find minimum pushes → Play the next push | Search explores pushes by depth and reconstructs a legal walking path. Tests distinguish a solved route, impossible position and search limit. |
| 8 | Diagnose dead squares and stranded crates | Mark dead squares | Reverse reachability marks impossible crate positions. Model verifies a stranded corner and a viable loading bay. |
| 9 | Keep personal records under two scoring criteria | Finish a room → Personal routes | Validated finishes are ranked independently by fewest pushes and fewest moves. Both records can be replayed. |
| 10 | Race a personal record move for move | Race push record | Browser checks the record overlay and progress comparison after starting a new branch. |
| 11 | Inspect a recorded solve at any move | Watch push record or Watch move record → Replay move | The viewer rebuilds the board and push count at the selected frame. Browser steps a real winning replay. |
| 12 | Practice the rest of a puzzle from a recorded position | Replay viewer → Practice from this move | Browser forks a replay and completes the new attempt from that frame. |
| 13 | Exchange a complete replay with another player | Finish → Share solved replay | A link contains the room and move sequence. Opening it validates every move and the winning position. |
| 14 | Paint and retain a custom warehouse layout | Build a room → Paint tile → select a cell | The editor supports walls, crates, goals, the porter and occupied goals. Browser paints a tile and recovers the draft after reload. |
| 15 | Edit or import Sokoban board notation | Board notation | The parser accepts standard occupied-goal symbols, verifies dimensions, counts and connected floor space, and reports malformed layouts. |
| 16 | Remix room geometry while preserving puzzle mechanics | Remix current room → Rotate blueprint or Mirror blueprint | Model verifies every campaign room retains its minimum push count under both transforms. |
| 17 | Certify and publish a playable blueprint to a local shelf | Verify blueprint → Save verified room → Your verified rooms | A legal solution is required to save. Browser opens and completes a custom room from the shelf. |
| 18 | Share an independently playable custom room for playtesting and remixing | Verified blueprint → Share blueprint | Share URLs encode the complete board and title. The receiving player can play immediately or copy the board to their own editor. |

Verification lives in `tests/warehouse.test.ts` and `e2e/warehouse.spec.ts`. The editor accepts 4–10 tiles per side and up to four crates. The solver reports when it reaches its search budget. Saved rooms and records are browser-local. Shared URLs contain only the selected puzzle and optional replay.
