import { callName, OWNERS } from "../data/owners.js";
import type { MatchupSummary } from "./matchups.js";
import type { PlayerDetail } from "../sleeper/live-scoring.js";

/**
 * Koogler Bowl headlines. To add a joke, add a line to a list below.
 *
 * {leader} / {trailer}   by current score (winner and loser once final)
 * {margin}               points between them
 * {favorite} / {underdog} by projected score; lines using these are skipped when there's no projection
 * {team1} / {team2}      9th and 10th place
 * {member}               somebody in the league who isn't in this game, for quotes
 *
 * People are called by last name, nickname or first name in turn (see data/owners.ts).
 */
export const HEADLINES = {
    upcoming: [
        "Sources close to both teams ask not to be named, or associated",
        "{team1} and {team2} meet to settle who's worse",
        "{underdog} is projected to lose, according to everyone",
        "Ten teams in this league. These are the worst.",
        "{favorite} is favored. {member} demands an investigation.",
        "15 weeks in, {team1} and {team2} are still learning the ropes",
        "Sleeper refuses to show this game. Can you blame it?",
        "Somebody has to win this, league officials admit",
        "The battle for ninth place, brought to you by bad decisions",
        "Experts predict a winner, reluctantly",
        "Both teams promise to try this time. {member} has doubts.",
    ],
    scoreless: [
        "Zero to zero, exactly on brand",
        "Kickoff has happened. Points have not.",
        "Still scoreless, and this may be the highlight",
        "The scoreboard is as empty as the trophy case",
        "Nobody has scored. \"I've seen enough,\" says {member}.",
        "Zero points is the best either team has looked, analysts say",
        "A defensive battle, if you're feeling generous",
    ],
    tied: [
        "Dead even, which is to say equally bad",
        "All tied up. Neither deserves the lead.",
        "Both teams somehow losing in tie game, witnesses say",
        "Perfectly balanced, perfectly terrible",
    ],
    close: [
        "{margin} points separate bad from worse",
        "\"Too close to call, too ugly to watch,\" says {member}, still watching",
        "{leader} leads by {margin}. Please clap.",
        "{trailer} is only {margin} back in the race to not be last",
        "A {margin}-point tug of war between two teams who can't find the rope",
        "{margin} points apart and miles from good",
        "{leader} by {margin} in what {member} calls \"a cry for help\"",
        "Scouts: {margin} points and very little talent separate these teams",
        "{trailer} is {margin} back. This is what passes for drama.",
    ],
    leading: [
        "{trailer} trails by {margin}. Old habits.",
        "{leader} is up {margin}. Still not a good team.",
        "{trailer} is {margin} points away from mediocre, doctors say",
        "{leader} finally found someone worse",
        "{trailer} is on the ropes, down {margin}",
        "{trailer} is down {margin}. It's not the refs, say the refs.",
        "{leader} is up {margin} and already insufferable, {member} reports",
        "{trailer} is down {margin} and checking the waiver wire",
        "{leader} leads by {margin}. The scouts left early.",
    ],
    blowout: [
        "{trailer} is down {margin}. {member} called in to identify the lineup.",
        "{trailer} is making {leader} look good, which experts thought impossible",
        "{leader} is up {margin} on a team that gave up in October",
        "Down {margin}, {trailer} would like to speak to the commissioner",
        "{trailer}'s season, dead at 16 weeks. Services Tuesday.",
        "Down {margin}, {trailer}'s lineup is receiving last rites",
        "{trailer} is down {margin}. In lieu of flowers, send points.",
        "{trailer} tried the rope-a-dope. Only the dope part worked.",
        "Coroner called early with {leader} up {margin}",
        "Commish weighs mercy rule with {leader} up {margin}",
        "{trailer} is down {margin}. Parental guidance is advised.",
    ],
    chokeWatch: [
        "{leader} is up {margin} and about to blow it, multiple sources say",
        "{leader} leads by {margin}. The projections are laughing.",
        "{member} tells {leader} to enjoy it while it lasts",
        "{trailer} is down {margin} and somehow still favored",
        "{leader} leads by {margin}, for now, allegedly",
        "{leader} is up {margin}. Nobody told the projections.",
        "{trailer} is down {margin} and weirdly calm about it",
    ],
    betweenWeeks: [
        "{trailer} is down {margin} with a whole week left to get worse",
        "Halftime: {leader} by {margin}, dignity by nobody",
        "{trailer} has one week to find {margin} points and some pride",
        "{leader} is up {margin} with a whole week to ruin it. {member} likes the odds.",
        "One week down, {margin} points apart. Investigators find no lessons learned.",
        "{trailer} is down {margin}. The film session was canceled out of kindness.",
        "Intermission: {leader} by {margin}. Nobody asked for an encore.",
    ],
    final: [
        "{trailer} is officially the worst",
        "{trailer} loses by {margin}. Nobody is surprised.",
        "Last place belongs to {trailer}. It always did, historians say.",
        "{leader} is ninth best out of ten. {trailer} is worse.",
    ],
    finalTie: ["A tie. They couldn't even lose right."],
};

