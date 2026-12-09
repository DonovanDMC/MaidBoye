const capital = (noun: string): string => noun[0]!.toUpperCase() + noun.slice(1);

// awoo, conga and furpile share how they look
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
const group = (noun: string, joiner?: string) => ({
    title: `Active ${capital(noun)}`,
    ended: `${capital(noun)} Ended`,
    join: `Join ${capital(noun)}`,
    alreadyIn: `You're already in this ${noun}, silly!`,
    startedBy: (starter: string, secondary: string | null): string => `${capital(noun)} Started By: <@${starter}>${secondary === null ? "" : ` ${joiner ?? "with"} <@${secondary}>`}`,
    count: (count: number): string => `Current Furs: **${count}**`,
    joined: (user: string, count: number): string => `<@${user}> joined the ${noun} with **${count}** furs`,
});

export default {
    "8ball": {
        description: "Ask the magic 8 ball a question",
        options: { question: "What to ask it" },
        title: "Magic 8 Ball",
        body: (question: string): string => `You asked:\n\`\`\`\n${question}\`\`\`\nThe magic 8 ball says..`,
        footer: "P-please don't take it seriously!",
        newAnswer: "Ask Again",
    },
    "awoo": { description: "Start a howl", ...group("howl") },
    "blep": {
        description: "Stick your tongue out!",
        title: "Blep!",
        strings: (author: string): Array<string> => [`${author} did a little blep!`, `${author} stuck their tongue out cutely!`],
    },
    "conga": { description: "Start a conga with someone", options: { user: "Who to start it with" }, self: "H-hey! You can't start a conga with yourself..", ...group("conga", "with") },
    "dadjoke": {
        description: "Hear a dad joke",
        newJoke: "Another One",
    },
    "divorce": {
        failed: "U-um, something isn't right.. Maybe one of you already divorced the other?",
        description: "Leave one of your partners..",
        options: { user: "Who to divorce" },
        notMarried: (user: string): string => `U-um, you aren't married to ${user}..`,
        title: "Divorce",
        confirm: (user: string): string => `A-are you sure you want to divorce ${user}?`,
        done: (user: string): string => `You've divorced ${user}.. I'm sorry it didn't work out. I-I'm here if you need a hug..`,
        cancelled: "Okay, I won't do anything! Maybe talk it out?",
    },
    "furpile": { description: "Start a furpile on someone", options: { user: "Who to pile on" }, self: "H-hey! You can't start a furpile on yourself..", ...group("furpile", "on") },
    "fursuit": { description: "See a fursuit" },
    "gay": {
        description: "Gayify someone",
        options: { user: "Who to gayify (default: you)" },
        title: (name: string): string => `${name} Is Gay`,
    },
    "gayrate": {
        description: "Rate how gay someone is",
        options: { user: "Who to rate (default: you)" },
        title: (tag: string): string => `${tag}'s Gayness`,
        body: (tag: string, percent: number): string => `**${tag}** is ${percent}% gay!`,
    },
    "impostor": {
        description: "amogus",
        options: { text: "The sus" },
        result: (text: string, impostor: boolean): string => `${text} was ${impostor ? "An" : "not The"} Impostor.`,
    },
    "marry": {
        alreadyMarried: (user: string): string => `U-um, you're already married to <@${user}>..`,
        eitherTooMany: (max: number): string => `U-um, one of you is already married to ${max} or more people..`,
        congratsTitle: "Congrats!",
        congrats: (a: string, b: string): string => `C-congratulations, <@${a}> and <@${b}>! I-I'm not crying, you are..`,
        rejected: "Better luck next time.. I-I would've said yes.",
        description: "Ask someone to marry you!",
        options: { user: "Who to propose to" },
        self: "H-hey! I know self love is important, but you've gotta try someone else..",
        bot: "U-um, you can't marry a bot.. n-not even me.",
        tooMany: "H-hey! Polyamory is great and all, but surely there's a limit?",
        already: (user: string): string => `B-but you're already married to ${user}..`,
        theyHaveTooMany: (max: number): string => `U-um, they're already married to ${max} or more people..`,
        title: "Marriage Proposal",
        body: (author: string, target: string): string => `${author} has proposed to ${target}!\n${target}, do you accept?`,
        footer: (name: string, count: number): string => `${name} is married to ${count} ${count === 1 ? "person" : "people"}.`,
    },
    "prntsc": {
        description: "See a random screenshot from prnt.sc",
        notFound: "S-sorry, I couldn't find a screenshot this time.. try again?",
        body: (link: string): string => `${link}\nThis code was picked at random, so I can't promise what's in it..`,
        newImage: "Another One",
    },
    "russianroulette": {
        description: "Play russian roulette",
        options: { bullets: "How many bullets are in the chamber (default: 3)" },
        died: "*bang* Y-you died..",
        lived: "*click* You lived! Phew.. d-don't scare me like that!",
    },
    "ship": {
        description: "Ship two people",
        options: { first: "The first person (default: me)", second: "The second person (default: you)" },
        title: "Shipping",
        body: (first: string, second: string, percent: number, name: string): string => `Shipping <@${first}> and <@${second}>\n**${percent}%** - ${name}`,
    },
    "whosagoodboi": {
        description: "Who's a good boi?!?",
        options: { user: "Who's the good boi" },
        title: "Who's A Good Boi?!?",
        you: "You are! You're a good boi!",
        me: "N-no! I am NOT a good boi.. nwn",
        them: (user: string): string => `<@${user}> is a good boi!`,
    },
};
