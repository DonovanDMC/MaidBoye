import Vote from "../../../db/Models/Vote.ts";
import Redis, { scanKeys } from "../../../db/Redis.ts";
import { tPlain as t } from "../../../i18n/index.ts";
import { getCoinLeaderboard } from "../../../util/Economy.ts";
import { dayKey } from "../../../util/GuildCleanup.ts";
import { SessionID } from "../../../util/Stats.ts";
import { formatBytes } from "../../../util/Strings.ts";
import { ms } from "../../../util/Time.ts";
import { cpuUsage } from "../../../util/Usage.ts";
import { e, Page } from "../Layout.tsx";

import type MaidBoye from "../../../Client.ts";
import type { Session } from "../Session.ts";

const number = (value: number | string | null): string => Number(value ?? 0).toLocaleString("en-US");
// the same counters as /stats, see keysFor in src/util/Stats.ts
const COUNTERS = [
    ["slash", "interactions:APPLICATION_COMMAND:CHAT_INPUT"],
    ["context", "interactions:APPLICATION_COMMAND:USER"],
    ["components", "interactions:MESSAGE_COMPONENT"],
    ["modals", "interactions:MODAL_SUBMIT"],
    ["events", "gateway:0"],
] as const;

export async function StaffPage({ client, session }: { client: MaidBoye; session: Session }): Promise<string> {
    const day = dayKey();
    const [counters, servers, sourceKeys, votes, coins] = await Promise.all([
        Redis.mget(...COUNTERS.flatMap(([, key]) => [`stats:${key}`, `stats:session-${SessionID}:${key}`])),
        Redis.mget(`guilds:daily:${day}:joined`, `guilds:daily:${day}:left`, "guilds:joined", "guilds:left", "invites"),
        scanKeys("invites:bySource:*"),
        Vote.getLeaderboard(1, 10),
        getCoinLeaderboard(1, 10),
    ]);
    const sources = sourceKeys.length === 0 ? [] : (await Redis.mget(...sourceKeys)).map((value, i) => ({ source: sourceKeys[i]!.slice("invites:bySource:".length), count: Number(value ?? 0) })).sort((a, b) => b.count - a.count);
    const memory = process.memoryUsage();
    const name = (id: string): string => client.users.get(id)?.tag ?? id;
    return Page({
        title: t("dashboard.staff.title"),
        session,
        section: "staff",
        children: (
            <>
                <h1 safe>{t("dashboard.staff.title")}</h1>
                <div class="stats">
                    <div class="stat">
                        <span class="muted" safe>{t("dashboard.staff.servers")}</span>
                        <b safe>{number(client.guilds.size)}</b>
                    </div>
                    <div class="stat">
                        <span class="muted" safe>{t("dashboard.staff.users")}</span>
                        <b safe>{number(client.users.size)}</b>
                    </div>
                    <div class="stat">
                        <span class="muted" safe>{t("dashboard.staff.shards")}</span>
                        <b safe>{number(client.shards.size)}</b>
                    </div>
                    <div class="stat">
                        <span class="muted" safe>{t("dashboard.staff.uptime")}</span>
                        <b safe>{ms(process.uptime() * 1000, { seconds: false, ms: false })}</b>
                    </div>
                    <div class="stat">
                        <span class="muted" safe>{t("dashboard.staff.memory")}</span>
                        <b safe>{formatBytes(memory.rss, 1)}</b>
                    </div>
                    <div class="stat">
                        <span class="muted" safe>{t("dashboard.staff.cpu")}</span>
                        <b safe>{`${cpuUsage()}%`}</b>
                    </div>
                </div>

                <h2 safe>{t("dashboard.staff.usage")}</h2>
                <table class="panel">
                    <tr>
                        <th />
                        <th safe>{t("dashboard.staff.allTime")}</th>
                        <th safe>{t("dashboard.staff.session")}</th>
                    </tr>
                    {COUNTERS.map(([label], i) => (
                        <tr>
                            <td safe>{t(`dashboard.staff.counters.${label}`)}</td>
                            <td safe>{number(counters[i * 2]!)}</td>
                            <td safe>{number(counters[i * 2 + 1]!)}</td>
                        </tr>
                    ))}
                </table>

                <h2 safe>{t("dashboard.staff.growth")}</h2>
                <table class="panel">
                    <tr>
                        <th />
                        <th safe>{t("dashboard.staff.joined")}</th>
                        <th safe>{t("dashboard.staff.left")}</th>
                    </tr>
                    <tr>
                        <td safe>{t("dashboard.staff.today")}</td>
                        <td safe>{number(servers[0]!)}</td>
                        <td safe>{number(servers[1]!)}</td>
                    </tr>
                    <tr>
                        <td safe>{t("dashboard.staff.allTime")}</td>
                        <td safe>{number(servers[2]!)}</td>
                        <td safe>{number(servers[3]!)}</td>
                    </tr>
                </table>

                <h2 safe>{t("dashboard.staff.invites", number(servers[4]!))}</h2>
                {sources.length === 0
                    ? <p class="muted" safe>{t("dashboard.common.none")}</p>
                    : (
                            <table class="panel">
                                <tr>
                                    <th safe>{t("dashboard.staff.source")}</th>
                                    <th safe>{t("dashboard.staff.count")}</th>
                                </tr>
                                {sources.map(({ source, count }) => (
                                    <tr>
                                        <td safe>{source}</td>
                                        <td safe>{number(count)}</td>
                                    </tr>
                                ))}
                            </table>
                        )}

                <h2 safe>{t("dashboard.staff.topVoters")}</h2>
                <table class="panel">
                    {votes.values.map(({ user, votes: count }) => (
                        <tr>
                            <td>
                                {e(name(user))}
                                {" "}
                                <span class="muted" safe>{user}</span>
                            </td>
                            <td safe>{number(count)}</td>
                        </tr>
                    ))}
                </table>

                <h2 safe>{t("dashboard.staff.topCoins")}</h2>
                <table class="panel">
                    {coins.values.map(({ user, balance }) => (
                        <tr>
                            <td>
                                {e(name(user))}
                                {" "}
                                <span class="muted" safe>{user}</span>
                            </td>
                            <td safe>{number(balance)}</td>
                        </tr>
                    ))}
                </table>
            </>
        ),
    });
}
