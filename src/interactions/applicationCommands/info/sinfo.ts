import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import {
    ApplicationCommandOptionTypes,
    ChannelTypes,
    DefaultMessageNotificationLevels,
    ExplicitContentFilterLevels,
    type Guild,
    GuildNSFWLevels,
    type InteractionContent,
    type MessageActionRow,
    MFALevels,
    PremiumTiers,
    VerificationLevels,
} from "oceanic.js";

import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { emojis } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { replaceContent } from "../../../util/Messages.ts";
import { enumName, guildFeatureName } from "../../../util/Names.ts";
import State from "../../../util/State.ts";

import type MaidBoye from "../../../Client.ts";

const dot = emojis.default.dot;
export const Sections = ["server", "members", "channels", "icon", "splash", "discoverySplash", "banner"] as const;
export type Section = typeof Sections[number];

function navButtons(user: string, buttons: Array<[Section, string]>): Array<MessageActionRow> {
    const builder = new ComponentBuilder<MessageActionRow>();
    for (const [section, label] of buttons) builder.addInteractionButton({ customID: State.new(user, "sinfo", "nav").with("section", section).encode(), label, style: ButtonColors.BLURPLE });
    return builder.addInteractionButton({ customID: State.exit(user), label: "Exit", style: ButtonColors.RED }).toJSON();
}

function backButton(user: string): Array<MessageActionRow> {
    return new ComponentBuilder<MessageActionRow>()
        .addInteractionButton({ customID: State.new(user, "sinfo", "nav").with("section", "server").encode(), emoji: ComponentBuilder.emojiToPartial(emojis.default.back, "default"), style: ButtonColors.BLURPLE })
        .addInteractionButton({ customID: State.exit(user), label: "Exit", style: ButtonColors.RED })
        .toJSON();
}

function imageSection(guild: Guild, user: string, name: string, url: (size?: number) => string | null): InteractionContent {
    const embed = makeEmbed(true).setTitle(`Server Info - **${guild.name}**`);
    const full = url();
    if (full === null) embed.setDescription(`This server does not have ${/^[aeiou]/i.test(name) ? "an" : "a"} ${name.toLowerCase()}.`);
    else embed.setImage(full).setDescription(`**${name}**:\n${[512, 1024, 2048, 4096].map(size => `[[${size}]](${url(size)!})`).join("  ")}`);
    return { embeds: embed.toJSON(true), components: backButton(user) };
}

