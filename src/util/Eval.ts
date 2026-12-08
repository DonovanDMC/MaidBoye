import { inspect } from "node:util";

import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import * as Oceanic from "oceanic.js";

import Config from "../config/Config.ts";
import DB from "../db/DB.ts";
import GuildConfig from "../db/Models/GuildConfig.ts";
import UserConfig from "../db/Models/UserConfig.ts";
import Redis from "../db/Redis.ts";
import { t } from "../i18n/index.ts";

import { Colors, emojis } from "./Constants.ts";
import { makeEmbed } from "./Embeds.ts";
import { getLogger } from "./Logger.ts";
import State from "./State.ts";
import { truncateWords } from "./Strings.ts";

import type MaidBoye from "../Client.ts";
import type { Message, MessageActionRow } from "oceanic.js";

const AsyncFunction = (async (): Promise<void> => {}).constructor as new (...args: Array<string>) => (...values: Array<unknown>) => Promise<unknown>;
const log = getLogger("Eval");

function format(value: unknown): string {
    if (Array.isArray(value)) return JSON.stringify(value, (_key, val: unknown) => (typeof val === "bigint" ? `${val}n` : val));
    return inspect(value, { depth: 1, colors: false, showHidden: false });
}

// an expression's value is returned, anything else (like throw) runs as written
function compile(names: Array<string>, code: string): (...values: Array<unknown>) => Promise<unknown> {
    try {
        return new AsyncFunction(...names, `return (${code}\n)`);
    } catch {
        return new AsyncFunction(...names, code);
    }
}

function takeFlags(input: string): { code: string; deleteMessage: boolean; raw: boolean; silent: boolean } {
    let code = input;
    const flag = (name: string): boolean => {
        const re = new RegExp(`(?<!\\S)-${name}(?!\\S)`, "g");
        if (!re.test(code)) return false;
        code = code.replace(re, "");
        return true;
    };
    const deleteMessage = flag("d"), silent = flag("s"), raw = flag("r");
    return { code: code.trim(), deleteMessage, raw, silent };
}

export async function runEval(client: MaidBoye, msg: Message): Promise<boolean> {
    if (!Config.developers.includes(msg.author.id)) return false;
    const input = new RegExp(`^<@!?${client.user.id}> eval (.+)`, "s").exec(msg.content)?.[1];
    if (input === undefined) return false;
    const { code, deleteMessage, raw, silent } = takeFlags(input);
    if (deleteMessage) await msg.delete().catch(() => null);

    const vars: Record<string, unknown> = {
        client, msg, Oceanic, Config, DB, Redis, GuildConfig, UserConfig,
        gConfig: msg.guildID === null ? null : await GuildConfig.get(msg.guildID, false),
        uConfig: await UserConfig.get(msg.author.id, false),
    };
    let result: unknown;
    const start = performance.now();
    try {
        result = await compile(Object.keys(vars), code)(...Object.values(vars));
    } catch (err) {
        result = err;
    }
    const time = `${(performance.now() - start).toFixed(3)}ms`;
    const formatted = format(result);

    if (silent) {
        log.info("Silent eval result:", formatted);
        log.info("Silent eval time:", time);
        return true;
    }
    let out = raw ? String(result) : formatted, file: string | undefined;
    if (out.length >= 750) {
        file = out;
        out = t("developer.eval.attached");
    }
    await client.rest.channels.createMessage(msg.channelID, {
        embeds: makeEmbed(true, msg.author)
            .setTitle(t("developer.eval.time", time))
            .setColor(result instanceof Error ? Colors.red : Colors.green)
            .addField(`${emojis.default.in} ${t("developer.eval.input")}`, `\`\`\`js\n${truncateWords(code, 750)}\`\`\``, false)
            .addField(`${emojis.default.out} ${t("developer.eval.output")}`, `\`\`\`js\n${out}\`\`\``, false)
            .toJSON(true),
        components: new ComponentBuilder<MessageActionRow>()
            .addInteractionButton({ customID: State.new(msg.author.id, "eval", "trash").encode(), emoji: ComponentBuilder.emojiToPartial(emojis.default.trash, "default"), style: ButtonColors.RED })
            .addInteractionButton({ customID: State.new(msg.author.id, "eval", "delete").with("message", msg.id).encode(), emoji: ComponentBuilder.emojiToPartial(emojis.default.x, "default"), style: ButtonColors.GREEN })
            .addInteractionButton({ customID: State.new(msg.author.id, "eval", "both").with("message", msg.id).encode(), emoji: ComponentBuilder.emojiToPartial(emojis.default.stop, "default"), style: ButtonColors.GREEN })
            .toJSON(),
        files: file === undefined ? undefined : [{ name: "output.txt", contents: Buffer.from(file) }],
        allowedMentions: { everyone: false, roles: false, users: false },
    });
    return true;
}
