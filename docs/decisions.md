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
