import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { blank, LIMITS, payload, pictureProblem, stepProblems } from "./whatsAppAdForm.js";

const DELHI = { key: "1", type: "city", name: "New Delhi, Delhi, India", country: "IN" };
const account = { id: "act_1", usable: true, currency: "INR", minDailyBudget: 89 };
const full = {
  ...blank("Hill Stay"),
  picture: {},
  message: "A quiet weekend",
  headline: "Rooms from ₹4,999",
  phoneNumberId: "5",
  places: [DELHI],
  adAccountId: "act_1",
  name: "Weekend",
  dailyBudget: "500",
};

describe("New WhatsApp ad form", () => {
  it("a new form asks for what only the hotel knows; the chat texts are ready", () => {
    const [ad, chat, people, budget] = stepProblems(blank("Hill Stay"), undefined);
    assert.equal(ad.length, 3);
    assert.deepEqual(chat, ["Pick a WhatsApp number"]);
    assert.deepEqual(people, ["Pick at least one place"]);
    assert.deepEqual(budget, ["Pick an ad account", "Give the ad a name", "Enter a daily budget"]);
  });

  it("a complete form has nothing missing", () => assert.ok(stepProblems(full, account).every((list) => !list.length)));

  it("a very long hotel name still leaves a greeting that fits", () =>
    assert.ok(blank("x".repeat(400)).greeting.length <= LIMITS.greeting));

  it("says when a budget is under Meta's smallest, or too high", () => {
    assert.match(stepProblems({ ...full, dailyBudget: "50" }, account)[3].join(), /89 INR/);
    assert.match(stepProblems({ ...full, dailyBudget: "9999999" }, account)[3].join(), /Ads Manager/);
  });

  it("a city inside a picked country is pointed out", () => {
    const places = [DELHI, { key: "IN", type: "country", name: "India", country: "IN" }];
    assert.match(stepProblems({ ...full, places }, account)[2].join(), /already inside a country/);
  });

  it("sends the distance for one city only, and no end date as null", () => {
    assert.equal(payload(full).radiusKm, 40);
    assert.equal(payload({ ...full, places: [DELHI, { ...DELHI, key: "2" }] }).radiusKm, null);
    assert.equal(payload(full).days, 7);
    assert.equal(payload({ ...full, days: "" }).days, null);
    assert.equal(payload(full).dailyBudget, 500);
    assert.ok(!("picture" in payload(full)));
  });

  it("pictures: type, size, pixels and shape", () => {
    const ok = { type: "image/png", size: 1000, width: 1080, height: 1080 };
    assert.equal(pictureProblem(ok), "");
    assert.equal(pictureProblem({ ...ok, width: 1200, height: 628 }), "");
    assert.equal(pictureProblem({ ...ok, width: 1080, height: 1350 }), "");
    assert.match(pictureProblem({ ...ok, type: "application/pdf" }), /JPG/);
    assert.match(pictureProblem({ ...ok, size: 9e6 }), /8 MB/);
    assert.match(pictureProblem({ ...ok, width: 500 }), /too small/);
    assert.match(pictureProblem({ ...ok, height: 1920 }), /too tall/);
  });
});
