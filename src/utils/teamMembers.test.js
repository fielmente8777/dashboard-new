// npm run test:team-members
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  addProblemsMessage,
  areasFromScope,
  fromDirectoryEntry,
  fromTeamMember,
  toMemberChanges,
  toNewMemberRow,
} from "./teamMembers.js";

// the shape gian-new sends (TEAM_ACCESS_AREAS)
const AREAS = [
  { id: "leads", label: "Leads", keys: ["enquiriesManagement", "leadgenform"] },
  { id: "whatsapp", label: "WhatsApp", keys: ["whatsapp", "whatsappmarketing"] },
  { id: "website", label: "Website (CMS)", keys: ["cms", "themes"] },
  { id: "team", label: "Team management", keys: ["usermanagement"] },
];

describe("teamMembers: gian-new areas <-> the dashboard's access flags", () => {
  it("an area is on when any of its flags is on", () => {
    assert.deepEqual(areasFromScope({ enquiriesManagement: true, cms: false, whatsappmarketing: "true" }, AREAS), [
      "leads",
      "whatsapp",
    ]);
  });

  it("a member from gian-new gets the flags of their areas at each property", () => {
    const user = fromTeamMember(
      {
        id: "m1",
        name: "Riya",
        email: "riya@lake.test",
        phone: "98765",
        role: "admin",
        isOwner: false,
        isAdmin: false,
        isActive: true,
        createdAt: null,
        locations: [{ hid: "11111111", name: "Lake View", areas: ["leads"] }],
        welcomeEmail: null,
        canEdit: true,
        canRemove: true,
        isYou: false,
      },
      AREAS,
    );
    assert.equal(user._id, "m1");
    assert.equal(user.emailId, "riya@lake.test");
    assert.deepEqual(user.assigned_location, [
      {
        hid: "11111111",
        disPlayLocation: "Lake View",
        accessScope: { enquiriesManagement: true, leadgenform: true },
        areas: ["leads"],
      },
    ]);
    assert.equal(user.canEdit, true);
    // no kind from an older gian-new = a full user (the safe count)
    assert.equal(user.kind, "full");
    assert.equal(fromTeamMember({ id: "m2", email: "d@x.test", kind: "front_desk", locations: [] }, AREAS).kind, "front_desk");
  });

  it("the add form's body becomes one gian-new row", () => {
    const row = toNewMemberRow(
      {
        emailId: "new@lake.test",
        phone: "98765 43210",
        displayName: "New Person",
        access_id: "secret123",
        assigned_location: [{ hid: 11111111, accessScope: { cms: true, usermanagement: false } }],
      },
      AREAS,
    );
    assert.deepEqual(row, {
      name: "New Person",
      email: "new@lake.test",
      phone: "98765 43210",
      password: "secret123",
      locations: [{ hid: "11111111", areas: ["website"] }],
    });
  });

  it("an edit with an empty password keeps it", () => {
    const changes = toMemberChanges({ displayName: "Riya S", phone: "1", access_id: "", assigned_location: [] }, AREAS);
    assert.equal("password" in changes, false);
    assert.equal(changes.name, "Riya S");
  });

  it("a directory row has names and properties, no access", () => {
    const user = fromDirectoryEntry({
      id: "m2",
      name: "Desk",
      email: "desk@lake.test",
      phone: null,
      role: "admin",
      isOwner: false,
      isAdmin: false,
      isActive: true,
      locations: [{ hid: "22222222", name: "Hill Top" }],
    });
    assert.deepEqual(user.assigned_location, [{ hid: "22222222", disPlayLocation: "Hill Top", accessScope: {} }]);
  });

  it("a rejected add reads as one message", () => {
    assert.equal(
      addProblemsMessage({ rejected: true, problems: [{ row: 0, field: "email", message: "This email is already used." }] }),
      "This email is already used.",
    );
  });
});
