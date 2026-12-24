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
| `leave_room(code)` | Leaves. The host role passes on if needed |

Rules:

- A player is in one room at a time.
- A waiting room closes 15 minutes after the last visit.
- A player shows as away after 45 seconds and loses their place after 5 minutes.
- A host who is away for 3 minutes hands over to someone who is present.
- Leaving a started game keeps the place for 30 seconds.
- Limits: 10 new rooms in 10 minutes, and 10 wrong codes in 5 minutes.

There is no background job. The time rules run whenever someone uses the room.

Realtime publishes only `rooms`. When a room's `version` changes, clients call `get_room` for the latest state. Helper functions live in the `private` schema, which clients can't reach.

## Apply locally

1. Create a Supabase project.
2. Install the Supabase CLI.
3. Link this repository to the project.
4. Apply migrations with `supabase db push`.
5. Copy the project URL and publishable/anon key into `.env.local`.

The first three migrations are in the hosted project's history. Check `supabase migration list` before applying new ones.
