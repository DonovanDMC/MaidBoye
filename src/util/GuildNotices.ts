import { EmbedBuilder } from "@oceanicjs/builders";

import Redis from "../db/Redis.ts";
import { t } from "../i18n/index.ts";

import { Colors, emojis, Icons } from "./Constants.ts";
import { executeWebhook } from "./handlers/Webhooks.ts";

import type MaidBoye from "../Client.ts";
import type { Guild } from "oceanic.js";

const dot = emojis.default.dot;

interface InviteInfo { permissions: string; source: string | null; state?: string | null; user: string | null }

export async function postGuildNotice(client: MaidBoye, guild: Guild, joined: boolean): Promise<void> {
    const owner = guild.ownerID === null ? null : await client.getUser(guild.ownerID);
    const lines = [
        t("developer.guilds.count", client.guilds.size),
        "",
        t("developer.guilds.guildInfo"),
        `${dot} ${t("developer.guilds.name")}: ${guild.name}`,
        `${dot} ${t("developer.guilds.id")}: ${guild.id}`,
        `${dot} ${t("developer.guilds.owner")}: ${owner === null ? t("developer.guilds.unknown") : `${owner.tag} (${owner.id})`}`,
        `${dot} ${t("developer.guilds.membersLabel")}: ${t("developer.guilds.members", guild.memberCount, guild.large)}`,
        `${dot} ${t("developer.guilds.channels")}: ${guild.channels.size}`,
    ];
    const raw = joined ? await Redis.get(`invites:${guild.id}`) : null;
    if (raw !== null) {
        const info = JSON.parse(raw) as InviteInfo;
        const inviter = info.user === null ? null : await client.getUser(info.user);
        lines.push("", t("developer.guilds.inviteInfo"), `${dot} ${t("developer.guilds.inviter")}: ${inviter === null ? t("developer.guilds.unknown") : `${inviter.tag} (${inviter.id})`}`, `${dot} ${t("developer.guilds.source")}: ${info.source ?? (info.state ? t("developer.guilds.unreadableState", info.state) : t("developer.guilds.unknown"))}`, `${dot} ${t("developer.guilds.permissions")}: ${info.permissions}`);
    }
    await executeWebhook(client, "guilds", {
        embeds: new EmbedBuilder()
            .setAuthor(owner?.tag ?? t("developer.guilds.unknown"), owner?.avatarURL() ?? Icons.none)
            .setTitle(t("developer.guilds.title", joined))
            .setDescription(lines)
            .setImage(guild.iconURL() ?? Icons.none)
            .setColor(joined ? Colors.green : Colors.red)
            .toJSON(true),
    });
}
