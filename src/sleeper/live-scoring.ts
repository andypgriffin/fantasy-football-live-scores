import { API_URL, KOOGLER_FIRST_WEEK, KOOGLER_LAST_WEEK, KOOGLER_MATCHUP_ID } from "../data/constants.js";
import { getWeekGames, liveProjection } from "./games.js";
import type { GameStatus, WeekStatus } from "./games.js";
import { cachedGet, HOUR, MINUTE, SECOND } from "./http.js";
import { getProjections } from "./projections.js";
import { getNFLState } from "./seasons.js";
import type { League } from "./seasons.js";

export interface User {
    user_id: string;
    username?: string;
    display_name: string;
    avatar: string | null;
}

export interface Roster {
    roster_id: number;
    owner_id: string;
    settings: {
        wins: number;
        losses: number;
        ties: number;
        fpts: number;
        fpts_decimal?: number;
        fpts_against?: number;
        fpts_against_decimal?: number;
    };
}

/** One roster's entry for a week. matchup_id is null when Sleeper gives the team no opponent. */
export interface Matchup {
    matchup_id: number | null;
    roster_id: number;
    starters: string[] | null;
    points: number | null;
    players_points: Record<string, number> | null;
}

interface BracketGame {
    r: number;
    p?: number;
    t1: number | null;
    t2: number | null;
}

export interface MatchupTeam {
    user: User;
    roster: Roster;
    points: number;
}

export interface ProcessedMatchup {
    matchup_id: number;
    week: number;
    label: string;
    team1: MatchupTeam;
    team2: MatchupTeam;
    status: WeekStatus;
    is_custom_playoff: boolean;
    /** Koogler Bowl only: week 16 is over and week 17 hasn't kicked off. */
    between_weeks: boolean;
}

export interface PlayerDetail {
    player_id: string;
    name: string;
    position: string;
    team: string;
    points: number;
    projected_points: number | null;
    status: GameStatus;
    opponent?: string;
}

export interface WeekData {
    week: number;
    status: WeekStatus;
    points: number;
    projected_points: number | null;
    players: PlayerDetail[];
}

export interface TeamDetails {
    user: User;
    roster: Roster;
    total_points: number;
    total_projected: number | null;
    weeks: WeekData[];
}

export interface MatchupDetails {
    matchup_id: number;
    week: number;
    status: WeekStatus;
    is_custom_playoff: boolean;
    team1: TeamDetails;
    team2: TeamDetails;
}

export function getUsers(leagueId: string): Promise<User[]> {
    return cachedGet(`${API_URL}/league/${leagueId}/users`, 5 * MINUTE);
}

export function getRosters(leagueId: string): Promise<Roster[]> {
    return cachedGet(`${API_URL}/league/${leagueId}/rosters`, MINUTE);
}

export function getMatchups(leagueId: string, week: number): Promise<Matchup[]> {
    return cachedGet(`${API_URL}/league/${leagueId}/matchups/${week}`, 10 * SECOND);
}

function getPlayers(): Promise<Record<string, any>> {
    return cachedGet(`${API_URL}/players/nfl`, 6 * HOUR);
}

/** Sleeper stores season points as a whole part and a two-digit decimal part. */
export function seasonPoints(roster: Roster): number {
    return roster.settings.fpts + (roster.settings.fpts_decimal ?? 0) / 100;
}

export function winPercentage({ settings: { wins, losses, ties } }: Roster): number {
    const games = wins + losses + ties;
    return games === 0 ? 0 : wins / games;
}

/** Best to worst: win percentage, then points scored. */
export function rankRosters(rosters: Roster[]): Roster[] {
    return [...rosters].sort((a, b) => winPercentage(b) - winPercentage(a) || seasonPoints(b) - seasonPoints(a));
}

export function userFor(roster: Roster, users: User[]): User {
    return users.find(u => u.user_id === roster.owner_id) ??
        { user_id: roster.owner_id, display_name: `Team ${roster.roster_id}`, avatar: null };
}

