import { tPlain as t } from "../../../i18n/index.ts";
import { achievementName, Achievements, type AchievementID, getUnlocked, isNSFWAchievement } from "../../../util/Achievements.ts";
import { BotLists, isVoteList } from "../../../util/BotLists.ts";
import { cosmeticName, isCosmetic } from "../../../util/Cosmetics.ts";
import { Places, type PlaceID } from "../../../util/Earning.ts";
import { type Claim, getBalance, getEconomyLog, getEconomySummary, nextClaim } from "../../../util/Economy.ts";
import { type CrateID, Crates, getInventory, getInventoryLog, isAnyItem, isNSFWItem } from "../../../util/Items.ts";
import { avatarURL, e, Icon, Page, Pager } from "../Layout.tsx";

import type MaidBoye from "../../../Client.ts";
import type { Session } from "../Session.ts";

const number = (value: number): string => value.toLocaleString("en-US");
const signed = (value: number): string => `${value > 0 ? "+" : ""}${number(value)}`;
const date = (value: Date): string => `${value.toISOString().slice(0, 16).replace("T", " ")} UTC`;
const CLAIMS: Array<Claim> = ["daily", "weekly", "chores"];
const GAMES = ["coinflip", "slots", "russianroulette"] as const;

export function User({ client, id }: { client: MaidBoye; id: string }): JSX.Element {
    const tag = client.users.get(id)?.tag;
    return <a href={`/dashboard/staff/economy/${id}`} safe>{tag === undefined ? id : `${tag} (${id})`}</a>;
}

const itemLabel = (id: string): string => (isAnyItem(id) ? t(`items.${id}.name`) : (isCosmetic(id) ? cosmeticName(id) : id));
const gameLabel = (id: string): string => (GAMES.includes(id as typeof GAMES[number]) ? t(`dashboard.staff.economy.games.${id as typeof GAMES[number]}`) : id);

/** What the reason saved with each change means, see the addCoins calls */
function Reason({ client, reason }: { client: MaidBoye; reason: string }): JSX.Element {
    const [kind = "", arg = "", extra] = reason.split(":");
    const r = "dashboard.staff.economy.reasons";
    switch (kind) {
        case "daily": case "weekly": case "chores": case "beg": case "perform": return <span safe>{t(`${r}.${kind}`)}</span>;
        case "search": return <span safe>{t(`${r}.search`, arg in Places ? t(`commands.search.places.${arg as PlaceID}.name`) : arg)}</span>;
        case "game": return <span safe>{extra === "win" ? t(`${r}.gameWin`, gameLabel(arg)) : t(`${r}.game`, gameLabel(arg))}</span>;
        case "shop": return <span safe>{t(`${r}.shop`, extra === undefined ? itemLabel(arg) : `${itemLabel(arg)} x${extra}`)}</span>;
        case "achievement": return <span safe>{t(`${r}.achievement`, arg in Achievements ? achievementName(arg as AchievementID) : arg)}</span>;
        case "vote": return <span safe>{t(`${r}.vote`, isVoteList(arg) ? BotLists[arg].name : arg, extra)}</span>;
        // only in the inventory log
        case "open": case "boost": return <span safe>{t(`${r}.${kind}`)}</span>;
        case "crate": return <span safe>{t(`${r}.crate`, arg in Crates ? t(`items.${arg as CrateID}.name`) : arg)}</span>;
        case "purchase": case "refund": return <span safe>{t(`${r}.${kind}`, arg)}</span>;
        case "give": case "gift": case "dev": case "use": {
            if (kind === "use" && arg === "") return <span safe>{t(`${r}.used`)}</span>;
            if (!/^\d{15,21}$/.test(arg)) break;
            return (
                <span>
                    {e(t(`${r}.${kind}`))}
                    {" "}
                    <User client={client} id={arg} />
                </span>
            );
        }
    }
    // anything newer than this page
    return <code safe>{reason}</code>;
}

