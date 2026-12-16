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
  assert.match(dates.question, /check-in and check-out/);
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

test("added questions are saved under their text; empty ones are dropped", () => {
  const flow = [
    ...QuestionPresets.defaults("stay"),
    { ...QuestionPresets.custom("text"), question: "Any special requests?" },
    { ...QuestionPresets.custom("text"), question: "Any special requests?" },
    { ...QuestionPresets.custom("text"), question: "Name" },
    QuestionPresets.custom("number"),
  ];
  const saved = QuestionPresets.forSave(flow);
  const keys = saved.filter((q) => q.custom).map((q) => q.key);
  assert.deepEqual(keys, ["Any special requests", "Any special requests (2)", "Name (2)"]);
  assert.equal(saved.length, 8);
  // publishing again keeps the same keys
  assert.deepEqual(QuestionPresets.forSave(saved).map((q) => q.key), saved.map((q) => q.key));
});

test("a choice question starts with two options", () => {
  assert.equal(QuestionPresets.custom("select").options.length, 2);
  assert.equal(QuestionPresets.isBuiltIn({ key: "email" }), true);
  assert.equal(QuestionPresets.isBuiltIn({ key: "Diet", custom: true }), false);
});
