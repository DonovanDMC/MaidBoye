import Vote from "../../../db/Models/Vote.ts";
import { tPlain as t } from "../../../i18n/index.ts";
import { achievementName, AchievementIDs, getUnlocked, isNSFWAchievement } from "../../../util/Achievements.ts";
import { Preferences } from "../../../util/ConfigMenu.ts";
import { getBalance } from "../../../util/Economy.ts";
import { getInventory, isNSFWItem } from "../../../util/Items.ts";
import { calcLevel } from "../../../util/Leveling.ts";
import { e, guildIconURL, Icon, Page } from "../Layout.tsx";
import { OptionsForm } from "../Options.tsx";

import type MaidBoye from "../../../Client.ts";
import type UserConfig from "../../../db/Models/UserConfig.ts";
import type { Flash, Session } from "../Session.ts";

const number = (value: number): string => value.toLocaleString("en-US");

export async function MePage({ client, flash, session, uConfig }: { client: MaidBoye; flash: Flash | null; session: Session; uConfig: UserConfig }): Promise<string> {
    const [balance, votes, inventory, unlocked, xp] = await Promise.all([getBalance(uConfig.id), Vote.getCount(uConfig.id), getInventory(uConfig.id), getUnlocked(uConfig.id), uConfig.getXP()]);
    // left out unless they've asked for them, like how discord only shows them in nsfw channels
    const nsfw = uConfig.preferences.dashboardNSFW;
    const items = nsfw ? inventory : inventory.filter(entry => !isNSFWItem(entry.item));
    const achievements = nsfw ? AchievementIDs : AchievementIDs.filter(id => !isNSFWAchievement(id));
    const levels = Object.entries(xp)
        .map(([guild, amount]) => ({ guild: client.guilds.get(guild), level: calcLevel(amount) }))
        .filter(entry => entry.guild !== undefined)
        .sort((a, b) => b.level.total - a.level.total);
    return Page({
        title: t("dashboard.me.title"),
        session,
        section: "me",
        flash,
        children: (
            <>
                <h1 safe>{t("dashboard.me.title")}</h1>
                <div class="stats">
                    <div class="stat">
                        <span class="muted" safe>{t("dashboard.me.balance")}</span>
                        <b safe>{number(balance)}</b>
                    </div>
                    <div class="stat">
                        <span class="muted" safe>{t("dashboard.me.votes")}</span>
                        <b safe>{number(votes)}</b>
                    </div>
                    <div class="stat">
                        <span class="muted" safe>{t("dashboard.me.items")}</span>
                        <b safe>{number(items.reduce((a, b) => a + b.amount, 0))}</b>
                    </div>
                    <div class="stat">
                        <span class="muted" safe>{t("dashboard.me.achievements")}</span>
                        <b safe>{`${achievements.filter(id => unlocked.has(id)).length}/${achievements.length}`}</b>
                    </div>
                </div>

                <h2 safe>{t("dashboard.me.preferences")}</h2>
                <OptionsForm session={session} action="/dashboard/me/preferences" options={Preferences.options} config={uConfig} />

                <h2 safe>{t("dashboard.me.levels")}</h2>
                {levels.length === 0
                    ? <p class="muted" safe>{t("dashboard.me.noLevels")}</p>
                    : (
                            <table class="panel">
                                <tr>
                                    <th safe>{t("dashboard.common.server")}</th>
                                    <th safe>{t("dashboard.me.level")}</th>
                                    <th safe>{t("dashboard.me.xp")}</th>
                                </tr>
                                {levels.map(({ guild, level }) => (
                                    <tr>
                                        <td>
                                            <Icon src={guildIconURL({ id: guild!.id, icon: guild!.icon })} small />
                                            {" "}
                                            {e(guild!.name)}
                                        </td>
                                        <td safe>{number(level.level)}</td>
                                        <td safe>{number(level.total)}</td>
                                    </tr>
                                ))}
                            </table>
                        )}

                <h2 safe>{t("dashboard.me.inventory")}</h2>
                {items.length === 0
                    ? <p class="muted" safe>{t("dashboard.me.noItems")}</p>
                    : (
                            <table class="panel">
                                <tr>
                                    <th safe>{t("dashboard.me.item")}</th>
                                    <th safe>{t("dashboard.me.amount")}</th>
                                </tr>
                                {items.map(entry => (
                                    <tr>
                                        <td safe>{t(`items.${entry.item}.name`)}</td>
                                        <td safe>{number(entry.amount)}</td>
                                    </tr>
                                ))}
                            </table>
                        )}

                <h2 safe>{t("dashboard.me.achievements")}</h2>
                <table class="panel">
                    {achievements.map((id) => {
                        const when = unlocked.get(id);
                        return (
                            <tr>
                                <td safe>{achievementName(id)}</td>
                                <td class="muted" safe>{when === undefined ? t("dashboard.me.locked") : t("dashboard.me.unlocked", when.toISOString().slice(0, 10))}</td>
                            </tr>
                        );
                    })}
                </table>
                {!nsfw && <p class="muted" safe>{t("dashboard.me.nsfwNote")}</p>}
            </>
        ),
    });
}
