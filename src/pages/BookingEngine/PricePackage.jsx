import { Plus, Save } from "lucide-react";
import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import { Field, Input, Textarea } from "../../components/ui/Field";
import ImageListPicker from "../../components/ui/ImageListPicker";
import PageShell from "../../components/ui/PageShell";
import Tabs from "../../components/ui/Tabs";
import { useConfirm } from "../../context/ConfirmContext";
import { useApiAction } from "../../hooks/useApiAction";
import {
  useCreateMealPackageMutation,
  useDeleteMealPackageMutation,
  useGetMealPackagesQuery,
  useUpdateMealPackageMutation,
} from "../../redux/api/bookingEngineApi";
import { selectHid } from "../../redux/slice/UserSlice";
import { useImageUpload } from "../../hooks/useImageUpload";
import PackageCard from "./components/PackageCard";
import PackageList from "./components/PackageList";
import { MAX_PACKAGE_IMAGES, packageStatus, todayISO } from "./constants";
import DatePicker from "../../components/ui/DatePicker";

const EMPTY_FORM = { name: "", description: "", price: "", start: "", end: "" };

const PricePackage = () => {
  const hid = useSelector(selectHid);
  const { confirm } = useConfirm();
  const run = useApiAction();
  const packages = useGetMealPackagesQuery(hid, {
    skip: !hid,
    refetchOnMountOrArgChange: true,
  });
  const [createPackage, { isLoading: isCreating }] =
    useCreateMealPackageMutation();
  const [updatePackage, { isLoading: isUpdating }] =
    useUpdateMealPackageMutation();
  const [deletePackage] = useDeleteMealPackageMutation();
  const { uploadAll, isUploading } = useImageUpload("packages");

  const [tab, setTab] = useState("all");
  const [form, setForm] = useState(EMPTY_FORM);
  const [images, setImages] = useState([]);
  // the package being changed; null while adding a new one
  const [editing, setEditing] = useState(null);

  // each package with its status worked out once
  const list = useMemo(() => {
    const today = todayISO();
    return (packages.data || []).map((pack) => ({
      ...pack,
      statusKey: packageStatus(pack.planStart, pack.planEnd, today),
    }));
  }, [packages.data]);

  const count = (key) => list.filter((pack) => pack.statusKey === key).length;
  const shown = tab === "all" ? list : list.filter((p) => p.statusKey === tab);
  const setField = (name) => (e) =>
    setForm({ ...form, [name]: e.target.value });
  const hasValidDates = form.start && form.end && form.start <= form.end;

  const resetForm = () => {
    setForm(EMPTY_FORM);
    setImages([]);
    setEditing(null);
  };

  // opens the form filled with the package, its saved photos kept
  const startEdit = (pack) => {
    setEditing(pack);
    setForm({
      name: pack.packageName || "",
      description: pack.packageDesc || "",
      price: String(pack.packagePrice ?? ""),
      start: pack.planStart || "",
      end: pack.planEnd || "",
    });
    setImages(pack.packageImage || []);
    setTab("add");
  };

  const changeTab = (next) => {
    if (next !== "add" && editing) resetForm();
    setTab(next);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const uploaded = await uploadAll(images);
    if (!uploaded) return;

    const body = {
      hid: String(hid),
      name: form.name.trim(),
      description: form.description.trim(),
      price: Math.round(Number(form.price)),
      images: uploaded,
      validFrom: form.start,
      validTo: form.end,
      perRoom: editing?.perRoom ?? false,
    };
    const saved = editing
      ? await run(updatePackage({ id: editing.planId, ...body }), {
          success: "Package updated",
          error: "Could not update the package.",
        })
      : await run(createPackage(body), {
          success: "Package added",
          error: "Could not add the package.",
        });

    if (saved) {
      resetForm();
      setTab("all");
    }
  };

  const handleDelete = async (pack) => {
    const confirmed = await confirm(
      `Delete the package "${pack.packageName}"? This cannot be undone.`,
      { title: "Delete package" },
    );
    if (!confirmed) return;

    await run(deletePackage({ hid, planId: pack.planId }), {
      success: "Package deleted",
      error: "Could not delete the package.",
    });
  };

  return (
    <PageShell
      title="Price Packages"
      description="Meal and stay packages guests can add while booking."
      actions={
        <Tabs
          value={tab}
          onChange={changeTab}
          tabs={[
            { value: "all", label: `All (${list.length})` },
            { value: "current", label: `Running (${count("current")})` },
            { value: "upcoming", label: `Upcoming (${count("upcoming")})` },
            { value: "expired", label: `Expired (${count("expired")})` },
            { value: "add", label: editing ? "Edit package" : "Add package" },
          ]}
        />
      }
    >
      {tab === "add" ? (
        <Card title={editing ? `Edit "${editing.packageName}"` : "Add package"}>
          <form onSubmit={handleSubmit} className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-4">
              <Field label="Package name">
                <Input
                  required
                  value={form.name}
                  onChange={setField("name")}
                  placeholder="e.g. Breakfast included"
                />
              </Field>
              <Field label="Description">
                <Textarea
                  required
                  value={form.description}
                  onChange={setField("description")}
                  placeholder="What the guest gets"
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
              <div className="grid gap-4 sm:grid-cols-2">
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
            </div>

            <div className="flex flex-col gap-4">
              <Field label="Images" as="div">
                <ImageListPicker
                  files={images}
                  onChange={setImages}
                  max={MAX_PACKAGE_IMAGES}
                />
              </Field>
              <div className="mt-auto flex justify-end gap-2">
                {editing && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => changeTab("all")}
                  >
                    Cancel
                  </Button>
                )}
                <Button
                  type="submit"
                  icon={editing ? Save : Plus}
                  loading={isCreating || isUpdating || isUploading}
                  disabled={!hasValidDates}
                >
                  {editing ? "Save changes" : "Add package"}
                </Button>
              </div>
            </div>
          </form>
        </Card>
      ) : (
        <PackageList
          query={packages}
          isEmpty={shown.length === 0}
          emptyTitle={
            tab === "all" ? "No packages yet" : "No packages in this group"
          }
        >
          {shown.map((pack) => (
            <PackageCard
              key={pack.planId}
              title={pack.packageName}
              images={pack.packageImage}
              description={pack.packageDesc}
              price={pack.packagePrice}
              start={pack.planStart}
              end={pack.planEnd}
              onEdit={() => startEdit(pack)}
              onDelete={() => handleDelete(pack)}
            />
          ))}
        </PackageList>
      )}
    </PageShell>
  );
};

export default PricePackage;
