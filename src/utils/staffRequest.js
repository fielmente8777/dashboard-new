import axios from "axios";
import { refreshSignedInToken } from "./appAuth";
import { getSignedInToken } from "./session";

// A call to gian-new's staff routes, always as the person signed in, never the account
// switched into (the dashboard keeps the staff member's own token beside the client's).
// Their token lasts 15 minutes, so an expired one is renewed once.
export const staffRequest = async (config) => {
  const send = () =>
    axios({ ...config, headers: { ...config.headers, Authorization: `Bearer ${getSignedInToken()}` } });
  try {
    return await send();
  } catch (error) {
    if (error.response?.status !== 401 || !(await refreshSignedInToken())) throw error;
    return send();
  }
};
