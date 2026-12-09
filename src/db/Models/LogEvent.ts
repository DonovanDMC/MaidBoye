import { type ExecuteWebhookOptions } from "oceanic.js";

import { t } from "../../i18n/index.ts";
import { decrypt } from "../../util/Encryption.ts";
import WebhookFailures, { isGone } from "../../util/handlers/WebhookFailures.ts";
import { readableConstant } from "../../util/Strings.ts";
import DB from "../DB.ts";

import GuildConfig from "./GuildConfig.ts";
import { deleteRow, insertRow } from "./Model.ts";
import Webhook from "./Webhook.ts";

import type MaidBoye from "../../Client.ts";

export interface LogEventData {
    channel_id: string;
    created_at: Date;
    event: LogEvents;
    guild_id: string;
    id: string;
    updated_at: Date | null;
    webhook_id: string;
    // from the webhooks table, still encrypted
    webhook_token: string;
}
export type LogEventCreationData = Pick<LogEventData, "event" | "channel_id" | "webhook_id" | "guild_id">;
// the webhook's token comes along with each entry
const select = (): ReturnType<typeof DB.unsafe> => DB`SELECT logevents.*, webhooks.token AS webhook_token FROM logevents JOIN webhooks ON webhooks.id = logevents.webhook_id`;

export enum LogEvents {
    ALL = 0,
    AUTOMOD_ACTION_EXECUTION = 1,
    AUTOMOD_RULE_CREATE = 2,
    AUTOMOD_RULE_DELETE = 3,
    AUTOMOD_RULE_UPDATE = 4,
    BAN_ADD = 5,
    BAN_REMOVE = 6,
    CHANNEL_CREATE = 7,
    CHANNEL_DELETE = 8,
    CHANNEL_UPDATE = 9,
    EMOJI_CREATE = 10,
    EMOJI_DELETE = 11,
    EMOJI_UPDATE = 12,
    GUILD_UPDATE = 13,
    INTEGRATION_CREATE = 14,
    INTEGRATION_DELETE = 15,
    INTEGRATION_UPDATE = 16,
    INVITE_CREATE = 17,
    INVITE_DELETE = 18,
    MEMBER_ADD = 19,
    MEMBER_KICK = 20,
    MEMBER_REMOVE = 21,
    MEMBER_UPDATE = 22,
    MESSAGE_DELETE = 23,
    MESSAGE_DELETE_BULK = 24,
    MESSAGE_UPDATE = 25,
    ROLE_CREATE = 26,
    ROLE_DELETE = 27,
    ROLE_UPDATE = 28,
    SCHEDULED_EVENT_CREATE = 29,
    SCHEDULED_EVENT_DELETE = 30,
    SCHEDULED_EVENT_UPDATE = 31,
    SCHEDULED_EVENT_USER_ADD = 32,
    SCHEDULED_EVENT_USER_REMOVE = 33,
    STAGE_INSTANCE_CREATE = 34,
    STAGE_INSTANCE_DELETE = 35,
    STAGE_INSTANCE_UPDATE = 36,
    STICKER_CREATE = 37,
    STICKER_DELETE = 38,
    STICKER_UPDATE = 39,
    THREAD_CREATE = 40,
    THREAD_DELETE = 41,
    THREAD_MEMBER_ADD = 42,
    THREAD_MEMBER_REMOVE = 43,
    THREAD_UPDATE = 44,
    USER_UPDATE = 45,
    VOICE_JOIN = 46,
    VOICE_LEAVE = 47,
    VOICE_STATE_UPDATE = 48,
    INVITE_TRACKING = 49,
    STAFF_ACTIONS = 50,
}
export const LogEventsTotal = Object.keys(LogEvents).length / 2;
export const LogEventsAllValue = LogEventsTotal - 1;

export const LogCategories = {
    AUTOMOD: [LogEvents.AUTOMOD_ACTION_EXECUTION, LogEvents.AUTOMOD_RULE_CREATE, LogEvents.AUTOMOD_RULE_DELETE, LogEvents.AUTOMOD_RULE_UPDATE],
    BANS: [LogEvents.BAN_ADD, LogEvents.BAN_REMOVE],
    CHANNELS: [LogEvents.CHANNEL_CREATE, LogEvents.CHANNEL_DELETE, LogEvents.CHANNEL_UPDATE],
    EMOJIS: [LogEvents.EMOJI_CREATE, LogEvents.EMOJI_DELETE, LogEvents.EMOJI_UPDATE],
    INTEGRATIONS: [LogEvents.INTEGRATION_CREATE, LogEvents.INTEGRATION_DELETE, LogEvents.INTEGRATION_UPDATE],
    INVITES: [LogEvents.INVITE_CREATE, LogEvents.INVITE_DELETE, LogEvents.INVITE_TRACKING],
    MEMBERS: [LogEvents.MEMBER_ADD, LogEvents.MEMBER_REMOVE, LogEvents.MEMBER_KICK, LogEvents.MEMBER_UPDATE],
    MESSAGES: [LogEvents.MESSAGE_DELETE, LogEvents.MESSAGE_DELETE_BULK, LogEvents.MESSAGE_UPDATE],
    MISC: [LogEvents.ALL, LogEvents.GUILD_UPDATE, LogEvents.USER_UPDATE, LogEvents.STAFF_ACTIONS],
    ROLES: [LogEvents.ROLE_CREATE, LogEvents.ROLE_DELETE, LogEvents.ROLE_UPDATE],
    SCHEDULED_EVENTS: [LogEvents.SCHEDULED_EVENT_CREATE, LogEvents.SCHEDULED_EVENT_DELETE, LogEvents.SCHEDULED_EVENT_UPDATE, LogEvents.SCHEDULED_EVENT_USER_ADD, LogEvents.SCHEDULED_EVENT_USER_REMOVE],
    STAGE_INSTANCES: [LogEvents.STAGE_INSTANCE_CREATE, LogEvents.STAGE_INSTANCE_DELETE, LogEvents.STAGE_INSTANCE_UPDATE],
    STICKERS: [LogEvents.STICKER_CREATE, LogEvents.STICKER_DELETE, LogEvents.STICKER_UPDATE],
    THREADS: [LogEvents.THREAD_CREATE, LogEvents.THREAD_DELETE, LogEvents.THREAD_UPDATE, LogEvents.THREAD_MEMBER_ADD, LogEvents.THREAD_MEMBER_REMOVE],
    VOICE: [LogEvents.VOICE_JOIN, LogEvents.VOICE_LEAVE, LogEvents.VOICE_STATE_UPDATE],
};
export const LogCategoriesChoices = Object.keys(LogCategories).map(category => ({ name: readableConstant(category), value: category }));

