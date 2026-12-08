import { t } from "../../../i18n/index.ts";
import { webhookModal } from "../../../util/WebhookSetup.ts";
import { enableLogging, eventName } from "../../applicationCommands/util/logging.ts";

export default webhookModal("logging", extra => t("commands.logging.reason", eventName(Number(extra.event))), enableLogging);
