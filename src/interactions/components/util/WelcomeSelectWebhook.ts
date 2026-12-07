import { selectWebhookComponent } from "../../../util/WebhookSetup.ts";
import { enableWelcome } from "../../applicationCommands/util/welcome.ts";

export default selectWebhookComponent("welcome", enableWelcome);
