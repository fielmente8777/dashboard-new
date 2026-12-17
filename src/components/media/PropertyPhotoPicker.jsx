import { BedDouble, Check, Images } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import Button from "../ui/Button";
import Dialog from "../ui/Dialog";
import Icon from "../ui/Icon";
import { EmptyState, ErrorState, Skeleton } from "../ui/States";
import { useGetPropertyPhotosQuery } from "../../redux/api/websiteApi";
import { selectHid } from "../../redux/slice/UserSlice";

// "Choose from property photos": the hotel's own photos from one source (gian-new
// /api/v1/website/photos): each room type's photos and each website gallery category. Nothing is
// uploaded again; the chosen links are handed to onPick(links).
const PropertyPhotoPicker = ({ open, onClose, onPick, multiple = true, title = "Choose from property photos" }) => {
  const hid = useSelector(selectHid);
  const photos = useGetPropertyPhotosQuery(hid, { skip: !open || !hid });
  const [tab, setTab] = useState(null);
  const [chosen, setChosen] = useState([]);

  // tabs: one per room type, then one per gallery category (only the ones with photos)
  const tabs = useMemo(() => {
    const d = photos.data;
    if (!d) return [];
    return [
      ...d.rooms.filter((r) => r.photos.length).map((r) => ({ id: `room:${r.id}`, label: r.name, hint: r.type, icon: BedDouble, images: r.photos })),
      ...d.categories.filter((c) => c.images.length).map((c) => ({ id: `cat:${c.name}`, label: c.name, hint: "Website gallery", icon: Images, images: c.images })),
    ];
  }, [photos.data]);
  const current = tabs.find((t) => t.id === tab) ?? tabs[0];

  useEffect(() => {
    if (open) setChosen([]);
  }, [open]);

  const toggle = (url) =>
    setChosen((list) => (list.includes(url) ? list.filter((u) => u !== url) : multiple ? [...list, url] : [url]));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="xl"
      title={title}
      description="Your room photos and website gallery, all in one place. Pick from here instead of uploading again."
      footer={
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-app-text-muted">{chosen.length ? `${chosen.length} selected` : "Tap photos to select them"}</span>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              disabled={!chosen.length}
              onClick={() => {
                onPick(chosen);
                onClose();
              }}
            >
              Use {chosen.length || ""} photo{chosen.length === 1 ? "" : "s"}
            </Button>
          </div>
        </div>
      }
    >
      {photos.isLoading && <Skeleton className="h-72" />}
      {photos.isError && <ErrorState message="Could not load the property's photos." onRetry={photos.refetch} />}
      {photos.data && tabs.length === 0 && (
        <EmptyState icon={Images} title="No photos yet" description="Add photos in Booking Engine › Rooms Setup or Website › Gallery first." />
      )}
      {current && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-[13rem_minmax(0,1fr)]">
          <nav className="scrollbar-hidden flex gap-1.5 overflow-x-auto md:max-h-[55vh] md:flex-col md:overflow-y-auto">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex min-w-[10rem] items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm md:min-w-0 ${
                  t.id === current.id ? "bg-blue-500/10 text-app-text" : "text-app-text-muted hover:bg-app-surface-secondary"
                }`}
              >
                <Icon icon={t.icon} size="sm" />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{t.label}</span>
                  <span className="block truncate text-[11px] text-app-text-faint">
                    {t.hint} · {t.images.length}
                  </span>
                </span>
              </button>
            ))}
          </nav>
          <ul className="grid max-h-[55vh] grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] content-start gap-2 overflow-y-auto">
            {current.images.map((url) => {
              const on = chosen.includes(url);
              return (
                <li key={url}>
                  <button
                    type="button"
                    onClick={() => toggle(url)}
                    aria-pressed={on}
                    className={`relative block aspect-4/3 w-full overflow-hidden rounded-lg ring-2 transition ${on ? "ring-blue-500" : "ring-transparent hover:ring-app-border-strong"}`}
                  >
                    <img src={url} alt="" loading="lazy" className="size-full object-cover" />
                    {on && (
                      <span className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-blue-500 text-white shadow">
                        <Icon icon={Check} size="sm" />
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Dialog>
  );
};

export default PropertyPhotoPicker;
