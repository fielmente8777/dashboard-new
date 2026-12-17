import { ImageOff, Images, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { useSelector } from "react-redux";
import PropertyPhotoPicker from "../../../components/media/PropertyPhotoPicker";
import Button from "../../../components/ui/Button";
import Icon from "../../../components/ui/Icon";
import { useToast } from "../../../context/ToastContext";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { useUploadWebsitePhotoMutation } from "../../../redux/api/websiteApi";
import { selectHid } from "../../../redux/slice/UserSlice";
import { ACCEPTED_PHOTO_TYPES, compressPhoto } from "../../../utils/imageCompress";

// One photo for a piece of website content (event, blog post, offer, logo): upload a new one
// (shrunk in the browser, saved on CloudFront through gian-new) or reuse one of the property's
// photos. value = link or "".
const ContentPhotoField = ({ value, onChange, aspect = "aspect-video", fit = "object-cover", hint }) => {
  const hid = useSelector(selectHid);
  const { showToast } = useToast();
  const [uploadPhoto, { isLoading: isUploading }] = useUploadWebsitePhotoMutation();
  const [picking, setPicking] = useState(false);
  const [broken, setBroken] = useState(false);
  const input = useRef(null);

  const upload = async (file) => {
    if (!file) return;
    if (!ACCEPTED_PHOTO_TYPES.includes(file.type)) return showToast({ message: "Pick a JPEG, PNG or WebP photo.", type: "error" });
    try {
      const small = await compressPhoto(file);
      const { url } = await uploadPhoto({ hid, file: small }).unwrap();
      setBroken(false);
      onChange(url);
    } catch (error) {
      showToast({ message: error?.message || getApiErrorMessage(error, "Could not upload the photo."), type: "error" });
    }
  };

  return (
    <div className="space-y-2">
      <div className={`relative ${aspect} overflow-hidden rounded-xl border border-app-border! bg-app-surface-secondary`}>
        {value && !broken ? (
          <img src={value} alt="" className={`h-full w-full ${fit}`} onError={() => setBroken(true)} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1 text-app-text-faint">
            <Icon icon={ImageOff} size="xl" />
            <span className="text-xs">{broken ? "This photo no longer exists" : "No photo yet"}</span>
          </div>
        )}
        {isUploading && <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-sm text-white">Uploading…</div>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="secondary" icon={Upload} loading={isUploading} onClick={() => input.current?.click()}>
          {value ? "Replace" : "Upload"}
        </Button>
        <Button type="button" size="sm" variant="secondary" icon={Images} onClick={() => setPicking(true)}>
          From property photos
        </Button>
        {value && (
          <Button type="button" size="sm" variant="ghost" icon={Trash2} onClick={() => onChange("")}>
            Remove
          </Button>
        )}
      </div>
      {hint && <p className="text-xs text-app-text-faint">{hint}</p>}
      <input
        ref={input}
        type="file"
        accept={ACCEPTED_PHOTO_TYPES.join(",")}
        className="hidden"
        onChange={(e) => {
          upload(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <PropertyPhotoPicker
        open={picking}
        multiple={false}
        title="Choose a photo"
        onClose={() => setPicking(false)}
        onPick={([link]) => {
          if (!link) return;
          setBroken(false);
          onChange(link);
        }}
      />
    </div>
  );
};

export default ContentPhotoField;
