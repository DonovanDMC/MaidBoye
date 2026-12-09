import achievements from "./achievements.ts";
import audit from "./audit.ts";
import categories from "./categories.ts";
import actions from "./commands/actions.ts";
import economy from "./commands/economy.ts";
import fun from "./commands/fun.ts";
import images from "./commands/images.ts";
import info from "./commands/info.ts";
import misc from "./commands/misc.ts";
import mod from "./commands/mod.ts";
import util from "./commands/util.ts";
import common from "./common.ts";
import cosmetics from "./cosmetics.ts";
import dashboard from "./dashboard.ts";
import developer from "./developer.ts";
import items from "./items.ts";
import logs from "./logs.ts";
import media from "./media.ts";
import moderation from "./moderation.ts";
import modlog from "./modlog.ts";
import names from "./names.ts";
import uses from "./uses.ts";
import webhooks from "./webhooks.ts";

export default {
    achievements,
    audit,
    categories,
    common,
    developer,
    cosmetics,
    dashboard,
    items,
    uses,
    logs,
    media,
    moderation,
    modlog,
    names,
    webhooks,
    commands: {
        ...actions,
        ...economy,
        ...fun,
        ...images,
        ...info,
        ...misc,
        ...mod,
        ...util,
    },
};
