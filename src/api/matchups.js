import { processLiveScores } from "../sleeper/live-scoring.js";
import { LEAGUE_ID } from "../data/constants.js";
export async function getCurrentMatchups(week) {
    const processedMatchups = await processLiveScores(LEAGUE_ID, week);
    return processedMatchups.map(matchup => {
        const summary = {
            matchup_id: matchup.matchup_id,
            week: matchup.week,
            team1: {
                name: matchup.team1.user.display_name || matchup.team1.user.username,
                avatar: matchup.team1.user.avatar,
                points: Math.round(matchup.team1.points * 100) / 100,
                record: `${matchup.team1.roster.settings.wins}-${matchup.team1.roster.settings.losses}${matchup.team1.roster.settings.ties > 0 ? `-${matchup.team1.roster.settings.ties}` : ''}`
            },
            team2: {
                name: matchup.team2.user.display_name || matchup.team2.user.username,
                avatar: matchup.team2.user.avatar,
                points: Math.round(matchup.team2.points * 100) / 100,
                record: `${matchup.team2.roster.settings.wins}-${matchup.team2.roster.settings.losses}${matchup.team2.roster.settings.ties > 0 ? `-${matchup.team2.roster.settings.ties}` : ''}`
            },
            status: matchup.is_complete ? 'final' : 'live'
        };
        if (matchup.is_custom_playoff) {
            summary.is_custom_playoff = true;
        }
        if (matchup.is_complete) {
            if (matchup.team1.points > matchup.team2.points) {
                summary.winner = 'team1';
            }
            else if (matchup.team2.points > matchup.team1.points) {
                summary.winner = 'team2';
            }
            else {
                summary.winner = 'tie';
            }
        }
        return summary;
    });
}
export async function getMatchupDetails(matchupId, week) {
    const processedMatchups = await processLiveScores(LEAGUE_ID, week);
    return processedMatchups.find(m => m.matchup_id === matchupId) || null;
}
export async function getLeagueStandings() {
    const processedMatchups = await processLiveScores(LEAGUE_ID);
    // Extract unique teams and their records
    const teams = new Map();
    processedMatchups.forEach(matchup => {
        if (!teams.has(matchup.team1.roster.roster_id)) {
            teams.set(matchup.team1.roster.roster_id, {
                name: matchup.team1.user.display_name || matchup.team1.user.username,
                avatar: matchup.team1.user.avatar,
                wins: matchup.team1.roster.settings.wins,
                losses: matchup.team1.roster.settings.losses,
                ties: matchup.team1.roster.settings.ties,
                points_for: matchup.team1.roster.settings.fpts,
                points_against: matchup.team1.roster.settings.fpts_against
            });
        }
        if (!teams.has(matchup.team2.roster.roster_id)) {
            teams.set(matchup.team2.roster.roster_id, {
                name: matchup.team2.user.display_name || matchup.team2.user.username,
                avatar: matchup.team2.user.avatar,
                wins: matchup.team2.roster.settings.wins,
                losses: matchup.team2.roster.settings.losses,
                ties: matchup.team2.roster.settings.ties,
                points_for: matchup.team2.roster.settings.fpts,
                points_against: matchup.team2.roster.settings.fpts_against
            });
        }
    });
    return Array.from(teams.values())
        .sort((a, b) => {
        const aWinPct = a.wins / (a.wins + a.losses + a.ties);
        const bWinPct = b.wins / (b.wins + b.losses + b.ties);
        if (aWinPct !== bWinPct)
            return bWinPct - aWinPct;
        return b.points_for - a.points_for;
    })
        .map((team, index) => ({
        rank: index + 1,
        ...team,
        record: `${team.wins}-${team.losses}${team.ties > 0 ? `-${team.ties}` : ''}`,
        win_percentage: Math.round((team.wins / (team.wins + team.losses + team.ties)) * 1000) / 10
    }));
}
//# sourceMappingURL=matchups.js.map