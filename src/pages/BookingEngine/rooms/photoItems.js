// The photo list the room editor keeps while photos upload: [{ key, url, status, error? }]
// status: "ready" (a saved link), "uploading" (a local preview), "error".

// at most 8 photos per room (gian-new refuses more): enough to sell a room, and they cost to keep
export const MAX_PHOTOS = 8;

let nextKey = 0;
export const newPhotoKey = () => `p${(nextKey += 1)}`;

// photo links -> the list
export const toPhotoItems = (urls = []) => urls.map((url) => ({ key: newPhotoKey(), url, status: "ready" }));
// the links to save (only finished uploads, in order; the first is the cover)
export const readyPhotoUrls = (items) => items.filter((p) => p.status === "ready").map((p) => p.url);
export const isUploadingPhotos = (items) => items.some((p) => p.status === "uploading");
