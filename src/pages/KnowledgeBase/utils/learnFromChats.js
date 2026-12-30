import { mergeDocumentAdditions } from "./kbMerge.js";

// "Learn from chats": what the hotel's guest chats can teach the AI.
//
// - answers the TEAM wrote become text the document importer reads: it compares
//   them with the knowledge base and returns only what is new
// - questions that got no real answer (the AI passed them on or gave no facts, or
//   nobody replied) are listed, so the hotel can answer them once
//
// Guests' names, numbers, emails and links are taken out before anything is sent.

const DAY = 24 * 60 * 60 * 1000;
export const LEARN_DAYS = 30;
// a guard for very busy hotels; a run that leaves chats out is not remembered (see `until`)
export const MAX_CHATS = 500;
// the importer takes up to 10 files
const MAX_CHARS = 60000;
const MAX_FILES = 10;
// the same text in this many chats is an automatic message, not an answer
const REPEATED = 3;

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const timeOf = (value) => {
  const time = new Date(value ?? NaN).getTime();
  return Number.isNaN(time) ? 0 : time;
};
const plain = (text) =>
  String(text || "").toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

// --- reading the chats -------------------------------------------------------

export const textOf = (message) => String(message.text || message.body || message.transcript || message.interactive?.body?.text || "").trim();
const sentAt = (message) => timeOf(message.timestamp || message.createdAt);

// "guest" | "ai" | "team" | "auto" (templates, flows, messages that were not sent)
export const authorOf = (message) => {
  if (message.sender !== "me") return "guest";
  if (message.isAi || message.ai?.intent) return "ai";
  if (message.status === "failed" || (message.messageType || "text") !== "text") return "auto";
  return "team";
};

// the last time a guest wrote in this chat (WhatsApp, or Instagram / Messenger)
export const lastGuestTime = (conversation) =>
  timeOf(conversation.lastInboundAt || conversation.last_user_message_at) ||
  (conversation.last_message?.sender === "contact" ? timeOf(conversation.last_message.created_at) : 0);

// the last message either way: a team reply can come days after the question
export const lastActivity = (conversation) =>
  Math.max(lastGuestTime(conversation), timeOf(conversation.last_message?.created_at));

// where a run starts: the last time, but never more than LEARN_DAYS back
export const startOf = (since, now = Date.now()) => Math.max(now - LEARN_DAYS * DAY, timeOf(since));

// chats worth reading: a guest wrote in them, and something was said since `from`. Newest first.
export const pickChats = (conversations, from) =>
  (conversations || [])
    .filter((conversation) => lastGuestTime(conversation) > 0 && lastActivity(conversation) > from)
    .sort((a, b) => lastActivity(b) - lastActivity(a));

// Splits a chat into what the guest asked and what came back.
export const exchangesOf = (messages, guestName = "") => {
  const list = [...(messages || [])].sort((a, b) => sentAt(a) - sentAt(b));
  const exchanges = [];
  let current = null;

  list.forEach((message) => {
    const author = authorOf(message);
    const text = textOf(message);
    if (!text && !(author === "guest" && message.messageType === "interactive")) return;
    if (author === "auto") return;

    if (author === "guest") {
      if (!current || current.team.length || current.ai.length) {
        current = { question: [], team: [], ai: [], guestName, at: 0 };
        exchanges.push(current);
      }
      // a tapped button or a sent form ("Check availability") is not a question
      if (message.messageType !== "interactive") current.question.push(text);
    } else if (current) {
      current[author].push(text);
    }
    if (current) current.at = Math.max(current.at, sentAt(message));
  });

  return exchanges;
};

