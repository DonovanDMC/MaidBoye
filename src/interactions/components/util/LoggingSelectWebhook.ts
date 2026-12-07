import { selectWebhookComponent } from "../../../util/WebhookSetup.ts";
import { enableLogging } from "../../applicationCommands/util/logging.ts";

export default selectWebhookComponent("logging", enableLogging);
