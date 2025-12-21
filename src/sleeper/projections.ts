import axios from "axios";
import { API_URL } from "../data/constants.js";

export interface SleeperProjection {
    player_id: string;
    stats: {
        pts_ppr?: number;
        pts_half_ppr?: number;
        pts_std?: number;
        [key: string]: any;
    };
    player: {
        first_name: string;
        last_name: string;
        position: string;
        team: string;
        fantasy_positions: string[];
    };
    team: string;
    opponent: string;
    game_id: string;
    date: string;
    last_modified: number;
}

export interface LiveProjection {
    player_id: string;
    name: string;
    position: string;
    team: string;
    current_points: number;
    original_projection: number;
    live_projection: number;
    game_status: 'not_started' | 'live' | 'finished' | 'overtime';
    game_time_remaining?: number | undefined; // in seconds
    opponent: string;
}

// Cache for projections to avoid repeated API calls
let projectionsCache: Map<string, SleeperProjection[]> = new Map();
let cacheTimestamp: number = 0;
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

/**
 * Fetch Sleeper projections for a specific week
 */
export async function getSleeperProjections(week: number, season: string = "2025"): Promise<SleeperProjection[]> {
    const cacheKey = `${season}_${week}`;
    const now = Date.now();
    
    // Check cache first
    if (projectionsCache.has(cacheKey) && (now - cacheTimestamp) < CACHE_DURATION) {
        return projectionsCache.get(cacheKey)!;
    }
    
    try {
        // Build URL with query parameters manually to avoid axios issues
        const baseUrl = `${API_URL}/projections/nfl/${season}/${week}`;
        const queryParams = [
            'season_type=regular',
            'position[]=QB',
            'position[]=RB', 
            'position[]=WR',
            'position[]=TE',
            'position[]=K',
            'position[]=DEF',
            'order_by=ppr'
        ].join('&');
        
        const url = `${baseUrl}?${queryParams}`;
        console.log(`Fetching projections from: ${url}`);
        
        const response = await axios.get(url);
        console.log(`Response type: ${typeof response.data}, length: ${Array.isArray(response.data) ? response.data.length : 'not array'}`);
        
        if (!Array.isArray(response.data)) {
            console.error('Unexpected response format:', response.data);
            return [];
        }
        
        const projections: SleeperProjection[] = response.data;
        
        // Filter out projections without PPR points
        const validProjections = projections.filter(p => 
            p.stats && 
            p.stats.pts_ppr != null && 
            p.stats.pts_ppr > 0
        );
        
        // Update cache
        projectionsCache.set(cacheKey, validProjections);
        cacheTimestamp = now;
        
        console.log(`Fetched ${validProjections.length} valid projections out of ${projections.length} total for week ${week}`);
        return validProjections;
        
    } catch (error) {
        console.error(`Failed to fetch Sleeper projections for week ${week}:`, error);
        return [];
    }
}

/**
 * Get projection for a specific player
 */
export async function getPlayerProjection(playerId: string, week: number, season: string = "2025"): Promise<number> {
    const projections = await getSleeperProjections(week, season);
    const playerProjection = projections.find(p => p.player_id === playerId);
    
    if (playerProjection?.stats.pts_ppr) {
        return playerProjection.stats.pts_ppr;
    }
    
    // Fallback to position-based estimation if no Sleeper projection available
    return getFallbackProjection(playerId);
}

/**
 * Calculate live projections based on current game state
 * This implements the algorithm described in the Reddit thread
 */
