import assert from "node:assert/strict";
import test from "node:test";
import { cleanQuestions, duplicateQuestion, sameQuestions, toFields } from "./starterQuestions.js";

test("there are always four fields", () => {
  assert.deepEqual(toFields([]), ["", "", "", ""]);
  assert.deepEqual(toFields(["Rates?", "Dates?"]), ["Rates?", "Dates?", "", ""]);
});

test("empty fields are left out and spaces tidied", () => {
  assert.deepEqual(cleanQuestions(["  What are   your rates? ", "", "   ", "Where are you?"]), [
    "What are your rates?",
    "Where are you?",
  ]);
});

test("the same question twice is found, whatever the capitals", () => {
  assert.equal(duplicateQuestion(["Rates?", "Dates?", "rates?"]), "rates?");
  assert.equal(duplicateQuestion(["Rates?", "Dates?"]), null);
  assert.equal(duplicateQuestion([]), null);
});

test("nothing to save when the questions and their order are unchanged", () => {
  assert.equal(sameQuestions(["a", "b"], ["a", "b"]), true);
  assert.equal(sameQuestions(["a", "b"], ["b", "a"]), false);
  assert.equal(sameQuestions([], ["a"]), false);
});
