import { ChannelTypes, type Guild, type Member, type Role } from "oceanic.js";

import AutoPostingEntry, { AutoPostingCategories, AutoPostingNSFW, AutoPostingStatus, autoPostingStatusName, AutoPostingTypes, ValidAutoPostingTimes } from "../../../db/Models/AutoPostingEntry.ts";
import { GuildWelcomeModifierKeys } from "../../../db/Models/GuildConfig.ts";
import LogEvent, { LogEvents } from "../../../db/Models/LogEvent.ts";
import { tPlain as t } from "../../../i18n/index.ts";
import { eventName } from "../../../interactions/applicationCommands/util/logging.ts";
import { Settings } from "../../../util/ConfigMenu.ts";
import { aboveRole, unassignable } from "../../../util/Moderation.ts";
import { describeAudit } from "../../../util/StaffAudit.ts";
import { readableConstant } from "../../../util/Strings.ts";
import { MAX_WELCOME, welcomeVariables } from "../../../util/Welcome.ts";
import { ActionButton, Badge, Csrf, e, guildIconURL, Icon, Page, Pager } from "../Layout.tsx";
import { OptionsForm } from "../Options.tsx";

import type MaidBoye from "../../../Client.ts";
import type GuildConfig from "../../../db/Models/GuildConfig.ts";
import type ModLog from "../../../db/Models/ModLog.ts";
import type { AuditEntry } from "../../../util/StaffAudit.ts";
import type { Flash, Session } from "../Session.ts";
import type { PropsWithChildren } from "@kitajs/html";

export const GuildTabs = ["settings", "autoposting", "logging", "welcome", "leveling", "moderation", "audit"] as const;
export type GuildTab = typeof GuildTabs[number];
export const MAX_LEVEL_ROLES = 25;
export const PER_PAGE = 25;

const date = (value: Date): string => value.toISOString().replace("T", " ").slice(0, 16);
export const typeName = (type: AutoPostingTypes): string => readableConstant(AutoPostingTypes[type]);

/** Text channels a webhook can go in, in the order discord shows them */
export function webhookChannels(guild: Guild): Array<{ id: string; name: string }> {
    return guild.channels
        .filter(channel => channel.type === ChannelTypes.GUILD_TEXT || channel.type === ChannelTypes.GUILD_ANNOUNCEMENT)
        .sort((a, b) => a.position - b.position)
        .map(channel => ({ id: channel.id, name: channel.name }));
}

/** Roles both they and the bot are above, that can be given out */
export function assignableRoles(guild: Guild, member: Member): Array<Role> {
    return guild.roles
        .filter(role => !unassignable(role) && aboveRole(member, role) && aboveRole(guild.clientMember, role))
        .sort((a, b) => b.position - a.position);
}