function ordinal(n: number): string {
    return `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
}

/** Names playoff matchups ("Championship", "5th Place", ...) from Sleeper's brackets, keyed by roster. */
async function getPlayoffLabels(league: League, week: number): Promise<Map<number, string>> {
    const labels = new Map<number, string>();
    const round = week - league.settings.playoff_week_start + 1;
    if (round < 1) return labels;

    const [winners, losers] = await Promise.all(["winners_bracket", "losers_bracket"].map(bracket =>
        cachedGet<BracketGame[] | null>(`${API_URL}/league/${league.league_id}/${bracket}`, MINUTE).catch(() => null)
    ));
    const add = (games: BracketGame[] | null | undefined, name: (place?: number) => string) => {
        for (const game of games ?? []) {
            if (game.r !== round) continue;
            for (const rosterId of [game.t1, game.t2]) {
                if (rosterId !== null) labels.set(rosterId, name(game.p));
            }
        }
    };
    add(winners, place => (place === 1 ? "Championship" : place ? `${ordinal(place)} Place` : "Semifinal"));
    add(losers, place => (place ? `${ordinal(league.settings.playoff_teams + place)} Place` : "Consolation"));
    return labels;
}

export async function processLiveScores(league: League, week: number): Promise<ProcessedMatchup[]> {
    const state = await getNFLState();
    const isKooglerWeek = week >= KOOGLER_FIRST_WEEK && week <= KOOGLER_LAST_WEEK;
    const [matchups, users, rosters, games, labels] = await Promise.all([
        getMatchups(league.league_id, week),
        getUsers(league.league_id),
        getRosters(league.league_id),
        getWeekGames(state, league.season, week),
        getPlayoffLabels(league, week),
    ]);

    const koogler = isKooglerWeek ? await createKooglerBowl(league, week, users, rosters, games.status) : null;
    const kooglerRosters = koogler ? [koogler.team1.roster.roster_id, koogler.team2.roster.roster_id] : [];

    const pairs = new Map<number, Matchup[]>();
    for (const matchup of matchups) {
        // The Koogler Bowl replaces whatever Sleeper scheduled for its two teams
        if (matchup.matchup_id === null || kooglerRosters.includes(matchup.roster_id)) continue;
        pairs.set(matchup.matchup_id, [...(pairs.get(matchup.matchup_id) ?? []), matchup]);
    }

    const team = (matchup: Matchup): MatchupTeam | null => {
        const roster = rosters.find(r => r.roster_id === matchup.roster_id);
        return roster ? { user: userFor(roster, users), roster, points: matchup.points ?? 0 } : null;
    };

    const processed: ProcessedMatchup[] = koogler ? [koogler] : [];
    for (const [matchupId, [first, second]] of [...pairs].sort(([a], [b]) => a - b)) {
        const team1 = first && team(first);
        const team2 = second && team(second);
        if (!team1 || !team2) continue;
        processed.push({
            matchup_id: matchupId,
            week,
            label: labels.get(team1.roster.roster_id) ?? `Matchup ${matchupId}`,
            team1,
            team2,
            status: games.status,
            is_custom_playoff: false,
            between_weeks: false,
        });
    }
    return processed;
}

/** 9th vs 10th place, scored over weeks 16 and 17 combined. */
async function createKooglerBowl(
    league: League,
    week: number,
    users: User[],
    rosters: Roster[],
    weekStatus: WeekStatus
): Promise<ProcessedMatchup | null> {
    const [ninth, tenth] = rankRosters(rosters).slice(8, 10);
    if (!ninth || !tenth) return null;

    const weeks = await Promise.all(kooglerWeeks(week).map(w => getMatchups(league.league_id, w)));
    const team = (roster: Roster): MatchupTeam => ({
        user: userFor(roster, users),
        roster,
        points: weeks.reduce((sum, w) => sum + (w.find(m => m.roster_id === roster.roster_id)?.points ?? 0), 0),
    });

    // Only over once the last week is; between the two weeks it is still in progress
    const status = week === KOOGLER_FIRST_WEEK ? (weekStatus === "upcoming" ? "upcoming" : "live")
        : weekStatus === "final" ? "final" : "live";

    return {
        matchup_id: KOOGLER_MATCHUP_ID,
        week,
        label: "Koogler Bowl",
        team1: team(ninth),
        team2: team(tenth),
        status,
        is_custom_playoff: true,
        between_weeks: weekStatus === (week === KOOGLER_FIRST_WEEK ? "final" : "upcoming"),
    };
}

function kooglerWeeks(week: number): number[] {
    return week === KOOGLER_FIRST_WEEK ? [KOOGLER_FIRST_WEEK] : [KOOGLER_FIRST_WEEK, KOOGLER_LAST_WEEK];
}

/** The weeks whose scores count towards a matchup shown for the given week. */
function scoringWeeks(matchup: ProcessedMatchup): number[] {
    return matchup.is_custom_playoff ? kooglerWeeks(matchup.week) : [matchup.week];
}

export function getTeamWeeks(league: League, matchup: ProcessedMatchup, team: MatchupTeam): Promise<WeekData[]> {
    return Promise.all(scoringWeeks(matchup).map(w => getTeamWeek(league, team.roster.roster_id, w)));
}

/** Projected final score, or null if projections are unavailable. */
export function projectedTotal(weeks: WeekData[]): number | null {
    return sumOrNull(weeks.map(w => w.projected_points));
}

export async function getMatchupDetails(league: League, matchupId: number, week: number): Promise<MatchupDetails | null> {
    const matchup = (await processLiveScores(league, week)).find(m => m.matchup_id === matchupId);
    if (!matchup) return null;

    const [team1, team2] = await Promise.all([matchup.team1, matchup.team2].map(async (team): Promise<TeamDetails> => {
        const weekData = await getTeamWeeks(league, matchup, team);
        return {
            user: team.user,
            roster: team.roster,
            total_points: team.points,
            total_projected: projectedTotal(weekData),
            weeks: weekData,
        };
    }));

    return {
        matchup_id: matchupId,
        week,
        status: matchup.status,
        is_custom_playoff: matchup.is_custom_playoff,
        team1: team1!,
        team2: team2!,
    };
}

function sumOrNull(values: (number | null)[]): number | null {
    return values.reduce((sum, v) => (sum === null || v === null ? null : sum + v), 0 as number | null);
}

async function getTeamWeek(league: League, rosterId: number, week: number): Promise<WeekData> {
    const state = await getNFLState();
    const [matchups, players, projections, games] = await Promise.all([
        getMatchups(league.league_id, week),
        getPlayers(),
        getProjections(league.season, week, league.scoring_settings.rec ?? 0),
        getWeekGames(state, league.season, week),
    ]);
    const matchup = matchups.find(m => m.roster_id === rosterId);

    const details = (matchup?.starters ?? []).map((playerId): PlayerDetail => {
        const points = matchup?.players_points?.[playerId] ?? 0;
        const player = players[playerId];
        if (!player) {
            return {
                player_id: playerId,
                name: playerId === "0" || !playerId ? "Empty Slot" : "Unknown Player",
                position: "EMPTY",
                team: "",
                points,
                projected_points: points,
                status: games.status === "final" ? "finished" : "not_started",
            };
        }

        const projection = projections?.get(playerId);
        const team: string | null = projection?.team ?? player.team;
        const game = team ? games.byTeam.get(team) : undefined;
        const status = games.status === "final" ? "finished" : game?.status ?? "not_started";
        return {
            player_id: playerId,
            name: `${player.first_name} ${player.last_name}`,
            position: player.position ?? "N/A",
            team: team ?? "FA",
            points,
            projected_points: status === "finished" ? points
                : projections ? liveProjection(points, projection?.points ?? 0, game) : null,
            status,
            ...(game && { opponent: game.opponent }),
        };
    });

    return {
        week,
        status: games.status,
        points: matchup?.points ?? 0,
        projected_points: sumOrNull(details.map(p => p.projected_points)),
        players: details,
    };
}
