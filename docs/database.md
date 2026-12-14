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

## Apply locally

1. Create a Supabase project.
2. Install the Supabase CLI.
3. Link this repository to the project.
4. Apply migrations with `supabase db push`.
5. Copy the project URL and publishable/anon key into `.env.local`.

The migration has not been applied to a hosted Supabase project yet. Do not treat the schema as deployed until the project is linked and migration status is verified.
