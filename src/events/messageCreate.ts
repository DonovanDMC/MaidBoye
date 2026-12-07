import { MessageFlags } from "oceanic.js";

import Config from "../config/Config.ts";
import GuildConfig from "../db/Models/GuildConfig.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { runEval } from "../util/Eval.ts";
import { runLeveling } from "../util/Leveling.ts";
import { getLogger } from "../util/Logger.ts";
import { readBody } from "../util/req/Proxy.ts";
import { findSauce, sauceByMD5, sauceLinks, type SauceResult } from "../util/Sauce.ts";
import { validateURL } from "../util/Strings.ts";

import type MaidBoye from "../Client.ts";
import type { AnyTextableGuildChannel, Message } from "oceanic.js";

const IMAGE = /\.(?:a?png|jpe?g|webp|webm|gif)$/i;
const MD5_NAME = /^([\da-f]{32})\.(?:a?png|jpe?g|webp|webm|gif)$/i;
const MAX_SIZE = 10 * 1024 * 1024;

const Replies: Array<[start: string, reply: string]> = [
    ["make me", "Th-that's not my purpose.."],
    ["fuck me", "I-I don't even know you.."],
    ["bend over", "N-no ~w~"],
];

async function postSources(client: MaidBoye, msg: Message<AnyTextableGuildChannel>, result: SauceResult | null): Promise<void> {
    const links = result === null ? [] : sauceLinks(result).slice(0, 10);
    if (links.length === 0) return;
    await client.rest.channels.createMessage(msg.channelID, {
        content: links.join("\n"),
        messageReference: { channelID: msg.channelID, guildID: msg.guildID, messageID: msg.id, failIfNotExists: false },
        allowedMentions: { users: false, roles: false, everyone: false, repliedUser: false },
        flags: MessageFlags.SUPPRESS_EMBEDS,
    });
}

async function autoSource(client: MaidBoye, msg: Message<AnyTextableGuildChannel>): Promise<void> {
    if (!(await GuildConfig.get(msg.guildID, false))?.settings.autoSourcing) return;
    if (validateURL(msg.content)) {
        await postSources(client, msg, await findSauce(msg.content, 60, { check: false, useSauceNAO: false }));
        return;
    }
    for (const attachment of msg.attachments.values()) {
        if (!IMAGE.test(attachment.filename)) continue;
        const named = MD5_NAME.exec(attachment.filename)?.[1];
        if (named !== undefined) {
            const result = await sauceByMD5(named.toLowerCase());
            if (result !== null) {
                await postSources(client, msg, result);
                continue;
            }
        }
        if (attachment.size > MAX_SIZE) continue;
        const res = await fetch(attachment.url, { headers: { "User-Agent": Config.userAgent } }).catch(() => null);
        const body = res?.ok ? await readBody(res, MAX_SIZE) : null;
        if (body === null) continue;
        await postSources(client, msg, await sauceByMD5(new Bun.CryptoHasher("md5").update(body).digest("hex")));
    }
}

export default defineEvent("messageCreate", async function messageCreateEvent(msg) {
    if (msg.author.bot) return;
    if (await runEval(this, msg)) return;
    if (msg.inCachedGuildChannel()) await runLeveling(msg);

    const mention = new RegExp(`^<@!?${this.user.id}> (.+)`, "s").exec(msg.content)?.[1]?.toLowerCase();
    const reply = mention === undefined ? undefined : Replies.find(([start]) => mention.startsWith(start))?.[1];
    if (reply !== undefined) {
        await this.rest.channels.createMessage(msg.channelID, { content: reply });
        return;
    }

    if (!msg.inCachedGuildChannel()) return;
    await autoSource(this, msg).catch((err: unknown) => {
        getLogger("AutoSourcing").warn(`Failed to source ${msg.id} in ${msg.guildID}:`, err);
    });
});
