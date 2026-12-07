import { actionCommand } from "../../../util/cmd/Actions.ts";
import Yiffy from "../../../util/req/Yiffy.ts";

export default actionCommand(import.meta.url, {
    name: "boop",
    description: "Boop someone's nose!",
    option: "The person to boop, and any other spicy text you want~!",
    title: "Boop!",
    image: { type: "yiffy", get: async () => Yiffy.images.furry.boop() },
    strings: (author, text) => [
        `${author} has booped ${text}!\nOwO`,
        `${author} lightly pokes the nose of ${text}\nOwO`,
    ],
});
