import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { getHeadline, getPerformers, getSituation, HEADLINES, PERSONAL_HEADLINES } from '../src/api/headlines.js';
import type { Situation } from '../src/api/headlines.js';
import { getMatchupsView } from '../src/api/matchups.js';
import type { MatchupSummary } from '../src/api/matchups.js';
import { inWeek, mockSleeper } from './helpers.js';

afterEach(() => jest.restoreAllMocks());

const HOUR = 60 * 60 * 1000;
type Score = [points: number, projected: number | null];

const game = (status: MatchupSummary['status'], a: Score, b: Score): MatchupSummary => {
    const team = (name: string, [points, projected_points]: Score) => ({ name, avatar: null, points, projected_points, record: '5-10' });
    return { matchup_id: 999, week: 16, label: 'Koogler Bowl', team1: team('Ann', a), team2: team('Bob', b), status, is_custom_playoff: true };
};

const cases: [Situation, MatchupSummary, boolean][] = [
    ['upcoming', game('upcoming', [0, 100], [0, 90]), false],
    ['scoreless', game('live', [0, 100], [0, 90]), false],
    ['tied', game('live', [20, 100], [20, 90]), false],
    ['close', game('live', [24, 100], [20, 90]), false],
    ['leading', game('live', [40, 100], [20, 90]), false],
    ['blowout', game('live', [20, 90], [60, 120]), false],
    ['chokeWatch', game('live', [40, 90], [20, 100]), false],
    ['betweenWeeks', game('live', [100, 100], [80, 80]), true],
    ['final', game('final', [100, null], [80, null]), false],
    ['finalTie', game('final', [80, null], [80, null]), false],
];

