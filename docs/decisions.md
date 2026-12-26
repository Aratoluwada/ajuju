# Ajuju decisions

## Confirmed

| Area | Decision |
| --- | --- |
| Product name | Ajuju |
| Name meaning | Igbo for “question” (as supplied by the product owner) |
| Platform | Web-first; architecture supports future native clients |
| Frontend | Next.js + React + TypeScript |
| Backend | Supabase + PostgreSQL |
| Deployment target | Vercel |
| Minimum age | 6+ |
| Phase policy | Finish Phase 1 before expanding to later phases |
| Pin the Country mode | Live (Phase 3 remains its roadmap phase) |
| Higher or Lower mode | Knockout (Phase 2 remains its roadmap phase) |
| Product design | Owned by the product owner; engineering should not impose a visual direction |

## Proposed, not yet confirmed

- Daily leaderboard reset at 00:00 West Africa Time (WAT, UTC+1).
- Authentication providers: Google, email, and phone. The earlier clarification is still unanswered.
- Higher or Lower knockout details: simultaneous answer window, elimination for wrong/late/no answer, and last player standing wins.

## PRD schedule

- Phase 1: Memory Match, Tic Tac Toe, Rock Paper Scissors, Flag Rush, Capital Clash, Topic Trivia.
- Phase 2 includes Higher or Lower.
- Phase 3 includes Pin the Country.

Mode choices do not change release phases unless the product owner explicitly changes scope.

## Solo games (December 2026)

- The menu only offers modes that work. "Play with friends" returns when Stage 3 connects real rooms.
- Memory Match has no computer opponent, so it is offered as solo only.
- Memory Match move limits stay at 12 (Easy), 18 (Medium) and 26 (Hard) until tested with real players.
- Every quiz round has 10 questions, and unseen questions come first during a visit.

## Private rooms (December 2026)

- Rooms need an account. Guests see why and can sign up; the invited room is remembered for an hour in the same browser.
- An invite link is `/room/CODE`. Opening it never joins by itself: the player taps Join.
- Realtime only signals that a room changed. If it isn't available, the room refreshes every 4 seconds instead.

## Online matches (December 2026)

- Every game can be played with friends: 2 players for Tic-Tac-Toe, up to 8 for the rest.
- In Tic-Tac-Toe, turns last 30 seconds, and X starts with the host then swaps. Running out of time or leaving loses.
- Memory Match and Word Guess are races on the same cards or word. The quizzes and Rock Paper Scissors move together, round by round.
