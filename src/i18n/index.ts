import { withMood } from "../util/Emojis.ts";

import en from "./en/index.ts";

import type { Locale } from "oceanic.js";

// every language has to have every key en has
export type Text = typeof en;
type Leaf = string | ((...args: never) => unknown);

// every dotted path to a string or function, like "commands.ban.done"
export type TextKey<T = Text, P extends string = ""> = {
    [K in keyof T & string]: T[K] extends Leaf ? `${P}${K}` : TextKey<T[K], `${P}${K}.`>;
}[keyof T & string];
type At<T, K extends string> = K extends keyof T ? T[K] : K extends `${infer H}.${infer R}` ? H extends keyof T ? At<T[H], R> : never : never;
export type TextArgs<K extends TextKey> = At<Text, K> extends (...args: infer A) => unknown ? A : [];
export type TextResult<K extends TextKey> = At<Text, K> extends (...args: never) => infer R ? R : string;
export type Translator = <K extends TextKey>(key: K, ...args: TextArgs<K>) => TextResult<K>;

const languages: Partial<Record<Locale, Text>> = {};

function lookup(text: Text, key: string): unknown {
    let value: unknown = text;
    for (const part of key.split(".")) value = (value as Record<string, unknown> | undefined)?.[part];
    return value;
}

function translator(text: Text, moods = true): Translator {
    return ((key: string, ...args: Array<unknown>) => {
        let value = lookup(text, key);
        if (typeof value === "function") value = (value as (...a: Array<unknown>) => unknown)(...args);
        if (value === undefined) throw new Error(`Missing text: ${key}`);
        return moods && typeof value === "string" ? withMood(value) : value;
    }) as Translator;
}

/** The text in their language, or English */
export function getT(locale?: string): Translator {
    const text = languages[locale as Locale];
    return text === undefined ? t : translator(text);
}

export const t = translator(en);
/** Without the bot's emojis, for places a custom emoji can't show, like autocomplete and footers */
export const tPlain = translator(en, false);

/** For keys built at runtime, like a command's description. Undefined if it's missing or isn't plain text */
export function findText(key: string, locale?: string): string | undefined {
    const value = lookup(languages[locale as Locale] ?? en, key);
    return typeof value === "string" ? value : undefined;
}

/** The languages besides English that have this key, for Discord's localizations */
export function localizations(key: string): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [locale, text] of Object.entries(languages)) {
        const value = lookup(text, key);
        if (typeof value === "string") out[locale] = value;
    }
    return out;
}
