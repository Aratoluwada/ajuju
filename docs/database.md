# Database foundation

The first migration is `supabase/migrations/0001_initial_schema.sql`.

## Main tables

- `profiles`: public-facing player profile fields only. Auth email and phone remain in Supabase Auth.
- `friendships`: directional friend requests and accepted relationships.
- `player_blocks`: block relationships.
- `rooms` and `room_members`: private room lifecycle and membership.
- `game_sessions`: authoritative game state; not directly readable by client sessions.
- `room_events`: ordered, room-safe events for realtime subscribers.
- `game_results`: finalized per-player results; server-only.
- `point_ledger`: immutable, idempotent point awards; server-only.
- `room_reactions`: fixed reactions only.
- `player_reports`: player safety reports.

## Security model

RLS is enabled on every table. Client policies are deliberately read-focused. Room creation/joining, ready-state changes, game actions, game state, friendship mutations, result settlement, and point awards must be implemented as trusted server operations.

Never use the service-role key in browser code. Trusted operations must derive the player ID from the verified session, validate room membership and game phase, and use database transactions for competitive state transitions.

## Private rooms

Clients never write to room tables. They call these functions, which need a signed-in player with a finished profile:

| Function | What it does |
|---|---|
| `create_room(game)` | Makes a room, with the caller as host |
| `join_room(code)` | Joins or reconnects. Returns `{"error": "not_found"}` for a wrong code |
| `get_room(code)` | Returns the room to its members, and marks the caller as present |
| `set_ready(code, ready)` | Changes the caller's ready state |
| `start_room(code)` | Host only. Needs two or more players, with everyone else present and ready |
| `play_move(code, match, move)` | Sends a move. Returns the room with the updated match |
| `set_room_option(code, option)` | Host only. Sets the topic, card theme or number of rounds |
| `leave_room(code)` | Leaves, which forfeits a match in progress. The host role passes on if needed |

Rules:

- A player is in one room at a time.
- A waiting room closes 15 minutes after the last visit.
- A player shows as away after 45 seconds and loses their place after 5 minutes.
- A host who is away for 3 minutes hands over to someone who is present.
- Limits: 10 new rooms in 10 minutes, and 10 wrong codes in 5 minutes.

There is no background job. The time rules run whenever someone uses the room.

Realtime publishes only `rooms`. When a room's `version` changes, clients call `get_room` for the latest state. Helper functions live in the `private` schema, which clients can't reach.

## Matches

The database owns the board, turns, clock, result and points. A match is a `game_sessions` row, and the room snapshot includes the latest one.

- Every turn or question has a deadline, plus 2 seconds for slow connections. The next visit after a deadline moves the match on, so no background job is needed.
- When a match ends, the room goes back to waiting. The same ready and start steps begin the next one.
- Points: first 50, second 30, third 20, others 10, everyone tied 25, leaving 0. Each match is settled once.
- `private.match_view` decides what each player sees. Answers, picks, cards and words stay out until they are revealed.

| Game | Players | How it's won |
|---|---|---|
| Tic-Tac-Toe | 2 | Three in a row. 30 seconds a turn; running out of time or leaving loses |
| Rock Paper Scissors | 2 to 8 | One point for each player you beat, over 3, 5 or 10 rounds |
| Flag Rush, Capital Clash, Topic Trivia, Football Trivia | 2 to 8 | Most correct out of 10, then fastest answers |
| Memory Match | 2 to 8 | First to find all 8 pairs, or most pairs after 3 minutes |
| Word Guess | 2 to 8 | Fewest tries, then fastest. 4 minutes |

If someone leaves a game of three or more, the others carry on.

Online questions and words come from `private.quiz_questions` and `private.word_answers`, which are copies of `src/lib/content`. After changing that content, run `scripts/build-online-content.mjs` and add its output as a new migration.

To add a game, give it rules in `private.game_rules`, then add it to `private.new_match`, `private.match_view`, `private.check_clock`, `private.leave_match` and `public.play_move`.

## Apply locally

1. Create a Supabase project.
2. Install the Supabase CLI.
3. Link this repository to the project.
4. Apply migrations with `supabase db push`.
5. Copy the project URL and publishable/anon key into `.env.local`.

The first three migrations are in the hosted project's history. Check `supabase migration list` before applying new ones.
