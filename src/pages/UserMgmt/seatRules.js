// The plan's user places, as the Team page and the Add user form show them. Pure (no imports),
// so `npm run test:team-members` runs it. gian-new (GET /team/seats) gives the numbers and
// refuses a member past them (409 TEAM_SEATS_FULL); this only explains it before saving.
//   seats: { enforced, planName, full: { allowed, used }, frontDesk: { allowed, used },
//            extraUserPrice, frontDeskUserPrice }   allowed -1 = unlimited

export const USER_KINDS = [
  {
    value: "full",
    label: "Full user",
    description: "Sales, reservations and managers: leads, CRM, reports, marketing.",
  },
  {
    value: "front_desk",
    label: "Front-desk user",
    description: "Check-in, check-out and bookings only. No CRM or reports.",
  },
];

const left = (count) => (count.allowed < 0 ? Number.POSITIVE_INFINITY : Math.max(0, count.allowed - count.used));
const users = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// "2 of 3 used", "Unlimited", or "" when the plan doesn't count users
export const seatLine = (seats, kind) => {
  if (!seats?.enforced) return "";
  const count = kind === "front_desk" ? seats.frontDesk : seats.full;
  return count.allowed < 0 ? "Unlimited" : `${count.used} of ${count.allowed} used`;
};

// Is there a place for one more user of `kind`? currentKind: what the person is now when
// editing (their own place is freed), null when adding. A front-desk user may take a free
// full-user place, never the other way round (the same rule as gian-new).
export const roomFor = (seats, kind, currentKind = null) => {
  if (!seats?.enforced || kind === currentKind) return { ok: true, message: "" };
  const full = { ...seats.full, used: seats.full.used - (currentKind === "full" ? 1 : 0) };
  const frontDesk = { ...seats.frontDesk, used: seats.frontDesk.used - (currentKind === "front_desk" ? 1 : 0) };
  const plan = seats.planName ? `Your ${seats.planName} plan` : "Your plan";

  if (kind === "full") {
    if (left(full) > 0) return { ok: true, message: "" };
    return {
      ok: false,
      message: `${plan} has ${users(full.allowed, "full user")}, all in use. Add more users on the Plans page, or make this person a front-desk user.`,
    };
  }
  if (left(frontDesk) > 0 || left(full) > 0) return { ok: true, message: "" };
  return {
    ok: false,
    message:
      frontDesk.allowed === 0
        ? `${plan} has no front-desk users and every full-user place is taken. Add front-desk users on the Plans page.`
        : `${plan} has ${users(frontDesk.allowed, "front-desk user")}, all in use. Add more on the Plans page.`,
  };
};
