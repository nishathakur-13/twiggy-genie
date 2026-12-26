import { describe, expect, it } from "vitest";
import { checkDish, needsExtraConfirmation, type Diet } from "./rules";

const dish = (vegType: "veg" | "egg" | "nonveg", jainFriendly = false, allergens: string[] = []) =>
  ({ vegType, jainFriendly, allergens });
const user = (diet: Diet, allergens: string[] = []) => ({ diet, allergens });

describe("diet", () => {
  it("blocks egg and meat for vegetarians", () => {
    expect(checkDish(dish("egg"), user("veg")).ok).toBe(false);
    expect(checkDish(dish("nonveg"), user("veg")).ok).toBe(false);
  });
  it("needs a jain friendly veg dish for jain users", () => {
    expect(checkDish(dish("veg", false), user("jain")).ok).toBe(false);
    expect(checkDish(dish("veg", true), user("jain")).ok).toBe(true);
  });
  it("allows egg but not meat for eggetarians", () => {
    expect(checkDish(dish("egg"), user("eggetarian")).ok).toBe(true);
    expect(checkDish(dish("nonveg"), user("eggetarian")).ok).toBe(false);
  });
});

describe("allergens", () => {
  it("matches other spellings", () => {
    expect(checkDish(dish("veg", false, ["peanut"]), user("veg", ["Groundnuts"])).ok).toBe(false);
    expect(checkDish(dish("veg", false, ["tree_nut"]), user("veg", ["tree nuts"])).ok).toBe(false);
  });
  it("treats egg dishes as containing egg", () => {
    expect(checkDish(dish("egg"), user("nonveg", ["egg"])).ok).toBe(false);
  });
});

describe("high value", () => {
  it("asks again only above 2000", () => {
    expect(needsExtraConfirmation(2000)).toBe(false);
    expect(needsExtraConfirmation(2001)).toBe(true);
  });
});
