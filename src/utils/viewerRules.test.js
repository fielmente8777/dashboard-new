// npm run test:viewer
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { emptyAccountDestination, isViewerLoginId, VIEWER_UNAVAILABLE_PATH } from "./viewerRules.js";

describe("view-only logins in the dashboard", () => {
  it("tells a Login ID from an email", () => {
    assert.equal(isViewerLoginId("spectra.northwellness"), true);
    assert.equal(isViewerLoginId(" Spectra.Test "), true);
    assert.equal(isViewerLoginId("abc-media.lake-view"), true);
    assert.equal(isViewerLoginId("owner@hotel.com"), false);
    assert.equal(isViewerLoginId("spectra"), false);
    assert.equal(isViewerLoginId("a.b.c"), false);
    assert.equal(isViewerLoginId(""), false);
  });

  // 2026-12-01: a viewer whose account came back empty was sent to "Onboard your property"
  it("never sends a view-only login to onboarding", () => {
    assert.equal(emptyAccountDestination({ isViewer: true, onboardingPath: "/onboarding/form" }), VIEWER_UNAVAILABLE_PATH);
    assert.ok(VIEWER_UNAVAILABLE_PATH.startsWith("/login"));
  });

  it("still sends a brand-new owner to onboarding", () => {
    assert.equal(emptyAccountDestination({ isViewer: false, onboardingPath: "/onboarding/form" }), "/onboarding/form");
  });
});
