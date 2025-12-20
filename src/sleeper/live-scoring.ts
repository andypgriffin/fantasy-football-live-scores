import axios from "axios";
import { API_URL } from "../data/constants.js";

export interface Player {
    player_id: string;
    points: number;
}

export interface Matchup {
    matchup_id: number;
    roster_id: number;
    players: string[];
    starters: string[];
    points: number;
    players_points: Record<string, number>;
}

export interface User {
    user_id: string;
    username: string;
    display_name: string;
    avatar: string;
}

export interface Roster {
    roster_id: number;
    owner_id: string;
    players: string[];
    starters: string[];
    settings: {
        wins: number;
        losses: number;
        ties: number;
        fpts: number;
        fpts_against: number;
    };
}

export interface ProcessedMatchup {
    matchup_id: number;
    week: number;
    team1: {
        user: User;
        roster: Roster;
        points: number;
        projected_points?: number;
        starters: Array<{
            player_id: string;
            points: number;
        }>;
    };
    team2: {
        user: User;
        roster: Roster;
        points: number;
        projected_points?: number;
        starters: Array<{
            player_id: string;
            points: number;
        }>;
    };
    is_complete: boolean;
    is_custom_playoff?: boolean;
}

export async function getCurrentWeek(): Promise<number> {
    const response = await axios.get(`${API_URL}/state/nfl`);
    return response.data.week;
}

export async function getNFLState(): Promise<any> {
    const response = await axios.get(`${API_URL}/state/nfl`);
    return response.data;
}

export async function getLeagueRosters(leagueId: string): Promise<Roster[]> {
    const response = await axios.get(`${API_URL}/league/${leagueId}/rosters`);
    return response.data;
}

export async function getMatchups(leagueId: string, week: number): Promise<Matchup[]> {
    const response = await axios.get(`${API_URL}/league/${leagueId}/matchups/${week}`);
    return response.data;
}

export async function getUsers(leagueId: string): Promise<User[]> {
    const response = await axios.get(`${API_URL}/league/${leagueId}/users`);
    return response.data;
}

export async function processLiveScores(leagueId: string, week?: number): Promise<ProcessedMatchup[]> {
    const currentWeek = week || await getCurrentWeek();
    
    // Get NFL state to check if games are complete
    const nflState = await getNFLState();
    
    // Regular matchups are complete when NFL advances to next week OR enters playoffs
    // Custom playoff (9th/10th) is complete only when week 17 is done
    const isRegularWeekComplete = nflState.week > currentWeek || 
                                 (nflState.week === currentWeek && nflState.season_type === 'post');
    
    const [matchups, users, rosters] = await Promise.all([
        getMatchups(leagueId, currentWeek),
        getUsers(leagueId),
        getLeagueRosters(leagueId)
    ]);

    const userMap = new Map(users.map(user => [user.user_id, user]));
    const rosterMap = new Map(rosters.map(roster => [roster.roster_id, roster]));

    const matchupGroups = new Map<number, Matchup[]>();
    matchups.forEach(matchup => {
        if (!matchupGroups.has(matchup.matchup_id)) {
            matchupGroups.set(matchup.matchup_id, []);
        }
        matchupGroups.get(matchup.matchup_id)!.push(matchup);
    });

    const processedMatchups: ProcessedMatchup[] = [];

    for (const [matchupId, matchupTeams] of matchupGroups) {
        if (matchupTeams.length === 2) {
            const team1Matchup = matchupTeams[0];
            const team2Matchup = matchupTeams[1];
            
            if (!team1Matchup || !team2Matchup) continue;
            
            const team1Roster = rosterMap.get(team1Matchup.roster_id);
            const team2Roster = rosterMap.get(team2Matchup.roster_id);
            
            if (!team1Roster || !team2Roster) continue;

            const team1User = userMap.get(team1Roster.owner_id);
            const team2User = userMap.get(team2Roster.owner_id);
            
            if (!team1User || !team2User) continue;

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
                is_complete: isRegularWeekComplete
            });
        }
    }

    if (currentWeek === 16 || currentWeek === 17) {
        const customMatchupResult = await createCustomPlayoffMatchup(leagueId, users, rosters, currentWeek, nflState, processedMatchups);
        if (customMatchupResult) {
            if (customMatchupResult.replacedMatchupId !== undefined) {
                // Remove the original matchup that was replaced
                const indexToRemove = processedMatchups.findIndex(m => m.matchup_id === customMatchupResult.replacedMatchupId);
                if (indexToRemove !== -1) {
                    processedMatchups.splice(indexToRemove, 1);
                }
            }
            processedMatchups.push(customMatchupResult.matchup);
        }
    }

    return processedMatchups;
}

