import { webhookModal } from "../../../util/WebhookSetup.ts";
import { enableAutoposting, typeName } from "../../applicationCommands/util/autoposting.ts";

export default webhookModal("autoposting", extra => `Autoposting of ${typeName(Number(extra.type))}`, enableAutoposting);
