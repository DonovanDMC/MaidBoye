import { t } from "../../i18n/index.ts";
import { getFlags, hasBits, setBit } from "../../util/Bits.ts";
import { ucwords } from "../../util/Strings.ts";
import DB from "../DB.ts";

import { deleteRow, getRow, insertRow, updateRow } from "./Model.ts";

export const MAX_TAGS = 50;

export interface Tag {
    content: string;
    createdAt: number;
    createdBy: string;
    modifiedAt: number | null;
    modifiedBy: string | null;
    previousContent: string | null;
}

export interface GuildConfigData {
    created_at: Date;
    currency_emoji: string | null;
    currency_name: string | null;
    id: string;
    left_at: Date | null;
    leveling_roles: string;
    modlog_webhook_channel_id: string | null;
    modlog_webhook_id: string | null;
    modlog_webhook_token: string | null;
    selfroles: Array<string>;
    settings: string;
    tags: Record<string, Tag>;
    updated_at: Date | null;
    welcome_join_message: string;
    welcome_leave_message: string;
    welcome_modifiers: number;
    welcome_webhook_channel_id: string | null;
    welcome_webhook_id: string | null;
    welcome_webhook_token: string | null;
}
export type GuildConfigUpdateData = Partial<Omit<GuildConfigData, "id" | "created_at" | "updated_at">>;

export const SettingsBits = {
    COMMAND_IMAGES: 1n << 0n,
    SNIPE_DISABLED: 1n << 1n,
    ANNOUNCE_LEVEL_UP: 1n << 2n,
    AUTO_SOURCING: 1n << 3n,
    MODLOG_ENABLED: 1n << 4n,
    MODLOG_CASE_DELETING_ENABLED: 1n << 5n,
    MODLOG_CASE_EDITING_ENABLED: 1n << 6n,
    MODLOG_MODIFY_OTHERS_CASES_ENABLED: 1n << 7n,
    MODLOG_WEBHOOK_MANAGED: 1n << 8n,
    DM_BLAME: 1n << 9n,
    WELCOME_ENABLED: 1n << 10n,
    WELCOME_WEBHOOK_MANAGED: 1n << 11n,
};
export type SettingName = keyof typeof SettingsBits;
export type ExcludedSettings = "MODLOG_ENABLED" | "MODLOG_CASE_DELETING_ENABLED" | "MODLOG_CASE_EDITING_ENABLED" | "MODLOG_MODIFY_OTHERS_CASES_ENABLED" | "MODLOG_WEBHOOK_MANAGED" | "WELCOME_WEBHOOK_MANAGED";

export function parseSettings(value: bigint): {
    announceLevelUp: boolean; autoSourcing: boolean; commandImages: boolean; dmBlame: boolean; modlogCaseDeletingEnabled: boolean; modlogCaseEditingEnabled: boolean;
    modlogEnabled: boolean; modlogModifyOthersCasesEnabled: boolean; modlogWebhookManaged: boolean; snipeDisabled: boolean; welcomeEnabled: boolean; welcomeWebhookManaged: boolean;
} {
    return {
        commandImages: hasBits(value, SettingsBits.COMMAND_IMAGES),
        snipeDisabled: hasBits(value, SettingsBits.SNIPE_DISABLED),
        announceLevelUp: hasBits(value, SettingsBits.ANNOUNCE_LEVEL_UP),
        autoSourcing: hasBits(value, SettingsBits.AUTO_SOURCING),
        modlogEnabled: hasBits(value, SettingsBits.MODLOG_ENABLED),
        modlogCaseDeletingEnabled: hasBits(value, SettingsBits.MODLOG_CASE_DELETING_ENABLED),
        modlogCaseEditingEnabled: hasBits(value, SettingsBits.MODLOG_CASE_EDITING_ENABLED),
        modlogModifyOthersCasesEnabled: hasBits(value, SettingsBits.MODLOG_MODIFY_OTHERS_CASES_ENABLED),
        modlogWebhookManaged: hasBits(value, SettingsBits.MODLOG_WEBHOOK_MANAGED),
        dmBlame: hasBits(value, SettingsBits.DM_BLAME),
        welcomeEnabled: hasBits(value, SettingsBits.WELCOME_ENABLED),
        welcomeWebhookManaged: hasBits(value, SettingsBits.WELCOME_WEBHOOK_MANAGED),
    };
}

