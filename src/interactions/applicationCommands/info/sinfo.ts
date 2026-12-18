import {
    ButtonStyles,
    ChannelTypes,
    type CollapsibleItem,
    ComponentTypes,
    DefaultMessageNotificationLevels,
    ExplicitContentFilterLevels,
    type Guild,
    GuildNSFWLevels,
    type InteractionContent,
    MenuActionItemStyles,
    type MessageActionRow,
    MFALevels,
    PremiumTiers,
    type TextDisplayComponent,
    ThumbnailSizes,
    VerificationLevels,
} from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command, { ValidLocation } from "../../../util/cmd/Command.ts";
import { Colors, emojis } from "../../../util/Constants.ts";
import { v2 } from "../../../util/Messages.ts";
import { enumName, guildFeatureName } from "../../../util/Names.ts";
import State from "../../../util/State.ts";

import type MaidBoye from "../../../Client.ts";

const dot = emojis.default.dot;

const text = (lines: Array<string>): TextDisplayComponent => ({ type: ComponentTypes.TEXT_DISPLAY, content: lines.join("\n") });

export async function serverInfo(client: MaidBoye, guild: Guild, user: string): Promise<InteractionContent> {
    const owner = guild.ownerID === null ? null : await client.getUser(guild.ownerID);
    const boosts = guild.premiumSubscriptionCount ?? 0;
    const icon = guild.iconURL();
    const server = text([
        `## ${t("commands.sinfo.title", guild.name)}`,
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
    ]);

    const members = [...guild.members.values()];
    const bots = members.filter(member => member.bot).length;
    const count = (type: ChannelTypes): number => guild.channels.filter(channel => channel.type === type).length;
    const threads = (type: ChannelTypes): number => guild.threads.filter(thread => thread.type === type).length;
    const visible = (id: string): number => guild.channels.filter(channel => channel.permissionsOf(id).has("VIEW_CHANNEL")).length;
    const channel = (id: string | null): string => id === null ? `**${t("common.none")}**` : `<#${id}>`;

    const images = ([
        ["icon", (size?: number): string | null => guild.iconURL(undefined, size)],
        ["banner", (size?: number): string | null => guild.bannerURL(undefined, size)],
        ["splash", (size?: number): string | null => guild.splashURL(undefined, size)],
        ["discoverySplash", (size?: number): string | null => guild.discoverySplashURL(undefined, size)],
    ] as const).filter(([, url]) => url() !== null).map(([key, url]) => ({ name: t(`commands.sinfo.sections.${key}`), url }));

    const items: Array<CollapsibleItem> = [
        {
            label: t("commands.sinfo.headings.features"),
            components: [text([guild.features.length === 0 ? `${dot} ${t("common.none")}` : guild.features.map(feature => `${dot} ${guildFeatureName(feature)}`).join("\n")])],
        },
        {
            label: t("commands.sinfo.headings.members"),
            components: [text([
                `${dot} ${t("commands.sinfo.labels.total")}: **${guild.memberCount}**`,
                // the cache has everyone, but only once the server's members have loaded
                ...members.length === guild.memberCount ? [`${dot} ${t("commands.sinfo.labels.humans")}: **${members.length - bots}**`, `${dot} ${t("commands.sinfo.labels.bots")}: **${bots}**`] : [],
                `${dot} ${t("commands.sinfo.labels.max")}: **${guild.maxMembers?.toLocaleString() ?? t("common.none")}**`,
            ])],
        },
        {
            label: t("commands.sinfo.headings.channels"),
            components: [text([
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
            ])],
        },
    ];
    // full size links are in the overflow menu, a list of sizes here would cost too much of the 4000 character limit
    for (const { name, url } of images) items.push({
        label: name,
        components: [{ type: ComponentTypes.MEDIA_GALLERY, items: [{ media: { url: url(1024)! }, description: name }] }],
    });

    const row: MessageActionRow = {
        type: ComponentTypes.ACTION_ROW,
        components: [{ type: ComponentTypes.BUTTON, customID: State.exit(user), label: t("common.buttons.exit"), style: ButtonStyles.DANGER }],
    };
    if (images.length !== 0) row.components.push({
        type: ComponentTypes.OVERFLOW_MENU,
        groups: [{ label: t("commands.sinfo.headings.images"), components: images.map(({ name, url }) => ({ type: ComponentTypes.MENU_ACTION_ITEM, label: name, style: MenuActionItemStyles.LINK, url: url(4096)! })) }],
    });

    return v2([
        {
            type: ComponentTypes.CONTAINER,
            accentColor: Colors.bot,
            components: [
                icon === null ? server : { type: ComponentTypes.SECTION, components: [server], accessory: { type: ComponentTypes.THUMBNAIL, media: { url: icon }, size: ThumbnailSizes.MEDIUM } },
                { type: ComponentTypes.SEPARATOR },
                { type: ComponentTypes.COLLAPSIBLE, items },
            ],
        },
        row,
    ]);
}

export default new Command(import.meta.url, "sinfo")
    .setValidLocation(ValidLocation.GUILD)
    .setAck("ephemeral-user")
    .setCooldown(3e3)
    .setExecutor(async function (interaction) {
        await interaction.reply(await serverInfo(this, interaction.guild, interaction.user.id));
    });
