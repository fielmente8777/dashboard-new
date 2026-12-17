import { Plus, Save } from "lucide-react";
import { useState } from "react";
import { useSelector } from "react-redux";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import { Field, Input, Select, Textarea } from "../../components/ui/Field";
import ImageListPicker from "../../components/ui/ImageListPicker";
import PageShell from "../../components/ui/PageShell";
import RichTextEditor from "../../components/ui/RichTextEditor";
import Tabs from "../../components/ui/Tabs";
import { useConfirm } from "../../context/ConfirmContext";
import { useApiAction } from "../../hooks/useApiAction";
import { useImageUpload } from "../../hooks/useImageUpload";
import {
  useCreateAdPackageMutation,
  useDeleteAdPackageMutation,
  useGetAdPackagesQuery,
  useUpdateAdPackageMutation,
} from "../../redux/api/bookingEngineApi";
import { useGetRoomTypesQuery } from "../../redux/api/roomsApi";
import { roomTypeLabel } from "./constants";
import { selectHid } from "../../redux/slice/UserSlice";
import PackageCard from "./components/PackageCard";
import PackageList from "./components/PackageList";
import DatePicker from "../../components/ui/DatePicker";

const EMPTY_FORM = {
  name: "",
  description: "",
  inclusion: "",
  guests: "",
  days: "",
  nights: "",
  price: "",
  start: "",
  end: "",
  roomSlot: "",
};

