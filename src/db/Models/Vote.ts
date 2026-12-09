import { randomUUID } from "node:crypto";

import DB from "../DB.ts";

export type VoteList = "topgg" | "discordbotlist" | "discordlist" | "discoverfluxpointdev";

export interface VoteData {
    created_at: Date;
    expires_at: Date;
    external_id: string | null;
    id: string;
    list: VoteList;
    user_id: string;
    weight: number;
}

export interface VoteCreationData { expiresAt: Date; externalID?: string | null; list: VoteList; user: string; weight?: number }

// lists without their own vote ids retry with the same vote, anything this close to the last one is that
const RETRY_WINDOW = "10 minutes";

export default class Vote {
    static TABLE = "votes";
    createdAt: Date;
    expiresAt: Date;
    externalID: string | null;
    id: string;
    list: VoteList;
    userID: string;
    weight: number;
    constructor(data: VoteData) {
        this.id = data.id;
        this.userID = data.user_id;
        this.list = data.list;
        this.weight = data.weight;
        this.externalID = data.external_id;
        this.createdAt = data.created_at;
        this.expiresAt = data.expires_at;
    }

    static async create({ expiresAt, externalID = null, list, user, weight = 1 }: VoteCreationData): Promise<Vote | null> {
        return DB.begin(async () => {
            await DB`SELECT pg_advisory_xact_lock(hashtextextended(${`votes:${list}:${user}`}, 0))`;
            const [repeat] = await DB<Array<{ id: string }>>`SELECT id FROM votes WHERE list = ${list} AND (
                external_id = ${externalID} OR (${externalID}::TEXT IS NULL AND user_id = ${user} AND created_at > CURRENT_TIMESTAMP(3) - ${RETRY_WINDOW}::INTERVAL)
            ) LIMIT 1`;
            if (repeat) return null;
            const [row] = await DB<Array<VoteData>>`INSERT INTO votes ${DB({ id: randomUUID(), user_id: user, list, weight, external_id: externalID, expires_at: expiresAt })} RETURNING *`;
            return new Vote(row!);
        });
    }

    static async deleteForUser(user: string): Promise<number> {
        return (await DB`DELETE FROM votes WHERE user_id = ${user}` as { count: number }).count;
    }

    static async getCount(user: string): Promise<number> {
        const [{ count }] = await DB<[{ count: number }]>`SELECT COUNT(*)::INT AS count FROM votes WHERE user_id = ${user}`;
        return count;
    }

    static async getLatest(user: string): Promise<Partial<Record<VoteList, Vote>>> {
        const rows = await DB<Array<VoteData>>`SELECT DISTINCT ON (list) * FROM votes WHERE user_id = ${user} ORDER BY list, created_at DESC`;
        return Object.fromEntries(rows.map(row => [row.list, new Vote(row)]));
    }

    static async getLeaderboard(page: number, perPage: number, since: Date | null = null): Promise<{ total: number; values: Array<{ user: string; votes: number }> }> {
        const after = since ?? new Date(0);
        const [values, [{ total }]] = await Promise.all([
            DB<Array<{ user: string; votes: number }>>`SELECT user_id AS user, COUNT(*)::INT AS votes FROM votes WHERE created_at >= ${after}
                GROUP BY user_id ORDER BY votes DESC, MAX(created_at) ASC LIMIT ${perPage} OFFSET ${(page - 1) * perPage}`,
            DB<[{ total: number }]>`SELECT COUNT(DISTINCT user_id)::INT AS total FROM votes WHERE created_at >= ${after}`,
        ]);
        return { total, values };
    }

    /** If they have a vote that hasn't run out yet */
    static async isActive(user: string): Promise<boolean> {
        const [{ active }] = await DB<[{ active: boolean }]>`SELECT EXISTS (SELECT 1 FROM votes WHERE user_id = ${user} AND expires_at > CURRENT_TIMESTAMP(3)) AS active`;
        return active;
    }
}
