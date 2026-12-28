import { useMemo } from "react";
import { useDispatch } from "react-redux";
import { useDmChannel } from "../dmChannelContext";

// Changes the loaded conversations / messages of the open inbox in place, without a
// request (websocket events and messages being sent). Each `recipe` gets the
// current list as an immer draft.
export const useDmCache = (hid) => {
  const dispatch = useDispatch();
  const { api, lists } = useDmChannel();

  return useMemo(() => {
    const patchConversations = (recipe) =>
      dispatch(
        api.util.updateQueryData(lists.conversations, hid, recipe),
      );

    return {
      patchConversations,

      patchConversation: (conversationId, changes) =>
        patchConversations((conversations) => {
          const conversation = conversations.find(
            (item) => item._id === conversationId,
          );
          if (conversation) Object.assign(conversation, changes);
        }),

      patchMessages: (conversationId, recipe) =>
        dispatch(
          api.util.updateQueryData(lists.messages, conversationId, recipe),
        ),
    };
  }, [api, dispatch, hid, lists]);
};
