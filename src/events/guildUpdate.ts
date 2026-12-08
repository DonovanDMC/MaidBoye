import { AuditLogActionTypes, DefaultMessageNotificationLevels, ExplicitContentFilterLevels, GuildNSFWLevels, MFALevels, SystemChannelFlags, VerificationLevels } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { t } from "../i18n/index.ts";
import { findAuditLogEntry } from "../util/AuditLog.ts";
import { getFlags } from "../util/Bits.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { listDiff, sendLog, UpdateLog } from "../util/Logging.ts";
import { enumName, guildFeatureName } from "../util/Names.ts";
import { readableConstant } from "../util/Strings.ts";
import { ms } from "../util/Time.ts";

const channel = (id: string | null | undefined): string => (id ? `<#${id}>` : t("logs.values.none"));
const count = (value: number | undefined): string => (value === undefined ? t("logs.values.unknown") : String(value));

export default defineEvent("guildUpdate", async function guildUpdateEvent(guild, oldGuild) {
    if (oldGuild === null) return;
    await sendLog(this, guild.id, LogEvents.GUILD_UPDATE, async () => {
        const log = new UpdateLog(t("logs.titles.serverUpdated"), t("logs.nouns.server"), `${t("logs.labels.server")}: **${guild.name}** (${guild.id})`);
        const image = (what: string, now: string | null, before: string | null, url: string | null): void => {
            if (now !== before) log.add(t("logs.imageChanged", t("logs.nouns.server"), what, now === null), [], { image: url ?? undefined });
        };
        log.change(t("logs.fields.afkChannel"), channel(oldGuild.afkChannelID), channel(guild.afkChannelID));
        log.change(t("logs.fields.afkTimeout"), oldGuild.afkTimeout === 0 ? t("logs.values.none") : ms(oldGuild.afkTimeout * 1000, { words: true }), guild.afkTimeout === 0 ? t("logs.values.none") : ms(guild.afkTimeout * 1000, { words: true }));
        image(t("logs.fields.banner"), guild.banner, oldGuild.banner, guild.bannerURL());
        log.change(t("logs.fields.defaultMessageNotifications"), enumName(DefaultMessageNotificationLevels, oldGuild.defaultMessageNotifications), enumName(DefaultMessageNotificationLevels, guild.defaultMessageNotifications));
        log.change(t("logs.fields.description"), oldGuild.description ?? t("logs.values.none"), guild.description ?? t("logs.values.none"));
        image(t("logs.fields.discoverySplash"), guild.discoverySplash, oldGuild.discoverySplash, guild.discoverySplashURL());
        log.change(t("logs.fields.explicitContentFilter"), enumName(ExplicitContentFilterLevels, oldGuild.explicitContentFilter), enumName(ExplicitContentFilterLevels, guild.explicitContentFilter));
        log.diff(t("logs.server.features"), ...listDiff(guild.features.map(guildFeatureName), oldGuild.features.map(guildFeatureName)));
        image(t("logs.fields.icon"), guild.icon, oldGuild.icon, guild.iconURL());
        log.change(t("logs.fields.maximumMembers"), count(oldGuild.maxMembers), count(guild.maxMembers));
        log.change(t("logs.fields.maximumPresences"), String(oldGuild.maxPresences ?? t("logs.values.unlimited")), String(guild.maxPresences ?? t("logs.values.unlimited")));
        log.change(t("logs.fields.maximumStageVideoChannelUsers"), count(oldGuild.maxStageVideoChannelUsers), count(guild.maxStageVideoChannelUsers));
        log.change(t("logs.fields.maximumVideoChannelUsers"), count(oldGuild.maxVideoChannelUsers), count(guild.maxVideoChannelUsers));
        log.change(t("logs.fields.mfaLevel"), enumName(MFALevels, oldGuild.mfaLevel), enumName(MFALevels, guild.mfaLevel));
        log.change(t("logs.fields.name"), oldGuild.name, guild.name);
        log.change(t("logs.fields.nsfwLevel"), enumName(GuildNSFWLevels, oldGuild.nsfwLevel), enumName(GuildNSFWLevels, guild.nsfwLevel));
        log.change(t("logs.fields.owner"), oldGuild.ownerID ? `<@${oldGuild.ownerID}>` : t("logs.values.unknown"), guild.ownerID ? `<@${guild.ownerID}>` : t("logs.values.unknown"));
        log.change(t("logs.fields.preferredLocale"), oldGuild.preferredLocale, guild.preferredLocale);
        if (guild.premiumProgressBarEnabled !== oldGuild.premiumProgressBarEnabled) log.add(t("logs.server.progressBar", guild.premiumProgressBarEnabled));
        log.change(t("logs.fields.publicUpdatesChannel"), channel(oldGuild.publicUpdatesChannelID), channel(guild.publicUpdatesChannelID));
        log.change(t("logs.fields.rulesChannel"), channel(oldGuild.rulesChannelID), channel(guild.rulesChannelID));
        image(t("logs.fields.inviteSplash"), guild.splash, oldGuild.splash, guild.splashURL());
        const flags = (value: number): Array<string> => getFlags(SystemChannelFlags, value).map(readableConstant);
        log.diff(t("logs.server.systemFlags"), ...listDiff(flags(guild.systemChannelFlags), flags(oldGuild.systemChannelFlags)));
        log.change(t("logs.fields.systemChannel"), channel(oldGuild.systemChannelID), channel(guild.systemChannelID));
        log.change(t("logs.fields.vanityUrlCode"), oldGuild.vanityURLCode ?? t("logs.values.none"), guild.vanityURLCode ?? t("logs.values.none"));
        log.change(t("logs.fields.verificationLevel"), enumName(VerificationLevels, oldGuild.verificationLevel), enumName(VerificationLevels, guild.verificationLevel));
        const screen = guild.welcomeScreen, oldScreen = oldGuild.welcomeScreen;
        if (screen === undefined || oldScreen === undefined) {
            if (screen !== oldScreen) log.add(t("logs.server.welcomeScreen", screen !== undefined));
        } else {
            log.change(t("logs.fields.welcomeScreenDescription"), oldScreen.description ?? t("logs.values.none"), screen.description ?? t("logs.values.none"));
            const line = (ch: { channelID: string; description: string }): string => `#${guild.channels.get(ch.channelID)?.name ?? ch.channelID} - ${ch.description}`;
            log.diff(t("logs.server.welcomeChannels"), ...listDiff(screen.welcomeChannels.map(line), oldScreen.welcomeChannels.map(line)));
        }
        log.change(t("logs.fields.widgetChannel"), channel(oldGuild.widgetChannelID), channel(guild.widgetChannelID));
        if ((guild.widgetEnabled ?? false) !== (oldGuild.widgetEnabled ?? false)) log.add(t("logs.server.widget", guild.widgetEnabled ?? false));
        return log.finish(async () => findAuditLogEntry(guild, AuditLogActionTypes.GUILD_UPDATE, entry => entry.targetID === guild.id));
    });
});
