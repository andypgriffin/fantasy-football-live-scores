import { SLEEPER_DATA_URL } from "../data/constants.js";
import { cachedGet, MINUTE } from "./http.js";

export interface PlayerProjection {
    points: number;
    /** The player's team that week, which can differ from their team today. */
    team: string | null;
}

interface SleeperProjection {
    player_id: string;
    team: string | null;
    stats: { pts_ppr?: number; pts_half_ppr?: number; pts_std?: number } | null;
}

const POSITIONS = ["QB", "RB", "WR", "TE", "K", "DEF"];

/**
 * Sleeper's projections for a week, using the scoring variant that matches the
 * league's points per reception. Returns null if they can't be loaded, so callers
 * can show "unknown" rather than an invented number.
 */
export async function getProjections(
    season: string,
    week: number,
    pointsPerReception: number
): Promise<Map<string, PlayerProjection> | null> {
    const field = pointsPerReception >= 1 ? "pts_ppr" : pointsPerReception > 0 ? "pts_half_ppr" : "pts_std";
    const positions = POSITIONS.map(p => `position[]=${p}`).join("&");
    const url = `${SLEEPER_DATA_URL}/projections/nfl/${season}/${week}?season_type=regular&${positions}`;

    try {
        const data = await cachedGet<SleeperProjection[]>(url, 5 * MINUTE);
        if (!Array.isArray(data) || data.length === 0) throw new Error("unexpected response format");
        return new Map(data.map(p => [p.player_id, { points: p.stats?.[field] ?? 0, team: p.team }]));
    } catch (error) {
        console.error(`Projections unavailable for ${season} week ${week}:`, error instanceof Error ? error.message : error);
        return null;
    }
}