export type Situation = keyof typeof HEADLINES;

type Moment = "upcoming" | "scoreless" | "inGame" | "leading" | "trailing" | "blowout" | "won" | "lost";

/**
 * Inside jokes about particular people, by Sleeper name in lower case. They're mixed in with the
 * lines above whenever that person is in the Koogler Bowl. {me} is that person, called a different
 * name each time; {andy} does the same for Andy. {margin} works here too, and
 * "blowout" lines join the "trailing" ones when that person is getting crushed, and
 * "inGame" ones join in all through the games, whoever is ahead. Lines about players are skipped
 * until somebody earns one:
 *
 * {star} / {starPoints}                  this person's best starter, once they reach 20 points
 * {bust} / {bustPoints}                  this person's worst starter, if they finished under 4
 * {opponentStar} / {opponentStarPoints}  the other team's best starter
 * {opponent}                             the other team's owner
 *
 * {kooglers} is a wildly inflated count of Koogler Bowls that keeps changing.
 */
export const PERSONAL_HEADLINES: Record<string, Record<Moment, string[]>> = {
    crazyjoenash: {
        upcoming: [
            "Someone wake {me} up. The Koogler Bowl is starting.",
            "{me} goes for Koogler number {kooglers}",
            "{andy} posts rope pickup hours ahead of {me}'s game",
            "{me} got drunk and slept through the draft. This is that team.",
            "{me}'s game plan: nap, Doritos, Drumstick, nap",
            "{me} is awake and possibly sober, according to unconfirmed reports",
            "{me} sets seven alarms for kickoff. {member} likes the alarms' chances of losing.",
            "{me} arrives with a pillow and a family-size bag of Doritos",
            "Historians confirm {me}'s {kooglers} Kooglers is a league record",
            "{me} is questionable (nap)",
        ],
        scoreless: [
            "No points yet. {me} is still asleep, neighbors confirm.",
            "{me} has zero points and {kooglers} Kooglers",
            "{me} hits snooze on the opening kickoff",
        ],
        inGame: [
            "{opponent} scores big with {opponentStar}; {me} on way to rope store",
            "{star} drops {starPoints} for {me}, who slept through it",
            "{me} gets {bustPoints} from {bust}; {andy} leaves the rope on the porch",
            "{opponentStar} goes off for {opponentStarPoints}; {me} texts {andy} about the rope",
            "{me} learns {bust} scored {bustPoints}, goes back to bed",
            "{star} has {starPoints}. {me} could not be woken for comment.",
            "{bust} gives {me} {bustPoints}. A Drumstick would have scored more.",
            "{opponent} gets {opponentStarPoints} from {opponentStar}; {me} pulls the blanket up",
        ],
        leading: [
            "{me} is up {margin}. Police want to know who woke him.",
            "{me} leads by {margin}, powered by Doritos and Drumsticks",
            "{me} is up {margin} and trying to dodge Koogler number {kooglers}",
            "{me} is winning by {margin} in his sleep, medical staff confirm",
            "{me} is up {margin}. {andy} puts the rope back in storage.",
            "{me} leads by {margin}. That's {kooglers} Kooglers of experience.",
        ],
        trailing: [
            "{me} is down {margin}. Let him sleep.",
            "Down {margin}, {me} closes in on Koogler number {kooglers}",
            "{me} is down {margin} and needs a ride to get Doritos",
            "{me} is down {margin} and the Drumsticks are melting",
            "{me} is down {margin}. Study finds you should be awake to draft.",
            "{me} is on the ropes, down {margin}, and using them as a hammock",
            "Breaking: {me} spotted elbow-deep in the Drumstick freezer, down {margin}",
            "Witnesses report {me} asleep in a Doritos aisle, down {margin}",
            "{me}, down {margin}: \"Andy I'm omw to pick up the rope\"",
            "{me} is down {margin} and asking {andy} what time he can swing by for the rope",
            "{me}, down {margin}, asks for five more minutes, sources say",
            "{me} is down {margin}. He'll look into it after this nap.",
            "{me} trails by {margin}. Make it {kooglers} Kooglers, give or take.",
        ],
        blowout: [
            "{me}'s season has died in its sleep, family confirms",
            "{me} is down {margin}. In lieu of flowers, send Drumsticks.",
            "Police find {me}'s lineup unresponsive. He's just napping.",
            "{me} asks if {kooglers} Kooglers gets you a free one",
            "Down {margin}, {me} is back at {andy}'s about the rope",
            "{me} is down {margin}. {andy} reports the rope is on backorder.",
        ],
        won: ["{me} wakes up just in time to finish ninth"],
        lost: ["{me} sleeps through Koogler number {kooglers}"],
    },
    eantonides: {
        upcoming: [
            "Eric Anto... Antoni... Eric is playing this week",
            "Announcers practice saying Antonides, give up before kickoff",
            "Eric Antonides is playing. Pronounce it however you like, everyone does.",
            "Eric Antonides enters as the spelling bee's final word",
            "Sources say Eric Anton-something is ready to go",
            "Stadium announcer calls in sick ahead of Eric Antonides game",
            "Eric Antagonist hopes to make a name, any name",
        ],
        scoreless: [
            "Eric has zero points, one for everyone who can pronounce Antonides",
            "Eric Antonides: more letters than points",
            "Still no points for Eric, still no consensus on the last name",
        ],
        inGame: [
            "{opponent} scores big with {opponentStar}; {me} on way to rope store",
            "{star} drops {starPoints} for Eric Anto... for Eric",
            "{me} gets {bustPoints} from {bust}; rope store extends its hours",
            "{opponentStar} goes off for {opponentStarPoints}; {me} asks {andy} if there's any rope left",
            "{star} gives {me} {starPoints}, and a name people can pronounce",
            "{bust} gives {me} {bustPoints}. Even that is easier to say than Antonides.",
            "{opponentStar} drops {opponentStarPoints}; {me} calls ahead to have a rope held",
        ],
        leading: [
            "Eric Antonowhatever is up {margin}",
            "Eric leads by {margin}. The announcers are sticking with Eric.",
            "Eric Antibiotics is up {margin}. Doctors can't explain it.",
            "Eric Antonides leads by {margin}. Autocorrect disagrees.",
            "{me} is up {margin}. The jersey still has a typo.",
        ],
        trailing: [
            "Eric Alphabet Soup is down {margin}",
            "Eric Antonides is down {margin}. At least nobody can pronounce who's losing.",
            "{me} is on the ropes, down {margin}. The announcers are still tangled up in the name.",
            "Eric Antihistamine is down {margin}, says {member}, or tries to",
            "{me} trails by {margin}. Vowels aren't worth points.",
            "Eric Antonides is down {margin}. Send condolences to Eric A.",
            "{me} is down {margin} and blaming whoever spelled the lineup",
            "Down {margin}, Eric Antarctica has gone cold",
        ],
        blowout: [
            "{me}'s season is dead, says coroner. The headstone will be misspelled.",
            "Down {margin}, Eric Antonides gets a eulogy nobody can pronounce",
        ],
        won: ["Eric A-something finishes ninth. Spelling to be confirmed."],
        lost: ["Last place goes to Eric Anto... Antoni... you know who"],
    },
};

