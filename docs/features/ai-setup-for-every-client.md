# Setting up the AI for a new client

The features are the same for every account. The **content** is each client's own: its knowledge base, its agents and its channels. This page is the standard setup, so every client starts with what works.

## What every account has without any setup

- Instagram and Messenger leads show the guest's chat on the lead page ([details](lead-page-dm-chat.md))
- The knowledge base editor, the Agent Builder, Test Agent, and the AI wallet
- Live messages, sent only to the account they belong to

## What to set up for each client

| Step | Where | Done when |
| --- | --- | --- |
| 1. Connect the channels | Live Chat | WhatsApp, Instagram and Messenger show as connected |
| 2. Create the knowledge base | Knowledge base | The questions below have answers |
| 3. Create the agent, per channel | AI agents | Saved as a draft with the instructions below |
| 4. Turn off automatic greetings | Instagram or Meta Business Suite | A new guest gets one reply, not two. An automatic greeting counts as a reply from the team and pauses the AI in that chat |
| 5. Test like a guest | AI agents > Test Agent | The test messages below get a good answer |
| 6. Add AI credits | Credits & Wallet | Enough for a month of replies |
| 7. Publish | AI agents | AI replies: On |

## Instructions for the agent

Paste into **Prompt & Rules > Instructions**. They name no hotel, so they fit any client that takes bookings.

```
Act as a consultative stay advisor whose goal is a confirmed booking.
Answer the guest's question fully first, with room, inclusions, price and policy details from the knowledge base.
Learn their dates, group size and occasion, one question at a time.
Recommend the one or two best-fit rooms and say why. Check availability, then offer the next step to book.
If they hesitate, explain the value and what is included. Never invent prices or discounts.
Politely close sales pitches from vendors.
```

## Response rules for the knowledge base

Learned from real chats. Add them under **Chatbot Config > Response Rules**.

1. When a guest asks for information, prices, a tariff or a package, give the facts and the starting price in the first reply. Never answer only with "What would you like to know?" or "Our team will get in touch".
2. When a guest gives dates, check live availability straight away and reply with rooms and prices.
3. When a guest asks for the menu, the location or room details, send the link in that reply.
4. Adverts, job requests and automatic greetings from other businesses are not booking enquiries. Reply once, briefly, without selling.
5. A guest who paid twice, waits for a refund or says nobody replied gets an apology and goes to the team at once.

## Questions every knowledge base must answer

- Starting price of every room, what is included, and tax
- Check-in and check-out times, and ID needed
- Cancellation and refund terms, the same as on the booking page
- Meals: what is included, prices and timings
- Extra bed, children's ages and price
- Pets, smoking, alcohol, visitors
- Parking, Wi-Fi, distance from the nearest station and airport
- Weddings, groups and events: capacity and who to contact
- This season's packages, such as New Year

An empty field makes the AI pass the question to the team.

## Test messages

- Can I get more info on this?
- We are 2 adults and a 6 year old, 9 to 11 January. Price?
- Is breakfast included? What time is dinner?
- What if I cancel? Do I get a refund?
- Do you have a package for New Year?
- I already paid and want to cancel.

## Next step

New clients still paste these by hand. If the instructions become the default text of the starter template in gian (`modules/ai-agents/templates/agentTemplates.ts`), and the response rules part of every generated knowledge base, each new account starts with them.
