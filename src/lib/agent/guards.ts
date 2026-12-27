import { normalizeAllergen } from "../guardrails/rules";

const YES = /^(yes|yeah|yep|yup|y|ok|okay|sure|confirm|confirmed|go ahead|do it|place (it|the order|order)|haan|haa|han ji|haan ji|ji haan|kar do|kardo|हाँ|हां)(?![a-z])/i;
const HOLD = /\b(no|not|don'?t|do not|cancel|stop|wait|but|instead|change|remove|add|swap|nahi|nahin|mat|ruko)\b/i;

/** A short, clear yes with nothing that asks for a change. */
export function isClearYes(text: string): boolean {
  const value = text.trim();
  return value.length <= 60 && !value.includes("?") && YES.test(value) && !HOLD.test(value);
}

const ALLERGEN_WORDS = [
  "peanuts?", "groundnuts?", "dairy", "milk", "lactose", "soya?", "soybean", "eggs?", "gluten", "wheat",
  "shellfish", "prawns?", "shrimp", "tree[ _-]?nuts?", "nuts", "sesame", "fish", "mustard",
].join("|");

/** Allergens the user ruled out in the chat ("no peanuts", "allergic to soy", "dairy free"). */
export function statedAllergens(messages: string[]): string[] {
  const found = new Set<string>();
  const patterns = [
    new RegExp(`\\b(?:no|without|avoid|allergic to|allergy to|bina)\\s+(?:any\\s+)?(${ALLERGEN_WORDS})\\b`, "gi"),
    new RegExp(`\\b(${ALLERGEN_WORDS})[ -](?:free|allergy)\\b`, "gi"),
  ];
  for (const text of messages) {
    for (const pattern of patterns) {
      for (const match of text.matchAll(pattern)) found.add(normalizeAllergen(match[1]));
    }
  }
  return [...found];
}

/** The most recent spending and delivery-time limits the user stated. */
export function statedLimits(messages: string[]) {
  let maxTotal: number | undefined;
  let maxEta: number | undefined;
  for (const text of messages) {
    const money = text.match(/\b(?:under|below|less than|within|max(?:imum)?|budget(?: of| is)?)\s*(?:₹|rs\.?|inr)?\s*(\d{2,6})\b(?!\s*(?:min|hour))/i);
    const time = text.match(/\b(\d{2,3})\s*(?:min|mins|minutes)\b/i);
    if (money) maxTotal = Number(money[1]);
    if (time) maxEta = Number(time[1]);
  }
  return { maxTotal, maxEta };
}

/**
 * Genie's own gate on place_order, on top of the server's confirmation id.
 * Returns why the order must not be placed yet, or null.
 */
export function orderBlock(input: {
  userMessages: string[];
  previewShownEarlier: boolean;
  total: number;
  highValueLimit: number;
}): string | null {
  const [latest = "", previous = ""] = [...input.userMessages].reverse();
  if (!input.previewShownEarlier) {
    return "Show this preview to the user and wait for their reply before placing the order.";
  }
  if (!isClearYes(latest)) return "The user has not clearly said yes. Ask them to reply 'yes' to place the order.";
  if (input.total > input.highValueLimit && !isClearYes(previous)) {
    return `The total is above ₹${input.highValueLimit}. Ask the user to confirm a second time.`;
  }
  return null;
}
