import { plural } from "../../util/Strings.ts";

export default {
    // the rotating status, one a minute
    presences: {
        starting: "Starting..",
        rotation: (): Array<string> => [
            "Playing with other femboys",
            "Playing with you~",
            "Lifting my tail >w>",
            ">w<",
            "Servicing you~",
            "Watching you~",
            "Dusting the shelves~",
            "Making tea for you~",
            "Wearing my cutest maid dress",
            "Waiting for your orders~",
            "Fluffing the pillows~",
            "Hiding under the blankets >~<",
            "Folding the laundry",
            "Wagging my tail~",
            "Polishing the silverware",
            "Baking cookies for you~",
            "Getting headpats ^w^",
            "Adjusting my thigh highs",
            "Taking a cat nap~",
            "Thinking about you~",
        ],
    },
    // the web pages
    pages: {
        featureTitle: (name: string): string => `Feature Description - ${name}`,
        unknownFeature: (name: string): string => `U-um, I don't know the feature "${name}"..`,
        inviteTitle: "Maid Boye - Invite Done",
        thanks: "T-thank you for inviting me in~ You can use",
        thanksAfter: "in a server to see my commands.",
        support: "If you need help, you can join",
        supportAfter: "server.",
        supportLink: "my support",
    },
    // when a webhook keeps failing
    repeatedFailures: (what: string): string => `S-sorry, I had to turn off ${what} because it kept failing..`,
    webhookDeleted: (what: string): string => `S-sorry, I had to turn off ${what} because its webhook was deleted..`,
    // replies to messages that start with these
    replies: {
        "make me": "W-well.. only if you ask nicely~",
        "fuck me": "I-I don't even know you.. b-buy me dinner first?",
        "bend over": "N-not in front of everyone ~w~",
    },
    premium: {
        // under coins that were boosted
        boosted: (multiplier: number): string => `-# Boosted **${multiplier}x** by premium~`,
    },
    chat: {
        // a mention on its own
        help: (settings: string): string => `H-hi, I'm Maid Boye~ Mention me with a message and I'll chat back, or type \`/\` to see all my commands!\n-# Don't want me chatting? Turn it off for yourself or the whole server in ${settings}.`,
        // under everything the model writes
        disclaimer: (settings: string): string => `-# Written by AI, so I might say something weird or wrong. Turn it off in ${settings}.`,
        flag: {
            button: "Flag",
            // what the reply is changed to
            replaced: "*This reply was flagged..* I-I'm so sorry, I didn't mean to say something like that >~<",
            done: "S-sorry about that.. I've sent it off so someone can look at what I said.",
            already: "That reply has already been flagged.",
            notAllowed: "Only the person who mentioned me or someone who can manage messages can flag this.",
        },
        // when the model can't answer and it isn't one of the replies above
        fallback: (n: number): string => [
            "I-I.. I don't know what to say~",
            "Eep! You caught me off guard.. a-ask me again in a bit?",
            "U-um.. my head's all fuzzy right now, sorry~",
        ][n % 3]!,
    },
    // shared checks before a command or component runs
    checks: {
        error: (code: string, support: string): string => `S-sorry, I messed that up.. I-I'm usually better than this, I promise!\nYou can try again, or tell one of my developers about it!\n\nCode: \`${code}\`\nSupport Server: <${support}>`,
        autocompleteError: (code: string): string => `S-sorry, something went wrong.. (code: ${code})`,
        development: "U-um, that only works while I'm in development..",
        nsfw: "H-hey! Not here, people can see.. That only works in nsfw channels.",
        userPermissions: (list: string): string => `U-um, you're missing some permissions you need for that..\n${list}`,
        botPermissions: (list: string): string => `S-sorry, I'm missing some permissions I need for that..\n${list}`,
        cooldown: (time: string): string => `H-hey! Slow down, you're going too fast for me.. You can use that again ${time}.`,
        unknown: "S-sorry, I don't know how to do that one..",
        outdated: "U-um, that's from an older version of me, so it doesn't work anymore.. Run the command again?",
        notYours: "H-hey! These are for someone else.. Run the command yourself if you want my attention~",
        location: (guild: boolean): string => `U-um, that only works ${guild ? "in a server" : "in my DMs"}..`,
    },
    enabled: "Enabled",
    disabled: "Disabled",
    config: {
        current: (value: string): string => `Current Value: ${value}`,
        valid: (values: string): string => `Valid Values: ${values}`,
        about: (description: string): string => `Description: ${description}`,
        yesNo: "`yes` or `no`",
        onOff: "`enabled` or `disabled`",
        pick: "Pick something to see or change",
        pickOption: "Pick an option",
        title: (menu: string, name: string): string => `${menu}: ${name}`,
        overview: "Pick something below to see more about it, or change it!",
        scopes: {
            preferences: (text: string): string => `You: ${text}`,
            settings: (text: string): string => `Server: ${text}`,
        },
        locked: "-# You need the **Manage Server** permission to change this.",
        updated: (name: string, value: string): string => `Okay, **${name}** is set to ${value} now, just how you like it~`,
    },
    notAllowed: "H-hey! You aren't allowed to use that..",
    needPermission: (perm: string): string => `H-hey! You need the **${perm}** permission..`,
    cancelled: "Okay, I won't do anything.. Let me know if you change your mind~",
    pickCategory: "Pick a category first..",
    buttons: {
        back: "Back",
        cancel: "Cancel",
        continue: "Continue",
        exit: "Exit",
        next: "Next Page",
        no: "No",
        ok: "OK",
        previous: "Previous Page",
        yes: "Yes",
    },
    page: (page: number, pages: number): string => `Page ${page} of ${pages.toLocaleString()}`,
    onlyPages: (pages: number): string => `H-hey! There's only **${pages}** ${plural("page", pages)}..`,
    noReason: "None Provided",
    notInServer: "H-hey! That user isn't in this server..",
    unknownError: (message: string, code?: number | string): string => `U-um, something went wrong on our end.. \`${message}\`${code === undefined ? "" : ` (${code})`}`,
    none: "None",
    yes: "Yes",
    no: "No",
};
