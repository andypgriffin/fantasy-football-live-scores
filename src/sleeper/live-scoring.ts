import axios from "axios";
import { API_URL } from "../data/constants.js";
import { getEnhancedPlayerProjections, getPlayerProjection as getSleeperProjection } from "./projections.js";

export interface PlayerDetail {
    player_id: string;
    name: string;
    position: string;
    team: string;
    points: number;
    projected_points: number;
    status: 'not_started' | 'live' | 'finished';
    game_time?: string;
    opponent?: string;
}

export interface WeekData {
    week: number;
    points: number;
    projected_points: number;
    players: PlayerDetail[];
    is_final: boolean;
}

export interface MatchupDetails {
    matchup_id: number;
    week: number;
    is_custom_playoff: boolean;
    team1: {
        user: User;
        roster: Roster;
        total_points: number;
        total_projected: number;
        starters: PlayerDetail[];
        weeks?: {
            week16: WeekData;
            week17: WeekData;
        };
    };
    team2: {
        user: User;
        roster: Roster;
        total_points: number;
        total_projected: number;
        starters: PlayerDetail[];
        weeks?: {
            week16: WeekData;
            week17: WeekData;
        };
    };
}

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
    players_projected?: Record<string, number>;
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
    
    // More intelligent completion logic
    const isRegularWeekComplete = determineWeekCompletionStatus(nflState, currentWeek);
    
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

// Cache for player data
let playerDataCache: Record<string, any> | null = null;

export async function getPlayerData(): Promise<Record<string, any>> {
    if (playerDataCache) {
        return playerDataCache;
    }
    
    const response = await axios.get(`${API_URL}/players/nfl`);
    playerDataCache = response.data;
    return playerDataCache || {};
}

export async function getNFLGames(week: number): Promise<any[]> {
    try {
        const response = await axios.get(`${API_URL}/state/nfl`);
        // Sleeper doesn't provide detailed game schedules, so we'll use game status from matchup data
        return [];
    } catch (error) {
        console.warn('Could not fetch NFL games:', error);
        return [];
    }
}

export async function getMatchupDetails(leagueId: string, matchupId: number, week?: number): Promise<MatchupDetails | null> {
    const currentWeek = week || await getCurrentWeek();
    const processedMatchups = await processLiveScores(leagueId, currentWeek);
    const matchup = processedMatchups.find(m => m.matchup_id === matchupId);
    
    if (!matchup) return null;
    
    const playerData = await getPlayerData();
    const nflState = await getNFLState();
    
    // Helper function to enrich player details with enhanced projections
    const enrichPlayerDetails = async (starters: Array<{player_id: string; points: number}>, week: number): Promise<PlayerDetail[]> => {
        // Get current points for all players
        const currentPoints: Record<string, number> = {};
        starters.forEach(starter => {
            currentPoints[starter.player_id] = starter.points;
        });
        
        // Get enhanced projections (Sleeper + live algorithm)
        const enhancedProjections = await getEnhancedPlayerProjections(
            starters.map(s => s.player_id),
            currentPoints,
            week
        );
        
        return starters.map(starter => {
            const player = playerData[starter.player_id];
            
            // Handle empty roster slots (player_id is "0" or empty, or player doesn't exist)
            if (!starter.player_id || starter.player_id === "0" || !player) {
                return {
                    player_id: starter.player_id || "0",
                    name: "Empty Slot",
                    position: "EMPTY",
                    team: "",
                    points: starter.points || 0,
                    projected_points: 0,
                    status: 'not_started' as const,
                    opponent: undefined
                };
            }
            
            const enhanced = enhancedProjections[starter.player_id];
            
            // Determine status from enhanced projections
            let status: 'not_started' | 'live' | 'finished';
            switch (enhanced?.status) {
                case 'live':
                case 'overtime':
                    status = 'live';
                    break;
                case 'finished':
                    status = 'finished';
                    break;
                default:
                    status = 'not_started';
            }
            
            return {
                player_id: starter.player_id,
                name: `${player.first_name} ${player.last_name}`,
                position: player.position || 'N/A',
                team: player.team || 'FA',
                points: starter.points,
                projected_points: enhanced?.live || enhanced?.original || 0,
                status,
                opponent: player.opponent || undefined
            };
        });
    };
    
    // Check if this is a custom playoff matchup
    if (matchup.is_custom_playoff && matchupId === 999) {
        return await getCustomPlayoffDetails(leagueId, matchup, currentWeek, playerData, nflState);
    }
    
    // Regular matchup details
    const team1Starters = await enrichPlayerDetails(matchup.team1.starters, currentWeek);
    const team2Starters = await enrichPlayerDetails(matchup.team2.starters, currentWeek);
    
    const team1TotalProjected = team1Starters.reduce((sum, p) => sum + p.projected_points, 0);
    const team2TotalProjected = team2Starters.reduce((sum, p) => sum + p.projected_points, 0);
    
    return {
        matchup_id: matchup.matchup_id,
        week: currentWeek,
        is_custom_playoff: false,
        team1: {
            user: matchup.team1.user,
            roster: matchup.team1.roster,
            total_points: matchup.team1.points,
            total_projected: team1TotalProjected,
            starters: team1Starters
        },
        team2: {
            user: matchup.team2.user,
            roster: matchup.team2.roster,
            total_points: matchup.team2.points,
            total_projected: team2TotalProjected,
            starters: team2Starters
        }
    };
}

