# Ajuju architecture

## Direction

Ajuju is web-first, but its backend must remain client-agnostic so a future Android/iOS app can reuse it. Next.js is the web client and server-rendering layer; Supabase is the shared backend.

## System boundaries

- **Web client (Next.js):** rendering, navigation, input collection, and presentation. It never decides competitive outcomes.
- **Supabase Auth:** identity and session management.
- **PostgreSQL:** durable users, friendships, rooms, game records, points, leaderboard aggregates, moderation records, and audit data.
- **Supabase Realtime:** room presence and low-latency state notifications. Realtime messages are transport, not authority.
- **Trusted server operations:** Supabase Edge Functions and/or protected server-side handlers validate commands, enforce game rules, manage clocks, settle results, and award points.
- **Vercel:** web deployment.

## Authority model

The server owns room membership, room lifecycle, game configuration, random seeds, current turn/round, deadlines, accepted actions, scores, winners, and point awards. Clients send commands and render accepted state. Never accept a client-submitted winner, placement, total score, or point award.

Competitive mutations must be idempotent. A completed room must settle exactly once, even if a client retries or reconnects.

## Multiplayer lifecycle

1. Host creates a private room.
2. Server issues a short room code and invite token/link.
3. Players join and subscribe to room updates.
4. Host selects a Phase 1 game and settings.
5. Server validates readiness and starts the game.
6. Clients submit typed actions; server validates and broadcasts accepted state.
7. Server finalizes the result and awards points in one transaction.
8. Disconnected players have a 30-second reconnect window.
9. Empty, unstarted rooms expire after 15 minutes; finished rooms close 10 minutes after results.

## Modes and game rules

Shared multiplayer modes are Turn, Race, and Live. Game-specific rules live in isolated server-side game modules. Keep game state versioned and serializable so clients can recover after reconnecting.

Product decisions recorded:
- **Pin the Country:** Live (user decision; scheduled Phase 3).
- **Higher or Lower:** Knockout (user decision; scheduled Phase 2).

These decisions do not move either game into Phase 1.

## Phase 1 catalogue

- Memory Match
- Tic Tac Toe
- Rock Paper Scissors
- Flag Rush
- Capital Clash
- Topic Trivia

## Realtime and reliability

- Use database transactions/RPCs for state transitions that must be atomic.
- Use Realtime for notifying clients after a committed state change.
- Treat presence as advisory; confirm membership against the database.
- Keep payloads small and avoid sending hidden answers, random seeds, or server-only state to clients.
- Persist enough state to restore a running game after reconnect.
- Enforce deadlines using server timestamps, not client clocks.

## Security

- Enable Row Level Security on every user-facing table.
- Never ship the Supabase service-role key to a browser.
- Verify user identity on trusted server operations.
- Derive player identity from the authenticated session, not request payloads.
- Validate room membership and game phase for every action.
- Rate-limit room creation, joining, reactions, reports, and trivia generation.
- Keep invite tokens unguessable; room codes are discovery hints, not authorization secrets.
- No free-text room chat in Phase 1. Use fixed reactions and reporting/blocking controls.

## Mobile portability

The database schema, game command contracts, room state, scoring, and trusted game logic must not depend on Next.js request objects or browser APIs. This lets a future native client use the same Supabase backend.

## Open decisions

- Authentication providers: confirm Google, email, and/or phone before enabling providers.
- Leaderboard daily reset timezone: PRD defines weekly reset as Monday 00:00 WAT; confirm the daily boundary before implementation.
- Minimum age is set to 6+ by the product owner. Age-appropriate privacy, consent, and safeguarding requirements must be resolved before public launch.
- Confirm the licence and update cadence for the country dataset before geography games ship.
