import { hasBits, removeBits, setBit } from "../../util/Bits.ts";
import { type E621ThumbnailType, type YiffType, YiffTypes } from "../../util/Constants.ts";
import DB from "../DB.ts";
import Redis from "../Redis.ts";

import { deleteRow, getRow, insertRow, updateRow } from "./Model.ts";

export const MAX_PARTNERS = 5;

export interface UserConfigData {
    apikey: string | null;
    created_at: Date;
    id: string;
    levels: Record<string, number>;
    marriage_partners: Array<string>;
    preferences: string;
    updated_at: Date | null;
}
export type UserConfigUpdateData = Partial<Omit<UserConfigData, "id" | "created_at" | "updated_at">>;

export const PreferenceBits = {
    DISABLE_SNIPES: 1n << 0n,
    DISABLE_MARRIAGE_REQUESTS: 1n << 1n,
    EPHEMERAL: 1n << 2n,
    DEFAULT_YIFF_TYPE_GAY: 1n << 3n,
    DEFAULT_YIFF_TYPE_STRAIGHT: 1n << 4n,
    DEFAULT_YIFF_TYPE_LESBIAN: 1n << 5n,
    DEFAULT_YIFF_TYPE_GYNOMORPH: 1n << 6n,
    DEFAULT_YIFF_TYPE_ANDROMORPH: 1n << 7n,
    E621_THUMBNAIL_TYPE_NONE: 1n << 8n,
    E621_THUMBNAIL_TYPE_IMAGE: 1n << 9n,
    // read as image, gifs were turned off at the service
    E621_THUMBNAIL_TYPE_GIF: 1n << 10n,
    E621_NO_VIDEO: 1n << 11n,
    E621_NO_FLASH: 1n << 12n,
    DISABLE_VOTE_DMS: 1n << 13n,
    DASHBOARD_NSFW: 1n << 14n,
    VOTE_REMINDERS: 1n << 15n,
    DISABLE_CHAT: 1n << 16n,
};
export type PreferenceName = keyof typeof PreferenceBits;
export type ExcludedPreferences = `DEFAULT_YIFF_TYPE_${"GAY" | "STRAIGHT" | "LESBIAN" | "GYNOMORPH" | "ANDROMORPH"}` | `E621_THUMBNAIL_TYPE_${"NONE" | "IMAGE" | "GIF"}`;
// what new users start with, the column's default is 0
export const DefaultPreferencesBits = PreferenceBits.E621_NO_FLASH;

const YIFF_TYPE_BITS: Record<YiffType, bigint> = {
    gay: PreferenceBits.DEFAULT_YIFF_TYPE_GAY,
    straight: PreferenceBits.DEFAULT_YIFF_TYPE_STRAIGHT,
    lesbian: PreferenceBits.DEFAULT_YIFF_TYPE_LESBIAN,
    gynomorph: PreferenceBits.DEFAULT_YIFF_TYPE_GYNOMORPH,
    andromorph: PreferenceBits.DEFAULT_YIFF_TYPE_ANDROMORPH,
};

export interface Preferences {
    dashboardNSFW: boolean;
    defaultYiffType: YiffType;
    disableChat: boolean;
    disableMarriageRequests: boolean;
    disableSnipes: boolean;
    disableVoteDMs: boolean;
    e621NoFlash: boolean;
    e621NoVideo: boolean;
    e621ThumbnailType: E621ThumbnailType;
    ephemeral: boolean;
    voteReminders: boolean;
}

