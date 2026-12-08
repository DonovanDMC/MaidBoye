import GuildConfig from "../db/Models/GuildConfig.ts";
import UserConfig from "../db/Models/UserConfig.ts";
import Redis, { multi } from "../db/Redis.ts";
import { t } from "../i18n/index.ts";

import { decrypt, encrypt } from "./Encryption.ts";

import type MaidBoye from "../Client.ts";
import type { CommandInteraction, ValidLocation } from "./cmd/Command.ts";

// snipe:delete:<channel> and snipe:edit:<channel>, lists of encrypted json, newest first
export interface Snipe {
    author: string;
    content: string;
    ref: Record<"author" | "content" | "link", string> | null;
    time: number;
}

export interface EditSnipe {
    author: string;
    newContent: string;
    oldContent: string;
    time: number;
}

interface SnipeTypes { delete: Snipe; edit: EditSnipe }

export async function takeSnipe<K extends keyof SnipeTypes>(client: MaidBoye, interaction: CommandInteraction<ValidLocation.GUILD>, type: K, channel: string): Promise<{ remaining: number; snipe: SnipeTypes[K] } | string> {
    const target = await client.getGuildChannel(channel);
    if (target?.guildID !== interaction.guildID || !("permissionsOf" in target) || !target.permissionsOf(interaction.member).has("VIEW_CHANNEL", "READ_MESSAGE_HISTORY")) return t("commands.snipe.cantView");
    const key = `snipe:${type}:${channel}`;
    const entry = await Redis.lpop(key);
    if (entry === null) return t("commands.snipe.none");
    return { remaining: await Redis.llen(key), snipe: JSON.parse(decrypt(entry)) as SnipeTypes[K] };
}

export const quote = (text: string): string => `> ${text.replaceAll("\n", "\n> ")}`;

export async function recordSnipe<K extends keyof SnipeTypes>(type: K, guild: string, channel: string, snipe: SnipeTypes[K]): Promise<void> {
    const [gConfig, uConfig] = await Promise.all([GuildConfig.get(guild, false), UserConfig.get(snipe.author, false)]);
    if (gConfig?.settings.snipeDisabled || uConfig?.preferences.disableSnipes) return;
    const key = `snipe:${type}:${channel}`;
    await multi([["LPUSH", key, encrypt(JSON.stringify(snipe))], ["LTRIM", key, 0, 2], ["EXPIRE", key, 21_600]]);
}
