import { API_URL, KOOGLER_LAST_WEEK, LEAGUE_IDS } from "../data/constants.js";
import { cachedGet, HOUR, MINUTE } from "./http.js";

export interface NFLState {
    week: number;
    season: string;
    season_type: string; // 'pre' | 'regular' | 'post' | 'off'
    league_season: string;
}

export interface League {
    league_id: string;
    season: string;
    previous_league_id: string | null;
    settings: { playoff_teams: number; playoff_week_start: number };
    scoring_settings: { rec?: number };
}

export class BadRequestError extends Error {}

export function getNFLState(): Promise<NFLState> {
    return cachedGet(`${API_URL}/state/nfl`, MINUTE);
}

function getLeague(leagueId: string): Promise<League> {
    return cachedGet(`${API_URL}/league/${leagueId}`, HOUR);
}

/**
 * Sleeper creates a new league ID every season and only links backwards, so look
 * through the old league's members for a league that points back to it.
 */
async function findNextLeague(league: League): Promise<League | null> {
    const nextSeason = Number(league.season) + 1;
    const members = await cachedGet<{ user_id: string }[]>(`${API_URL}/league/${league.league_id}/users`, HOUR);
    for (const { user_id } of members) {
        const leagues = await cachedGet<League[] | null>(`${API_URL}/user/${user_id}/leagues/nfl/${nextSeason}`, HOUR);
        const next = leagues?.find(l => l.previous_league_id === league.league_id);
        if (next) return next;
    }
    return null;
}

/** The two seasons shown as tabs, newest first. */
export async function getSeasons(): Promise<League[]> {
    const state = await getNFLState();
    const newestKnown = Object.keys(LEAGUE_IDS).sort().at(-1)!;
    let current = await getLeague(LEAGUE_IDS[newestKnown]!);

    while (Number(current.season) < Number(state.league_season)) {
        const next = await findNextLeague(current);
        if (!next) break; // Not renewed yet: keep showing the most recent season
        current = next;
    }

    const hasPrevious = current.previous_league_id && current.previous_league_id !== "0";
    return hasPrevious ? [current, await getLeague(current.previous_league_id!)] : [current];
}

export async function resolveLeague(season?: string): Promise<{ league: League; seasons: string[] }> {
    const leagues = await getSeasons();
    const seasons = leagues.map(l => l.season);
    const league = season ? leagues.find(l => l.season === season) : leagues[0];
    if (!league) throw new BadRequestError(`Unknown season. Available: ${seasons.join(", ")}`);
    return { league, seasons };
}

/** The week to show by default. Stays on the final week once the fantasy season is over. */
export function getDefaultWeek(state: NFLState, season: string): number {
    if (season < state.season || state.season_type === "post") return KOOGLER_LAST_WEEK;
    if (state.season_type !== "regular") return 1;
    return Math.min(Math.max(state.week, 1), KOOGLER_LAST_WEEK);
}