export enum GuildWelcomeModifiers {
    JOIN_ENABLED = 1,
    LEAVE_ENABLED = 2,
    DISABLE_USER_MENTIONS = 4,
    DISABLE_ROLE_MENTIONS = 8,
    DISABLE_EVERYONE_MENTIONS = 16,
    SUPPRESS_EMBEDS = 32,
    WAIT_FOR_PASSING_MEMBER_GATE = 64,
    SUPPRESS_NOTIFICATIONS = 128,
    IGNORE_BOTS = 256,
}
export type GuildWelcomeModifierName = keyof typeof GuildWelcomeModifiers;
export const GuildWelcomeModifierKeys = Object.keys(GuildWelcomeModifiers).filter(key => Number.isNaN(Number(key))) as Array<GuildWelcomeModifierName>;
export const GuildWelcomeModifiersChoices = GuildWelcomeModifierKeys.map(key => ({ name: ucwords(key.replaceAll("_", " ")), value: key }));

export const ModlogSettingKeys = ["MODLOG_CASE_DELETING_ENABLED", "MODLOG_CASE_EDITING_ENABLED", "MODLOG_MODIFY_OTHERS_CASES_ENABLED"] as const;
export const ModlogSettingNames: Record<typeof ModlogSettingKeys[number], string> = {
    MODLOG_CASE_DELETING_ENABLED: t("moderation.modlogSettings.MODLOG_CASE_DELETING_ENABLED"),
    MODLOG_CASE_EDITING_ENABLED: t("moderation.modlogSettings.MODLOG_CASE_EDITING_ENABLED"),
    MODLOG_MODIFY_OTHERS_CASES_ENABLED: t("moderation.modlogSettings.MODLOG_MODIFY_OTHERS_CASES_ENABLED"),
};
export const ModlogSettingChoices = Object.entries(ModlogSettingNames).map(([value, name]) => ({ name, value }));

export interface GuildWebhook { channelID: string; id: string; managed: boolean; token: string }
export type LevelingRole = [role: string, level: number];

function parseLevelingRoles(value: string): Array<LevelingRole> {
    return [...value.matchAll(/\((\d+),(\d+)\)/g)].map(([, role, level]) => [role!, Number(level)]);
}

function formatLevelingRoles(roles: Array<LevelingRole>): string {
    for (const [role, level] of roles) {
        if (!/^\d+$/.test(role) || !Number.isInteger(level)) throw new TypeError(`invalid leveling role: ${role}, ${level}`);
    }
    return `{${roles.map(([role, level]) => `"(${role},${level})"`).join(",")}}`;
}

export default class GuildConfig {
    static TABLE = "guilds";
    private _data!: GuildConfigData;
    createdAt!: Date;
    // null for the defaults
    currency!: { emoji: string | null; name: string | null };
    id: string;
    levelingRoles!: Array<LevelingRole>;
    modlog!: {
        caseDeletingEnabled: boolean;
        caseEditingEnabled: boolean;
        enabled: boolean;
        modifyOthersCasesEnabled: boolean;
        webhook: GuildWebhook | null;
    };

    selfroles!: Array<string>;
    settings!: ReturnType<typeof parseSettings>;
    tags!: Record<string, Tag>;
    updatedAt!: Date | null;
    welcome!: {
        enabled: boolean;
        joinMessage: string;
        leaveMessage: string;
        modifiers: Array<GuildWelcomeModifierName>;
        webhook: GuildWebhook | null;
    };

    constructor(data: GuildConfigData) {
        this.id = data.id;
        this.load(data);
    }

    static async create(id: string): Promise<GuildConfig> {
        // another request may have made it first
        const row = await insertRow<GuildConfigData>(this.TABLE, { id }, true) ?? await getRow<GuildConfigData>(this.TABLE, id);
        if (row === null) throw new Error(`failed to create guild config ${id}`);
        return new GuildConfig(row);
    }

    static async delete(id: string): Promise<boolean> {
        return deleteRow(this.TABLE, id);
    }

    static async ensureExists(id: string): Promise<void> {
        await insertRow(this.TABLE, { id }, true);
    }

    static async get(id: string, createIfNotExists: false): Promise<GuildConfig | null>;
    static async get(id: string, createIfNotExists?: true): Promise<GuildConfig>;
    static async get(id: string, createIfNotExists = true): Promise<GuildConfig | null> {
        const row = await getRow<GuildConfigData>(this.TABLE, id);
        if (row) return new GuildConfig(row);
        return createIfNotExists ? this.create(id) : null;
    }

