import emojiTree from "./emojis.json";

// custom emojis are stored by name, and filled in with each app's own ids at startup by syncEmojis
// anything that copies one when it loads has to load after that, like the commands do
export const emojis = emojiTree;

interface Tree { [key: string]: string | Tree }

/** Swap the names for mentions, returning the names that weren't found */
export function resolveEmojis(mentions: Map<string, string>, node: Tree = emojis): Array<string> {
    const missing: Array<string> = [];
    for (const [key, value] of Object.entries(node)) {
        if (typeof value !== "string") missing.push(...resolveEmojis(mentions, value));
        else if (/^\w+$/.test(value)) {
            const mention = mentions.get(value);
            if (mention === undefined) missing.push(value);
            else node[key] = mention;
        }
    }
    return missing;
}

const MOODS: Array<[RegExp, keyof typeof emojis.maid]> = [
    [/^H-hey\b/, "angry"],
    [/^(?:T-thank|Y-yay|C-congrat|H-hi\b|H-here|A-all)/, "happy"],
    [/^[A-Z][a-z]?-[A-Za-z]/, "shy"],
];

/** Put Maid's face for the text's mood at the end of its first line */
export function withMood(text: string, maid: Record<keyof typeof emojis.maid, string> = emojis.maid): string {
    const mood = MOODS.find(([test]) => test.test(text))?.[1];
    const emoji = mood === undefined ? undefined : maid[mood];
    // still a name before syncing, like in tests
    if (!emoji?.startsWith("<")) return text;
    const end = text.indexOf("\n");
    return end === -1 ? `${text} ${emoji}` : `${text.slice(0, end)} ${emoji}${text.slice(end)}`;
}
