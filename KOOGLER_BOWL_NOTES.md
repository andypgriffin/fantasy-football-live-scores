# Koogler Bowl: fixes and maintenance notes

The app exists because Sleeper doesn't show the 9th vs 10th place matchup (weeks 16 + 17 combined).

## Fixes, December 2026

- [x] **Hardcoded season.** The league is now found automatically each year (`src/sleeper/seasons.ts`).
- [x] **Games marked final before kickoff.** Status came from the day of the week. It now comes from Sleeper's NFL schedule.
- [x] **Made-up projections.** The old URL returned empty data, so numbers were derived from player IDs. Now uses Sleeper's real half-PPR projections, and shows "–" if they can't be loaded.
- [x] **Results disappearing after week 17.** The default view stays on week 17 until the next season's league exists.
- [x] **Season tabs.** This season and last season, with champion and Koogler Bowl loser. Linkable, e.g. `/#2025`.
- [x] **Playoff names.** Championship, 3rd Place, etc. from Sleeper's brackets.
- [x] **Tests.** The old suite (38 of 53 failing) was replaced; `npm test` passes.
- [x] **Smaller fixes.** Decimals in points and tiebreaks, finished players on 0 showing their projection, phone layout, open cards collapsing on refresh. Removed the Debug button and `/api/projections/test`.
- [x] **Production out of date.** It was last deployed on 2025-12-19, by hand. See Deploying.

## Open items

- **Check during a live game.** Not yet seen with real in-progress games: Sleeper's in-progress status value (anything unrecognised is treated as live) and the ESPN clock. First chance: HOU @ PHI, Thursday 2026-12-24, 8:15pm ET.
- **Duplicate Vercel project.** `fantasy-football-live-scores` (no `-3278`) deploys the same repo, without analytics. The league has the `-3278` link, so that's the one to keep.

## Deploying

The site is https://fantasy-football-live-scores-3278.vercel.app (Vercel project `fantasy-football-live-scores-3278`). It's connected to GitHub, so pushing to `main` deploys it. Run the tests first, because whatever is pushed goes live.

To undo a bad deploy, use Instant Rollback on that project in the Vercel dashboard. The Vercel CLI in this folder is linked to the duplicate project, so `vercel --prod` and `vercel rollback` don't touch the league's site.

Visitor numbers are under Analytics in the Vercel dashboard. The script tags are in the head of `public/index.html`; plain HTML needs no package. Vercel only serves the script on deploys made after analytics is enabled for that project.

## How things work

- **Finding the league:** Sleeper only links a league to the previous year's. Starting from the newest ID in `LEAGUE_IDS`, the app searches members' leagues for one whose `previous_league_id` matches. If the league is recreated instead of renewed in Sleeper, that link is missing and the ID must be added by hand.
- **Headlines:** the jokes are in `src/api/headlines.ts`, grouped by situation. Add a line to a list to add a joke. Inside jokes about specific people are in the second list there, keyed by Sleeper name, so update the key if someone renames their account. The headline changes with the situation, leader or a big game, otherwise every half hour; final ones stay put. The server picks it from the clock and the score, so everyone sees the same one. Each joke has one half-hour slot in a 7-hour cycle, so it can't repeat sooner than that (except in short lists like ties). To set a headline for a particular time, add it to `SCHEDULED_HEADLINES` in the same file. Real names and nicknames are in `src/data/owners.ts`.
- **Two tabs only:** the current league and the one before it. "Last season" moves forward on its own.
- **Weeks 16 and 17 are fixed** in `constants.ts`. Check them if the league's `playoff_week_start` changes from 16.
- **Exactly 9th vs 10th:** assumes a 10-team league.

## API gotchas

- `api.sleeper.app/v1/projections/...` returns empty objects. Use the same path without `/v1`.
- `/schedule/nfl/regular/{season}` (no `/v1`) has each game's status but no clock. The clock comes from ESPN's scoreboard, which calls Washington `WSH`, not `WAS`. Without it, a live player's projection is the higher of their points and original projection.
- These Sleeper and ESPN endpoints are undocumented and could change.
- Season points are split into `fpts` and `fpts_decimal`.
- `matchup_id` is null for teams Sleeper gives no opponent, and for everyone before a round is set.
- Today's player data has today's team. For past weeks, use the team in the projections data.

## Testing

- `npm test` runs against a fake Sleeper in `tests/helpers.ts`.
- `jest.mock` doesn't work with this project's ES modules. Use `jest.spyOn(axios, 'get')`.
