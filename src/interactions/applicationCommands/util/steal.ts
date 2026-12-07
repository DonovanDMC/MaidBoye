import { basename } from "node:path";

import { ApplicationCommandOptionTypes, DiscordRESTError, JSONErrorCodes } from "oceanic.js";

import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { proxiedFetch, readBody } from "../../../util/req/Proxy.ts";
import { validateURL } from "../../../util/Strings.ts";

const MAX_EMOJI = 256 * 1024;
const MAX_STICKER = 512 * 1024;
const EMOJI = /<(a)?:(\w{2,32}):(\d{15,21})>/;

const inputOptions = (type: "emoji" | "sticker", fileDescription: string): Array<InstanceType<typeof Command.Option>> => [
    new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "emoji-or-url").setDescription(`Create ${type === "emoji" ? "an emoji" : "a sticker"} from an emoji or url`)
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "emoji-or-url").setDescription("The emoji or url to use").setRequired()),
    new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "file").setDescription(`Create ${type === "emoji" ? "an emoji" : "a sticker"} from a file`)
        .addOption(new Command.Option(ApplicationCommandOptionTypes.ATTACHMENT, "file").setDescription(fileDescription).setRequired()),
];

const stickerOptions = (): Array<InstanceType<typeof Command.Option>> => [
    new Command.Option(ApplicationCommandOptionTypes.STRING, "name").setDescription("The name for the sticker").setMinMax(2, 30).setRequired(),
    new Command.Option(ApplicationCommandOptionTypes.STRING, "tags").setDescription("The tags (built-in emoji names) for the sticker, comma separated").setMinMax(2, 200).setRequired(),
    new Command.Option(ApplicationCommandOptionTypes.STRING, "description").setDescription("The description for the sticker").setMinMax(2, 100),
];

const emojiName = (): InstanceType<typeof Command.Option> => new Command.Option(ApplicationCommandOptionTypes.STRING, "name").setDescription("The name for the emoji (default: original emoji name or filename)");

function cleanName(name: string): string {
    const clean = name.replaceAll(/\W+/g, "_").replaceAll(/^_+|_+$/g, "").slice(0, 32);
    return clean.length < 2 ? "unnamed" : clean;
}

function fileName(url: string): string {
    return basename(new URL(url).pathname).replace(/\.[^.]+$/, "");
}

export default new Command(import.meta.url, "steal")
    .setDescription("Steal an emoji for this server, or create one from a url")
    .setPermissions("user", "MANAGE_GUILD_EXPRESSIONS")
    .setPermissions("bot", "MANAGE_GUILD_EXPRESSIONS")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND_GROUP, "emoji").setDescription("Create an emoji from an emoji, url, or file")
        .addOptions(inputOptions("emoji", "The file to use").map(option => option.addOption(emojiName()))))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND_GROUP, "sticker").setDescription("Create a sticker from an emoji, url, or file")
        .addOptions(inputOptions("sticker", "The file to use (512kb max)").map(option => option.addOptions(stickerOptions()))))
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
            await interaction.reply({ content: "H-hey! A valid emoji, url, or file is required.." });
            return;
        }
        const max = outputType === "emoji" ? MAX_EMOJI : MAX_STICKER;
        const res = await proxiedFetch(url).catch(() => null);
        if (res?.status !== 200 || !res.headers.get("content-type")?.startsWith("image/")) {
            await res?.body?.cancel().catch(() => null);
            await interaction.reply({ content: `I-I couldn't get an image from "${url}".. (${res ? `${res.status} ${res.headers.get("content-type") ?? "no content type"}` : "the request failed"})` });
            return;
        }
        const image = await readBody(res, max);
        if (image === null) {
            await interaction.reply({ content: `H-hey! The file was too large, please try again with a smaller file..\n(${max / 1024}kb or less)` });
            return;
        }
        try {
            if (outputType === "emoji") {
                const emoji = await interaction.guild.createEmoji({ name: cleanName(name ?? fileName(url)), image, reason: `Steal: ${interaction.user.tag} (${interaction.user.id})` });
                await interaction.reply({ content: `Successfully created the emoji **${emoji.name}** <${emoji.animated ? "a" : ""}:${emoji.name}:${emoji.id}>` });
            } else {
                const sticker = await interaction.guild.createSticker({ name: name!, description, tags, file: { contents: image, name: basename(new URL(url).pathname) || "sticker.png" }, reason: `Steal: ${interaction.user.tag} (${interaction.user.id})` });
                await interaction.reply({ content: `Successfully created the sticker **${sticker.name}**` });
            }
        } catch (err) {
            if (err instanceof DiscordRESTError) {
                const full: Partial<Record<number, string>> = {
                    [JSONErrorCodes.TOO_MANY_EMOJI]: "emojis",
                    [JSONErrorCodes.TOO_MANY_ANIMATED_EMOJI]: "animated emojis",
                    [JSONErrorCodes.TOO_MANY_STICKERS]: "stickers",
                };
                if (full[err.code]) {
                    await interaction.reply({ content: `H-hey! This server already has the maximum amount of ${full[err.code]}..` });
                    return;
                }
            }
            await interaction.reply({ content: `H-hey! An error occured while creating the ${outputType}..\n\`${(err as Error).name}: ${(err as Error).message}\`` });
        }
    });
