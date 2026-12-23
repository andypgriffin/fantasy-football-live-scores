import { SLEEPER_DATA_URL } from "../data/constants.js";
import { cachedGet, SECOND } from "./http.js";
import type { NFLState } from "./seasons.js";

export type GameStatus = "not_started" | "live" | "finished";
export type WeekStatus = "upcoming" | "live" | "final";

export interface TeamGame {
    status: GameStatus;
    opponent: string;
    /** Regulation seconds left. Only known for live games, and only when ESPN responds. */
    secondsRemaining?: number;
}

export interface WeekGames {
    status: WeekStatus;
    byTeam: Map<string, TeamGame>;
}

interface ScheduledGame {
    week: number;
    status: string; // 'pre_game' | 'in_game' | 'complete' | ...
    home: string;
    away: string;
}

const GAME_SECONDS = 3600;
const ESPN_SCOREBOARD = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard";
const ESPN_TO_SLEEPER: Record<string, string> = { WSH: "WAS" };

function toGameStatus(status: string): GameStatus {
    if (status === "complete" || status.startsWith("cancel")) return "finished";
    if (status === "pre_game" || status === "postponed") return "not_started";
    return "live";
}

/** Sleeper has no game clock, so take it from ESPN. Optional: returns nothing on failure. */
async function getClocks(season: string, week: number): Promise<Map<string, number>> {
    const clocks = new Map<string, number>();
    try {
        const board = await cachedGet(`${ESPN_SCOREBOARD}?seasontype=2&week=${week}&dates=${season}`, 20 * SECOND);
        for (const event of board.events ?? []) {
            const { period, clock, type } = event.status;
            if (type?.state !== "in") continue;
            const remaining = period > 4 ? 0 : (4 - period) * 900 + clock;
            for (const { team } of event.competitions[0].competitors) {
                clocks.set(ESPN_TO_SLEEPER[team.abbreviation] ?? team.abbreviation, remaining);
            }
        }
    } catch (error) {
        console.warn("Game clocks unavailable:", error instanceof Error ? error.message : error);
    }
    return clocks;
}

function isPastWeek(state: NFLState, season: string, week: number): boolean {
    if (season !== state.season) return season < state.season;
    return state.season_type === "post" || (state.season_type === "regular" && state.week > week);
}

export async function getWeekGames(state: NFLState, season: string, week: number): Promise<WeekGames> {
    const past = isPastWeek(state, season, week);
    let games: ScheduledGame[] = [];
    try {
        const schedule = await cachedGet<ScheduledGame[]>(`${SLEEPER_DATA_URL}/schedule/nfl/regular/${season}`, 30 * SECOND);
        games = schedule.filter(game => game.week === week);
    } catch (error) {
        console.warn("NFL schedule unavailable:", error instanceof Error ? error.message : error);
    }

    const statuses = games.map(game => (past ? "finished" : toGameStatus(game.status)));
    const clocks = statuses.includes("live") ? await getClocks(season, week) : new Map<string, number>();

    const byTeam = new Map<string, TeamGame>();
    games.forEach((game, i) => {
        for (const [team, opponent] of [[game.home, game.away], [game.away, game.home]] as const) {
            const secondsRemaining = clocks.get(team);
            byTeam.set(team, {
                status: statuses[i]!,
                opponent,
                ...(secondsRemaining !== undefined && { secondsRemaining }),
            });
        }
    });

    let status: WeekStatus;
    if (past) status = "final";
    else if (games.length === 0) status = state.season === season && state.week === week ? "live" : "upcoming";
    else if (statuses.every(s => s === "finished")) status = "final";
    else if (statuses.every(s => s === "not_started")) status = "upcoming";
    else status = "live";

    return { status, byTeam };
}

/** Expected final score for a player: points so far plus the projection for the time left. */
export function liveProjection(points: number, projection: number, game: TeamGame | undefined): number {
    if (!game || game.status === "not_started") return projection;
    if (game.status === "finished") return points;
    if (game.secondsRemaining === undefined) return Math.max(points, projection);
    return points + projection * (game.secondsRemaining / GAME_SECONDS);
}
