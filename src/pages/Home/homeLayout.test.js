// npm run test:home
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  HOME_BLOCKS,
  automaticLayout,
  completeSections,
  moveSection,
  resolveLayout,
  showsRecentLeads,
  shownSections,
} from "./homeLayout.js";

const connected = (...ids) => Object.fromEntries(ids.map((id) => [id, { connected: true }]));

describe("home layout", () => {
  it("automatic: a hotel on Google Ads, Analytics and email sees those, ads numbers on top", () => {
    const layout = automaticLayout({ apps: connected("google_ads", "google_analytics", "sender_email") });
    assert.equal(layout.headline, "google_ads");
    assert.deepEqual(shownSections(layout), ["google_ads", "website", "search_console", "email"]);
    assert.equal(showsRecentLeads(layout), false);
  });

  it("automatic: a Facebook page linked brings Meta (and leads, which come from it)", () => {
    const layout = automaticLayout({ apps: connected("meta_leads", "google_ads") });
    assert.equal(layout.headline, "leads");
    assert.deepEqual(shownSections(layout), ["leads", "google_ads", "meta"]);
  });

  it("automatic: leads count as used once any lead came in", () => {
    const layout = automaticLayout({ apps: connected("google_ads"), hasLeads: true });
    assert.equal(layout.headline, "leads");
    assert.deepEqual(shownSections(layout), ["leads", "google_ads"]);
    assert.equal(showsRecentLeads(layout), true);
  });

  it("automatic: nothing connected (or no answer yet) shows every block, leads on top", () => {
    for (const layout of [automaticLayout({ apps: {} }), automaticLayout({ apps: null })]) {
      assert.equal(layout.headline, "leads");
      assert.equal(shownSections(layout).length, HOME_BLOCKS.length - 1);
    }
  });

  it("saved: its order and choices win; a missing block is added hidden", () => {
    const layout = resolveLayout(
      { saved: true, headline: "email", sections: [{ key: "email", visible: true }, { key: "calls", visible: true }] },
      { apps: connected("google_ads") },
    );
    assert.equal(layout.automatic, false);
    assert.equal(layout.headline, "email");
    assert.deepEqual(shownSections(layout), ["email", "calls"]);
    assert.equal(layout.sections.length, HOME_BLOCKS.length);
  });

  it("saved without a headline (or one that can't be): the first visible block with numbers", () => {
    const sections = [{ key: "search_console", visible: true }, { key: "website", visible: true }];
    assert.equal(resolveLayout({ saved: true, headline: null, sections }).headline, "website");
    assert.equal(resolveLayout({ saved: true, headline: "recent_leads", sections }).headline, "website");
  });

  it("not saved: automatic", () => {
    assert.equal(resolveLayout({ saved: false }, { apps: connected("exotel") }).headline, "calls");
  });

  it("completes and moves sections", () => {
    const sections = completeSections([{ key: "calls", visible: true }, { key: "nope", visible: true }, { key: "calls" }]);
    assert.equal(sections[0].key, "calls");
    assert.equal(sections.filter((s) => s.key === "calls").length, 1);
    const moved = moveSection(sections, "calls", 1);
    assert.equal(moved[1].key, "calls");
    assert.equal(moveSection(sections, "calls", -1), sections);
  });
});