const AdsPackages = () => {
  const hid = useSelector(selectHid);
  const { confirm } = useConfirm();
  const run = useApiAction();
  const { uploadAll } = useImageUpload("packages");
  const roomTypes = useGetRoomTypesQuery(hid, { skip: !hid });
  const roomOptions = (roomTypes.data || []).map((room) => ({
    value: String(room.slot),
    label: room.name || roomTypeLabel(room),
  }));
  const packages = useGetAdPackagesQuery(hid, {
    skip: !hid,
    refetchOnMountOrArgChange: true,
  });
  const [createPackage] = useCreateAdPackageMutation();
  const [updatePackage] = useUpdateAdPackageMutation();
  const [deletePackage] = useDeleteAdPackageMutation();

  const [tab, setTab] = useState("list");
  const [form, setForm] = useState(EMPTY_FORM);
  const [itinerary, setItinerary] = useState("");
  const [images, setImages] = useState([]);
  const [saving, setSaving] = useState(false);
  // the package being changed; null while adding a new one
  const [editing, setEditing] = useState(null);

  const list = packages.data || [];
  const setField = (name) => (e) =>
    setForm({ ...form, [name]: e.target.value });
  const hasValidDates = form.start && form.end && form.start <= form.end;
  // the package's room: the one chosen, else the hotel's only / first room type
  const roomSlot = form.roomSlot || roomOptions[0]?.value || "";

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setItinerary("");
    setImages([]);
    setEditing(null);
  };

  // opens the form filled with the package, its saved photos kept
  const startEdit = (pack) => {
    setEditing(pack);
    setForm({
      name: pack.packageName || "",
      description: pack.packageDesc || "",
      inclusion: pack.inclusions || "",
      guests: String(pack.guests ?? ""),
      days: String(pack.days ?? ""),
      nights: String(pack.nights ?? ""),
      price: String(pack.packagePrice ?? ""),
      start: pack.packageStart || "",
      end: pack.packageEnd || "",
      roomSlot: pack.roomSlot ? String(pack.roomSlot) : "",
    });
    setItinerary(pack.itinerary || "");
    setImages(pack.packageImage || []);
    setTab("add");
  };

  const changeTab = (next) => {
    if (next !== "add" && editing) resetForm();
    setTab(next);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    const packageImage = await uploadAll(images);
    const body = packageImage && {
      hid: String(hid),
      name: form.name.trim(),
      description: form.description.trim(),
      inclusions: form.inclusion.trim(),
      itinerary,
      guests: String(form.guests),
      price: Math.round(Number(form.price)),
      days: Math.round(Number(form.days)),
      nights: Math.round(Number(form.nights)),
      images: packageImage,
      validFrom: form.start,
      validTo: form.end,
      roomSlot,
    };
    const saved =
      body &&
      (editing
        ? await run(updatePackage({ id: editing.packageId, ...body }), {
            success: "Package updated",
            error: "Could not update the package.",
          })
        : await run(createPackage(body), {
            success: "Package added",
            error: "Could not add the package.",
          }));

    setSaving(false);
    if (saved) {
      // the form (and its editor) is unmounted with the tab, so it starts empty next time
      resetForm();
      setTab("list");
    }
  };

  const handleDelete = async (pack) => {
    const confirmed = await confirm(
      `Delete the package "${pack.packageName}"? This cannot be undone.`,
      { title: "Delete package" },
    );
    if (!confirmed) return;

    await run(deletePackage({ hid, packageId: pack.packageId }), {
      success: "Package deleted",
      error: "Could not delete the package.",
    });
  };

  return (
    <PageShell
      title="Ads Packages"
      description="Holiday packages promoted in your ads and on the booking engine."
      actions={
        <Tabs
          value={tab}
          onChange={changeTab}
          tabs={[
            { value: "list", label: `Packages (${list.length})` },
            { value: "add", label: editing ? "Edit package" : "Add package" },
          ]}
        />
      }
    >
      {tab === "add" ? (
        <Card title={editing ? `Edit "${editing.packageName}"` : "Add package"}>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Package name" className="lg:col-span-2">
                <Input
                  required
                  value={form.name}
                  onChange={setField("name")}
                  placeholder="e.g. Goa Weekend Escape"
                />
              </Field>
              <Field label="Price (₹)">
                <Input
                  required
                  type="number"
                  min="0"
                  value={form.price}
                  onChange={setField("price")}
                  placeholder="0"
                />
              </Field>
              <Field label="Guests">
                <Input
                  required
                  type="number"
                  min="1"
                  value={form.guests}
                  onChange={setField("guests")}
                  placeholder="2"
                />
              </Field>
              <Field label="Days">
                <Input
                  required
                  type="number"
                  min="1"
                  value={form.days}
                  onChange={setField("days")}
                  placeholder="3"
                />
              </Field>
              <Field label="Nights">
                <Input
                  required
                  type="number"
                  min="0"
                  value={form.nights}
                  onChange={setField("nights")}
                  placeholder="2"
                />
              </Field>
              <Field label="Room type">
                <Select
                  aria-label="Room type"
                  value={roomSlot}
                  options={roomOptions}
                  placeholder={roomTypes.isLoading ? "Loading…" : "Add a room type first"}
                  onChange={(e) => setForm({ ...form, roomSlot: e.target.value })}
                />
              </Field>
              <Field label="Start date">
                <DatePicker
                  value={form.start}
                  max={form.end || undefined}
                  onChange={(start) => setForm({ ...form, start })}
                />
              </Field>
              <Field label="End date">
                <DatePicker
                  value={form.end}
                  min={form.start || undefined}
                  onChange={(end) => setForm({ ...form, end })}
                />
              </Field>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Field label="Description">
                <Textarea
                  required
                  value={form.description}
                  onChange={setField("description")}
                  placeholder="A short summary of the package"
                />
              </Field>
              <Field label="Inclusions">
                <Textarea
                  required
                  value={form.inclusion}
                  onChange={setField("inclusion")}
                  placeholder="e.g. Breakfast, airport pickup, sightseeing"
                />
              </Field>
            </div>

            <Field label="Itinerary" as="div">
              <RichTextEditor
                key={editing?.packageId || "new"}
                value={editing?.itinerary || ""}
                onChange={setItinerary}
                height={300}
              />
            </Field>

            <Field label="Images" as="div">
              <ImageListPicker files={images} onChange={setImages} />
            </Field>

            <div className="flex justify-end gap-2">
              {editing && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => changeTab("list")}
                >
                  Cancel
                </Button>
              )}
              <Button
                type="submit"
                icon={editing ? Save : Plus}
                loading={saving}
                disabled={!hasValidDates || !roomSlot}
              >
                {editing ? "Save changes" : "Add package"}
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <PackageList
          query={packages}
          isEmpty={list.length === 0}
          emptyTitle="No ad packages yet"
        >
          {list.map((pack) => (
            <PackageCard
              key={pack.packageId}
              title={pack.packageName}
              images={pack.packageImage}
              description={pack.packageDesc}
              price={pack.packagePrice}
              start={pack.packageStart}
              end={pack.packageEnd}
              onEdit={() => startEdit(pack)}
              onDelete={() => handleDelete(pack)}
            />
          ))}
        </PackageList>
      )}
    </PageShell>
  );
};

export default AdsPackages;
