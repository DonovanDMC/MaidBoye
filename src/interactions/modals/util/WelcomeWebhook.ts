import { webhookModal } from "../../../util/WebhookSetup.ts";
import { enableWelcome } from "../../applicationCommands/util/welcome.ts";

export default webhookModal("welcome", "Welcome message", enableWelcome);
