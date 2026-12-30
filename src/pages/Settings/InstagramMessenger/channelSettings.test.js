import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { accountLabel, buildMenu, channelState, readSection } from "./channelSettings.js";

const ids = (menu) => menu.flatMap((group) => group.items.map((item) => item.id));

describe("Instagram & Messenger settings menu", () => {
  it("shows Messenger only when it is switched on for the hotel", () => {
    assert.ok(!ids(buildMenu({ messengerOn: false })).some((id) => id.startsWith("messenger")));
    assert.deepEqual(
      ids(buildMenu({ messengerOn: true })).filter((id) => id.startsWith("messenger")),
      ["messenger-connection", "messenger-starters", "messenger-ai"],
    );
  });

  it("opens the section in the address, or the overview for an unknown or hidden one", () => {
    const menu = buildMenu({ messengerOn: false });
    assert.deepEqual(readSection("instagram-starters", menu), { id: "instagram-starters", channel: "instagram", part: "starters" });
    assert.deepEqual(readSection("leads", menu), { id: "leads" });
    assert.deepEqual(readSection("messenger-ai", menu), { id: "overview" });
    assert.deepEqual(readSection(null, menu), { id: "overview" });
  });
});

describe("channel state", () => {
  it("reads the accounts answer", () => {
    assert.equal(channelState({ hid: null }), "loading");
    assert.equal(channelState({ hid: "1", isLoading: true }), "loading");
    assert.equal(channelState({ hid: "1", isError: true }), "error");
    assert.equal(channelState({ hid: "1", data: { enabled: false, accounts: [] } }), "off");
    assert.equal(channelState({ hid: "1", data: { accounts: [] } }), "disconnected");
    assert.equal(channelState({ hid: "1", data: { enabled: true, accounts: [{ igAccountId: 1 }] } }), "connected");
  });

  it("names an account the way the channel writes it", () => {
    const instagram = { accountName: (name) => (name ? `@${name}` : "") };
    const messenger = { accountName: (name) => name || "" };
    assert.equal(accountLabel(instagram, { igUsername: "sparv", igAccountId: 9 }), "@sparv");
    assert.equal(accountLabel(messenger, { pageName: "Sparv Resort", igAccountId: 9 }), "Sparv Resort");
    assert.equal(accountLabel(messenger, { igAccountId: 9 }), "9");
  });
});