async function getCustomPlayoffDetails(
    leagueId: string,
    matchup: ProcessedMatchup,
    currentWeek: number,
    playerData: Record<string, any>,
    nflState: any
): Promise<MatchupDetails> {
    // Fetch both week 16 and week 17 data
    const [week16Matchups, week17Matchups] = await Promise.all([
        getMatchups(leagueId, 16),
        currentWeek >= 17 ? getMatchups(leagueId, 17) : Promise.resolve([])
    ]);
    
    const team1Week16 = week16Matchups.find(m => m.roster_id === matchup.team1.roster.roster_id);
    const team2Week16 = week16Matchups.find(m => m.roster_id === matchup.team2.roster.roster_id);
    const team1Week17 = week17Matchups.find(m => m.roster_id === matchup.team1.roster.roster_id);
    const team2Week17 = week17Matchups.find(m => m.roster_id === matchup.team2.roster.roster_id);
    
    // Helper to create player details with enhanced projections
    const createPlayerDetails = async (starters: string[], pointsMap: Record<string, number>, weekNum: number): Promise<PlayerDetail[]> => {
        const startersWithPoints = starters.map(playerId => ({
            player_id: playerId,
            points: pointsMap[playerId] || 0
        }));
        
        // Get current points for enhanced projections
        const currentPoints: Record<string, number> = {};
        startersWithPoints.forEach(starter => {
            currentPoints[starter.player_id] = starter.points;
        });
        
        // Get enhanced projections
        const enhancedProjections = await getEnhancedPlayerProjections(
            starters,
            currentPoints,
            weekNum
        );
        
        return startersWithPoints.map(starter => {
            const player = playerData[starter.player_id];
            
            // Handle empty roster slots (player_id is "0" or empty, or player doesn't exist)
            if (!starter.player_id || starter.player_id === "0" || !player) {
                return {
                    player_id: starter.player_id || "0",
                    name: "Empty Slot",
                    position: "EMPTY",
                    team: "",
                    points: starter.points || 0,
                    projected_points: 0,
                    status: 'not_started' as const,
                    opponent: undefined
                };
            }
            
            const enhanced = enhancedProjections[starter.player_id];
            
            // Determine status from enhanced projections
            let status: 'not_started' | 'live' | 'finished';
            switch (enhanced?.status) {
                case 'live':
                case 'overtime':
                    status = 'live';
                    break;
                case 'finished':
                    status = 'finished';
                    break;
                default:
                    status = 'not_started';
            }
            
            return {
                player_id: starter.player_id,
                name: `${player.first_name} ${player.last_name}`,
                position: player.position || 'N/A',
                team: player.team || 'FA',
                points: starter.points,
                projected_points: enhanced?.live || enhanced?.original || 0,
                status,
                opponent: player.opponent || undefined
            };
        });
    };
    
    // Create TBD players for week 17 if not yet available
    const createTBDPlayers = (count: number): PlayerDetail[] => {
        return Array(count).fill(null).map((_, i) => ({
            player_id: `tbd_${i}`,
            name: 'TBD',
            position: 'TBD',
            team: 'TBD',
            points: 0,
            projected_points: 0,
            status: 'not_started' as const
        }));
    };
    
    // Team 1 weeks
    const team1Week16Players = team1Week16 ? await createPlayerDetails(
        team1Week16.starters,
        team1Week16.players_points,
        16
    ) : [];
    
    const team1Week17Players = team1Week17 ? await createPlayerDetails(
        team1Week17.starters,
        team1Week17.players_points,
        17
    ) : createTBDPlayers(team1Week16?.starters.length || 9);
    
    // Team 2 weeks
    const team2Week16Players = team2Week16 ? await createPlayerDetails(
        team2Week16.starters,
        team2Week16.players_points,
        16
    ) : [];
    
    const team2Week17Players = team2Week17 ? await createPlayerDetails(
        team2Week17.starters,
        team2Week17.players_points,
        17
    ) : createTBDPlayers(team2Week16?.starters.length || 9);
    
    // Calculate totals
    const team1Week16Points = team1Week16?.points || 0;
    const team1Week17Points = team1Week17?.points || 0;
    const team1Week17Projected = team1Week17Players.reduce((sum, p) => sum + p.projected_points, 0);
    
    const team2Week16Points = team2Week16?.points || 0;
    const team2Week17Points = team2Week17?.points || 0;
    const team2Week17Projected = team2Week17Players.reduce((sum, p) => sum + p.projected_points, 0);
    
    // Combined projection logic:
    // - Week 16: Show Week 16 actual + Week 16 projected
    // - Week 17: Show Week 16 final + Week 17 projected
    const team1TotalProjected = currentWeek === 16 
        ? team1Week16Players.reduce((sum, p) => sum + p.projected_points, 0)
        : team1Week16Points + team1Week17Projected;
    
    const team2TotalProjected = currentWeek === 16
        ? team2Week16Players.reduce((sum, p) => sum + p.projected_points, 0)
        : team2Week16Points + team2Week17Projected;
    
    return {
        matchup_id: 999,
        week: currentWeek,
        is_custom_playoff: true,
        team1: {
            user: matchup.team1.user,
            roster: matchup.team1.roster,
            total_points: team1Week16Points + team1Week17Points,
            total_projected: team1TotalProjected,
            starters: [], // Not used for custom playoff
            weeks: {
                week16: {
                    week: 16,
                    points: team1Week16Points,
                    projected_points: team1Week16Players.reduce((sum, p) => sum + p.projected_points, 0),
                    players: team1Week16Players,
                    is_final: true
                },
                week17: {
                    week: 17,
                    points: team1Week17Points,
                    projected_points: team1Week17Projected,
                    players: team1Week17Players,
                    is_final: currentWeek > 17
                }
            }
        },
        team2: {
            user: matchup.team2.user,
            roster: matchup.team2.roster,
            total_points: team2Week16Points + team2Week17Points,
            total_projected: team2TotalProjected,
            starters: [], // Not used for custom playoff
            weeks: {
                week16: {
                    week: 16,
                    points: team2Week16Points,
                    projected_points: team2Week16Players.reduce((sum, p) => sum + p.projected_points, 0),
                    players: team2Week16Players,
                    is_final: true
                },
                week17: {
                    week: 17,
                    points: team2Week17Points,
                    projected_points: team2Week17Projected,
                    players: team2Week17Players,
                    is_final: currentWeek > 17
                }
            }
        }
    };
}

