import assert from "node:assert/strict";
import { test } from "node:test";
import { adsTogether, allCampaigns, chartRows, growth, times } from "./shopMath.js";

const part = (over) => ({ connected: true, comparable: true, currency: "EUR", spend: 100, previousSpend: 50, sales: 900, orders: 9, timeline: [], campaigns: [], ...over });

test("adds Google and Meta when both are in the shop's currency", () => {
  const all = adsTogether([part(), part({ spend: 50, sales: 60, previousSpend: 20 })], "EUR");
  assert.deepEqual([all.spend, all.sales, all.roas, all.previousSpend], [150, 960, 6.4, 70]);
});
test("never adds two currencies", () => {
  const all = adsTogether([part(), part({ currency: "INR", comparable: false })], "EUR");
  assert.deepEqual([all.mixed, all.spend, all.roas], [true, null, null]);
});
test("a platform that is not connected or still loading changes nothing", () => {
  assert.equal(adsTogether([part(), part({ connected: false, spend: 0, sales: 0 })], "EUR").roas, 9);
  assert.equal(adsTogether([part(), undefined], "EUR").roas, 9);
  assert.equal(adsTogether([undefined], "EUR").connected, false);
});
test("compares only when both have the period before", () => {
  assert.equal(adsTogether([part(), part({ previousSpend: null })], "EUR").previousSpend, null);
  assert.equal(growth(110, 100), 10);
  assert.equal(growth(110, 0), undefined);
  assert.equal(growth(110, null), undefined);
});
test("shows no spend line before the spend is known, and zero on quiet days", () => {
  const rows = chartRows([{ key: "2026-12-01" }, { key: "2026-12-02" }, { key: "2026-12-03" }], part({ knownFrom: "2026-12-02", timeline: [{ key: "2026-12-03", spend: 7 }] }));
  assert.deepEqual(rows.map((r) => r.spend), [null, 0, 7]);
  const months = chartRows([{ key: "2026-11" }, { key: "2026-12" }], part({ knownFrom: "2026-12-10", timeline: [{ key: "2026-12", spend: 7 }] }));
  assert.deepEqual(months.map((r) => r.spend), [null, 7]);
});
test("lists campaigns of both, best sales first", () => {
  const list = allCampaigns(part({ campaigns: [{ name: "a", sales: 5, spend: 1 }] }), part({ campaigns: [{ name: "b", sales: 9, spend: 1 }] }));
  assert.deepEqual(list.map((c) => [c.name, c.platform]), [["b", "meta"], ["a", "google"]]);
  assert.equal(times(6.42), "6.4×");
  assert.equal(times(null), "—");
});