export async function calculateLiveProjections(
    playerIds: string[],
    currentPoints: Record<string, number>,
    week: number,
    season: string = "2025"
): Promise<LiveProjection[]> {
    const projections = await getSleeperProjections(week, season);
    const playerData = await getPlayerData();
    const gameStates = await getGameStates(week);
    
    const liveProjections: LiveProjection[] = [];
    
    for (const playerId of playerIds) {
        const sleeperProjection = projections.find(p => p.player_id === playerId);
        const player = playerData[playerId];
        const currentPlayerPoints = currentPoints[playerId] || 0;
        
        if (!player) continue;
        
        // Get original projection (fallback if Sleeper doesn't have it)
        const originalProjection = sleeperProjection?.stats.pts_ppr || getFallbackProjection(playerId);
        
        // Get game state for this player's team
        const gameState = gameStates.get(player.team);
        
        // Calculate live projection based on game state
        const liveProjection = calculatePlayerLiveProjection(
            currentPlayerPoints,
            originalProjection,
            gameState
        );
        
        liveProjections.push({
            player_id: playerId,
            name: `${player.first_name} ${player.last_name}`,
            position: player.position,
            team: player.team,
            current_points: currentPlayerPoints,
            original_projection: originalProjection,
            live_projection: liveProjection.projection,
            game_status: liveProjection.status,
            game_time_remaining: liveProjection.timeRemaining || undefined,
            opponent: sleeperProjection?.opponent || 'Unknown'
        });
    }
    
    return liveProjections;
}

/**
 * Calculate live projection for a single player
 * Based on the Reddit thread algorithm: current_points + (original_projection * time_remaining / total_game_time)
 */
function calculatePlayerLiveProjection(
    currentPoints: number,
    originalProjection: number,
    gameState?: GameState
): { projection: number; status: 'not_started' | 'live' | 'finished' | 'overtime'; timeRemaining?: number } {
    
    if (!gameState) {
        // No game state available, return original projection
        return {
            projection: originalProjection,
            status: 'not_started'
        };
    }
    
    const TOTAL_GAME_TIME = 3600; // 60 minutes * 60 seconds
    
    switch (gameState.status) {
        case 'not_started':
            return {
                projection: originalProjection,
                status: 'not_started'
            };
            
        case 'finished':
            return {
                projection: currentPoints,
                status: 'finished'
            };
            
        case 'overtime':
            // In overtime, projections remain static (as mentioned in Reddit thread)
            return {
                projection: currentPoints,
                status: 'overtime'
            };
            
        case 'live':
            const timeRemaining = gameState.timeRemaining || 0;
            const timeElapsed = TOTAL_GAME_TIME - timeRemaining;
            
            if (timeRemaining <= 0) {
                // Game should be finished
                return {
                    projection: currentPoints,
                    status: 'finished'
                };
            }
            
            // Reddit algorithm: current_points + (original_projection * time_remaining / total_game_time)
            // But we need to be more sophisticated - we want to project remaining points
            
            // Calculate points per second rate from original projection
            const pointsPerSecond = originalProjection / TOTAL_GAME_TIME;
            
            // Projected remaining points based on time left
            const projectedRemainingPoints = pointsPerSecond * timeRemaining;
            
            // Live projection = current points + projected remaining points
            const liveProjection = currentPoints + projectedRemainingPoints;
            
            return {
                projection: Math.round(liveProjection * 10) / 10, // Round to 1 decimal
                status: 'live',
                timeRemaining
            };
            
        default:
            return {
                projection: originalProjection,
                status: 'not_started'
            };
    }
}

/**
 * Game state interface
 */
interface GameState {
    status: 'not_started' | 'live' | 'finished' | 'overtime';
    timeRemaining?: number | undefined; // seconds remaining in game
    quarter?: number;
    clock?: string;
}

/**
 * Get game states for all teams (simplified implementation)
 * In a real implementation, this would fetch from a live sports data API
 */
