import Redis, { scanKeys } from "../../db/Redis.ts";
import { t } from "../../i18n/index.ts";
import { parseUser } from "../../util/DevArgs.ts";
import { defineMessageCommand, replyTo } from "../../util/MessageCommands.ts";

export default defineMessageCommand({
    name: "cooldowns",
    usage: "cooldowns <user> [command]",
    async run(msg, [user, command = "*"]) {
        const id = parseUser(user);
        if (id === null) return replyTo(this, msg, t("developer.commands.badUser"));
        const keys = await scanKeys(`cooldown:*:${command}:${id}`);
        if (keys.length !== 0) await Redis.del(...keys);
        return replyTo(this, msg, t("developer.commands.cooldowns", `<@${id}>`, keys.length));
    },
});
