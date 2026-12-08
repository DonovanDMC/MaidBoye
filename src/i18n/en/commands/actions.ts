// these narrate what someone did, so they aren't in the bot's own voice
export default {
    bap: {
        description: "Bap someone on the snoot",
        options: { text: "The person to bap, and any other spicy text you want~!" },
        title: "Bap!",
        strings: (author: string, text: string): Array<string> => [
            `${author} smacks ${text} hard on the snoot with a rolled up news paper!`,
            `${author} goes to smack ${text} on the snoot with a news paper, but missed and hit themself!`,
        ],
    },
    bellyrub: {
        description: "Rub someone's belly",
        options: { text: "The person to rub the belly of, and any other spicy text you want~!" },
        title: "Belly Rubs!",
        footer: "Don't go too low ~w~",
        strings: (author: string, text: string): Array<string> => [
            `${author} rubs the belly of ${text}!`,
        ],
    },
    boop: {
        description: "Boop someone's nose!",
        options: { text: "The person to boop, and any other spicy text you want~!" },
        title: "Boop!",
        strings: (author: string, text: string): Array<string> => [
            `${author} has booped ${text}!\nOwO`,
            `${author} lightly pokes the nose of ${text}\nOwO`,
        ],
    },
    cuddle: {
        description: "Cuddle someone ^w^",
        options: { text: "The person to cuddle, and any other spicy text you want~!" },
        title: "Aww!",
        strings: (author: string, text: string): Array<string> => [
            `${author} has cuddled ${text}!\nAren't they cute?`,
            `${author} sneaks up behind ${text}, and cuddles them\nIsn't that sweet?`,
        ],
    },
    dictionary: {
        description: "Throw the dictionary at someone",
        options: { text: "The person to throw a dictionary at, and any other spicy text you want~!" },
        title: "Bap!",
        strings: (author: string, text: string): Array<string> => [
            `${author} throws a dictionary at ${text} screaming "KNOWLEDGE"!`,
            `${author} drops some knowledge on ${text}, with their dictionary!`,
            `${author} drops their entire English folder onto ${text}, it seems to have flattened them!`,
        ],
    },
    flop: {
        description: "Flop on to someone",
        options: { text: "The person to flop on to, and any other spicy text you want~!" },
        title: "Zzzzz...",
        strings: (author: string, text: string): Array<string> => [
            `${author} flops over onto ${text}\nuwu`,
            `${author} lays on ${text}.. owo`,
        ],
    },
    glomp: {
        description: "Hug someone lovingly",
        options: { text: "The person to glomp, and any other spicy text you want~!" },
        title: "<3!",
        strings: (author: string, text: string): Array<string> => [
            `${author} pounces on ${text}, tackling them to the floor in a giant hug!`,
        ],
    },
    hug: {
        description: "Hug someone",
        options: { text: "The person to hug, and any other spicy text you want~!" },
        title: "<3",
        strings: (author: string, text: string): Array<string> => [
            `${author} sneaks up behind ${text}, and when they aren't looking, tackles them from behind in the biggest hug ever!`,
            `${author} gently wraps their arms around ${text}, giving them a big warm hug!`,
        ],
    },
    kiss: {
        description: "Kiss someone >w>",
        options: { text: "The person to kiss, and any other spicy text you want~!" },
        title: "Smooch!",
        strings: (author: string, text: string): Array<string> => [
            `${author} kisses ${text}, how cute!`,
        ],
    },
    lick: {
        description: "Lick someone~",
        options: { text: "The person to lick, and any other spicy text you want~!" },
        title: "<3",
        strings: (author: string, text: string): Array<string> => [
            `${author} licks ${text}\nUwU`,
            `${author} decides to make ${text}'s fur a little slimy...`,
        ],
    },
    nap: {
        description: "Take a nap on someone",
        options: { text: "The person to take a nap on, and any other spicy text you want~!" },
        title: "Cuties~",
        strings: (author: string, text: string): Array<string> => [
            `${author} decided to take a nap on ${text}.. ${text} might need a forklift for this one!`,
        ],
    },
    nuzzle: {
        description: "nuzzle up on someone",
        options: { text: "The person to nuzzle, and any other spicy text you want~!" },
        title: "Nuzzle~",
        strings: (author: string, text: string): Array<string> => [
            `${author} nuzzles up against ${text}~`,
            `${author} snuggles their face into ${text}'s fur, how cute!`,
            `${author} gives ${text} a soft little nuzzle uwu`,
        ],
    },
    pat: {
        description: "pat someone's head",
        options: { text: "The person to pat, and any other spicy text you want~!" },
        title: "Pat Pat",
        strings: (author: string, text: string): Array<string> => [
            `${author} pats ${text} on the head for being a good boi`,
            `${author} gently pats ${text}`,
        ],
    },
    poke: {
        description: "poke someone",
        options: { text: "The person to poke, and any other spicy text you want~!" },
        title: "Poke!",
        strings: (author: string, text: string): Array<string> => [
            `${author} pokes ${text}\nDon't make them mad..`,
        ],
    },
    pounce: {
        description: "Pounce onto someone",
        options: { text: "The person to pounce on, and any other spicy text you want~!" },
        title: "C'mere~",
        strings: (author: string, text: string): Array<string> => [
            `${author} pounces onto ${text} uwu`,
        ],
    },
    slap: {
        description: "Slap someone",
        options: { text: "The person to slap, and any other spicy text you want~!" },
        title: "Ouch..",
        strings: (author: string, text: string): Array<string> => [
            `${author} slaps ${text}.. ouch`,
        ],
    },
    sniff: {
        description: "sniff someone",
        options: { text: "The person to sniff, and any other spicy text you want~!" },
        title: "Sniff",
        strings: (author: string, text: string): Array<string> => [
            `${author} sniffs ${text}\nMaybe they smell good..?`,
        ],
    },
    snowball: {
        description: "Throw a snowball at someone",
        options: { text: "The person to throw a snowball at, and any other spicy text you want~!" },
        title: "Brrrr..",
        strings: (author: string, text: string): Array<string> => [
            `${author} throws a snowball at ${text}!`,
        ],
    },
    spray: {
        description: "Spray someone with water",
        title: "Bad Fur!",
        options: { text: "The person to spray, and any other spicy text you want~!" },
        strings: (author: string, text: string): Array<string> => [
            `${author} sprays ${text} with a bottle of water, while yelling "bad fur"!`,
        ],
    },
};
