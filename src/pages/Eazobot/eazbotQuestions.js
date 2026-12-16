// The questions a bot asks (chat_flow), set by the kind of business.
//
// The chat widget turns these keys into the lead: name, email, phone,
// check-in, check-out and "number of guest". Any other key is a question the
// client added; its answer goes into the lead's message as "question: answer".
//
// Dates: a hotel asks for check-in and check-out in one calendar (the
// "check-in" question with date_mode "range"); a restaurant asks for one date
// (date_mode "single"). The widget reads date_mode.

export const CHECK_IN = "check-in";
export const CHECK_OUT = "check-out";
export const GUESTS = "number of guest";
const BUILT_IN_KEYS = ["name", "email", "phone", CHECK_IN, CHECK_OUT, GUESTS];

// the answer types a client can pick for a question they add
export const CUSTOM_TYPES = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "email", label: "Email" },
  { value: "date", label: "Date" },
  { value: "select", label: "Choice list" },
];

const isShown = (item) => item?.active ?? true;

const options = (values) => values.map((value) => ({ label: value, value, active: true }));

// texts per kind of business; name, email and phone are the same for all
const KINDS = {
  stay: {
    dates: "When would you like to stay? Please pick your check-in and check-out dates.",
    dateMode: "range",
    guests: "How many guests will be staying?",
    guestOptions: ["1", "2", "3", "4", "5+"],
  },
  travel: {
    dates: "When are you planning to travel? Please pick your start and end dates.",
    dateMode: "range",
    guests: "How many people are travelling?",
    guestOptions: ["1", "2", "3", "4", "5+"],
  },
  restaurant: {
    dates: "Which date would you like to book a table for?",
    dateMode: "single",
    guests: "How many people will be joining?",
    guestOptions: ["1", "2", "3", "4", "5", "6+"],
  },
};

// the old one-word date questions nexon saved ("Check-in date!"); reworded
// when the check-in and check-out questions are joined into one
const OLD_DATE_TEXT = /^\s*check[\s-]?(in|out)\s*date\s*[!?.]*\s*$/i;

export class QuestionPresets {
  // business category code (gian-new business_categories) -> kind of questions
  static kindOf(categoryCode) {
    const code = String(categoryCode || "").toLowerCase();
    if (code.includes("restaurant") || code.includes("cafe") || code.includes("kitchen")) {
      return "restaurant";
    }
    if (code.startsWith("tour") || code.startsWith("travel")) return "travel";
    return "stay";
  }

  // a new bot's questions
  static defaults(kind) {
    const k = KINDS[kind] || KINDS.stay;
    return [
      { key: "name", question: "May I know your name?", type: "text", active: true },
      { key: "phone", question: "What's your phone number?", type: "number", active: true },
      { key: "email", question: "What's your email address?", type: "email", active: true },
      { key: CHECK_IN, question: k.dates, type: "date", date_mode: k.dateMode, active: true },
      { key: GUESTS, question: k.guests, type: "select", active: true, options: options(k.guestOptions) },
    ];
  }

  // A saved bot's questions shaped for the editor. A stay or travel bot with
  // separate check-in and check-out questions gets one dates question (the
  // range), kept on when either was on. Saved by the next publish.
  static fit(flow, kind) {
    const k = KINDS[kind] || KINDS.stay;
    const checkIn = flow.find((q) => q.key === CHECK_IN && q.type === "date");
    if (!checkIn) return flow;

    if (k.dateMode === "single") {
      return flow.map((q) => (q === checkIn && !q.date_mode ? { ...q, date_mode: "single" } : q));
    }
    if (checkIn.date_mode === "single") return flow;

    const checkOut = flow.find((q) => q.key === CHECK_OUT);
    const joined = {
      ...checkIn,
      date_mode: "range",
      active: isShown(checkIn) || isShown(checkOut),
      question: checkOut && OLD_DATE_TEXT.test(checkIn.question || "") ? k.dates : checkIn.question,
    };
    return flow.filter((q) => q !== checkOut).map((q) => (q === checkIn ? joined : q));
  }

  static isBuiltIn(question) {
    return BUILT_IN_KEYS.includes(question.key) && !question.custom;
  }

  // a question the client adds; its key is set from its text on publish
  static custom(type) {
    const question = { key: `custom-${Date.now()}`, question: "", type, active: true, custom: true };
    if (type === "select") question.options = options(["Option 1", "Option 2"]);
    return question;
  }

  // On publish, a custom question's key becomes its text ("Any special
  // requests?" -> "Any special requests"), so the lead reads well. Keys stay
  // unique and never take a built-in key. Empty questions are dropped.
  static forSave(flow) {
    const used = new Set(flow.filter((q) => !q.custom).map((q) => q.key));
    return flow
      .filter((q) => !q.custom || String(q.question || "").trim())
      .map((q) => {
        if (!q.custom) return q;
        const base =
          String(q.question).trim().replace(/[?!.:]+$/, "").replace(/\s+/g, " ").slice(0, 50) ||
          "Question";
        let key = base;
        for (let n = 2; used.has(key) || BUILT_IN_KEYS.includes(key.toLowerCase()); n += 1) {
          key = `${base} (${n})`;
        }
        used.add(key);
        return { ...q, key };
      });
  }
}
