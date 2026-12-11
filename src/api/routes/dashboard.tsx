import { DiscordRESTError, JSONErrorCodes, type Guild, type Member, type Webhook as DiscordWebhook } from "oceanic.js";

import AutoPostingEntry, { AutoPostingNSFW, AutoPostingStatus, AutoPostingTypes, ValidAutoPostingTimes } from "../../db/Models/AutoPostingEntry.ts";
import GuildConfig, { GuildWelcomeModifierKeys } from "../../db/Models/GuildConfig.ts";
import LogEvent, { LogEvents } from "../../db/Models/LogEvent.ts";
import ModLog from "../../db/Models/ModLog.ts";
import UserConfig from "../../db/Models/UserConfig.ts";
import Webhook from "../../db/Models/Webhook.ts";
import { tPlain as t } from "../../i18n/index.ts";
import { addCheckMessage, enableAutoposting, enableError } from "../../interactions/applicationCommands/util/autoposting.ts";
import { addLoggingError, enableLogging, eventName } from "../../interactions/applicationCommands/util/logging.ts";
import { Preferences, Settings } from "../../util/ConfigMenu.ts";
import { isLockable } from "../../util/Locks.ts";
import { getLogger } from "../../util/Logger.ts";
import { getAuditLog, recordAudit, type AuditAction } from "../../util/StaffAudit.ts";
import { MAX_WEBHOOKS } from "../../util/WebhookSetup.ts";
import { MAX_WELCOME } from "../../util/Welcome.ts";
import { guildAccess, isStaff } from "../dashboard/Access.ts";
import { html, Page } from "../dashboard/Layout.tsx";
import { applyOptions } from "../dashboard/Options.tsx";
import {
    assignableRoles,
    AuditTab,
    AutopostingTab,
    GuildPage,
    type GuildTab,
    GuildTabs,
    LevelingTab,
    LoggingTab,
    MAX_LEVEL_ROLES,
    ModerationTab,
    ModlogToggles,
    PER_PAGE,
    plainText,
    SettingsTab,
    typeName,
    webhookChannels,
    WelcomeTab,
} from "../dashboard/pages/Guild.tsx";
import { HomePage, LoggedOutPage } from "../dashboard/pages/Home.tsx";
import { MePage } from "../dashboard/pages/Me.tsx";
import { StaffPage } from "../dashboard/pages/Staff.tsx";
import { findUsers, StaffEconomyMatches, StaffEconomyPage } from "../dashboard/pages/StaffEconomy.tsx";
import { dashboardAuth, finishLogin, getSession, logout, type Session, setFlash, startLogin, takeFlash } from "../dashboard/Session.ts";

import type MaidBoye from "../../Client.ts";
import type { Router } from "@yiffy/bun-router";

const log = getLogger("Dashboard");
type Req = Request & { form: URLSearchParams | null; params: Record<string, string>; session: Session };
interface Context { gConfig: GuildConfig; guild: Guild; member: Member; session: Session }

function errorPage(session: Session | null, status: number, text: string): Response {
    return html(Page({ title: t("dashboard.error.title"), session, section: "home", children: (
        <div class="panel">
            <h1 safe>{t("dashboard.error.title")}</h1>
            <p safe>{text}</p>
            <p><a href="/dashboard" safe>{t("dashboard.error.back")}</a></p>
        </div>
    ) }), status);
}

const channelOf = async (webhook: string | null): Promise<string | null> => (webhook === null ? null : (await Webhook.get(webhook))?.channelID ?? null);
const done = (to: string): Response => new Response(null, { status: 303, headers: { Location: to } });
const field = (form: URLSearchParams | null, name: string): string | null => form?.get(name) ?? null;
const page = (req: Request, param = "page"): number => Math.max(1, Math.floor(Number(new URL(req.url).searchParams.get(param) ?? 1)) || 1);