const STAR_POINTS = 20;
const BUST_POINTS = 4;

type Performer = Pick<PlayerDetail, "name" | "points">;

export interface Performers {
    star?: Performer;
    bust?: Performer;
}

/** A team's best starter if they had a big game, and worst if they finished with next to nothing. */
export function getPerformers(starters: PlayerDetail[]): Performers {
    const players = starters.filter(p => p.position !== "EMPTY").sort((a, b) => b.points - a.points);
    const star = players.find(p => p.points >= STAR_POINTS);
    const bust = players.findLast(p => p.status === "finished" && p.points < BUST_POINTS);
    return { ...(star && { star }), ...(bust && { bust }) };
}

const CLOSE_MARGIN = 5;
const BLOWOUT_MARGIN = 30;
const ROTATE_EVERY_MS = 30 * 60 * 1000;
/** Every joke has one half-hour slot out of these 14, so it can't come back for at least 7 hours. */
const SLOTS = 14;

export function getSituation({ status, team1, team2 }: MatchupSummary, betweenWeeks: boolean): Situation {
    const lead = team1.points - team2.points;
    const margin = Math.abs(lead);
    if (status === "upcoming") return "upcoming";
    if (status === "final") return margin === 0 ? "finalTie" : "final";
    if (margin === 0) return team1.points === 0 ? "scoreless" : "tied";
    if (betweenWeeks) return "betweenWeeks";
    if (margin >= BLOWOUT_MARGIN) return "blowout";
    if (team1.projected_points !== null && team2.projected_points !== null
        && lead * (team1.projected_points - team2.projected_points) < 0) return "chokeWatch";
    return margin < CLOSE_MARGIN ? "close" : "leading";
}

