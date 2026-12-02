// npm run test:viewer
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  emptyAccountDestination,
  isViewerLoginId,
  parseViewerRows,
  shouldTryViewerAfter,
  VIEWER_UNAVAILABLE_PATH,
  viewerLoginIdProblem,
  viewerNameFor,
} from "./viewerRules.js";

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

  // 2026-12-02: Spectra wants its people's emails as Login IDs
  it("accepts an email as a Login ID and tries it as a view-only login after the normal sign-in", () => {
    assert.equal(viewerLoginIdProblem("Ashoo.bhatnaggar@spectrahospitality.com"), null);
    assert.equal(viewerLoginIdProblem("navneet.nagpal@spectrahospitality.com"), null);
    assert.equal(viewerLoginIdProblem("spectra.northwellness"), null);
    assert.ok(viewerLoginIdProblem("navneet@"));
    assert.ok(viewerLoginIdProblem("no dots"));
    assert.equal(shouldTryViewerAfter("navneet.nagpal@spectrahospitality.com"), true);
    assert.equal(shouldTryViewerAfter("spectra.northwellness"), false);
    assert.equal(isViewerLoginId("navneet.nagpal@spectrahospitality.com"), false);
  });

  it("names a login from its ID like gian-new does", () => {
    assert.equal(viewerNameFor("Ashoo.bhatnaggar@spectrahospitality.com"), "Ashoo Bhatnaggar");
    assert.equal(viewerNameFor("navneet.nagpal@spectrahospitality.com"), "Navneet Nagpal");
    assert.equal(viewerNameFor("spectra.northwellness"), "Spectra");
  });

  it("reads pasted rows: the client's two lines, sheets and one line of emails", () => {
    const pasted = "Ashoo.bhatnaggar@spectrahospitality.com\nnavneet.nagpal@spectrahospitality.com";
    assert.deepEqual(parseViewerRows(pasted), [
      { loginId: "ashoo.bhatnaggar@spectrahospitality.com", name: "", password: "" },
      { loginId: "navneet.nagpal@spectrahospitality.com", name: "", password: "" },
    ]);
    assert.deepEqual(parseViewerRows("Name\tLogin ID\nAshoo B\tashoo@spectra.com\tPass1234"), [
      { loginId: "ashoo@spectra.com", name: "Ashoo B", password: "Pass1234" },
    ]);
    assert.equal(parseViewerRows("a@spectra.com, b@spectra.com c@spectra.com").length, 3);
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
