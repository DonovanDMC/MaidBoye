import { actionCommand } from "../../../util/cmd/Actions.ts";
import Yiffy from "../../../util/req/Yiffy.ts";

export default actionCommand(import.meta.url, {
    name: "flop",
    image: { type: "yiffy", always: true, get: async () => Yiffy.images.furry.flop() },
});
