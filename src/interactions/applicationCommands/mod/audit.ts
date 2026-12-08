import { ButtonColors, ComponentBuilder } from "@oceanicjs/builders";
import { ApplicationCommandOptionTypes, type InteractionContent, type MessageActionRow } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import Command, { type CommandInteraction, type ComponentInteraction, ValidLocation } from "../../../util/cmd/Command.ts";
import { Colors } from "../../../util/Constants.ts";
import { makeEmbed } from "../../../util/Embeds.ts";
import { discordTime } from "../../../util/Moderation.ts";
import { AUDIT_RETENTION_DAYS, describeAudit, getAuditLog } from "../../../util/StaffAudit.ts";
import State from "../../../util/State.ts";

const PER_PAGE = 10;

export async function getPage(interaction: CommandInteraction<ValidLocation.GUILD> | ComponentInteraction<ValidLocation.GUILD>, user: string | null, page: number): Promise<InteractionContent> {
    const first = await getAuditLog(interaction.guildID, user, page, PER_PAGE);
    const pages = Math.max(1, Math.ceil(first.total / PER_PAGE));
    let values = first.values;
    // asked for past the end, or it shrank since
    if (page > pages) {
        page = pages;
        ({ values } = await getAuditLog(interaction.guildID, user, page, PER_PAGE));
    }
    const nav = (dir: -1 | 1): string => State.new(interaction.user.id, "audit", "nav").with("target", user).with("page", page).with("dir", dir).encode();
    return {
        embeds: makeEmbed(true, interaction.user)
            .setTitle(t("commands.audit.title"))
            .setDescription(values.map(entry => t("commands.audit.line", discordTime(entry.createdAt, "R"), t("audit.entry", entry.userID, describeAudit(entry.action), entry.failed))).join("\n") || t(user === null ? "commands.audit.empty" : "commands.audit.emptyUser", user ?? "", AUDIT_RETENTION_DAYS))
            .setColor(Colors.gold)
            .setFooter(t("common.page", page, pages))
            .toJSON(true),
        components: new ComponentBuilder<MessageActionRow>()
            .addInteractionButton({ customID: nav(-1), disabled: page <= 1, label: t("common.buttons.previous"), style: ButtonColors.BLURPLE })
            .addInteractionButton({ customID: State.exit(interaction.user.id), label: t("common.buttons.exit"), style: ButtonColors.RED })
            .addInteractionButton({ customID: nav(1), disabled: page >= pages, label: t("common.buttons.next"), style: ButtonColors.BLURPLE })
            .toJSON(),
        allowedMentions: { users: false, roles: false },
    };
}

export default new Command(import.meta.url, "audit")
    .setPermissions("user", "MANAGE_GUILD")
    .setDefaultMemberPermissions("MANAGE_GUILD")
    .setValidLocation(ValidLocation.GUILD)
    // looking through it isn't something to record
    .setAudit(false)
    .addOption(new Command.Option(ApplicationCommandOptionTypes.USER, "user"))
    .addOption(new Command.Option(ApplicationCommandOptionTypes.INTEGER, "page").setMinMax(1))
    .setOptionsParser(interaction => ({
        user: interaction.data.options.getUser("user")?.id ?? null,
        page: interaction.data.options.getInteger("page") ?? 1,
    }))
    .setAck("ephemeral")
    .setExecutor(async function (interaction, { user, page }) {
        await interaction.reply(await getPage(interaction, user, page));
    });
