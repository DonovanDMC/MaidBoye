import Command from "../../../util/cmd/Command.ts";
import { sendGenericImage } from "../../../util/Images.ts";

export default new Command(import.meta.url, "fursuit")
    .setCooldown(3e3)
    .setAck("ephemeral-user")
    .setExecutor(async function (interaction) {
        await sendGenericImage(interaction, "fursuit");
    });
