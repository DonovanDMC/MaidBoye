import { webhookModal } from "../../../util/WebhookSetup.ts";
import { enableModlog } from "../../applicationCommands/mod/modlog.ts";

export default webhookModal("modlog", "ModLog", enableModlog);
