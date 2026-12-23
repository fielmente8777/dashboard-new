// The location last open in each account, kept in this browser. Unlike localStorage "hid" it
// survives signing out (session.js DEVICE_PREFERENCES), so the next sign-in opens it again.
export const LAST_LOCATIONS_KEY = "eazotel_last_locations";

// staff open many clients: only the latest accounts are kept
const MAX_ACCOUNTS = 30;

// [[ndid, hid], ...], latest first
const read = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_LOCATIONS_KEY) || "[]");
    return Array.isArray(saved) ? saved.filter(Array.isArray) : [];
  } catch {
    return [];
  }
};

export const getLastLocation = (ndid) => read().find(([account]) => account === ndid)?.[1] ?? null;

export const rememberLocation = (ndid, hid) => {
  if (!ndid || !hid) return;
  const others = read().filter(([account]) => account !== ndid);
  localStorage.setItem(
    LAST_LOCATIONS_KEY,
    JSON.stringify([[ndid, String(hid)], ...others].slice(0, MAX_ACCOUNTS)),
  );
};