function determineWeekCompletionStatus(nflState: any, week: number): boolean {
    // If the week is completely past, it's complete
    if (nflState.week > week) {
        return true;
    }
    
    // If the week is in the future, it's not complete
    if (nflState.week < week) {
        return false;
    }
    
    // For the current week, be more conservative
    // Only mark as complete if we're certain all games are done
    if (nflState.week === week) {
        // If we're in playoffs, the regular season is complete
        if (nflState.season_type === 'post') {
            return true;
        }
        
        // For Week 16, only mark complete if it's clearly past all game times
        if (week === 16) {
            const now = new Date();
            const currentDay = now.getDay(); // 0 = Sunday, 6 = Saturday
            const currentHour = now.getHours();
            
            // Only mark complete if it's Monday or later
            if (currentDay >= 1) {
                return true;
            }
            
            // Or if it's very late Sunday night (after midnight)
            if (currentDay === 0 && currentHour >= 24) {
                return true;
            }
            
            // Otherwise, keep as live since games might still be in progress
            return false;
        }
        
        // For other weeks, similar conservative approach
        if (week === 17) {
            const now = new Date();
            const currentDay = now.getDay();
            
            // Only complete if it's Monday or later
            if (currentDay >= 1) {
                return true;
            }
            
            return false;
        }
        
        // Default: current week is not complete unless we're sure
        return false;
    }
    
    return false;
}

