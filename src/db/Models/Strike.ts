import { readableConstant } from "../../util/Strings.ts";
import DB from "../DB.ts";

import GuildConfig from "./GuildConfig.ts";
import { deleteRow, getRow, insertRow, type Order, order } from "./Model.ts";

import type MaidBoye from "../../Client.ts";
import type { Guild, User } from "oceanic.js";

export interface StrikeData {
    amount: number;
    blame_id: string | null;
    created_at: Date;
    guild_id: string;
    id: string;
    type: StrikeType;
    updated_at: Date | null;
    user_id: string;
}
export type StrikeCreationData = Pick<StrikeData, "id" | "guild_id" | "user_id" | "blame_id" | "type"> & Partial<Pick<StrikeData, "amount">>;

export enum StrikeType {
    STRIKE = 0,
    BAN = 1,
    SOFTBAN = 2,
    MUTE = 3,
    KICK = 4,
    WARNING = 5,
}

export default class Strike {
    static TABLE = "strikes";
    amount: number;
    blameID: string | null;
    createdAt: Date;
    guildID: string;
    id: string;
    type: StrikeType;
    updatedAt: Date | null;
    userID: string;
    constructor(data: StrikeData) {
        this.id = data.id;
        this.amount = data.amount;
        this.blameID = data.blame_id;
        this.createdAt = data.created_at;
        this.guildID = data.guild_id;
        this.type = data.type;
        this.updatedAt = data.updated_at;
        this.userID = data.user_id;
    }

    static async create(data: StrikeCreationData): Promise<Strike> {
        await GuildConfig.ensureExists(data.guild_id);
        return new Strike((await insertRow<StrikeData>(this.TABLE, data))!);
    }

    static async delete(id: string): Promise<boolean> {
        return deleteRow(this.TABLE, id);
    }

    static async get(id: string): Promise<Strike | null> {
        const row = await getRow<StrikeData>(this.TABLE, id);
        return row ? new Strike(row) : null;
    }

    static async getCountForUser(guild: string, user: string): Promise<number> {
        const [{ count }] = await DB<[{ count: string }]>`SELECT COUNT(*) FROM strikes WHERE guild_id = ${guild} AND user_id = ${user}`;
        return Number(count);
    }

    static async getForUser(guild: string, user: string, direction: Order = "ASC"): Promise<Array<Strike>> {
        const rows = await DB<Array<StrikeData>>`SELECT * FROM strikes WHERE guild_id = ${guild} AND user_id = ${user} ORDER BY created_at ${order(direction)}`;
        return rows.map(row => new Strike(row));
    }

    get typeName(): string {
        return readableConstant(StrikeType[this.type]);
    }

    async delete(): Promise<boolean> {
        return Strike.delete(this.id);
    }

    async getBlame(client: MaidBoye): Promise<User | null> {
        return this.blameID === null ? null : client.getUser(this.blameID);
    }

    getGuild(client: MaidBoye): Guild | undefined {
        return client.guilds.get(this.guildID);
    }

    async getUser(client: MaidBoye): Promise<User | null> {
        return client.getUser(this.userID);
    }
}
