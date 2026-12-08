import { actionCommand } from "../../../util/cmd/Actions.ts";

export default actionCommand(import.meta.url, {
    name: "hug",
    image: { type: "reaction", reaction: "hug" },
});
