import { EmbedBuilder } from "@oceanicjs/builders";
import { type AnyTextableGuildChannelWithoutThreads, type ExecuteWebhookOptions } from "oceanic.js";

import Config from "../../config/Config.ts";
import { Colors, Icons } from "../../util/Constants.ts";
import WebhookFailures, { isGone } from "../../util/handlers/WebhookFailures.ts";
import { getLogger } from "../../util/Logger.ts";
import { readableConstant } from "../../util/Strings.ts";
import DB from "../DB.ts";

import GuildConfig from "./GuildConfig.ts";
import { deleteRow, getRow, insertRow } from "./Model.ts";

import type MaidBoye from "../../Client.ts";

export interface AutoPostingEntryData {
    channel_id: string;
    created_at: Date;
    guild_id: string;
    id: string;
    status: AutoPostingStatus;
    time: AutoPostingTime;
    type: AutoPostingTypes;
    updated_at: Date | null;
    webhook_id: string;
    webhook_token: string;
}
export type AutoPostingEntryCreationData = Pick<AutoPostingEntryData, "type" | "time" | "channel_id" | "webhook_id" | "webhook_token" | "guild_id"> & Partial<Pick<AutoPostingEntryData, "status">>;

export enum AutoPostingTypes {
    BIRB = 1,
    BLEP = 2,
    BUNNY = 3,
    CAT = 4,
    DIKDIK = 5,
    DOG = 6,
    DUCK = 7,
    FOX = 8,
    KOALA = 9,
    OTTER = 10,
    OWL = 11,
    PANDA = 12,
    SNEK = 13,
    TURTLE = 14,
    RED_PANDA = 15,
    WOLF = 16,
    BOOP = 17,
    CUDDLE = 18,
    FLOP = 19,
    FURSUIT = 20,
    HOLD = 21,
    HOWL = 22,
    HUG = 23,
    KISS = 24,
    LICK = 25,
    BULGE_YIFF = 26,
    ANDROMORPH_YIFF = 27,
    GAY_YIFF = 28,
    GYNOMORPH_YIFF = 29,
    LESBIAN_YIFF = 30,
    STRAIGHT_YIFF = 31,
}
export enum AutoPostingStatus {
    ENABLED = 0,
    DISABLED = 1,
    FAILED_NSFW_CHECK = 2,
    WEBHOOK_DELETED = 3,
    REPEATED_FAILURES = 4,
}
export const AutoPostingStatusNames: Record<AutoPostingStatus, string> = {
    [AutoPostingStatus.ENABLED]: "Enabled",
    [AutoPostingStatus.DISABLED]: "Disabled (Manually)",
    [AutoPostingStatus.FAILED_NSFW_CHECK]: "Disabled (Failed NSFW Check)",
    [AutoPostingStatus.WEBHOOK_DELETED]: "Disabled (Webhook Deleted)",
    [AutoPostingStatus.REPEATED_FAILURES]: "Disabled (Repeated Failures)",
};
export const AutoPostingNSFW = [
    AutoPostingTypes.BULGE_YIFF,
    AutoPostingTypes.ANDROMORPH_YIFF,
    AutoPostingTypes.GAY_YIFF,
    AutoPostingTypes.GYNOMORPH_YIFF,
    AutoPostingTypes.LESBIAN_YIFF,
    AutoPostingTypes.STRAIGHT_YIFF,
];
export const AutoPostingCategories = {
    ANIMALS: [
        AutoPostingTypes.BIRB, AutoPostingTypes.BLEP, AutoPostingTypes.BUNNY, AutoPostingTypes.CAT, AutoPostingTypes.DIKDIK, AutoPostingTypes.DOG, AutoPostingTypes.DUCK, AutoPostingTypes.FOX,
        AutoPostingTypes.KOALA, AutoPostingTypes.OTTER, AutoPostingTypes.OWL, AutoPostingTypes.PANDA, AutoPostingTypes.SNEK, AutoPostingTypes.TURTLE, AutoPostingTypes.RED_PANDA, AutoPostingTypes.WOLF,
    ],
    FURRY: [AutoPostingTypes.FURSUIT, AutoPostingTypes.HOLD, AutoPostingTypes.HOWL, AutoPostingTypes.HUG, AutoPostingTypes.KISS, AutoPostingTypes.LICK],
    FURRY_NSFW: AutoPostingNSFW,
};
export const AutoPostingCategoryChoices = Object.keys(AutoPostingCategories).map(category => ({
    name: category === "FURRY_NSFW" ? "Furry NSFW" : readableConstant(category),
    value: category,
}));
export const ValidAutoPostingTimes: ReadonlyArray<number> = Config.development ? [1, 5, 10, 15, 30, 60] : [5, 10, 15, 30, 60];
export type AutoPostingTime = 1 | 5 | 10 | 15 | 30 | 60;

