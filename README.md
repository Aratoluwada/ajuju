# Ajuju

A web-first multiplayer games platform built around playing with friends.

## Engineering stack

- **Web:** Next.js 16 (App Router), React, TypeScript
- **Backend:** Supabase (PostgreSQL, Auth, Realtime, Edge Functions)
- **Deployment:** PXXL Space (runtime compatibility validation pending)
- **Source control:** GitHub

The backend is designed around server-authoritative game sessions so a future native client can reuse the same authentication, room, game, scoring, and leaderboard APIs.

## Product principles

- Friends-first private rooms; no public stranger matchmaking in Phase 1.
- Server-authoritative rooms, moves, timers, results, and points.
- Realtime updates with reconnect support.
- No free-text room chat in the first release; use fixed reactions.
- Design and visual direction are intentionally left open for the product designer.

## Phase 1 scope

Phase 1 is the multiplayer foundation and launch catalogue defined in the Product Requirements Document:

- Memory Match
- Tic Tac Toe
- Rock Paper Scissors
- Flag Rush
- Capital Clash
- Topic Trivia

Core platform work: accounts, friends, invite links and room codes, points, global/per-game/friends leaderboards, reactions, and moderation basics.

Later-phase games remain out of Phase 1 unless the product owner explicitly changes the roadmap. In particular, Higher or Lower is Phase 2 and Pin the Country is Phase 3 in the current PRD. Their chosen modes are recorded in the architecture decisions, not treated as Phase 1 scope.

## Local development

Requirements: Node.js 20.9+ and npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Set the Supabase project URL and publishable/anon key in `.env.local`. Never expose a Supabase service-role key in browser code.

## Architecture

See [docs/architecture.md](docs/architecture.md) and [docs/decisions.md](docs/decisions.md).

## Current status

Engineering foundation and first gameplay primitives are in place: Supabase schema/RLS, trusted room create/join RPCs, room lifecycle contracts, scoring constants, and initial Tic Tac Toe and Rock Paper Scissors rules. The first game-first web UI is implemented. Local solo gameplay is available for all six Phase 1 games: Memory Match, Tic-Tac-Toe, Rock Paper Scissors, Flag Rush, Capital Clash, and Topic Trivia. Word Guess and Football Trivia are additional solo games. Friends/multiplayer integration, authoritative scoring, and progression systems remain in progress.
