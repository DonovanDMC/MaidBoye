import { selectWebhookComponent } from "../../../util/WebhookSetup.ts";
import { enableAutoposting } from "../../applicationCommands/util/autoposting.ts";

export default selectWebhookComponent("autoposting", enableAutoposting);
