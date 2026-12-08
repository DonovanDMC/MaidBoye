import { createCanvas, GlobalFonts, type Image, loadImage, type SKRSContext2D } from "@napi-rs/canvas";
import { UserFlags } from "oceanic.js";

import { t } from "../i18n/index.ts";

import { getFlags } from "./Bits.ts";
import { Colors, emojis } from "./Constants.ts";
import { getLogger } from "./Logger.ts";

import type { LevelInfo } from "./Leveling.ts";
import type { User } from "oceanic.js";

// noto sans, under the OFL (assets/fonts/OFL.txt). the docker image has no fonts of its own
GlobalFonts.registerFromPath(new URL("../assets/fonts/NotoSans-Regular.ttf", import.meta.url).pathname, "Noto Sans");
GlobalFonts.registerFromPath(new URL("../assets/fonts/NotoSans-Bold.ttf", import.meta.url).pathname, "Noto Sans Bold");

export const CustomBadges: Partial<Record<string, Array<string>>> = {
    "242843345402069002": ["https://cdn.discordapp.com/emojis/851308838959579152.png"],
    "935392548506189884": ["https://cdn.discordapp.com/emojis/1213921250708168814.png"],
    "157988109445758976": ["https://cdn.discordapp.com/emojis/1016753364018663514.png"],
    "339050872736579589": ["https://cdn.discordapp.com/emojis/994574107574276156.png"],
    "738684490787979304": ["https://cdn.discordapp.com/emojis/1177533288861159434.png"],
};

const { badges } = emojis;
const BadgeEmojis: Partial<Record<keyof typeof UserFlags, string>> = {
    STAFF: badges.staff,
    PARTNER: badges.partner,
    CERTIFIED_MODERATOR: badges.certifiedModerator,
    HYPESQUAD: badges.hypesquad,
    HYPESQUAD_BRAVERY: badges.hypesquadBravery,
    HYPESQUAD_BRILLIANCE: badges.hypesquadBrilliance,
    HYPESQUAD_BALANCE: badges.hypesquad_balance,
    BUG_HUNTER_LEVEL_1: badges.bugHunterLevel1,
    BUG_HUNTER_LEVEL_2: badges.bugHunterLevel2,
    VERIFIED_DEVELOPER: badges.verifiedDeveloper,
    ACTIVE_DEVELOPER: badges.activeDeveloper,
    EARLY_SUPPORTER: badges.premiumEarlySupporter,
    VERIFIED_BOT: badges.verifiedBot,
};
const emojiURL = (emoji: string): string | null => {
    const id = /(\d{15,21})>?$/.exec(emoji)?.[1];
    return id === undefined ? null : `https://cdn.discordapp.com/emojis/${id}.png`;
};

const WIDTH = 900, HEIGHT = 300, PAD = 30, AVATAR = 180;
const log = getLogger("RankCard");

async function getImage(url: string | null): Promise<Image | null> {
    if (url === null) return null;
    try {
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (!res.ok) return null;
        return await loadImage(Buffer.from(await res.arrayBuffer()));
    } catch (err) {
        log.warn(`Failed to load ${url}:`, err);
        return null;
    }
}

function roundedRect(ctx: SKRSContext2D, x: number, y: number, w: number, h: number, r: number): void {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
}

function fitText(ctx: SKRSContext2D, text: string, font: string, size: number, maxWidth: number): void {
    let current = size;
    do ctx.font = `${current--}px "${font}"`;
    while (ctx.measureText(text).width > maxWidth && current > 12);
}

const hex = (color: number): string => `#${color.toString(16).padStart(6, "0")}`;

function gradient(ctx: SKRSContext2D, colors: Array<string>, x0: number, y0: number, x1: number, y1: number): SKRSContext2D["fillStyle"] {
    if (colors.length === 1) return colors[0]!;
    const fill = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const [i, color] of colors.entries()) fill.addColorStop(i / (colors.length - 1), color);
    return fill;
}

export interface RankCardOptions {
    // gradient stops from their cosmetics, null for the defaults
    accent?: Array<string> | null;
    background?: Array<string> | null;
    // emojis for badges that aren't discord's, like voting ones
    extraBadges?: Array<string>;
    rank: number | null;
    total: number;
    user: User;
    xp: LevelInfo;
}

