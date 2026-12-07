import { AuditLogActionTypes, DefaultMessageNotificationLevels, ExplicitContentFilterLevels, GuildNSFWLevels, MFALevels, SystemChannelFlags, VerificationLevels } from "oceanic.js";

import { LogEvents } from "../db/Models/LogEvent.ts";
import { findAuditLogEntry } from "../util/AuditLog.ts";
import { getFlags } from "../util/Bits.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { listDiff, sendLog, UpdateLog } from "../util/Logging.ts";
import { enumName, guildFeatureName } from "../util/Names.ts";
import { readableConstant } from "../util/Strings.ts";
import { ms } from "../util/Time.ts";

const channel = (id: string | null | undefined): string => (id ? `<#${id}>` : "None");
const count = (value: number | undefined): string => (value === undefined ? "Unknown" : String(value));

export default defineEvent("guildUpdate", async function guildUpdateEvent(guild, oldGuild) {
    if (oldGuild === null) return;
    await sendLog(this, guild.id, LogEvents.GUILD_UPDATE, async () => {
        const log = new UpdateLog("Server Updated", "server", `Server: **${guild.name}** (${guild.id})`);
        const image = (what: string, now: string | null, before: string | null, url: string | null): void => {
            if (now !== before) log.add(`This server's ${what} was ${now === null ? "removed" : "changed"}.`, [], { image: url ?? undefined });
        };
        log.change("AFK channel", channel(oldGuild.afkChannelID), channel(guild.afkChannelID));
        log.change("AFK timeout", oldGuild.afkTimeout === 0 ? "None" : ms(oldGuild.afkTimeout * 1000, { words: true }), guild.afkTimeout === 0 ? "None" : ms(guild.afkTimeout * 1000, { words: true }));
        image("banner", guild.banner, oldGuild.banner, guild.bannerURL());
        log.change("default message notifications", enumName(DefaultMessageNotificationLevels, oldGuild.defaultMessageNotifications), enumName(DefaultMessageNotificationLevels, guild.defaultMessageNotifications));
        log.change("description", oldGuild.description ?? "None", guild.description ?? "None");
        image("discovery splash", guild.discoverySplash, oldGuild.discoverySplash, guild.discoverySplashURL());
        log.change("explicit content filter", enumName(ExplicitContentFilterLevels, oldGuild.explicitContentFilter), enumName(ExplicitContentFilterLevels, guild.explicitContentFilter));
        log.diff("This server's features were changed.", ...listDiff(guild.features.map(guildFeatureName), oldGuild.features.map(guildFeatureName)));
        image("icon", guild.icon, oldGuild.icon, guild.iconURL());
        log.change("maximum members", count(oldGuild.maxMembers), count(guild.maxMembers));
        log.change("maximum presences", String(oldGuild.maxPresences ?? "Unlimited"), String(guild.maxPresences ?? "Unlimited"));
        log.change("maximum stage video channel users", count(oldGuild.maxStageVideoChannelUsers), count(guild.maxStageVideoChannelUsers));
        log.change("maximum video channel users", count(oldGuild.maxVideoChannelUsers), count(guild.maxVideoChannelUsers));
        log.change("MFA level", enumName(MFALevels, oldGuild.mfaLevel), enumName(MFALevels, guild.mfaLevel));
        log.change("name", oldGuild.name, guild.name);
        log.change("NSFW level", enumName(GuildNSFWLevels, oldGuild.nsfwLevel), enumName(GuildNSFWLevels, guild.nsfwLevel));
        log.change("owner", oldGuild.ownerID ? `<@${oldGuild.ownerID}>` : "Unknown", guild.ownerID ? `<@${guild.ownerID}>` : "Unknown");
        log.change("preferred locale", oldGuild.preferredLocale, guild.preferredLocale);
        if (guild.premiumProgressBarEnabled !== oldGuild.premiumProgressBarEnabled) log.add(`This server's boost progress bar was ${guild.premiumProgressBarEnabled ? "enabled" : "disabled"}.`);
        log.change("public updates channel", channel(oldGuild.publicUpdatesChannelID), channel(guild.publicUpdatesChannelID));
        log.change("rules channel", channel(oldGuild.rulesChannelID), channel(guild.rulesChannelID));
        image("invite splash", guild.splash, oldGuild.splash, guild.splashURL());
        const flags = (value: number): Array<string> => getFlags(SystemChannelFlags, value).map(readableConstant);
        log.diff("This server's system channel flags were changed.", ...listDiff(flags(guild.systemChannelFlags), flags(oldGuild.systemChannelFlags)));
        log.change("system channel", channel(oldGuild.systemChannelID), channel(guild.systemChannelID));
        log.change("vanity URL code", oldGuild.vanityURLCode ?? "None", guild.vanityURLCode ?? "None");
        log.change("verification level", enumName(VerificationLevels, oldGuild.verificationLevel), enumName(VerificationLevels, guild.verificationLevel));
        const screen = guild.welcomeScreen, oldScreen = oldGuild.welcomeScreen;
        if (screen === undefined || oldScreen === undefined) {
            if (screen !== oldScreen) log.add(`This server's welcome screen was ${screen === undefined ? "disabled" : "enabled"}.`);
        } else {
            log.change("welcome screen description", oldScreen.description ?? "None", screen.description ?? "None");
            const line = (ch: { channelID: string; description: string }): string => `#${guild.channels.get(ch.channelID)?.name ?? ch.channelID} - ${ch.description}`;
            log.diff("This server's welcome screen channels were changed.", ...listDiff(screen.welcomeChannels.map(line), oldScreen.welcomeChannels.map(line)));
        }
        log.change("widget channel", channel(oldGuild.widgetChannelID), channel(guild.widgetChannelID));
        if ((guild.widgetEnabled ?? false) !== (oldGuild.widgetEnabled ?? false)) log.add(`This server's widget was ${guild.widgetEnabled ? "enabled" : "disabled"}.`);
        return log.finish(async () => findAuditLogEntry(guild, AuditLogActionTypes.GUILD_UPDATE, entry => entry.targetID === guild.id));
    });
});
