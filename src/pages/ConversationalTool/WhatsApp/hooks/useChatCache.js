import { useMemo } from "react";
import { useDispatch } from "react-redux";
import { leadsApi } from "../../../../redux/api/leadsApi";
import { whatsappApi } from "../../../../redux/api/whatsappApi";

// Changes the loaded conversations / messages in place, without a request:
// used for what arrives over the websocket and for messages being sent.
// Each `recipe` gets the current list as an immer draft (change it, or
// return a new list).
// A chat is kept in two places: the inbox's list, and the lead page that shows
// it (getLeadChat). A change goes to both, so they never disagree.
const patchLeadChats = (conversationId, recipe) => (dispatch, getState) => {
  leadsApi.util
    .selectCachedArgsForQuery(getState(), "getLeadChat")
    .forEach((args) =>
      dispatch(
        leadsApi.util.updateQueryData("getLeadChat", args, (draft) => {
          if (draft?.conversation?._id === conversationId) recipe(draft.conversation);
        }),
      ),
    );
};

export const useChatCache = (hid) => {
  const dispatch = useDispatch();

  return useMemo(() => {
    const patchConversations = (recipe) =>
      dispatch(whatsappApi.util.updateQueryData("getConversations", hid, recipe));

    return {
      patchConversations,

      // changes one conversation: `changes` is an object, or a function of the
      // conversation that returns one
      patchConversation: (conversationId, changes) => {
        const change = (conversation) => {
          Object.assign(
            conversation,
            typeof changes === "function" ? changes(conversation) : changes,
          );
        };
        patchConversations((conversations) => {
          const conversation = conversations.find(
            (item) => item._id === conversationId,
          );
          if (conversation) change(conversation);
        });
        dispatch(patchLeadChats(conversationId, change));
      },

      patchMessages: (conversationId, recipe) =>
        dispatch(
          whatsappApi.util.updateQueryData("getMessages", conversationId, recipe),
        ),
    };
  }, [dispatch, hid]);
};
