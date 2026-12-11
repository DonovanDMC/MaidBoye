import { defineEvent } from "../util/ClientEvent.ts";
import { handleEntitlement } from "../util/Premium.ts";

export default defineEvent("entitlementDelete", async function entitlementDeleteEvent(entitlement) {
    await handleEntitlement(this, entitlement, true);
});
