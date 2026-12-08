import { actionCommand } from "../../../util/cmd/Actions.ts";

export default actionCommand(import.meta.url, {
    name: "lick",
    image: { type: "reaction", reaction: "lick" },
});
