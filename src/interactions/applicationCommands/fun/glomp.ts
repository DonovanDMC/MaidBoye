import { actionCommand } from "../../../util/cmd/Actions.ts";

export default actionCommand(import.meta.url, {
    name: "glomp",
    description: "Hug someone lovingly",
    option: "The person to glomp, and any other spicy text you want~!",
    title: "<3!",
    strings: (author, text) => [
        `${author} pounces on ${text}, tackling them to the floor in a giant hug!`,
    ],
});
