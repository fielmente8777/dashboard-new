import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";

const folder = new URL("../components/", import.meta.url);

// IntakeStep.jsx once held a copy of TabBar.jsx: the build passed, but "Generate new" crashed for
// every hotel without a knowledge base.
test("every knowledge base component file exports the component it is named after", () => {
  for (const file of readdirSync(folder).filter((name) => name.endsWith(".jsx"))) {
    const name = file.replace(".jsx", "");
    assert.match(readFileSync(new URL(file, folder), "utf8"), new RegExp(`export (default|const|function) ?(function )?\\(?${name}\\b|export default \\w+\\(${name}\\b`), file);
  }
});

test("the website form takes the props the page gives it", () => {
  const form = readFileSync(new URL("IntakeStep.jsx", folder), "utf8");
  for (const prop of ["intake", "setIntake", "generating", "error", "onGenerate", "onBack"]) assert.match(form, new RegExp(`\\b${prop}\\b`), prop);
});
