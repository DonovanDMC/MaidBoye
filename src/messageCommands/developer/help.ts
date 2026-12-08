import { t } from "../../i18n/index.ts";
import { defineMessageCommand, MessageCommands, replyTo } from "../../util/MessageCommands.ts";

export default defineMessageCommand({
    name: "devhelp",
    usage: "devhelp",
    async run(msg) {
        const list = [...MessageCommands.commands.values()].map(cmd => `- \`${cmd.usage}\`${cmd.aliases.length === 0 ? "" : ` (${cmd.aliases.join(", ")})`}`).join("\n");
        return replyTo(this, msg, t("developer.commands.help", list));
    },
});
