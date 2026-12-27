import { describe, expect, it } from "vitest";
import { isClearYes, orderBlock, statedAllergens, statedLimits } from "./guards";

describe("clear yes", () => {
  it("accepts plain agreement", () => {
    for (const t of ["yes", "Yes please", "go ahead", "haan", "ok place it"]) expect(isClearYes(t)).toBe(true);
  });
  it("rejects questions, changes and refusals", () => {
    for (const t of ["yes but make it two", "no", "is it spicy?", "order biryani", "yesterday's one"]) {
      expect(isClearYes(t)).toBe(false);
    }
  });
});

describe("limits said in chat", () => {
  it("picks up allergens", () => {
    expect(statedAllergens(["spicy, no peanuts", "I am allergic to soy", "dairy free"]).sort())
      .toEqual(["dairy", "peanut", "soy"]);
  });
  it("separates money from minutes", () => {
    expect(statedLimits(["under 300 that arrives in 30 minutes"])).toEqual({ maxTotal: 300, maxEta: 30 });
    expect(statedLimits(["within 30 minutes"])).toEqual({ maxTotal: undefined, maxEta: 30 });
  });
});

describe("order gate", () => {
  const base = { previewShownEarlier: true, total: 400, highValueLimit: 2000 };
  it("needs an earlier preview and a yes", () => {
    expect(orderBlock({ ...base, userMessages: ["yes"], previewShownEarlier: false })).not.toBeNull();
    expect(orderBlock({ ...base, userMessages: ["order it now, add fries"] })).not.toBeNull();
    expect(orderBlock({ ...base, userMessages: ["biryani", "yes"] })).toBeNull();
  });
  it("needs two yeses above 2000", () => {
    expect(orderBlock({ ...base, total: 2500, userMessages: ["10 biryanis", "yes"] })).toContain("second");
    expect(orderBlock({ ...base, total: 2500, userMessages: ["10 biryanis", "yes", "yes"] })).toBeNull();
  });
});
