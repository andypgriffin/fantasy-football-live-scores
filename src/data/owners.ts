export interface Owner {
    first: string;
    last: string;
    nicknames: string[];
}

/** Who's behind each team, by Sleeper name in lower case. Teams not listed go by their Sleeper name. */
export const OWNERS: Record<string, Owner> = {
    griffmissioner: { first: "Andy", last: "Griffin", nicknames: ["Griff"] },
    crazyjoenash: { first: "Zack", last: "Jones", nicknames: ["Jonesy"] },
    eantonides: { first: "Eric", last: "Antonides", nicknames: ["EA"] },
    ryanp2505: { first: "Ryan", last: "Paul", nicknames: ["Paul"] },
    barkerdeep: { first: "Ryan", last: "Barker", nicknames: ["Barker"] },
    slimfazz: { first: "Justin", last: "Lopez", nicknames: ["Fazz"] },
    elinbruner: { first: "Zac", last: "Bruner", nicknames: ["Zaiq"] },
    dressman6: { first: "Chris", last: "Dressman", nicknames: ["Dreezy", "Young Dreezy"] },
    kroplink: { first: "Kurt", last: "Kroplin", nicknames: ["Krop"] },
    jimmytopcock: { first: "Jim", last: "Fowler", nicknames: ["Jimothy"] },
};

export function getOwner(teamName: string): Owner | undefined {
    return OWNERS[teamName.toLowerCase()];
}

/**
 * What to call a team's owner in a headline. Different turns give different names: two in five are
 * the last name, two in five a nickname, and one in five the first name.
 */
export function callName(teamName: string, turn: number): string {
    const owner = getOwner(teamName);
    if (!owner) return teamName;
    const { first, last, nicknames } = owner;
    const nickname = (n: number) => nicknames[n % nicknames.length] ?? last;
    return [last, nickname(turn), first, last, nickname(turn + 1)][turn % 5]!;
}
