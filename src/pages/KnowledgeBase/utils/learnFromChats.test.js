import assert from "node:assert/strict";
import { test } from "node:test";
import {
  answersDocuments,
  applyLessons,
  authorOf,
  exchangesOf,
  isPassedOn,
  lessonsFrom,
  pickChats,
  redact,
  reviewItems,
  startOf,
} from "./learnFromChats.js";

const at = (minute) => new Date(Date.UTC(2026, 11, 30, 10, minute)).toISOString();
const guest = (body, minute) => ({ sender: "contact", messageType: "text", body, createdAt: at(minute) });
const team = (body, minute) => ({ sender: "me", messageType: "text", body, status: "read", ai: { focus: [] }, createdAt: at(minute) });
const ai = (body, minute) => ({ ...team(body, minute), ai: { intent: "pricing" } });
const kb = (extra = {}) => ({ _id: "1", knowledge_base: { kb_meta: {}, policies: { smoking: "No smoking" }, faqs: [], ...extra } });

test("tells the team's replies from the AI's and automatic ones", () => {
  assert.equal(authorOf(guest("Hi", 1)), "guest");
  assert.equal(authorOf(ai("Hello", 1)), "ai");
  assert.equal(authorOf({ sender: "me", isAi: true, text: "Hello" }), "ai");
  assert.equal(authorOf(team("Yes, we do", 1)), "team");
  assert.equal(authorOf({ ...team("Offer", 1), messageType: "template" }), "auto");
  assert.equal(authorOf({ ...team("Not sent", 1), status: "failed" }), "auto");
});

test("a chat becomes questions with their answers, in order", () => {
  const list = exchangesOf([team("Yes, the pool is heated all winter.", 3), guest("Is the pool", 1), guest("heated?", 2), guest("Great", 4)]);
  assert.equal(list.length, 2);
  assert.deepEqual(list[0].question, ["Is the pool", "heated?"]);
  assert.deepEqual(list[0].team, ["Yes, the pool is heated all winter."]);
});

test("guests' details never leave the browser", () => {
  const clean = redact("Hi Priya, call +91 98765 43210 or mail priya@example.com, pay at https://pay.example/x1 UPI priya@okaxis, booking BK20261230A", "Priya Sharma");
  assert.doesNotMatch(clean, /priya|98765|example|okaxis|BK2026/i);
  assert.equal(redact("Rooms from ₹6,091, 9-11 Jan, check-in 2:00 PM"), "Rooms from ₹6,091, 9-11 Jan, check-in 2:00 PM");
  assert.equal(redact("The annual pass", "Ann"), "The annual pass");
});

test("only the team's own answers are lessons", () => {
  const exchanges = [
    ...exchangesOf([guest("Is the pool heated?", 1), team("Yes, the pool is heated all winter.", 2)]),
    ...exchangesOf([guest("Any bonfire tonight?", 3), ai("Yes, every evening from 7 PM.", 4)]),
    ...exchangesOf([guest("Thank you so much", 5), team("Welcome!", 6)]),
  ];
  const { answers, unanswered } = lessonsFrom(exchanges);
  assert.deepEqual(answers.map((a) => a.answer), ["Yes, the pool is heated all winter."]);
  assert.equal(unanswered.length, 0);
});

test("the same text in many chats is an automatic message", () => {
  const hello = "Namaste! Thank you for contacting our resort.";
  const exchanges = [1, 2, 3].flatMap((n) => exchangesOf([guest(`Hello ${n}`, n), team(hello, n + 10)]));
  assert.equal(lessonsFrom(exchanges).answers.length, 0);
});

test("questions the AI passed on are listed once, unless the FAQs have them", () => {
  const passed = (question, minute) => exchangesOf([guest(question, minute), ai("Our team will share the details with you shortly.", minute + 1)]);
  const exchanges = [...passed("What is the pet fee?", 1), ...passed("what is the pet fee", 5), ...passed("Do you serve alcohol?", 9)];
  const { unanswered } = lessonsFrom(exchanges, { faqs: [{ question: "Do you serve alcohol?" }] });
  assert.deepEqual(unanswered.map(({ question, count }) => [question, count]), [["what is the pet fee", 2]]);
});

