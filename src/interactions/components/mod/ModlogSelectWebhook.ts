import { selectWebhookComponent } from "../../../util/WebhookSetup.ts";
import { enableModlog } from "../../applicationCommands/mod/modlog.ts";

export default selectWebhookComponent("modlog", enableModlog);