/** By id, mention, username, tag or display name. Names only find people the bot can see, which is everyone in its servers */
export function findUsers(client: MaidBoye, query: string): Array<string> {
    const id = /^<@!?(\d{15,21})>$|^(\d{15,21})$/.exec(query.trim());
    if (id !== null) return [id[1] ?? id[2]!];
    const name = query.trim().replace(/^@/, "").replace(/#0$/, "").toLowerCase();
    if (name === "") return [];
    const exact = [...client.users.values()].filter(user => user.username.toLowerCase() === name || user.tag.toLowerCase() === name);
    if (exact.length !== 0) return exact.map(user => user.id);
    // display names aren't unique, so these can be several people
    return [...client.users.values()].filter(user => user.globalName?.toLowerCase() === name).slice(0, 25).map(user => user.id);
}

export function StaffEconomyMatches({ client, session, query, ids }: { client: MaidBoye; ids: Array<string>; query: string; session: Session }): string {
    const s = "dashboard.staff.economy";
    return Page({
        title: t(`${s}.lookup`),
        session,
        section: "staff",
        children: (
            <>
                <p><a href="/dashboard/staff" safe>{t(`${s}.back`)}</a></p>
                <h1 safe>{t(`${s}.matches`, query)}</h1>
                <table class="panel">
                    {ids.map(id => (
                        <tr>
                            <td>
                                <Icon src={avatarURL(id)} small />
                                {" "}
                                <User client={client} id={id} />
                                {" "}
                                <span class="muted" safe>{client.users.get(id)?.globalName ?? ""}</span>
                            </td>
                        </tr>
                    ))}
                </table>
            </>
        ),
    });
}

/** The lookup box on the staff page */
export function EconomyLookup({ value = "" }: { value?: string }): JSX.Element {
    const s = "dashboard.staff.economy";
    return (
        <form method="get" action="/dashboard/staff/economy" class="row">
            <div>
                <label for="economy-user" safe>{t(`${s}.user`)}</label>
                <input type="text" id="economy-user" name="user" value={value} required maxlength="64" />
            </div>
            <button type="submit" safe>{t(`${s}.search`)}</button>
        </form>
    );
}

export async function StaffEconomyPage({ client, session, user, page, itemPage, perPage, nsfw }: { client: MaidBoye; itemPage: number; nsfw: boolean; page: number; perPage: number; session: Session; user: string }): Promise<string> {
    const [balance, summary, log, itemLog, inventory, unlocked] = await Promise.all([getBalance(user), getEconomySummary(user), getEconomyLog(user, page, perPage), getInventoryLog(user, itemPage, perPage), getInventory(user), getUnlocked(user)]);
    // the same as their profile, left out unless the staff member has asked to see them
    const items = nsfw ? inventory : inventory.filter(entry => !isNSFWItem(entry.item));
    const achievements = [...unlocked].filter(([id]) => nsfw || !isNSFWAchievement(id)).sort((a, b) => b[1].getTime() - a[1].getTime());
    const pages = Math.max(1, Math.ceil(log.total / perPage)), itemPages = Math.max(1, Math.ceil(itemLog.total / perPage));
    // nsfw ones are hidden like in their inventory, the total still counts them
    const itemEntries = nsfw ? itemLog.values : itemLog.values.filter(entry => !isAnyItem(entry.item) || !isNSFWItem(entry.item));
    const tag = client.users.get(user)?.tag ?? user;
    const s = "dashboard.staff.economy";
    return Page({
        title: t(`${s}.title`, tag),
        session,
        section: "staff",
        children: (
            <>
                <p><a href="/dashboard/staff" safe>{t(`${s}.back`)}</a></p>
                <h1>
                    <Icon src={avatarURL(user)} />
                    {" "}
                    {e(tag)}
                    {" "}
                    <span class="muted" safe>{user}</span>
                </h1>
                {!summary.exists && <p class="muted" safe>{t(`${s}.noData`)}</p>}
                <div class="stats">
                    <div class="stat">
                        <span class="muted" safe>{t(`${s}.balance`)}</span>
                        <b safe>{number(balance)}</b>
                    </div>
                    <div class="stat">
                        <span class="muted" safe>{t(`${s}.peak`)}</span>
                        <b safe>{number(summary.peak)}</b>
                    </div>
                    <div class="stat">
                        <span class="muted" safe>{t(`${s}.earned`)}</span>
                        <b safe>{number(summary.earned)}</b>
                    </div>
                    <div class="stat">
                        <span class="muted" safe>{t(`${s}.spent`)}</span>
                        <b safe>{number(summary.spent)}</b>
                    </div>
                    <div class="stat">
                        <span class="muted" safe>{t(`${s}.streak`)}</span>
                        <b safe>{number(summary.streak)}</b>
                    </div>
                </div>

                <h2 safe>{t(`${s}.claims`)}</h2>
                <table class="panel">
                    <tr>
                        <th safe>{t(`${s}.claim`)}</th>
                        <th safe>{t(`${s}.lastClaimed`)}</th>
                        <th safe>{t(`${s}.next`)}</th>
                    </tr>
                    {CLAIMS.map((claim) => {
                        const last = summary[claim], next = nextClaim(claim, last);
                        return (
                            <tr>
                                <td safe>{t(`${s}.claimNames.${claim}`)}</td>
                                <td safe>{last === null ? t(`${s}.never`) : date(last)}</td>
                                <td safe>{next === null ? t(`${s}.now`) : date(next)}</td>
                            </tr>
                        );
                    })}
                </table>

                <h2 safe>{t(`${s}.inventory`)}</h2>
                {items.length === 0
                    ? <p class="muted" safe>{t("dashboard.me.noItems")}</p>
                    : (
                            <table class="panel">
                                {items.map(entry => (
                                    <tr>
                                        <td safe>{t(`items.${entry.item}.name`)}</td>
                                        <td safe>{number(entry.amount)}</td>
                                    </tr>
                                ))}
                            </table>
                        )}

                <h2 safe>{`${t(`${s}.achievements`)} (${achievements.length})`}</h2>
                {achievements.length === 0
                    ? <p class="muted" safe>{t("dashboard.common.none")}</p>
                    : (
                            <table class="panel">
                                {achievements.map(([id, when]) => (
                                    <tr>
                                        <td safe>{achievementName(id)}</td>
                                        <td class="muted" safe>{date(when)}</td>
                                    </tr>
                                ))}
                            </table>
                        )}
                {!nsfw && <p class="muted" safe>{t("dashboard.me.nsfwNote")}</p>}

                <h2 safe>{t(`${s}.history`, number(log.total))}</h2>
                {log.values.length === 0
                    ? <p class="muted" safe>{t(`${s}.noHistory`)}</p>
                    : (
                            <table class="panel">
                                <tr>
                                    <th safe>{t("dashboard.common.date")}</th>
                                    <th safe>{t(`${s}.amount`)}</th>
                                    <th safe>{t(`${s}.balanceAfter`)}</th>
                                    <th safe>{t(`${s}.reason`)}</th>
                                </tr>
                                {log.values.map(entry => (
                                    <tr>
                                        <td class="muted" safe>{date(entry.createdAt)}</td>
                                        <td safe>{signed(entry.amount)}</td>
                                        <td safe>{number(entry.balance)}</td>
                                        <td><Reason client={client} reason={entry.reason} /></td>
                                    </tr>
                                ))}
                            </table>
                        )}
                <Pager base={`/dashboard/staff/economy/${user}`} page={Math.min(page, pages)} pages={pages} keep={{ items: itemPage }} />

                <h2 safe>{t(`${s}.itemHistory`, number(itemLog.total))}</h2>
                {itemEntries.length === 0
                    ? <p class="muted" safe>{t(`${s}.noItemHistory`)}</p>
                    : (
                            <table class="panel">
                                <tr>
                                    <th safe>{t("dashboard.common.date")}</th>
                                    <th safe>{t(`${s}.item`)}</th>
                                    <th safe>{t(`${s}.amount`)}</th>
                                    <th safe>{t(`${s}.amountAfter`)}</th>
                                    <th safe>{t(`${s}.reason`)}</th>
                                </tr>
                                {itemEntries.map(entry => (
                                    <tr>
                                        <td class="muted" safe>{date(entry.createdAt)}</td>
                                        <td safe>{itemLabel(entry.item)}</td>
                                        <td safe>{signed(entry.amount)}</td>
                                        <td safe>{number(entry.total)}</td>
                                        <td><Reason client={client} reason={entry.reason} /></td>
                                    </tr>
                                ))}
                            </table>
                        )}
                <Pager base={`/dashboard/staff/economy/${user}`} page={Math.min(itemPage, itemPages)} pages={itemPages} param="items" keep={{ page }} />
            </>
        ),
    });
}
