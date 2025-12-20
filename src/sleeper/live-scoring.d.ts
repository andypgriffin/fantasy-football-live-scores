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
export declare function getCurrentWeek(): Promise<number>;
export declare function getLeagueRosters(leagueId: string): Promise<Roster[]>;
export declare function getMatchups(leagueId: string, week: number): Promise<Matchup[]>;
export declare function getUsers(leagueId: string): Promise<User[]>;
export declare function processLiveScores(leagueId: string, week?: number): Promise<ProcessedMatchup[]>;
//# sourceMappingURL=live-scoring.d.ts.map