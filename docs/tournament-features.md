# Tournament director

Open **Tournaments** at `/tournaments`. A host chooses a catalog game, enters the players in seed order, then runs matches on shared stations. The host records the score or forfeit after each match. Events and their undo history are saved in the current browser. Download a backup to move an event to a different device.

## Host workflows

The model checks are in `tests/tournaments.test.ts`. The three browser journeys in `e2e/tournaments.spec.ts` exercise the public route with the seeded catalog.

| Host workflow | How to use and verify it |
| --- | --- |
| Seeded elimination | Choose **Seeded knockout**. Strong seeds occupy opposite sides of the bracket, and empty slots advance as byes. The knockout model check verifies the exact five-player bracket and champion. |
| Round-robin league | Choose **Round robin** for a meeting between every pair. The round-robin check verifies every field size from 2 to 16, including each odd-field rest. |
| Swiss competition | Choose **Swiss** and a round count. Finishing one round opens the next. The matching algorithm prioritizes rotating byes, avoiding repeat opponents and pairing players close on points. The Swiss model and browser checks exercise advancement, repeat avoidance, and byes. |
| Balanced doubles | Enter an even roster and choose **Balanced doubles**. Highest and lowest seeds form the first team. The league browser journey tracks the resulting partnership through its schedule and standings. |
| Low-score competition | Choose **Lower time or strokes wins** to run a timed or golf-style competition. Record time consistently in whole units, such as seconds. The low-score model check and Swiss browser journey use this rule. |
| Multi-station scheduling | Set a local start time, a station count, and minutes per match. Matches fill available stations in waves before the next round starts. A model check verifies station and entrant collision freedom. |
| Individual itinerary | Select a player or doubles pair in **Entrant itinerary** to see their matches, stations, start times, and byes. The league browser journey filters to one team. |
| Printable round sheet | Select the round and use **Print match sheet**. Print styling retains the event, selected fixtures, and blank score lines for ready matches. The league browser journey verifies the filtered print view. |
| Match scoring and standings | Choose **Record result**. League draws earn one point apiece. Knockout and championship ties require a tiebreak. League and knockout browser journeys exercise both outcomes. |
| Walkover adjudication | Open **Forfeits and score removal** in the result editor. The opponent wins without an invented scoring margin. The doubles model check verifies the points and score fields. |
| Championship playoff | Enable **Championship match between the top two** for a league or Swiss event. Qualifying points, score difference, score for and initial seed determine its entrants. The league browser journey plays the final to completion. |
| Bronze match | Enable the third-place match in a knockout event with four or more entrants. The two semifinal losers play for third independently of the championship. The knockout browser journey records both medal matches. |
| Result correction | Use **Edit result** or **Remove result**. Future matches are recomputed, and saved scores survive only when both seeded opponents still match in the same fixture. The model checks preserve unaffected results and clear changed knockout, playoff, and Swiss fixtures. |
| Undo a score edit | **Undo last score change** restores the entire prior board, including previously recorded dependent results. The knockout browser journey reverses a correction after both medal matches. |
| Export a standings table | **Download standings CSV** includes rank, team, points, wins, draws, losses, byes, score for and score against. Tests check the downloaded file and spreadsheet-safe handling of unusual names. |
| Recover or transfer an event | **Back up event** downloads a versioned JSON file. **Restore event backup** validates scores against the schedule and opens a separate saved event. The knockout journey checks a real download and upload, rejects an invalid file, and verifies the recovered champion. |
| Replay with the same roster | **Set up rematch** pre-fills names, rules, game, and station settings. Start it with fresh scores and a new start time. The browser journey checks roster carryover, an empty result board, and the original saved event. |
