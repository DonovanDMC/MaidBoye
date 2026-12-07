import { readableConstant } from "../../util/Strings.ts";
import DB from "../DB.ts";

import GuildConfig from "./GuildConfig.ts";
import { deleteRow, getRow, insertRow, type Order, order, updateRow } from "./Model.ts";
import Strike from "./Strike.ts";
import Timed from "./Timed.ts";
import Warning from "./Warning.ts";

import type MaidBoye from "../../Client.ts";
import type { AnyTextableGuildChannel, Guild, Member, Message, User } from "oceanic.js";

export interface ModLogData {
    amount: number | null;
    blame_id: string | null;
    case_id: number;
    channel_id: string | null;
    created_at: Date;
    delete_seconds: number | null;
    deleted: boolean;
    guild_id: string;
    id: string;
    message_id: string | null;
    reason: string | null;
    reason_hidden: boolean;
    strike_id: string | null;
    target_id: string | null;
    timed_id: string | null;
    type: ModLogType;
    updated_at: Date | null;
    updated_by: string | null;
    warning_id: string | null;
}
export type ModLogCreationData = Pick<ModLogData, "case_id" | "guild_id" | "reason" | "type"> & Partial<Omit<ModLogData, "id" | "case_id" | "guild_id" | "reason" | "type" | "created_at" | "updated_at">>;
export type ModLogUpdateData = Partial<Omit<ModLogData, "id" | "created_at" | "updated_at">>;

export enum ModLogType {
    BAN = 0,
    UNBAN = 1,
    SOFTBAN = 2,
    MUTE = 3,
    UNMUTE = 4,
    KICK = 5,
    LOCK = 6,
    UNLOCK = 7,
    LOCKDOWN = 8,
    UNLOCKDOWN = 9,
    WARNING = 10,
    DELETE_WARNING = 11,
    CLEAR_WARNINGS = 12,
    STRIKE = 13,
}

const CHANNEL_TARGETS = new Set([ModLogType.LOCK, ModLogType.UNLOCK]);
const USER_TARGETS = new Set([
    ModLogType.BAN, ModLogType.UNBAN, ModLogType.SOFTBAN, ModLogType.MUTE, ModLogType.UNMUTE, ModLogType.KICK,
    ModLogType.WARNING, ModLogType.DELETE_WARNING, ModLogType.CLEAR_WARNINGS, ModLogType.STRIKE,
]);

export default class ModLog {
    static TABLE = "modlog";
    amount!: number | null;
    blameID!: string | null;
    caseID!: number;
    channelID!: string | null;
    createdAt!: Date;
    deleted!: boolean;
    deleteSeconds!: number | null;
    guildID!: string;
    id: string;
    messageID!: string | null;
    reason!: string | null;
    reasonHidden!: boolean;
    strikeID!: string | null;
    targetID!: string | null;
    timedID!: string | null;
    type!: ModLogType;
    updatedAt!: Date | null;
    updatedBy!: string | null;
    warningID!: string | null;
    constructor(data: ModLogData) {
        this.id = data.id;
        this.load(data);
    }

    static async create(data: ModLogCreationData): Promise<ModLog> {
        await GuildConfig.ensureExists(data.guild_id);
        return new ModLog((await insertRow<ModLogData>(this.TABLE, data))!);
    }

    static async createNext(data: Omit<ModLogCreationData, "case_id">): Promise<ModLog> {
        await GuildConfig.ensureExists(data.guild_id);
        return DB.begin(async () => {
            await DB`SELECT pg_advisory_xact_lock(hashtextextended(${`modlog:${data.guild_id}`}, 0))`;
            const [row] = await DB<Array<{ next: number }>>`SELECT COALESCE(MAX(case_id), 0) + 1 AS next FROM modlog WHERE guild_id = ${data.guild_id}`;
            return new ModLog((await insertRow<ModLogData>(this.TABLE, { ...data, case_id: row!.next }))!);
        });
    }

    static async delete(id: string): Promise<boolean> {
        return deleteRow(this.TABLE, id);
    }

    static async get(id: string): Promise<ModLog | null> {
        const row = await getRow<ModLogData>(this.TABLE, id);
        return row ? new ModLog(row) : null;
    }

    static async getCase(guild: string, caseID: number): Promise<ModLog | null> {
        const [row] = await DB<Array<ModLogData>>`SELECT * FROM modlog WHERE guild_id = ${guild} AND case_id = ${caseID}`;
        return row ? new ModLog(row) : null;
    }

    static async getCaseIDs(guild: string, direction: Order = "ASC", withDeleted = false): Promise<Array<number>> {
        const rows = await DB<Array<{ case_id: number }>>`SELECT case_id FROM modlog WHERE guild_id = ${guild} ${withDeleted ? DB`` : DB`AND deleted = FALSE`} ORDER BY case_id ${order(direction)}`;
        return rows.map(row => row.case_id);
    }

