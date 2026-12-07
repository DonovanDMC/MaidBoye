import { Guild } from "oceanic.js";

import LogEvent, { type LogEvents } from "../db/Models/LogEvent.ts";

import { addBlame, blameEmbed, findAuditLogEntry } from "./AuditLog.ts";
import { Colors } from "./Constants.ts";
import { makeEmbed } from "./Embeds.ts";
import { truncate } from "./Strings.ts";

import type MaidBoye from "../Client.ts";
import type { EmbedBuilder } from "@oceanicjs/builders";
import type { AuditLogActionTypes, AuditLogEntry, EmbedOptions, ExecuteWebhookOptions, Uncached } from "oceanic.js";

export async function sendLog(client: MaidBoye, guild: string, type: LogEvents, build: () => ExecuteWebhookOptions | null | Promise<ExecuteWebhookOptions | null>): Promise<void> {
    const entries = await LogEvent.getType(guild, type);
    if (entries.length === 0) return;
    const options = await build();
    if (options === null || (options.embeds?.length === 0 && !options.content && !options.files)) return;
    for (const entry of entries) await entry.execute(client, options);
}

export async function sendLogEmbed(client: MaidBoye, guild: Guild | Uncached, type: LogEvents, build: () => EmbedBuilder | Promise<EmbedBuilder>, auditType?: AuditLogActionTypes, auditFilter?: (entry: AuditLogEntry) => boolean): Promise<void> {
    await sendLog(client, guild.id, type, async () => {
        const embed = await build();
        if (auditType !== undefined) addBlame(embed, await findAuditLogEntry(guild instanceof Guild ? guild : client.guilds.get(guild.id), auditType, auditFilter));
        return { embeds: embed.toJSON(true) };
    });
}

export class UpdateLog {
    private readonly noun: string;
    private readonly subject: string;
    private readonly title: string;
    embeds: Array<EmbedOptions> = [];
    constructor(title: string, noun: string, subject: string) {
        this.title = title;
        this.noun = noun;
        this.subject = subject;
    }

    add(text: string, fields: Array<[name: string, value: string]> = [], { image, inline = false }: { image?: string; inline?: boolean } = {}): void {
        const embed = makeEmbed(true).setTitle(this.title).setColor(Colors.gold).setDescription([this.subject, text]);
        for (const [name, value] of fields) embed.addField(name, truncate(value || "[NONE]", 1024), inline);
        if (image) embed.setImage(image);
        this.embeds.push(embed.toJSON());
    }

    change(what: string, before: string, after: string, inline = false): void {
        if (before === after) return;
        const name = what.replaceAll(/\b\w/g, char => char.toUpperCase());
        this.add(`This ${this.noun}'s ${what} was updated.`, [[`Old ${name}`, before], [`New ${name}`, after]], { inline });
    }

    diff(text: string, added: Array<string>, removed: Array<string>): void {
        if (added.length === 0 && removed.length === 0) return;
        this.add([text, "", "```diff", ...added.map(line => `+ ${line}`), ...removed.map(line => `- ${line}`), "```"].join("\n"));
    }

    async finish(blame: () => Promise<AuditLogEntry | null>): Promise<ExecuteWebhookOptions | null> {
        if (this.embeds.length === 0) return null;
        const embed = blameEmbed(`${this.title.replace("Updated", "Update")}: Blame`, await blame());
        if (embed) this.embeds.push(embed);
        return { embeds: this.embeds };
    }
}

export function compareLists<T extends { id: string }>(current: Array<T>, old: Array<T>): { added: Array<T>; removed: Array<T>; updated: Array<[now: T, before: T]> } {
    const before = new Map(old.map(item => [item.id, item]));
    const ids = new Set(current.map(item => item.id));
    return {
        added: current.filter(item => !before.has(item.id)),
        removed: old.filter(item => !ids.has(item.id)),
        updated: current.flatMap((item) => {
            const prev = before.get(item.id);
            return prev !== undefined && JSON.stringify(prev) !== JSON.stringify(item) ? [[item, prev] as [T, T]] : [];
        }),
    };
}

export async function sendLogList<T extends { id: string }>(client: MaidBoye, guild: Guild | Uncached, type: LogEvents, items: Array<T>, build: (item: T) => Array<EmbedOptions>, blameTitle: string, auditType: AuditLogActionTypes): Promise<void> {
    if (items.length === 0) return;
    await sendLog(client, guild.id, type, async () => {
        const embeds = items.flatMap(build);
        if (embeds.length === 0) return null;
        const ids = new Set(items.map(item => item.id));
        const blame = blameEmbed(blameTitle, await findAuditLogEntry(guild instanceof Guild ? guild : client.guilds.get(guild.id), auditType, entry => entry.targetID !== null && ids.has(entry.targetID)));
        if (blame) embeds.push(blame);
        return { embeds };
    });
}

export function listDiff<T>(now: Array<T>, before: Array<T>): [added: Array<T>, removed: Array<T>] {
    return [now.filter(item => !before.includes(item)), before.filter(item => !now.includes(item))];
}
