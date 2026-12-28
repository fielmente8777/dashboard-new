// Rules of the starter questions window; gian checks the same (services/dm/starterQuestions.ts).
export const MAX_QUESTIONS = 4; // Meta's limit
export const MAX_QUESTION_LENGTH = 80;

export const STARTER_EXAMPLES = [
  "What are your room rates?",
  "Is my date available?",
  "Where are you located?",
  "Can I talk to someone?",
];

// always four fields, empty ones at the end
export const toFields = (questions) =>
  Array.from({ length: MAX_QUESTIONS }, (_, i) => questions[i] || "");

export const cleanQuestions = (fields) =>
  fields.map((item) => item.replace(/\s+/g, " ").trim()).filter(Boolean);

// the first question that is there twice (capitals don't matter), or null
export const duplicateQuestion = (questions) =>
  questions.find(
    (item, i) => questions.findIndex((other) => other.toLowerCase() === item.toLowerCase()) < i,
  ) ?? null;

export const sameQuestions = (a, b) =>
  a.length === b.length && a.every((item, i) => item === b[i]);
