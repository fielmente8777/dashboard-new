import { useCallback } from "react";
import { useSelector } from "react-redux";
import { useToast } from "../context/ToastContext";
import { useUploadMediaImageMutation } from "../redux/api/bookingEngineApi";
import { selectHid } from "../redux/slice/UserSlice";
import { compressPhoto } from "../utils/imageCompress";

// upload(file) resolves with the hosted image link (media.eazotel.com, on gian-new). When the
// upload fails it shows an error toast and resolves with null.
// uploadAll(files) does the same for a list: an array of links, or null as soon as one fails.
// A link in the list (an image uploaded before) is kept as it is.
// folder: where it is kept: "website" (default), "packages", "engine" or "rooms".
export const useImageUpload = (folder = "website") => {
  const { showToast } = useToast();
  const hid = useSelector(selectHid);
  const [uploadImage, { isLoading }] = useUploadMediaImageMutation();

  const upload = useCallback(
    async (file) => {
      let message = "Could not upload the image. Please try again.";
      try {
        const small = await compressPhoto(file);
        const result = await uploadImage({ hid, file: small, folder }).unwrap();
        if (result?.url) return result.url;
      } catch (err) {
        if (err instanceof Error && err.message) message = err.message;
      }

      showToast({ message, type: "error" });
      return null;
    },
    [uploadImage, showToast, hid, folder],
  );

  const uploadAll = useCallback(
    async (files) => {
      const urls = [];
      for (const file of files) {
        const url = typeof file === "string" ? file : await upload(file);
        if (!url) return null;
        urls.push(url);
      }
      return urls;
    },
    [upload],
  );

  return { upload, uploadAll, isUploading: isLoading };
};
