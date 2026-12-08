import { actionCommand } from "../../../util/cmd/Actions.ts";

export default actionCommand(import.meta.url, {
    name: "kiss",
    image: { type: "reaction", reaction: "kiss" },
});
