import { EmbedBuilder } from "@oceanicjs/builders";

import Redis from "../db/Redis.ts";

import { Colors, emojis, Icons } from "./Constants.ts";
import { executeWebhook } from "./handlers/Webhooks.ts";

import type MaidBoye from "../Client.ts";
import type { Guild } from "oceanic.js";

const dot = emojis.default.dot;

interface InviteInfo { permissions: string; source: string | null; user: string | null }

export async function postGuildNotice(client: MaidBoye, guild: Guild, joined: boolean): Promise<void> {
    const owner = guild.ownerID === null ? null : await client.getUser(guild.ownerID);
    const lines = [
        `Guild #${client.guilds.size}`,
        "",
        "**Guild Info**:",
        `${dot} Name: ${guild.name}`,
        `${dot} ID: ${guild.id}`,
        `${dot} Owner: ${owner === null ? "Unknown" : `${owner.tag} (${owner.id})`}`,
        `${dot} Members: ${guild.memberCount} (Large: ${guild.large ? "Yes" : "No"})`,
        `${dot} Channels: ${guild.channels.size}`,
    ];
    const raw = joined ? await Redis.get(`invites:${guild.id}`) : null;
    if (raw !== null) {
        const info = JSON.parse(raw) as InviteInfo;
        const inviter = info.user === null ? null : await client.getUser(info.user);
        lines.push("", "**Invite Info**:", `${dot} Inviter: ${inviter === null ? "Unknown" : `${inviter.tag} (${inviter.id})`}`, `${dot} Source: ${info.source ?? "Unknown"}`, `${dot} Permissions: ${info.permissions}`);
    }
    await executeWebhook(client, "guilds", {
        embeds: new EmbedBuilder()
            .setAuthor(owner?.tag ?? "Unknown", owner?.avatarURL() ?? Icons.none)
            .setTitle(joined ? "Guild Joined" : "Guild Left")
            .setDescription(lines)
            .setImage(guild.iconURL() ?? Icons.none)
            .setColor(joined ? Colors.green : Colors.red)
            .toJSON(true),
    });
}
