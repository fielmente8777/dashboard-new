import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canResend, composeFromCampaign } from "./resendCampaign.js";

describe("Resend a campaign", () => {
  it("only once it is no longer going out", () => {
    for (const status of ["sent", "paused", "failed"]) assert.equal(canResend({ status }), true);
    for (const status of ["draft", "scheduled", "sending", "stopping"]) assert.equal(canResend({ status }), false);
    assert.equal(canResend(null), false);
  });

  it("a written message opens in the editor, with its preview text taken out of the HTML", () => {
    const html =
      '<div data-eaz-preheader style="display:none">Rooms from 20% off &amp; free breakfast' +
      "&#847;&zwnj;&nbsp;".repeat(3) +
      "</div><p>Hello <b>guest</b></p>";
    const d = composeFromCampaign({ subject: "Diwali offer", fromEmail: "stay@hotel.es", html });
    assert.equal(d.subject, "Diwali offer");
    assert.equal(d.fromEmail, "stay@hotel.es");
    assert.equal(d.previewText, "Rooms from 20% off & free breakfast");
    assert.equal(d.bodyHtml, "<p>Hello <b>guest</b></p>");
    assert.equal(d.template, null);
  });

  it("a full HTML design opens as a design", () => {
    const html = "<html><body><table><tr><td>Offer</td></tr></table></body></html>";
    const d = composeFromCampaign({ subject: "S", name: "Design", html });
    assert.equal(d.bodyHtml, "");
    assert.equal(d.template.html, html);
    assert.equal(d.template.subject, "S");
    assert.equal(d.previewText, "");
  });
});
