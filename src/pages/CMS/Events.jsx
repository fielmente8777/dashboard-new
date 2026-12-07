import { CalendarDays, Clock, MapPin } from "lucide-react";
import DatePicker from "../../components/ui/DatePicker";
import { Field, Input, Textarea } from "../../components/ui/Field";
import Icon from "../../components/ui/Icon";
import ContentListPage from "./components/ContentListPage";
import ContentPhotoField from "./components/ContentPhotoField";
import { formatDate } from "./utils";

const isLink = (v) => !v || /^https?:\/\/\S+\.\S+/.test(v.trim());

const EventForm = ({ value, set }) => (
  <div className="grid gap-4 md:grid-cols-2">
    <Field label="Banner photo" as="div" className="md:row-span-3">
      <ContentPhotoField value={value.image} onChange={(image) => set({ image })} />
    </Field>
    <Field label="Event title">
      <Input autoFocus maxLength={200} value={value.title} onChange={(e) => set({ title: e.target.value })} placeholder="e.g. New Year Gala Dinner" />
    </Field>
    <Field label="Location">
      <Input maxLength={200} value={value.location} onChange={(e) => set({ location: e.target.value })} placeholder="e.g. Poolside lawn" />
    </Field>
    <div className="grid grid-cols-2 gap-3">
      <Field label="Date" as="div">
        <DatePicker value={value.date} onChange={(date) => set({ date })} />
      </Field>
      <Field label="Time" as="div">
        <DatePicker mode="time" value={value.time} onChange={(time) => set({ time })} />
      </Field>
    </div>
    <Field label="Description" className="md:col-span-2">
      <Textarea rows={4} value={value.text} onChange={(e) => set({ text: e.target.value })} placeholder="What is the event about?" />
    </Field>
    <Field label="Booking link (optional)" className="md:col-span-2" error={isLink(value.bookingUrl) ? null : "Use a full link, starting with https://"}>
      <Input type="url" value={value.bookingUrl} onChange={(e) => set({ bookingUrl: e.target.value })} placeholder="https://" />
    </Field>
  </div>
);

const Meta = ({ item }) => (
  <div className="flex flex-wrap gap-x-4 gap-y-1">
    {item.date && (
      <span className="flex items-center gap-1">
        <Icon icon={CalendarDays} size="sm" /> {formatDate(item.date)}
      </span>
    )}
    {item.time && (
      <span className="flex items-center gap-1">
        <Icon icon={Clock} size="sm" /> {item.time}
      </span>
    )}
    {item.location && (
      <span className="flex items-center gap-1">
        <Icon icon={MapPin} size="sm" /> {item.location}
      </span>
    )}
  </div>
);

const today = () => new Date().toISOString().slice(0, 10);

// Events on gian-new (/api/v1/website/content/events): add, edit, delete and order.
const Events = () => (
  <ContentListPage
    section="events"
    title="Events"
    description="Events shown on your website. Click an event to edit it."
    noun="Event"
    emptyIcon={CalendarDays}
    emptyText="Gala dinners, live music, festivals: anything guests can join."
    emptyItem={{ title: "", text: "", image: "", date: "", time: "", location: "", bookingUrl: "" }}
    Form={EventForm}
    validate={(f) => (!f.title.trim() ? "Give the event a title" : !isLink(f.bookingUrl) ? "Check the booking link" : null)}
    toItem={(f) => ({ ...f, bookingUrl: f.bookingUrl.trim() })}
    card={(item) => ({
      image: item.image,
      title: item.title,
      body: item.text,
      badge: item.date && item.date < today() ? "Past" : null,
      meta: <Meta item={item} />,
    })}
  />
);

export default Events;
