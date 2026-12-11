import { defineEvent } from "../util/ClientEvent.ts";
import { handleEntitlement } from "../util/Premium.ts";

export default defineEvent("entitlementUpdate", async function entitlementUpdateEvent(entitlement) {
    await handleEntitlement(this, entitlement);
});
