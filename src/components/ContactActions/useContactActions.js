import { createContext, useContext } from "react";

// filled by ContactActionsProvider (mounted around the dashboard)
export const ContactActionsContext = createContext(null);

// "+91 98765-43210" -> "+919876543210", for tel: links
export const dialable = (phone) => String(phone || "").replace(/[^\d+]/g, "");

// Outside the dashboard (no provider) the buttons fall back to the device.
const FALLBACK = {
  callGuest: ({ phone } = {}) => phone && window.location.assign(`tel:${dialable(phone)}`),
  emailGuest: ({ email } = {}) => email && window.location.assign(`mailto:${email}`),
};

// { callGuest, emailGuest } - see ContactActionsProvider
export const useContactActions = () => useContext(ContactActionsContext) || FALLBACK;
