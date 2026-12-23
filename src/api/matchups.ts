import { KOOGLER_LAST_WEEK } from "../data/constants.js";
import {
    getMatchupDetails as getDetails, getRosters, getUsers, processLiveScores, rankRosters, seasonPoints, userFor, winPercentage,
} from "../sleeper/live-scoring.js";
import type { MatchupDetails, MatchupTeam, Roster } from "../sleeper/live-scoring.js";
import type { WeekStatus } from "../sleeper/games.js";
import { getDefaultWeek, getNFLState, resolveLeague } from "../sleeper/seasons.js";

export interface TeamSummary {
    name: string;
    avatar: string | null;
    points: number;
    record: string;
}

export interface MatchupSummary {
    matchup_id: number;
    week: number;
    label: string;
    team1: TeamSummary;
    team2: TeamSummary;
    status: WeekStatus;
    is_custom_playoff: boolean;
    winner?: "team1" | "team2" | "tie";
}

export interface MatchupsResponse {
    season: string;
    /** Seasons available to view, newest first. */
    seasons: string[];
    week: number;
    matchups: MatchupSummary[];
    /** Set once the final week is over. A name is null if that matchup tied or is missing. */
    results: { champion: string | null; koogler_loser: string | null } | null;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function recordOf({ settings: { wins, losses, ties } }: Roster): string {
    return `${wins}-${losses}${ties > 0 ? `-${ties}` : ""}`;
}

function summarizeTeam(team: MatchupTeam): TeamSummary {
    return {
        name: team.user.display_name,
        avatar: team.user.avatar,
        points: round2(team.points),
        record: recordOf(team.roster),
    };
}

export async function getMatchupsView(season?: string, week?: number): Promise<MatchupsResponse> {
    const { league, seasons } = await resolveLeague(season);
    const shownWeek = week ?? getDefaultWeek(await getNFLState(), league.season);

    const matchups = (await processLiveScores(league, shownWeek)).map((matchup): MatchupSummary => {
        const team1 = summarizeTeam(matchup.team1);
        const team2 = summarizeTeam(matchup.team2);
        const winner = team1.points === team2.points ? "tie" : team1.points > team2.points ? "team1" : "team2";
        return {
            matchup_id: matchup.matchup_id,
            week: matchup.week,
            label: matchup.label,
            team1,
            team2,
            status: matchup.status,
            is_custom_playoff: matchup.is_custom_playoff,
            ...(matchup.status === "final" && { winner }),
        };
    });

    return { season: league.season, seasons, week: shownWeek, matchups, results: getResults(shownWeek, matchups) };
}

function getResults(week: number, matchups: MatchupSummary[]): MatchupsResponse["results"] {
    if (week !== KOOGLER_LAST_WEEK || !matchups.length || matchups.some(m => m.status !== "final")) return null;
    const championship = matchups.find(m => m.label === "Championship");
    const koogler = matchups.find(m => m.is_custom_playoff);
    const pick = (m: MatchupSummary | undefined, side: "winner" | "loser") => {
        if (!m?.winner || m.winner === "tie") return null;
        return (m.winner === "team1") === (side === "winner") ? m.team1.name : m.team2.name;
    };
    return { champion: pick(championship, "winner"), koogler_loser: pick(koogler, "loser") };
}

export async function getMatchupDetails(matchupId: number, season?: string, week?: number): Promise<MatchupDetails | null> {
    const { league } = await resolveLeague(season);
    return getDetails(league, matchupId, week ?? getDefaultWeek(await getNFLState(), league.season));
}

export async function getLeagueStandings(season?: string) {
    const { league } = await resolveLeague(season);
    const [users, rosters] = await Promise.all([getUsers(league.league_id), getRosters(league.league_id)]);
    return rankRosters(rosters).map((roster, index) => {
        const { wins, losses, ties, fpts_against = 0, fpts_against_decimal = 0 } = roster.settings;
        const user = userFor(roster, users);
        return {
            rank: index + 1,
            name: user.display_name,
            avatar: user.avatar,
            wins,
            losses,
            ties,
            points_for: seasonPoints(roster),
            points_against: fpts_against + fpts_against_decimal / 100,
            record: recordOf(roster),
            win_percentage: Math.round(winPercentage(roster) * 1000) / 10,
        };
    });
}
