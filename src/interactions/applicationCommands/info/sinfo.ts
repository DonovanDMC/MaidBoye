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

import { t } from "../../../i18n/index.ts";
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
    return builder.addInteractionButton({ customID: State.exit(user), label: t("common.buttons.exit"), style: ButtonColors.RED }).toJSON();
}

function backButton(user: string): Array<MessageActionRow> {
    return new ComponentBuilder<MessageActionRow>()
        .addInteractionButton({ customID: State.new(user, "sinfo", "nav").with("section", "server").encode(), emoji: ComponentBuilder.emojiToPartial(emojis.default.back, "default"), style: ButtonColors.BLURPLE })
        .addInteractionButton({ customID: State.exit(user), label: t("common.buttons.exit"), style: ButtonColors.RED })
        .toJSON();
}

function imageSection(guild: Guild, user: string, name: string, url: (size?: number) => string | null): InteractionContent {
    const embed = makeEmbed(true).setTitle(t("commands.sinfo.title", guild.name));
    const full = url();
    if (full === null) embed.setDescription(t("commands.sinfo.noImage", name));
    else embed.setImage(full).setDescription(`**${name}**:\n${[512, 1024, 2048, 4096].map(size => `[[${size}]](${url(size)!})`).join("  ")}`);
    return { embeds: embed.toJSON(true), components: backButton(user) };
}

