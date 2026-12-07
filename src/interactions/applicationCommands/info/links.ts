import { ComponentBuilder } from "@oceanicjs/builders";

import Command from "../../../util/cmd/Command.ts";
import { Links } from "../../../util/Constants.ts";

import type { MessageActionRow } from "oceanic.js";

export default new Command(import.meta.url, "links")
    .setDescription("Get some of my important links")
    .setAck("ephemeral-user")
    .setCooldown(3e3)
    .setExecutor(async function (interaction) {
        await interaction.reply({
            content: "H-here's some links that might interest you!",
            components: new ComponentBuilder<MessageActionRow>(3)
                .addURLButton({ url: Links.discord, label: "Support Server" })
                .addURLButton({ url: Links.twitter, label: "Twitter" })
                .addURLButton({ url: Links.web, label: "Website" })
                .addURLButton({ url: Links.dev, label: "Developer" })
                .addURLButton({ url: Links.donation, label: "Donate" })
                .addURLButton({ url: Links.invite, label: "Invite" })
                .toJSON(),
        });
    });
