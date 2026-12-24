import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { getHeadline, getPerformers, getSituation, HEADLINES } from '../src/api/headlines.js';
import type { Performers, Situation } from '../src/api/headlines.js';
import { getMatchupsView } from '../src/api/matchups.js';
import type { MatchupSummary } from '../src/api/matchups.js';
import { callName, OWNERS } from '../src/data/owners.js';
import { inWeek, mockSleeper } from './helpers.js';

afterEach(() => jest.restoreAllMocks());

const TURN = 30 * 60 * 1000;
type Score = [points: number, projected: number | null];

const game = (status: MatchupSummary['status'], a: Score, b: Score, nameA = 'Ann', nameB = 'Bob'): MatchupSummary => {
    const team = (name: string, [points, projected_points]: Score) => ({ name, owner: null, avatar: null, points, projected_points, record: '5-10' });
    return { matchup_id: 999, week: 16, label: 'Koogler Bowl', team1: team(nameA, a), team2: team(nameB, b), status, is_custom_playoff: true };
};
const DAYS = 10;
/** Every headline shown over ten days, one per half hour. */
const overTime = (matchup: MatchupSummary, between = false, performers: Record<string, Performers> = {}) =>
    Array.from({ length: DAYS * 48 }, (_, i) => getHeadline(matchup, between, '2026', i * TURN, performers));
const ZACK = 'crazyjoenash';
const ERIC = 'eantonides';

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
        const seen = overTime(matchup, between);
        seen.forEach(({ text }) => expect(text).not.toMatch(/[{}]|undefined|null/));
        expect(new Set(seen.map(h => h.id)).size).toBe(matchup.status === 'final' ? 1 : HEADLINES[situation].length);
    });

    it('covers every situation', () => {
        expect(cases.map(([situation]) => situation).sort()).toEqual(Object.keys(HEADLINES).sort());
    });

    it('skips projection jokes when there are no projections', () => {
        expect(overTime(game('upcoming', [0, null], [0, null])).map(h => h.text).join()).not.toMatch(/favored|projected/);
    });
});

it('shows a scheduled headline only at its time, and not on finished seasons', () => {
    const at = (time: string, status: MatchupSummary['status'] = 'live') =>
        getHeadline(game(status, [40, 100], [20, 90], ERIC, ZACK), false, '2026', Date.parse(time)).text;
    const kiss = `Saddest "kiss heard 'round the world" has experts bracing for disaster`;
    expect(at('2026-12-27T10:59:59-05:00')).not.toBe(kiss);
    expect(at('2026-12-27T11:00:00-05:00')).toBe(kiss);
    expect(at('2026-12-27T12:59:59-05:00')).toBe(kiss);
    expect(at('2026-12-27T13:00:00-05:00')).not.toBe(kiss);
    expect(at('2026-12-27T11:30:00-05:00', 'final')).not.toBe(kiss);
});

describe('names', () => {
    it('use last names and nicknames more than first names, for everyone', () => {
        for (const [team, { first, last, nicknames }] of Object.entries(OWNERS)) {
            const names = Array.from({ length: 100 }, (_, i) => callName(team, i));
            expect(names.filter(name => name === first)).toHaveLength(20);
            expect(new Set(names)).toEqual(new Set([first, last, ...nicknames]));
        }
        expect(callName('Someone New', 3)).toBe('Someone New');
    });

    it('replace team names in headlines and vary between them', () => {
        const all = overTime(game('live', [40, 100], [20, 90], 'kroplink', 'dressman6')).map(h => h.text).join();
        for (const name of ['Kurt', 'Kroplin', 'Krop ', 'Chris', 'Dressman', 'Dreezy', 'Young Dreezy']) expect(all).toContain(name);
        expect(all).not.toMatch(/kroplink|dressman6/);
    });
});

it('quotes league members who are not in the game', () => {
    const quoted = overTime(game('upcoming', [0, 100], [0, 90], ERIC, ZACK))
        .filter(h => h.id.startsWith('Both teams promise')).map(h => h.text.match(/time\. (.+) has doubts/)![1]);
    expect(new Set(quoted).size).toBeGreaterThan(5);
    quoted.forEach(name => expect(name).not.toMatch(/^(Zack|Jones|Jonesy|Eric|Antonides|EA)$/));
});

