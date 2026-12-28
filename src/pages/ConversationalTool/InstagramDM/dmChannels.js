import { FaFacebookMessenger, FaInstagram } from "react-icons/fa6";
import * as instagram from "../../../redux/api/instagramApi";
import * as messenger from "../../../redux/api/messengerApi";
import { PAGES } from "../../../routes/paths";

// The two inboxes that share these screens. Everything that differs between Instagram DMs and
// Facebook Messenger is here (gian has the same split: services/dm/dmPlatform.ts):
//   hearts     - the ❤️ sticker and ❤️ reactions (Meta has neither for Messenger)
//   maxLength  - the longest text Meta takes
//   accountName(name) - how the hotel's own account is written: "@hotel" / "Hotel Page"
//   theme      - the channel's colours, one key per use
//   use...     - the channel's requests

export const INSTAGRAM = {
  id: "instagram",
  name: "Instagram",
  icon: FaInstagram,
  page: PAGES.CHAT_INSTAGRAM,
  hearts: true,
  maxLength: 1000,
  accountName: (name) => (name ? `@${name}` : ""),

  text: {
    chat: "an Instagram chat",
    guests: "Instagram DMs to your connected account will appear here.",
    search: "Search name, @username or message",
    searchEmpty: "Try a different name or username.",
    openThere: "Open it in Instagram.",
    connectBody:
      "Connect your Facebook Page and select the Instagram business account linked to it. Guests' Instagram DMs will then show up here, and you can reply from this dashboard.",
    connectHint: "In the Meta window, tick your Page and its Instagram account.",
    subscribe: "Subscribe Pages to DMs",
    debug: "Use this to check why DMs are or aren't arriving.",
  },

  theme: {
    badge: "bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600 text-white",
    send: "bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600",
    soft: "bg-pink-500/15 text-pink-600 dark:text-pink-400",
    tint: "bg-pink-500/10",
    solid: "bg-pink-500",
    rowMark: "before:bg-pink-500",
    text: "text-pink-600 dark:text-pink-400",
    icon: "text-pink-500",
    link: "text-pink-600 dark:text-pink-300",
    count: "bg-pink-500/15 text-pink-700 dark:text-pink-300",
    pressed: "bg-pink-500/15 text-pink-600! dark:text-pink-300!",
    checked: "border-pink-500! bg-pink-500 text-white",
    checkbox: "accent-pink-500",
    hoverBorder: "hover:border-pink-500!",
    quote: "border-pink-500!",
    focus: "focus:border-pink-500! focus:ring-pink-500",
    fade: "from-pink-500/10",
    avatarRing: "hover:ring-pink-500/40",
    bubble: "border-purple-200! bg-purple-50 dark:border-purple-800! dark:bg-[#2d1f3d]",
  },

  // pushed by gian (src/constants/websocket.ts)
  events: {
    newMessage: "INSTAGRAM_NEW_MESSAGE",
    newConversation: "INSTAGRAM_NEW_CONVERSATION",
    messageStatus: "INSTAGRAM_MESSAGE_STATUS",
    conversationUpdated: "INSTAGRAM_CONVERSATION_UPDATED",
  },

  api: instagram.instagramApi,
  lists: { conversations: "getInstagramConversations", messages: "getInstagramMessages" },
  useAccounts: instagram.useGetInstagramAccountsQuery,
  useConversations: instagram.useGetInstagramConversationsQuery,
  useMessages: instagram.useGetInstagramMessagesQuery,
  useSend: instagram.useSendInstagramMessageMutation,
  useReact: instagram.useReactInstagramMessageMutation,
  useMarkRead: instagram.useMarkInstagramConversationReadMutation,
  useHandling: instagram.useUpdateInstagramHandlingMutation,
  useDeleteConversation: instagram.useDeleteInstagramConversationMutation,
  useDeleteConversations: instagram.useDeleteInstagramConversationsMutation,
  useDeleteMessages: instagram.useDeleteInstagramMessagesMutation,
  useCreateLead: instagram.useCreateInstagramLeadMutation,
  useUpdateLead: instagram.useUpdateInstagramLeadMutation,
  useStarterQuestions: instagram.useGetInstagramStarterQuestionsQuery,
  useSaveStarterQuestions: instagram.useSaveInstagramStarterQuestionsMutation,
  useSubscribe: instagram.useSubscribeInstagramMutation,
  useLazyDebug: instagram.useLazyGetInstagramDebugQuery,
};

