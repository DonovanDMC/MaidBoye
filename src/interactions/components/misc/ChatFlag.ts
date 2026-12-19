import { DiscordRESTError, JSONErrorCodes, MessageFlags } from "oceanic.js";

import { t } from "../../../i18n/index.ts";
import { readable } from "../../../util/Chat.ts";
import { findPrompt, replyText, saveFlag, sendFlag } from "../../../util/ChatFlags.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";

export default defineComponent<ValidLocation.BOTH, { author: string; nsfw: boolean }>({
    command: "chat",
    action: "flag",
    location: ValidLocation.BOTH,
    async handle(interaction, { author, nsfw }) {
        if (interaction.user.id !== author && interaction.memberPermissions?.has("MANAGE_MESSAGES") !== true) {
            await interaction.reply({ content: t("common.chat.flag.notAllowed"), flags: MessageFlags.EPHEMERAL });
            return;
        }
        const response = replyText(interaction.message.content);
        // replaced first, finding what it replied to can take a bit
        try {
            await interaction.editParent({ content: t("common.chat.flag.replaced"), components: [] });
        } catch (err) {
            // the reply was deleted before it got flagged
            if (err instanceof DiscordRESTError && err.code === (JSONErrorCodes.UNKNOWN_MESSAGE as number)) return;
            throw err;
        }
        const flag = {
            messageID: interaction.message.id,
            channelID: interaction.message.channelID,
            guildID: interaction.guildID,
            authorID: author,
            flaggedBy: interaction.user.id,
            nsfw,
            prompt: null as string | null,
            response,
        };
        // the way the model saw it
        const prompt = await findPrompt(this, interaction.message);
        if (prompt !== null) flag.prompt = readable(this, prompt);
        if (!await saveFlag(flag)) {
            await interaction.createFollowup({ content: t("common.chat.flag.already"), flags: MessageFlags.EPHEMERAL });
            return;
        }
        await interaction.createFollowup({ content: t("common.chat.flag.done"), flags: MessageFlags.EPHEMERAL });
        await sendFlag(this, flag);
    },
});
