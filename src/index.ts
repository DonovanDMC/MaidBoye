import { startAPI, stopAPI } from "./api/index.ts";
import MaidBoye from "./Client.ts";
import Config from "./config/Config.ts";
import DB from "./db/DB.ts";
import Redis from "./db/Redis.ts";
import { syncEmojis } from "./util/EmojiSync.ts";
import { captureError, startErrorReporting } from "./util/ErrorReporting.ts";
import { getLogger, startLogging } from "./util/Logger.ts";
import { dateToReadable, elapsed, now } from "./util/Time.ts";
import { stopTimedModeration } from "./util/TimedModeration.ts";
import { stopVoteReminders } from "./util/Votes.ts";

const log = getLogger("Launch");

Config.onUnusedEnv((name) => {
    console.warn(`Unused config variable: ${name}`);
});
Config.ensureRequiredSet();
await startLogging();
startErrorReporting();

process
    .on("uncaughtException", (err) => {
        getLogger("Uncaught Exception").error(err);
        captureError(err, "uncaughtException");
    })
    .on("unhandledRejection", (reason) => {
        getLogger("Unhandled Rejection").error(reason);
        captureError(reason, "unhandledRejection");
    });

log.info(`MaidBoye ${Config.version} (${Config.gitCommit}) | Mode: ${Config.development ? "development" : "production"} | PID: ${process.pid} | Bun ${Bun.version}`);

let start = now();
await DB`SELECT 1`;
getLogger("Postgres").debug(`Connected in ${elapsed(start)}`);
start = now();
await Redis.connect();
getLogger("Redis").debug(`Connected in ${elapsed(start)}`);

const client = new MaidBoye();
start = now();
// before launching, the commands copy emojis when they load
await syncEmojis(client);
getLogger("Emojis").debug(`Synced in ${elapsed(start)}`);
const { sessionStartLimit: { remaining, total, resetAfter }, shards } = await client.rest.getBotGateway();
log.info(`Session limits: ${remaining}/${total}, resets ${dateToReadable(new Date(Date.now() + resetAfter))} | Recommended shards: ${shards}`);

let stopping = false;
async function shutdown(signal: string): Promise<void> {
    if (stopping) return;
    stopping = true;
    log.info(`Got ${signal}, shutting down`);
    stopTimedModeration();
    stopVoteReminders();
    client.disconnect(false);
    await stopAPI();
    await DB.close();
    Redis.close();
    process.exit(0);
}
process.on("SIGINT", () => void shutdown("SIGINT")).on("SIGTERM", () => void shutdown("SIGTERM"));

startAPI(client);
await client.launch();
