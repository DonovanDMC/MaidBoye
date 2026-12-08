import { t } from "../../i18n/index.ts";
import { parseInteger, parseUser } from "../../util/DevArgs.ts";
import { addCoins, getBalance } from "../../util/Economy.ts";
import { defineMessageCommand, replyTo } from "../../util/MessageCommands.ts";

export default defineMessageCommand({
    name: "coins",
    usage: "coins <user> <amount>",
    async run(msg, [user, amount]) {
        const id = parseUser(user), change = parseInteger(amount);
        if (id === null) return replyTo(this, msg, t("developer.commands.badUser"));
        if (change === null) return replyTo(this, msg, t("developer.commands.badAmount"));
        const balance = await addCoins(id, change, `dev:${msg.author.id}`);
        return replyTo(this, msg, balance === null ? t("developer.commands.notEnoughCoins", `<@${id}>`, await getBalance(id)) : t("developer.commands.coins", `<@${id}>`, change, balance));
    },
});
