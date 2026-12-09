import { randomUUID } from "node:crypto";

import { ApplicationCommandOptionTypes, ApplicationCommandTypes } from "oceanic.js";

import DB from "../db/DB.ts";
import { AutoPostingTypes } from "../db/Models/AutoPostingEntry.ts";
import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";

import { settingText } from "./ConfigMenu.ts";
import { Colors } from "./Constants.ts";
import { makeEmbed } from "./Embeds.ts";
import { getLogger } from "./Logger.ts";
import { sendLog } from "./Logging.ts";
import { readableConstant, truncate } from "./Strings.ts";

import type MaidBoye from "../Client.ts";
import type { AnyCommand, CommandInteraction } from "./cmd/Command.ts";
import type { InteractionOptions, Member, User } from "oceanic.js";

// kept this long, then cleaned up with the guilds
export const AUDIT_RETENTION_DAYS = 90;
const MAX_VALUE_LENGTH = 500;
const WEBHOOK_URL = /https?:\/\/(?:[\w-]+\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/(\d+)\/[\w-]+/gi;
const log = getLogger("StaffAudit");

export interface CommandArgument { name: string; type: ApplicationCommandOptionTypes; value: string | number | boolean }

// stored as a type and its data, and only turned into text when shown. change what's stored carefully, old entries keep their shape
export type AuditAction =
    | { args: Array<CommandArgument>; kind: "chat"; name: string; path: Array<string>; type: "command" }
    | { kind: "user" | "message"; name: string; target: string; type: "command" }
    | { setting: string; type: "setting"; value: boolean | string }
    | { channel: string; command: string; type: "webhook" }
    | { type: "modlog-reset" | "welcome-reset" | "welcome-set" }
    | { channel: string | null; count: number; type: "logging-cleared" | "autoposting-cleared" }
    | { channel: string; event: LogEvents; type: "logging-removed" }
    | { channel: string; post: AutoPostingTypes; time: number; type: "autoposting-removed" | "autoposting-disabled" | "autoposting-enabled" }
    | { count: number; type: "autoposting-disabled-all" | "autoposting-enabled-all" }
    | { role: string; type: "selfrole-added" | "selfrole-removed" }
    | { level: number; role: string; type: "levelrole-added" | "levelrole-removed" }
    | { modifier: string; type: "welcome-modifier"; value: boolean }
    | { setting: string; type: "modlog-setting"; value: boolean };
export type AuditType = AuditAction["type"];

export interface AuditEntry { action: AuditAction; createdAt: Date; failed: boolean; id: string; userID: string }

/** Webhook urls have their token in them, so only the id is kept */
export function redact(text: string): string {
    return truncate(text.replaceAll(WEBHOOK_URL, "webhook $1"), MAX_VALUE_LENGTH);
}

// oceanic's getSubCommand leaves out a group's subcommand when it has no options
export function commandPath(raw: Array<InteractionOptions>): Array<string> {
    const top = raw.find(option => option.type === ApplicationCommandOptionTypes.SUB_COMMAND || option.type === ApplicationCommandOptionTypes.SUB_COMMAND_GROUP);
    if (top === undefined) return [];
    if (top.type !== ApplicationCommandOptionTypes.SUB_COMMAND_GROUP) return [top.name];
    const sub = top.options?.find(option => option.type === ApplicationCommandOptionTypes.SUB_COMMAND);
    return sub === undefined ? [top.name] : [top.name, sub.name];
}

/** Staff commands are any that need a permission, or the subcommands set with setAudit */
export function isAudited(cmd: AnyCommand, interaction: CommandInteraction): boolean {
    if (Array.isArray(cmd.audit)) {
        const sub = interaction.data.type === ApplicationCommandTypes.CHAT_INPUT ? commandPath(interaction.data.options.raw).at(-1) : undefined;
        return sub !== undefined && cmd.audit.includes(sub);
    }
    return cmd.audit ?? cmd.userPermissions.length !== 0;
}

/** The command as they ran it */
export function commandAction(interaction: CommandInteraction): AuditAction {
    switch (interaction.data.type) {
        case ApplicationCommandTypes.USER: return { type: "command", kind: "user", name: interaction.data.name, target: interaction.data.targetID ?? "" };
        case ApplicationCommandTypes.MESSAGE: return { type: "command", kind: "message", name: interaction.data.name, target: interaction.data.targetID ?? "" };
        default: return {
            type: "command",
            kind: "chat",
            name: interaction.data.name,
            path: commandPath(interaction.data.options.raw),
            args: interaction.data.options.getOptions()
                // attachments are only an id, and their urls expire
                .filter(option => option.type !== ApplicationCommandOptionTypes.ATTACHMENT)
                .map(option => ({ name: option.name, type: option.type, value: typeof option.value === "string" ? redact(option.value) : option.value })),
        };
    }
}

function argumentText({ name, type, value }: CommandArgument): string {
    switch (type) {
        case ApplicationCommandOptionTypes.USER: return `${name}: <@${String(value)}>`;
        case ApplicationCommandOptionTypes.CHANNEL: return `${name}: <#${String(value)}>`;
        case ApplicationCommandOptionTypes.ROLE: return `${name}: <@&${String(value)}>`;
        default: return `${name}: ${String(value)}`;
    }
}

const autopostingEntry = (post: AutoPostingTypes, time: number, channel: string): string => t("commands.autoposting.entry", readableConstant((AutoPostingTypes[post] as string | undefined) ?? String(post)), time, channel);

/** What it was, as text. Done when shown, so changing the wording changes old entries too */
export function describeAudit(action: AuditAction): string {
    switch (action.type) {
        case "command": {
            if (action.kind !== "chat") return t(action.kind === "user" ? "audit.userCommand" : "audit.messageCommand", action.name, action.target);
            const command = `\`/${[action.name, ...action.path].join(" ")}\``;
            return action.args.length === 0 ? command : `${command} ${action.args.map(argumentText).join(" ")}`;
        }
        case "setting": return settingText(action.setting, action.value) ?? t("audit.actions.unknownSetting", action.setting);
        case "webhook": return t("audit.actions.webhook", action.command, action.channel);
        case "logging-removed": return t("audit.actions.logging-removed", readableConstant((LogEvents[action.event] as string | undefined) ?? String(action.event)), action.channel);
        case "logging-cleared":
        case "autoposting-cleared": return t(`audit.actions.${action.type}`, action.count, action.channel);
        case "autoposting-removed":
        case "autoposting-disabled":
        case "autoposting-enabled": return t(`audit.actions.${action.type}`, autopostingEntry(action.post, action.time, action.channel));
        case "autoposting-disabled-all":
        case "autoposting-enabled-all": return t(`audit.actions.${action.type}`, action.count);
        case "selfrole-added":
        case "selfrole-removed": return t(`audit.actions.${action.type}`, action.role);
        case "levelrole-added":
        case "levelrole-removed": return t(`audit.actions.${action.type}`, action.role, action.level);
        case "welcome-modifier": return t("audit.actions.welcome-modifier", readableConstant(action.modifier), action.value);
        case "modlog-setting": return t("audit.actions.modlog-setting", readableConstant(action.setting.replace(/^MODLOG_/, "")), action.value);
        case "modlog-reset":
        case "welcome-reset":
        case "welcome-set": return t(`audit.actions.${action.type}`);
        // from a newer version, or one that's since been removed
        default: return t("audit.actions.unknown", (action as { type: string }).type);
    }
}

/** Saves it, and posts it to the server's staff action logs */
export async function recordAudit(client: MaidBoye, guild: string, user: User | Member, action: AuditAction, failed = false): Promise<void> {
    const { type, ...data } = action;
    // a string straight to jsonb is stored as a json string, not an object
    await DB`INSERT INTO audit_log (id, guild_id, user_id, type, data, failed) VALUES (${randomUUID()}, ${guild}, ${user.id}, ${type}, ${JSON.stringify(data)}::TEXT::JSONB, ${failed})`;
    await sendLog(client, guild, LogEvents.STAFF_ACTIONS, () => ({
        embeds: makeEmbed(true, user)
            .setTitle(t("audit.logTitle"))
            .setDescription(t("audit.entry", user.id, describeAudit(action), failed))
            .setColor(failed ? Colors.red : Colors.gold)
            .toJSON(true),
    }));
}

/** For the handlers: records it without letting a failure here stop them */
export async function audit(client: MaidBoye, interaction: { guildID: string; member: Member }, action: AuditAction): Promise<void> {
    await recordAudit(client, interaction.guildID, interaction.member, action).catch((err: unknown) => {
        log.error(`Failed to record a "${action.type}" in ${interaction.guildID}:`, err);
    });
}

export async function getAuditLog(guild: string, user: string | null, page: number, perPage: number): Promise<{ total: number; values: Array<AuditEntry> }> {
    const filter = user === null ? DB`` : DB`AND user_id = ${user}`;
    const [values, [{ total }]] = await Promise.all([
        DB<Array<{ created_at: Date; data: object; failed: boolean; id: string; type: AuditType; user_id: string }>>`SELECT id, user_id::TEXT, type, data, failed, created_at FROM audit_log
            WHERE guild_id = ${guild} ${filter} ORDER BY created_at DESC, id LIMIT ${perPage} OFFSET ${(page - 1) * perPage}`,
        DB<[{ total: number }]>`SELECT COUNT(*)::INT AS total FROM audit_log WHERE guild_id = ${guild} ${filter}`,
    ]);
    return { total, values: values.map(row => ({ id: row.id, userID: row.user_id, action: { ...row.data, type: row.type } as AuditAction, failed: row.failed, createdAt: row.created_at })) };
}

export async function cleanupAuditLog(): Promise<number> {
    const rows = await DB<Array<{ id: string }>>`DELETE FROM audit_log WHERE created_at < ${new Date(Date.now() - AUDIT_RETENTION_DAYS * 86_400_000)} RETURNING id`;
    return rows.length;
}
