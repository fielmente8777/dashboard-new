import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { showsOverview } from "../../../config/homeOverview.js";
import { adRows, googlePart, metaPart, visitsOf } from "./overviewMath.js";

const shopGoogle = { connected: true, comparable: true, currency: "EUR", spend: 600, previousSpend: 300, reported: 5000, orders: 10, sales: 1200, roas: 2 };
const shopMeta = { connected: true, comparable: true, currency: "EUR", spend: 400, previousSpend: 200, reported: 900, orders: 5, sales: 300, roas: 0.75 };

describe("home overview", () => {
  it("is on for the properties on the list, or for all with *", () => {
    assert.equal(showsOverview("38622480"), true);
    assert.equal(showsOverview(38622480), true);
    assert.equal(showsOverview("70816004"), false);
    assert.equal(showsOverview(undefined), false);
    assert.equal(showsOverview("70816004", ["*"]), true);
  });

  it("puts Google and Meta in one table with a total", () => {
    const google = googlePart({ shopPart: shopGoogle, stats: { totals: { cost: 600, clicks: 1000, impressions: 10000, conversions: 7 } } });
    const meta = metaPart({ shopPart: shopMeta, ads: { currency: "EUR", totals: { spend: 400, clicks: 250, impressions: 15000 } } });
    const [g, m, total] = adRows({ google, meta });
    assert.equal(g.cpc, 0.6);
    assert.equal(m.cpc, 1.6);
    assert.equal(total.spend, 1000);
    assert.equal(total.clicks, 1250);
    assert.equal(total.orders, 15);
    assert.equal(total.sales, 1500);
    assert.equal(total.roas, 1.5);
    assert.equal(total.reported, 5900);
  });

  it("gives no total for two currencies, and none of a number one platform did not give", () => {
    const google = googlePart({ shopPart: shopGoogle, stats: null });
    const meta = metaPart({ shopPart: { ...shopMeta, currency: "INR", comparable: false }, ads: null });
    assert.equal(adRows({ google, meta }).length, 2);
    const total = adRows({ google, meta: metaPart({ shopPart: shopMeta, ads: { totals: { clicks: 5, impressions: 50 } } }) })[2];
    assert.equal(total.clicks, null);
    assert.equal(total.cpc, null);
    assert.equal(total.spend, 1000);
  });

  it("works without a shop, from the platforms' own numbers", () => {
    const google = googlePart({ shopPart: undefined, stats: { totals: { cost: 50, clicks: 10, impressions: 100, conversionsValue: 0 } }, before: { totals: { cost: 25 } }, currency: "INR" });
    assert.equal(google.spend, 50);
    assert.equal(google.previousSpend, 25);
    assert.equal(google.reported, null);
    assert.equal(googlePart({}), null);
    assert.equal(metaPart({ ads: null }), null);
    assert.equal(adRows({ google, meta: null }).length, 1);
  });

  it("adds up the visits", () => {
    assert.deepEqual(visitsOf([{ sessions: 3, pageViews: 9 }, { sessions: 4, pageViews: 1 }]), { visits: 7, pageViews: 10 });
    assert.equal(visitsOf([]), null);
  });
});
