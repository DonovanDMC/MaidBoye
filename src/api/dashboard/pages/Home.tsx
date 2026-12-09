import { tPlain as t } from "../../../i18n/index.ts";
import { Links } from "../../../util/Constants.ts";
import { guildIconURL, Icon, Page } from "../Layout.tsx";

import type MaidBoye from "../../../Client.ts";
import type { Flash, Session } from "../Session.ts";

export function LoggedOutPage(): string {
    return Page({
        title: t("dashboard.home.title"),
        session: null,
        section: "home",
        children: (
            <div class="panel">
                <h1 safe>{t("dashboard.home.welcome")}</h1>
                <p safe>{t("dashboard.home.loginPrompt")}</p>
                <p><a href="/dashboard/login" safe>{t("dashboard.nav.login")}</a></p>
            </div>
        ),
    });
}

export function HomePage({ client, flash, session }: { client: MaidBoye; flash: Flash | null; session: Session }): string {
    const manageable = session.guilds.filter(guild => guild.manage).sort((a, b) => a.name.localeCompare(b.name));
    const joined = manageable.filter(guild => client.guilds.has(guild.id));
    const others = manageable.filter(guild => !client.guilds.has(guild.id));
    return Page({
        title: t("dashboard.home.title"),
        session,
        section: "home",
        flash,
        children: (
            <>
                <h1 safe>{t("dashboard.home.hello", session.user.name)}</h1>
                <h2 safe>{t("dashboard.home.manage")}</h2>
                {joined.length === 0
                    ? <p class="muted" safe>{t("dashboard.home.noneJoined")}</p>
                    : (
                            <div class="grid">
                                {joined.map(guild => (
                                    <a class="card" href={`/dashboard/guilds/${guild.id}/settings`}>
                                        <Icon src={guildIconURL(guild)} />
                                        <span safe>{guild.name}</span>
                                    </a>
                                ))}
                            </div>
                        )}
                {others.length === 0
                    ? ""
                    : (
                            <>
                                <h2 safe>{t("dashboard.home.invite")}</h2>
                                <div class="grid">
                                    {others.map(guild => (
                                        <a class="card dim" href={`${Links.invite}?guild=${guild.id}`}>
                                            <Icon src={guildIconURL(guild)} />
                                            <span safe>{guild.name}</span>
                                        </a>
                                    ))}
                                </div>
                            </>
                        )}
                <p class="muted" safe>{t("dashboard.home.refresh")}</p>
            </>
        ),
    });
}
