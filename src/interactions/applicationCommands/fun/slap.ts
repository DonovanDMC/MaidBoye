import { actionCommand } from "../../../util/cmd/Actions.ts";

export default actionCommand(import.meta.url, {
    name: "slap",
    description: "Slap someone",
    option: "The person to slap, and any other spicy text you want~!",
    title: "Ouch..",
    strings: (author, text) => [
        `${author} slaps ${text}.. ouch`,
    ],
});
