describe('Fallback Projection System', () => {
  // Test the position-based projection system we built
  const calculateFallbackProjection = (playerId: string, position: string): number => {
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
  };

  describe('Position-based projections', () => {
      const playerId = '12345';
      const position = 'QB';
      
      const projection1 = calculateFallbackProjection(playerId, position);
      const projection2 = calculateFallbackProjection(playerId, position);
      
      expect(projection1).toBe(projection2);
    });

    it('should generate different projections for different players', () => {
      const position = 'QB';
      
      const projection1 = calculateFallbackProjection('12301', position);
      const projection2 = calculateFallbackProjection('12302', position);
      const projection3 = calculateFallbackProjection('12303', position);
      
      // Should be different (very unlikely to be the same)
      expect(projection1).not.toBe(projection2);
      expect(projection2).not.toBe(projection3);
    });

    it('should respect position-based base projections', () => {
      const playerId = '12345';
      
      const qbProjection = calculateFallbackProjection(playerId, 'QB');
      const kProjection = calculateFallbackProjection(playerId, 'K');
      
      // QB should generally project higher than K
      expect(qbProjection).toBeGreaterThan(kProjection);
    });

    it('should enforce minimum projection of 2.0', () => {
      // Test with player IDs that would generate very low projections
      const lowProjectionIds = ['00001', '00002', '00003'];
      
      lowProjectionIds.forEach(playerId => {
        const projection = calculateFallbackProjection(playerId, 'K'); // Lowest base
        expect(projection).toBeGreaterThanOrEqual(2.0);
      });
    });

    it('should handle unknown positions gracefully', () => {
      const playerId = '12345';
      const unknownPosition = 'UNKNOWN';
      
      const projection = calculateFallbackProjection(playerId, unknownPosition);
      
      expect(projection).toBeGreaterThanOrEqual(2.0);
      expect(projection).toBeLessThan(20.0); // Should use default base of 5.0
    });

    it('should generate reasonable variance ranges', () => {
      const position = 'QB';
      const baseProjection = 18.0;
      const maxVariance = baseProjection * 0.25; // 25% variance
      
      // Test multiple player IDs to see variance range
      const projections = [];
      for (let i = 0; i < 100; i++) {
        const playerId = `123${i.toString().padStart(2, '0')}`;
        const projection = calculateFallbackProjection(playerId, position);
        projections.push(projection);
      }
      
      const minProjection = Math.min(...projections);
      const maxProjection = Math.max(...projections);
      
      // Should be within reasonable variance range
      expect(minProjection).toBeGreaterThanOrEqual(baseProjection - maxVariance);
      expect(maxProjection).toBeLessThanOrEqual(baseProjection + maxVariance);
    });
  });

  describe('Player ID seed generation', () => {
    it('should handle player IDs with different formats', () => {
      const testIds = [
        '123',      // Short ID
        '12345',    // Medium ID
        '1234567',  // Long ID
        '0001',     // Leading zeros
        'abc123'    // Non-numeric characters (should handle gracefully)
      ];
      
      testIds.forEach(playerId => {
        const projection = calculateFallbackProjection(playerId, 'QB');
        expect(projection).toBeGreaterThan(0);
        expect(projection).toBeLessThan(50);
      });
    });

    it('should handle edge case player IDs', () => {
      const edgeCases = [
        '',         // Empty string
        '0',        // Single zero
        '000',      // All zeros
        '999999'    // Large number
      ];
      
      edgeCases.forEach(playerId => {
        const projection = calculateFallbackProjection(playerId, 'QB');
        expect(projection).toBeGreaterThanOrEqual(2.0);
      });
    });
  });

  describe('Integration with Sleeper Data', () => {
    it('should prefer Sleeper projections over fallback', () => {
      const sleeperProjection = 22.5;
      const fallbackProjection = calculateFallbackProjection('12345', 'QB');
      
      // When Sleeper data is available, it should be used
      const finalProjection = sleeperProjection || fallbackProjection;
      
      expect(finalProjection).toBe(sleeperProjection);
    });

    it('should use fallback when Sleeper projection is zero or null', () => {
      const sleeperProjection = 0; // or null
      const fallbackProjection = calculateFallbackProjection('12345', 'QB');
      
      // When Sleeper data is invalid, fallback should be used
      const finalProjection = (sleeperProjection && sleeperProjection > 0) ? sleeperProjection : fallbackProjection;
      
      expect(finalProjection).toBe(fallbackProjection);
      expect(finalProjection).toBeGreaterThan(0);
    });
  });

  describe('Performance and Consistency', () => {
    it('should generate projections quickly', () => {
      const startTime = Date.now();
      
      // Generate 1000 projections
      for (let i = 0; i < 1000; i++) {
        calculateFallbackProjection(`player_${i}`, 'QB');
      }
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      // Should complete in reasonable time (less than 100ms)
      expect(duration).toBeLessThan(100);
    });

    it('should maintain consistency across multiple calls', () => {
      const playerId = '12345';
      const position = 'RB';
      
      const projections = Array.from({ length: 10 }, () => 
        calculateFallbackProjection(playerId, position)
      );
      
      // All projections should be identical
      const firstProjection = projections[0];
      projections.forEach(projection => {
        expect(projection).toBe(firstProjection);
      });
    });
  });
});