/** Headlines set for a particular time. They replace whatever would have been showing. */
export const SCHEDULED_HEADLINES = [
    {
        from: "2026-12-27T11:00:00-05:00",
        until: "2026-12-27T13:00:00-05:00",
        text: `Saddest "kiss heard 'round the world" has experts bracing for disaster`,
    },
];

export interface Headline {
    /** The line before it's filled in, so it identifies the joke whatever the score or names. */
    id: string;
    text: string;
}

/**
 * Picks the headline from the clock and the score alone, so everyone sees the same one. It changes
 * every half hour, or sooner if the game does. Final results keep one headline for good: an inside
 * joke if there is one.
 */
export function getHeadline(
    matchup: MatchupSummary,
    betweenWeeks: boolean,
    season: string,
    now = Date.now(),
    performers: Record<string, Performers> = {}
): Headline {
    const { team1, team2 } = matchup;
    const situation = getSituation(matchup, betweenWeeks);
    const [leader, trailer] = team1.points >= team2.points ? [team1, team2] : [team2, team1];
    const isFinal = matchup.status === "final";
    const turn = isFinal ? 0 : Math.floor(now / ROTATE_EVERY_MS);
    const slot = turn % SLOTS;

    const scheduled = SCHEDULED_HEADLINES.find(({ from, until }) => now >= Date.parse(from) && now < Date.parse(until));
    if (scheduled && !isFinal) return { id: scheduled.text, text: scheduled.text };

    const shared: Record<string, string> = {
        margin: (leader.points - trailer.points).toFixed(2),
        kooglers: String(11 + (isFinal ? hash(season) : turn * 37) % 89),
    };
    const teams: Record<string, string> = { team1: team1.name, team2: team2.name, leader: leader.name, trailer: trailer.name };
    if (team1.projected_points !== null && team2.projected_points !== null
        && team1.projected_points !== team2.projected_points) {
        const team1Favored = team1.projected_points > team2.projected_points;
        teams.favorite = team1Favored ? team1.name : team2.name;
        teams.underdog = team1Favored ? team2.name : team1.name;
    }

    const bystanders = Object.keys(OWNERS).filter(name => ![team1.name, team2.name].some(team => team.toLowerCase() === name));

    /** Fills in a line, or returns null if it needs something we don't have, like a big game. */
    const write = (id: string, people: Record<string, string>, values: Record<string, string> = {}): Headline | null => {
        const nameTurn = turn + hash(id);
        // Last name or nickname only: the league has two Ryans, and a Zack and a Zac
        const mixed = hash(`${turn} ${id}`);
        const member = callName(pick(bystanders, mixed), Math.floor(mixed / bystanders.length) % 2);
        const text = id.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
            key === "member" ? member : people[key] !== undefined ? callName(people[key], nameTurn) : values[key] ?? shared[key] ?? placeholder);
        return text.includes("{") ? null : { id, text };
    };

    const personal = (name: string, opponent: string, moment: Moment): Line[] => {
        const values: Record<string, string> = {};
        const add = (key: string, player: Performer | undefined) => {
            if (player) Object.assign(values, { [key]: player.name, [`${key}Points`]: player.points.toFixed(2) });
        };
        add("star", performers[name]?.star);
        add("bust", performers[name]?.bust);
        add("opponentStar", performers[opponent]?.star);
        return (PERSONAL_HEADLINES[name.toLowerCase()]?.[moment] ?? [])
            .map(id => ({ id, headline: write(id, { me: name, opponent, andy: ANDY }, values) }));
    };
    const both = (first: Moment, second: Moment) =>
        [...personal(trailer.name, leader.name, first), ...personal(leader.name, trailer.name, second)];

    const general = HEADLINES[situation].map(id => ({ id, headline: write(id, teams) }));

    if (isFinal) {
        const insideJokes = situation === "final" ? both("lost", "won") : [];
        return available(insideJokes)[0] ?? pick(available(general), hash(season));
    }

    // General lines fill the slots from the first one up and inside jokes from the last one down, so
    // between them they cover as many as possible. A line's slot must not depend on what else fits
    // right now, or it could move and repeat early.
    const tied = leader.points === trailer.points;
    const insideJokes = situation === "upcoming" || situation === "scoreless" ? both(situation, situation)
        : tied ? []
        : both("trailing", "leading");
    const jokes = [
        ...inSlot(general, i => i, slot),
        ...inSlot(insideJokes, i => -1 - i, slot),
        ...inSlot(situation === "blowout" ? personal(trailer.name, leader.name, "blowout") : [], i => i, slot),
    ];

    // Lines about players take every other turn while somebody has earned one
    const players = situation === "upcoming" || betweenWeeks ? [] : inSlot(
        [...personal(team1.name, team2.name, "inGame"), ...personal(team2.name, team1.name, "inGame")], i => i * 2, slot);

    // Each time a slot comes round, it moves on to the next line in it
    const lines = players.length ? players : jokes.length ? jokes : null;
    return lines ? pick(lines, Math.floor(turn / SLOTS)) : pick(available([...general, ...insideJokes]), slot);
}

const ANDY = "griffmissioner";

/** A joke, and how it reads now, or null if it doesn't fit. */
interface Line {
    id: string;
    headline: Headline | null;
}

function available(lines: Line[]): Headline[] {
    return lines.map(line => line.headline).filter(headline => headline !== null);
}

/** The lines that belong to a slot and fit right now. Lines two people share get a single slot. */
function inSlot(lines: Line[], position: (index: number) => number, slot: number): Headline[] {
    const ids = [...new Set(lines.map(line => line.id))];
    return available(lines.filter(({ id }) => (position(ids.indexOf(id)) % SLOTS + SLOTS) % SLOTS === slot));
}

function pick<T>(items: T[], n: number): T {
    return items[n % items.length]!;
}

function hash(text: string): number {
    return [...text].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 1_000_003, 7);
}
