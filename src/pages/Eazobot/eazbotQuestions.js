// The questions a bot asks (chat_flow), set by the kind of business.
//
// The chat widget turns these keys into the lead: name, email, phone,
// check-in, check-out and "number of guest".
//
// Dates: a hotel asks for check-in and check-out in one calendar (the
// "check-in" question with date_mode "range"); a restaurant asks for one date
// (date_mode "single"). The widget reads date_mode.

export const CHECK_IN = "check-in";
export const CHECK_OUT = "check-out";
export const GUESTS = "number of guest";
export const SERVICES = "services";

// Our own account (Profile.domain): its visitors are hotels asking about our products, not
// guests booking a room, so its bots ask for a service instead of dates and guests.
const COMPANY_DOMAINS = ["fielmente", "eazotel"];

const isShown = (item) => item?.active ?? true;

const options = (values) => values.map((value) => ({ label: value, value, active: true }));

// texts per kind of business; name, email and phone are the same for all.
// `dates` is the date question for each choice: one calendar (range) or one date.
const KINDS = {
  stay: {
    dates: {
      range: "When would you like to check in and check out?",
      single: "When would you like to check in?",
    },
    dateMode: "range",
    guests: "How many guests will be staying?",
    guestOptions: ["1", "2", "3", "4", "5+"],
  },
  travel: {
    dates: {
      range: "When would you like to start and end your trip?",
      single: "When would you like to travel?",
    },
    dateMode: "range",
    guests: "How many people are travelling?",
    guestOptions: ["1", "2", "3", "4", "5+"],
  },
  restaurant: {
    dates: {
      range: "Which dates would you like to book for?",
      single: "Which date would you like to book a table for?",
    },
    dateMode: "single",
    guests: "How many people will be joining?",
    guestOptions: ["1", "2", "3", "4", "5", "6+"],
  },
};

// the products on eazotel.com
const COMPANY_SERVICES = [
  "Hotel CRM",
  "WhatsApp CRM",
  "AI website chatbot",
  "Booking engine",
  "Website builder",
  "Hotel marketing",
  "Not sure yet",
];

const servicesQuestion = (question = "What services are you looking for?") => ({
  key: SERVICES,
  question,
  type: "select",
  active: true,
  options: options(COMPANY_SERVICES),
});

// the old one-word date questions nexon saved ("Check-in date!"); reworded
// when the check-in and check-out questions are joined into one
const OLD_DATE_TEXT = /^\s*check[\s-]?(in|out)\s*date\s*[!?.]*\s*$/i;

export class QuestionPresets {
  // business category code (gian-new business_categories) -> kind of questions
  static kindOf(categoryCode, domain) {
    if (COMPANY_DOMAINS.includes(String(domain || "").toLowerCase().split(".")[0])) return "company";
    const code = String(categoryCode || "").toLowerCase();
    if (code.includes("restaurant") || code.includes("cafe") || code.includes("kitchen")) {
      return "restaurant";
    }
    if (code.startsWith("tour") || code.startsWith("travel")) return "travel";
    return "stay";
  }

  // the date question's text for a choice ("range" or "single")
  static dateQuestion(kind, mode) {
    const k = KINDS[kind] || KINDS.stay;
    return k.dates[mode] || k.dates.range;
  }

  // a new bot's questions
  static defaults(kind) {
    const k = KINDS[kind] || KINDS.stay;
    const contact = [
      { key: "name", question: "May I know your name?", type: "text", active: true },
      { key: "phone", question: "What's your phone number?", type: "number", active: true },
      { key: "email", question: "What's your email address?", type: "email", active: true },
    ];
    if (kind === "company") return [...contact, servicesQuestion()];
    return [
      ...contact,
      {
        key: CHECK_IN,
        question: k.dates[k.dateMode],
        type: "date",
        date_mode: k.dateMode,
        active: true,
      },
      { key: GUESTS, question: k.guests, type: "select", active: true, options: options(k.guestOptions) },
    ];
  }

  // A saved bot's questions shaped for the editor. A stay or travel bot with
  // separate check-in and check-out questions gets one dates question (the
  // range), kept on when either was on. Saved by the next publish.
  static fit(flow, kind) {
    if (kind === "company") return QuestionPresets.fitCompany(flow);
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
      question: checkOut && OLD_DATE_TEXT.test(checkIn.question || "") ? k.dates.range : checkIn.question,
    };
    return flow.filter((q) => q !== checkOut).map((q) => (q === checkIn ? joined : q));
  }

  // Our own bot started from the hotel questions: "number of guests" becomes the services
  // question (its answer would be saved as a guest count), keeping text that already asks for one.
  static fitCompany(flow) {
    if (flow.some((q) => q.key === SERVICES)) return flow;
    return flow.map((q) =>
      q.key === GUESTS ? servicesQuestion(/service/i.test(q.question || "") ? q.question : undefined) : q,
    );
  }

  // One edited option. What is saved follows what the visitor sees, until "Saved as" is
  // given its own text.
  static editOption(option, changes) {
    const follows = !option.value || option.value === option.label;
    if (changes.label === undefined || !follows) return { ...option, ...changes };
    return { ...option, value: changes.label, ...changes };
  }
}