    get levelingRolesLevelMap(): Partial<Record<number, Array<string>>> {
        const map: Partial<Record<number, Array<string>>> = {};
        for (const [role, level] of this.levelingRoles) (map[level] ??= []).push(role);
        return map;
    }

    get levelingRolesList(): Array<string> {
        return this.levelingRoles.map(([role]) => role);
    }

    get levelingRolesRoleMap(): Partial<Record<string, number>> {
        return Object.fromEntries(this.levelingRoles);
    }

    get tagNames(): Array<string> {
        return Object.keys(this.tags);
    }

    private load(data: GuildConfigData): this {
        this._data = data;
        const settings = parseSettings(BigInt(data.settings));
        const webhook = (enabled: boolean, id: string | null, token: string | null, channelID: string | null, managed: boolean): GuildWebhook | null =>
            !enabled || id === null || token === null || channelID === null ? null : { id, token, channelID, managed };
        this.createdAt = data.created_at;
        this.currency = { emoji: data.currency_emoji, name: data.currency_name };
        this.updatedAt = data.updated_at;
        this.settings = settings;
        this.selfroles = data.selfroles;
        this.levelingRoles = parseLevelingRoles(data.leveling_roles);
        this.tags = data.tags;
        this.modlog = {
            enabled: settings.modlogEnabled,
            caseEditingEnabled: settings.modlogCaseEditingEnabled,
            caseDeletingEnabled: settings.modlogCaseDeletingEnabled,
            modifyOthersCasesEnabled: settings.modlogModifyOthersCasesEnabled,
            webhook: webhook(settings.modlogEnabled, data.modlog_webhook_id, data.modlog_webhook_token, data.modlog_webhook_channel_id, settings.modlogWebhookManaged),
        };
        this.welcome = {
            enabled: settings.welcomeEnabled,
            joinMessage: data.welcome_join_message,
            leaveMessage: data.welcome_leave_message,
            modifiers: getFlags(GuildWelcomeModifiers, data.welcome_modifiers),
            webhook: webhook(settings.welcomeEnabled, data.welcome_webhook_id, data.welcome_webhook_token, data.welcome_webhook_channel_id, settings.welcomeWebhookManaged),
        };
        return this;
    }

    async addLevelingRole(role: string, level: number): Promise<this> {
        return this.setLevelingRoles([...this.levelingRoles, [role, level]]);
    }

    async addSelfrole(role: string): Promise<boolean> {
        const [row] = await DB<Array<GuildConfigData>>`UPDATE guilds SET selfroles = array_append(selfroles, ${role}::BIGINT), updated_at = CURRENT_TIMESTAMP(3)
            WHERE id = ${this.id} AND NOT ${role}::BIGINT = ANY(selfroles) RETURNING *`;
        if (row) this.load(row);
        return row !== undefined;
    }

    async createTag(name: string, content: string, user: string): Promise<"created" | "exists" | "limit"> {
        const tag: Tag = { content, createdAt: Date.now(), createdBy: user, modifiedAt: null, modifiedBy: null, previousContent: null };
        const [row] = await DB<Array<GuildConfigData>>`UPDATE guilds SET tags = tags || jsonb_build_object(${name}::TEXT, ${JSON.stringify(tag)}::TEXT::JSONB), updated_at = CURRENT_TIMESTAMP(3)
            WHERE id = ${this.id} AND NOT jsonb_exists(tags, ${name}) AND (SELECT COUNT(*) FROM jsonb_object_keys(tags)) < ${MAX_TAGS} RETURNING *`;
        if (row) {
            this.load(row);
            return "created";
        }
        await this.reload();
        return this.tagNames.includes(name) ? "exists" : "limit";
    }

    async delete(): Promise<boolean> {
        return GuildConfig.delete(this.id);
    }

    async deleteTag(name: string): Promise<boolean> {
        const [row] = await DB<Array<GuildConfigData>>`UPDATE guilds SET tags = tags - ${name}::TEXT, updated_at = CURRENT_TIMESTAMP(3) WHERE id = ${this.id} AND jsonb_exists(tags, ${name}) RETURNING *`;
        if (row) this.load(row);
        return row !== undefined;
    }

