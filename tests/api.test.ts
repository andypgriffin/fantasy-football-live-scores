import { jest } from '@jest/globals';
import axios from 'axios';
import { processLiveScores, getMatchupDetails, getCurrentWeek, getUsers, getLeagueRosters } from '../src/sleeper/live-scoring.js';
import { getSleeperProjections } from '../src/sleeper/projections.js';
import { 
  getCurrentMatchups, 
  getMatchupDetails as getMatchupDetailsAPI,
  getLeagueStandings,
  getProjectionsTest
} from '../src/api/matchups.js';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// Mock the live-scoring module
jest.mock('../src/sleeper/live-scoring.js');
const mockedProcessLiveScores = processLiveScores as jest.MockedFunction<typeof processLiveScores>;
const mockedGetMatchupDetails = getMatchupDetails as jest.MockedFunction<typeof getMatchupDetails>;
const mockedGetCurrentWeek = getCurrentWeek as jest.MockedFunction<typeof getCurrentWeek>;
const mockedGetUsers = getUsers as jest.MockedFunction<typeof getUsers>;
const mockedGetLeagueRosters = getLeagueRosters as jest.MockedFunction<typeof getLeagueRosters>;

// Mock the projections module
jest.mock('../src/sleeper/projections.js');
const mockedGetSleeperProjections = getSleeperProjections as jest.MockedFunction<typeof getSleeperProjections>;

