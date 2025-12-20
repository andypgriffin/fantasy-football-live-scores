import axios from "axios";
import { API_URL } from "../data/constants.js";
export async function getCurrentWeek() {
    const response = await axios.get(`${API_URL}/state/nfl`);
    return response.data.week;
}
export async function getLeagueRosters(leagueId) {
    const response = await axios.get(`${API_URL}/league/${leagueId}/rosters`);
    return response.data;
}
export async function getMatchups(leagueId, week) {
    const response = await axios.get(`${API_URL}/league/${leagueId}/matchups/${week}`);
    return response.data;
}
export async function getUsers(leagueId) {
    const response = await axios.get(`${API_URL}/league/${leagueId}/users`);
    return response.data;
}
export async function processLiveScores(leagueId, week) {
    const currentWeek = week || await getCurrentWeek();
    const [matchups, users, rosters] = await Promise.all([
        getMatchups(leagueId, currentWeek),
        getUsers(leagueId),
        getLeagueRosters(leagueId)
    ]);
    const userMap = new Map(users.map(user => [user.user_id, user]));
    const rosterMap = new Map(rosters.map(roster => [roster.roster_id, roster]));
    const matchupGroups = new Map();
    matchups.forEach(matchup => {
        if (!matchupGroups.has(matchup.matchup_id)) {
            matchupGroups.set(matchup.matchup_id, []);
        }
        matchupGroups.get(matchup.matchup_id).push(matchup);
    });
    const processedMatchups = [];
    for (const [matchupId, matchupTeams] of matchupGroups) {
        if (matchupTeams.length === 2) {
            const team1Matchup = matchupTeams[0];
            const team2Matchup = matchupTeams[1];
            if (!team1Matchup || !team2Matchup)
                continue;
            const team1Roster = rosterMap.get(team1Matchup.roster_id);
            const team2Roster = rosterMap.get(team2Matchup.roster_id);
            if (!team1Roster || !team2Roster)
                continue;
            const team1User = userMap.get(team1Roster.owner_id);
            const team2User = userMap.get(team2Roster.owner_id);
            if (!team1User || !team2User)
                continue;
            processedMatchups.push({
                matchup_id: matchupId,
                week: currentWeek,
                team1: {
                    user: team1User,
                    roster: team1Roster,
                    points: team1Matchup.points || 0,
                    starters: team1Matchup.starters?.map(playerId => ({
                        player_id: playerId,
                        points: team1Matchup.players_points?.[playerId] || 0
                    })) || []
                },
                team2: {
                    user: team2User,
                    roster: team2Roster,
                    points: team2Matchup.points || 0,
                    starters: team2Matchup.starters?.map(playerId => ({
                        player_id: playerId,
                        points: team2Matchup.players_points?.[playerId] || 0
                    })) || []
                },
                is_complete: (team1Matchup.points || 0) > 0 || (team2Matchup.points || 0) > 0
            });
        }
    }
    if (currentWeek === 16 || currentWeek === 17) {
        const customMatchup = await createCustomPlayoffMatchup(leagueId, users, rosters, currentWeek);
        if (customMatchup) {
            processedMatchups.push(customMatchup);
        }
    }
    return processedMatchups;
}
async function createCustomPlayoffMatchup(leagueId, users, rosters, currentWeek) {
    const sortedRosters = rosters
        .sort((a, b) => {
        const aWinPct = a.settings.wins / (a.settings.wins + a.settings.losses + a.settings.ties);
        const bWinPct = b.settings.wins / (b.settings.wins + b.settings.losses + b.settings.ties);
        if (aWinPct !== bWinPct)
            return bWinPct - aWinPct;
        return b.settings.fpts - a.settings.fpts;
    });
    if (sortedRosters.length < 10)
        return null;
    const ninthPlaceRoster = sortedRosters[8];
    const tenthPlaceRoster = sortedRosters[9];
    if (!ninthPlaceRoster || !tenthPlaceRoster)
        return null;
    const ninthPlaceUser = users.find(u => u.user_id === ninthPlaceRoster.owner_id);
    const tenthPlaceUser = users.find(u => u.user_id === tenthPlaceRoster.owner_id);
    if (!ninthPlaceUser || !tenthPlaceUser)
        return null;
    const [week16Points, week17Points] = await Promise.all([
        getCombinedWeekPoints(leagueId, ninthPlaceRoster.roster_id, tenthPlaceRoster.roster_id, 16),
        currentWeek === 17 ? getCombinedWeekPoints(leagueId, ninthPlaceRoster.roster_id, tenthPlaceRoster.roster_id, 17) : { team1: 0, team2: 0 }
    ]);
    return {
        matchup_id: 999,
        week: currentWeek,
        team1: {
            user: ninthPlaceUser,
            roster: ninthPlaceRoster,
            points: week16Points.team1 + week17Points.team1,
            starters: []
        },
        team2: {
            user: tenthPlaceUser,
            roster: tenthPlaceRoster,
            points: week16Points.team2 + week17Points.team2,
            starters: []
        },
        is_complete: currentWeek === 17,
        is_custom_playoff: true
    };
}
async function getCombinedWeekPoints(leagueId, roster1Id, roster2Id, week) {
    try {
        const matchups = await getMatchups(leagueId, week);
        const team1Matchup = matchups.find(m => m.roster_id === roster1Id);
        const team2Matchup = matchups.find(m => m.roster_id === roster2Id);
        return {
            team1: team1Matchup?.points || 0,
            team2: team2Matchup?.points || 0
        };
    }
    catch (error) {
        console.warn(`Could not fetch week ${week} data:`, error);
        return { team1: 0, team2: 0 };
    }
}
//# sourceMappingURL=live-scoring.js.map