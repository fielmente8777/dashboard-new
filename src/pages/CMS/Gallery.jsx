import { AlertCircle, ArrowLeft, ArrowRight, BedDouble, ExternalLink, FolderPlus, ImageOff, ImagePlus, Images, Loader2, Monitor, Star, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import Button from "../../components/ui/Button";
import Dialog from "../../components/ui/Dialog";
import { Field, Input } from "../../components/ui/Field";
import Icon from "../../components/ui/Icon";
import PageShell from "../../components/ui/PageShell";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/States";
import { useConfirm } from "../../context/ConfirmContext";
import { useToast } from "../../context/ToastContext";
import { useApiAction } from "../../hooks/useApiAction";
import { getApiErrorMessage } from "../../redux/api/baseApi";
import {
  useAddGalleryImagesMutation,
  useGetGalleryQuery,
  useGetPropertyPhotosQuery,
  useRemoveGalleryImageMutation,
  useReorderGalleryMutation,
  useSetEngineBannerMutation,
  useUploadWebsitePhotoMutation,
} from "../../redux/api/websiteApi";
import { selectHid } from "../../redux/slice/UserSlice";
import { ACCEPTED_PHOTO_TYPES, compressPhoto } from "../../utils/imageCompress";
import PhotoViewer from "../BookingEngine/rooms/PhotoViewer";
import CopyUrl from "../KnowledgeBase/components/CopyUrl";
import { PAGES, dashboardPath } from "../../routes/paths";

const MAX_PER_CATEGORY = 30;
const tileButton = "flex size-8 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80 disabled:opacity-40";

// Website Gallery on gian-new (/api/v1/website/gallery), over nexon's WebsiteData: the live
// website shows every change at once. A gallery photo can also be the booking engine's banner,
// so the website and the engine match.
const Gallery = () => {
  const hid = useSelector(selectHid);
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const run = useApiAction();
  const gallery = useGetGalleryQuery(hid, { skip: !hid, refetchOnMountOrArgChange: true });
  const [addImages] = useAddGalleryImagesMutation();
  const [removeImage] = useRemoveGalleryImageMutation();
  const [reorder] = useReorderGalleryMutation();
  const [setBanner] = useSetEngineBannerMutation();
  const [uploadPhoto] = useUploadWebsitePhotoMutation();
  // room photos come from Rooms Setup (one source); shown here too, read-only
  const library = useGetPropertyPhotosQuery(hid, { skip: !hid, refetchOnMountOrArgChange: true });
  const rooms = useMemo(() => library.data?.rooms ?? [], [library.data]);

  const [selected, setSelected] = useState(null);
  // a new category waits here until its first photos are added (the server makes it then)
  const [draftCategory, setDraftCategory] = useState(null);
  const [newCategory, setNewCategory] = useState(null); // dialog text
  const [uploading, setUploading] = useState(null); // { done, total }
  const [broken, setBroken] = useState(() => new Set());
  const [viewing, setViewing] = useState(null);
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef(null);

  const categories = useMemo(() => {
    const list = gallery.data?.categories ?? [];
    return draftCategory && !list.some((c) => c.name === draftCategory) ? [...list, { name: draftCategory, images: [], required: false, draft: true }] : list;
  }, [gallery.data, draftCategory]);
  // a room when one is picked, or the first room of a property without gallery categories
  const room = selected?.startsWith("room:")
    ? rooms.find((r) => `room:${r.id}` === selected) ?? null
    : categories.length === 0
      ? rooms[0] ?? null
      : null;
  const current = room ? null : categories.find((c) => `cat:${c.name}` === selected) ?? categories[0] ?? null;
  const banner = gallery.data?.engineBanner ?? null;
  const brokenHere = current ? current.images.filter((i) => broken.has(i)) : [];
  // a rooms-type gallery category can take the photos already in Rooms Setup (no upload again)
  const isRoomsCategory = Boolean(current && /room|suite|villa|cottage/i.test(current.name));
  const roomPhotosMissing = useMemo(() => {
    if (!isRoomsCategory) return [];
    const have = new Set(current.images);
    return [...new Set(rooms.flatMap((r) => r.photos))].filter((p) => !have.has(p));
  }, [isRoomsCategory, current, rooms]);

  useEffect(() => {
    setSelected(null);
    setDraftCategory(null);
  }, [hid]);

  // ── adding photos ────────────────────────────────────────────────────
  const addFiles = async (fileList) => {
    if (!current) return;
    const room = MAX_PER_CATEGORY - current.images.length;
    const files = Array.from(fileList || []).filter((f) => ACCEPTED_PHOTO_TYPES.includes(f.type));
    if (files.length === 0) return showToast({ message: "Pick JPEG, PNG or WebP photos.", type: "error" });
    if (room <= 0) return showToast({ message: `${current.name} already has ${MAX_PER_CATEGORY} photos.`, type: "error" });
    const batch = files.slice(0, room);
    if (batch.length < files.length) showToast({ message: `Only ${room} more fit in ${current.name}; the rest were left out.`, type: "info" });

    setUploading({ done: 0, total: batch.length });
    const links = [];
    for (const file of batch) {
      try {
        const small = await compressPhoto(file);
        const uploaded = await uploadPhoto({ hid, file: small }).unwrap();
        links.push(uploaded.url);
      } catch (error) {
        showToast({ message: `${file.name}: ${error?.message || getApiErrorMessage(error, "upload failed")}`, type: "error" });
      }
      setUploading((u) => (u ? { ...u, done: u.done + 1 } : u));
    }
    setUploading(null);
    if (links.length === 0) return;
    const saved = await run(addImages({ hid, category: current.name, images: links }), {
      success: `${links.length} photo${links.length === 1 ? "" : "s"} added to ${current.name}`,
      error: "Could not add the photos.",
    });
    if (saved && current.draft) setDraftCategory(null);
  };

  // ── changes ──────────────────────────────────────────────────────────
  const move = (index, by) => {
    const images = [...current.images];
    const [item] = images.splice(index, 1);
    images.splice(index + by, 0, item);
    run(reorder({ hid, category: current.name, images }), { error: "Could not change the order." });
  };

  const remove = async (image) => {
    const isBanner = image === banner;
    const ok = await confirm(
      `Do you really want to delete this photo from ${current.name}? It disappears from your website.${isBanner ? " It is also your booking engine banner: pick another one afterwards." : ""}`,
      { title: "Delete this photo?", confirmText: "Yes, delete" },
    );
    if (!ok) return;
    await run(removeImage({ hid, category: current.name, image }), { success: "Photo deleted", error: "Could not delete the photo." });
  };

  const addRoomPhotos = async () => {
    const space = MAX_PER_CATEGORY - current.images.length;
    if (space <= 0) return showToast({ message: `${current.name} already has ${MAX_PER_CATEGORY} photos.`, type: "error" });
    const batch = roomPhotosMissing.slice(0, space);
    const ok = await confirm(
      `Add ${batch.length} photo${batch.length === 1 ? "" : "s"} from Rooms Setup to ${current.name}? They show on your website at once. The photos stay in Rooms Setup too; nothing is uploaded again.${batch.length < roomPhotosMissing.length ? ` Only ${space} fit here (a category holds ${MAX_PER_CATEGORY}).` : ""}`,
      { title: "Add room photos?", confirmText: "Yes, add", variant: "primary" },
    );
    if (!ok) return;
    const saved = await run(addImages({ hid, category: current.name, images: batch }), {
      success: `${batch.length} room photo${batch.length === 1 ? "" : "s"} added to ${current.name}`,
      error: "Could not add the room photos.",
    });
    if (saved && current.draft) setDraftCategory(null);
  };

  const removeBroken = async () => {
    const ok = await confirm(`Remove the ${brokenHere.length} photo${brokenHere.length === 1 ? "" : "s"} in ${current.name} whose file no longer exists?`, {
      title: "Remove broken photos?",
      confirmText: "Yes, remove",
    });
    if (!ok) return;
    for (const image of brokenHere) await run(removeImage({ hid, category: current.name, image }), { error: "Could not remove a photo." });
    showToast({ message: "Broken photos removed" });
  };

  const chooseBanner = async (image) => {
    const ok = await confirm("Show this photo at the top of your booking engine? Guests see it as soon as you confirm.", {
      title: "Use as booking engine banner?",
      confirmText: "Yes, use it",
      cancelText: "Cancel",
    });
    if (!ok) return;
    await run(setBanner({ hid, image }), { success: "Booking engine banner changed", error: "Could not change the banner." });
  };

  const createCategory = (e) => {
    e.preventDefault();
    const name = newCategory.trim().replace(/\s+/g, " ");
    if (!name) return;
    if (categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      return showToast({ message: `${name} already exists.`, type: "error" });
    }
    setDraftCategory(name);
    setSelected(`cat:${name}`);
    setNewCategory(null);
  };

  const loading = gallery.isLoading || gallery.isUninitialized;

  return (
    <PageShell
      title="Gallery"
      description="Photos on your website, by category. Changes show on your website as soon as you save."
      actions={
        <>
          <Button variant="secondary" icon={FolderPlus} onClick={() => setNewCategory("")} disabled={loading || gallery.isError}>
            New category
          </Button>
          <Button icon={ImagePlus} loading={Boolean(uploading)} disabled={!current || Boolean(room)} onClick={() => fileInput.current?.click()}>
            {uploading ? `Uploading ${uploading.done}/${uploading.total}` : "Add photos"}
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept={ACCEPTED_PHOTO_TYPES.join(",")}
            multiple
            hidden
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </>
      }
    >
      {loading && <Skeleton className="h-[30rem] rounded-xl" />}
      {gallery.isError && (
        <ErrorState
          message={gallery.error?.data?.error?.code === "WEBSITE_NOT_FOUND" ? "This property has no website yet." : "Could not load the gallery."}
          onRetry={gallery.refetch}
        />
      )}

      {!loading && !gallery.isError && (
        <div className="space-y-5">
          {/* the booking engine's banner */}
          <section className="flex flex-col gap-4 rounded-xl border border-app-border! bg-app-surface p-4 sm:flex-row sm:items-center">
            <div className="relative aspect-21/9 w-full shrink-0 overflow-hidden rounded-lg bg-app-surface-secondary sm:w-72">
              {banner ? (
                <img src={banner} alt="Booking engine banner" className="size-full object-cover" />
              ) : (
                <span className="flex size-full items-center justify-center text-xs text-app-text-faint">No banner yet</span>
              )}
            </div>
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-semibold text-app-text">
                <Icon icon={Monitor} size="sm" /> Booking engine banner
              </p>
              <p className="mt-1 text-sm text-app-text-muted">
                The photo at the top of your booking engine. Pick any gallery photo with <Icon icon={Star} size="xs" className="inline" /> “Use on booking engine”, so your website and engine look the same.
              </p>
            </div>
          </section>

          {categories.length === 0 && rooms.length === 0 ? (
            <EmptyState
              icon={Images}
              title="No gallery yet"
              description="Make a category (Rooms, Lobby, Restaurant…) and add its photos."
              action={
                <Button icon={FolderPlus} onClick={() => setNewCategory("")}>
                  New category
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[16rem_minmax(0,1fr)]">
              {/* categories */}
              <nav className="scrollbar-hidden flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible" aria-label="Gallery categories">
                {categories.map((c) => {
                  const active = c.name === current?.name;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setSelected(`cat:${c.name}`)}
                      className={`flex min-w-[12rem] items-center gap-3 rounded-xl border p-2 text-left transition-colors lg:min-w-0 ${
                        active ? "border-blue-500! bg-blue-500/10" : "border-app-border! bg-app-surface hover:border-app-text-faint!"
                      }`}
                    >
                      <span className="size-11 shrink-0 overflow-hidden rounded-lg bg-app-surface-secondary">
                        {c.images[0] ? <img src={c.images[0]} alt="" className="size-full object-cover" /> : <Icon icon={Images} className="m-3 text-app-text-faint" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-app-text">{c.name}</span>
                        <span className="text-xs text-app-text-muted">
                          {c.draft ? "New: add photos" : `${c.images.length} photo${c.images.length === 1 ? "" : "s"}`}
                        </span>
                      </span>
                    </button>
                  );
                })}
                {rooms.length > 0 && (
                  <p className="hidden px-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-app-text-faint lg:block">Room photos (from Rooms Setup)</p>
                )}
                {rooms.map((r) => {
                  const active = room?.id === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelected(`room:${r.id}`)}
                      className={`flex min-w-[12rem] items-center gap-3 rounded-xl border p-2 text-left transition-colors lg:min-w-0 ${
                        active ? "border-blue-500! bg-blue-500/10" : "border-app-border! bg-app-surface hover:border-app-text-faint!"
                      }`}
                    >
                      <span className="size-11 shrink-0 overflow-hidden rounded-lg bg-app-surface-secondary">
                        {r.photos[0] ? <img src={r.photos[0]} alt="" className="size-full object-cover" /> : <Icon icon={BedDouble} className="m-3 text-app-text-faint" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-app-text">{r.name}</span>
                        <span className="block truncate text-xs text-app-text-muted">
                          {r.type} · {r.photos.length} photo{r.photos.length === 1 ? "" : "s"}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </nav>

              {/* a room's photos: managed in Rooms Setup, shown here so all photos are in one place */}
              {room && (
                <section className="min-w-0 rounded-xl border border-app-border! bg-app-surface p-4">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-app-text">{room.name}</h2>
                      <p className="text-xs text-app-text-muted">
                        {room.type} · {room.photos.length} photo{room.photos.length === 1 ? "" : "s"} · the same photos your booking engine shows for this room
                      </p>
                    </div>
                    <Link
                      to={dashboardPath(PAGES.BOOKING_ROOMS_SETUP)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-app-border! px-3 py-1.5 text-sm font-medium text-blue-500 hover:bg-app-surface-secondary"
                    >
                      <Icon icon={ExternalLink} size="sm" /> Manage in Rooms Setup
                    </Link>
                  </div>
                  {room.photos.length === 0 ? (
                    <EmptyState icon={BedDouble} title="No photos for this room yet" description="Add them in Booking Engine › Rooms Setup (Edit the room)." />
                  ) : (
                    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-3">
                      {room.photos.map((image, index) => {
                        const isBanner = image === banner;
                        return (
                          <li key={image} className={`group relative aspect-4/3 overflow-hidden rounded-lg bg-app-surface-secondary ${isBanner ? "ring-2 ring-ternary" : ""}`}>
                            <button type="button" className="block size-full cursor-zoom-in" onClick={() => setViewing(index)} aria-label="View photo">
                              <img src={image} alt={room.name} loading="lazy" className="size-full object-cover" />
                            </button>
                            {isBanner && (
                              <span className="pointer-events-none absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-ternary px-1.5 py-0.5 text-[11px] font-semibold text-white">
                                <Icon icon={Star} size="xs" /> Engine banner
                              </span>
                            )}
                            {!isBanner && (
                              <div className="absolute right-2 top-2 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                                <button type="button" className={tileButton} onClick={() => chooseBanner(image)} title="Use on booking engine" aria-label="Use on booking engine">
                                  <Icon icon={Star} size="sm" />
                                </button>
                              </div>
                            )}
                            <div className="absolute inset-x-0 bottom-0 bg-black/60 px-2 py-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                              <CopyUrl url={image} tone="dark" />
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              )}

              {/* photos of the category */}
              {!room && current && (
                <section
                  className={`min-w-0 rounded-xl border bg-app-surface p-4 transition-colors ${dragging ? "border-blue-500! bg-blue-500/5" : "border-app-border!"}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    addFiles(e.dataTransfer.files);
                  }}
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-app-text">{current.name}</h2>
                      <p className="text-xs text-app-text-muted">
                        {current.images.length} of {MAX_PER_CATEGORY} photos · drop photos here to add them · the first one shows first on your website
                      </p>
                    </div>
                    {uploading && (
                      <span className="inline-flex items-center gap-2 text-xs text-app-text-muted">
                        <Icon icon={Loader2} size="sm" className="animate-spin" /> Uploading {uploading.done}/{uploading.total}
                      </span>
                    )}
                  </div>

                  {roomPhotosMissing.length > 0 && (
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-500/30! bg-blue-500/10 px-3 py-2 text-sm">
                      <span className="inline-flex items-center gap-2 text-app-text">
                        <Icon icon={BedDouble} size="sm" className="text-blue-500" />
                        {roomPhotosMissing.length} photo{roomPhotosMissing.length === 1 ? "" : "s"} from Rooms Setup {roomPhotosMissing.length === 1 ? "is" : "are"} not in {current.name} yet.
                      </span>
                      <Button size="sm" icon={ImagePlus} onClick={addRoomPhotos}>
                        Add room photos
                      </Button>
                    </div>
                  )}

                  {brokenHere.length > 0 && (
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/40! bg-red-500/10 px-3 py-2 text-sm">
                      <span className="inline-flex items-center gap-2 text-app-text">
                        <Icon icon={ImageOff} size="sm" className="text-red-500" />
                        {brokenHere.length} photo{brokenHere.length === 1 ? "" : "s"} no longer load (the file was removed).
                      </span>
                      <Button variant="danger" size="sm" icon={Trash2} onClick={removeBroken}>
                        Remove broken photos
                      </Button>
                    </div>
                  )}

                  {current.images.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => fileInput.current?.click()}
                      className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-app-border! px-4 py-14 text-app-text-muted hover:border-blue-500! hover:text-blue-500"
                    >
                      <Icon icon={ImagePlus} size="2xl" />
                      <span className="text-sm font-medium">Add photos to {current.name}</span>
                      <span className="text-xs text-app-text-faint">Drop them here or click · JPEG, PNG or WebP · made smaller before upload</span>
                    </button>
                  ) : (
                    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-3">
                      {current.images.map((image, index) => {
                        const isBroken = broken.has(image);
                        const isBanner = image === banner;
                        return (
                          <li key={image} className={`group relative aspect-4/3 overflow-hidden rounded-lg bg-app-surface-secondary ${isBanner ? "ring-2 ring-ternary" : ""}`}>
                            <button type="button" className="block size-full cursor-zoom-in" onClick={() => setViewing(index)} aria-label="View photo">
                              <img
                                src={image}
                                alt={current.name}
                                loading="lazy"
                                className="size-full object-cover"
                                onError={() => setBroken((s) => new Set(s).add(image))}
                              />
                            </button>
                            {isBroken && (
                              <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 bg-red-950/75 text-xs font-medium text-white">
                                <Icon icon={AlertCircle} /> Link broken
                              </span>
                            )}
                            {isBanner && (
                              <span className="pointer-events-none absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-ternary px-1.5 py-0.5 text-[11px] font-semibold text-white">
                                <Icon icon={Star} size="xs" /> Engine banner
                              </span>
                            )}
                            <div className="absolute right-2 top-2 flex gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                              {!isBanner && !isBroken && (
                                <button type="button" className={tileButton} onClick={() => chooseBanner(image)} title="Use on booking engine" aria-label="Use on booking engine">
                                  <Icon icon={Star} size="sm" />
                                </button>
                              )}
                              <button type="button" className={`${tileButton} hover:bg-red-600`} onClick={() => remove(image)} title="Delete" aria-label="Delete photo">
                                <Icon icon={Trash2} size="sm" />
                              </button>
                            </div>
                            <div className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-black/60 px-1.5 py-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                              <button type="button" className={tileButton} onClick={() => move(index, -1)} disabled={index === 0} aria-label="Move earlier">
                                <Icon icon={ArrowLeft} size="sm" />
                              </button>
                              <CopyUrl url={image} tone="dark" className="flex-1" />
                              <button type="button" className={tileButton} onClick={() => move(index, 1)} disabled={index === current.images.length - 1} aria-label="Move later">
                                <Icon icon={ArrowRight} size="sm" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              )}
            </div>
          )}
        </div>
      )}

      <Dialog open={newCategory !== null} onClose={() => setNewCategory(null)} title="New gallery category" description="e.g. Spa, Rooftop, Weddings. It appears on your website once it has photos.">
        <form onSubmit={createCategory} className="space-y-4">
          <Field label="Category name">
            <Input autoFocus value={newCategory ?? ""} onChange={(e) => setNewCategory(e.target.value)} maxLength={40} placeholder="e.g. Spa" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setNewCategory(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!newCategory?.trim()}>
              Create and add photos
            </Button>
          </div>
        </form>
      </Dialog>

      {viewing !== null && (room || current) && (
        <PhotoViewer
          photos={room ? room.photos : current.images}
          start={Math.min(viewing, (room ? room.photos : current.images).length - 1)}
          title={room ? room.name : current.name}
          onClose={() => setViewing(null)}
        />
      )}
    </PageShell>
  );
};

export default Gallery;