export const AutoPostingFailures = new WebhookFailures<AutoPostingEntry>({
    name: "AutoPostingWebhookFailures",
    title: "Auto Posting Disabled",
    total: 3,
    window: 24 * 60 * 60 * 1000,
    describe: (entry): string => `Autoposting of "${readableConstant(AutoPostingTypes[entry.type])}"`,
    disable: async (entry): Promise<AutoPostingEntry> => entry.disable(AutoPostingStatus.REPEATED_FAILURES),
});

export type AddCheck = "MAX_ENABLED" | "MAX_PER_TYPE" | "CHANNEL_ALREADY_ENABLED";

export default class AutoPostingEntry {
    static MAX_ENABLED = 30;
    static MAX_PER_TYPE = 3;
    static MAX_TOTAL = 50;
    static TABLE = "autoposting";
    channelID: string;
    createdAt: Date;
    guildID: string;
    id: string;
    status: AutoPostingStatus;
    time: AutoPostingTime;
    type: AutoPostingTypes;
    updatedAt: Date | null;
    webhook: { id: string; token: string };
    constructor(data: AutoPostingEntryData) {
        this.id = data.id;
        this.channelID = data.channel_id;
        this.createdAt = data.created_at;
        this.guildID = data.guild_id;
        this.status = data.status;
        this.time = data.time;
        this.type = data.type;
        this.updatedAt = data.updated_at;
        this.webhook = { id: data.webhook_id, token: data.webhook_token };
    }

    static async canAdd(type: AutoPostingTypes, guild: string, channel: string): Promise<AddCheck | true> {
        const enabled = await this.getAll(guild, "enabled");
        if (enabled.length >= this.MAX_ENABLED) return "MAX_ENABLED";
        const ofType = enabled.filter(entry => entry.type === type);
        if (ofType.length >= this.MAX_PER_TYPE) return "MAX_PER_TYPE";
        if (ofType.some(entry => entry.channelID === channel)) return "CHANNEL_ALREADY_ENABLED";
        return true;
    }

    static async create(data: AutoPostingEntryCreationData): Promise<AutoPostingEntry> {
        await GuildConfig.ensureExists(data.guild_id);
        return new AutoPostingEntry((await insertRow<AutoPostingEntryData>(this.TABLE, { ...data, id: crypto.randomUUID() }))!);
    }

    static async delete(id: string): Promise<boolean> {
        return deleteRow(this.TABLE, id);
    }

    static async get(id: string): Promise<AutoPostingEntry | null> {
        const row = await getRow<AutoPostingEntryData>(this.TABLE, id);
        return row ? new AutoPostingEntry(row) : null;
    }

    static async getAll(guild: string, filter?: "enabled" | "disabled"): Promise<Array<AutoPostingEntry>> {
        const status = filter === undefined ? DB`` : (filter === "enabled" ? DB`AND status = ${AutoPostingStatus.ENABLED}` : DB`AND status != ${AutoPostingStatus.ENABLED}`);
        const rows = await DB<Array<AutoPostingEntryData>>`SELECT * FROM autoposting WHERE guild_id = ${guild} ${status}`;
        return rows.map(row => new AutoPostingEntry(row));
    }

    static async getCount(guild: string, type?: AutoPostingTypes, channel?: string, includeDisabled = false): Promise<number> {
        const [{ count }] = await DB<[{ count: string }]>`SELECT COUNT(*) FROM autoposting WHERE guild_id = ${guild}
            ${type === undefined ? DB`` : DB`AND type = ${type}`}
            ${channel === undefined ? DB`` : DB`AND channel_id = ${channel}`}
            ${includeDisabled ? DB`` : DB`AND status = ${AutoPostingStatus.ENABLED}`}`;
        return Number(count);
    }

