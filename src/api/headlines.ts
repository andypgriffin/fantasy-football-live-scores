import type { MatchupSummary } from "./matchups.js";
import type { PlayerDetail } from "../sleeper/live-scoring.js";

/**
 * Koogler Bowl headlines. To add a joke, add a line to a list below.
 *
 * {leader} / {trailer}   by current score (winner and loser once final)
 * {margin}               points between them
 * {favorite} / {underdog} by projected score; lines using these are skipped when there's no projection
 * {team1} / {team2}      9th and 10th place
 */
export const HEADLINES = {
    upcoming: [
        "Two teams enter, nobody is proud",
        "{team1} and {team2} meet to settle who's worse",
        "{underdog} is projected to lose. Shocking.",
        "Ten teams in this league. Somehow, these two.",
        "{favorite} is favored, for once in their life",
        "15 weeks in, {team1} and {team2} are still learning the ropes",
    ],
    scoreless: [
        "Zero to zero, exactly on brand",
        "Kickoff has happened. Points have not.",
        "Still scoreless, and this may be the highlight",
    ],
    tied: [
        "Dead even, which is to say equally bad",
        "All tied up. Neither deserves the lead.",
    ],
    close: [
        "{margin} points separate bad from worse",
        "Too close to call, too ugly to watch",
        "{leader} leads by {margin}. Please clap.",
        "{trailer} is only {margin} back in the race to not be last",
        "A {margin}-point tug of war between two teams who can't find the rope",
    ],
    leading: [
        "{trailer} trails by {margin}. Old habits.",
        "{leader} is up {margin}. Still not a good team.",
        "{trailer} is {margin} points away from mediocre",
        "{leader} finally found someone worse",
        "{trailer} is on the ropes, down {margin}",
    ],
    blowout: [
        "{trailer} is down {margin}. Someone check on them.",
        "{trailer} is making {leader} look good",
        "{leader} is up {margin} on a team that gave up in October",
        "Down {margin}, {trailer} would like to speak to the commissioner",
        "{trailer}'s season, dead at 16 weeks. Services Tuesday.",
        "Down {margin}, {trailer}'s lineup is receiving last rites",
        "{trailer} is down {margin}. In lieu of flowers, send points.",
        "{trailer} tried the rope-a-dope. Only the dope part worked.",
    ],
    chokeWatch: [
        "{leader} is up {margin} and about to blow it",
        "{leader} leads by {margin}. The projections are laughing.",
        "Enjoy it while it lasts, {leader}",
        "{trailer} is down {margin} and somehow still favored",
    ],
    betweenWeeks: [
        "{trailer} is down {margin} with a whole week left to get worse",
        "Halftime: {leader} by {margin}, dignity by nobody",
        "{trailer} has one week to find {margin} points and some pride",
    ],
    final: [
        "{trailer} is officially the worst",
        "{trailer} loses by {margin}. Nobody is surprised.",
        "Last place belongs to {trailer}. It always did.",
        "{leader} is ninth best out of ten. {trailer} is worse.",
    ],
    finalTie: ["A tie. They couldn't even lose right."],
};

export type Situation = keyof typeof HEADLINES;

type Moment = "upcoming" | "scoreless" | "inGame" | "leading" | "trailing" | "blowout" | "won" | "lost";

/**
 * Inside jokes about particular people, by Sleeper name in lower case. They're mixed in with the
 * lines above whenever that person is in the Koogler Bowl. {margin} works here too, and
 * "blowout" lines join the "trailing" ones when that person is getting crushed, and
 * "inGame" ones join in all through the games, whoever is ahead. Lines about players are skipped
 * until somebody earns one:
 *
 * {star} / {starPoints}                  this person's best starter, once they reach 20 points
 * {bust} / {bustPoints}                  this person's worst starter, if they finished under 4
 * {opponentStar} / {opponentStarPoints}  the other team's best starter
 * {opponent}                             the other team, by first name if we know it
 *
 * {kooglers} is a wildly inflated count of Koogler Bowls that keeps changing.
 */
