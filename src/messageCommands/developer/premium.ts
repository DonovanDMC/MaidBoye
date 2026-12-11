import { EntitlementOwnerTypes, TestEntitlement } from "oceanic.js";

import Config from "../../config/Config.ts";
import { t } from "../../i18n/index.ts";
import { defineMessageCommand, replyTo } from "../../util/MessageCommands.ts";

// test purchases, discord sends the entitlement events for these like real ones
// they only work for subscriptions, boosters are bought in application test mode instead
const USAGE = "premium <user|remove> <id|mention>";

export default defineMessageCommand({
    name: "premium",
    usage: USAGE,
    async run(msg, [kind, arg]) {
        if (kind === "coin" || kind === "xp") return replyTo(this, msg, t("developer.commands.premiumTestMode"));
        const id = /^(?:<@!?)?(\d{15,21})>?$/.exec(arg ?? "")?.[1];
        if (id === undefined || (kind !== "user" && kind !== "remove")) return replyTo(this, msg, t("developer.commands.usage", USAGE));
        if (Config.premium.userSKU === null) return replyTo(this, msg, t("developer.commands.premiumNoSKU", "user"));
        let content: string;
        try {
            if (kind === "remove") {
                // a real subscription always has a subscription id, so these are only the test ones
                const tests = (await this.rest.applications.getEntitlements(this.application.id, { userID: id, skuIDs: [Config.premium.userSKU], excludeDeleted: true }))
                    .filter(entitlement => entitlement instanceof TestEntitlement);
                for (const entitlement of tests) await entitlement.delete();
                content = t("developer.commands.premiumRemoved", id, tests.length);
            } else {
                const entitlement = await this.rest.applications.createTestEntitlement(this.application.id, {
                    skuID: Config.premium.userSKU,
                    ownerID: id,
                    ownerType: EntitlementOwnerTypes.USER,
                });
                content = t("developer.commands.premiumCreated", kind, id, entitlement.id);
            }
        } catch (err) {
            content = t("developer.commands.premiumFailed", err instanceof Error ? err.message : String(err));
        }
        return replyTo(this, msg, content);
    },
});