describe('headlines', () => {
    it.each(cases)('%s: is recognised and every line fills in', (situation, matchup, between) => {
        expect(getSituation(matchup, between)).toBe(situation);
        const seen = HEADLINES[situation].map((_, i) => getHeadline(matchup, between, '2026', i * 2 * HOUR));
        seen.forEach(line => expect(line).not.toMatch(/[{}]|undefined|null/));
        expect(new Set(seen).size).toBe(situation === 'final' ? 1 : HEADLINES[situation].length);
    });

    it('covers every situation', () => {
        expect(cases.map(([situation]) => situation).sort()).toEqual(Object.keys(HEADLINES).sort());
    });

    it('keeps the same joke within two hours, even as the score moves', () => {
        const wording = (matchup: MatchupSummary, now: number) => getHeadline(matchup, false, '2026', now).replace(/[\d.]+/g, '#');
        expect(wording(game('live', [40, 100], [20, 90]), 0)).toBe(wording(game('live', [47, 100], [31, 90]), 1.9 * HOUR));
    });

    it('skips projection jokes when there are no projections', () => {
        const matchup = game('upcoming', [0, null], [0, null]);
        for (let i = 0; i < 10; i++) expect(getHeadline(matchup, false, '2026', i * 2 * HOUR)).not.toMatch(/favored|projected/);
    });

    describe('inside jokes', () => {
        const rotation = (matchup: MatchupSummary, a: string, b: string) => {
            matchup.team1.name = a;
            matchup.team2.name = b;
            return Array.from({ length: 60 }, (_, i) => getHeadline(matchup, false, '2026', i * 2 * HOUR));
        };
        const live = () => game('live', [40, 100], [20, 90]);

        it('are mixed with the general ones and fit who is winning', () => {
            const seen = rotation(live(), 'eantonides', 'crazyjoenash');
            seen.forEach(line => expect(line).not.toMatch(/[{}]|undefined/));
            expect(seen).toContain('Zack is down 20.00. Let him sleep.');
            expect(seen).toContain('Eric Antonowhatever is up 20.00');
            expect(seen).toContain('eantonides finally found someone worse');
            expect(seen.join()).not.toMatch(/woken|Alphabet/);
        });

        it('give Zack a different Koogler count each time', () => {
            const counts = rotation(live(), 'eantonides', 'crazyjoenash').flatMap(line => line.match(/number (\d+)/)?.[1] ?? []);
            expect(new Set(counts).size).toBeGreaterThan(1);
        });

        it('save the funeral jokes for a blowout', () => {
            expect(rotation(live(), 'eantonides', 'crazyjoenash').join()).not.toMatch(/died|flowers/);
            expect(rotation(game('live', [80, 100], [20, 90]), 'eantonides', 'crazyjoenash').join()).toMatch(/died in its sleep/);
        });

        it('only appear for the people they are about', () => {
            expect(rotation(live(), 'Ann', 'Bob').join()).not.toMatch(/Zack|Eric/);
        });

        it('name the loser once the game is final', () => {
            const final = () => game('final', [100, null], [80, null]);
            expect(new Set(rotation(final(), 'eantonides', 'crazyjoenash'))).toEqual(new Set([expect.stringMatching(/^Zack Jones sleeps through Koogler number \d+$/)]));
            expect(rotation(final(), 'crazyjoenash', 'eantonides')[0]).toBe(PERSONAL_HEADLINES.eantonides!.lost[0]);
        });
    });

    describe('player headlines', () => {
        const player = (name: string, points: number, status = 'finished', position = 'RB') =>
            ({ player_id: name, name, position, team: 'X', points, projected_points: points, status }) as Parameters<typeof getPerformers>[0][number];

        it('pick out big games and duds, but not players still going or empty slots', () => {
            const starters = [player('Ok', 12), player('Star', 31.5, 'live'), player('Dud', 1.2), player('Early', 0, 'live'), player('Empty Slot', 0, 'finished', 'EMPTY')];
            expect(getPerformers(starters)).toMatchObject({ star: { name: 'Star' }, bust: { name: 'Dud' } });
            expect(getPerformers([player('Ok', 12), player('Early', 0, 'live')])).toEqual({});
        });

        const lines = (performers: Parameters<typeof getHeadline>[4], betweenWeeks = false) => {
            const matchup = game('live', [40, 100], [20, 90]);
            matchup.team1.name = 'crazyjoenash';
            matchup.team2.name = 'eantonides';
            return Array.from({ length: 80 }, (_, i) => getHeadline(matchup, betweenWeeks, '2026', i * 2 * HOUR, performers));
        };

        it('use real players from the right team', () => {
            const seen = lines({ crazyjoenash: getPerformers([player('Nico Collins', 27.3)]), eantonides: getPerformers([player('Kyle Pitts', 1.1)]) });
            seen.forEach(line => expect(line).not.toMatch(/[{}]|undefined/));
            expect(seen).toContain('Zack scores big with Nico Collins; Eric on way to rope store');
            expect(seen).toContain('Eric gets 1.10 from Kyle Pitts; rope store extends its hours');
            expect(seen.join()).not.toMatch(/Zack on way to rope store|Eric scores big/);
        });

        it('wait until somebody earns one, and stop between weeks', () => {
            expect(lines({}).join()).not.toMatch(/rope store/);
            expect(lines({ crazyjoenash: getPerformers([player('Nico Collins', 27.3)]) }, true).join()).not.toMatch(/Nico Collins/);
        });

        it('get their players from the live lineups', async () => {
            const users = [9, 10].map(n => ({ user_id: `u${n}`, display_name: n === 9 ? 'crazyjoenash' : 'eantonides', avatar: null }));
            mockSleeper(inWeek(16, { 16: ['in_game', 'pre_game'] }, [['/users', users], ['espn.com', {}]]));
            const seen = new Set<string>();
            const start = Date.now();
            const clock = jest.spyOn(Date, 'now');
            for (let i = 0; i < 40; i++) {
                clock.mockReturnValue(start + i * 2 * HOUR);
                seen.add((await getMatchupsView()).headline!);
            }
            expect([...seen]).toContain('Zack scores big with Player 9; Eric on way to rope store');
        });
    });

    it('comes with the matchups, including between weeks', async () => {
        const pattern = (situation: Situation) => new RegExp(HEADLINES[situation]
            .map(line => line.replace(/[.?]/g, '\\$&').replace(/\{\w+\}/g, '.+')).join('|'));
        mockSleeper(inWeek(16, { 16: ['complete'] }));
        // Rosters 9 and 10 score 109 and 110 in week 16
        expect((await getMatchupsView()).headline).toMatch(pattern('betweenWeeks'));
        mockSleeper(inWeek(17, { 17: ['pre_game'] }));
        expect((await getMatchupsView()).headline).toMatch(pattern('betweenWeeks'));
        mockSleeper(inWeek(10, { 10: ['pre_game'] }));
        expect((await getMatchupsView()).headline).toBeNull();
    });
});
