import assert from "node:assert/strict";
import test from "node:test";
import { QuestionPresets } from "./eazbotQuestions.js";

// nexon's saved questions, as most live bots have them
const nexonFlow = (checkOutOn) => [
  { key: "name", question: "What's your Name?", type: "text", active: true },
  { key: "check-in", question: "Check-in date!", type: "date", active: true },
  { key: "check-out", question: "Check-out date!", type: "date", active: checkOutOn },
  { key: "number of guest", question: "Number of guest!", type: "text", active: true },
];

test("kind of business picks the questions", () => {
  assert.equal(QuestionPresets.kindOf("hotel"), "stay");
  assert.equal(QuestionPresets.kindOf("resort"), "stay");
  assert.equal(QuestionPresets.kindOf(undefined), "stay");
  assert.equal(QuestionPresets.kindOf("restaurant"), "restaurant");
  assert.equal(QuestionPresets.kindOf("travel_agency"), "travel");
  assert.equal(QuestionPresets.kindOf("tour_operator"), "travel");
});

test("a hotel asks for both dates in one question, a restaurant for one date", () => {
  const hotel = QuestionPresets.defaults("stay");
  const restaurant = QuestionPresets.defaults("restaurant");
  assert.deepEqual(hotel.find((q) => q.key === "check-in").date_mode, "range");
  assert.equal(hotel.some((q) => q.key === "check-out"), false);
  assert.deepEqual(restaurant.find((q) => q.key === "check-in").date_mode, "single");
  assert.ok(hotel.every((q) => q.active === true));
});

test("separate check-in and check-out questions are joined for a hotel", () => {
  const fitted = QuestionPresets.fit(nexonFlow(true), "stay");
  assert.equal(fitted.some((q) => q.key === "check-out"), false);
  const dates = fitted.find((q) => q.key === "check-in");
  assert.equal(dates.date_mode, "range");
  assert.equal(dates.active, true);
  assert.equal(dates.question, "When would you like to check in and check out?");
  assert.equal(fitted.length, 3);
});

test("a reworded check-in question keeps its text when joined", () => {
  const flow = nexonFlow(false).map((q) => (q.key === "check-in" ? { ...q, question: "Your dates?" } : q));
  assert.equal(QuestionPresets.fit(flow, "stay").find((q) => q.key === "check-in").question, "Your dates?");
});

test("a restaurant's date question becomes one date and its choice is kept", () => {
  const fitted = QuestionPresets.fit(nexonFlow(false), "restaurant");
  assert.equal(fitted.find((q) => q.key === "check-in").date_mode, "single");
  const chosen = nexonFlow(false).map((q) => (q.key === "check-in" ? { ...q, date_mode: "range" } : q));
  assert.equal(QuestionPresets.fit(chosen, "restaurant").find((q) => q.key === "check-in").date_mode, "range");
});

test("fitting twice changes nothing more", () => {
  const once = QuestionPresets.fit(nexonFlow(true), "stay");
  assert.deepEqual(QuestionPresets.fit(once, "stay"), once);
});

test("each date choice has its own question", () => {
  assert.equal(QuestionPresets.dateQuestion("stay", "range"), "When would you like to check in and check out?");
  assert.equal(QuestionPresets.dateQuestion("stay", "single"), "When would you like to check in?");
  assert.equal(QuestionPresets.dateQuestion("restaurant", "single"), "Which date would you like to book a table for?");
  assert.equal(
    QuestionPresets.defaults("stay").find((q) => q.key === "check-in").question,
    "When would you like to check in and check out?",
  );
});

test("our own account's bot asks for a service, not dates or guests", () => {
  assert.equal(QuestionPresets.kindOf(undefined, "fielmente"), "company");
  assert.equal(QuestionPresets.kindOf("hotel", "sampleresort"), "stay");
  const flow = QuestionPresets.defaults("company");
  assert.deepEqual(flow.map((q) => q.key), ["name", "phone", "email", "services"]);
  assert.ok(flow.at(-1).options.length > 1);
});

test("our own bot started from the hotel questions: guests becomes services", () => {
  const flow = QuestionPresets.defaults("stay").map((q) =>
    q.key === "number of guest" ? { ...q, question: "Which service do you need?", options: [] } : q,
  );
  const fitted = QuestionPresets.fit(flow, "company");
  assert.equal(fitted.at(-1).key, "services");
  assert.equal(fitted.at(-1).question, "Which service do you need?");
  assert.ok(fitted.at(-1).options.length > 1);
  assert.equal(QuestionPresets.fit(fitted, "company"), fitted);
});

test("what is saved follows the option's text until it gets its own", () => {
  const typed = QuestionPresets.editOption({ label: "", value: "" }, { label: "Hotel CRM" });
  assert.deepEqual(typed, { label: "Hotel CRM", value: "Hotel CRM" });
  const own = QuestionPresets.editOption(typed, { value: "crm" });
  assert.deepEqual(QuestionPresets.editOption(own, { label: "CRM" }), { label: "CRM", value: "crm" });
});
