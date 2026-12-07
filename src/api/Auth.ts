import UserConfig from "../db/Models/UserConfig.ts";
import { getLogger } from "../util/Logger.ts";

import type { AnyPathMiddleware } from "@yiffy/bun-router";

const unauthorized = (): Response => Response.json({ error: "Unauthorized" }, { status: 401, headers: { "WWW-Authenticate": "Basic realm=\"Maid Boye\"" } });

export const apiAuth: AnyPathMiddleware<{ uConfig: UserConfig }> = async (req, server, next) => {
    const header = req.headers.get("authorization");
    if (!header?.startsWith("Basic ")) return unauthorized();
    const decoded = Buffer.from(header.slice(6), "base64").toString();
    // the key could have a colon in it, the id can't
    const split = decoded.indexOf(":");
    const id = decoded.slice(0, split), key = decoded.slice(split + 1);
    if (split === -1 || !/^\d{15,21}$/.test(id) || key === "") return unauthorized();
    const uConfig = await UserConfig.getByIDAndAPIKey(id, key);
    if (uConfig === null) return unauthorized();
    getLogger("API").info(`Request from ${id} for ${req.method} ${new URL(req.url).pathname}`);
    return next(Object.assign(req, { uConfig }), server);
};