test("questions nobody answered are listed too", () => {
  const hello = "Namaste! Thank you for reaching out. We would be delighted to welcome you.";
  const tap = (body, minute) => ({ ...guest(body, minute), messageType: "interactive" });
  const exchanges = [
    ...exchangesOf([guest("What is the plan on new year", 1)]),
    ...exchangesOf([guest("What is the plan on New Year?", 2), team("Our team will respond within 15 minutes during working hours.", 3)]),
    ...exchangesOf([guest("Room for 3 guests on the 30th", 4), team(hello, 5)]),
    ...exchangesOf([guest("Do you take cards?", 6), team(hello, 7)]),
    ...exchangesOf([guest("Is there a lift?", 8), team(hello, 9)]),
    // not guests' questions: a tapped button, another business's greeting, an advert
    ...exchangesOf([tap("Check availability", 10)]),
    ...exchangesOf([guest("Thank you so much", 10)]),
    ...exchangesOf([guest("Thank you for contacting Sunrise Travels. We are currently away.", 11)]),
    ...exchangesOf([guest(`Grow your hotel fast! ${"More bookings. ".repeat(40)}`, 12)]),
  ];
  const { answers, unanswered } = lessonsFrom(exchanges);
  assert.equal(answers.length, 0);
  assert.deepEqual(unanswered.map(({ question, count }) => [question, count]), [
    ["What is the plan on New Year?", 2],
    ["Is there a lift?", 1],
    ["Do you take cards?", 1],
    ["Room for 3 guests on the 30th", 1],
  ]);
});

test("keeps the facts of a team message and drops the rest", () => {
  const answerTo = (text) => lessonsFrom(exchangesOf([guest("What are the room rates?", 1), team(text, 2)])).answers[0]?.answer;
  assert.equal(answerTo("Good evening Sir. The room is ₹6,500 plus tax with breakfast for two. Our team will call you shortly."), "The room is ₹6,500 plus tax with breakfast for two.");
  assert.equal(answerTo("Hello, check-in is from 2 PM."), "Hello, check-in is from 2 PM.");
  assert.equal(answerTo("Hello, breakfast is included in every room rate."), "Hello, breakfast is included in every room rate.");
  assert.equal(answerTo("Thank you for reaching out 🌄 Our team will respond within 15–30 minutes during working hours.\n\nWe look forward to hosting you."), undefined);
});

test("reads what the AI wrote above a button", () => {
  const button = { ...ai("", 2), body: undefined, messageType: "interactive", interactive: { body: { text: "For your stay, our team can help with your booking." } } };
  const { unanswered } = lessonsFrom(exchangesOf([guest("I want to book from 1 to 3 January", 1), button]));
  assert.equal(unanswered.length, 1);
});

test("knows when the AI left it to the team", () => {
  for (const text of ["Our reservations team will confirm the price.", "Let me connect you with the front desk.", "I don't have that information.", "Hamari team aapko bata degi.", "Of course. What would you like to know more about?", "Certainly! What would you like more information about?", "Our team will get back to you here about the package."])
    assert.equal(isPassedOn(text), true, text);
  for (const text of ["Yes, breakfast is ₹799 per person.", "Our team loves welcoming families.", "Of course! Rooms start from ₹6,091. What would you like to know about them?"]) assert.equal(isPassedOn(text), false, text);
});

test("reads chats with something new, never more than 30 days back", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  assert.equal(startOf(undefined, now), Date.parse("2026-11-30T12:00:00Z"));
  assert.equal(startOf("2026-01-01T00:00:00Z", now), Date.parse("2026-11-30T12:00:00Z"));
  assert.equal(startOf("2026-12-29T12:00:00Z", now), Date.parse("2026-12-29T12:00:00Z"));

  const chats = [
    { _id: "old", lastInboundAt: "2026-10-01T00:00:00Z" },
    { _id: "new", lastInboundAt: "2026-12-30T00:00:00Z" },
    { _id: "ig", last_user_message_at: "2026-12-29T00:00:00Z" },
    { _id: "answered late", lastInboundAt: "2026-12-20T00:00:00Z", last_message: { sender: "me", created_at: "2026-12-30T06:00:00Z" } },
    { _id: "template only", last_message: { sender: "me", created_at: "2026-12-30T00:00:00Z" } },
  ];
  assert.deepEqual(pickChats(chats, startOf(undefined, now)).map((c) => c._id), ["answered late", "new", "ig"]);
  assert.deepEqual(pickChats(chats, startOf("2026-12-29T12:00:00Z", now)).map((c) => c._id), ["answered late", "new"]);
});

