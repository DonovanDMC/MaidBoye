import { actionCommand } from "../../../util/cmd/Actions.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { Icons } from "../../../util/Constants.ts";

export default actionCommand(import.meta.url, {
    name: "bap",
    description: "Bap someone on the snoot",
    option: "The person to bap, and any other spicy text you want~!",
    title: "Bap!",
    cooldown: 3e3,
    location: ValidLocation.BOTH,
    image: { type: "static", url: Icons.bap },
    strings: (author, text) => [
        `${author} smacks ${text} hard on the snoot with a rolled up news paper!`,
        `${author} goes to smack ${text} on the snoot with a news paper, but missed and hit themself!`,
    ],
});
