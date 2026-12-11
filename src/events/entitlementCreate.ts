import { defineEvent } from "../util/ClientEvent.ts";
import { handleEntitlement } from "../util/Premium.ts";

export default defineEvent("entitlementCreate", async function entitlementCreateEvent(entitlement) {
    await handleEntitlement(this, entitlement);
});
