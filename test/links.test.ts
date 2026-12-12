import { expect, test } from "bun:test";

const { inviteSource } = await import("../src/api/routes/links.tsx");

test("invite states give where the invite came from", () => {
    expect(inviteSource("eyJkIjoxNjc2ODEzNTMxNjA5LCJzIjoiYm90In0")).toBe("bot");
    expect(inviteSource("eyJzIjoiZGlzY29yZGJvdHMubmV0In0")).toBe("discordbots.net");
    // discordbots.net's old link, cut off before the source
    expect(inviteSource("eyJkIjoxNzk2Nzc0NDQwMzQyLCJzIjoiZ")).toBe("discordbots.net");
    expect(inviteSource("eyJkIjoxNjc2ODEzNTMxNjA5LCJzIjoiZ")).toBeNull();
    expect(inviteSource("nonsense")).toBeNull();
});