describe('API Endpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getCurrentMatchups', () => {
    it('should filter out null matchup IDs (issue we encountered)', async () => {
      mockedProcessLiveScores.mockResolvedValue([
        {
          matchup_id: 1,
          week: 16,
          team1: {
            user: { user_id: 'user1', username: 'User1', display_name: 'User One', avatar: 'avatar1' },
            roster: { roster_id: 1, owner_id: 'user1', players: [], starters: [], settings: { wins: 5, losses: 8, ties: 0, fpts: 1200, fpts_against: 1300 } },
            points: 100,
            starters: []
          },
          team2: {
            user: { user_id: 'user2', username: 'User2', display_name: 'User Two', avatar: 'avatar2' },
            roster: { roster_id: 2, owner_id: 'user2', players: [], starters: [], settings: { wins: 4, losses: 9, ties: 0, fpts: 1100, fpts_against: 1400 } },
            points: 90,
            starters: []
          },
          is_complete: false
        },
        {
          matchup_id: null as any, // This should be filtered out
          week: 16,
          team1: {
            user: { user_id: 'user3', username: 'User3', display_name: 'User Three', avatar: 'avatar3' },
            roster: { roster_id: 3, owner_id: 'user3', players: [], starters: [], settings: { wins: 3, losses: 10, ties: 0, fpts: 1000, fpts_against: 1500 } },
            points: 80,
            starters: []
          },
          team2: {
            user: { user_id: 'user4', username: 'User4', display_name: 'User Four', avatar: 'avatar4' },
            roster: { roster_id: 4, owner_id: 'user4', players: [], starters: [], settings: { wins: 2, losses: 11, ties: 0, fpts: 900, fpts_against: 1600 } },
            points: 70,
            starters: []
          },
          is_complete: false
        }
      ]);

      const matchups = await getCurrentMatchups(16);

      expect(matchups).toHaveLength(1); // Null matchup ID filtered out
      expect(matchups[0].matchup_id).toBe(1);
    });

    it('should handle custom playoff matchups correctly', async () => {
      mockedProcessLiveScores.mockResolvedValue([
        {
          matchup_id: 999, // Custom playoff matchup
          week: 16,
          team1: {
            user: { user_id: 'user9', username: 'User9', display_name: 'Ninth Place', avatar: 'avatar9' },
            roster: { roster_id: 9, owner_id: 'user9', players: [], starters: [], settings: { wins: 5, losses: 8, ties: 0, fpts: 1200, fpts_against: 1300 } },
            points: 180, // Combined weeks 16+17
            starters: []
          },
          team2: {
            user: { user_id: 'user10', username: 'User10', display_name: 'Tenth Place', avatar: 'avatar10' },
            roster: { roster_id: 10, owner_id: 'user10', players: [], starters: [], settings: { wins: 4, losses: 9, ties: 0, fpts: 1100, fpts_against: 1400 } },
            points: 175, // Combined weeks 16+17
            starters: []
          },
          is_complete: false,
          is_custom_playoff: true
        }
      ]);

      const matchups = await getCurrentMatchups(16);

      expect(matchups[0].is_custom_playoff).toBe(true);
      expect(matchups[0].matchup_id).toBe(999);
    });

    it('should round points correctly', async () => {
      mockedProcessLiveScores.mockResolvedValue([
        {
          matchup_id: 1,
          week: 16,
          team1: {
            user: { user_id: 'user1', username: 'User1', display_name: 'User One', avatar: 'avatar1' },
            roster: { roster_id: 1, owner_id: 'user1', players: [], starters: [], settings: { wins: 5, losses: 8, ties: 0, fpts: 1200, fpts_against: 1300 } },
            points: 123.456789, // Should be rounded
            starters: []
          },
          team2: {
            user: { user_id: 'user2', username: 'User2', display_name: 'User Two', avatar: 'avatar2' },
            roster: { roster_id: 2, owner_id: 'user2', players: [], starters: [], settings: { wins: 4, losses: 9, ties: 0, fpts: 1100, fpts_against: 1400 } },
            points: 98.123456, // Should be rounded
            starters: []
          },
          is_complete: true
        }
      ]);

      const matchups = await getCurrentMatchups(16);

      expect(matchups[0].team1.points).toBe(123.46);
      expect(matchups[0].team2.points).toBe(98.12);
    });
  });

  describe('getProjectionsTest', () => {
    it('should handle empty projections gracefully (2025 season issue)', async () => {
      mockedGetSleeperProjections.mockResolvedValue([]);
      mockedAxios.get.mockResolvedValue({
        data: [
          { player_id: '123', stats: { adp_dd_ppr: 100 } } // Only ADP data
        ]
      });

      const result = await getProjectionsTest(16);

      expect(result.total_projections).toBe(0);
      expect(result.sample_projections).toEqual([]);
      expect(result.raw_data_info.total_raw).toBe(1);
    });

    it('should handle API errors in projection testing', async () => {
      mockedGetSleeperProjections.mockRejectedValue(new Error('API Error'));
      mockedAxios.get.mockRejectedValue(new Error('Network Error'));

      const result = await getProjectionsTest(16);

      expect(result.error).toBe('Failed to fetch projections');
    });

    it('should return sample projections when data is available', async () => {
      const mockProjections = Array.from({ length: 15 }, (_, i) => ({
        player_id: `player_${i}`,
        stats: { pts_ppr: 10 + i },
        player: { first_name: `Player${i}`, last_name: 'Test', position: 'QB' },
        team: 'KC',
        opponent: 'DEN',
        date: '2024-12-22'
      }));

      mockedGetSleeperProjections.mockResolvedValue(mockProjections as any);
      mockedAxios.get.mockResolvedValue({ data: mockProjections });

      const result = await getProjectionsTest(16);

      expect(result.total_projections).toBe(15);
      expect(result.sample_projections).toHaveLength(10); // Limited to 10 samples
    });
  });

  describe('getLeagueStandings', () => {
    it('should calculate win percentages correctly', async () => {
      mockedGetUsers.mockResolvedValue([
        { user_id: 'user1', username: 'User1', display_name: 'User One', avatar: 'avatar1' },
        { user_id: 'user2', username: 'User2', display_name: 'User Two', avatar: 'avatar2' }
      ]);

      mockedGetLeagueRosters.mockResolvedValue([
        { roster_id: 1, owner_id: 'user1', players: [], starters: [], settings: { wins: 10, losses: 3, ties: 0, fpts: 1500, fpts_against: 1200 } },
        { roster_id: 2, owner_id: 'user2', players: [], starters: [], settings: { wins: 8, losses: 5, ties: 0, fpts: 1400, fpts_against: 1300 } }
      ]);

      const standings = await getLeagueStandings();

      expect(standings[0].win_percentage).toBe(76.9); // 10/13 * 100, rounded
      expect(standings[1].win_percentage).toBe(61.5); // 8/13 * 100, rounded
    });

    it('should handle ties in win percentage calculation', async () => {
      mockedGetUsers.mockResolvedValue([
        { user_id: 'user1', username: 'User1', display_name: 'User One', avatar: 'avatar1' },
        { user_id: 'user2', username: 'User2', display_name: 'User Two', avatar: 'avatar2' }
      ]);

      mockedGetLeagueRosters.mockResolvedValue([
        { roster_id: 1, owner_id: 'user1', players: [], starters: [], settings: { wins: 8, losses: 4, ties: 1, fpts: 1500, fpts_against: 1200 } },
        { roster_id: 2, owner_id: 'user2', players: [], starters: [], settings: { wins: 8, losses: 4, ties: 1, fpts: 1400, fpts_against: 1300 } }
      ]);

      const standings = await getLeagueStandings();

      // Same win percentage, should be sorted by points_for
      expect(standings[0].points_for).toBe(1500);
      expect(standings[1].points_for).toBe(1400);
    });

    it('should handle missing user data gracefully', async () => {
      mockedGetUsers.mockResolvedValue([
        { user_id: 'user1', username: 'User1', display_name: 'User One', avatar: 'avatar1' }
        // Missing user2
      ]);

      mockedGetLeagueRosters.mockResolvedValue([
        { roster_id: 1, owner_id: 'user1', players: [], starters: [], settings: { wins: 10, losses: 3, ties: 0, fpts: 1500, fpts_against: 1200 } },
        { roster_id: 2, owner_id: 'user2', players: [], starters: [], settings: { wins: 8, losses: 5, ties: 0, fpts: 1400, fpts_against: 1300 } }
      ]);

      const standings = await getLeagueStandings();

      expect(standings).toHaveLength(1); // Only user1 should be included
    });
  });

  describe('Error Handling', () => {
    it('should handle network timeouts', async () => {
      const timeoutError = new Error('ETIMEDOUT');
      mockedProcessLiveScores.mockRejectedValue(timeoutError);

      await expect(getCurrentMatchups()).rejects.toThrow('ETIMEDOUT');
    });

    it('should handle rate limiting', async () => {
      const rateLimitError = new Error('Rate limited');
      (rateLimitError as any).response = { status: 429 };
      
      mockedProcessLiveScores.mockRejectedValue(rateLimitError);

      await expect(getCurrentMatchups()).rejects.toThrow('Rate limited');
    });

    it('should handle malformed API responses', async () => {
      mockedProcessLiveScores.mockResolvedValue(null as any);

      await expect(getCurrentMatchups()).rejects.toThrow();
    });
  });
});