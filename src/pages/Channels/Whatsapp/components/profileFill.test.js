// node --test src/pages/Channels/Whatsapp/components/profileFill.test.js
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HotelProfileFill } from "./profileFill.js";

const aroha = {
  hotelEmail: "colinkumar@gmail.com",
  hotelDescription: "Best Hotel",
  hotels: { 70816004: { local: "Aroha Palms", city: "Mandrem", state: "Goa", country: "India", pinCode: "112233" } },
};
const empty = { about: "", description: "", email: "", address: "", vertical: "", websites: [""] };

describe("HotelProfileFill", () => {
  it("fills email, address and industry, and skips the sign-up placeholders", () => {
    const { form, filled } = new HotelProfileFill(aroha, "70816004").fill(empty);
    assert.equal(form.email, "colinkumar@gmail.com");
    assert.equal(form.address, "Aroha Palms, Mandrem, Goa, India"); // no 112233
    assert.equal(form.description, ""); // "Best Hotel" is not a description
    assert.equal(form.vertical, "HOTEL");
    assert.deepEqual(filled, ["email", "address", "industry"]);
  });

  it("never overwrites what the hotel already typed", () => {
    const { form, filled } = new HotelProfileFill(aroha, "70816004").fill({ ...empty, email: "stay@aroha.com", vertical: "TRAVEL" });
    assert.equal(form.email, "stay@aroha.com");
    assert.equal(form.vertical, "TRAVEL");
    assert.deepEqual(filled, ["address"]);
  });

  it("uses a real description and a real PIN code", () => {
    const hotel = { hotelDescription: "  Beach   villas  ", hotels: { 1: { city: "Mandrem", state: "Goa", pinCode: "403527" } } };
    const { form } = new HotelProfileFill(hotel, "1").fill(empty);
    assert.equal(form.description, "Beach villas");
    assert.equal(form.address, "Mandrem, Goa, 403527");
  });

  it("does nothing harmful without hotel details", () => {
    const { form, filled } = new HotelProfileFill(undefined, undefined).fill(empty);
    assert.equal(form.email, "");
    assert.deepEqual(filled, ["industry"]);
  });
});

describe("HotelProfileFill with a Facebook Page", () => {
  const page = { pageName: "Aroha Palms", about: "Beach villas in Mandrem", email: "stay@aroha.com", website: "https://aroha.com", address: "Mandrem, Goa 403527" };

  it("takes the page's details first, then the hotel record", () => {
    const { form, filled } = new HotelProfileFill(aroha, "70816004", page).fill(empty);
    assert.equal(form.about, "Beach villas in Mandrem");
    assert.equal(form.email, "stay@aroha.com");
    assert.equal(form.address, "Mandrem, Goa 403527");
    assert.deepEqual(form.websites, ["https://aroha.com"]);
    assert.deepEqual(filled, ["about", "email", "address", "website", "industry"]);
  });

  it("cuts a long page About to WhatsApp's 139 characters", () => {
    const { form } = new HotelProfileFill({}, "", { about: "x".repeat(300) }).fill(empty);
    assert.equal(form.about.length, 139);
  });

  it("keeps a website the hotel typed", () => {
    const { form } = new HotelProfileFill({}, "", page).fill({ ...empty, websites: ["https://mine.com"] });
    assert.deepEqual(form.websites, ["https://mine.com"]);
  });
});
