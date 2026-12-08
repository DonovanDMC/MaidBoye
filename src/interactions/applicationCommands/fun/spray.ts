import { t } from "../../../i18n/index.ts";
import { actionCommand } from "../../../util/cmd/Actions.ts";
import { emojis } from "../../../util/Constants.ts";

export default actionCommand(import.meta.url, {
    name: "spray",
    title: `${t("commands.spray.title")} ${emojis.custom.spray.repeat(3)}`,
});