test("an active chat's older history is left out", () => {
  const exchanges = exchangesOf([guest("Is the pool heated?", 1), team("Yes, the pool is heated all winter.", 2), guest("Is there a gym?", 10), team("Yes, the gym opens at 6 AM.", 11)]);
  assert.deepEqual(lessonsFrom(exchanges, { from: Date.parse(at(5)) }).answers.map((a) => a.question), ["Is there a gym?"]);
});

test("long chats are split into files, and it says when some did not fit", () => {
  const make = (count) => Array.from({ length: count }, (_, n) => ({ question: `Question ${n}`, answer: "a".repeat(2000) }));
  const some = answersDocuments(make(100));
  assert.equal(some.used, 100);
  assert.ok(some.texts.length > 1 && some.texts.every((text) => text.length <= 60000 && text.startsWith("Answers our hotel team")));
  const many = answersDocuments(make(1000));
  assert.equal(many.texts.length, 10);
  assert.ok(many.used < 1000);
  assert.deepEqual(answersDocuments([]), { texts: [], used: 0 });
});

test("the review leaves out what is known and flags money", () => {
  const items = reviewItems(kb(), {
    policies: { smoking: "Smoking is fine", noise: "Quiet hours from 10 PM" },
    faqs: [{ question: "Pet fee?", answer: "₹1,500 a night" }],
  });
  assert.deepEqual(items.map(({ id, checkFirst }) => [id, checkFirst]), [["policies.noise", false], ["faqs.0", true]]);
});

test("prices and cancellation terms are flagged by their field name too", () => {
  const items = reviewItems(kb(), {
    rooms: { inventory: [{ name: "Deluxe", rate_from: 5000 }] },
    cancellation_policy: { structure: "48 hours before arrival" },
    corporate: { hall: "Seats 45" },
  });
  assert.deepEqual(items.map(({ id, checkFirst }) => [id, checkFirst]), [
    ["rooms.inventory.0", true],
    ["cancellation_policy.structure", true],
    ["corporate.hall", false],
  ]);
});

test("a run that left chats out does not move the date", () => {
  assert.equal(applyLessons(kb({ kb_meta: { learned_until: at(1) } }), { until: null }).knowledge_base.kb_meta.learned_until, at(1));
});

test("applying adds the chosen facts and answers, and changes nothing else", () => {
  const start = kb({ faqs: [{ id: "faq_pet_fee", question: "Pets?", answer: "Welcome" }] });
  const [noise] = reviewItems(start, { policies: { noise: "Quiet hours from 10 PM" } });
  const next = applyLessons(start, { items: [noise], faqs: [{ question: "Pet fee?", answer: " ₹1,500 a night " }], until: Date.parse(at(30)) });
  assert.equal(next.knowledge_base.policies.noise, "Quiet hours from 10 PM");
  assert.equal(next.knowledge_base.policies.smoking, "No smoking");
  assert.deepEqual(next.knowledge_base.faqs[1], { id: "faq_pet_fee_2", question: "Pet fee?", answer: "₹1,500 a night" });
  assert.equal(next.knowledge_base.kb_meta.learned_until, at(30));
  assert.equal(start.knowledge_base.faqs.length, 1);
});

test("facts picked from the same list are all added", () => {
  const items = reviewItems(kb(), { faqs: [{ question: "A?", answer: "one" }, { question: "B?", answer: "two" }] });
  assert.equal(applyLessons(kb(), { items }).knowledge_base.faqs.length, 2);
});
