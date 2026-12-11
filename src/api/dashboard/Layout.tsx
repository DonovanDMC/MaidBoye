import Config from "../../config/Config.ts";
import { tPlain as t } from "../../i18n/index.ts";

import type { Flash, Session } from "./Session.ts";
import type { PropsWithChildren } from "@kitajs/html";

// kitajs only escapes children with `safe`, so anything not written here goes through it or e()
export const e = (value: string | number): string => Bun.escapeHTML(String(value));

const CSS = `
:root { --bg: #1e2124; --panel: #2c2f33; --line: #3a3e44; --text: #f2f2ea; --muted: #a3a6aa; --accent: #b98bff; --ok: #57f287; --bad: #ed4245; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--text); font: 15px/1.5 system-ui, sans-serif; }
a { color: var(--accent); }
header { display: flex; align-items: center; gap: 1.5rem; padding: .75rem 1.5rem; background: var(--panel); border-bottom: 1px solid var(--line); }
header .brand { font-weight: 700; color: var(--text); text-decoration: none; }
header nav { display: flex; gap: 1rem; flex: 1; }
header nav a { color: var(--muted); text-decoration: none; }
header nav a:hover, header nav a.active { color: var(--text); }
.who { display: flex; align-items: center; gap: .5rem; }
main { max-width: 1100px; margin: 0 auto; padding: 1.5rem; }
h1 { margin: 0 0 1rem; font-size: 1.6rem; }
h2 { margin: 1.5rem 0 .5rem; font-size: 1.2rem; }
.muted { color: var(--muted); }
.panel { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 1rem 1.25rem; margin-bottom: 1rem; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: .75rem; }
.card { display: flex; align-items: center; gap: .75rem; padding: .75rem; background: var(--panel); border: 1px solid var(--line); border-radius: 8px; color: var(--text); text-decoration: none; }
.card:hover { border-color: var(--accent); }
.card.dim { opacity: .6; }
img.icon { width: 40px; height: 40px; border-radius: 50%; background: var(--line); flex: none; }
img.icon.small { width: 28px; height: 28px; }
.layout { display: grid; grid-template-columns: 200px 1fr; gap: 1.5rem; }
.tabs { display: flex; flex-direction: column; gap: .25rem; }
.tabs a { padding: .4rem .75rem; border-radius: 6px; color: var(--muted); text-decoration: none; }
.tabs a.active, .tabs a:hover { background: var(--panel); color: var(--text); }
table { width: 100%; border-collapse: collapse; }
th, td { text-align: left; padding: .45rem .5rem; border-bottom: 1px solid var(--line); vertical-align: top; }
th { color: var(--muted); font-weight: 600; }
.row { display: flex; flex-wrap: wrap; gap: .5rem; align-items: end; }
label { display: block; margin: .5rem 0 .25rem; font-weight: 600; }
.option { padding: .75rem 0; border-bottom: 1px solid var(--line); }
.option:last-child { border-bottom: 0; }
.option p { margin: .15rem 0 .4rem; }
input[type=text], input[type=number], select, textarea { background: var(--bg); color: var(--text); border: 1px solid var(--line); border-radius: 6px; padding: .4rem .5rem; font: inherit; }
textarea { width: 100%; min-height: 6rem; }
button { background: var(--accent); color: #111; border: 0; border-radius: 6px; padding: .45rem .9rem; font: inherit; font-weight: 600; cursor: pointer; }
button.secondary { background: var(--line); color: var(--text); }
button.danger { background: var(--bad); color: #fff; }
button:disabled { opacity: .5; cursor: default; }
form.inline { display: inline; }
.flash { padding: .6rem 1rem; border-radius: 6px; margin-bottom: 1rem; }
.flash.ok { background: #1f3b2a; border: 1px solid var(--ok); }
.flash.error { background: #3d1f20; border: 1px solid var(--bad); }
.badge { display: inline-block; padding: 0 .45rem; border-radius: 4px; font-size: .8rem; background: var(--line); }
.badge.on { background: #1f3b2a; color: var(--ok); }
.badge.off { background: #3d1f20; color: var(--bad); }
.stats { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: .75rem; }
.stat { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: .75rem 1rem; }
.stat b { display: block; font-size: 1.4rem; }
.pager { display: flex; gap: 1rem; margin-top: .75rem; }
@media (max-width: 760px) { .layout { grid-template-columns: 1fr; } .tabs { flex-direction: row; flex-wrap: wrap; } }
`;

