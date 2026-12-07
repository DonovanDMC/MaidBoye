import { ApplicationCommandOptionTypes, type MessageActionRow } from "oceanic.js";

import { Icons } from "../Constants.ts";
import { makeEmbed } from "../Embeds.ts";
import { getReactionImage, isNSFW, type ReactionType, sourceRow } from "../Images.ts";

import Command, { ValidLocation } from "./Command.ts";

import type { JSONResponse } from "yiffy";

export type ActionImage =
    | { type: "static"; url: string }
    | { reaction: ReactionType; type: "reaction" }
    | { always?: boolean; get: () => Promise<JSONResponse>; type: "yiffy" };

export interface ActionOptions {
    cooldown?: number;
    description: string;
    footer?: string;
    image?: ActionImage;
    location?: ValidLocation;
    name: string;
    option: string;
    strings: (author: string, text: string) => Array<string>;
    title: string;
}

export function actionCommand(file: string, opts: ActionOptions): Command<{ text: string }, boolean, false, ValidLocation> {
    const settingImage = opts.image !== undefined && (opts.image.type === "reaction" || (opts.image.type === "yiffy" && !opts.image.always));
    return new Command(file, opts.name)
        .setDescription(opts.description)
        .setValidLocation(opts.location ?? ValidLocation.GUILD)
        .setCooldown(opts.cooldown ?? 0)
        .setGuildLookup(settingImage)
        .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "text").setDescription(opts.option).setRequired())
        .setOptionsParser(interaction => ({ text: interaction.data.options.getString("text", true) }))
        .setExecutor(async function (interaction, { text }, gConfig) {
            const strings = opts.strings(`<@${interaction.user.id}>`, text);
            const embed = makeEmbed(true, interaction.user)
                .setTitle(opts.title)
                .setDescription(strings[Math.floor(Math.random() * strings.length)]!);
            if (opts.footer) embed.setFooter(opts.footer, Icons.bot);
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