describe('inside jokes', () => {
    const player = (name: string, points: number, status = 'finished', position = 'RB') =>
        ({ player_id: name, name, position, team: 'X', points, projected_points: points, status }) as Parameters<typeof getPerformers>[0][number];
    const lines = (matchup: MatchupSummary, performers: Record<string, Performers> = {}, between = false) =>
        overTime(matchup, between, performers).map(h => h.text).join('\n');
    const zackDown = (margin = 20) => game('live', [20 + margin, 100], [20, 90], ERIC, ZACK);

    it('fit who is winning', () => {
        expect(lines(zackDown())).toMatch(/(Zack|Jones|Jonesy) is down 20\.00\. Let him sleep\./);
        expect(lines(zackDown())).toMatch(/Eric Antonowhatever is up 20\.00/);
        expect(lines(zackDown())).not.toMatch(/woken|Alphabet/);
    });

    it('only appear for the people they are about', () => {
        const ids = overTime(game('live', [40, 100], [20, 90])).map(h => h.id);
        expect(HEADLINES.leading).toEqual(expect.arrayContaining(ids));
    });

    it('save the funeral jokes for a blowout', () => {
        expect(lines(zackDown())).not.toMatch(/died|flowers/);
        expect(lines(zackDown(60))).toMatch(/died in its sleep/);
    });

    it('name the loser once the game is final, the same way every time', () => {
        const final = (a: string, b: string) => lines(game('final', [100, null], [80, null], a, b)).split('\n');
        expect(new Set(final(ERIC, ZACK)).size).toBe(1);
        expect(final(ERIC, ZACK)[0]).toMatch(/^(Zack|Jones|Jonesy) sleeps through Koogler number \d+$/);
        expect(final(ZACK, ERIC)[0]).toMatch(/^Last place goes to Eric/);
    });

    it('pick out big games and duds, but not players still going or empty slots', () => {
        const starters = [player('Ok', 12), player('Star', 31.5, 'live'), player('Dud', 1.2), player('Early', 0, 'live'), player('Empty Slot', 0, 'finished', 'EMPTY')];
        expect(getPerformers(starters)).toMatchObject({ star: { name: 'Star' }, bust: { name: 'Dud' } });
        expect(getPerformers([player('Ok', 12), player('Early', 0, 'live')])).toEqual({});
    });

    it('use real players from the right team, once somebody earns it', () => {
        const performers = { [ZACK]: getPerformers([player('Nico Collins', 27.3)]), [ERIC]: getPerformers([player('Kyle Pitts', 1.1)]) };
        const seen = lines(zackDown(), performers);
        expect(seen).toMatch(/(Zack|Jones|Jonesy) scores big with Nico Collins; (Eric|Antonides|EA) on way to rope store/);
        expect(seen).toMatch(/(Eric|Antonides|EA) gets 1\.10 from Kyle Pitts; rope store extends its hours/);
        expect(seen).not.toMatch(/[{}]|undefined|(Zack|Jones|Jonesy) on way to rope store/);
        expect(lines(zackDown())).not.toMatch(/rope store/);
        expect(lines(zackDown(), performers, true)).not.toMatch(/Nico Collins/);
    });
});

describe('repeats', () => {
    it('keeps the headline for the half hour while scores tick up', () => {
        const at = (a: number, b: number, now: number) => getHeadline(game('live', [a, 100], [b, 90]), false, '2026', now).id;
        expect(at(44, 21, TURN - 1)).toBe(at(40, 20, 0));
        expect(at(44, 21, TURN)).not.toBe(at(40, 20, 0));
    });

    it('never happen within 7 hours, whatever the game does', () => {
        const someone = (...names: string[]) => names[Math.floor(Math.random() * names.length)]!;
        for (let run = 0; run < 100; run++) {
            const start = run * 1e8;
            const lastTurn = new Map<string, number>();
            for (let minute = 0; minute < 7 * 60; minute += 2) {
                // Leads, blowouts, stars and missing projections come and go at random
                const [a, b] = [1 + Math.random() * 90, 1 + Math.random() * 90];
                const projected = Math.random() < 0.1 ? null : 100;
                const performers: Record<string, Performers> = {};
                for (const name of [ERIC, ZACK]) performers[name] = {
                    ...(Math.random() < 0.5 && { star: { name: someone('One', 'Two'), points: 25 } }),
                    ...(Math.random() < 0.5 && { bust: { name: someone('Three', 'Four'), points: 1 } }),
                };
                const now = start - start % TURN + minute * 60_000;
                const { id } = getHeadline(game('live', [a, projected], [b, projected && 90], ERIC, ZACK), false, '2026', now, performers);
                const turn = Math.floor(now / TURN);
                expect(lastTurn.get(id) ?? turn).toBe(turn);
                lastTurn.set(id, turn);
            }
        }
    });

    it('never happen within 7 hours before kickoff, even when projections drop out', () => {
        const ids = Array.from({ length: 480 }, (_, i) =>
            getHeadline(game('upcoming', [0, i % 5 === 3 ? null : 100], [0, 90], ERIC, ZACK), false, '2026', i * TURN).id);
        ids.forEach((id, i) => expect(ids.slice(i + 1, i + 14)).not.toContain(id));
    });
});

it('come with the matchups, including between weeks', async () => {
    mockSleeper(inWeek(16, { 16: ['complete'] }));
    let view = await getMatchupsView();
    // Rosters 9 and 10 score 109 and 110 in week 16
    const { matchups: [koogler], headline } = view;
    expect(headline).toBe(getHeadline(koogler!, true, view.season).text);
    mockSleeper(inWeek(17, { 17: ['pre_game'] }));
    view = await getMatchupsView();
    expect(view.headline).toBe(getHeadline(view.matchups[0]!, true, view.season).text);
    mockSleeper(inWeek(10, { 10: ['pre_game'] }));
    view = await getMatchupsView();
    expect(view.headline).toBeNull();
});

it('get their players from the live lineups', async () => {
    const users = [9, 10].map(n => ({ user_id: `u${n}`, display_name: n === 9 ? ZACK : ERIC, avatar: null }));
    mockSleeper(inWeek(16, { 16: ['in_game', 'pre_game'] }, [['/users', users], ['espn.com', {}]]));
    const seen: string[] = [];
    for (let i = 0; i < 28; i++) {
        jest.spyOn(Date, 'now').mockReturnValue(1.8e12 + i * TURN);
        seen.push((await getMatchupsView()).headline!);
    }
    expect(seen.join('\n')).toMatch(/scores big with Player 9; (Eric|Antonides|EA) on way to rope store/);
    const view = await getMatchupsView();
    expect(view.matchups[0]!.team1.owner).toBe('Zack Jones');
});
