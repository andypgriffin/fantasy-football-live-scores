import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { getMatchupsView } from '../src/api/matchups.js';
import { BadRequestError, getDefaultWeek, getSeasons } from '../src/sleeper/seasons.js';
import { inWeek, league, LEAGUE_2025, LEAGUE_2026, mockSleeper } from './helpers.js';

afterEach(() => jest.restoreAllMocks());

const state = (week: number, season: string, season_type: string) => ({ week, season, season_type, league_season: season });

describe('season lookup', () => {
    it('shows this season and last season', async () => {
        mockSleeper(inWeek(16, {}));
        expect((await getSeasons()).map(l => l.league_id)).toEqual([LEAGUE_2026, LEAGUE_2025]);
    });

    it('finds next year\'s league through its members, skipping unrelated leagues', async () => {
        const next = league('2027', 'new', LEAGUE_2026);
        mockSleeper({ state: state(3, '2027', 'regular'), games: {}, overrides: [
            ['/user/u1/leagues/nfl/2027', [league('2027', 'other', 'unrelated')]],
            ['/user/u2/leagues/nfl/2027', [next]],
        ] });
        expect((await getSeasons()).map(l => l.season)).toEqual(['2027', '2026']);
    });

    it('stays on the last season until the league is renewed', async () => {
        mockSleeper({ state: state(0, '2027', 'off'), games: {}, overrides: [['/leagues/nfl/2027', []]] });
        const view = await getMatchupsView();
        expect([view.season, view.week]).toEqual(['2026', 17]);
        expect(view.results).not.toBeNull();
    });

    it('rejects a season that is not available', async () => {
        mockSleeper(inWeek(16, {}));
        await expect(getMatchupsView('2019')).rejects.toThrow(BadRequestError);
    });
});

describe('default week', () => {
    it.each([
        ['current week in season', state(16, '2026', 'regular'), 16],
        ['stays on 17 in week 18', state(18, '2026', 'regular'), 17],
        ['stays on 17 in the NFL playoffs', state(1, '2026', 'post'), 17],
        ['week 1 in preseason', state(2, '2026', 'pre'), 1],
        ['final week for a past season', state(5, '2027', 'regular'), 17],
    ])('%s', (_name, nflState, expected) => {
        expect(getDefaultWeek(nflState, '2026')).toBe(expected);
    });
});
