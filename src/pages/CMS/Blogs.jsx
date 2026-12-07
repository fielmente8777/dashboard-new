import { FileText } from "lucide-react";
import { useState } from "react";
import DatePicker from "../../components/ui/DatePicker";
import { Field, Input } from "../../components/ui/Field";
import RichTextEditor from "../../components/ui/RichTextEditor";
import { stripHtml } from "../../utils/text";
import ContentListPage from "./components/ContentListPage";
import ContentPhotoField from "./components/ContentPhotoField";
import { formatDate } from "./utils";

// the same rule as the server: lower-case letters, digits and dashes
const toSlug = (text = "") =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

const BlogForm = ({ value, set }) => {
  // the editor takes its starting text once; what is typed goes to the form through onChange
  const [startText] = useState(value.text);
  return (
  <div className="space-y-4">
    <div className="grid gap-4 md:grid-cols-2">
      <div className="space-y-4">
        <Field label="Title">
          <Input
            autoFocus
            maxLength={200}
            value={value.title}
            // the web address follows the title until it is changed by hand
            onChange={(e) => set({ title: e.target.value, ...(value.slug === toSlug(value.title) ? { slug: toSlug(e.target.value) } : {}) })}
            placeholder="e.g. Five walks around the lake"
          />
        </Field>
        <Field label="Web address" hint="The end of the post's link. Changing it breaks links already shared.">
          <Input maxLength={80} value={value.slug} onChange={(e) => set({ slug: toSlug(e.target.value) })} placeholder="five-walks-around-the-lake" />
        </Field>
        <Field label="Date" as="div">
          <DatePicker value={value.date} onChange={(date) => set({ date })} />
        </Field>
      </div>
      <Field label="Cover photo" as="div">
        <ContentPhotoField value={value.image} onChange={(image) => set({ image })} />
      </Field>
    </div>
    <Field label="Post" as="div">
      <RichTextEditor value={startText} onChange={(text) => set({ text })} height={360} />
    </Field>
  </div>
  );
};

// Blog posts on gian-new (/api/v1/website/content/blogs): write, edit, delete and order.
const Blogs = () => (
  <ContentListPage
    section="blogs"
    title="Blogs"
    description="Articles published on your website. Click a post to edit it."
    noun="Post"
    emptyIcon={FileText}
    emptyText="Local guides, seasonal stories and news bring guests to your website from search."
    emptyItem={{ title: "", text: "", image: "", slug: "", date: new Date().toISOString().slice(0, 10) }}
    Form={BlogForm}
    validate={(f) => (!f.title.trim() ? "Give the post a title" : !stripHtml(f.text).trim() ? "Write the post" : null)}
    toItem={(f) => ({ ...f, slug: f.slug || toSlug(f.title) })}
    card={(item) => ({
      image: item.image,
      title: item.title,
      body: stripHtml(item.text),
      meta: item.date ? <span>{formatDate(item.date)} · /{item.slug}</span> : <span>/{item.slug}</span>,
    })}
    dialogSize="wide"
  />
);

export default Blogs;
