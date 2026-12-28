import { useGetMessengerAccountsQuery } from "../redux/api/messengerApi";
import { useTenant } from "./useTenant";

// Whether this hotel has the Messenger inbox (gian switches it on per hotel). False while it
// loads and when it can't be read, so nothing of Messenger shows until gian says it is on.
export const useMessengerEnabled = () => {
  const { hid } = useTenant();
  const { currentData } = useGetMessengerAccountsQuery(hid, { skip: !hid });
  return Boolean(currentData?.enabled);
};
