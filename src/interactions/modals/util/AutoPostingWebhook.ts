import { t } from "../../../i18n/index.ts";
import { webhookModal } from "../../../util/WebhookSetup.ts";
import { enableAutoposting, typeName } from "../../applicationCommands/util/autoposting.ts";

export default webhookModal("autoposting", extra => t("commands.autoposting.reason", typeName(Number(extra.type))), enableAutoposting);
