# The AI learns from guest chats

**Knowledge base > Edit > Learn from chats** teaches the AI from the hotel's own conversations, so nobody has to type the same answer twice.

## What it does

1. Reads the guest chats on WhatsApp, Instagram and Messenger: the last 30 days the first time, then only what is new since the last run. If some chats could not be read, the next run goes over them again.
2. Takes the answers **the team** wrote. The AI compares them with the knowledge base and returns only what is missing.
3. Lists the questions that got **no real answer**, with how often guests asked: the AI passed them to the team, replied without any facts ("Of course. What would you like to know?"), or nobody replied. Answer one here and it becomes an FAQ, so the same mistake is not made again.
4. The hotel ticks what is right, adds it, and presses **Save changes**. Every channel uses it from the next message: WhatsApp, Instagram, Messenger and the website chat share one knowledge base.

## What keeps wrong answers out

| Risk | What happens |
| --- | --- |
| A price, offer or refund was for one guest | Marked **Check first** and not ticked, also when only the field is about money (a room's `rate_from`) |
| The team said something different from the knowledge base | Shown side by side; the current value stays unless the hotel ticks the new one |
| Automatic messages look like answers | Templates, the same text in three or more chats, and "our team will respond soon" are ignored |
| Guests' personal details | Names, numbers, emails and links are removed in the browser before the AI reads anything |

Reading chats does not mark them as read and sends nothing. AI credits are used only when the team has new answers.

## What it learns best from

The team's replies in the dashboard inbox or the connected WhatsApp Business app. Answers given on a call or from a personal phone are not in the chats, so the AI cannot learn them.

## Next step: run it every night

Today a person starts it. To make it run by itself, gian needs a nightly job that does the same steps for each hotel, saves what it finds as suggestions, and sends one notification ("5 new answers to approve"). Prices, policies and refunds should always wait for approval.

## Where it is in the code

- `src/pages/KnowledgeBase/components/LearnFromChatsDialog.jsx`: the window.
- `src/pages/KnowledgeBase/hooks/useChatLessons.js`: reads the chats of the connected channels.
- `src/pages/KnowledgeBase/utils/learnFromChats.js`: who wrote what, removing personal details, what to learn. Tests: `npm run test:media`.
- It uses the document importer that **Import documents** uses, so no server change was needed.
- `kb_meta.learned_until` in the knowledge base is when it last learned.
