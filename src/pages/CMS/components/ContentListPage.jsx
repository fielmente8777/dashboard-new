import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ImageOff, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import Button from "../../../components/ui/Button";
import Dialog from "../../../components/ui/Dialog";
import Icon from "../../../components/ui/Icon";
import IconButton from "../../../components/ui/IconButton";
import PageShell from "../../../components/ui/PageShell";
import { EmptyState, ErrorState, Skeleton } from "../../../components/ui/States";
import { useConfirm } from "../../../context/ConfirmContext";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import {
  useAddWebsiteContentMutation,
  useDeleteWebsiteContentMutation,
  useGetWebsiteContentQuery,
  useReorderWebsiteContentMutation,
  useUpdateWebsiteContentMutation,
} from "../../../redux/api/websiteApi";
import { selectHid } from "../../../redux/slice/UserSlice";
import { useCmsAction } from "../hooks/useCmsAction";

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// A website list (FAQ, events, blog posts, offers) on gian-new /api/v1/website/content/<section>:
// see it, add, edit, delete and order. Every change shows on the live website at once.
// Each page passes its own form and card; this keeps the behaviour the same everywhere:
// a confirmation before adding and deleting, and a warning before closing an edited form.
//
//   section    faq | events | blogs | offers
//   noun       "FAQ", "event"...   (singular, for buttons and messages)
//   emptyItem  the form of a new item
//   Form       ({ value, set }) => fields; set({ field: value })
//   validate   (form) => message | null (the Save button stays off while there is one)
//   toItem     (form) => the item sent to the server (default: the form)
//   card       (item) => { image?, title, body?, meta? }
//   layout     "cards" (picture on top) | "rows" (a plain list, FAQ)
const ContentListPage = ({
  section,
  title,
  description,
  noun,
  emptyIcon,
  emptyText,
  emptyItem,
  Form,
  validate = () => null,
  toItem = (form) => form,
  card,
  layout = "cards",
  dialogSize = "lg",
}) => {
  const hid = useSelector(selectHid);
  const { confirm } = useConfirm();
  const run = useCmsAction();
  const list = useGetWebsiteContentQuery({ section, hid }, { skip: !hid, refetchOnMountOrArgChange: true });
  const [addItem, adding] = useAddWebsiteContentMutation();
  const [updateItem, updating] = useUpdateWebsiteContentMutation();
  const [deleteItem] = useDeleteWebsiteContentMutation();
  const [reorder, reordering] = useReorderWebsiteContentMutation();
  // { key: null | item key, initial, form } while the form is open
  const [editing, setEditing] = useState(null);

  const items = list.data?.items ?? [];
  const max = list.data?.max ?? 0;
  const isFull = max > 0 && items.length >= max;
  const problem = editing ? validate(editing.form) : null;
  const dirty = editing ? !same(editing.form, editing.initial) : false;
  const lower = noun.toLowerCase();

  // a form belongs to the property it was opened for
  useEffect(() => setEditing(null), [hid]);

  const open = (item = null) => {
    const form = item ? Object.fromEntries(Object.entries(item).filter(([k]) => k !== "key")) : structuredClone(emptyItem);
    setEditing({ key: item?.key ?? null, initial: form, form });
  };
  const set = (patch) => setEditing((e) => (e ? { ...e, form: { ...e.form, ...patch } } : e));

  const close = async () => {
    if (dirty && !(await confirm("Your changes are not saved. Close the form anyway?", { title: "Discard changes?", confirmText: "Discard" }))) return;
    setEditing(null);
  };

  const save = async () => {
    if (problem) return;
    const item = toItem(editing.form);
    if (!editing.key) {
      const ok = await confirm(`Add this ${lower} to your website? Guests see it as soon as you confirm.`, {
        title: `Add ${lower}?`,
        confirmText: "Yes, add",
        variant: "primary",
      });
      if (!ok) return;
      const done = await run(addItem({ section, hid, item }), { success: `${noun} added`, error: `Could not add the ${lower}.` });
      if (done) setEditing(null);
      return;
    }
    const done = await run(updateItem({ section, hid, key: editing.key, item }), {
      success: `${noun} updated`,
      error: `Could not save the ${lower}.`,
    });
    if (done) setEditing(null);
  };

  const remove = async (item) => {
    const name = card(item).title || `this ${lower}`;
    const ok = await confirm(`Do you really want to delete "${name}"? It disappears from your website. This cannot be undone.`, {
      title: `Delete ${lower}?`,
      confirmText: "Yes, delete",
    });
    if (!ok) return;
    await run(deleteItem({ section, hid, key: item.key }), { success: `${noun} deleted`, error: `Could not delete the ${lower}.` });
  };

  const move = (index, by) => {
    const keys = items.map((i) => i.key);
    const [key] = keys.splice(index, 1);
    keys.splice(index + by, 0, key);
    run(reorder({ section, hid, keys }), { error: "Could not change the order." });
  };

  const actions = (item, index, vertical) => (
    <div className="flex items-center gap-1">
      <IconButton icon={Pencil} label={`Edit ${lower}`} onClick={() => open(item)} />
      <IconButton
        icon={vertical ? ArrowUp : ArrowLeft}
        label="Move earlier"
        disabled={index === 0 || reordering.isLoading}
        onClick={() => move(index, -1)}
      />
      <IconButton
        icon={vertical ? ArrowDown : ArrowRight}
        label="Move later"
        disabled={index === items.length - 1 || reordering.isLoading}
        onClick={() => move(index, 1)}
      />
      <IconButton icon={Trash2} label={`Delete ${lower}`} tone="danger" onClick={() => remove(item)} />
    </div>
  );

  let body;
  if (list.isLoading || (!list.data && !list.isError)) {
    body = layout === "rows" ? <Skeleton className="h-64" /> : (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-72" />)}
      </div>
    );
  } else if (list.isError) {
    body = <ErrorState message={getApiErrorMessage(list.error, `Could not load the ${lower} list.`)} onRetry={list.refetch} />;
  } else if (items.length === 0) {
    body = (
      <EmptyState
        icon={emptyIcon}
        title={`No ${title.toLowerCase()} yet`}
        description={emptyText}
        action={<Button icon={Plus} onClick={() => open()}>Add {lower}</Button>}
      />
    );
  } else if (layout === "rows") {
    body = (
      <ul className="divide-y divide-app-border rounded-xl border border-app-border! bg-app-surface">
        {items.map((item, index) => {
          const c = card(item);
          return (
            <li key={item.key} className="flex items-start gap-3 p-4">
              <span className="mt-0.5 w-6 shrink-0 text-xs tabular-nums text-app-text-faint">{index + 1}.</span>
              <button type="button" onClick={() => open(item)} className="min-w-0 flex-1 text-left">
                <p className="text-sm font-medium text-app-text">{c.title}</p>
                {c.body && <p className="mt-1 line-clamp-2 whitespace-pre-line text-sm text-app-text-muted">{c.body}</p>}
              </button>
              {actions(item, index, true)}
            </li>
          );
        })}
      </ul>
    );
  } else {
    body = (
      <div className="anim-stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item, index) => {
          const c = card(item);
          return (
            <article key={item.key} className="flex flex-col overflow-hidden rounded-xl border border-app-border! bg-app-surface">
              <button type="button" onClick={() => open(item)} className="relative aspect-video bg-app-surface-secondary" aria-label={`Edit ${c.title}`}>
                {c.image ? (
                  <img src={c.image} alt="" loading="lazy" className="h-full w-full object-cover" />
                ) : (
                  <span className="flex h-full items-center justify-center text-app-text-faint">
                    <Icon icon={ImageOff} size="2xl" />
                  </span>
                )}
                {c.badge && <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2.5 py-0.5 text-xs font-medium text-white">{c.badge}</span>}
              </button>
              <div className="flex flex-1 flex-col gap-1.5 p-4 text-sm text-app-text-muted">
                <h3 className="text-sm font-semibold text-app-text">{c.title}</h3>
                {c.body && <p className="line-clamp-3">{c.body}</p>}
                {c.meta && <div className="mt-auto pt-2 text-xs">{c.meta}</div>}
              </div>
              <div className="flex justify-end border-t border-app-border! px-2 py-1.5">{actions(item, index, false)}</div>
            </article>
          );
        })}
      </div>
    );
  }

  return (
    <PageShell
      title={title}
      description={description}
      actions={
        <div className="flex items-center gap-3">
          {max > 0 && <span className="text-xs tabular-nums text-app-text-muted">{items.length} / {max}</span>}
          <Button icon={Plus} disabled={!list.data || isFull} onClick={() => open()} title={isFull ? `You can have up to ${max}` : undefined}>
            Add {lower}
          </Button>
        </div>
      }
    >
      {body}

      <Dialog
        open={Boolean(editing)}
        onClose={close}
        size={dialogSize}
        title={editing?.key ? `Edit ${lower}` : `Add ${lower}`}
        description="Shown on your website as soon as you save."
        footer={
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 text-xs text-red-500">{dirty || !editing?.key ? problem : null}</span>
            <div className="flex shrink-0 gap-2">
              <Button variant="secondary" onClick={close}>
                Cancel
              </Button>
              <Button
                icon={editing?.key ? undefined : Plus}
                loading={adding.isLoading || updating.isLoading}
                disabled={Boolean(problem) || (editing?.key && !dirty)}
                onClick={save}
              >
                {editing?.key ? "Save changes" : `Add ${lower}`}
              </Button>
            </div>
          </div>
        }
      >
        {editing && <Form value={editing.form} set={set} />}
      </Dialog>
    </PageShell>
  );
};

export default ContentListPage;
