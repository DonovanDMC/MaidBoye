import { actionCommand } from "../../../util/cmd/Actions.ts";
import { emojis } from "../../../util/Constants.ts";

export default actionCommand(import.meta.url, {
    name: "spray",
    description: "Spray someone with water",
    option: "The person to spray, and any other spicy text you want~!",
    title: `Bad Fur! ${emojis.custom.spray.repeat(3)}`,
    strings: (author, text) => [
        `${author} sprays ${text} with a bottle of water, while yelling "bad fur"!`,
    ],
});
