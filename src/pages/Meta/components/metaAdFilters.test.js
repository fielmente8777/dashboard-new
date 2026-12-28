// npm run test:meta-filters
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { EMPTY_FILTERS, activeFilterCount, applyFilters, filterOptions } from "./metaAdFilters.js";

const ad = (id, extra) => ({
  id,
  name: `Ad ${id}`,
  campaignName: "Thalasso",
  format: "Video",
  status: "Active",
  metrics: { spend: 100, ctr: 1 },
  result: { label: "purchases", count: 1, costPer: 100 },
  quality: "AVERAGE",
  engagement: "ABOVE_AVERAGE",
  conversion: "AVERAGE",
  ...extra,
});

const rows = [
  ad("1", { metrics: { spend: 485, ctr: 3.09 }, result: { label: "purchases", count: 17, costPer: 28.5 }, conversion: "BELOW_AVERAGE_35" }),
  ad("2", { campaignName: "Navidad", format: "Image", status: "Paused", metrics: { spend: 199, ctr: 2.14 }, result: { label: "link clicks", count: 924, costPer: 0.22 } }),
  ad("3", { campaignName: "Brand", result: { label: "reached", count: 118724, costPer: null }, metrics: { spend: 170, ctr: 0.33 } }),
];

describe("Meta ad filters", () => {
  it("offers only what is in the data", () => {
    const o = filterOptions(rows);
    assert.deepEqual(o.campaign.map((x) => x.value), ["all", "Brand", "Navidad", "Thalasso"]);
    assert.deepEqual(o.result.map((x) => x.value), ["all", "link clicks", "purchases", "reached"]);
    assert.deepEqual(o.status.map((x) => x.value), ["all", "Active", "Paused"]);
  });

  it("filters by campaign, result, format, status, search and rating", () => {
    const ids = (f) => applyFilters(rows, { ...EMPTY_FILTERS, ...f }).map((r) => r.id);
    assert.deepEqual(ids({}), ["1", "2", "3"]);
    assert.deepEqual(ids({ campaign: "Navidad" }), ["2"]);
    assert.deepEqual(ids({ result: "purchases" }), ["1"]);
    assert.deepEqual(ids({ format: "Image" }), ["2"]);
    assert.deepEqual(ids({ status: "Active" }), ["1", "3"]);
    assert.deepEqual(ids({ search: "brand" }), ["3"]);
    assert.deepEqual(ids({ rating: "below" }), ["1"]);
    assert.deepEqual(ids({ rating: "above" }), ["2", "3"]);
  });

  it("sorts, with no cost per result last", () => {
    const ids = (sort) => applyFilters(rows, { ...EMPTY_FILTERS, sort }).map((r) => r.id);
    assert.deepEqual(ids("results"), ["3", "2", "1"]);
    assert.deepEqual(ids("costPer"), ["2", "1", "3"]);
    assert.deepEqual(ids("ctr"), ["1", "2", "3"]);
    assert.equal(activeFilterCount({ ...EMPTY_FILTERS, sort: "ctr", campaign: "Brand" }), 1);
  });
});
