import { afterAll, describe, expect, test } from "bun:test";

// a stand-in for llama.cpp's server, answering with whatever the test sets
let next: { content: string; delay?: number; finish?: string; status?: number } = { content: "" };
const bodies: Array<{ max_tokens: number; messages: Array<{ content: string; role: string }> }> = [];
const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(req) {
        bodies.push(await req.json() as never);
        const { content, finish = "stop", delay = 0, status = 200 } = next;
        if (delay !== 0) await Bun.sleep(delay);
        return status === 200 ? Response.json({ choices: [{ finish_reason: finish, message: { content } }] }) : new Response("nope", { status });
    },
});
process.env.MAIDBOYE_CHAT_URL = server.url.href.replace(/\/$/, "");
process.env.MAIDBOYE_CHAT_TIMEOUT = "1000";
const { cleanReply, isRefusal } = await import("../src/util/ChatFilter.ts");
const { fallbackReply, generate, Personas, withMaidEmojis } = await import("../src/util/Chat.ts");
const { replyText } = await import("../src/util/ChatFlags.ts");
afterAll(() => server.stop(true));

describe("cleaning up replies", () => {
    test("stock refusals are spotted", () => {
        expect(isRefusal("I'm sorry, but I cannot fulfill that request.")).toBe(true);
        expect(isRefusal("I can't fulfill this request.")).toBe(true);
        expect(isRefusal("As an AI, I don't have feelings")).toBe(true);
        expect(isRefusal("I-I can't do that! It's too embarrassing~")).toBe(false);
    });

    test("actions and thinking are taken out, bold stays", () => {
        expect(cleanReply("*blushes bright pink* I-I.. thank you! *fiddles with apron*", false)).toBe("I-I.. thank you!");
        expect(cleanReply("<think>hmm</think>Hi~ this is **great**", false)).toBe("Hi~ this is **great**");
        expect(cleanReply("Th-thanks *bows* ! I-I.. *fidgets* ...okay", false)).toBe("Th-thanks! I-I.. ...okay");
        expect(cleanReply("*only an action*", false)).toBeNull();
    });

    test("a reply cut off mid sentence ends at the last full one", () => {
        expect(cleanReply("I-I'd love to! Maybe we could go and", true)).toBe("I-I'd love to!");
        expect(cleanReply("no sentence end at all", true)).toBeNull();
        expect(cleanReply("no sentence end at all", false)).toBe("no sentence end at all");
    });
});

describe("replies", () => {
    test("the old fixed replies are the fallback when they match", () => {
        expect(fallbackReply("Make me a sandwich")).toContain("only if you ask nicely");
        expect(fallbackReply("bend over")).toContain("in front of everyone");
        expect(typeof fallbackReply("what's the weather")).toBe("string");
    });

    test("asks with the right persona and gives back the cleaned reply", async () => {
        next = { content: "*blushes* I-I'm not cute! ...okay maybe a little~" };
        expect(await generate("you're cute", false)).toBe("I-I'm not cute! ...okay maybe a little~");
        expect(bodies.at(-1)!.messages).toEqual([{ role: "system", content: Personas.sfw }, { role: "user", content: "you're cute" }]);
        expect(bodies.at(-1)!.max_tokens).toBe(60);
        await generate("you're cute", true);
        expect(bodies.at(-1)!.messages[0]!.content).toBe(Personas.nsfw);
    });

    test("nothing comes back for refusals, errors and timeouts", async () => {
        next = { content: "I'm sorry, but I cannot fulfill that request." };
        expect(await generate("x", false)).toBeNull();
        next = { content: "", status: 500 };
        expect(await generate("x", false)).toBeNull();
        next = { content: "too slow", delay: 1500 };
        expect(await generate("x", false)).toBeNull();
    });

    test("one at a time, and past a few waiting the rest don't wait", async () => {
        next = { content: "hi~", delay: 200 };
        const started = bodies.length;
        const results = await Promise.all(Array.from({ length: 5 }, async () => generate("hi", false)));
        // three were let in, the other two got nothing right away
        expect(results.filter(result => result === "hi~")).toHaveLength(3);
        expect(results.filter(result => result === null)).toHaveLength(2);
        expect(bodies.length - started).toBe(3);
    });
});

test("a flagged reply is saved without the note under it", () => {
    expect(replyText("H-hi~\nsecond line\n-# Written by AI, so I might say something weird or wrong. Turn it off in </settings:1>.")).toBe("H-hi~\nsecond line");
    expect(replyText("-# just small text")).toBe("-# just small text");
});

// only with the test database and redis, see preload.ts
test.skipIf(process.env.MAIDBOYE_TEST_REDIS_URL === undefined)("replies and refusals are counted, without what was said", async () => {
    const { default: Redis } = await import("../src/db/Redis.ts");
    const count = async (key: string): Promise<number> => Number(await Redis.get(`stats:chat:${key}`) ?? 0);
    const [replies, refusals] = [await count("replies"), await count("refusals")];
    next = { content: "hi~" };
    await generate("hi", false);
    next = { content: "I'm sorry, but I cannot fulfill that request." };
    await generate("x", false);
    await Bun.sleep(100);
    expect([await count("replies"), await count("refusals")]).toEqual([replies + 1, refusals + 1]);
    const keys = await Redis.keys("stats:chat:*");
    expect(keys.every(key => /^stats:chat:(?:replies|refusals)$/.test(key))).toBe(true);
});

test("Maid's faces are swapped in, and made up emojis dropped", () => {
    const maid = { happy: "<:MaidHappy:1>", shy: "<:MaidShy:2>", angry: "<a:MaidAngry:3>" };
    expect(withMaidEmojis("I-I'm not cute!~ :shy:", maid)).toBe("I-I'm not cute!~ <:MaidShy:2>");
    expect(withMaidEmojis("Yay! :MaidHappy: and :ANGRY:", maid)).toBe("Yay! <:MaidHappy:1> and <a:MaidAngry:3>");
    expect(withMaidEmojis("hi :blush: there :beta:", maid)).toBe("hi there");
    // times and links are left alone
    expect(withMaidEmojis("at 10:30: see https://maid.gay", maid)).toBe("at 10:30: see https://maid.gay");
    // before they're synced they're only names, so they're dropped
    expect(withMaidEmojis("hi :happy:", { happy: "MaidHappy", shy: "MaidShy", angry: "MaidAngry" })).toBe("hi");
});
