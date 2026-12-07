import { sendGenericImage } from "../../../util/Images.ts";
import { defineComponent } from "../../../util/interactions/Handlers.ts";

import type { ValidLocation } from "../../../util/cmd/Command.ts";

export default defineComponent<ValidLocation.BOTH, { type: string }>({
    command: "generic-image",
    action: "new",
    async handle(interaction, { type }) {
        await sendGenericImage(interaction, type);
    },
});
