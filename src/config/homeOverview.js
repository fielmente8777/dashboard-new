// The overview at the top of the dashboard home page (shop, Google Ads, Meta, website and
// Google search for the dates picked). It is on for these properties while it is tried out;
// "*" switches it on for every hotel. Parts a hotel has not connected are left out.
const PROPERTIES = [
  "38622480", // Hotel Villa Antilla
];

export const showsOverview = (hid, list = PROPERTIES) => list.includes("*") || list.includes(String(hid));
