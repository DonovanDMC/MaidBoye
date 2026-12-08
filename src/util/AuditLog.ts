import { type AuditLogActionTypes, type AuditLogEntry, type EmbedOptions, Guild } from "oceanic.js";

import { t } from "../i18n/index.ts";

import { Colors } from "./Constants.ts";
import { makeEmbed } from "./Embeds.ts";

import type { EmbedBuilder } from "@oceanicjs/builders";
import type { Uncached } from "oceanic.js";

// discord usually sends the entry after the event it's for
const WAIT = 3000;
const RECENT = 10_000;

interface Waiter { filter: (entry: AuditLogEntry) => boolean; guild: string; resolve: (entry: AuditLogEntry) => void; type: AuditLogActionTypes }
const waiters = new Set<Waiter>();

export function auditLogEntryCreated(guild: string, entry: AuditLogEntry): void {
    for (const waiter of waiters) {
        if (waiter.guild === guild && waiter.type === entry.actionType && waiter.filter(entry)) {
            waiters.delete(waiter);
            waiter.resolve(entry);
        }
    }
}

export async function findAuditLogEntry(guild: Guild | Uncached | null | undefined, type: AuditLogActionTypes, filter: (entry: AuditLogEntry) => boolean = () => true): Promise<AuditLogEntry | null> {
    if (!(guild instanceof Guild) || !guild.clientMember.permissions.has("VIEW_AUDIT_LOG")) return null;
    const cached = guild.auditLogEntries.find(entry => entry.actionType === type && Date.now() - entry.createdAt.getTime() < RECENT && filter(entry));
    if (cached) return cached;
    return new Promise((resolve) => {
        const waiter: Waiter = { filter, guild: guild.id, resolve, type };
        waiters.add(waiter);
        setTimeout(() => {
            if (waiters.delete(waiter)) resolve(null);
        }, WAIT);
    });
}

export function addBlame(embed: EmbedBuilder, entry: AuditLogEntry | null): EmbedBuilder {
    if (entry?.userID) {
        embed.addField(t("logs.blameField"), entry.user ? `**${entry.user.tag}** (<@${entry.userID}>)` : `<@${entry.userID}>`, false);
        if (entry.reason) embed.addField(t("logs.reasonField"), entry.reason, false);
    }
    return embed;
}

export function hasChange(entry: AuditLogEntry, key: string, value: unknown): boolean {
    return entry.changes?.some(change => change.key === key && (change.new_value === value || ("old_value" in change && change.old_value === value))) ?? false;
}

export function blameEmbed(title: string, entry: AuditLogEntry | null): EmbedOptions | null {
    if (!entry?.userID) return null;
    const embed = makeEmbed(true).setTitle(title).setColor(Colors.gold).setDescription(entry.user ? `**${entry.user.tag}** (<@${entry.userID}>)` : `<@${entry.userID}>`);
    if (entry.reason) embed.addField(t("logs.reasonField"), entry.reason, false);
    return embed.toJSON();
}
