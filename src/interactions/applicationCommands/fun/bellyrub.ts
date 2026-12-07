import { actionCommand } from "../../../util/cmd/Actions.ts";
import { ValidLocation } from "../../../util/cmd/Command.ts";
import { Icons } from "../../../util/Constants.ts";

export default actionCommand(import.meta.url, {
    name: "bellyrub",
    description: "Rub someone's belly",
    option: "The person to rub the belly of, and any other spicy text you want~!",
    title: "Belly Rubs!",
    cooldown: 3e3,
    location: ValidLocation.BOTH,
    footer: "Don't go too low ~w~",
    image: { type: "static", url: Icons.bellyrub },
    strings: (author, text) => [
        `${author} rubs the belly of ${text}!`,
    ],
});
