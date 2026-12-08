import { ApplicationCommandOptionTypes, type MessageActionRow } from "oceanic.js";

import { findText, t } from "../../i18n/index.ts";
import { Icons } from "../Constants.ts";
import { makeEmbed } from "../Embeds.ts";
import { getReactionImage, isNSFW, type ReactionType, sourceRow } from "../Images.ts";

import Command, { ValidLocation } from "./Command.ts";

import type actions from "../../i18n/en/commands/actions.ts";
import type { JSONResponse } from "yiffy";

export type ActionName = keyof typeof actions;
export type ActionImage =
    | { type: "static"; url: string }
    | { reaction: ReactionType; type: "reaction" }
    | { always?: boolean; get: () => Promise<JSONResponse>; type: "yiffy" };

export interface ActionOptions {
    cooldown?: number;
    image?: ActionImage;
    location?: ValidLocation;
    name: ActionName;
    // defaults to commands.<name>.title
    title?: string;
}

export function actionCommand(file: string, opts: ActionOptions): Command<{ text: string }, boolean, false, ValidLocation> {
    const settingImage = opts.image !== undefined && (opts.image.type === "reaction" || (opts.image.type === "yiffy" && !opts.image.always));
    return new Command(file, opts.name)
        .setValidLocation(opts.location ?? ValidLocation.GUILD)
        .setCooldown(opts.cooldown ?? 0)
        .setGuildLookup(settingImage)
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "text").setRequired())
        .setOptionsParser(interaction => ({ text: interaction.data.options.getString("text", true) }))
        .setExecutor(async function (interaction, { text }, gConfig) {
            const strings = t(`commands.${opts.name}.strings`, `<@${interaction.user.id}>`, text);
            const embed = makeEmbed(true, interaction.user)
                .setTitle(opts.title ?? t(`commands.${opts.name}.title`))
                .setDescription(strings[Math.floor(Math.random() * strings.length)]!);
            const footer = findText(`commands.${opts.name}.footer`);
            if (footer !== undefined) embed.setFooter(footer, Icons.bot);
            const components: Array<MessageActionRow> = [];
            const image = opts.image;
            if (image !== undefined && (!settingImage || gConfig?.settings.commandImages)) {
                switch (image.type) {
                    case "static": {
                        embed.setImage(image.url);
                        break;
                    }
                    case "reaction": {
                        const { url, source } = await getReactionImage(image.reaction, isNSFW(interaction.channel));
                        embed.setImage(url);
                        if (source) components.push(sourceRow(source));
                        break;
                    }
                    case "yiffy": {
                        embed.setImage((await image.get()).url);
                        break;
                    }
                }
            }
            await interaction.reply({ embeds: embed.toJSON(true), components });
        });
}