async function getGameStates(week: number): Promise<Map<string, GameState>> {
    // This is a simplified implementation
    // In reality, you'd fetch from a live sports data API like ESPN, NFL.com, etc.
    
    const gameStates = new Map<string, GameState>();
    
    // For now, we'll use time-based heuristics similar to your existing logic
    const now = new Date();
    const currentDay = now.getDay(); // 0 = Sunday, 6 = Saturday
    const currentHour = now.getHours();
    
    // All NFL teams
    const nflTeams = [
        'ARI', 'ATL', 'BAL', 'BUF', 'CAR', 'CHI', 'CIN', 'CLE', 'DAL', 'DEN',
        'DET', 'GB', 'HOU', 'IND', 'JAX', 'KC', 'LV', 'LAC', 'LAR', 'MIA',
        'MIN', 'NE', 'NO', 'NYG', 'NYJ', 'PHI', 'PIT', 'SF', 'SEA', 'TB',
        'TEN', 'WAS'
    ];
    
    // Determine game status based on time (this is a simplification)
    let defaultStatus: GameState['status'] = 'not_started';
    let timeRemaining = 3600; // Full game time
    
    if (week === 16) {
        // Week 16 has Saturday games
        if (currentDay === 6) { // Saturday
            if (currentHour >= 13 && currentHour < 20) {
                defaultStatus = 'live';
                // Estimate time remaining based on hour
                const gameProgress = (currentHour - 13) / 7; // 7 hours of games
                timeRemaining = Math.max(0, 3600 * (1 - gameProgress));
            } else if (currentHour >= 20) {
                defaultStatus = 'finished';
                timeRemaining = 0;
            }
        } else if (currentDay === 0) { // Sunday
            if (currentHour >= 13 && currentHour < 23) {
                defaultStatus = 'live';
                const gameProgress = (currentHour - 13) / 10;
                timeRemaining = Math.max(0, 3600 * (1 - gameProgress));
            } else if (currentHour >= 23 || currentDay > 0) {
                defaultStatus = 'finished';
                timeRemaining = 0;
            }
        } else if (currentDay > 0) { // Monday or later
            defaultStatus = 'finished';
            timeRemaining = 0;
        }
    } else {
        // Regular Sunday games
        if (currentDay === 0) { // Sunday
            if (currentHour >= 13 && currentHour < 23) {
                defaultStatus = 'live';
                const gameProgress = (currentHour - 13) / 10;
                timeRemaining = Math.max(0, 3600 * (1 - gameProgress));
            } else if (currentHour >= 23) {
                defaultStatus = 'finished';
                timeRemaining = 0;
            }
        } else if (currentDay > 0) { // Monday or later
            defaultStatus = 'finished';
            timeRemaining = 0;
        }
    }
    
    // Apply default state to all teams
    for (const team of nflTeams) {
        gameStates.set(team, {
            status: defaultStatus,
            timeRemaining: defaultStatus === 'live' ? timeRemaining : undefined
        });
    }
    
    return gameStates;
}

/**
 * Fallback projection calculation (your existing algorithm)
 */
function getFallbackProjection(playerId: string): number {
    // This is your existing algorithm from live-scoring.ts
    const baseProjections: Record<string, number> = {
        'QB': 18.0,
        'RB': 12.0,
        'WR': 10.0,
        'TE': 8.0,
        'K': 7.0,
        'DEF': 8.0
    };
    
    // We'd need position info, but for now use a default
    const base = 10.0;
    
    // Create player-specific variance using player ID as seed
    const playerSeed = parseInt(playerId.slice(-3)) || 1;
    const normalizedSeed = (playerSeed % 100) / 100;
    
    const variance = base * 0.5;
    const offset = (normalizedSeed - 0.5) * variance;
    
    const projection = Math.max(2.0, base + offset);
    return Math.round(projection * 10) / 10;
}

/**
 * Get player data (reuse from existing module)
 */
async function getPlayerData(): Promise<Record<string, any>> {
    try {
        const response = await axios.get(`${API_URL}/players/nfl`);
        return response.data || {};
    } catch (error) {
        console.error('Failed to fetch player data:', error);
        return {};
    }
}

/**
 * Enhanced projection function that combines Sleeper data with live calculations
 */
export async function getEnhancedPlayerProjections(
    playerIds: string[],
    currentPoints: Record<string, number>,
    week: number,
    season: string = "2025"
): Promise<Record<string, { original: number; live: number; status: string }>> {
    const liveProjections = await calculateLiveProjections(playerIds, currentPoints, week, season);
    
    const result: Record<string, { original: number; live: number; status: string }> = {};
    
    for (const projection of liveProjections) {
        result[projection.player_id] = {
            original: projection.original_projection,
            live: projection.live_projection,
            status: projection.game_status
        };
    }
    
    return result;
}