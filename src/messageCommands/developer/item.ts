import DB from "../../db/DB.ts";
import { t } from "../../i18n/index.ts";
import { parseInteger, parseUser } from "../../util/DevArgs.ts";
import { addItem, Boosters, Crates, isAnyItem, Items, removeItem } from "../../util/Items.ts";
import { defineMessageCommand, replyTo } from "../../util/MessageCommands.ts";

export default defineMessageCommand({
    name: "item",
    usage: "item <user> <item> [amount]",
    async run(msg, [user, item, amount = "1"]) {
        const id = parseUser(user), change = parseInteger(amount);
        if (id === null) return replyTo(this, msg, t("developer.commands.badUser"));
        if (item === undefined || !isAnyItem(item)) return replyTo(this, msg, t("developer.commands.badItem", [...Object.keys(Items), ...Object.keys(Crates), ...Object.keys(Boosters)].join(", ")));
        if (change === null || change === 0) return replyTo(this, msg, t("developer.commands.badAmount"));
        if (change > 0) return replyTo(this, msg, t("developer.commands.item", `<@${id}>`, item, change, await addItem(id, item, change, `dev:${msg.author.id}`)));
        if (!await removeItem(id, item, -change, `dev:${msg.author.id}`)) return replyTo(this, msg, t("developer.commands.notEnoughItems", `<@${id}>`, item));
        const [row] = await DB<Array<{ amount: number }>>`SELECT amount FROM inventory WHERE user_id = ${id} AND item = ${item}`;
        return replyTo(this, msg, t("developer.commands.item", `<@${id}>`, item, change, row?.amount ?? 0));
    },
});
