// Shrinks a photo in the browser before it is uploaded: at most MAX_SIDE pixels on the long
// side, re-encoded as WebP (JPEG where the browser can't make WebP). A 6 MB phone photo becomes
// ~300 KB, so uploads are fast and guests' pages load quickly. GIF/SVG are refused upstream.
const MAX_SIDE = 2000;
const QUALITY = 0.85;

const loadImage = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This file is not a photo we can read"));
    };
    img.src = url;
  });

const toBlob = (canvas, type) => new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY));

export const ACCEPTED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

export const compressPhoto = async (file) => {
  if (!ACCEPTED_PHOTO_TYPES.includes(file.type)) throw new Error("Use a JPEG, PNG or WebP photo");
  const img = await loadImage(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
  const webp = await toBlob(canvas, "image/webp");
  // Safari before 16 can't encode WebP: it hands back PNG, so use JPEG then
  if (webp && webp.type === "image/webp") return webp;
  return (await toBlob(canvas, "image/jpeg")) ?? file;
};
