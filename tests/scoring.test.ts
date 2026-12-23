import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { getLeagueStandings, getMatchupDetails, getMatchupsView } from '../src/api/matchups.js';
import { liveProjection } from '../src/sleeper/games.js';
import { inWeek, mockSleeper } from './helpers.js';

const PRE = ['pre_game', 'pre_game'];
const DONE = ['complete', 'complete'];

beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

const koogler = (view: Awaited<ReturnType<typeof getMatchupsView>>) => view.matchups.find(m => m.is_custom_playoff)!;

describe('Koogler Bowl', () => {
    it('matches 9th against 10th, using decimals to break a points tie', async () => {
        mockSleeper(inWeek(16, { 16: PRE }));
        const game = koogler(await getMatchupsView());
        expect([game.team1.name, game.team2.name]).toEqual(['Team9', 'Team10']);
        expect(game.matchup_id).toBe(999);
    });

    it('counts only week 16 in week 16, then both weeks in week 17', async () => {
        mockSleeper(inWeek(16, { 16: DONE }));
        expect(koogler(await getMatchupsView()).team1.points).toBe(109);
        mockSleeper(inWeek(17, { 16: DONE, 17: ['in_game', 'pre_game'] }));
        expect(koogler(await getMatchupsView()).team1.points).toBe(169);
    });

    it('stays live after week 16 ends and until week 17 ends', async () => {
        mockSleeper(inWeek(16, { 16: DONE }));
        expect(koogler(await getMatchupsView()).status).toBe('live');
        mockSleeper(inWeek(17, { 17: PRE }));
        expect(koogler(await getMatchupsView()).status).toBe('live');
        mockSleeper(inWeek(17, { 17: DONE }));
        expect(koogler(await getMatchupsView())).toMatchObject({ status: 'final', winner: 'team1' });
    });

    it('replaces a matchup Sleeper already scheduled between the two teams', async () => {
        const entries = [9, 10].map(roster_id => ({ roster_id, matchup_id: 5, points: 10, starters: [], players_points: {} }));
        mockSleeper(inWeek(16, { 16: PRE }, [['/matchups/16', entries]]));
        expect((await getMatchupsView()).matchups.map(m => m.matchup_id)).toEqual([999]);
    });

    it('details cover both weeks and add up to the total', async () => {
        mockSleeper(inWeek(17, { 16: DONE, 17: PRE }));
        const details = (await getMatchupDetails(999))!;
        expect(details.team1.weeks.map(w => [w.week, w.status, w.points])).toEqual([[16, 'final', 109], [17, 'upcoming', 60]]);
        expect(details.team1.total_points).toBe(169);
        expect(details.team1.total_projected).toBe(109 + 20);
    });
});

describe('week status', () => {
    it.each([
        ['upcoming', PRE],
        ['live', ['complete', 'pre_game']],
        ['live', ['in_game', 'pre_game']],
        ['final', DONE],
    ])('is %s when games are %j', async (expected, games) => {
        mockSleeper(inWeek(16, { 16: games }));
        const regular = (await getMatchupsView()).matchups.filter(m => !m.is_custom_playoff);
        expect(regular).toHaveLength(4);
        for (const matchup of regular) {
            expect(matchup.status).toBe(expected);
            expect(matchup.winner !== undefined).toBe(expected === 'final');
        }
    });

    it('still works when the schedule is unavailable', async () => {
        mockSleeper(inWeek(17, {}, [['/schedule/', new Error('down')]]));
        expect((await getMatchupsView('2026', 16)).matchups[1]!.status).toBe('final');
        expect((await getMatchupsView('2026', 17)).matchups[1]!.status).toBe('live');
    });
});

describe('playoff labels and results', () => {
    it('names each final and reports the champion and Koogler Bowl loser', async () => {
        mockSleeper(inWeek(17, { 17: DONE }));
        const view = await getMatchupsView();
        expect(view.matchups.map(m => m.label)).toEqual(['Koogler Bowl', 'Championship', '3rd Place', '5th Place', '7th Place']);
        // Rosters 1 and 4 tie at 50 in week 17, so there is no champion to name
        expect(view.results).toEqual({ champion: null, koogler_loser: 'Team10' });
    });

    it('has no results before week 17 is final', async () => {
        mockSleeper(inWeek(17, { 17: ['complete', 'in_game'] }));
        expect((await getMatchupsView()).results).toBeNull();
    });
});

describe('projections', () => {
    it('uses half PPR and the team the player was on that week', async () => {
        const urls = mockSleeper(inWeek(16, { 16: PRE }));
        const [player, empty] = (await getMatchupDetails(999))!.team1.weeks[0]!.players;
        expect(player).toMatchObject({ projected_points: 20, team: 'H0', opponent: 'A0', status: 'not_started' });
        expect(empty).toMatchObject({ name: 'Empty Slot', projected_points: 0 });
        expect(urls.find(u => u.includes('/projections/'))).toContain('api.sleeper.app/projections/nfl/2026/16');
    });

    it('shows the same projected totals on the main page as in the details', async () => {
        mockSleeper(inWeek(17, { 16: DONE, 17: PRE }));
        const view = await getMatchupsView();
        expect(koogler(view).team1.projected_points).toBe(129);
        expect((await getMatchupDetails(999))!.team1.total_projected).toBe(129);
        expect(view.matchups[1]!.team1.projected_points).toBe(20);
        mockSleeper(inWeek(17, { 17: DONE }));
        expect(koogler(await getMatchupsView()).team1.projected_points).toBeNull();
    });

    it('reports unknown rather than inventing numbers when Sleeper has none', async () => {
        mockSleeper(inWeek(16, { 16: PRE }, [['/projections/', {}]]));
        const team = (await getMatchupDetails(999))!.team1;
        expect(team.weeks[0]!.players[0]!.projected_points).toBeNull();
        expect(team.total_projected).toBeNull();
    });

    it('uses the ESPN clock for live games', async () => {
        const scoreboard = { events: [{
            status: { period: 3, clock: 900, type: { state: 'in' } },
            competitions: [{ competitors: [{ team: { abbreviation: 'H0' } }, { team: { abbreviation: 'A0' } }] }],
        }] };
        mockSleeper(inWeek(16, { 16: ['in_game', 'pre_game'] }, [['espn.com', scoreboard]]));
        const player = (await getMatchupDetails(999))!.team1.weeks[0]!.players[0]!;
        expect(player).toMatchObject({ status: 'live', projected_points: 109 + 10 });
    });

    it.each([
        ['no game yet', undefined, 20],
        ['not started', { status: 'not_started' as const, opponent: 'X' }, 20],
        ['finished with fewer points', { status: 'finished' as const, opponent: 'X' }, 0],
        ['live without a clock', { status: 'live' as const, opponent: 'X' }, 20],
        ['overtime', { status: 'live' as const, opponent: 'X', secondsRemaining: 0 }, 0],
    ])('liveProjection: %s', (_name, game, expected) => {
        expect(liveProjection(0, 20, game)).toBe(expected);
    });
});

it('standings include decimal points', async () => {
    mockSleeper(inWeek(16, { 16: PRE }));
    const standings = await getLeagueStandings();
    expect(standings[8]).toMatchObject({ rank: 9, name: 'Team9', points_for: 1500.8, record: '5-10', win_percentage: 33.3 });
});
