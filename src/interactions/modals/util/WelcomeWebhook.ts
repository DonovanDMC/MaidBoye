import { t } from "../../../i18n/index.ts";
import { webhookModal } from "../../../util/WebhookSetup.ts";
import { enableWelcome } from "../../applicationCommands/util/welcome.ts";

export default webhookModal("welcome", t("commands.welcome.reason"), enableWelcome);
