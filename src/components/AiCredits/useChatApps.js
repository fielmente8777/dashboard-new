import { useMessengerEnabled } from "../../hooks/useMessengerEnabled";
import { CHAT_APPS } from "./aiCredits";

// The apps to offer in a filter: Messenger only for hotels that have it.
export const useChatApps = () => {
  const messengerOn = useMessengerEnabled();
  return CHAT_APPS.filter((app) => app.id !== "messenger" || messengerOn);
};
