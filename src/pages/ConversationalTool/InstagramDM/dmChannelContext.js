import { createContext, useContext } from "react";

// Which inbox the chat screens are showing: INSTAGRAM or MESSENGER (dmChannels.js).
// It never changes while an inbox is open, so its `use...` hooks are safe to call.
export const DmChannelContext = createContext(null);
export const useDmChannel = () => useContext(DmChannelContext);
