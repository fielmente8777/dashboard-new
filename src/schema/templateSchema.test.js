import { test } from "node:test";
import assert from "node:assert/strict";
import { templateSchema } from "./templateSchema.js";

const base = { name: "xmas_new_year", language: "en_US", body: "Spend the holidays with your loved ones." };

test("the category survives validation", () => {
  assert.equal(templateSchema.parse({ ...base, category: "MARKETING" }).category, "MARKETING");
  assert.equal(templateSchema.parse({ ...base, category: "UTILITY" }).category, "UTILITY");
});

test("no category means Utility", () => {
  assert.equal(templateSchema.parse(base).category, "UTILITY");
});

test("an unknown category is refused", () => {
  assert.equal(templateSchema.safeParse({ ...base, category: "PROMO" }).success, false);
});

test("a Marketing carousel gets past the category check after validation", async () => {
  const { carouselProblem } = await import("../pages/Channels/Whatsapp/components/templateUtils.js");
  const image = () => new File([new Uint8Array(10)], "card.jpg", { type: "image/jpeg" });
  const card = { media: image(), body: "Two nights in a Himalayan-view residence.", buttons: [{ type: "QUICK_REPLY", text: "Check availability" }] };
  const form = templateSchema.parse({ ...base, category: "MARKETING", templateType: "CAROUSEL", cardMediaType: "IMAGE", cards: [card, card] });
  assert.equal(carouselProblem({ category: form.category, cards: form.cards, cardMediaType: form.cardMediaType }), null);
});