export const LoggingFailures = new WebhookFailures<LogEvent>({
    name: "LoggingWebhookFailures",
    title: t("commands.logging.failureTitle"),
    total: 5,
    window: 6 * 60 * 60 * 1000,
    describe: (log): string => t("commands.logging.failure", readableConstant(LogEvents[log.event])),
    // only reached once the webhook is gone, so there's nothing to clean up
    disable: async (log): Promise<boolean> => LogEvent.delete(log.id),
});

export default class LogEvent {
    static MAX_EVENTS = 200;
    static MAX_EVENTS_PER_TYPE = 5;
    static TABLE = "logevents";
    channelID: string;
    createdAt: Date;
    event: LogEvents;
    guildID: string;
    id: string;
    updatedAt: Date | null;
    webhook: { id: string; token: string };
    constructor(data: LogEventData) {
        this.id = data.id;
        this.channelID = data.channel_id;
        this.createdAt = data.created_at;
        this.event = data.event;
        this.guildID = data.guild_id;
        this.updatedAt = data.updated_at;
        this.webhook = { id: data.webhook_id, token: decrypt(data.webhook_token) };
    }

    static async create(data: LogEventCreationData): Promise<LogEvent> {
        await GuildConfig.ensureExists(data.guild_id);
        const row = await insertRow<{ id: string }>(this.TABLE, { ...data, id: crypto.randomUUID() });
        return (await this.get(row!.id))!;
    }

    static async delete(id: string): Promise<boolean> {
        return deleteRow(this.TABLE, id);
    }

    static async get(id: string): Promise<LogEvent | null> {
        const [row] = await DB<Array<LogEventData>>`${select()} WHERE logevents.id = ${id}`;
        return row ? new LogEvent(row) : null;
    }

    static async getAll(guild: string): Promise<Array<LogEvent>> {
        const rows = await DB<Array<LogEventData>>`${select()} WHERE logevents.guild_id = ${guild}`;
        return rows.map(row => new LogEvent(row));
    }

    static async getCount(guild: string, type?: LogEvents): Promise<number> {
        const [{ count }] = type === undefined
            ? await DB<[{ count: string }]>`SELECT COUNT(*) FROM logevents WHERE guild_id = ${guild}`
            : await DB<[{ count: string }]>`SELECT COUNT(*) FROM logevents WHERE guild_id = ${guild} AND event = ${type}`;
        if (type !== undefined) return Number(count);
        return Number(count) + (LogEventsAllValue - 1) * await this.getCount(guild, LogEvents.ALL);
    }

    static async getForGuild(guild: string, id: string): Promise<LogEvent | null> {
        const entry = await this.get(id);
        return entry?.guildID === guild ? entry : null;
    }

    static async getType(guild: string, type: LogEvents): Promise<Array<LogEvent>> {
        const rows = await DB<Array<LogEventData>>`${select()} WHERE logevents.guild_id = ${guild} AND (logevents.event = ${type} OR logevents.event = ${LogEvents.ALL})`;
        return rows.map(row => new LogEvent(row));
    }

    /** Also deletes the webhook if we made it and nothing else uses it */
    async delete(client: MaidBoye): Promise<boolean> {
        const deleted = await LogEvent.delete(this.id);
        if (deleted) await Webhook.release(client, this.webhook.id);
        return deleted;
    }

    async execute(client: MaidBoye, options: ExecuteWebhookOptions): Promise<void> {
        if (options.embeds && options.embeds.length > 10) {
            for (let i = 0; i < options.embeds.length; i += 10) await this.execute(client, { ...options, embeds: options.embeds.slice(i, i + 10) });
            return;
        }
        try {
            await client.rest.webhooks.execute(this.webhook.id, this.webhook.token, options);
        } catch (err) {
            await LoggingFailures.tick(client, this, isGone(err));
        }
    }
}
