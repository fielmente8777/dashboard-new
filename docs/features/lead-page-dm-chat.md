# Instagram and Messenger chat on the lead page

A lead that came from an Instagram DM or a Messenger message shows the guest's chat on the lead page, in **Notes & activity**, the same way WhatsApp leads do.

## What the team sees

- **Instagram chat** (or **Messenger chat**) opens first; **Notes** is the second tab.
- The whole conversation, live: guest messages, team replies and AI replies.
- The message box with quick replies and files. Meta allows replies until 24 hours after the guest's last message.
- **Open in Live Chat** opens the same conversation in the inbox.

## Who is answering

The bar above the message box says who answers this guest:

| Bar | Meaning | Button |
| --- | --- | --- |
| The AI is replying to this guest | The channel's AI agent is live and answers this chat | Take over |
| The AI answers when this guest writes again | The AI is on, and the 24 hours have passed | Take over |
| Your team is replying to this guest | The AI is paused in this chat | Hand back to the AI |
| AI replies are off for Instagram | The channel has no live AI agent | Set up AI replies |

The AI needs its own agent on each channel: a WhatsApp AI does not answer Instagram. Set it up in **AI Assistant > AI agents**.

## Where it is in the code

- `src/pages/Leads/LeadDetails/LeadDmActivityCard.jsx`: the card on the lead page.
- `src/pages/Leads/leadDmChat.js`: which leads have a DM, and finding the lead's own chat.
- `src/pages/ConversationalTool/InstagramDM/components/IgChatPanel.jsx`: the chat, shared with the inbox (`embedded` on the lead page).