export const MESSENGER = {
  id: "messenger",
  name: "Messenger",
  icon: FaFacebookMessenger,
  page: PAGES.CHAT_MESSENGER,
  hearts: false,
  maxLength: 1999, // Meta: under 2000
  accountName: (name) => name || "",

  text: {
    chat: "a Messenger chat",
    guests: "Messages guests send to your Facebook Page will appear here.",
    search: "Search name or message",
    searchEmpty: "Try a different name.",
    openThere: "Open it in your Facebook Page's inbox.",
    connectBody:
      "Connect your Facebook Page. Messages guests send to the Page will then show up here, and you can reply from this dashboard.",
    connectHint: "In the Meta window, tick your Page and keep every permission on.",
    subscribe: "Subscribe Pages to Messenger",
    debug: "Use this to check why Messenger messages are or aren't arriving.",
  },

  theme: {
    badge: "bg-blue-600 text-white",
    send: "bg-blue-600",
    soft: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
    tint: "bg-blue-500/10",
    solid: "bg-blue-600",
    rowMark: "before:bg-blue-500",
    text: "text-blue-600 dark:text-blue-400",
    icon: "text-blue-500",
    link: "text-blue-600 dark:text-blue-300",
    count: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
    pressed: "bg-blue-500/15 text-blue-600! dark:text-blue-300!",
    checked: "border-blue-500! bg-blue-600 text-white",
    checkbox: "accent-blue-500",
    hoverBorder: "hover:border-blue-500!",
    quote: "border-blue-500!",
    focus: "focus:border-blue-500! focus:ring-blue-500",
    fade: "from-blue-500/10",
    avatarRing: "hover:ring-blue-500/40",
    bubble: "border-blue-200! bg-blue-50 dark:border-blue-800! dark:bg-[#1b2a45]",
  },

  events: {
    newMessage: "MESSENGER_NEW_MESSAGE",
    newConversation: "MESSENGER_NEW_CONVERSATION",
    messageStatus: "MESSENGER_MESSAGE_STATUS",
    conversationUpdated: "MESSENGER_CONVERSATION_UPDATED",
  },

  api: messenger.messengerApi,
  lists: { conversations: "getMessengerConversations", messages: "getMessengerMessages" },
  useAccounts: messenger.useGetMessengerAccountsQuery,
  useConversations: messenger.useGetMessengerConversationsQuery,
  useMessages: messenger.useGetMessengerMessagesQuery,
  useSend: messenger.useSendMessengerMessageMutation,
  useReact: messenger.useReactMessengerMessageMutation, // never sent: hearts is false
  useMarkRead: messenger.useMarkMessengerConversationReadMutation,
  useHandling: messenger.useUpdateMessengerHandlingMutation,
  useDeleteConversation: messenger.useDeleteMessengerConversationMutation,
  useDeleteConversations: messenger.useDeleteMessengerConversationsMutation,
  useDeleteMessages: messenger.useDeleteMessengerMessagesMutation,
  useCreateLead: messenger.useCreateMessengerLeadMutation,
  useUpdateLead: messenger.useUpdateMessengerLeadMutation,
  useStarterQuestions: messenger.useGetMessengerStarterQuestionsQuery,
  useSaveStarterQuestions: messenger.useSaveMessengerStarterQuestionsMutation,
  useSubscribe: messenger.useSubscribeMessengerMutation,
  useLazyDebug: messenger.useLazyGetMessengerDebugQuery,
};
