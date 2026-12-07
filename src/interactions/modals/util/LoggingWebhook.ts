import { webhookModal } from "../../../util/WebhookSetup.ts";
import { enableLogging, eventName } from "../../applicationCommands/util/logging.ts";

export default webhookModal("logging", extra => `Logging for ${eventName(Number(extra.event))}`, enableLogging);
