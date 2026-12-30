import { useApiAction } from "../../../hooks/useApiAction";
import { useTenant } from "../../../hooks/useTenant";
import { useConnectMetaLeadMutation } from "../../../redux/api/integrationsApi";
import { channelState } from "./channelSettings";

const NO_ACCOUNTS = [];

// One channel's connected accounts and what they mean (see channelState).
//   channel - INSTAGRAM or MESSENGER from ConversationalTool/InstagramDM/dmChannels.js
export const useChannelStatus = (channel, hid) => {
  const query = channel.useAccounts(hid, { skip: !hid });
  return {
    query,
    accounts: query.data?.accounts || NO_ACCOUNTS,
    state: channelState({ hid, isLoading: query.isLoading, isError: query.isError, data: query.data }),
  };
};

// "Connect with Facebook": the same Meta sign-in the inboxes use. One Facebook connection
// brings in the Page (Messenger) and the Instagram account linked to it.
export const useConnectFacebook = () => {
  const run = useApiAction();
  const { hid, ndid } = useTenant();
  const [connectMeta, { isLoading }] = useConnectMetaLeadMutation();

  const connect = async () => {
    const result = await run(connectMeta({ hid, ndid }), {
      error: "Could not start the Facebook connection.",
    });
    const url = result?.result?.docs?.authUrl;
    if (url) window.location.assign(url);
  };

  return { connect, connecting: isLoading };
};
