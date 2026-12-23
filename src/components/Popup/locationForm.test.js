import assert from "node:assert/strict";
import test from "node:test";
import { matchToForm, splitPhone, toLocation, validateLocation } from "./locationForm.js";

const countries = [
  { name: "IND", code: "+91" },
  { name: "CAN", code: "+1" },
  { name: "USA", code: "+1" },
];
const match = {
  title: "Sample Resort",
  details: {
    hotelName: "Sample Resort",
    address: "1 Beach Road",
    locality: "Miramar",
    city: "Panaji",
    state: "Goa",
    country: "India",
    pinCode: "403001",
    hotelPhone: "+91 98000 00001",
    accommodationType: "Resort",
  },
};
const blank = { name: "", category: "Hotel", dialCountry: "IND", phone: "", email: "", address: "", city: "", state: "", country: "", pincode: "" };

test("a property picked on Google fills in the form, ready to save", () => {
  const form = { ...blank, ...matchToForm(match, ["Hotel", "Resort"], countries) };
  assert.deepEqual(validateLocation(form), {});
  assert.deepEqual(toLocation(form, countries), {
    name: "Sample Resort",
    category: "Resort",
    phone: "+919800000001",
    email: "",
    address: "1 Beach Road, Miramar",
    city: "Panaji",
    state: "Goa",
    country: "India",
    pinCode: "403001",
  });
});

test("what Google doesn't know keeps what was typed", () => {
  const filled = matchToForm({ title: "Only A Name", details: {} }, ["Hotel"], countries);
  assert.deepEqual(filled, { name: "Only A Name" });
});

test("phones: shared codes follow the country, local numbers keep the selected code", () => {
  assert.deepEqual(splitPhone("+1 416 555 0100", "Canada", countries), { dialCountry: "CAN", phone: "4165550100" });
  assert.equal(splitPhone("+1 212 555 0100", "United States", countries).dialCountry, "USA");
  assert.deepEqual(splitPhone("098000 00001", "India", countries), { phone: "9800000001" });
  assert.deepEqual(splitPhone("", "", countries), {});
});

test("says what is missing or wrong", () => {
  assert.deepEqual(Object.keys(validateLocation(blank)), ["name", "phone", "city", "country"]);
  assert.ok(validateLocation({ ...blank, email: "not-an-email" }).email);
  assert.ok(validateLocation({ ...blank, category: " " }).category);
  assert.ok(validateLocation({ ...blank, phone: "123" }).phone);
});
