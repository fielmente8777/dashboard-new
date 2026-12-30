// Words and checks of the Guest messages page (GuestMessages.jsx). No React in here, so it can be
// tested on its own.

export const KINDS = [
  { key: "confirmed", title: "Booking confirmation", when: "Within 10 minutes of a new booking. At night it waits until 9 am." },
  { key: "arrival", title: "Before arrival", when: "The day before check-in, from 10 am." },
  { key: "thanks", title: "Thank you and review", when: "The day after check-out, from 11 am. Only for guests marked as checked in or checked out." },
];

const titleOf = (kind) => KINDS.find((item) => item.key === kind)?.title || kind;

// where Meta's approval stands, for a message that is switched on and saved
export const approvalOf = (approval) => {
  const status = approval?.status;
  if (status === "APPROVED") return { tone: "green", label: "Approved" };
  if (["REJECTED", "DISABLED", "PAUSED"].includes(status)) {
    return { tone: "red", label: status === "PAUSED" ? "Paused by Meta" : "Refused by Meta", hint: approval.reason || "" };
  }
  if (!status || status === "waiting") {
    return { tone: "amber", label: "Goes to Meta for approval", hint: approval?.reason || "This happens by itself within 10 minutes." };
  }
  return { tone: "amber", label: "Meta is checking it", hint: "Usually a few minutes, at most a day. It starts by itself." };
};

const RESULTS = {
  sent: { tone: "green", label: "Sent" },
  sending: { tone: "gray", label: "Sending" },
  failed: { tone: "red", label: "Not sent" },
  no_number: { tone: "amber", label: "No valid number" },
};
export const resultOf = (send) => ({ ...(RESULTS[send.status] || RESULTS.sending), title: titleOf(send.kind) });

// what is on the form; the same shape is saved
export const toForm = (data) => ({
  on: Object.fromEntries(KINDS.map(({ key }) => [key, Boolean(data?.messages?.find((m) => m.kind === key)?.on)])),
  reviewLink: data?.reviewLink || "",
  checkInTime: data?.checkInTime || "",
});

// { field: what is wrong }, empty when it can be saved
export const problemsOf = (form) => {
  const problems = {};
  const link = form.reviewLink.trim();
  if (link && !/^(https:\/\/)?[^\s/:]+\.[^\s]+$/i.test(link)) problems.reviewLink = "Enter a web address that starts with https://";
  if (form.on.arrival && !form.checkInTime.trim()) problems.checkInTime = "Needed for the message before arrival";
  return problems;
};
