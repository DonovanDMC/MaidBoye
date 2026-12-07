import { actionCommand } from "../../../util/cmd/Actions.ts";

export default actionCommand(import.meta.url, {
    name: "pounce",
    description: "Pounce onto someone",
    option: "The person to pounce on, and any other spicy text you want~!",
    title: "C'mere~",
    strings: (author, text) => [
        `${author} pounces onto ${text} uwu`,
    ],
});