    static async getForGuild(guild: string, id: string): Promise<AutoPostingEntry | null> {
        const entry = await this.get(id);
        return entry?.guildID === guild ? entry : null;
    }

    static async getTime(time: AutoPostingTime): Promise<Array<AutoPostingEntry>> {
        const rows = await DB<Array<AutoPostingEntryData>>`SELECT * FROM autoposting WHERE time = ${time} AND status = ${AutoPostingStatus.ENABLED}`;
        return rows.map(row => new AutoPostingEntry(row));
    }

    get typeName(): string {
        return readableConstant(AutoPostingTypes[this.type]);
    }

    async canEnable(client: MaidBoye): Promise<AddCheck | "ALREADY_ENABLED" | "WEBHOOK_DELETED" | "NSFW_CHECK_FAILED" | true> {
        if (this.status === AutoPostingStatus.ENABLED) return "ALREADY_ENABLED";
        if (this.status === AutoPostingStatus.WEBHOOK_DELETED) return "WEBHOOK_DELETED";
        const addCheck = await AutoPostingEntry.canAdd(this.type, this.guildID, this.channelID);
        if (addCheck !== true) return addCheck;
        if (!await this.checkNSFW(client)) return "NSFW_CHECK_FAILED";
        return true;
    }

    async checkNSFW(client: MaidBoye, isRetry = false): Promise<boolean> {
        if (!AutoPostingNSFW.includes(this.type)) return true;
        const channel = await client.rest.channels.get<AnyTextableGuildChannelWithoutThreads>(this.channelID).catch(() => null);
        if (channel === null) {
            // the webhook may have been moved to another channel
            const moved = await this.checkWebhook(client);
            if (moved !== null) {
                await DB`UPDATE autoposting SET channel_id = ${moved} WHERE id = ${this.id}`;
                this.channelID = moved;
            }
            return isRetry ? false : this.checkNSFW(client, true);
        }
        if (!channel.nsfw) {
            await client.rest.webhooks.execute(this.webhook.id, this.webhook.token, {
                embeds: new EmbedBuilder()
                    .setTitle("AutoPosting Disabled")
                    .setTimestamp(new Date().toISOString())
                    .setAuthor("Maid Boye", Icons.bot)
                    .setDescription(`AutoPosting of "${this.typeName}" has been disabled because this channel is not NSFW.`)
                    .setColor(Colors.gold)
                    .toJSON(true),
            }).catch(() => null);
            await this.disable(AutoPostingStatus.FAILED_NSFW_CHECK);
        }
        return channel.nsfw;
    }

    async checkWebhook(client: MaidBoye): Promise<string | null> {
        try {
            const webhook = await client.rest.webhooks.get(this.webhook.id, this.webhook.token);
            return webhook.channelID;
        } catch (err) {
            await (isGone(err) ? this.disable(AutoPostingStatus.WEBHOOK_DELETED) : AutoPostingFailures.tick(client, this));
            return null;
        }
    }

    async delete(): Promise<boolean> {
        return AutoPostingEntry.delete(this.id);
    }

    async disable(status: Exclude<AutoPostingStatus, AutoPostingStatus.ENABLED>): Promise<this> {
        await DB`UPDATE autoposting SET status = ${status} WHERE id = ${this.id}`;
        this.status = status;
        return this;
    }

    async enable(): Promise<this> {
        await DB`UPDATE autoposting SET status = ${AutoPostingStatus.ENABLED} WHERE id = ${this.id}`;
        this.status = AutoPostingStatus.ENABLED;
        return this;
    }

    async execute(client: MaidBoye, options: ExecuteWebhookOptions): Promise<string | null> {
        if (this.status !== AutoPostingStatus.ENABLED) return null;
        if (!await this.checkNSFW(client)) {
            getLogger("AutoPosting").warn(`AutoPosting of "${this.typeName}" has been disabled because the NSFW check failed.`);
            return null;
        }
        try {
            return (await client.rest.webhooks.execute(this.webhook.id, this.webhook.token, { ...options, wait: true })).id;
        } catch (err) {
            const log = getLogger("AutoPostingExecution");
            log.error(`Failed to execute autoposting entry ${this.id} for guild ${this.guildID} (type: ${this.typeName})`);
            if (!isGone(err)) log.error(err);
            await AutoPostingFailures.tick(client, this, isGone(err));
            return null;
        }
    }
}
