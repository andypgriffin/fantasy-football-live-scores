import { jest } from '@jest/globals';
import axios from 'axios';
import { clearCache } from '../src/sleeper/http.js';

export const LEAGUE_2026 = '1389721079664095232';
export const LEAGUE_2025 = '1252641737180991488';

export interface World {
    state: { week: number; season: string; season_type: string; league_season: string };
    /** Status of every game, by week */
    games: Record<number, string[]>;
    /** First URL fragment that matches wins; an Error value makes the request fail */
    overrides: [string, any][];
}

export const league = (season: string, id: string, previous: string | null) => ({
    league_id: id,
    season,
    previous_league_id: previous,
    settings: { playoff_teams: 4, playoff_week_start: 16 },
    scoring_settings: { rec: 0.5 },
});

/** Roster n finished nth, except 8, 9 and 10, which tie on record and are split by points (9 and 10 by decimals). */
const rosters = Array.from({ length: 10 }, (_, i) => ({
    roster_id: i + 1,
    owner_id: `u${i + 1}`,
    settings: {
        wins: i < 7 ? 14 - i : 5, losses: i < 7 ? 1 + i : 10, ties: 0,
        fpts: i === 7 ? 1600 : 1500, fpts_decimal: i === 8 ? 80 : 20,
    },
}));

const matchupIds = [1, 2, 2, 1, 3, 4, 4, 3, null, null];

/** Everyone starts player p{roster}; week 16 scores 100 + roster, week 17 scores 50 for all but roster 9 (60). */
const matchups = (week: number) => rosters.map(({ roster_id }, i) => {
    const points = week === 16 ? 100 + roster_id : roster_id === 9 ? 60 : 50;
    return { roster_id, matchup_id: matchupIds[i], points, starters: [`p${roster_id}`, '0'], players_points: { [`p${roster_id}`]: points } };
});

/** Replaces axios.get with a small fake Sleeper + ESPN. Returns the list of requested URLs. */
export function mockSleeper(world: World): string[] {
    clearCache();
    const urls: string[] = [];

    const respond = (url: string): any => {
        const override = world.overrides.find(([fragment]) => url.includes(fragment));
        if (override) return override[1];
        if (url.endsWith('/state/nfl')) return world.state;
        if (url.includes('/schedule/')) {
            return Object.entries(world.games).flatMap(([week, statuses]) =>
                statuses.map((status, i) => ({ week: Number(week), status, home: `H${i}`, away: `A${i}` })));
        }
        if (url.includes('/projections/')) {
            return rosters.map(r => ({ player_id: `p${r.roster_id}`, team: 'H0', stats: { pts_ppr: 99, pts_half_ppr: 20 } }));
        }
        if (url.endsWith('/players/nfl')) {
            return Object.fromEntries(rosters.map(r =>
                [`p${r.roster_id}`, { first_name: 'Player', last_name: `${r.roster_id}`, position: 'RB', team: 'OLD' }]));
        }
        const matchup = url.match(/\/matchups\/(\d+)$/);
        if (matchup) return matchups(Number(matchup[1]));
        if (url.endsWith('/rosters')) return rosters;
        if (url.endsWith('/users')) return rosters.map(r => ({ user_id: r.owner_id, display_name: `Team${r.roster_id}`, avatar: null }));
        if (url.endsWith('/winners_bracket')) return [{ r: 1, t1: 1, t2: 4 }, { r: 1, t1: 2, t2: 3 }, { r: 2, p: 1, t1: 1, t2: 4 }, { r: 2, p: 3, t1: 2, t2: 3 }];
        if (url.endsWith('/losers_bracket')) return [{ r: 2, p: 1, t1: 5, t2: 8 }, { r: 2, p: 3, t1: 6, t2: 7 }];
        if (url.endsWith(`/league/${LEAGUE_2026}`)) return league('2026', LEAGUE_2026, LEAGUE_2025);
        if (url.endsWith(`/league/${LEAGUE_2025}`)) return league('2025', LEAGUE_2025, null);
        return new Error(`Unexpected URL: ${url}`);
    };

    jest.spyOn(axios, 'get').mockImplementation(async (url: string) => {
        urls.push(url);
        const data = respond(url);
        if (data instanceof Error) throw data;
        return { data } as any;
    });
    return urls;
}

export const inWeek = (week: number, games: World['games'], overrides: World['overrides'] = []): World => ({
    state: { week, season: '2026', season_type: 'regular', league_season: '2026' },
    games,
    overrides,
});
