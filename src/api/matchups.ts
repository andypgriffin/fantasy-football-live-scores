import { processLiveScores, getMatchupDetails as getMatchupDetailsFromScoring } from "../sleeper/live-scoring.js";
import type { ProcessedMatchup, MatchupDetails } from "../sleeper/live-scoring.js";
import { getUsers, getLeagueRosters } from "../sleeper/live-scoring.js";
import { LEAGUE_ID } from "../data/constants.js";
import { getSleeperProjections, calculateLiveProjections } from "../sleeper/projections.js";
import axios from "axios";

export interface MatchupSummary {
    matchup_id: number;
    week: number;
    team1: {
        name: string;
        avatar?: string;
        points: number;
        record: string;
    };
    team2: {
        name: string;
        avatar?: string;
        points: number;
        record: string;
    };
    status: 'live' | 'final' | 'upcoming';
    is_custom_playoff?: boolean;
    winner?: 'team1' | 'team2' | 'tie';
}

export async function getCurrentMatchups(week?: number): Promise<MatchupSummary[]> {
    const processedMatchups = await processLiveScores(LEAGUE_ID, week);
    
    // Fix: Remove duplicate matchups with null ID (keeps custom playoff matchup 999)
    const filteredMatchups = processedMatchups.filter(matchup => matchup.matchup_id !== null);
    
    return filteredMatchups.map(matchup => {
        const summary: MatchupSummary = {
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
            } else if (matchup.team2.points > matchup.team1.points) {
                summary.winner = 'team2';
            } else {
                summary.winner = 'tie';
            }
        }

        return summary;
    });
}

export async function getMatchupDetails(matchupId: number, week?: number): Promise<ProcessedMatchup | null> {
    const processedMatchups = await processLiveScores(LEAGUE_ID, week);
    return processedMatchups.find(m => m.matchup_id === matchupId) || null;
}

export async function getLeagueStandings() {
    const [users, rosters] = await Promise.all([
        getUsers(LEAGUE_ID),
        getLeagueRosters(LEAGUE_ID)
    ]);
    
    // Create user lookup map
    const userMap = new Map(users.map(user => [user.user_id, user]));
    
    return rosters
        .map(roster => {
            const user = userMap.get(roster.owner_id);
            if (!user) return null;
            
            return {
                name: user.display_name || user.username,
                avatar: user.avatar,
                wins: roster.settings.wins,
                losses: roster.settings.losses,
                ties: roster.settings.ties,
                points_for: roster.settings.fpts,
                points_against: roster.settings.fpts_against
            };
        })
        .filter(team => team !== null)
        .sort((a, b) => {
            const aWinPct = a.wins / (a.wins + a.losses + a.ties);
            const bWinPct = b.wins / (b.wins + b.losses + b.ties);
            
            if (aWinPct !== bWinPct) return bWinPct - aWinPct;
            return b.points_for - a.points_for;
        })
        .map((team, index) => ({
            rank: index + 1,
            ...team,
            record: `${team.wins}-${team.losses}${team.ties > 0 ? `-${team.ties}` : ''}`,
            win_percentage: Math.round((team.wins / (team.wins + team.losses + team.ties)) * 1000) / 10
        }));
}export async function getMatchupDetailsAPI(matchupId: number, week?: number): Promise<MatchupDetails | null> {
    return await getMatchupDetailsFromScoring(LEAGUE_ID, matchupId, week);
}

// New endpoint to test Sleeper projections
export async function getProjectionsTest(week: number = 16) {
    try {
        const projections = await getSleeperProjections(week);
        
        // Also get raw data to see what's available
        const rawUrl = `https://api.sleeper.app/projections/nfl/2025/${week}?season_type=regular&position[]=QB&order_by=ppr`;
        const rawResponse = await axios.get(rawUrl);
        const rawData = rawResponse.data;
        
        // Sample of raw data
        const rawSample = Array.isArray(rawData) ? rawData.slice(0, 3).map(p => ({
            player_id: p.player_id,
            name: p.player ? `${p.player.first_name} ${p.player.last_name}` : 'Unknown',
            stats: p.stats,
            has_ppr: p.stats && p.stats.pts_ppr != null
        })) : [];
        
        // Return a sample of projections for testing
        const sample = projections.slice(0, 10).map(p => ({
            player_id: p.player_id,
            name: `${p.player.first_name} ${p.player.last_name}`,
            position: p.player.position,
            team: p.team,
            opponent: p.opponent,
            projected_points: p.stats.pts_ppr,
            game_date: p.date
        }));
        
        return {
            week,
            total_projections: projections.length,
            sample_projections: sample,
            raw_data_info: {
                total_raw: Array.isArray(rawData) ? rawData.length : 0,
                raw_sample: rawSample,
                api_url: rawUrl
            }
        };
    } catch (error) {
        console.error('Error testing projections:', error);
        return {
            error: 'Failed to fetch projections',
            message: error instanceof Error ? error.message : 'Unknown error'
        };
    }
}