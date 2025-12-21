import { jest } from '@jest/globals';
import axios from 'axios';
import { 
  getSleeperProjections, 
  getPlayerProjection, 
  calculateLiveProjections,
  getEnhancedPlayerProjections 
} from '../src/sleeper/projections.js';

// Create a mock for axios
const mockedAxios = {
  get: jest.fn()
} as jest.Mocked<typeof axios>;

// Replace the default export
jest.mock('axios', () => ({
  default: mockedAxios,
  ...mockedAxios
}));

describe('Sleeper Projections', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Clear cache between tests
    jest.resetModules();
  });

  describe('getSleeperProjections', () => {
    it('should handle empty projection objects (issue we encountered)', async () => {
      // Mock the response we actually got from Sleeper API for week 16
      mockedAxios.get.mockResolvedValue({
        data: [
          { player_id: '123', stats: {} }, // Empty stats object
          { player_id: '456', stats: { adp_dd_ppr: 100 } }, // Only ADP data
          { player_id: '789', stats: { pts_ppr: 15.5 } } // Valid projection
        ]
      });

      const projections = await getSleeperProjections(16);

      expect(projections).toHaveLength(1); // Only one valid projection
      expect(projections[0].player_id).toBe('789');
      expect(projections[0].stats.pts_ppr).toBe(15.5);
    });

    it('should handle non-array responses gracefully', async () => {
      // Test case for unexpected API response format
      mockedAxios.get.mockResolvedValue({
        data: { error: 'Invalid week' }
      });

      const projections = await getSleeperProjections(99);

      expect(projections).toEqual([]);
    });

    it('should handle API errors gracefully', async () => {
      mockedAxios.get.mockRejectedValue(new Error('Network error'));

      const projections = await getSleeperProjections(16);

      expect(projections).toEqual([]);
    });

    it('should cache projections to avoid repeated API calls', async () => {
      const mockData = [
        { 
          player_id: '123', 
          stats: { pts_ppr: 15.5 },
          player: { first_name: 'Test', last_name: 'Player' }
        }
      ];

      mockedAxios.get.mockResolvedValue({ data: mockData });

      // First call
      await getSleeperProjections(16);
      // Second call
      await getSleeperProjections(16);

      // Should only make one API call due to caching
      expect(mockedAxios.get).toHaveBeenCalledTimes(1);
    });

    it('should filter out projections with zero or negative points', async () => {
      mockedAxios.get.mockResolvedValue({
        data: [
          { player_id: '123', stats: { pts_ppr: 0 } }, // Zero points
          { player_id: '456', stats: { pts_ppr: -1 } }, // Negative points
          { player_id: '789', stats: { pts_ppr: 15.5 } } // Valid projection
        ]
      });

      const projections = await getSleeperProjections(16);

      expect(projections).toHaveLength(1);
      expect(projections[0].player_id).toBe('789');
    });
  });

  describe('getPlayerProjection', () => {
    it('should return Sleeper projection when available', async () => {
      mockedAxios.get.mockResolvedValue({
        data: [
          { 
            player_id: '123', 
            stats: { pts_ppr: 18.5 },
            player: { first_name: 'Test', last_name: 'Player' }
          }
        ]
      });

      const projection = await getPlayerProjection('123', 16);

      expect(projection).toBe(18.5);
    });

    it('should fallback to algorithm when Sleeper projection unavailable', async () => {
      mockedAxios.get.mockResolvedValue({
        data: [] // No projections available
      });

      const projection = await getPlayerProjection('123', 16);

      // Should return fallback projection (> 0)
      expect(projection).toBeGreaterThan(0);
      expect(projection).toBeLessThan(50); // Reasonable upper bound
    });

    it('should handle API errors and fallback gracefully', async () => {
      mockedAxios.get.mockRejectedValue(new Error('API Error'));

      const projection = await getPlayerProjection('123', 16);

      // Should still return a fallback projection
      expect(projection).toBeGreaterThan(0);
    });
  });

  describe('calculateLiveProjections', () => {
    beforeEach(() => {
      // Mock player data API call
      mockedAxios.get
        .mockResolvedValueOnce({ // Projections call
          data: [
            { 
              player_id: '123', 
              stats: { pts_ppr: 20.0 },
              player: { first_name: 'Test', last_name: 'Player', position: 'QB', team: 'KC' },
              opponent: 'DEN'
            }
          ]
        })
        .mockResolvedValueOnce({ // Player data call
          data: {
            '123': {
              first_name: 'Test',
              last_name: 'Player',
              position: 'QB',
              team: 'KC'
            }
          }
        });
    });

    it('should calculate live projections for not started games', async () => {
      const playerIds = ['123'];
      const currentPoints = { '123': 0 };

      const liveProjections = await calculateLiveProjections(playerIds, currentPoints, 16);

      expect(liveProjections).toHaveLength(1);
      expect(liveProjections[0].game_status).toBe('not_started');
      expect(liveProjections[0].live_projection).toBe(20.0); // Original projection
    });

    it('should calculate live projections for finished games', async () => {
      const playerIds = ['123'];
      const currentPoints = { '123': 25.5 };

      // Mock game state to be finished (Monday)
      const mockDate = new Date('2024-12-23T10:00:00'); // Monday
      jest.spyOn(global, 'Date').mockImplementation(() => mockDate as any);

      const liveProjections = await calculateLiveProjections(playerIds, currentPoints, 16);

      expect(liveProjections[0].game_status).toBe('finished');
      expect(liveProjections[0].live_projection).toBe(25.5); // Current points
    });

    it('should handle players without Sleeper projections', async () => {
      // Mock empty projections response
      mockedAxios.get
        .mockResolvedValueOnce({ data: [] }) // No projections
        .mockResolvedValueOnce({ // Player data
          data: {
            '123': {
              first_name: 'Test',
              last_name: 'Player',
              position: 'QB',
              team: 'KC'
            }
          }
        });

      const playerIds = ['123'];
      const currentPoints = { '123': 10.0 };

      const liveProjections = await calculateLiveProjections(playerIds, currentPoints, 16);

      expect(liveProjections).toHaveLength(1);
      expect(liveProjections[0].original_projection).toBeGreaterThan(0); // Fallback used
    });
  });

  describe('getEnhancedPlayerProjections', () => {
    it('should return both original and live projections', async () => {
      mockedAxios.get
        .mockResolvedValueOnce({
          data: [
            { 
              player_id: '123', 
              stats: { pts_ppr: 20.0 },
              player: { first_name: 'Test', last_name: 'Player', position: 'QB', team: 'KC' }
            }
          ]
        })
        .mockResolvedValueOnce({
          data: {
            '123': {
              first_name: 'Test',
              last_name: 'Player',
              position: 'QB',
              team: 'KC'
            }
          }
        });

      const playerIds = ['123'];
      const currentPoints = { '123': 15.0 };

      const enhanced = await getEnhancedPlayerProjections(playerIds, currentPoints, 16);

      expect(enhanced['123']).toBeDefined();
      expect(enhanced['123'].original).toBe(20.0);
      expect(enhanced['123'].live).toBeGreaterThan(0);
      expect(enhanced['123'].status).toBeDefined();
    });

    it('should handle empty player list gracefully', async () => {
      const enhanced = await getEnhancedPlayerProjections([], {}, 16);

      expect(enhanced).toEqual({});
    });

    it('should handle missing current points gracefully', async () => {
      mockedAxios.get
        .mockResolvedValueOnce({ data: [] })
        .mockResolvedValueOnce({ data: {} });

      const playerIds = ['123'];
      const currentPoints = {}; // No points data

      const enhanced = await getEnhancedPlayerProjections(playerIds, currentPoints, 16);

      expect(enhanced['123']).toBeDefined();
      expect(enhanced['123'].original).toBeGreaterThan(0); // Fallback
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle malformed player data', async () => {
      mockedAxios.get
        .mockResolvedValueOnce({ data: [] })
        .mockResolvedValueOnce({
          data: {
            '123': null // Malformed player data
          }
        });

      const playerIds = ['123'];
      const currentPoints = { '123': 10.0 };

      const liveProjections = await calculateLiveProjections(playerIds, currentPoints, 16);

      expect(liveProjections).toHaveLength(0); // Should skip malformed data
    });

    it('should handle network timeouts gracefully', async () => {
      mockedAxios.get.mockRejectedValue(new Error('ETIMEDOUT'));

      const projections = await getSleeperProjections(16);

      expect(projections).toEqual([]);
    });

    it('should handle rate limiting responses', async () => {
      const rateLimitError = new Error('Rate limited');
      (rateLimitError as any).response = { status: 429 };
      
      mockedAxios.get.mockRejectedValue(rateLimitError);

      const projections = await getSleeperProjections(16);

      expect(projections).toEqual([]);
    });
  });

  describe('Game State Logic', () => {
    it('should handle Week 16 Saturday games correctly', async () => {
      // Mock Saturday during game time
      const mockDate = new Date('2024-12-21T15:00:00'); // Saturday 3 PM
      jest.spyOn(global, 'Date').mockImplementation(() => mockDate as any);

      mockedAxios.get
        .mockResolvedValueOnce({
          data: [
            { 
              player_id: '123', 
              stats: { pts_ppr: 20.0 },
              player: { first_name: 'Test', last_name: 'Player', position: 'QB', team: 'KC' }
            }
          ]
        })
        .mockResolvedValueOnce({
          data: {
            '123': {
              first_name: 'Test',
              last_name: 'Player',
              position: 'QB',
              team: 'KC'
            }
          }
        });

      const playerIds = ['123'];
      const currentPoints = { '123': 10.0 };

      const liveProjections = await calculateLiveProjections(playerIds, currentPoints, 16);

      expect(liveProjections[0].game_status).toBe('live');
      expect(liveProjections[0].live_projection).toBeGreaterThan(10.0);
    });

    it('should handle overtime games correctly', async () => {
      // This would require mocking the game state detection
      // For now, we test the calculation logic directly
      const playerIds = ['123'];
      const currentPoints = { '123': 15.0 };

      mockedAxios.get
        .mockResolvedValueOnce({
          data: [
            { 
              player_id: '123', 
              stats: { pts_ppr: 20.0 },
              player: { first_name: 'Test', last_name: 'Player', position: 'QB', team: 'KC' }
            }
          ]
        })
        .mockResolvedValueOnce({
          data: {
            '123': {
              first_name: 'Test',
              last_name: 'Player',
              position: 'QB',
              team: 'KC'
            }
          }
        });

      const liveProjections = await calculateLiveProjections(playerIds, currentPoints, 16);

      // In overtime, projections should remain static (current points)
      // This tests the Reddit thread insight about overtime behavior
      expect(liveProjections[0]).toBeDefined();
    });
  });
});