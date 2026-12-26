# Supabase setup for Ajuju

This repository contains these database migrations:

- `0001_initial_schema.sql`: player profiles, friends/blocks, rooms, memberships, game sessions, results, points, reactions and reports, with Row Level Security.
- `0002_room_rpcs.sql`: authenticated room creation and room joining functions.
- `20261220234041_tighten_function_execute_grants.sql`: keeps the room functions limited to signed-in players.
- `20261224170000_account_management.sql`: records the profile grants, adds `delete_my_account`, and keeps rooms when their host deletes their account.
- `20261224181500_private_rooms.sql`: the private room functions described in `docs/database.md`.
- `20261224190000_online_tic_tac_toe.sql`: server-run Tic-Tac-Toe matches, results and points.
- `20261224200000_online_content.sql`: quiz questions and word answers for online matches (generated).
- `20261224200500_online_games.sql`: online rules for the other seven games.

## 1. Link the CLI to the hosted project

Install the Supabase CLI, then run:

```bash
supabase login
supabase link --project-ref wktkqlglmmyvtaidhtgr
```

The project reference above comes from the configured project URL:
`https://wktkqlglmmyvtaidhtgr.supabase.co`.

## 2. Review and apply migrations

Before applying migrations to a live project, inspect both SQL files and take a database backup. Then run:

```bash
supabase db push
```

The command applies pending migrations in timestamp/name order. Do not run the SQL manually and then also push the same migrations through the CLI, because that can leave migration history out of sync.

After pushing, inspect the Supabase Table Editor and Database Functions page. Confirm the profile trigger, RLS policies, `create_room` and `join_room` exist.

## 3. Configure Supabase Auth

In Supabase Dashboard → Authentication → URL Configuration:

- Site URL: `https://ajuju.pxxlspace.cv`
- Redirect URL: `https://ajuju.pxxlspace.cv/auth/callback`
- Local development redirect: `http://localhost:3000/auth/callback`

Email/password signup is enabled in the project configuration. Keep email confirmation enabled for the hosted app. Configure the email provider's sender and templates before inviting real players.

## 4. Configure PXXL environment variables

Set these as server/build environment variables in the PXXL project and redeploy:

```env
NEXT_PUBLIC_SUPABASE_URL=https://wktkqlglmmyvtaidhtgr.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

The publishable key is safe for browser use when Row Level Security is correctly enabled. Never put the service-role key in a `NEXT_PUBLIC_*` variable or browser code.

## 5. First account smoke test

1. Open `/signup` and create a test account.
2. Confirm the email using the link delivered by Supabase.
3. Finish onboarding with a display name and unique username.
4. Confirm the account enters the game library.
5. Log out, log back in at `/login`, and confirm the profile remains.
6. In Supabase, confirm the auth user has a matching `public.profiles` row.

## Before inviting real players

- Turn on leaked-password protection in Authentication settings.
- Connect your own email sender (SMTP). Supabase's built-in sender is only meant for testing.
- Apply the account management migration. Until then, "Delete my account" shows an error and deletes nothing.

## Current implementation boundary

Sign-up, login, password reset, onboarding, profile editing and account deletion are connected. Room creation and joining are not connected to the interface yet.
