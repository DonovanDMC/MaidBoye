import { basename } from "node:path";

import { ApplicationCommandOptionTypes, DiscordRESTError, JSONErrorCodes } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { proxiedFetch, readBody } from "../../../util/req/Proxy.ts";
import { validateURL } from "../../../util/Strings.ts";

const MAX_EMOJI = 256 * 1024;
const MAX_STICKER = 512 * 1024;
const EMOJI = /<(a)?:(\w{2,32}):(\d{15,21})>/;

const inputOptions = (): Array<InstanceType<typeof Command.Option>> => [
    new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "emoji-or-url")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "emoji-or-url").setRequired()),
    new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "file")
        .addOption(new Command.Option(ApplicationCommandOptionTypes.ATTACHMENT, "file").setRequired()),
];

const stickerOptions = (): Array<InstanceType<typeof Command.Option>> => [
    new Command.Option(ApplicationCommandOptionTypes.STRING, "name").setMinMax(2, 30).setRequired(),
    new Command.Option(ApplicationCommandOptionTypes.STRING, "tags").setMinMax(2, 200).setRequired(),
    new Command.Option(ApplicationCommandOptionTypes.STRING, "description").setMinMax(2, 100),
];

const emojiName = (): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.STRING, "name");

function cleanName(name: string): string {
    const clean = name.replaceAll(/\W+/g, "_").replaceAll(/^_+|_+$/g, "").slice(0, 32);
    return clean.length < 2 ? "unnamed" : clean;
}

function fileName(url: string): string {
    return basename(new URL(url).pathname).replace(/\.[^.]+$/, "");
}

export default new Command(import.meta.url, "steal")
    .setPermissions("user", "MANAGE_GUILD_EXPRESSIONS")
    .setPermissions("bot", "MANAGE_GUILD_EXPRESSIONS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND_GROUP, "emoji")
        .addOptions(inputOptions().map(option => option.addOption(emojiName()))))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND_GROUP, "sticker")
        .addOptions(inputOptions().map(option => option.addOptions(stickerOptions()))))
    .setOptionsParser(interaction => ({
        type: interaction.data.options.getSubCommand<["emoji" | "sticker", "emoji-or-url" | "file"]>(true),
        emojiOrURL: interaction.data.options.getString("emoji-or-url"),
        file: interaction.data.options.getAttachment("file"),
        name: interaction.data.options.getString("name"),
        description: interaction.data.options.getString("description") ?? "",
        tags: interaction.data.options.getString("tags") ?? "",
    }))
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral")
    .setExecutor(async function (interaction, { type: [outputType], emojiOrURL, file, name, description, tags }) {
        let url = file?.url;
        if (emojiOrURL) {
            const match = EMOJI.exec(emojiOrURL.trim());
            if (match) {
                url = `https://cdn.discordapp.com/emojis/${match[3]}.${match[1] === "a" ? "gif" : "png"}`;
                name ??= match[2]!;
            } else if (validateURL(emojiOrURL)) url = emojiOrURL;
        }
        if (!url) {
            await interaction.reply({ content: t("commands.steal.noInput") });
            return;
        }
        const max = outputType === "emoji" ? MAX_EMOJI : MAX_STICKER;
        const res = await proxiedFetch(url).catch(() => null);
        if (res?.status !== 200 || !res.headers.get("content-type")?.startsWith("image/")) {
            await res?.body?.cancel().catch(() => null);
            await interaction.reply({ content: t("commands.steal.fetchFailed", url, res ? `${res.status} ${res.headers.get("content-type") ?? t("commands.steal.noContentType")}` : t("commands.steal.requestFailed")) });
            return;
        }
        const image = await readBody(res, max);
        if (image === null) {
            await interaction.reply({ content: t("commands.steal.tooLarge", max / 1024) });
            return;
        }
        try {
            if (outputType === "emoji") {
                const emoji = await interaction.guild.createEmoji({ name: cleanName(name ?? fileName(url)), image, reason: `Steal: ${interaction.user.tag} (${interaction.user.id})` });
                await interaction.reply({ content: t("commands.steal.emoji", emoji.name, `<${emoji.animated ? "a" : ""}:${emoji.name}:${emoji.id}>`) });
            } else {
                const sticker = await interaction.guild.createSticker({ name: name!, description, tags, file: { contents: image, name: basename(new URL(url).pathname) || "sticker.png" }, reason: `Steal: ${interaction.user.tag} (${interaction.user.id})` });
                await interaction.reply({ content: t("commands.steal.sticker", sticker.name) });
            }
        } catch (err) {
            if (err instanceof DiscordRESTError) {
                const full: Partial<Record<number, string>> = {
                    [JSONErrorCodes.TOO_MANY_EMOJI]: t("commands.steal.full.emojis"),
                    [JSONErrorCodes.TOO_MANY_ANIMATED_EMOJI]: t("commands.steal.full.animated"),
                    [JSONErrorCodes.TOO_MANY_STICKERS]: t("commands.steal.full.stickers"),
                };
                const what = full[err.code];
                if (what) {
                    await interaction.reply({ content: t("commands.steal.isFull", what) });
                    return;
                }
            }
            await interaction.reply({ content: t("commands.steal.failed", outputType, `${(err as Error).name}: ${(err as Error).message}`) });
        }
    });
