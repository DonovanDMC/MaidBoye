import GuildConfig from "./GuildConfig.ts";
import { deleteRow, getRow, insertRow, updateRow } from "./Model.ts";

import type MaidBoye from "../../Client.ts";
import type { Guild, User } from "oceanic.js";

export interface TimedData {
    created_at: Date;
    expires_at: Date;
    guild_id: string;
    id: string;
    renewed_at: Date | null;
    time: number;
    type: TimedType;
    updated_at: Date | null;
    user_id: string;
}
export type TimedCreationData = Pick<TimedData, "id" | "type" | "guild_id" | "user_id" | "time" | "expires_at"> & Partial<Pick<TimedData, "renewed_at">>;
export type TimedUpdateData = Partial<Omit<TimedData, "id" | "created_at" | "updated_at">>;

export enum TimedType {
    BAN = 0,
    MUTE = 1,
}

export default class Timed {
    static TABLE = "timed";
    createdAt!: Date;
    expiresAt!: Date;
    guildID!: string;
    id: string;
    renewedAt!: Date | null;
    time!: number;
    type!: TimedType;
    updatedAt!: Date | null;
    userID!: string;
    constructor(data: TimedData) {
        this.id = data.id;
        this.load(data);
    }

    static async create(data: TimedCreationData): Promise<Timed> {
        await GuildConfig.ensureExists(data.guild_id);
        return new Timed((await insertRow<TimedData>(this.TABLE, data))!);
    }

    static async delete(id: string): Promise<boolean> {
        return deleteRow(this.TABLE, id);
    }

    static async get(id: string): Promise<Timed | null> {
        const row = await getRow<TimedData>(this.TABLE, id);
        return row ? new Timed(row) : null;
    }

    private load(data: TimedData): this {
        this.createdAt = data.created_at;
        this.expiresAt = data.expires_at;
        this.guildID = data.guild_id;
        this.renewedAt = data.renewed_at;
        this.time = data.time;
        this.type = data.type;
        this.updatedAt = data.updated_at;
        this.userID = data.user_id;
        return this;
    }

    async delete(): Promise<boolean> {
        return Timed.delete(this.id);
    }

    async edit(data: TimedUpdateData): Promise<boolean> {
        const row = await updateRow<TimedData>(Timed.TABLE, this.id, data);
        if (row !== null) this.load(row);
        return row !== null;
    }

    getGuild(client: MaidBoye): Guild | undefined {
        return client.guilds.get(this.guildID);
    }

    async getUser(client: MaidBoye): Promise<User | null> {
        return client.getUser(this.userID);
    }
}
