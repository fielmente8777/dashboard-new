import assert from "node:assert/strict";
import { test } from "node:test";
import { GENERATE_ERROR, SERVICE_ERROR, generateErrorMessage } from "./generateError.js";

test("the AI company's billing and key errors are not shown to a hotel", () => {
  for (const message of [
    "Failed to generate knowledge base: Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.",
    "You exceeded your current quota, please check your plan and billing details.",
    "Incorrect API key provided",
  ]) assert.equal(generateErrorMessage(message), SERVICE_ERROR);
});

test("messages a hotel can act on stay as they are", () => {
  for (const message of ["Your AI wallet is empty. Recharge to continue.", "A knowledge base for this URL already exists. Please refresh and edit it instead.", "The website could not be reached."]) {
    assert.equal(generateErrorMessage(message), message);
  }
});

test("no message falls back to the general one", () => {
  assert.equal(generateErrorMessage(""), GENERATE_ERROR);
  assert.equal(generateErrorMessage(undefined), GENERATE_ERROR);
});