    static async getForGuild(guild: string, direction: Order = "ASC", withDeleted = false): Promise<Array<ModLog>> {
        const rows = await DB<Array<ModLogData>>`SELECT * FROM modlog WHERE guild_id = ${guild} ${withDeleted ? DB`` : DB`AND deleted = FALSE`} ORDER BY case_id ${order(direction)}`;
        return rows.map(row => new ModLog(row));
    }

    static async getForUser(guild: string, user: string, direction: Order = "ASC", withDeleted = false): Promise<Array<ModLog>> {
        const rows = await DB<Array<ModLogData>>`SELECT * FROM modlog WHERE guild_id = ${guild} AND target_id = ${user} ${withDeleted ? DB`` : DB`AND deleted = FALSE`} ORDER BY case_id ${order(direction)}`;
        return rows.map(row => new ModLog(row));
    }

    static async getFromMessage(guild: string, message: string): Promise<ModLog | null> {
        const [row] = await DB<Array<ModLogData>>`SELECT * FROM modlog WHERE guild_id = ${guild} AND message_id = ${message}`;
        return row ? new ModLog(row) : null;
    }

    static async getNextID(guild: string): Promise<number> {
        const [row] = await DB<Array<{ case_id: number }>>`SELECT case_id FROM modlog WHERE guild_id = ${guild} ORDER BY case_id DESC LIMIT 1`;
        return (row?.case_id ?? 0) + 1;
    }

    static async getWarningsForUser(guild: string, user: string, direction: Order = "ASC"): Promise<{ logs: Array<ModLog>; warnings: Array<Warning> }> {
        const rows = await DB<Array<ModLogData>>`SELECT * FROM modlog WHERE guild_id = ${guild} AND target_id = ${user} AND type = ${ModLogType.WARNING} AND deleted = FALSE ORDER BY case_id ${order(direction)}`;
        const logs: Array<ModLog> = [], warnings: Array<Warning> = [];
        for (const row of rows) {
            const log = new ModLog(row);
            const warning = await log.getWarning();
            if (warning === null || !await warning.check()) continue;
            logs.push(log);
            warnings.push(warning);
        }
        return { logs, warnings };
    }

    get typeName(): string {
        return readableConstant(ModLogType[this.type]);
    }

    private load(data: ModLogData): this {
        this.amount = data.amount;
        this.blameID = data.blame_id;
        this.caseID = data.case_id;
        this.channelID = data.channel_id;
        this.createdAt = data.created_at;
        this.deleteSeconds = data.delete_seconds;
        this.deleted = data.deleted;
        this.guildID = data.guild_id;
        this.messageID = data.message_id;
        this.reason = data.reason;
        this.reasonHidden = data.reason_hidden;
        this.strikeID = data.strike_id;
        this.targetID = data.target_id;
        this.timedID = data.timed_id;
        this.type = data.type;
        this.updatedAt = data.updated_at;
        this.updatedBy = data.updated_by;
        this.warningID = data.warning_id;
        return this;
    }

    async delete(): Promise<boolean> {
        return ModLog.delete(this.id);
    }

    async edit(data: ModLogUpdateData): Promise<boolean> {
        const row = await updateRow<ModLogData>(ModLog.TABLE, this.id, data);
        if (row !== null) this.load(row);
        return row !== null;
    }

    async getBlame(client: MaidBoye): Promise<User | null> {
        return this.blameID === null ? null : client.getUser(this.blameID);
    }

    getGuild(client: MaidBoye): Guild | undefined {
        return client.guilds.get(this.guildID);
    }

    async getMessage(client: MaidBoye): Promise<Message | null> {
        if (this.channelID === null || this.messageID === null) return null;
        return client.rest.channels.getMessage(this.channelID, this.messageID);
    }

    async getStrike(): Promise<Strike | null> {
        return this.strikeID === null ? null : Strike.get(this.strikeID);
    }

    async getTarget(client: MaidBoye): Promise<User | AnyTextableGuildChannel | null> {
        if (this.targetID === null) return null;
        if (USER_TARGETS.has(this.type)) return client.getUser(this.targetID);
        if (CHANNEL_TARGETS.has(this.type)) return client.getChannel<AnyTextableGuildChannel>(this.targetID) ?? null;
        process.emitWarning(`unhandled getTarget type ${this.type} for ModLog entry ${this.id}`);
        return null;
    }

    async getTimed(): Promise<Timed | null> {
        return this.timedID === null ? null : Timed.get(this.timedID);
    }

    async getUpdater(client: MaidBoye): Promise<User | null> {
        return this.updatedBy === null ? null : client.getUser(this.updatedBy);
    }

    async getWarning(): Promise<Warning | null> {
        return this.warningID === null ? null : Warning.get(this.warningID);
    }

    shouldShowReason(): boolean {
        return !this.reasonHidden;
    }

    shouldShowReasonFor(member: Member): boolean {
        return !this.reasonHidden || member.permissions.has("MANAGE_GUILD");
    }
}
