import type { ProcessedMatchup } from "../sleeper/live-scoring.js";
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
export declare function getCurrentMatchups(week?: number): Promise<MatchupSummary[]>;
export declare function getMatchupDetails(matchupId: number, week?: number): Promise<ProcessedMatchup | null>;
export declare function getLeagueStandings(): Promise<any[]>;
//# sourceMappingURL=matchups.d.ts.map