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

- **Solo games:** all six Phase 1 games are playable (Memory Match, Tic-Tac-Toe, Rock Paper Scissors, Flag Rush, Capital Clash, Topic Trivia), plus two extras (Word Guess, Football Trivia).
- **Accounts:** email sign-up, onboarding and guest access are connected to Supabase.
- **Multiplayer:** all eight games can be played live with friends in rooms (2 to 8 players, 2 for Tic-Tac-Toe).
- **Levels:** quizzes, Memory Match, Word Guess and the Tic-Tac-Toe computer have five, from very easy to very hard.
- **Race against time:** every quiz can be played as 10 questions in 30 or 60 seconds, alone or in a room.
- **Leaderboards:** one per game and one for all games, weekly and all-time. Points come only from `private.award_points` in the database.
- **Your questions:** members can write, paste or upload quizzes and play them in a room. There is no AI in the app.
- **Stickers, avatars and question of the day:** saved in the browser for guests and to the profile for members. They are for fun only and never count as points.

## Tournaments

A host makes a tournament at `/tournaments/new` and shares `/t/CODE`. The link preview is a picture drawn by `/t/CODE/card`.

- **Live together:** up to 50 people play one game when the host presses start.
- **Play anytime:** up to 200 people get the same questions, in a different order, and one try each. The best score wins when time runs out.
- **Knockout:** up to 64 people play in pairs. A game starts when both have tapped ready. If only one shows up before the round ends, they go through. Three draws are settled by a coin.

Games are played in ordinary rooms, so answers, clocks and points follow the same rules. A host who wrote the questions can't play their own quiz. Everything is in `supabase/migrations/20261229120000_tournaments.sql`.

## Sound

Two drum loops (menus and games) and one file of short effects live in `public/sound/v1`. `scripts/build-sounds.py` makes them all from scratch, so there is nothing to license. `src/lib/sound.ts` plays them. Browsers only allow sound after a tap, so nothing is heard before that. Players can mute everything from any game, or turn off music and effects separately on the Me screen. If a sound changes, use a new folder such as `v2`, because browsers keep the old one for a year.

## Safety and running the app

- Sign-up asks for a month and year of birth, which is never saved. Under-13s play as guests, and 13 to 17s confirm that a parent or guardian agreed.
- Members can report a player from a leaderboard or a room. A nickname reported by three different players is hidden until an admin checks it.
- `/admin` shows reports and app errors. It answers "not found" to everyone who isn't listed in `private.admins`. Add someone in the Supabase SQL editor: `insert into private.admins select id from auth.users where email = '...'`.
- Crashes in the browser and on the server are saved by `log_error`, without names, emails, room codes or ids.
- `/privacy` and `/terms` stay hidden until `CONTACT_EMAIL` in `src/lib/site.ts` is filled in.

## Game content

Questions live in `src/lib/content/`, separate from the game screens. To add a trivia or football question, add one row with a level from 1 to 5, the question, the right answer, three wrong answers and a short fact. Answers are shuffled automatically. Then run `scripts/build-online-content.mjs` to make the migration that updates the database, because online and ranked games read their questions from there.

Flag images come from [flag-icons](https://github.com/lipis/flag-icons) (MIT), brand logos from [Simple Icons](https://simpleicons.org) (CC0) and the Word Guess dictionary from [word-list](https://github.com/sindresorhus/word-list) (MIT). Brand logos remain trademarks of their owners.
