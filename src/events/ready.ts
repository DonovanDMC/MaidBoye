import { startAutoPosting } from "../util/AutoPosting.ts";
import { startBotLists } from "../util/BotLists.ts";
import { defineEvent } from "../util/ClientEvent.ts";
import { registerCommands } from "../util/cmd/Registration.ts";
import { getPresence } from "../util/Constants.ts";
import { startFurryBotStatus } from "../util/FurryBotStatus.ts";
import { startGuildCleanup } from "../util/GuildCleanup.ts";
import { getLogger } from "../util/Logger.ts";
import { syncEntitlements } from "../util/Premium.ts";
import { track } from "../util/Stats.ts";
import { ms } from "../util/Time.ts";
import { startTimedModeration } from "../util/TimedModeration.ts";
import { startVoteReminders } from "../util/Votes.ts";

let ready = false;
export default defineEvent("ready", async function readyEvent() {
    const log = getLogger("Ready");
    if (ready) {
        log.warn("Ready event called after first ready, ignoring.");
        return;
    }
    ready = true;
    // registering commands can take a while, so this starts first
    let lastPresence: ReturnType<typeof getPresence>;
    const updatePresence = (): void => {
        const presence = getPresence();
        if (!presence || presence === lastPresence) return;
        lastPresence = presence;
        this.editStatus(presence.status, presence.activities).catch((err: unknown) => { log.warn("Failed to update the status:", err); });
    };
    updatePresence();
    setInterval(updatePresence, 1000);
    await registerCommands(this);
    startTimedModeration(this);
    startVoteReminders(this);
    startGuildCleanup(this);
    startAutoPosting(this);
    startFurryBotStatus();
    startBotLists(this);
    syncEntitlements(this).catch((err: unknown) => { log.error("Failed to sync entitlements:", err); });
    log.info(`Ready as ${this.user.tag} in ${ms(Math.round(performance.now()), { words: true, ms: true, shortMS: true })}`);
    track("READY");
});
