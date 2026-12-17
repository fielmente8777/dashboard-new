// Team members between gian-new and the dashboard's older user shape. Pure (no imports), so
// `npm run test:team-members` runs it.
//
// gian-new gives access per property as "areas" ({ id: "leads", keys: ["enquiriesManagement",
// "leadgenform"] }); the dashboard's forms and pages still read nexon's flags per property
// (accessScope: { enquiriesManagement: true, ... }). `areas` always comes from gian-new's own
// list (GET /team/members or /team/members/options), so the two can't drift.

const flagsOf = (areaIds, areas) => {
  const on = new Set(areaIds ?? []);
  const scope = {};
  for (const area of areas ?? []) {
    if (on.has(area.id)) for (const key of area.keys ?? []) scope[key] = true;
  }
  return scope;
};

const isOn = (value) => value === true || String(value).toLowerCase() === "true";

// The areas a set of flags gives: an area is on when any of its flags is on.
export const areasFromScope = (accessScope, areas) =>
  (areas ?? [])
    .filter((area) => (area.keys ?? []).some((key) => isOn(accessScope?.[key])))
    .map((area) => area.id);

// GET /team/directory row -> the older user shape (names only; no access).
export const fromDirectoryEntry = (entry) => ({
  _id: entry.id,
  emailId: entry.email,
  displayName: entry.name,
  userName: entry.name,
  phone: entry.phone,
  role: entry.role,
  isAdmin: entry.isAdmin,
  isOwner: entry.isOwner,
  isActive: entry.isActive,
  assigned_location: (entry.locations ?? []).map((l) => ({ hid: l.hid, disPlayLocation: l.name, accessScope: {} })),
});

// GET /team/members member -> the older user shape, with access as flags per property, plus
// what the signed-in user may do to them.
export const fromTeamMember = (member, areas) => ({
  _id: member.id,
  emailId: member.email,
  displayName: member.name,
  userName: member.name,
  phone: member.phone,
  role: member.role,
  isAdmin: member.isAdmin,
  isOwner: member.isOwner,
  isActive: member.isActive,
  createdAt: member.createdAt,
  welcomeEmail: member.welcomeEmail ?? null,
  canEdit: Boolean(member.canEdit),
  canRemove: Boolean(member.canRemove),
  isYou: Boolean(member.isYou),
  // "full" or "front_desk" (only Front desk and Reservation desk): the plans page sells them apart
  kind: member.kind ?? "full",
  assigned_location: (member.locations ?? []).map((l) => ({
    hid: l.hid,
    disPlayLocation: l.name,
    accessScope: flagsOf(l.areas, areas),
    // gian-new's area ids as given (counting flags would count Leads twice)
    areas: [...(l.areas ?? [])],
  })),
});

const locationsFor = (assigned, areas) =>
  (assigned ?? []).map((l) => ({ hid: String(l.hid), areas: areasFromScope(l.accessScope, areas) }));

// The add/edit form's body (older shape) -> POST /team/members row
export const toNewMemberRow = (body, areas) => ({
  name: body.displayName ?? body.userName ?? "",
  email: body.emailId ?? "",
  phone: body.phone ?? "",
  password: body.access_id ?? "",
  locations: locationsFor(body.assigned_location, areas),
});

// The edit form's body -> PATCH /team/members/:id changes (an empty password keeps it)
export const toMemberChanges = (body, areas) => ({
  name: body.displayName ?? body.userName,
  phone: body.phone,
  ...(body.access_id ? { password: body.access_id } : {}),
  locations: locationsFor(body.assigned_location, areas),
});

// POST /team/members answers 200 with `rejected: true` when a row is wrong: one readable line.
export const addProblemsMessage = (result) =>
  (result?.problems ?? []).map((p) => p.message).filter(Boolean).join(" ") || "Could not add this person.";