// --- privacy -----------------------------------------------------------------

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const redact = (text, guestName = "") => {
  let clean = String(text || "")
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "[link]")
    .replace(/[\w.+-]+@[\w.-]+/g, "[email]")
    // phone, booking, card and ID numbers; prices and dates like 9-11 Jan stay
    .replace(/\+?\d[\d\s().-]{4,}\d/g, (match) => (match.replace(/\D/g, "").length >= 8 ? "[number]" : match))
    .replace(/\b(?=[A-Z0-9-]*\d)(?=[A-Z0-9-]*[A-Z])[A-Z0-9-]{8,}\b/g, "[number]");

  String(guestName || "")
    .split(/\s+/)
    .filter((part) => /^\p{L}[\p{L}\p{M}.'-]{2,}$/u.test(part))
    .forEach((part) => {
      clean = clean.replace(new RegExp(`(?<![\\p{L}\\p{M}])${escapeRegExp(part)}(?![\\p{L}\\p{M}])`, "giu"), "[guest]");
    });
  return clean;
};

// --- what to learn -----------------------------------------------------------

// the AI left it to the team instead of answering
const PASSED_ON = [
  /\b(?:our|the)\s+(?:\w+\s+)?(?:team|desk|staff|reservations?)\b.{0,60}\b(?:will|can|shall|to)\b.{0,40}\b(?:confirm|share|get back|get in touch|contact|reach|respond|reply|call|check|send|help)/i,
  /\b(?:let me|i['’]?ll|i will)\b.{0,30}\b(?:connect you|check with|confirm with|have the team|get the team|ask the team)/i,
  /\b(?:don['’]?t|do not) have\b.{0,30}\b(?:detail|information|info)\b/i,
  /\bteam\b.{0,40}\b(?:confirm kar|bata|sampark|contact kar)/i,
  /टीम.{0,60}(?:बता|संपर्क|पुष्टि|जानकारी)/,
  // "Of course. What would you like to know?": a question back, and no facts
  /^(?:of course|certainly|sure|yes)\b[\s\S]{0,12}\bwhat would you like\b.{0,30}\b(?:know|information|info)\b.{0,20}$/i,
];
// greetings other businesses send by themselves, and adverts
const NOT_A_GUEST = /\bthank(?:s| ?you) for (?:contacting|reaching|connecting|your message)\b|\bcurrently away\b/i;
const LONGEST_QUESTION = 400;

export const isPassedOn = (text) => PASSED_ON.some((rule) => rule.test(text));

// "Good morning Sir", "Thank you, we look forward to your visit". Not "Hello, breakfast is included".
const THANKS = /^[^\p{L}]*(?:thank(?:s| ?you)|we look forward|we would be delighted)\b[^\d₹]*$/iu;
const GREETING = /^[^\p{L}]*(?:welcome|good (?:morning|afternoon|evening)|namask?ar|namaste|hello|hi|dear|(?:warm |best )?regards)\b/iu;
const isCourtesy = (text) => THANKS.test(text) || (GREETING.test(text) && text.trim().split(/\s+/).length <= 5 && !/\d/.test(text));

// what a team message says, without "our team will call you" and greetings
const factsOf = (text) =>
  text
    .split(/(?<=[.!?।])\s+|\n+/)
    .filter((sentence) => sentence.trim() && !isPassedOn(sentence) && !isCourtesy(sentence))
    .join(" ");

// -> { answers: [{ question, answer, at }], unanswered: [{ question, count, at }] }
export const lessonsFrom = (exchanges, { from = 0, faqs = [] } = {}) => {
  const fresh = exchanges.filter((exchange) => exchange.at > from).sort((a, b) => b.at - a.at);

  const seen = new Map();
  fresh.forEach((exchange) => new Set(exchange.team.map(plain)).forEach((key) => seen.set(key, (seen.get(key) || 0) + 1)));

  const known = new Set((faqs || []).flatMap((faq) => (isObject(faq) ? [faq.question, ...(faq.variants || [])] : [])).map(plain));
  const answers = [];
  const open = new Map();

  fresh.forEach((exchange) => {
    const question = redact(exchange.question.join(" "), exchange.guestName).trim();
    // automatic texts and "our team will respond soon" are not answers
    const team = exchange.team.filter((text) => seen.get(plain(text)) < REPEATED);
    const answer = redact(team.map(factsOf).filter(Boolean).join(" "), exchange.guestName).trim();
    // "ok", "thanks" and one-word replies teach nothing
    if (answer.length >= 15 && question.length >= 3) {
      answers.push({ question, answer, at: exchange.at });
      return;
    }
    const key = plain(question);
    const answered = [...team, ...exchange.ai].some((text) => !isPassedOn(text));
    if (answered || isCourtesy(question) || key.length < 8 || known.has(key) || question.length > LONGEST_QUESTION || NOT_A_GUEST.test(question)) return;
    const same = open.get(key);
    if (same) same.count += 1;
    else open.set(key, { question, count: 1, at: exchange.at });
  });

  return { answers, unanswered: [...open.values()].sort((a, b) => b.count - a.count || b.at - a.at) };
};

const HEADER = [
  "Answers our hotel team gave to guests in chat.",
  "Add only facts that are true for every guest. Leave out anything about one guest: their dates, their booking, or a special price or discount given to them.",
  "",
  "",
].join("\n");

// The texts the importer reads, newest answers first. `used` is how many answers fit.
export const answersDocuments = (answers) => {
  const texts = [];
  let used = 0;
  for (const { question, answer } of answers) {
    const block = `Guest asked: ${question}\nOur team answered: ${answer}\n\n`.slice(0, MAX_CHARS - HEADER.length);
    const last = texts.length - 1;
    if (last >= 0 && texts[last].length + block.length <= MAX_CHARS) texts[last] += block;
    else if (texts.length < MAX_FILES) texts.push(HEADER + block);
    else break;
    used += 1;
  }
  return { texts, used };
};

// --- review ------------------------------------------------------------------

// money, offers and refunds can be one guest's deal: the hotel ticks these itself
const CHECK_FIRST =
  /₹|\b(?:rs|inr)\b\.?|\d\s?%|\b(?:prices?|pricing|rates?|tariffs?|fees?|charges?|costs?|deposits?|payments?|discounts?|offers?|refund\w*|cancel\w*|free|complimentary)\b/i;
// the field's name counts too: rate_from: 5000 says nothing about money by itself
const needsCheck = ({ path, value }) =>
  CHECK_FIRST.test(`${path.join(" ")} ${typeof value === "string" ? value : JSON.stringify(value)}`.replace(/_/g, " "));

const leaves = (value, path = []) => {
  if (value === null || value === undefined || value === "") return [];
  if (Array.isArray(value)) return value.flatMap((item, index) => (item ? [{ path: [...path, index], value: item }] : []));
  if (isObject(value)) return Object.entries(value).flatMap(([key, item]) => leaves(item, [...path, key]));
  return [{ path, value }];
};

// the additions with only one of their values
const only = ({ path, value }) =>
  path.reduceRight((inner, key) => (typeof key === "number" ? [inner] : { [key]: inner }), value);

// What the importer found, one line per fact. Facts the knowledge base already
// has (or says differently: see `conflicts`) are left out.
export const reviewItems = (kb, additions) =>
  leaves(additions)
    .filter((leaf) => mergeDocumentAdditions(kb, only(leaf)).changedSections.length > 0)
    .map((leaf) => ({
      ...leaf,
      id: leaf.path.join("."),
      checkFirst: needsCheck(leaf),
    }));

const faqId = (question) => `faq_${plain(question).replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "learned"}`;

// Adds the chosen facts and the answers typed for open questions.
// `until` is remembered, so the next run reads only newer chats. Leave it out
// when some chats were not read: the next run then goes over them again.
export const applyLessons = (kb, { items = [], faqs = [], until }) => {
  const taken = new Set((kb?.knowledge_base?.faqs || []).map((faq) => faq?.id));
  const newFaqs = faqs.map(({ question, answer }) => {
    const base = faqId(question);
    let id = base;
    for (let n = 2; taken.has(id); n += 1) id = `${base}_${n}`;
    taken.add(id);
    return { id, question: question.trim(), answer: answer.trim() };
  });

  const next = [...items.map(only), ...(newFaqs.length ? [{ faqs: newFaqs }] : [])].reduce(
    (current, addition) => mergeDocumentAdditions(current, addition).kb,
    kb,
  );
  if (!until) return next;
  const body = next.knowledge_base || {};
  return {
    ...next,
    knowledge_base: { ...body, kb_meta: { ...(body.kb_meta || {}), learned_until: new Date(until).toISOString() } },
  };
};
