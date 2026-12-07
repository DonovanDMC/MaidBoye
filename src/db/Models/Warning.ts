import { debug } from "../../util/Logger.ts";
import DB from "../DB.ts";

import GuildConfig from "./GuildConfig.ts";
import { deleteRow, getRow, insertRow, type Order, order } from "./Model.ts";

import type MaidBoye from "../../Client.ts";
import type { Guild, User } from "oceanic.js";

export interface WarningData {
    blame_id: string;
    created_at: Date;
    guild_id: string;
    id: string;
    reason: string;
    updated_at: Date | null;
    user_id: string;
    warning_id: number;
}
export type WarningCreationData = Pick<WarningData, "id" | "guild_id" | "user_id" | "blame_id" | "warning_id" | "reason">;

// how long a warning has to get its modlog entry before it's treated as left over
const NEW_WARNING = 5 * 60_000;

// held until the transaction ends, taking it again in the same one is fine
async function lockUser(guild: string, user: string): Promise<void> {
    await DB`SELECT pg_advisory_xact_lock(hashtextextended(${`warnings:${guild}:${user}`}, 0))`;
}

export default class Warning {
    static TABLE = "warnings";
    blameID: string;
    createdAt: Date;
    guildID: string;
    id: string;
    reason: string;
    updatedAt: Date | null;
    userID: string;
    warningID: number;
    constructor(data: WarningData) {
        this.id = data.id;
        this.blameID = data.blame_id;
        this.createdAt = data.created_at;
        this.guildID = data.guild_id;
        this.reason = data.reason;
        this.updatedAt = data.updated_at;
        this.userID = data.user_id;
        this.warningID = data.warning_id;
    }

    static async create(data: WarningCreationData): Promise<Warning> {
        await GuildConfig.ensureExists(data.guild_id);
        return new Warning((await insertRow<WarningData>(this.TABLE, data))!);
    }

    static async createNext(data: Omit<WarningCreationData, "warning_id">): Promise<Warning> {
        await GuildConfig.ensureExists(data.guild_id);
        return DB.begin(async () => {
            await lockUser(data.guild_id, data.user_id);
            const [, next] = await this.fixOrdering(data.guild_id, data.user_id);
            return new Warning((await insertRow<WarningData>(this.TABLE, { ...data, warning_id: next }))!);
        });
    }

    static async delete(id: string): Promise<boolean> {
        return deleteRow(this.TABLE, id);
    }

    static async fixOrdering(guild: string, user: string): Promise<[changes: number, nextID: number]> {
        return DB.begin(async () => {
            await lockUser(guild, user);
            // ones whose case was deleted keep their row since the case still points at it, so they go below 0 out of the way
            const hidden = await DB<Array<{ id: string }>>`SELECT w.id FROM warnings w JOIN modlog m ON m.warning_id = w.id WHERE w.guild_id = ${guild} AND w.user_id = ${user} AND m.deleted AND w.warning_id > 0`;
            for (const { id } of hidden) {
                await DB`UPDATE warnings SET warning_id = (SELECT LEAST(MIN(warning_id), 0) - 1 FROM warnings WHERE guild_id = ${guild} AND user_id = ${user}) WHERE id = ${id}`;
            }
            const warnings = await this.getForUser(guild, user);
            let changes = 0;
            for (const [index, warning] of warnings.entries()) {
                if (warning.warningID === index + 1) continue;
                changes++;
                // lower numbers are always free by the time we get to one
                await DB`UPDATE warnings SET warning_id = ${index + 1} WHERE id = ${warning.id}`;
                debug("warnings:reorder", `Moved warning #${warning.warningID} to #${index + 1} for user ${user} (wid: ${warning.id})`);
                warning.warningID = index + 1;
            }
            return [changes, warnings.length + 1] as [number, number];
        });
    }

    static async get(id: string): Promise<Warning | null> {
        const row = await getRow<WarningData>(this.TABLE, id);
        return row ? new Warning(row) : null;
    }

    static async getForUser(guild: string, user: string, direction: Order = "ASC"): Promise<Array<Warning>> {
        const rows = await DB<Array<WarningData>>`SELECT * FROM warnings WHERE guild_id = ${guild} AND user_id = ${user} ORDER BY warning_id ${order(direction)}`;
        const warnings: Array<Warning> = [];
        for (const row of rows) {
            const warning = new Warning(row);
            if (await warning.check()) warnings.push(warning);
        }
        return warnings;
    }

    static async getNextID(guild: string, user: string): Promise<number> {
        return (await this.fixOrdering(guild, user))[1];
    }

    async check(): Promise<boolean> {
        const [log] = await DB<Array<{ deleted: boolean }>>`SELECT deleted FROM modlog WHERE warning_id = ${this.id}`;
        // /warn makes the modlog entry after dming them, so new ones are left alone
        if (log === undefined && Date.now() - this.createdAt.getTime() < NEW_WARNING) return true;
        if (log === undefined) {
            await this.delete();
            return false;
        }
        return !log.deleted;
    }

    async delete(): Promise<boolean> {
        return Warning.delete(this.id);
    }

    async getBlame(client: MaidBoye): Promise<User | null> {
        return client.getUser(this.blameID);
    }

    getGuild(client: MaidBoye): Guild | undefined {
        return client.guilds.get(this.guildID);
    }

    async getUser(client: MaidBoye): Promise<User | null> {
        return client.getUser(this.userID);
    }
}
