import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getTemplateDefaults, getValuesForGuest } from "./templateValues.js";

const template = (text, samples) => ({
  components: [{ type: "BODY", text, example: { body_text: [samples] } }],
});

describe("a template sent to one guest", () => {
  it("greets the guest, not the person in the template's sample", () => {
    for (const text of ["Hi {{1}}, thank you", "Hello  {{1}}!", "Dear *{{1}}*, your stay", "🙏 Namaste {{1}}"]) {
      assert.deepEqual(getValuesForGuest(template(text, ["Rohit", "2 PM"]), "Priya").body, ["Priya", "2 PM"], text);
    }
  });

  it("leaves other first values alone", () => {
    assert.deepEqual(getValuesForGuest(template("Booking {{1}} is confirmed", ["B-12"]), "Priya").body, ["B-12"]);
    assert.deepEqual(getValuesForGuest(template("Delhi {{1}}", ["x"]), "Priya").body, ["x"]);
    assert.deepEqual(getValuesForGuest(template("Hi there", undefined), "Priya").body, []);
  });

  it("does not change the template's own samples", () => {
    const thanks = template("Hi {{1}}", ["Rohit"]);
    getValuesForGuest(thanks, "Priya");
    assert.deepEqual(getTemplateDefaults(thanks).body, ["Rohit"]);
  });
});