export const PERSONAL_HEADLINES: Record<string, Record<Moment, string[]>> = {
    crazyjoenash: {
        upcoming: [
            "Someone wake Zack up. The Koogler Bowl is starting.",
            "Zack Jones goes for Koogler number {kooglers}",
            "Andy posts rope pickup hours ahead of Zack's game",
            "Zack Jones got drunk and slept through the draft. This is that team.",
            "Zack's game plan: nap, Doritos, Drumstick, nap",
            "Zack Jones is awake and possibly sober. Nobody was ready for this.",
        ],
        scoreless: ["No points yet. Zack is still asleep."],
        inGame: [
            "{opponent} scores big with {opponentStar}; Zack on way to rope store",
            "{star} drops {starPoints} for Zack, who slept through it",
            "Zack gets {bustPoints} from {bust}; Andy leaves the rope on the porch",
            "{opponentStar} goes off for {opponentStarPoints}; Zack texts Andy about the rope",
            "Zack learns {bust} scored {bustPoints}, goes back to bed",
        ],
        leading: [
            "Zack is up {margin}. Someone must have woken him.",
            "Zack leads by {margin}, powered by Doritos and Drumsticks",
            "Zack is up {margin} and trying to dodge Koogler number {kooglers}",
        ],
        trailing: [
            "Zack is down {margin}. Let him sleep.",
            "Down {margin}, Zack closes in on Koogler number {kooglers}",
            "Zack is down {margin} and needs a ride to get Doritos",
            "Zack is down {margin} and the Drumsticks are melting",
            "Zack Jones is down {margin}. Turns out you should be awake to draft.",
            "Zack Jones is on the ropes, down {margin}, and using them as a hammock",
            "Breaking: Zack Jones spotted elbow-deep in the Drumstick freezer, down {margin}",
            "Witnesses report Zack asleep in a Doritos aisle, down {margin}",
            "Zack Jones, down {margin}: \"Andy I'm omw to pick up the rope\"",
            "Zack is down {margin} and asking Andy what time he can swing by for the rope",
        ],
        blowout: [
            "Zack Jones's season has died in its sleep",
            "Zack is down {margin}. In lieu of flowers, send Drumsticks.",
            "Police find Zack Jones's lineup unresponsive. Zack is just napping.",
            "Zack Jones asks if {kooglers} Kooglers gets you a free one",
            "Down {margin}, Zack is back at Andy's about the rope",
            "Zack is down {margin}. Andy reports the rope is on backorder.",
        ],
        won: ["Zack wakes up just in time to finish ninth"],
        lost: ["Zack Jones sleeps through Koogler number {kooglers}"],
    },
    eantonides: {
        upcoming: [
            "Eric Anto... Antoni... Eric is playing this week",
            "Announcers practice saying Antonides, give up before kickoff",
            "Eric Antonides is playing. Pronounce it however you like, everyone does.",
        ],
        scoreless: ["Eric has zero points, one for everyone who can pronounce Antonides"],
        inGame: [
            "{opponent} scores big with {opponentStar}; Eric on way to rope store",
            "{star} drops {starPoints} for Eric Anto... for Eric",
            "Eric gets {bustPoints} from {bust}; rope store extends its hours",
            "{opponentStar} goes off for {opponentStarPoints}; Eric asks Andy if there's any rope left",
        ],
        leading: [
            "Eric Antonowhatever is up {margin}",
            "Eric leads by {margin}. The announcers are sticking with Eric.",
        ],
        trailing: [
            "Eric Alphabet Soup is down {margin}",
            "Eric Antonides is down {margin}. At least nobody can pronounce who's losing.",
            "Eric is on the ropes, down {margin}. The announcers are still tangled up in the name.",
        ],
        blowout: [
            "Eric's season is dead. The headstone will be misspelled.",
            "Down {margin}, Eric Antonides gets a eulogy nobody can pronounce",
        ],
        won: ["Eric A-something finishes ninth. Spelling to be confirmed."],
        lost: ["Last place goes to Eric Anto... Antoni... you know who"],
    },
};

