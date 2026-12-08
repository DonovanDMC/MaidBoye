import { ComponentBuilder } from "@oceanicjs/builders";

import { t } from "../../../i18n/index.ts";
import Command from "../../../util/cmd/Command.ts";
import { Links } from "../../../util/Constants.ts";

import type { MessageActionRow } from "oceanic.js";

export default new Command(import.meta.url, "links")
    .setAck("ephemeral-user")
    .setCooldown(3e3)
    .setExecutor(async function (interaction) {
        await interaction.reply({
            content: t("commands.links.content"),
            components: new ComponentBuilder<MessageActionRow>(3)
                .addURLButton({ url: Links.discord, label: t("commands.links.buttons.support") })
                .addURLButton({ url: Links.twitter, label: t("commands.links.buttons.twitter") })
                .addURLButton({ url: Links.web, label: t("commands.links.buttons.website") })
                .addURLButton({ url: Links.dev, label: t("commands.links.buttons.developer") })
                .addURLButton({ url: Links.donation, label: t("commands.links.buttons.donate") })
                .addURLButton({ url: Links.invite, label: t("commands.links.buttons.invite") })
                .toJSON(),
        });
    });
