import { randomUUID } from "node:crypto";

import { type AnyTextableGuildChannel, type Guild, type Member, type Message, type User } from "oceanic.js";

import ModLog, { type ModLogCreationData, ModLogType } from "../db/Models/ModLog.ts";
import Strike, { StrikeType } from "../db/Models/Strike.ts";
import UserConfig from "../db/Models/UserConfig.ts";
import Warning from "../db/Models/Warning.ts";
import { t } from "../i18n/index.ts";

import { Colors, Icons } from "./Constants.ts";
import { makeEmbed } from "./Embeds.ts";
import { ms } from "./Time.ts";
import { addTimed, TimedType } from "./TimedModeration.ts";
import { checkSavedWebhook } from "./WebhookSetup.ts";

import type MaidBoye from "../Client.ts";
import type GuildConfig from "../db/Models/GuildConfig.ts";
import type Timed from "../db/Models/Timed.ts";
import type Webhook from "../db/Models/Webhook.ts";

const title = (type: ModLogType): string => t(`modlog.titles.${ModLogType[type] as keyof typeof ModLogType}`);

type Target = Member | User;
interface Base { blame: Member | null; gConfig: GuildConfig; guild: Guild; hideReason?: boolean; reason: string }
export type ModLogOptions = Base & (
    | { deleteSeconds: number; target: Target; time: number; type: ModLogType.BAN }
    | { deleteSeconds: number; target: Target; type: ModLogType.SOFTBAN }
    | { target: Target; time: number; type: ModLogType.MUTE }
    | { target: Target; type: ModLogType.KICK | ModLogType.UNBAN | ModLogType.UNMUTE }
    | { target: AnyTextableGuildChannel; type: ModLogType.LOCK | ModLogType.UNLOCK }
    | { type: ModLogType.LOCKDOWN | ModLogType.UNLOCKDOWN }
    | { target: Target; type: ModLogType.WARNING; warningID: string }
    | { target: Target; type: ModLogType.DELETE_WARNING; warningID: number }
    | { amount: number; target: Target; type: ModLogType.CLEAR_WARNINGS | ModLogType.STRIKE }
);

export interface ModLogResult { caseID: number; entry: ModLog; message: Message | null; strike: Strike | null; timed: Timed | null }

const time = (date: Date): string => `<t:${Math.floor(date.getTime() / 1000)}:F>`;
const user = (target: Target): string => `<@${target.id}> (\`${target.tag}\`)`;

/** The webhook, if the modlog is set up and it still works */
export async function checkModLog(client: MaidBoye, gConfig: GuildConfig): Promise<Webhook | null> {
    return checkSavedWebhook(client, gConfig, "modlog");
}

export async function postModLog(client: MaidBoye, opts: { blame: Member | User | null; caseID: number; color: number; description: string; gConfig: GuildConfig; guild: Guild; hideReason?: boolean; title?: string; type: ModLogType }): Promise<Message | null> {
    const webhook = await checkModLog(client, opts.gConfig);
    if (webhook === null) return null;
    const { id, token } = webhook;
    return client.rest.webhooks.execute(id, token, {
        embeds: makeEmbed(false)
            .setAuthor(opts.guild.name, opts.guild.iconURL() ?? undefined)
            .setTitle(opts.title ?? t("modlog.title", title(opts.type), opts.caseID))
            .setDescription(opts.description)
            .setColor(opts.color)
            .setFooter(t("modlog.footer", opts.blame ? opts.blame.tag : null, opts.hideReason ?? false), opts.blame?.avatarURL() ?? Icons.bot)
            .toJSON(true),
        wait: true,
    }).catch(() => null);
}

async function strike(guild: string, target: string, blame: Member | null, type: StrikeType): Promise<Strike> {
    return Strike.create({ id: randomUUID(), guild_id: guild, user_id: target, blame_id: blame?.id ?? null, type });
}