    async edit(data: GuildConfigUpdateData): Promise<boolean> {
        const row = await updateRow<GuildConfigData>(GuildConfig.TABLE, this.id, data);
        if (row !== null) this.load(row);
        return row !== null;
    }

    async modifyTag(name: string, content: string, user: string): Promise<boolean> {
        const [row] = await DB<Array<GuildConfigData>>`UPDATE guilds SET tags = jsonb_set(tags, ARRAY[${name}::TEXT], tags->${name}::TEXT || jsonb_build_object('content', ${content}::TEXT, 'modifiedAt', ${Date.now()}::BIGINT,
            'modifiedBy', ${user}::TEXT, 'previousContent', tags->${name}::TEXT->'content')), updated_at = CURRENT_TIMESTAMP(3) WHERE id = ${this.id} AND jsonb_exists(tags, ${name}) RETURNING *`;
        if (row) this.load(row);
        return row !== undefined;
    }

    async reload(): Promise<this> {
        const row = await getRow<GuildConfigData>(GuildConfig.TABLE, this.id);
        return row ? this.load(row) : this;
    }

    async removeLevelingRole(role: string): Promise<this> {
        return this.setLevelingRoles(this.levelingRoles.filter(([r]) => r !== role));
    }

    async removeSelfrole(role: string): Promise<boolean> {
        const [row] = await DB<Array<GuildConfigData>>`UPDATE guilds SET selfroles = array_remove(selfroles, ${role}::BIGINT), updated_at = CURRENT_TIMESTAMP(3)
            WHERE id = ${this.id} AND ${role}::BIGINT = ANY(selfroles) RETURNING *`;
        if (row) this.load(row);
        return row !== undefined;
    }

    async resetModLog(): Promise<void> {
        await this.setSettings({ MODLOG_ENABLED: false, MODLOG_WEBHOOK_MANAGED: false });
        await this.edit({ modlog_webhook_id: null, modlog_webhook_token: null, modlog_webhook_channel_id: null });
    }

    async resetWelcome(): Promise<void> {
        await this.setSettings({ WELCOME_ENABLED: false, WELCOME_WEBHOOK_MANAGED: false });
        const [row] = await DB<Array<GuildConfigData>>`UPDATE guilds SET welcome_webhook_id = NULL, welcome_webhook_token = NULL, welcome_webhook_channel_id = NULL,
            welcome_modifiers = DEFAULT, welcome_join_message = DEFAULT, welcome_leave_message = DEFAULT, updated_at = CURRENT_TIMESTAMP(3) WHERE id = ${this.id} RETURNING *`;
        if (row) this.load(row);
    }

    async setLevelingRoles(roles: Array<LevelingRole>): Promise<this> {
        const [row] = await DB<Array<GuildConfigData>>`UPDATE guilds SET leveling_roles = ${formatLevelingRoles(roles)}::LEVELING_ROLE[], updated_at = CURRENT_TIMESTAMP(3) WHERE id = ${this.id} RETURNING *`;
        return row ? this.load(row) : this;
    }

    async setModLog(id: string, token: string, channel: string, managed = false): Promise<void> {
        await this.setSettings({ MODLOG_ENABLED: true, MODLOG_WEBHOOK_MANAGED: managed });
        await this.edit({ modlog_webhook_id: id, modlog_webhook_token: token, modlog_webhook_channel_id: channel });
    }

    async setSetting(type: SettingName, value: boolean): Promise<boolean> {
        return this.setSettings({ [type]: value });
    }

    async setSettings(values: Partial<Record<SettingName, boolean>>): Promise<boolean> {
        let settings = BigInt(this._data.settings);
        for (const [type, value] of Object.entries(values) as Array<[SettingName, boolean]>) settings = setBit(settings, SettingsBits[type], value);
        return this.edit({ settings: String(settings) });
    }

    async setWelcome(id: string, token: string, channel: string, managed = false): Promise<void> {
        await this.setSettings({ WELCOME_ENABLED: true, WELCOME_WEBHOOK_MANAGED: managed });
        await this.edit({ welcome_webhook_id: id, welcome_webhook_token: token, welcome_webhook_channel_id: channel });
    }

    async setWelcomeModifier(type: GuildWelcomeModifierName, value: boolean): Promise<boolean> {
        return this.edit({ welcome_modifiers: setBit(this._data.welcome_modifiers, GuildWelcomeModifiers[type], value) });
    }
}
