import { jest } from '@jest/globals';
import axios from 'axios';
import { 
  processLiveScores, 
  getMatchupDetails,
  getCurrentWeek,
  getNFLState
} from '../src/sleeper/live-scoring.js';
import { getEnhancedPlayerProjections, getPlayerProjection } from '../src/sleeper/projections.js';

// Mock axios
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// Mock the projections module
jest.mock('../src/sleeper/projections.js');
const mockedGetEnhancedProjections = getEnhancedPlayerProjections as jest.MockedFunction<typeof getEnhancedPlayerProjections>;
const mockedGetPlayerProjection = getPlayerProjection as jest.MockedFunction<typeof getPlayerProjection>;

describe('Live Scoring Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('processLiveScores', () => {
    it('should handle custom playoff matchup (9th vs 10th place)', async () => {
      // Mock NFL state
      mockedAxios.get.mockImplementation((url) => {
        if (url.includes('/state/nfl')) {
          return Promise.resolve({
            data: { week: 16, season_type: 'regular' }
          });
        }
        if (url.includes('/matchups/')) {
          return Promise.resolve({
            data: [
              { matchup_id: 1, roster_id: 1, points: 100, starters: ['123'], players_points: { '123': 100 } },
              { matchup_id: 1, roster_id: 2, points: 90, starters: ['456'], players_points: { '456': 90 } }
            ]
          });
        }
        if (url.includes('/users')) {
          return Promise.resolve({
            data: [
              { user_id: 'user1', username: 'User1', display_name: 'User One', avatar: 'avatar1' },
              { user_id: 'user2', username: 'User2', display_name: 'User Two', avatar: 'avatar2' }
            ]
          });
        }
        if (url.includes('/rosters')) {
          return Promise.resolve({
            data: [
              { roster_id: 1, owner_id: 'user1', players: ['123'], starters: ['123'], settings: { wins: 5, losses: 8, ties: 0, fpts: 1200, fpts_against: 1300 } },
              { roster_id: 2, owner_id: 'user2', players: ['456'], starters: ['456'], settings: { wins: 4, losses: 9, ties: 0, fpts: 1100, fpts_against: 1400 } }
            ]
          });
        }
        return Promise.reject(new Error('Unknown URL'));
      });

      const matchups = await processLiveScores('test_league', 16);

      expect(matchups).toBeDefined();
      expect(Array.isArray(matchups)).toBe(true);
    });

    it('should handle week completion status correctly', async () => {
      // Mock Monday (week complete)
      const mockDate = new Date('2024-12-23T10:00:00'); // Monday
      jest.spyOn(global, 'Date').mockImplementation(() => mockDate as any);

      mockedAxios.get.mockImplementation((url) => {
        if (url.includes('/state/nfl')) {
          return Promise.resolve({
            data: { week: 16, season_type: 'regular' }
          });
        }
        if (url.includes('/matchups/')) {
          return Promise.resolve({
            data: [
              { matchup_id: 1, roster_id: 1, points: 100, starters: ['123'], players_points: { '123': 100 } },
              { matchup_id: 1, roster_id: 2, points: 90, starters: ['456'], players_points: { '456': 90 } }
            ]
          });
        }
        if (url.includes('/users')) {
          return Promise.resolve({
            data: [
              { user_id: 'user1', username: 'User1', display_name: 'User One', avatar: 'avatar1' },
              { user_id: 'user2', username: 'User2', display_name: 'User Two', avatar: 'avatar2' }
            ]
          });
        }
        if (url.includes('/rosters')) {
          return Promise.resolve({
            data: [
              { roster_id: 1, owner_id: 'user1', players: ['123'], starters: ['123'], settings: { wins: 5, losses: 8, ties: 0, fpts: 1200, fpts_against: 1300 } },
              { roster_id: 2, owner_id: 'user2', players: ['456'], starters: ['456'], settings: { wins: 4, losses: 9, ties: 0, fpts: 1100, fpts_against: 1400 } }
            ]
          });
        }
        return Promise.reject(new Error('Unknown URL'));
      });

      const matchups = await processLiveScores('test_league', 16);

      expect(matchups[0].is_complete).toBe(true);
    });

    it('should handle API errors gracefully', async () => {
      mockedAxios.get.mockRejectedValue(new Error('API Error'));

      await expect(processLiveScores('test_league', 16)).rejects.toThrow();
    });
  });

  describe('getMatchupDetails', () => {
    beforeEach(() => {
      // Mock enhanced projections
      mockedGetEnhancedProjections.mockResolvedValue({
        '123': { original: 20.0, live: 18.5, status: 'live' },
        '456': { original: 15.0, live: 16.2, status: 'live' }
      });
    });

    it('should enrich player details with enhanced projections', async () => {
      mockedAxios.get.mockImplementation((url) => {
        if (url.includes('/state/nfl')) {
          return Promise.resolve({
            data: { week: 16, season_type: 'regular' }
          });
        }
        if (url.includes('/matchups/')) {
          return Promise.resolve({
            data: [
              { matchup_id: 1, roster_id: 1, points: 100, starters: ['123'], players_points: { '123': 15.0 } },
              { matchup_id: 1, roster_id: 2, points: 90, starters: ['456'], players_points: { '456': 12.0 } }
            ]
          });
        }
        if (url.includes('/users')) {
          return Promise.resolve({
            data: [
              { user_id: 'user1', username: 'User1', display_name: 'User One', avatar: 'avatar1' },
              { user_id: 'user2', username: 'User2', display_name: 'User Two', avatar: 'avatar2' }
            ]
          });
        }
        if (url.includes('/rosters')) {
          return Promise.resolve({
            data: [
              { roster_id: 1, owner_id: 'user1', players: ['123'], starters: ['123'], settings: { wins: 5, losses: 8, ties: 0, fpts: 1200, fpts_against: 1300 } },
              { roster_id: 2, owner_id: 'user2', players: ['456'], starters: ['456'], settings: { wins: 4, losses: 9, ties: 0, fpts: 1100, fpts_against: 1400 } }
            ]
          });
        }
        if (url.includes('/players/nfl')) {
          return Promise.resolve({
            data: {
              '123': { first_name: 'Test', last_name: 'Player1', position: 'QB', team: 'KC' },
              '456': { first_name: 'Test', last_name: 'Player2', position: 'RB', team: 'SF' }
            }
          });
        }
        return Promise.reject(new Error('Unknown URL'));
      });

      const details = await getMatchupDetails('test_league', 1, 16);

      expect(details).toBeDefined();
      expect(details?.team1.starters).toBeDefined();
      expect(details?.team1.starters[0].projected_points).toBe(18.5); // Live projection
    });

    it('should handle matchup not found', async () => {
      mockedAxios.get.mockImplementation((url) => {
        if (url.includes('/state/nfl')) {
          return Promise.resolve({
            data: { week: 16, season_type: 'regular' }
          });
        }
        if (url.includes('/matchups/')) {
          return Promise.resolve({ data: [] });
        }
        if (url.includes('/users')) {
          return Promise.resolve({ data: [] });
        }
        if (url.includes('/rosters')) {
          return Promise.resolve({ data: [] });
        }
        return Promise.reject(new Error('Unknown URL'));
      });

      const details = await getMatchupDetails('test_league', 999, 16);

      expect(details).toBeNull();
    });

    it('should handle custom playoff matchup details', async () => {
      mockedAxios.get.mockImplementation((url) => {
        if (url.includes('/state/nfl')) {
          return Promise.resolve({
            data: { week: 16, season_type: 'regular' }
          });
        }
        if (url.includes('/matchups/16')) {
          return Promise.resolve({
            data: [
              { matchup_id: 1, roster_id: 9, points: 100, starters: ['123'], players_points: { '123': 100 } },
              { matchup_id: 1, roster_id: 10, points: 90, starters: ['456'], players_points: { '456': 90 } }
            ]
          });
        }
        if (url.includes('/matchups/17')) {
          return Promise.resolve({
            data: [
              { matchup_id: 1, roster_id: 9, points: 80, starters: ['123'], players_points: { '123': 80 } },
              { matchup_id: 1, roster_id: 10, points: 85, starters: ['456'], players_points: { '456': 85 } }
            ]
          });
        }
        if (url.includes('/users')) {
          return Promise.resolve({
            data: Array.from({ length: 10 }, (_, i) => ({
              user_id: `user${i + 1}`,
              username: `User${i + 1}`,
              display_name: `User ${i + 1}`,
              avatar: `avatar${i + 1}`
            }))
          });
        }
        if (url.includes('/rosters')) {
          return Promise.resolve({
            data: Array.from({ length: 10 }, (_, i) => ({
              roster_id: i + 1,
              owner_id: `user${i + 1}`,
              players: ['123'],
              starters: ['123'],
              settings: { 
                wins: 10 - i, 
                losses: i, 
                ties: 0, 
                fpts: 1500 - (i * 50), 
                fpts_against: 1200 + (i * 50) 
              }
            }))
          });
        }
        if (url.includes('/players/nfl')) {
          return Promise.resolve({
            data: {
              '123': { first_name: 'Test', last_name: 'Player1', position: 'QB', team: 'KC' },
              '456': { first_name: 'Test', last_name: 'Player2', position: 'RB', team: 'SF' }
            }
          });
        }
        return Promise.reject(new Error('Unknown URL'));
      });

      const matchups = await processLiveScores('test_league', 16);
      const customPlayoff = matchups.find(m => m.matchup_id === 999);

      expect(customPlayoff).toBeDefined();
      expect(customPlayoff?.is_custom_playoff).toBe(true);
    });
  });

  describe('Edge Cases', () => {
    it('should handle missing player data gracefully', async () => {
      mockedAxios.get.mockImplementation((url) => {
        if (url.includes('/state/nfl')) {
          return Promise.resolve({
            data: { week: 16, season_type: 'regular' }
          });
        }
        if (url.includes('/matchups/')) {
          return Promise.resolve({
            data: [
              { matchup_id: 1, roster_id: 1, points: 100, starters: ['999'], players_points: { '999': 100 } },
              { matchup_id: 1, roster_id: 2, points: 90, starters: ['888'], players_points: { '888': 90 } }
            ]
          });
        }
        if (url.includes('/users')) {
          return Promise.resolve({
            data: [
              { user_id: 'user1', username: 'User1', display_name: 'User One', avatar: 'avatar1' },
              { user_id: 'user2', username: 'User2', display_name: 'User Two', avatar: 'avatar2' }
            ]
          });
        }
        if (url.includes('/rosters')) {
          return Promise.resolve({
            data: [
              { roster_id: 1, owner_id: 'user1', players: ['999'], starters: ['999'], settings: { wins: 5, losses: 8, ties: 0, fpts: 1200, fpts_against: 1300 } },
              { roster_id: 2, owner_id: 'user2', players: ['888'], starters: ['888'], settings: { wins: 4, losses: 9, ties: 0, fpts: 1100, fpts_against: 1400 } }
            ]
          });
        }
        if (url.includes('/players/nfl')) {
          return Promise.resolve({
            data: {} // No player data
          });
        }
        return Promise.reject(new Error('Unknown URL'));
      });

      mockedGetEnhancedProjections.mockResolvedValue({
        '999': { original: 10.0, live: 10.0, status: 'not_started' },
        '888': { original: 10.0, live: 10.0, status: 'not_started' }
      });

      const details = await getMatchupDetails('test_league', 1, 16);

      expect(details).toBeDefined();
      expect(details?.team1.starters[0].name).toBe('Unknown Player');
    });

    it('should handle null/undefined points gracefully', async () => {
      mockedAxios.get.mockImplementation((url) => {
        if (url.includes('/state/nfl')) {
          return Promise.resolve({
            data: { week: 16, season_type: 'regular' }
          });
        }
        if (url.includes('/matchups/')) {
          return Promise.resolve({
            data: [
              { matchup_id: 1, roster_id: 1, points: null, starters: ['123'], players_points: {} },
              { matchup_id: 1, roster_id: 2, points: undefined, starters: ['456'], players_points: null }
            ]
          });
        }
        if (url.includes('/users')) {
          return Promise.resolve({
            data: [
              { user_id: 'user1', username: 'User1', display_name: 'User One', avatar: 'avatar1' },
              { user_id: 'user2', username: 'User2', display_name: 'User Two', avatar: 'avatar2' }
            ]
          });
        }
        if (url.includes('/rosters')) {
          return Promise.resolve({
            data: [
              { roster_id: 1, owner_id: 'user1', players: ['123'], starters: ['123'], settings: { wins: 5, losses: 8, ties: 0, fpts: 1200, fpts_against: 1300 } },
              { roster_id: 2, owner_id: 'user2', players: ['456'], starters: ['456'], settings: { wins: 4, losses: 9, ties: 0, fpts: 1100, fpts_against: 1400 } }
            ]
          });
        }
        return Promise.reject(new Error('Unknown URL'));
      });

      const matchups = await processLiveScores('test_league', 16);

      expect(matchups[0].team1.points).toBe(0);
      expect(matchups[0].team2.points).toBe(0);
    });
  });
});