/** No scripts at all, everything is plain forms */
export const CSP = "default-src 'none'; img-src https://cdn.discordapp.com https://images.yiff.space; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";

export function html(body: string, status = 200): Response {
    return new Response(body, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": CSP, "Cache-Control": "no-store" } });
}

// images.yiff.space keeps up with avatar changes itself, the same as in YiffSpace/Gem
export const avatarURL = (id: string): string => `https://images.yiff.space/avatar/discord/${id}`;
export const guildIconURL = (guild: { icon: string | null; id: string }): string | null => (guild.icon === null ? null : `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=64`);

export function Icon({ src, small = false }: { small?: boolean; src: string | null }): JSX.Element {
    return src === null ? <span class={small ? "icon small" : "icon"} /> : <img class={small ? "icon small" : "icon"} src={src} alt="" />;
}

/** Every form needs this */
export function Csrf({ session }: { session: Session }): JSX.Element {
    return <input type="hidden" name="_csrf" value={session.csrf} />;
}

/** A form that's only a button, for actions like remove */
export function ActionButton({ session, action, label, kind = "secondary" }: { action: string; kind?: "danger" | "secondary" | "primary"; label: string; session: Session }): JSX.Element {
    return (
        <form class="inline" method="post" action={action}>
            <Csrf session={session} />
            <button class={kind === "primary" ? undefined : kind} type="submit" safe>{label}</button>
        </form>
    );
}

export function Badge({ on, yes = t("dashboard.common.on"), no = t("dashboard.common.off") }: { no?: string; on: boolean; yes?: string }): JSX.Element {
    return <span class={on ? "badge on" : "badge off"} safe>{on ? yes : no}</span>;
}

/** With more than one on a page, param tells them apart and keep holds the others' pages */
export function Pager({ base, page, pages, param = "page", keep = {} }: { base: string; keep?: Record<string, number>; page: number; pages: number; param?: string }): JSX.Element {
    if (pages <= 1) return <></>;
    const href = (to: number): string => `${base}?${new URLSearchParams(Object.entries({ ...keep, [param]: to }).map(([k, v]): [string, string] => [k, String(v)])).toString()}`;
    return (
        <div class="pager">
            {page > 1 ? <a href={href(page - 1)} safe>{t("dashboard.common.previous")}</a> : ""}
            <span class="muted" safe>{t("dashboard.common.page", page, pages)}</span>
            {page < pages ? <a href={href(page + 1)} safe>{t("dashboard.common.next")}</a> : ""}
        </div>
    );
}

type Section = "home" | "me" | "staff" | "guild";
export function Page({ title, session, section, flash = null, children }: PropsWithChildren<{ flash?: Flash | null; section: Section; session: Session | null; title: string }>): string {
    const link = (href: string, name: Section, text: string): JSX.Element => <a href={href} class={section === name ? "active" : undefined} safe>{text}</a>;
    return (
        <>
            {"<!DOCTYPE html>"}
            <html lang="en">
                <head>
                    <meta charset="utf-8" />
                    <meta name="viewport" content="width=device-width, initial-scale=1" />
                    <meta name="referrer" content="no-referrer" />
                    <title safe>{`${title} - ${t("dashboard.name")}`}</title>
                    <style>{CSS}</style>
                </head>
                <body>
                    <header>
                        <a class="brand" href="/dashboard" safe>{t("dashboard.name")}</a>
                        <nav>
                            {session === null
                                ? ""
                                : (
                                        <>
                                            {link("/dashboard", "home", t("dashboard.nav.servers"))}
                                            {link("/dashboard/me", "me", t("dashboard.nav.me"))}
                                            {Config.developers.includes(session.user.id) ? link("/dashboard/staff", "staff", t("dashboard.nav.staff")) : ""}
                                        </>
                                    )}
                        </nav>
                        {session === null
                            ? <a href="/dashboard/login" safe>{t("dashboard.nav.login")}</a>
                            : (
                                    <div class="who">
                                        <Icon src={avatarURL(session.user.id)} small />
                                        <span safe>{session.user.name}</span>
                                        <ActionButton session={session} action="/dashboard/logout" label={t("dashboard.nav.logout")} />
                                    </div>
                                )}
                    </header>
                    <main>
                        {flash === null ? "" : <div class={`flash ${flash.kind}`} safe>{flash.text}</div>}
                        {children}
                    </main>
                </body>
            </html>
        </>
    ) as string;
}
