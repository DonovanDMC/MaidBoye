import categories from "./categories.ts";
import actions from "./commands/actions.ts";
import fun from "./commands/fun.ts";
import images from "./commands/images.ts";
import info from "./commands/info.ts";
import misc from "./commands/misc.ts";
import mod from "./commands/mod.ts";
import util from "./commands/util.ts";
import common from "./common.ts";
import developer from "./developer.ts";
import logs from "./logs.ts";
import media from "./media.ts";
import moderation from "./moderation.ts";
import modlog from "./modlog.ts";
import names from "./names.ts";
import webhooks from "./webhooks.ts";

export default {
    categories,
    common,
    developer,
    logs,
    media,
    moderation,
    modlog,
    names,
    webhooks,
    commands: {
        ...actions,
        ...fun,
        ...images,
        ...info,
        ...misc,
        ...mod,
        ...util,
    },
};
