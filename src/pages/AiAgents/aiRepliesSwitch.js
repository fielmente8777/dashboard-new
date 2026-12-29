// What the AI replies switch shows for one channel of one location. A new agent is always off, and
// the switch only works once its settings were published.
export const aiRepliesSwitch = (snapshot, { name, value }) => {
  const state = snapshot?.status?.state;
  if (state === "live") {
    return { on: true, locked: false, hint: snapshot.connected ? "The AI answers guests on its own." : `${name} is not connected, so nothing is sent.` };
  }
  if (state === "paused") {
    if (!snapshot.connected) return { on: false, locked: true, hint: `Connect ${name} to turn it on.` };
    // WhatsApp also has the older auto-replies, with their own switch
    return { on: false, locked: false, hint: value === "whatsapp" ? "This AI agent is off. Older WhatsApp auto-replies have their own switch in Settings." : "Only your team replies." };
  }
  return { on: false, locked: true, hint: state === "draft" ? "Finish the setup and go live first." : "Set up the agent first." };
};