export async function createModLogEntry(client: MaidBoye, opts: ModLogOptions): Promise<ModLogResult> {
    const { gConfig, guild, blame } = opts;
    const reason = opts.hideReason ? t("modlog.hidden") : opts.reason;
    const lines: Array<string> = [];
    let color: number = Colors.red, timedEntry: Timed | null = null, strikeEntry: Strike | null = null;
    const data: Omit<ModLogCreationData, "case_id"> = {
        type: opts.type,
        guild_id: guild.id,
        target_id: "target" in opts ? opts.target.id : null,
        blame_id: blame?.id ?? client.user.id,
        reason: opts.reason,
        reason_hidden: opts.hideReason ?? false,
    };
    if ("target" in opts && !("permissionOverwrites" in opts.target)) await UserConfig.createIfNotExists(opts.target.id);
    if (blame) await UserConfig.createIfNotExists(blame.id);
    switch (opts.type) {
        case ModLogType.BAN: {
            if (opts.time > 0) timedEntry = await addTimed(TimedType.BAN, guild.id, opts.target.id, opts.time);
            data.delete_seconds = opts.deleteSeconds;
            lines.push(t("modlog.target", user(opts.target)), t("modlog.reason", reason), t("modlog.deleteHours", opts.deleteSeconds / 3600),
                t("modlog.time", timedEntry ? t("modlog.expiry", ms(opts.time * 1000, { words: true }), time(timedEntry.expiresAt)) : null));
            strikeEntry = await strike(guild.id, opts.target.id, blame, StrikeType.BAN);
            break;
        }
        case ModLogType.SOFTBAN: {
            data.delete_seconds = opts.deleteSeconds;
            lines.push(t("modlog.target", user(opts.target)), t("modlog.reason", reason), t("modlog.deleteHours", opts.deleteSeconds / 3600));
            strikeEntry = await strike(guild.id, opts.target.id, blame, StrikeType.SOFTBAN);
            break;
        }
        case ModLogType.MUTE: {
            // discord only allows 28 days at once, so permanent and longer mutes are renewed
            timedEntry = await addTimed(TimedType.MUTE, guild.id, opts.target.id, opts.time);
            lines.push(t("modlog.target", user(opts.target)), t("modlog.reason", reason), t("modlog.time", opts.time > 0 ? t("modlog.expiry", ms(opts.time * 1000, { words: true }), time(timedEntry.expiresAt)) : null));
            strikeEntry = await strike(guild.id, opts.target.id, blame, StrikeType.MUTE);
            break;
        }
        case ModLogType.KICK: {
            lines.push(t("modlog.target", user(opts.target)), t("modlog.reason", reason));
            strikeEntry = await strike(guild.id, opts.target.id, blame, StrikeType.KICK);
            break;
        }
        case ModLogType.UNBAN:
        case ModLogType.UNMUTE: {
            lines.push(t("modlog.target", user(opts.target)), t("modlog.reason", reason));
            color = Colors.green;
            break;
        }
        case ModLogType.LOCK:
        case ModLogType.UNLOCK: {
            lines.push(t("modlog.target", `<#${opts.target.id}> (\`${opts.target.id}\`)`), t("modlog.reason", reason));
            if (opts.type === ModLogType.UNLOCK) color = Colors.green;
            break;
        }
        case ModLogType.LOCKDOWN:
        case ModLogType.UNLOCKDOWN: {
            lines.push(t("modlog.reason", reason));
            if (opts.type === ModLogType.UNLOCKDOWN) color = Colors.green;
            break;
        }
        case ModLogType.WARNING: {
            const warning = await Warning.get(opts.warningID);
            data.warning_id = opts.warningID;
            lines.push(t("modlog.target", user(opts.target)), t("modlog.reason", `**${reason}**`), t("modlog.warningID", warning?.warningID ?? null));
            strikeEntry = await strike(guild.id, opts.target.id, blame, StrikeType.WARNING);
            color = Colors.yellow;
            break;
        }
        case ModLogType.DELETE_WARNING: {
            lines.push(t("modlog.target", user(opts.target)), t("modlog.reason", `**${reason}**`), t("modlog.warningID", opts.warningID));
            color = Colors.orange;
            break;
        }
        case ModLogType.CLEAR_WARNINGS: {
            data.amount = opts.amount;
            lines.push(t("modlog.target", user(opts.target)), t("modlog.reason", `**${reason}**`), t("modlog.removed", opts.amount));
            color = Colors.green;
            break;
        }
        case ModLogType.STRIKE: {
            data.amount = opts.amount;
            lines.push(t("modlog.target", user(opts.target)), t("modlog.reason", `**${reason}**`), t("modlog.amount", opts.amount));
            break;
        }
    }
    if (timedEntry) data.timed_id = timedEntry.id;
    if (strikeEntry) data.strike_id = strikeEntry.id;
    // saved first, so the case number is ours before it's posted
    const entry = await ModLog.createNext(data);
    const message = await postModLog(client, { blame, caseID: entry.caseID, color, description: lines.join("\n"), gConfig, guild, hideReason: opts.hideReason, type: opts.type });
    if (message) await entry.edit({ channel_id: message.channelID, message_id: message.id });
    return { caseID: entry.caseID, entry, message, strike: strikeEntry, timed: timedEntry };
}
