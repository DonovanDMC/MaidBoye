import { sendGenericImage } from "../../../util/Images.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";

export default defineComponent({
    command: "fursuit",
    action: "new",
    async handle(interaction) {
        await sendGenericImage(interaction, "fursuit");
    },
});
