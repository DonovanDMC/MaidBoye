import { actionCommand } from "../../../util/cmd/Actions.ts";
import Yiffy from "../../../util/req/Yiffy.ts";

export default actionCommand(import.meta.url, {
    name: "flop",
    description: "Flop on to someone",
    option: "The person to flop on to, and any other spicy text you want~!",
    title: "Zzzzz...",
    image: { type: "yiffy", always: true, get: async () => Yiffy.images.furry.flop() },
    strings: (author, text) => [
        `${author} flops over onto ${text}\nuwu`,
        `${author} lays on ${text}.. owo`,
    ],
});
