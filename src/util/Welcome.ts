import { type AllowedMentions, type Member, MessageFlags } from "oceanic.js";

import GuildConfig from "../db/Models/GuildConfig.ts";

import { emojis } from "./Constants.ts";
import { discordTime } from "./Moderation.ts";
import { memberFlags, userBadges } from "./Names.ts";
import { checkSavedWebhook } from "./WebhookSetup.ts";

import type MaidBoye from "../Client.ts";
import type Webhook from "../db/Models/Webhook.ts";

export const MAX_WELCOME = 500;

const list = (items: Array<string>): string => items.map(item => `${emojis.default.dot} ${item}`).join("\n");

export function welcomeVariables(member: Member): Record<string, string> {
    return {
        "{{user}}": member.mention,
        "{{user.mention}}": member.mention,
        "{{user.id}}": member.id,
        "{{user.username}}": member.username,
        "{{user.discriminator}}": member.discriminator,
        "{{user.tag}}": member.tag,
        "{{user.avatar}}": member.avatarURL(),
        "{{user.createdAt}}": discordTime(member.createdAt, "f"),
        "{{badges}}": list(userBadges(member)),
        "{{flags}}": list(memberFlags(member)),
        "{{guild}}": member.guild.name,
        "{{guild.name}}": member.guild.name,
        "{{guild.id}}": member.guild.id,
        "{{guild.createdAt}}": discordTime(member.guild.createdAt, "f"),
        "{{guild.memberCount}}": String(member.guild.memberCount),
    };
}

export interface WelcomeMessage { allowedMentions: AllowedMentions; content: string; flags: number }

export function formatWelcome(gConfig: GuildConfig, member: Member, type: "join" | "leave", content = type === "join" ? gConfig.welcome.joinMessage : gConfig.welcome.leaveMessage): WelcomeMessage {
    const { modifiers } = gConfig.welcome;
    const variables = welcomeVariables(member);
    // plain text, a name like "$&" would be expanded if these were replacement patterns
    content = content.replaceAll(/{{[\w.]+}}/g, name => variables[name] ?? name);
    let flags = 0;
    if (modifiers.includes("SUPPRESS_EMBEDS")) flags |= MessageFlags.SUPPRESS_EMBEDS;
    if (modifiers.includes("SUPPRESS_NOTIFICATIONS")) flags |= MessageFlags.SUPPRESS_NOTIFICATIONS;
    return {
        content,
        allowedMentions: {
            users: !modifiers.includes("DISABLE_USER_MENTIONS"),
            roles: !modifiers.includes("DISABLE_ROLE_MENTIONS"),
            everyone: !modifiers.includes("DISABLE_EVERYONE_MENTIONS"),
        },
        flags,
    };
}

/** The webhook, if welcome messages are set up and it still works */
export async function checkWelcome(client: MaidBoye, gConfig: GuildConfig): Promise<Webhook | null> {
    return checkSavedWebhook(client, gConfig, "welcome");
}

export async function sendWelcome(client: MaidBoye, member: Member, trigger: "gate" | "join" | "leave", force = false): Promise<boolean> {
    // servers that never set anything up don't get a row
    const gConfig = await GuildConfig.get(member.guild.id, false);
    if (gConfig === null) return false;
    const { modifiers } = gConfig.welcome;
    const type = trigger === "leave" ? "leave" : "join";
    const waitForGate = modifiers.includes("WAIT_FOR_PASSING_MEMBER_GATE");
    if (force) return send(client, gConfig, member, type);
    if (member.bot && modifiers.includes("IGNORE_BOTS")) return false;
    if (!modifiers.includes(type === "join" ? "JOIN_ENABLED" : "LEAVE_ENABLED")) return false;
    if (trigger === "gate" && !waitForGate) return false;
    if (trigger === "join" && waitForGate && member.pending) return false;
    return send(client, gConfig, member, type);
}

async function send(client: MaidBoye, gConfig: GuildConfig, member: Member, type: "join" | "leave"): Promise<boolean> {
    const webhook = await checkWelcome(client, gConfig);
    if (webhook === null) return false;
    const { id, token } = webhook;
    await client.rest.webhooks.execute(id, token, formatWelcome(gConfig, member, type));
    return true;
}