export function parsePreferences(value: bigint): Preferences {
    const defaultYiffType = YiffTypes.find(type => hasBits(value, YIFF_TYPE_BITS[type])) ?? YiffTypes[0];
    return {
        disableSnipes: hasBits(value, PreferenceBits.DISABLE_SNIPES),
        disableMarriageRequests: hasBits(value, PreferenceBits.DISABLE_MARRIAGE_REQUESTS),
        disableVoteDMs: hasBits(value, PreferenceBits.DISABLE_VOTE_DMS),
        dashboardNSFW: hasBits(value, PreferenceBits.DASHBOARD_NSFW),
        voteReminders: hasBits(value, PreferenceBits.VOTE_REMINDERS),
        disableChat: hasBits(value, PreferenceBits.DISABLE_CHAT),
        ephemeral: hasBits(value, PreferenceBits.EPHEMERAL),
        defaultYiffType,
        e621ThumbnailType: !hasBits(value, PreferenceBits.E621_THUMBNAIL_TYPE_NONE) && (hasBits(value, PreferenceBits.E621_THUMBNAIL_TYPE_IMAGE) || hasBits(value, PreferenceBits.E621_THUMBNAIL_TYPE_GIF)) ? "image" : "none",
        e621NoVideo: hasBits(value, PreferenceBits.E621_NO_VIDEO),
        e621NoFlash: hasBits(value, PreferenceBits.E621_NO_FLASH),
    };
}

export default class UserConfig {
    static TABLE = "users";
    private _data!: UserConfigData;
    private _preferences!: bigint;
    // the sha256 of it, see getByIDAndAPIKey
    apikey!: string | null;
    createdAt!: Date;
    id: string;
    levels!: Record<string, number>;
    marriagePartners!: Array<string>;
    preferences!: Preferences;
    updatedAt!: Date | null;
    constructor(data: UserConfigData) {
        this.id = data.id;
        this.load(data);
    }

    static async addXP(user: string, guild: string, multiplier = 1): Promise<number> {
        await this.createIfNotExists(user);
        const amount = (Math.floor(Math.random() * 10) + 5) * multiplier;
        // in one query, so gains at the same time don't overwrite each other
        const [{ xp }] = await DB<[{ xp: number }]>`UPDATE users SET levels = jsonb_set(levels, ARRAY[${guild}::TEXT], to_jsonb(COALESCE((levels->>${guild}::TEXT)::INT, 0) + ${amount}::INT)),
            updated_at = CURRENT_TIMESTAMP(3) WHERE id = ${user} RETURNING (levels->>${guild}::TEXT)::INT AS xp`;
        await Redis.set(`leveling:${user}:${guild}`, String(xp));
        return xp;
    }

    static async create(id: string): Promise<UserConfig> {
        const row = await insertRow<UserConfigData>(this.TABLE, { id, preferences: String(DefaultPreferencesBits) }, true) ?? await getRow<UserConfigData>(this.TABLE, id);
        if (row === null) throw new Error(`failed to create user config ${id}`);
        return new UserConfig(row);
    }

    static async createIfNotExists(id: string): Promise<boolean> {
        return await insertRow(this.TABLE, { id, preferences: String(DefaultPreferencesBits) }, true) !== null;
    }

    static async delete(id: string): Promise<boolean> {
        return deleteRow(this.TABLE, id);
    }

    static async divorce(user: string, partner: string): Promise<boolean> {
        const rows = await DB<Array<{ id: string }>>`UPDATE users SET marriage_partners = array_remove(marriage_partners, CASE WHEN id = ${user} THEN ${partner}::TEXT ELSE ${user}::TEXT END),
            updated_at = CURRENT_TIMESTAMP(3) WHERE id IN (${user}, ${partner}) AND (CASE WHEN id = ${user} THEN ${partner}::TEXT ELSE ${user}::TEXT END) = ANY(marriage_partners) RETURNING id`;
        return rows.some(row => row.id === user);
    }

    static async exists(id: string): Promise<boolean> {
        const [row] = await DB<Array<{ id: string }>>`SELECT id FROM users WHERE id = ${id}`;
        return row !== undefined;
    }

    static async get(id: string, createIfNotExists: false): Promise<UserConfig | null>;
    static async get(id: string, createIfNotExists?: true): Promise<UserConfig>;
    static async get(id: string, createIfNotExists = true): Promise<UserConfig | null> {
        const row = await getRow<UserConfigData>(this.TABLE, id);
        if (row) return new UserConfig(row);
        return createIfNotExists ? this.create(id) : null;
    }