export async function getSection(client: MaidBoye, guild: Guild, user: string, section: Section): Promise<InteractionContent> {
    const icon = guild.iconURL() ?? undefined;
    const title = t("commands.sinfo.title", guild.name);
    switch (section) {
        case "server": {
            const owner = guild.ownerID === null ? null : await client.getUser(guild.ownerID);
            const boosts = guild.premiumSubscriptionCount ?? 0;
            return {
                embeds: makeEmbed(true).setTitle(title).setThumbnail(icon ?? "").setDescription([
                    `**${t("commands.sinfo.headings.server")}**:`,
                    `${dot} ${t("commands.sinfo.labels.name")}: **${guild.name}**`,
                    `${dot} ${t("commands.sinfo.labels.id")}: **${guild.id}**`,
                    `${dot} ${t("commands.sinfo.labels.owner")}: ${owner === null ? t("commands.sinfo.labels.unknownOwner", guild.ownerID ?? t("common.none")) : `**${owner.tag}** (${owner.id})`}`,
                    `${dot} ${t("commands.sinfo.labels.created")}: <t:${Math.floor(guild.createdAt.getTime() / 1000)}:F>`,
                    `${dot} ${t("commands.sinfo.labels.boosts")}: **${boosts || t("common.none")}**${boosts ? ` (**${enumName(PremiumTiers, guild.premiumTier)}**)` : ""}`,
                    `${dot} ${t("commands.sinfo.labels.large")}: **${guild.large ? t("common.yes") : t("common.no")}**`,
                    `${dot} ${t("commands.sinfo.labels.verification")}: **${enumName(VerificationLevels, guild.verificationLevel)}**`,
                    `${dot} ${t("commands.sinfo.labels.mfa")}: **${enumName(MFALevels, guild.mfaLevel)}**`,
                    `${dot} ${t("commands.sinfo.labels.contentFilter")}: **${enumName(ExplicitContentFilterLevels, guild.explicitContentFilter)}**`,
                    `${dot} ${t("commands.sinfo.labels.notifications")}: **${enumName(DefaultMessageNotificationLevels, guild.defaultMessageNotifications)}**`,
                    `${dot} ${t("commands.sinfo.labels.vanity")}: **${guild.vanityURLCode === null ? t("common.none") : `https://discord.gg/${guild.vanityURLCode}`}**`,
                    `${dot} ${t("commands.sinfo.labels.nsfw")}: **${enumName(GuildNSFWLevels, guild.nsfwLevel)}**`,
                    `${dot} ${t("commands.sinfo.labels.members")}: **${guild.memberCount}**`,
                    `${dot} ${t("commands.sinfo.labels.locale")}: **${guild.preferredLocale || t("common.none")}**`,
                    `${dot} ${t("commands.sinfo.labels.maxMembers")}: **${guild.maxMembers?.toLocaleString() ?? t("common.none")}**`,
                    "",
                    `**${t("commands.sinfo.headings.features")}**:`,
                    guild.features.length === 0 ? `${dot} ${t("common.none")}` : guild.features.map(feature => `${dot} ${guildFeatureName(feature)}`).join("\n"),
                ].join("\n")).toJSON(true),
                components: navButtons(user, [["members", t("commands.sinfo.sections.members")], ["channels", t("commands.sinfo.sections.channels")], ["icon", t("commands.sinfo.sections.icon")], ["splash", t("commands.sinfo.sections.splash")], ["banner", t("commands.sinfo.sections.banner")], ["discoverySplash", t("commands.sinfo.sections.discovery")]]),
            };
        }
        case "members": {
            const members = [...guild.members.values()];
            const bots = members.filter(member => member.bot).length;
            return {
                embeds: makeEmbed(true).setTitle(title).setThumbnail(icon ?? "").setDescription([
                    `**${t("commands.sinfo.headings.members")}**:`,
                    `${dot} ${t("commands.sinfo.labels.total")}: **${guild.memberCount}**`,
                    // the cache has everyone, but only once the server's members have loaded
                    ...members.length === guild.memberCount ? [`${dot} ${t("commands.sinfo.labels.humans")}: **${members.length - bots}**`, `${dot} ${t("commands.sinfo.labels.bots")}: **${bots}**`] : [],
                    `${dot} ${t("commands.sinfo.labels.max")}: **${guild.maxMembers?.toLocaleString() ?? t("common.none")}**`,
                ].join("\n")).toJSON(true),
                components: backButton(user),
            };
        }
        case "channels": {
            const count = (type: ChannelTypes): number => guild.channels.filter(channel => channel.type === type).length;
            const threads = (type: ChannelTypes): number => guild.threads.filter(thread => thread.type === type).length;
            const visible = (id: string): number => guild.channels.filter(channel => channel.permissionsOf(id).has("VIEW_CHANNEL")).length;
            const channel = (id: string | null): string => id === null ? `**${t("common.none")}**` : `<#${id}>`;
            return {
                embeds: makeEmbed(true).setTitle(title).setThumbnail(icon ?? "").setDescription([
                    `**${t("commands.sinfo.headings.channels")}**:`,
                    `${dot} ${t("commands.sinfo.labels.total")}: ${guild.channels.size}`,
                    `${dot} ${t("commands.sinfo.labels.text")}: ${count(ChannelTypes.GUILD_TEXT)}`,
                    `${dot} ${t("commands.sinfo.labels.voice")}: ${count(ChannelTypes.GUILD_VOICE)}`,
                    `${dot} ${t("commands.sinfo.labels.category")}: ${count(ChannelTypes.GUILD_CATEGORY)}`,
                    `${dot} ${t("commands.sinfo.labels.news")}: ${count(ChannelTypes.GUILD_ANNOUNCEMENT)}`,
                    `${dot} ${t("commands.sinfo.labels.stage")}: ${count(ChannelTypes.GUILD_STAGE_VOICE)}`,
                    `${dot} ${t("commands.sinfo.labels.forum")}: ${count(ChannelTypes.GUILD_FORUM)}`,
                    `${dot} ${t("commands.sinfo.labels.media")}: ${count(ChannelTypes.GUILD_MEDIA)}`,
                    "",
                    `**${t("commands.sinfo.headings.threads")}**:`,
                    `${dot} ${t("commands.sinfo.labels.total")}: ${guild.threads.size}`,
                    `${dot} ${t("commands.sinfo.labels.announcement")}: ${threads(ChannelTypes.ANNOUNCEMENT_THREAD)}`,
                    `${dot} ${t("commands.sinfo.labels.public")}: ${threads(ChannelTypes.PUBLIC_THREAD)}`,
                    `${dot} ${t("commands.sinfo.labels.private")}: ${threads(ChannelTypes.PRIVATE_THREAD)}`,
                    "",
                    `**${t("commands.sinfo.headings.visible")}**`,
                    `${dot} ${t("commands.sinfo.labels.you")}: ${visible(user)}/${guild.channels.size}`,
                    `${dot} ${t("commands.sinfo.labels.me")}: ${visible(client.user.id)}/${guild.channels.size}`,
                    "",
                    `${dot} ${t("commands.sinfo.labels.rules")}: ${channel(guild.rulesChannelID)}`,
                    `${dot} ${t("commands.sinfo.labels.system")}: ${channel(guild.systemChannelID)}`,
                    `${dot} ${t("commands.sinfo.labels.publicUpdates")}: ${channel(guild.publicUpdatesChannelID)}`,
                ].join("\n")).toJSON(true),
                components: backButton(user),
            };
        }
        case "icon": return imageSection(guild, user, t("commands.sinfo.sections.icon"), size => guild.iconURL(undefined, size));
        case "splash": return imageSection(guild, user, t("commands.sinfo.sections.splash"), size => guild.splashURL(undefined, size));
        case "discoverySplash": return imageSection(guild, user, t("commands.sinfo.sections.discoverySplash"), size => guild.discoverySplashURL(undefined, size));
        case "banner": return imageSection(guild, user, t("commands.sinfo.sections.banner"), size => guild.bannerURL(undefined, size));
    }
}

export default new Command(import.meta.url, "sinfo")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.STRING, "section")
        .setChoices([
            { name: t("commands.sinfo.sections.server"), value: "server" },
            { name: t("commands.sinfo.sections.members"), value: "members" },
            { name: t("commands.sinfo.sections.channels"), value: "channels" },
            { name: t("commands.sinfo.sections.icon"), value: "icon" },
            { name: t("commands.sinfo.sections.splash"), value: "splash" },
            { name: t("commands.sinfo.sections.discoverySplash"), value: "discoverySplash" },
            { name: t("commands.sinfo.sections.banner"), value: "banner" },
        ]))
    .setValidLocation(ValidLocation.GUILD)
    .setOptionsParser(interaction => ({ section: interaction.data.options.getString<Section>("section") ?? "server" }))
    .setAck("ephemeral-user")
    .setCooldown(3e3)
    .setExecutor(async function (interaction, { section }) {
        await interaction.reply(replaceContent(await getSection(this, interaction.guild, interaction.user.id, section)));
    });