export async function createRankCard({ accent = null, background = null, extraBadges = [], rank, total, user, xp }: RankCardOptions): Promise<Buffer> {
    const flags = getFlags(UserFlags, user.publicFlags).filter(flag => BadgeEmojis[flag] !== undefined);
    const badgeURLs = [...flags.map(flag => emojiURL(BadgeEmojis[flag]!)), ...(CustomBadges[user.id] ?? []), ...extraBadges.map(emojiURL)];
    const [avatar, banner, ...badgeImages] = await Promise.all([
        getImage(user.avatarURL("png", 256)),
        background === null ? getImage(user.bannerURL("png", 1024)) : null,
        ...badgeURLs.map(getImage),
    ]);

    const canvas = createCanvas(WIDTH, HEIGHT);
    const ctx = canvas.getContext("2d");

    roundedRect(ctx, 0, 0, WIDTH, HEIGHT, 24);
    ctx.clip();
    ctx.fillStyle = background === null ? hex(user.accentColor ?? 0x2C2F33) : gradient(ctx, background, 0, 0, WIDTH, HEIGHT);
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    if (banner) {
        const scale = Math.max(WIDTH / banner.width, HEIGHT / banner.height);
        ctx.drawImage(banner, (WIDTH - banner.width * scale) / 2, (HEIGHT - banner.height * scale) / 2, banner.width * scale, banner.height * scale);
    }
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    roundedRect(ctx, PAD / 2, PAD / 2, WIDTH - PAD, HEIGHT - PAD, 18);
    ctx.fill();

    const avatarX = PAD + 10, avatarY = (HEIGHT - AVATAR) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(avatarX + AVATAR / 2, avatarY + AVATAR / 2, AVATAR / 2, 0, Math.PI * 2);
    ctx.clip();
    if (avatar) ctx.drawImage(avatar, avatarX, avatarY, AVATAR, AVATAR);
    else {
        ctx.fillStyle = hex(Colors.violet);
        ctx.fillRect(avatarX, avatarY, AVATAR, AVATAR);
    }
    ctx.restore();

    const textX = avatarX + AVATAR + 30, textWidth = WIDTH - textX - PAD - 10;
    ctx.textBaseline = "alphabetic";

    ctx.fillStyle = "#FFFFFF";
    fitText(ctx, user.globalName ?? user.username, "Noto Sans Bold", 42, textWidth - badgeURLs.length * 36);
    ctx.fillText(user.globalName ?? user.username, textX, 85);
    ctx.fillStyle = "#B9BBBE";
    fitText(ctx, `@${user.username}`, "Noto Sans", 24, textWidth);
    ctx.fillText(`@${user.username}`, textX, 120);

    let badgeX = WIDTH - PAD - 10 - 32;
    for (const badge of badgeImages.toReversed()) {
        if (badge === null) continue;
        ctx.drawImage(badge, badgeX, 40, 32, 32);
        badgeX -= 36;
    }

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "32px \"Noto Sans Bold\"";
    const level = t("commands.rank.level", xp.level);
    ctx.fillText(level, textX, 185);
    ctx.fillStyle = "#B9BBBE";
    ctx.font = "24px \"Noto Sans\"";
    const rankText = rank === null ? t("commands.rank.unranked") : t("commands.rank.rankOf", rank, total);
    ctx.fillText(rankText, textX + ctx.measureText(level).width + 50, 185);

    const barY = 205, barHeight = 30, required = xp.leftover + xp.needed;
    ctx.fillStyle = "rgba(255, 255, 255, 0.15)";
    roundedRect(ctx, textX, barY, textWidth, barHeight, barHeight / 2);
    ctx.fill();
    const progress = required === 0 ? 0 : Math.min(xp.leftover / required, 1);
    if (progress > 0) {
        // never thinner than its rounded ends
        const filled = Math.max(textWidth * progress, barHeight);
        // stretched over what's filled, so all of it shows
        ctx.fillStyle = accent === null ? hex(Colors.violet) : gradient(ctx, accent, textX, barY, textX + filled, barY);
        roundedRect(ctx, textX, barY, filled, barHeight, barHeight / 2);
        ctx.fill();
    }
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "18px \"Noto Sans Bold\"";
    ctx.textAlign = "right";
    ctx.fillText(`${xp.leftover.toLocaleString()} / ${required.toLocaleString()} XP`, textX + textWidth, barY + barHeight + 24);
    ctx.textAlign = "left";
    ctx.fillText(`${xp.total.toLocaleString()} total`, textX, barY + barHeight + 24);

    return canvas.encode("png");
}
