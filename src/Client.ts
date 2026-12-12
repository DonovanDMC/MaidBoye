import { ActivityTypes, type AnyGuildChannel, Client, type Member, ThreadChannel, type User } from "oceanic.js";

import Config from "./config/Config.ts";
import { t } from "./i18n/index.ts";
import CommandHandler from "./util/cmd/CommandHandler.ts";
import { Handlers } from "./util/interactions/Handlers.ts";
import { debug } from "./util/Logger.ts";
import { MessageCommands } from "./util/MessageCommands.ts";

import type { ClientEvent } from "./util/ClientEvent.ts";

export default class MaidBoye extends Client {
    constructor() {
        super({
            allowedMentions: { users: true, roles: false, everyone: false, repliedUser: false },
            auth: `Bot ${Config.client.token}`,
            defaultImageFormat: "png",
            defaultImageSize: 4096,
            disableMemberLimitScaling: true,
            gateway: {
                autoReconnect: true,
                getAllUsers: true,
                concurrency: "auto",
                maxShards: "auto",
                intents: [
                    "GUILDS",
                    "GUILD_MEMBERS",
                    "GUILD_MODERATION",
                    "GUILD_EMOJIS_AND_STICKERS",
                    "GUILD_INTEGRATIONS",
                    "GUILD_WEBHOOKS",
                    "GUILD_INVITES",
                    "GUILD_VOICE_STATES",
                    "GUILD_MESSAGES",
                    "DIRECT_MESSAGES",
                    "MESSAGE_CONTENT",
                    "GUILD_SCHEDULED_EVENTS",
                    "AUTO_MODERATION_CONFIGURATION",
                    "AUTO_MODERATION_EXECUTION",
                ],
                presence: {
                    activities: [{ type: ActivityTypes.CUSTOM, name: t("common.presences.starting"), state: t("common.presences.starting") }],
                    status: "dnd",
                },
            },
        });
    }

    async getGuildChannel<T extends AnyGuildChannel = AnyGuildChannel>(id: string, forceRest = false): Promise<T | null> {
        const cached = this.getChannel(id);
        if (cached && "guildID" in cached && !forceRest) return cached as T;
        const channel = await this.rest.channels.get(id).catch(() => null);
        if (channel === null || !("guildID" in channel)) return null;
        const guild = this.guilds.get(channel.guildID);
        if (guild) {
            if (channel instanceof ThreadChannel) {
                guild.threads.add(channel);
                this.threadGuildMap.set(channel.id, guild.id);
            } else {
                guild.channels.add(channel as never);
                this.channelGuildMap.set(channel.id, guild.id);
            }
        }
        return channel as T;
    }

    async getMember(guildID: string, userID: string, forceRest = false): Promise<Member | null> {
        const guild = this.guilds.get(guildID);
        if (!guild) return this.rest.guilds.getMember(guildID, userID).catch(() => null);
        const cached = guild.members.get(userID);
        if (cached && !forceRest) return cached;
        return guild.requestMembers({ userIDs: [userID] }).then(([member]) => member ?? null).catch(() => null);
    }

    async getUser(id: string, forceRest = false): Promise<User | null> {
        const cached = this.users.get(id);
        if (cached && !forceRest) return cached;
        return this.rest.users.get(id).catch(() => null);
    }

    async launch(): Promise<void> {
        await this.loadEvents();
        await CommandHandler.load();
        await Handlers.load();
        await MessageCommands.load();
        await this.connect();
    }

    async loadEvents(dir = new URL("events", import.meta.url).pathname): Promise<void> {
        for (const file of new Bun.Glob("*.ts").scanSync({ cwd: dir, absolute: true })) {
            const { default: event } = await import(file) as { default: ClientEvent };
            this.on(event.name, event.listener.bind(this));
            debug("events:load", `Loaded the ${event.name} event`);
        }
    }
}