export default function dashboard(router: Router, client: MaidBoye): void {
    // every change is in the server's audit log, the same as one made with a command
    const record = async (ctx: Context, action: AuditAction): Promise<void> => recordAudit(client, ctx.guild.id, ctx.member, action).catch((err: unknown) => {
        log.error(`Failed to record a "${action.type}" in ${ctx.guild.id}:`, err);
    });

    /** Runs the handler if they can manage the server, with a fresh config */
    async function withGuild(req: Req, handler: (ctx: Context) => Promise<Response>): Promise<Response> {
        const access = await guildAccess(client, req.session, req.params.guild!);
        if (!access.ok) return errorPage(req.session, access.reason === "missing" ? 404 : 403, t(`dashboard.error.${access.reason}`));
        return handler({ guild: access.guild, member: access.member, session: req.session, gConfig: await GuildConfig.get(access.guild.id) });
    }

    /** For form posts: shows the result on the tab they came from */
    function guildAction(path: string, tab: GuildTab, handler: (ctx: Context, req: Req) => Promise<[kind: "ok" | "error", text: string]>): void {
        router.new(`/dashboard/guilds/:guild/actions/${path}`, "POST").use(dashboardAuth).handle(async req => withGuild(req, async (ctx) => {
            const [kind, text] = await handler(ctx, req);
            await setFlash(ctx.session, kind, plainText(client, ctx.guild, text));
            return done(`/dashboard/guilds/${ctx.guild.id}/${tab}`);
        }));
    }

    async function createWebhook(ctx: Context, channelID: string, name: string, reason: string): Promise<DiscordWebhook | string> {
        const channel = ctx.guild.channels.get(channelID);
        if (channel === undefined || !webhookChannels(ctx.guild).some(c => c.id === channelID)) return t("dashboard.error.badChannel");
        if (!channel.permissionsOf(client.user.id).has("MANAGE_WEBHOOKS")) return t("dashboard.error.noWebhookPermission", channel.name);
        try {
            const webhook = await client.rest.webhooks.create(channelID, { name, reason: `${reason} (${t("dashboard.name")}: ${ctx.member.tag})` });
            await Webhook.save(webhook, true);
            return webhook;
        } catch (err) {
            if (err instanceof DiscordRESTError && ([JSONErrorCodes.TOO_MANY_WEBHOOKS, JSONErrorCodes.TOO_MANY_GUILD_WEBHOOKS] as Array<number>).includes(err.code)) return t("webhooks.noRoomShort", MAX_WEBHOOKS);
            throw err;
        }
    }

    router.new("/dashboard", "GET").handle(async (req) => {
        const session = await getSession(req);
        return html(session === null ? LoggedOutPage() : HomePage({ client, session, flash: await takeFlash(session) }));
    });
    router.new("/dashboard/login", "GET").handle(startLogin);
    router.new("/dashboard/callback", "GET").handle(async req => finishLogin(req, client));
    router.new("/dashboard/logout", "POST").use(dashboardAuth).handle(async req => logout(req.session));

    router.new("/dashboard/me", "GET").use(dashboardAuth).handle(async req => html(await MePage({ client, session: req.session, flash: await takeFlash(req.session), uConfig: await UserConfig.get(req.session.user.id) })));
    router.new("/dashboard/me/preferences", "POST").use(dashboardAuth).handle(async (req) => {
        const changes = await applyOptions(Preferences.options, await UserConfig.get(req.session.user.id), req.form!);
        await setFlash(req.session, "ok", changes.length === 0 ? t("dashboard.common.noChanges") : t("dashboard.common.saved", changes.length));
        return done("/dashboard/me");
    });

    router.new("/dashboard/staff", "GET").use(dashboardAuth).handle(async (req) => {
        if (!isStaff(req.session)) return errorPage(req.session, 404, t("dashboard.error.missing"));
        return html(await StaffPage({ client, session: req.session, flash: await takeFlash(req.session) }));
    });

    router.new("/dashboard/staff/economy", "GET").use(dashboardAuth).handle(async (req) => {
        if (!isStaff(req.session)) return errorPage(req.session, 404, t("dashboard.error.missing"));
        const query = (new URL(req.url).searchParams.get("user") ?? "").slice(0, 64);
        const ids = findUsers(client, query);
        if (ids.length === 1) return done(`/dashboard/staff/economy/${ids[0]}`);
        if (ids.length !== 0) return html(StaffEconomyMatches({ client, session: req.session, query, ids }));
        await setFlash(req.session, "error", t("dashboard.staff.economy.notFound", query));
        return done("/dashboard/staff");
    });
    router.new("/dashboard/staff/economy/:user", "GET").use(dashboardAuth).handle(async (req) => {
        if (!isStaff(req.session)) return errorPage(req.session, 404, t("dashboard.error.missing"));
        if (!/^\d{15,21}$/.test(req.params.user)) return errorPage(req.session, 404, t("dashboard.error.missing"));
        const { dashboardNSFW: nsfw } = (await UserConfig.get(req.session.user.id)).preferences;
        return html(await StaffEconomyPage({ client, session: req.session, user: req.params.user, page: page(req), itemPage: page(req, "items"), perPage: PER_PAGE, nsfw }));
    });

    router.new("/dashboard/guilds/:guild", "GET").use(dashboardAuth).handle(req => done(`/dashboard/guilds/${encodeURIComponent(req.params.guild)}/settings`));
    router.new("/dashboard/guilds/:guild/:tab", "GET").use(dashboardAuth).handle(async req => withGuild(req, async (ctx) => {
        const tab = req.params.tab as GuildTab;
        if (!GuildTabs.includes(tab)) return errorPage(ctx.session, 404, t("dashboard.error.missing"));
        const flash = await takeFlash(ctx.session);
        const { guild, gConfig, member, session } = ctx;
        let body: JSX.Element;
        switch (tab) {
            case "settings": body = <SettingsTab guild={guild} gConfig={gConfig} session={session} />; break;
            case "autoposting": body = <AutopostingTab guild={guild} session={session} entries={await AutoPostingEntry.getAll(guild.id)} />; break;
            case "logging": body = <LoggingTab guild={guild} session={session} entries={await LogEvent.getAll(guild.id)} />; break;
            case "welcome": body = <WelcomeTab guild={guild} gConfig={gConfig} member={member} session={session} channel={await channelOf(gConfig.welcome.webhookID)} />; break;
            case "leveling": body = <LevelingTab guild={guild} gConfig={gConfig} member={member} session={session} />; break;
            case "moderation": {
                const all = await ModLog.getForGuild(guild.id, "DESC");
                const pages = Math.max(1, Math.ceil(all.length / PER_PAGE)), current = Math.min(page(req), pages);
                body = <ModerationTab client={client} guild={guild} gConfig={gConfig} session={session} channel={await channelOf(gConfig.modlog.webhookID)} cases={all.slice((current - 1) * PER_PAGE, current * PER_PAGE)} page={current} pages={pages} />;
                break;
            }
            case "audit": {
                const current = page(req);
                const { values, total } = await getAuditLog(guild.id, null, current, PER_PAGE);
                body = <AuditTab client={client} guild={guild} entries={values} page={current} pages={Math.max(1, Math.ceil(total / PER_PAGE))} />;
                break;
            }
        }
        return html(GuildPage({ guild, tab, session, flash, children: body }));
    }));

    guildAction("settings", "settings", async (ctx, req) => {
        const changes = await applyOptions(Settings.options, ctx.gConfig, req.form!);
        for (const change of changes) await record(ctx, { type: "setting", setting: change.id, value: change.value });
        return ["ok", changes.length === 0 ? t("dashboard.common.noChanges") : t("dashboard.common.saved", changes.length)];
    });

    guildAction("autoposting/add", "autoposting", async (ctx, req) => {
        // the form sends the number, which is looked up by name so only real ones get through
        const key = AutoPostingTypes[Number(field(req.form, "type"))] as keyof typeof AutoPostingTypes | undefined;
        const time = Number(field(req.form, "time")), channel = field(req.form, "channel") ?? "";
        if (key === undefined || !ValidAutoPostingTimes.includes(time)) return ["error", t("commands.autoposting.badType")];
        const type = AutoPostingTypes[key];
        const target = ctx.guild.channels.get(channel);
        if (target === undefined) return ["error", t("dashboard.error.badChannel")];
        if (AutoPostingNSFW.includes(type) && !(isLockable(target) && target.nsfw)) return ["error", t("commands.autoposting.nsfw", typeName(type))];
        const check = await AutoPostingEntry.canAdd(type, ctx.guild.id, channel);
        if (check !== true) return ["error", addCheckMessage(check, type, channel)];
        const webhook = await createWebhook(ctx, channel, "Maid Boye Auto Posting", t("commands.autoposting.reason", typeName(type)));
        if (typeof webhook === "string") return ["error", webhook];
        await record(ctx, { type: "webhook", command: "autoposting", channel });
        const result = await enableAutoposting.call(client, { guildID: ctx.guild.id, user: { mention: ctx.member.mention } }, channel, webhook, { type, time });
        return ["ok", result.content ?? ""];
    });

    for (const action of ["enable", "disable", "remove"] as const) {
        guildAction(`autoposting/:entry/${action}`, "autoposting", async (ctx, req) => {
            const entry = await AutoPostingEntry.getForGuild(ctx.guild.id, req.params.entry!);
            if (entry === null) return ["error", t("commands.autoposting.gone")];
            const what = { post: entry.type, time: entry.time, channel: entry.channelID };
            if (action === "remove") {
                await entry.delete(client);
                await record(ctx, { type: "autoposting-removed", ...what });
                return ["ok", t("dashboard.guild.autoposting.removed", typeName(entry.type))];
            }
            if (action === "disable") {
                if (entry.status !== AutoPostingStatus.ENABLED) return ["error", t("commands.autoposting.alreadyDisabled")];
                await entry.disable(AutoPostingStatus.DISABLED);
                await record(ctx, { type: "autoposting-disabled", ...what });
                return ["ok", t("dashboard.guild.autoposting.disabled", typeName(entry.type))];
            }
            const error = await enableError(client, entry);
            if (error !== null) return ["error", error];
            await entry.enable();
            await record(ctx, { type: "autoposting-enabled", ...what });
            return ["ok", t("dashboard.guild.autoposting.enabled", typeName(entry.type))];
        });
    }

    guildAction("logging/add", "logging", async (ctx, req) => {
        const eventKey = LogEvents[Number(field(req.form, "event"))] as keyof typeof LogEvents | undefined, channel = field(req.form, "channel") ?? "";
        if (eventKey === undefined) return ["error", t("commands.logging.badEvent")];
        const event = LogEvents[eventKey];
        if (!webhookChannels(ctx.guild).some(c => c.id === channel)) return ["error", t("dashboard.error.badChannel")];
        const error = await addLoggingError(ctx.guild, event, channel);
        if (error !== null) return ["error", error];
        const webhook = await createWebhook(ctx, channel, "Maid Boye Logging", t("commands.logging.reason", eventName(event)));
        if (typeof webhook === "string") return ["error", webhook];
        await record(ctx, { type: "webhook", command: "logging", channel });
        const result = await enableLogging.call(client, { guild: ctx.guild, guildID: ctx.guild.id, user: { mention: ctx.member.mention } }, channel, webhook, { event });
        return ["ok", result.content ?? ""];
    });

    guildAction("logging/:entry/remove", "logging", async (ctx, req) => {
        const entry = await LogEvent.getForGuild(ctx.guild.id, req.params.entry!);
        if (entry === null) return ["error", t("dashboard.guild.logging.gone")];
        await entry.delete(client);
        await record(ctx, { type: "logging-removed", event: entry.event, channel: entry.channelID });
        return ["ok", t("dashboard.guild.logging.removed", eventName(entry.event))];
    });

    guildAction("welcome/messages", "welcome", async (ctx, req) => {
        // browsers send newlines as \r\n
        const join = field(req.form, "join")?.replaceAll("\r\n", "\n").trim() ?? "", leave = field(req.form, "leave")?.replaceAll("\r\n", "\n").trim() ?? "";
        if (join === "" || leave === "") return ["error", t("dashboard.guild.welcome.empty")];
        if (join.length > MAX_WELCOME || leave.length > MAX_WELCOME) return ["error", t("dashboard.guild.welcome.tooLong", MAX_WELCOME)];
        if (join === ctx.gConfig.welcome.joinMessage && leave === ctx.gConfig.welcome.leaveMessage) return ["ok", t("dashboard.common.noChanges")];
        await ctx.gConfig.edit({ welcome_join_message: join, welcome_leave_message: leave });
        await record(ctx, { type: "welcome-set" });
        return ["ok", t("commands.welcome.updated")];
    });

    guildAction("welcome/modifiers", "welcome", async (ctx, req) => {
        const picked = new Set(req.form!.getAll("modifier"));
        let changed = 0;
        for (const key of GuildWelcomeModifierKeys) {
            const value = picked.has(key);
            if (ctx.gConfig.welcome.modifiers.includes(key) === value) continue;
            await ctx.gConfig.setWelcomeModifier(key, value);
            await record(ctx, { type: "welcome-modifier", modifier: key, value });
            changed++;
        }
        return ["ok", changed === 0 ? t("dashboard.common.noChanges") : t("dashboard.common.saved", changed)];
    });

    guildAction("leveling/add", "leveling", async (ctx, req) => {
        const role = ctx.guild.roles.get(field(req.form, "role") ?? ""), level = Number(field(req.form, "level"));
        if (!Number.isInteger(level) || level < 1 || level > 5000) return ["error", t("dashboard.guild.leveling.badLevel")];
        if (ctx.gConfig.levelingRoles.length >= MAX_LEVEL_ROLES) return ["error", t("commands.levelroles.tooMany")];
        // the same checks as /levelroles add, which is why the role list only has these
        if (role === undefined || !assignableRoles(ctx.guild, ctx.member).includes(role)) return ["error", t("dashboard.guild.leveling.badRole")];
        const current = ctx.gConfig.levelingRolesRoleMap[role.id];
        if (current !== undefined) return ["error", current === level ? t("commands.levelroles.alreadySame") : t("commands.levelroles.alreadyOther", current)];
        await ctx.gConfig.addLevelingRole(role.id, level);
        await record(ctx, { type: "levelrole-added", role: role.id, level });
        return ["ok", t("commands.levelroles.added", role.id, level)];
    });

    guildAction("leveling/remove", "leveling", async (ctx, req) => {
        const role = field(req.form, "role") ?? "";
        const current = ctx.gConfig.levelingRolesRoleMap[role];
        if (current === undefined) return ["error", t("commands.levelroles.notAdded")];
        await ctx.gConfig.removeLevelingRole(role);
        await record(ctx, { type: "levelrole-removed", role, level: current });
        return ["ok", t("commands.levelroles.removed", role, current)];
    });

    guildAction("moderation/settings", "moderation", async (ctx, req) => {
        const picked = new Set(req.form!.getAll("setting"));
        const { modlog } = ctx.gConfig;
        const current = { MODLOG_CASE_EDITING_ENABLED: modlog.caseEditingEnabled, MODLOG_CASE_DELETING_ENABLED: modlog.caseDeletingEnabled, MODLOG_MODIFY_OTHERS_CASES_ENABLED: modlog.modifyOthersCasesEnabled };
        let changed = 0;
        for (const key of ModlogToggles) {
            const value = picked.has(key);
            if (current[key] === value) continue;
            await ctx.gConfig.setSetting(key, value);
            await record(ctx, { type: "modlog-setting", setting: key, value });
            changed++;
        }
        return ["ok", changed === 0 ? t("dashboard.common.noChanges") : t("dashboard.common.saved", changed)];
    });
}