const FIRST_NAMES: Record<string, string> = { crazyjoenash: "Zack", eantonides: "Eric" };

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

function fill(line: string, values: Record<string, string>): string {
    return line.replace(/\{(\w+)\}/g, (placeholder, key: string) => values[key] ?? placeholder);
}

function inGameLines(name: string, opponent: string, performers: Record<string, Performers>): string[] {
    const values: Record<string, string> = { opponent: FIRST_NAMES[opponent.toLowerCase()] ?? opponent };
    const add = (key: string, player: Performer | undefined) => {
        if (player) Object.assign(values, { [key]: player.name, [`${key}Points`]: player.points.toFixed(2) });
    };
    add("star", performers[name]?.star);
    add("bust", performers[name]?.bust);
    add("opponentStar", performers[opponent]?.star);
    return personalLines(name, "inGame").map(line => fill(line, values));
}

function personalLines(name: string, moment: Moment): string[] {
    return PERSONAL_HEADLINES[name.toLowerCase()]?.[moment] ?? [];
}

/** Alternates between the two lists, so inside jokes and general ones take turns. */
function interleave(a: string[], b: string[]): string[] {
    return Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]])
        .flat().filter(line => line !== undefined);
}

const CLOSE_MARGIN = 5;
const BLOWOUT_MARGIN = 30;
const ROTATE_EVERY_MS = 2 * 60 * 60 * 1000;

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

/**
 * Picks a headline for the current score. The joke changes as soon as the situation or
 * leader does, otherwise every two hours. Final headlines never change, and use an inside joke
 * if there is one.
 */
export function getHeadline(
    matchup: MatchupSummary,
    betweenWeeks: boolean,
    season: string,
    now = Date.now(),
    performers: Record<string, Performers> = {}
): string {
    const { team1, team2 } = matchup;
    const situation = getSituation(matchup, betweenWeeks);
    const [leader, trailer] = team1.points >= team2.points ? [team1, team2] : [team2, team1];
    const names: Record<string, string> = {
        team1: team1.name,
        team2: team2.name,
        leader: leader.name,
        trailer: trailer.name,
        margin: (leader.points - trailer.points).toFixed(2),
    };
    if (team1.projected_points !== null && team2.projected_points !== null
        && team1.projected_points !== team2.projected_points) {
        const team1Favored = team1.projected_points > team2.projected_points;
        names.favorite = team1Favored ? team1.name : team2.name;
        names.underdog = team1Favored ? team2.name : team1.name;
    }

    const isFinal = matchup.status === "final";
    const start = [...`${season}${situation}${leader.name}`].reduce((sum, char) => sum + char.charCodeAt(0), 0);
    const turn = isFinal ? 0 : Math.floor(now / ROTATE_EVERY_MS);
    names.kooglers = String(11 + (start + turn * 37) % 89);

    let personal: string[] = [];
    if (situation === "upcoming" || situation === "scoreless") {
        personal = interleave(personalLines(team1.name, situation), personalLines(team2.name, situation));
    } else if (leader.points !== trailer.points) {
        personal = interleave(
            isFinal ? personalLines(trailer.name, "lost") : [
                ...(situation === "blowout" ? personalLines(trailer.name, "blowout") : []),
                ...personalLines(trailer.name, "trailing"),
            ],
            personalLines(leader.name, isFinal ? "won" : "leading"),
        );
    }

    if (matchup.status === "live" && !betweenWeeks) {
        const inGame = interleave(
            inGameLines(trailer.name, leader.name, performers),
            inGameLines(leader.name, trailer.name, performers),
        ).filter(line => !line.includes("{"));
        personal = interleave(inGame, personal);
    }

    const lines = isFinal && personal.length ? personal.slice(0, 1) : interleave(personal, HEADLINES[situation]);
    const usable = lines.filter(line => [...line.matchAll(/\{(\w+)\}/g)].every(([, key]) => key! in names));
    return fill(usable[(start + turn) % usable.length]!, names);
}
