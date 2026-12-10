// tidies up what the chat model writes before it's sent. stock refusals get a fixed reply instead

// the stock refusals models fall back to, which break character
const REFUSAL = /\b(?:i(?:'m| am) sorry,? but|i (?:can ?not|can't|won't) (?:fulfill|help with|assist|provide|create|generate|comply)|as an ai\b|language model)/i;
export const isRefusal = (text: string): boolean => REFUSAL.test(text);

/** Tidies up a reply, or null if there's nothing worth sending */
export function cleanReply(text: string, cutOff: boolean): string | null {
    let out = text
        // thinking, from models that do it even when asked not to
        .replace(/<think>[\s\S]*?(?:<\/think>|$)/g, "")
        // *actions*, which it's told not to write but often does anyway. **bold** is left alone
        .replace(/(?<!\*)\*(?!\*)[^*\n]{1,200}\*(?!\*)/g, "")
        .replace(/[ \t]+/g, " ")
        // punctuation left on its own where an action was taken out, not the start of an ellipsis
        .replace(/ +([,.!?~]+)(?=\s|$)/g, "$1")
        .trim();
    // ran out of tokens mid sentence, so it ends at the last full one
    if (cutOff) {
        const end = Math.max(...[".", "!", "?", "~"].map(char => out.lastIndexOf(char)));
        out = end > 0 ? out.slice(0, end + 1).trim() : "";
    }
    return out.length === 0 ? null : out.slice(0, 500);
}