async function createCustomPlayoffMatchup(
    leagueId: string, 
    users: User[], 
    rosters: Roster[], 
    currentWeek: number,
    nflState: any,
    existingMatchups: ProcessedMatchup[]
): Promise<{ matchup: ProcessedMatchup; replacedMatchupId?: number } | null> {
    const sortedRosters = rosters
        .sort((a, b) => {
            const aWinPct = a.settings.wins / (a.settings.wins + a.settings.losses + a.settings.ties);
            const bWinPct = b.settings.wins / (b.settings.wins + b.settings.losses + b.settings.ties);
            
            if (aWinPct !== bWinPct) return bWinPct - aWinPct;
            return b.settings.fpts - a.settings.fpts;
        });

    if (sortedRosters.length < 10) return null;

    const ninthPlaceRoster = sortedRosters[8];
    const tenthPlaceRoster = sortedRosters[9];

    if (!ninthPlaceRoster || !tenthPlaceRoster) return null;

    const ninthPlaceUser = users.find(u => u.user_id === ninthPlaceRoster.owner_id);
    const tenthPlaceUser = users.find(u => u.user_id === tenthPlaceRoster.owner_id);

    if (!ninthPlaceUser || !tenthPlaceUser) return null;

    // Check if these teams are already matched up in the regular season
    const existingMatchup = existingMatchups.find(m => 
        (m.team1.roster.roster_id === ninthPlaceRoster.roster_id && m.team2.roster.roster_id === tenthPlaceRoster.roster_id) ||
        (m.team1.roster.roster_id === tenthPlaceRoster.roster_id && m.team2.roster.roster_id === ninthPlaceRoster.roster_id)
    );

    if (existingMatchup) {
        // If they're already matched up, create a new custom playoff matchup and mark the old one for removal
        const [week16Points, week17Points] = await Promise.all([
            getCombinedWeekPoints(leagueId, ninthPlaceRoster.roster_id, tenthPlaceRoster.roster_id, 16),
            currentWeek === 17 ? getCombinedWeekPoints(leagueId, ninthPlaceRoster.roster_id, tenthPlaceRoster.roster_id, 17) : { team1: 0, team2: 0 }
        ]);

        const isCustomPlayoffComplete = nflState.week > 17 || 
                                       (nflState.week === 17 && nflState.season_type === 'post');

        // Determine correct point assignment based on roster order
        let team1Points, team2Points;
        if (existingMatchup.team1.roster.roster_id === ninthPlaceRoster.roster_id) {
            team1Points = week16Points.team1 + week17Points.team1;
            team2Points = week16Points.team2 + week17Points.team2;
        } else {
            team1Points = week16Points.team2 + week17Points.team2;
            team2Points = week16Points.team1 + week17Points.team1;
        }

        return {
            matchup: {
                matchup_id: 999,
                week: currentWeek,
                team1: {
                    user: ninthPlaceUser,
                    roster: ninthPlaceRoster,
                    points: team1Points,
                    starters: []
                },
                team2: {
                    user: tenthPlaceUser,
                    roster: tenthPlaceRoster,
                    points: team2Points,
                    starters: []
                },
                is_complete: isCustomPlayoffComplete,
                is_custom_playoff: true
            },
            replacedMatchupId: existingMatchup.matchup_id
        };
    }

    // If they're not already matched up, create a new custom playoff matchup
    const [week16Points, week17Points] = await Promise.all([
        getCombinedWeekPoints(leagueId, ninthPlaceRoster.roster_id, tenthPlaceRoster.roster_id, 16),
        currentWeek === 17 ? getCombinedWeekPoints(leagueId, ninthPlaceRoster.roster_id, tenthPlaceRoster.roster_id, 17) : { team1: 0, team2: 0 }
    ]);

    const isCustomPlayoffComplete = nflState.week > 17 || 
                                   (nflState.week === 17 && nflState.season_type === 'post');

    return {
        matchup: {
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
            is_complete: isCustomPlayoffComplete,
            is_custom_playoff: true
        }
    };
}

async function getCombinedWeekPoints(
    leagueId: string, 
    roster1Id: number, 
    roster2Id: number, 
    week: number
): Promise<{ team1: number; team2: number }> {
    try {
        const matchups = await getMatchups(leagueId, week);
        
        const team1Matchup = matchups.find(m => m.roster_id === roster1Id);
        const team2Matchup = matchups.find(m => m.roster_id === roster2Id);
        
        return {
            team1: team1Matchup?.points || 0,
            team2: team2Matchup?.points || 0
        };
    } catch (error) {
        console.warn(`Could not fetch week ${week} data:`, error);
        return { team1: 0, team2: 0 };
    }
}
