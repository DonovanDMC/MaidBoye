import { ApplicationCommandOptionTypes, ButtonStyles, ComponentTypes, type Guild, type MessageActionRow } from "oceanic.js";

import Config from "../../../config/Config.ts";
import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { type BoosterID, Boosters, itemName } from "../../../util/Items.ts";
import { discordTime } from "../../../util/Moderation.ts";
import { getBoosts, guildSupporters, Perks, premiumGuildOf, skuForBooster, userPremium } from "../../../util/Premium.ts";
import State from "../../../util/State.ts";

import type MaidBoye from "../../../Client.ts";
import type { CommandInteraction } from "../../../util/cmd/Command.ts";

const until = (ends: Date | null): string | null => (ends === null ? null : discordTime(ends, "R"));
const sellingBoosters = (): Array<BoosterID> => (Object.keys(Boosters) as Array<BoosterID>).filter(booster => skuForBooster(booster) !== null);

// discord shows the name and price on these, and handles buying
function buttons(skus: Array<string | null>): Array<MessageActionRow> {
    const ids = skus.filter(sku => sku !== null);
    return ids.length === 0 ? [] : [{
        type: ComponentTypes.ACTION_ROW,
        components: ids.map(skuID => ({ type: ComponentTypes.BUTTON, style: ButtonStyles.PREMIUM, skuID })),
    }];
}

async function info(interaction: CommandInteraction): Promise<void> {
    const { userSKU } = Config.premium;
    const boosters = sellingBoosters();

    const status: Array<string> = [];
    const mine = userPremium(interaction.user.id);
    if (userSKU !== null) {
        status.push(mine === undefined ? t("commands.premium.youNone") : t("commands.premium.you", until(mine)));
        if (interaction.guildID !== null) {
            const supporters = await guildSupporters(interaction.guildID);
            status.push(supporters.length === 0 ? t("commands.premium.serverNone") : t("commands.premium.server", supporters.map(id => `<@${id}>`).join(", ")));
        }
        if (mine !== undefined && await premiumGuildOf(interaction.user.id) === null) status.push(t("commands.premium.pickServer"));
    }

    const perks: Array<string> = [];
    if (userSKU !== null) perks.push(t("commands.premium.userPerks", Perks.userCoins, Perks.userXP, Perks.userCooldown, Perks.userStreakGrace, Perks.guildXP));
    if (boosters.length !== 0) perks.push(t("commands.premium.boosterPerks", Perks.booster, Perks.boosterDuration / 3_600_000));

    const active = await getBoosts(interaction.user.id);
    const boosts = (Object.keys(Boosters) as Array<BoosterID>)
        .filter(booster => active[Boosters[booster].kind] !== undefined)
        .map(booster => t("commands.premium.boost", itemName(booster), discordTime(active[Boosters[booster].kind]!, "R")));

    await interaction.reply({
        embeds: makeEmbed(true, interaction.user)
            .setTitle(t("commands.premium.title"))
            .setDescription([t("commands.premium.intro"), status.join("\n")].filter(Boolean).join("\n\n"))
            .addField(t("commands.premium.perksTitle"), `${perks.join("\n\n")}\n\n${t("commands.premium.stacking")}`)
            .addField(t("commands.premium.boostsTitle"), boosts.length === 0 ? t("commands.premium.noBoosts") : boosts.join("\n"))
            .toJSON(true),
        components: buttons([mine === undefined ? userSKU : null, ...boosters.map(skuForBooster)]),
        allowedMentions: { users: false },
    });
}

/** Servers they're in that they can give their premium to, the one they picked and this one first */
export function serverChoices(client: MaidBoye, user: string, picked: string | null, here: string | null): Array<Guild> {
    const rank = (guild: Guild): number => (guild.id === picked ? 0 : guild.id === here ? 1 : 2);
    return client.guilds.filter(guild => guild.members.has(user))
        .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
        // one spot is kept for taking it back
        .slice(0, 24);
}

async function server(this: MaidBoye, interaction: CommandInteraction): Promise<void> {
    if (userPremium(interaction.user.id) === undefined) {
        await interaction.reply({ content: t("commands.premium.needPremium"), components: buttons([Config.premium.userSKU]) });
        return;
    }
    const picked = await premiumGuildOf(interaction.user.id);
    const guilds = serverChoices(this, interaction.user.id, picked, interaction.guildID);
    const current = picked === null ? null : this.guilds.get(picked)?.name ?? picked;
    await interaction.reply({
        content: t("commands.premium.pick", current, Perks.guildXP),
        components: [{
            type: ComponentTypes.ACTION_ROW,
            components: [{
                type: ComponentTypes.STRING_SELECT,
                customID: State.new(interaction.user.id, "premium", "server").encode(),
                placeholder: t("commands.premium.placeholder"),
                options: [
                    ...guilds.map(guild => ({ label: guild.name.slice(0, 100), value: guild.id, default: guild.id === picked, description: guild.id === interaction.guildID ? t("commands.premium.thisServer") : undefined })),
                    { label: t("commands.premium.noServer"), value: "none", emoji: { name: "❌" } },
                ],
            }],
        }],
    });
}

export default new Command(import.meta.url, "premium")
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "info"))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.SUB_COMMAND, "server"))
    .setAck("ephemeral-user")
    .setCooldown(3e3)
    .setOptionsParser(interaction => ({ sub: interaction.data.options.getSubCommand<["info" | "server"]>(true)[0] }))
    .setExecutor(async function (interaction, { sub }) {
        if (Config.premium.userSKU === null && sellingBoosters().length === 0) {
            await interaction.reply({ content: t("commands.premium.unavailable") });
            return;
        }
        if (sub === "server") await server.call(this, interaction);
        else await info(interaction);
    });
