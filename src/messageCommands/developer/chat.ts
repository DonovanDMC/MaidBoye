import { t } from "../../i18n/index.ts";
import { chatGloballyDisabled, setChatGloballyDisabled } from "../../util/Chat.ts";
import { defineMessageCommand, replyTo } from "../../util/MessageCommands.ts";

export default defineMessageCommand({
    name: "chat",
    usage: "chat [on|off]",
    async run(msg, [state]) {
        if (state !== "on" && state !== "off") return replyTo(this, msg, t("developer.commands.chat", await chatGloballyDisabled(), false));
        await setChatGloballyDisabled(state === "off");
        return replyTo(this, msg, t("developer.commands.chat", state === "off", true));
    },
});