export async function getSection(client: MaidBoye, guild: Guild, user: string, section: Section): Promise<InteractionContent> {
    const icon = guild.iconURL() ?? undefined;
    const title = `Server Info - **${guild.name}**`;
    switch (section) {
        case "server": {
            const owner = guild.ownerID === null ? null : await client.getUser(guild.ownerID);
            const boosts = guild.premiumSubscriptionCount ?? 0;
            return {
                embeds: makeEmbed(true).setTitle(title).setThumbnail(icon ?? "").setDescription([
                    "**Server**:",
                    `${dot} Name: **${guild.name}**`,
                    `${dot} ID: **${guild.id}**`,
                    `${dot} Owner: ${owner === null ? `Unknown (**${guild.ownerID ?? "none"}**)` : `**${owner.tag}** (${owner.id})`}`,
                    `${dot} Creation Date: <t:${Math.floor(guild.createdAt.getTime() / 1000)}:F>`,
                    `${dot} Boosts: **${boosts || "None"}**${boosts ? ` (**${enumName(PremiumTiers, guild.premiumTier)}**)` : ""}`,
                    `${dot} Large: **${guild.large ? "Yes" : "No"}**`,
                    `${dot} Verification Level: **${enumName(VerificationLevels, guild.verificationLevel)}**`,
                    `${dot} 2FA Requirement: **${enumName(MFALevels, guild.mfaLevel)}**`,
                    `${dot} Explicit Content Filter: **${enumName(ExplicitContentFilterLevels, guild.explicitContentFilter)}**`,
                    `${dot} Default Notifications: **${enumName(DefaultMessageNotificationLevels, guild.defaultMessageNotifications)}**`,
                    `${dot} Vanity URL: **${guild.vanityURLCode === null ? "None" : `https://discord.gg/${guild.vanityURLCode}`}**`,
                    `${dot} NSFW level: **${enumName(GuildNSFWLevels, guild.nsfwLevel)}**`,
                    `${dot} Members: **${guild.memberCount}**`,
                    `${dot} Locale: **${guild.preferredLocale || "NONE"}**`,
                    `${dot} Max Members: **${guild.maxMembers?.toLocaleString() ?? "NONE"}**`,
                    "",
                    "**Features**:",
                    guild.features.length === 0 ? `${dot} NONE` : guild.features.map(feature => `${dot} ${guildFeatureName(feature)}`).join("\n"),
                ].join("\n")).toJSON(true),
                components: navButtons(user, [["members", "Members"], ["channels", "Channels"], ["icon", "Icon"], ["splash", "Splash"], ["banner", "Banner"], ["discoverySplash", "Discovery"]]),
            };
        }
        case "members": {
            const members = [...guild.members.values()];
            const bots = members.filter(member => member.bot).length;
            return {
                embeds: makeEmbed(true).setTitle(title).setThumbnail(icon ?? "").setDescription([
                    "**Members**:",
                    `${dot} Total: **${guild.memberCount}**`,
                    // the cache has everyone, but only once the server's members have loaded
                    ...members.length === guild.memberCount ? [`${dot} Humans: **${members.length - bots}**`, `${dot} Bots: **${bots}**`] : [],
                    `${dot} Max: **${guild.maxMembers?.toLocaleString() ?? "NONE"}**`,
                ].join("\n")).toJSON(true),
                components: backButton(user),
            };
        }
        case "channels": {
            const count = (type: ChannelTypes): number => guild.channels.filter(channel => channel.type === type).length;
            const threads = (type: ChannelTypes): number => guild.threads.filter(thread => thread.type === type).length;
            const visible = (id: string): number => guild.channels.filter(channel => channel.permissionsOf(id).has("VIEW_CHANNEL")).length;
            const channel = (id: string | null): string => id === null ? "**NONE**" : `<#${id}>`;
            return {
                embeds: makeEmbed(true).setTitle(title).setThumbnail(icon ?? "").setDescription([
                    "**Channels**:",
                    `${dot} Total: ${guild.channels.size}`,
                    `${dot} Text: ${count(ChannelTypes.GUILD_TEXT)}`,
                    `${dot} Voice: ${count(ChannelTypes.GUILD_VOICE)}`,
                    `${dot} Category: ${count(ChannelTypes.GUILD_CATEGORY)}`,
                    `${dot} News: ${count(ChannelTypes.GUILD_ANNOUNCEMENT)}`,
                    `${dot} Stage: ${count(ChannelTypes.GUILD_STAGE_VOICE)}`,
                    `${dot} Forum: ${count(ChannelTypes.GUILD_FORUM)}`,
                    `${dot} Media: ${count(ChannelTypes.GUILD_MEDIA)}`,
                    "",
                    "**Threads**:",
                    `${dot} Total: ${guild.threads.size}`,
                    `${dot} Announcement: ${threads(ChannelTypes.ANNOUNCEMENT_THREAD)}`,
                    `${dot} Public: ${threads(ChannelTypes.PUBLIC_THREAD)}`,
                    `${dot} Private: ${threads(ChannelTypes.PRIVATE_THREAD)}`,
                    "",
                    "**Visible Channels**",
                    `${dot} You: ${visible(user)}/${guild.channels.size}`,
                    `${dot} Me: ${visible(client.user.id)}/${guild.channels.size}`,
                    "",
                    `${dot} Rules Channel: ${channel(guild.rulesChannelID)}`,
                    `${dot} System Channel: ${channel(guild.systemChannelID)}`,
                    `${dot} Public Updates Channel: ${channel(guild.publicUpdatesChannelID)}`,
                ].join("\n")).toJSON(true),
                components: backButton(user),
            };
        }
        case "icon": return imageSection(guild, user, "Icon", size => guild.iconURL(undefined, size));
        case "splash": return imageSection(guild, user, "Invite Splash", size => guild.splashURL(undefined, size));
        case "discoverySplash": return imageSection(guild, user, "Discovery Splash", size => guild.discoverySplashURL(undefined, size));
        case "banner": return imageSection(guild, user, "Banner", size => guild.bannerURL(undefined, size));
    }
}

export default new Command(import.meta.url, "sinfo")
    .setDescription("Get some information about this server")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "section")
        .setDescription("The section of info to get.")
        .setChoices([
            { name: "Server", value: "server" },
            { name: "Members", value: "members" },
            { name: "Channels", value: "channels" },
            { name: "Icon", value: "icon" },
            { name: "Splash", value: "splash" },
            { name: "Discovery Splash", value: "discoverySplash" },
            { name: "Banner", value: "banner" },
        ]))
    .setValidLocation(ValidLocation.GUILD)
    .setOptionsParser(interaction => ({ section: interaction.data.options.getString<Section>("section") ?? "server" }))
    .setAck("ephemeral-user")
    .setCooldown(3e3)
    .setExecutor(async function (interaction, { section }) {
        await interaction.reply(replaceContent(await getSection(this, interaction.guild, interaction.user.id, section)));
    });
