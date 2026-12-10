import { ButtonColors, ComponentBuilder, EmbedBuilder } from "@oceanicjs/builders";
import { type Message, type MessageActionRow } from "oceanic.js";

import DB from "../db/DB.ts";
import { t } from "../i18n/index.ts";

import { Colors } from "./Constants.ts";
import { decrypt, encrypt } from "./Encryption.ts";
import { executeWebhook } from "./handlers/Webhooks.ts";
import State from "./State.ts";

import type MaidBoye from "../Client.ts";

export const FLAG_RETENTION_DAYS = 30;

export interface ChatFlag {
    authorID: string;
    channelID: string;
    flaggedBy: string;
    guildID: string | null;
    messageID: string;
    nsfw: boolean;
    prompt: string | null;
    response: string;
}

// anyone can press it, the handler checks who's allowed to
export function flagButton(author: string, nsfw: boolean): Array<MessageActionRow> {
    return new ComponentBuilder<MessageActionRow>()
        .addInteractionButton({ customID: State.new(null, "chat", "flag").with("author", author).with("nsfw", nsfw).encode(), label: t("common.chat.flag.button"), style: ButtonColors.GREY })
        .toJSON();
}

// the reply without the note under it
export const replyText = (content: string): string => content.replace(/\n-# [^\n]*$/, "");

// what the reply was to, null if it's gone
export async function findPrompt(client: MaidBoye, reply: Message): Promise<Message | null> {
    let prompt = reply.referencedMessage ?? null;
    if (prompt === null && reply.messageReference?.messageID !== undefined) {
        prompt = await client.rest.channels.getMessage(reply.channelID, reply.messageReference.messageID).catch(() => null);
    }
    return prompt;
}

/** Saves a flag, false if that reply was already flagged */
export async function saveFlag(flag: ChatFlag): Promise<boolean> {
    const rows = await DB<Array<{ message_id: string }>>`INSERT INTO chat_flags (message_id, channel_id, guild_id, author_id, flagged_by, nsfw, prompt, response)
        VALUES (${flag.messageID}, ${flag.channelID}, ${flag.guildID}, ${flag.authorID}, ${flag.flaggedBy}, ${flag.nsfw}, ${flag.prompt === null ? null : encrypt(flag.prompt)}, ${encrypt(flag.response)})
        ON CONFLICT (message_id) DO NOTHING RETURNING message_id`;
    return rows.length !== 0;
}

export async function getFlag(messageID: string): Promise<ChatFlag | null> {
    const [row] = await DB<Array<{ author_id: string; channel_id: string; flagged_by: string; guild_id: string | null; message_id: string; nsfw: boolean; prompt: string | null; response: string }>>`
        SELECT message_id, channel_id, guild_id, author_id, flagged_by, nsfw, prompt, response FROM chat_flags WHERE message_id = ${messageID}`;
    if (row === undefined) return null;
    return {
        messageID: row.message_id,
        channelID: row.channel_id,
        guildID: row.guild_id,
        authorID: row.author_id,
        flaggedBy: row.flagged_by,
        nsfw: row.nsfw,
        prompt: row.prompt === null ? null : decrypt(row.prompt),
        response: decrypt(row.response),
    };
}

export async function sendFlag(client: MaidBoye, flag: ChatFlag): Promise<void> {
    const link = `https://discord.com/channels/${flag.guildID ?? "@me"}/${flag.channelID}/${flag.messageID}`;
    await executeWebhook(client, "chat", {
        embeds: new EmbedBuilder()
            .setTitle(t("developer.chatFlag.title", flag.nsfw))
            .addField(t("developer.chatFlag.prompt"), flag.prompt?.slice(0, 1024) ?? t("developer.chatFlag.promptDeleted"))
            .addField(t("developer.chatFlag.response"), flag.response.slice(0, 1024))
            .setDescription(t("developer.chatFlag.details", `<@${flag.authorID}> (${flag.authorID})`, `<@${flag.flaggedBy}> (${flag.flaggedBy})`, flag.guildID, link))
            .setColor(Colors.red)
            .toJSON(true),
        allowedMentions: { users: false, roles: false, everyone: false },
    });
}

export async function cleanupChatFlags(): Promise<number> {
    const rows = await DB<Array<{ message_id: string }>>`DELETE FROM chat_flags WHERE created_at < ${new Date(Date.now() - FLAG_RETENTION_DAYS * 86_400_000)} RETURNING message_id`;
    return rows.length;
}
