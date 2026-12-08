import { actionCommand } from "../../../util/cmd/Actions.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { Icons } from "../../../util/Constants.ts";

export default actionCommand(import.meta.url, {
    name: "bellyrub",
    cooldown: 3e3,
    location: ValidLocation.BOTH,
    image: { type: "static", url: Icons.bellyrub },
});