/** Discord's mentions and markdown, as plain text for the page */
export function plainText(client: MaidBoye, guild: Guild, text: string): string {
    return text
        .replaceAll(/<#(\d+)>/g, (_, id: string) => `#${guild.channels.get(id)?.name ?? id}`)
        .replaceAll(/<@&(\d+)>/g, (_, id: string) => `@${guild.roles.get(id)?.name ?? id}`)
        .replaceAll(/<@!?(\d+)>/g, (_, id: string) => `@${client.users.get(id)?.tag ?? id}`)
        .replaceAll(/<t:(\d+)(?::\w)?>/g, (_, time: string) => date(new Date(Number(time) * 1000)))
        .replaceAll(/<a?:(\w+):\d+>/g, ":$1:")
        .replaceAll(/\*\*|__|`/g, "");
}

const channelName = (guild: Guild, id: string | null): string => (id === null ? t("dashboard.common.none") : `#${guild.channels.get(id)?.name ?? id}`);

function ChannelSelect({ guild, name = "channel" }: { guild: Guild; name?: string }): JSX.Element {
    return (
        <select name={name} required>
            {webhookChannels(guild).map(channel => <option value={channel.id} safe>{`#${channel.name}`}</option>)}
        </select>
    );
}

export function GuildPage({ guild, tab, session, flash, children }: PropsWithChildren<{ flash: Flash | null; guild: Guild; session: Session; tab: GuildTab }>): string {
    const base = `/dashboard/guilds/${guild.id}`;
    return Page({
        title: `${guild.name}: ${t(`dashboard.guild.tabs.${tab}`)}`,
        session,
        section: "guild",
        flash,
        children: (
            <>
                <h1>
                    <Icon src={guildIconURL(guild)} small />
                    {" "}
                    {e(guild.name)}
                </h1>
                <div class="layout">
                    <nav class="tabs">
                        {GuildTabs.map(name => <a href={`${base}/${name}`} class={name === tab ? "active" : undefined} safe>{t(`dashboard.guild.tabs.${name}`)}</a>)}
                    </nav>
                    <section>{children}</section>
                </div>
            </>
        ),
    });
}

export function SettingsTab({ guild, gConfig, session }: { gConfig: GuildConfig; guild: Guild; session: Session }): JSX.Element {
    return (
        <>
            <h2 safe>{t("dashboard.guild.tabs.settings")}</h2>
            <OptionsForm session={session} action={`/dashboard/guilds/${guild.id}/actions/settings`} options={Settings.options} config={gConfig} />
        </>
    );
}

export function AutopostingTab({ entries, guild, session }: { entries: Array<AutoPostingEntry>; guild: Guild; session: Session }): JSX.Element {
    const base = `/dashboard/guilds/${guild.id}/actions/autoposting`;
    const nsfwChannels = guild.channels.filter(channel => "nsfw" in channel && channel.nsfw).length;
    return (
        <>
            <h2 safe>{t("dashboard.guild.autoposting.title", entries.length, AutoPostingEntry.MAX_TOTAL)}</h2>
            {entries.length === 0
                ? <p class="muted" safe>{t("dashboard.guild.autoposting.empty")}</p>
                : (
                        <table class="panel">
                            <tr>
                                <th safe>{t("dashboard.guild.autoposting.type")}</th>
                                <th safe>{t("dashboard.guild.autoposting.every")}</th>
                                <th safe>{t("dashboard.common.channel")}</th>
                                <th safe>{t("dashboard.common.status")}</th>
                                <th />
                            </tr>
                            {entries.map(entry => (
                                <tr>
                                    <td safe>{typeName(entry.type)}</td>
                                    <td safe>{t("dashboard.guild.autoposting.minutes", entry.time)}</td>
                                    <td safe>{channelName(guild, entry.channelID)}</td>
                                    <td><Badge on={entry.status === AutoPostingStatus.ENABLED} yes={autoPostingStatusName(entry.status)} no={autoPostingStatusName(entry.status)} /></td>
                                    <td>
                                        {entry.status === AutoPostingStatus.ENABLED
                                            ? <ActionButton session={session} action={`${base}/${entry.id}/disable`} label={t("dashboard.common.disable")} />
                                            : entry.status === AutoPostingStatus.WEBHOOK_DELETED ? "" : <ActionButton session={session} action={`${base}/${entry.id}/enable`} label={t("dashboard.common.enable")} kind="primary" />}
                                        {" "}
                                        <ActionButton session={session} action={`${base}/${entry.id}/remove`} label={t("dashboard.common.remove")} kind="danger" />
                                    </td>
                                </tr>
                            ))}
                        </table>
                    )}
            <h2 safe>{t("dashboard.guild.autoposting.add")}</h2>
            <form method="post" action={`${base}/add`} class="panel row">
                <Csrf session={session} />
                <div>
                    <label safe>{t("dashboard.guild.autoposting.type")}</label>
                    <select name="type" required>
                        {Object.entries(AutoPostingCategories).map(([category, types]) => (
                            <optgroup label={readableConstant(category)}>
                                {types.map(type => <option value={String(type)} safe>{`${typeName(type)}${AutoPostingNSFW.includes(type) ? ` (${t("dashboard.common.nsfw")})` : ""}`}</option>)}
                            </optgroup>
                        ))}
                    </select>
                </div>
                <div>
                    <label safe>{t("dashboard.guild.autoposting.every")}</label>
                    <select name="time" required>{ValidAutoPostingTimes.map(time => <option value={String(time)} safe>{t("dashboard.guild.autoposting.minutes", time)}</option>)}</select>
                </div>
                <div>
                    <label safe>{t("dashboard.common.channel")}</label>
                    <ChannelSelect guild={guild} />
                </div>
                <button type="submit" safe>{t("dashboard.common.add")}</button>
            </form>
            <p class="muted" safe>{t("dashboard.guild.autoposting.note", nsfwChannels)}</p>
        </>
    );
}

export function LoggingTab({ entries, guild, session }: { entries: Array<LogEvent>; guild: Guild; session: Session }): JSX.Element {
    const base = `/dashboard/guilds/${guild.id}/actions/logging`;
    const events = Object.keys(LogEvents).filter(key => Number.isNaN(Number(key))).map(key => LogEvents[key as keyof typeof LogEvents]);
    return (
        <>
            <h2 safe>{t("dashboard.guild.logging.title", entries.length, LogEvent.MAX_EVENTS)}</h2>
            {entries.length === 0
                ? <p class="muted" safe>{t("dashboard.guild.logging.empty")}</p>
                : (
                        <table class="panel">
                            <tr>
                                <th safe>{t("dashboard.guild.logging.event")}</th>
                                <th safe>{t("dashboard.common.channel")}</th>
                                <th />
                            </tr>
                            {entries.map(entry => (
                                <tr>
                                    <td safe>{eventName(entry.event)}</td>
                                    <td safe>{channelName(guild, entry.channelID)}</td>
                                    <td><ActionButton session={session} action={`${base}/${entry.id}/remove`} label={t("dashboard.common.remove")} kind="danger" /></td>
                                </tr>
                            ))}
                        </table>
                    )}
            <h2 safe>{t("dashboard.guild.logging.add")}</h2>
            <form method="post" action={`${base}/add`} class="panel row">
                <Csrf session={session} />
                <div>
                    <label safe>{t("dashboard.guild.logging.event")}</label>
                    <select name="event" required>{events.map(event => <option value={String(event)} safe>{eventName(event)}</option>)}</select>
                </div>
                <div>
                    <label safe>{t("dashboard.common.channel")}</label>
                    <ChannelSelect guild={guild} />
                </div>
                <button type="submit" safe>{t("dashboard.common.add")}</button>
            </form>
        </>
    );
}

export function WelcomeTab({ channel, gConfig, guild, member, session }: { channel: string | null; gConfig: GuildConfig; guild: Guild; member: Member; session: Session }): JSX.Element {
    const { welcome } = gConfig;
    const base = `/dashboard/guilds/${guild.id}/actions/welcome`;
    return (
        <>
            <h2 safe>{t("dashboard.guild.tabs.welcome")}</h2>
            <div class="panel">
                <p>
                    <Badge on={welcome.enabled} />
                    {" "}
                    {welcome.enabled && channel !== null ? e(t("dashboard.guild.welcome.postingIn", channelName(guild, channel))) : e(t("dashboard.guild.welcome.notSetUp"))}
                </p>
            </div>
            <form method="post" action={`${base}/messages`} class="panel">
                <Csrf session={session} />
                <label for="join" safe>{t("dashboard.guild.welcome.join")}</label>
                <textarea id="join" name="join" maxlength={MAX_WELCOME} required safe>{welcome.joinMessage}</textarea>
                <label for="leave" safe>{t("dashboard.guild.welcome.leave")}</label>
                <textarea id="leave" name="leave" maxlength={MAX_WELCOME} required safe>{welcome.leaveMessage}</textarea>
                <p class="muted" safe>{t("dashboard.guild.welcome.variables", Object.keys(welcomeVariables(member)).join(" "))}</p>
                <button type="submit" safe>{t("dashboard.common.save")}</button>
            </form>
            <form method="post" action={`${base}/modifiers`} class="panel">
                <Csrf session={session} />
                <h2 safe>{t("dashboard.guild.welcome.modifiers")}</h2>
                {GuildWelcomeModifierKeys.map(key => (
                    <label>
                        <input type="checkbox" name="modifier" value={key} checked={welcome.modifiers.includes(key)} />
                        {" "}
                        {e(readableConstant(key))}
                    </label>
                ))}
                <button type="submit" safe>{t("dashboard.common.save")}</button>
            </form>
        </>
    );
}

export function LevelingTab({ gConfig, guild, member, session }: { gConfig: GuildConfig; guild: Guild; member: Member; session: Session }): JSX.Element {
    const base = `/dashboard/guilds/${guild.id}/actions/leveling`;
    const roles = [...gConfig.levelingRoles].sort((a, b) => a[1] - b[1]);
    const taken = new Set(roles.map(([role]) => role));
    const available = assignableRoles(guild, member).filter(role => !taken.has(role.id));
    return (
        <>
            <h2 safe>{t("dashboard.guild.leveling.title", roles.length, MAX_LEVEL_ROLES)}</h2>
            <p class="muted" safe>{t("dashboard.guild.leveling.announce", gConfig.settings.announceLevelUp)}</p>
            {roles.length === 0
                ? <p class="muted" safe>{t("dashboard.guild.leveling.empty")}</p>
                : (
                        <table class="panel">
                            <tr>
                                <th safe>{t("dashboard.guild.leveling.role")}</th>
                                <th safe>{t("dashboard.guild.leveling.level")}</th>
                                <th />
                            </tr>
                            {roles.map(([role, level]) => (
                                <tr>
                                    <td safe>{`@${guild.roles.get(role)?.name ?? role}`}</td>
                                    <td safe>{String(level)}</td>
                                    <td>
                                        <form class="inline" method="post" action={`${base}/remove`}>
                                            <Csrf session={session} />
                                            <input type="hidden" name="role" value={role} />
                                            <button class="danger" type="submit" safe>{t("dashboard.common.remove")}</button>
                                        </form>
                                    </td>
                                </tr>
                            ))}
                        </table>
                    )}
            <h2 safe>{t("dashboard.guild.leveling.add")}</h2>
            {available.length === 0
                ? <p class="muted" safe>{t("dashboard.guild.leveling.noRoles")}</p>
                : (
                        <form method="post" action={`${base}/add`} class="panel row">
                            <Csrf session={session} />
                            <div>
                                <label safe>{t("dashboard.guild.leveling.role")}</label>
                                <select name="role" required>{available.map(role => <option value={role.id} safe>{`@${role.name}`}</option>)}</select>
                            </div>
                            <div>
                                <label safe>{t("dashboard.guild.leveling.level")}</label>
                                <input type="number" name="level" min="1" max="5000" value="5" required />
                            </div>
                            <button type="submit" safe>{t("dashboard.common.add")}</button>
                        </form>
                    )}
        </>
    );
}

export const ModlogToggles = ["MODLOG_CASE_EDITING_ENABLED", "MODLOG_CASE_DELETING_ENABLED", "MODLOG_MODIFY_OTHERS_CASES_ENABLED"] as const;

export function ModerationTab({ cases, channel, client, gConfig, guild, page, pages, session }: { cases: Array<ModLog>; channel: string | null; client: MaidBoye; gConfig: GuildConfig; guild: Guild; page: number; pages: number; session: Session }): JSX.Element {
    const base = `/dashboard/guilds/${guild.id}/actions/moderation`;
    const { modlog } = gConfig;
    const current = { MODLOG_CASE_EDITING_ENABLED: modlog.caseEditingEnabled, MODLOG_CASE_DELETING_ENABLED: modlog.caseDeletingEnabled, MODLOG_MODIFY_OTHERS_CASES_ENABLED: modlog.modifyOthersCasesEnabled };
    const user = (id: string | null): string => (id === null ? t("dashboard.common.unknown") : client.users.get(id)?.tag ?? id);
    return (
        <>
            <h2 safe>{t("dashboard.guild.moderation.modlog")}</h2>
            <div class="panel">
                <p>
                    <Badge on={modlog.enabled} />
                    {" "}
                    {modlog.enabled && channel !== null ? e(t("dashboard.guild.moderation.postingIn", channelName(guild, channel))) : e(t("dashboard.guild.moderation.notSetUp"))}
                </p>
                <form method="post" action={`${base}/settings`}>
                    <Csrf session={session} />
                    {ModlogToggles.map(key => (
                        <label>
                            <input type="checkbox" name="setting" value={key} checked={current[key]} />
                            {" "}
                            {e(t(`dashboard.guild.moderation.toggles.${key}`))}
                        </label>
                    ))}
                    <button type="submit" safe>{t("dashboard.common.save")}</button>
                </form>
            </div>
            <h2 safe>{t("dashboard.guild.moderation.cases")}</h2>
            {cases.length === 0
                ? <p class="muted" safe>{t("dashboard.guild.moderation.noCases")}</p>
                : (
                        <table class="panel">
                            <tr>
                                <th>#</th>
                                <th safe>{t("dashboard.guild.moderation.type")}</th>
                                <th safe>{t("dashboard.guild.moderation.target")}</th>
                                <th safe>{t("dashboard.guild.moderation.by")}</th>
                                <th safe>{t("dashboard.guild.moderation.reason")}</th>
                                <th safe>{t("dashboard.common.date")}</th>
                            </tr>
                            {cases.map(entry => (
                                <tr>
                                    <td safe>{String(entry.caseID)}</td>
                                    <td safe>{entry.typeName}</td>
                                    <td safe>{entry.targetID === null ? t("dashboard.common.unknown") : (guild.channels.get(entry.targetID) ? `#${guild.channels.get(entry.targetID)!.name}` : user(entry.targetID))}</td>
                                    <td safe>{user(entry.blameID)}</td>
                                    <td safe>{entry.reason === null ? t("dashboard.common.none") : plainText(client, guild, entry.reason)}</td>
                                    <td class="muted" safe>{date(entry.createdAt)}</td>
                                </tr>
                            ))}
                        </table>
                    )}
            <Pager base={`/dashboard/guilds/${guild.id}/moderation`} page={page} pages={pages} />
        </>
    );
}

export function AuditTab({ client, entries, guild, page, pages }: { client: MaidBoye; entries: Array<AuditEntry>; guild: Guild; page: number; pages: number }): JSX.Element {
    return (
        <>
            <h2 safe>{t("dashboard.guild.tabs.audit")}</h2>
            {entries.length === 0
                ? <p class="muted" safe>{t("dashboard.guild.audit.empty")}</p>
                : (
                        <table class="panel">
                            <tr>
                                <th safe>{t("dashboard.common.date")}</th>
                                <th safe>{t("dashboard.guild.audit.who")}</th>
                                <th safe>{t("dashboard.guild.audit.what")}</th>
                            </tr>
                            {entries.map(entry => (
                                <tr>
                                    <td class="muted" safe>{date(entry.createdAt)}</td>
                                    <td safe>{client.users.get(entry.userID)?.tag ?? entry.userID}</td>
                                    <td>
                                        {e(plainText(client, guild, describeAudit(entry.action)))}
                                        {entry.failed ? (
                                            <>
                                                {" "}
                                                <span class="badge off" safe>{t("dashboard.guild.audit.failed")}</span>
                                            </>
                                        ) : ""}
                                    </td>
                                </tr>
                            ))}
                        </table>
                    )}
            <Pager base={`/dashboard/guilds/${guild.id}/audit`} page={page} pages={pages} />
        </>
    );
}