    static async getByIDAndAPIKey(id: string, apikey: string): Promise<UserConfig | null> {
        const hash = new Bun.CryptoHasher("sha256").update(apikey).digest("hex");
        const [row] = await DB<Array<UserConfigData>>`SELECT * FROM users WHERE id = ${id} AND apikey = ${hash}`;
        return row ? new UserConfig(row) : null;
    }

    static async getEphemeral(id: string): Promise<boolean> {
        const [row] = await DB<Array<{ preferences: string }>>`SELECT preferences FROM users WHERE id = ${id}`;
        return row ? hasBits(BigInt(row.preferences), PreferenceBits.EPHEMERAL) : false;
    }

    static async getXP(user: string): Promise<Record<string, number>>;
    static async getXP(user: string, guild: string): Promise<number>;
    static async getXP(user: string, guild?: string): Promise<Record<string, number> | number> {
        const [row] = await DB<Array<{ levels: Record<string, number> }>>`SELECT levels FROM users WHERE id = ${user}`;
        const levels = row?.levels ?? {};
        return guild === undefined ? levels : levels[guild] ?? 0;
    }

    static async marry(user: string, partner: string): Promise<"married" | "already" | "limit"> {
        await Promise.all([this.createIfNotExists(user), this.createIfNotExists(partner)]);
        return DB.begin(async () => {
            // locked in id order, so two at once can't deadlock
            const rows = await DB<Array<{ id: string; marriage_partners: Array<string> }>>`SELECT id, marriage_partners FROM users WHERE id IN (${user}, ${partner}) ORDER BY id FOR UPDATE`;
            if (rows.find(row => row.id === user)?.marriage_partners.includes(partner)) return "already";
            if (rows.some(row => row.marriage_partners.length >= MAX_PARTNERS)) return "limit";
            await DB`UPDATE users SET marriage_partners = array_append(marriage_partners, CASE WHEN id = ${user} THEN ${partner}::TEXT ELSE ${user}::TEXT END),
                updated_at = CURRENT_TIMESTAMP(3) WHERE id IN (${user}, ${partner})`;
            return "married" as const;
        });
    }

    private load(data: UserConfigData): this {
        this._data = data;
        this._preferences = BigInt(data.preferences);
        this.apikey = data.apikey;
        this.createdAt = data.created_at;
        this.levels = data.levels;
        this.marriagePartners = data.marriage_partners;
        this.preferences = parsePreferences(this._preferences);
        this.updatedAt = data.updated_at;
        return this;
    }

    async addXP(guild: string): Promise<number> {
        return UserConfig.addXP(this.id, guild);
    }

    async delete(): Promise<boolean> {
        return UserConfig.delete(this.id);
    }

    async edit(data: UserConfigUpdateData): Promise<boolean> {
        const row = await updateRow<UserConfigData>(UserConfig.TABLE, this.id, data);
        if (row !== null) this.load(row);
        return row !== null;
    }

    async getXP(): Promise<Record<string, number>> {
        return UserConfig.getXP(this.id);
    }

    async setDefaultYiffType(type: YiffType): Promise<boolean> {
        const cleared = removeBits(this._preferences, ...Object.values(YIFF_TYPE_BITS));
        return this.edit({ preferences: String(cleared | YIFF_TYPE_BITS[type]) });
    }

    async setE621ThumbnailType(type: E621ThumbnailType): Promise<boolean> {
        const cleared = removeBits(this._preferences, PreferenceBits.E621_THUMBNAIL_TYPE_NONE, PreferenceBits.E621_THUMBNAIL_TYPE_IMAGE, PreferenceBits.E621_THUMBNAIL_TYPE_GIF);
        return this.edit({ preferences: String(cleared | PreferenceBits[type === "image" ? "E621_THUMBNAIL_TYPE_IMAGE" : "E621_THUMBNAIL_TYPE_NONE"]) });
    }

    async setPreference(type: Exclude<PreferenceName, ExcludedPreferences>, value: boolean): Promise<boolean> {
        return this.edit({ preferences: String(setBit(this._preferences, PreferenceBits[type], value)) });
    }
}