function determinePlayerStatus(player: any, nflState: any, week: number, playerPoints: number = 0): 'not_started' | 'live' | 'finished' {
    // More sophisticated logic based on player points and week status
    
    // If the week is completely past, all games are finished
    if (nflState.week > week) {
        return 'finished';
    }
    
    // If the week is in the future, all games are not started
    if (nflState.week < week) {
        return 'not_started';
    }
    
    // For the current week, use player points as the primary indicator
    if (nflState.week === week) {
        // Check if it's a bye week team or invalid player
        if (!player || !player.team || player.team === 'FA') {
            return 'finished'; // Free agents or unknown players are considered finished
        }
        
        // Key insight: If a player has points, their game has started
        if (playerPoints > 0) {
            // Game has started and player has scored
            // Check if the game is likely finished based on timing
            const now = new Date();
            const currentDay = now.getDay(); // 0 = Sunday, 6 = Saturday
            const currentHour = now.getHours();
            
            // For Week 16 with Saturday games
            if (week === 16) {
                // If it's Sunday and player has Saturday points, game is finished
                if (currentDay === 0 && playerPoints > 0) {
                    return 'finished';
                }
                
                // If it's Saturday late night or later, Saturday games are finished
                if (currentDay === 6 && currentHour >= 23) {
                    return 'finished';
                }
                
                // If it's Monday or later, all games are finished
                if (currentDay >= 1) {
                    return 'finished';
                }
                
                // During Saturday game time with points, could be live or finished
                // Assume finished if they have points (conservative approach)
                return 'finished';
            }
            
            // For regular weeks, if player has points, assume game is finished
            // (This is a simplification - in reality we'd need real-time game status)
            return 'finished';
        }
        
        // Player has 0 points - game either hasn't started or player hasn't scored yet
        // This is the tricky part without real-time game data
        
        // For Week 16, use time-based heuristics
        if (week === 16) {
            const now = new Date();
            const currentDay = now.getDay();
            const currentHour = now.getHours();
            
            // If it's Monday or later, all games are finished (player just didn't score)
            if (currentDay >= 1) {
                return 'finished';
            }
            
            // If it's Sunday late night, all games are finished
            if (currentDay === 0 && currentHour >= 23) {
                return 'finished';
            }
            
            // If it's Sunday during game time (1 PM - 11 PM), could be live
            if (currentDay === 0 && currentHour >= 13 && currentHour < 23) {
                return 'live';
            }
            
            // If it's Sunday morning, games haven't started
            if (currentDay === 0 && currentHour < 13) {
                return 'not_started';
            }
            
            // If it's Saturday during game time
            if (currentDay === 6 && currentHour >= 13 && currentHour < 23) {
                return 'live';
            }
            
            // If it's Saturday before games
            if (currentDay === 6 && currentHour < 13) {
                return 'not_started';
            }
        }
        
        // For Week 17 (future week from current perspective)
        if (week === 17 && nflState.week === 16) {
            return 'not_started';
        }
        
        // Default for current week with no points: assume not started
        return 'not_started';
    }
    
    return 'not_started';
}

async function getPlayerProjection(player: any, position: string, playerId: string, week: number = 16): Promise<number> {
    // First try to get Sleeper projection
    try {
        const sleeperProjection = await getSleeperProjection(playerId, week);
        if (sleeperProjection > 0) {
            return sleeperProjection;
        }
    } catch (error) {
        console.warn(`Could not fetch Sleeper projection for player ${playerId}:`, error);
    }
    
    // Fallback to position-based estimation with player-specific variance
    const baseProjections: Record<string, number> = {
        'QB': 18.0,
        'RB': 12.0,
        'WR': 10.0,
        'TE': 8.0,
        'K': 7.0,
        'DEF': 8.0
    };
    
    const base = baseProjections[position] || 5.0;
    
    // Create player-specific variance using player ID as seed
    const playerSeed = parseInt(playerId.slice(-3)) || 1;
    const normalizedSeed = (playerSeed % 100) / 100;
    
    const variance = base * 0.5;
    const offset = (normalizedSeed - 0.5) * variance;
    
    const projection = Math.max(2.0, base + offset);
    return Math.round(projection * 10) / 10;
}
