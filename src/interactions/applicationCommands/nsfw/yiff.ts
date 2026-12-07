import { ApplicationCommandOptionTypes } from "oceanic.js";

import UserConfig from "../../../db/Models/UserConfig.ts";
import Command from "../../../util/cmd/Command.ts";
import { type YiffType, YiffTypes } from "../../../util/Constants.ts";
import { sendGenericImage } from "../../../util/Images.ts";
import { ucwords } from "../../../util/Strings.ts";

export default new Command(import.meta.url, "yiff")
    .setDescription("Y-you know what this is..")
    .setRestrictions("nsfw")
    .setAck("ephemeral-user")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "type")
        .setDescription("The type of yiff to fetch (defaults to guild settings, or user preference, if set)")
        .setChoices(YiffTypes.map(type => ({ name: ucwords(type), value: type }))))
    .setOptionsParser(interaction => ({ type: interaction.data.options.getString<YiffType>("type") ?? null }))
    .setCooldown(1e4)
    .setExecutor(async function (interaction, { type }) {
        await sendGenericImage(interaction, `yiff.${type ?? (await UserConfig.get(interaction.user.id)).preferences.defaultYiffType}`);
    });
