import { Tag } from "lucide-react";
import DatePicker from "../../components/ui/DatePicker";
import { Field, Input, Textarea } from "../../components/ui/Field";
import TagInput from "../../components/ui/TagInput";
import ContentListPage from "./components/ContentListPage";
import ContentPhotoField from "./components/ContentPhotoField";
import { formatDate } from "./utils";

const OfferForm = ({ value, set }) => (
  <div className="grid gap-4 md:grid-cols-2">
    <Field label="Offer photo" as="div" className="md:row-span-3">
      <ContentPhotoField value={value.image} onChange={(image) => set({ image })} />
    </Field>
    <Field label="Offer name">
      <Input autoFocus maxLength={200} value={value.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Monsoon Getaway" />
    </Field>
    <Field label="Hotel (optional)">
      <Input maxLength={200} value={value.hotel} onChange={(e) => set({ hotel: e.target.value })} placeholder="Hotel name" />
    </Field>
    <Field label="Valid till" as="div">
      <DatePicker value={value.validTill} onChange={(validTill) => set({ validTill })} />
    </Field>
    <Field label="Description" className="md:col-span-2">
      <Textarea rows={3} value={value.description} onChange={(e) => set({ description: e.target.value })} placeholder="What does the guest get?" />
    </Field>
    <Field label="Inclusions" as="div" className="md:col-span-2">
      <TagInput value={value.inclusions} onChange={(inclusions) => set({ inclusions })} placeholder="e.g. Breakfast for two" />
    </Field>
    <Field label="Need to know" className="md:col-span-2">
      <Textarea rows={2} value={value.details} onChange={(e) => set({ details: e.target.value })} placeholder="Terms, blackout dates, ..." />
    </Field>
  </div>
);

const today = () => new Date().toISOString().slice(0, 10);

// Offers on gian-new (/api/v1/website/content/offers): add, edit, delete and order.
const Offers = () => (
  <ContentListPage
    section="offers"
    title="Offers"
    description="Deals and packages shown on your website. Click an offer to edit it."
    noun="Offer"
    emptyIcon={Tag}
    emptyText="Seasonal deals, long-stay discounts or packages with meals."
    emptyItem={{ name: "", hotel: "", description: "", image: "", validTill: "", inclusions: [], details: "" }}
    Form={OfferForm}
    validate={(f) => (!f.name.trim() ? "Name the offer" : null)}
    card={(item) => ({
      image: item.image,
      title: item.name,
      body: item.description,
      badge: item.validTill && item.validTill < today() ? "Expired" : null,
      meta: (
        <div className="space-y-1">
          {item.validTill && <p className="font-medium text-app-text">Valid till {formatDate(item.validTill)}</p>}
          {item.inclusions?.length > 0 && <p>Includes: {item.inclusions.join(", ")}</p>}
        </div>
      ),
    })}
  />
);

export default Offers;
