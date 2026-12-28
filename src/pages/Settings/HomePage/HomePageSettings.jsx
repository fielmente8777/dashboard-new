import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { ArrowDown, ArrowUp, LayoutDashboard, RotateCcw } from "lucide-react";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import IconButton from "../../../components/ui/IconButton";
import Notice from "../../../components/ui/Notice";
import SaveBar from "../../../components/ui/SaveBar";
import SelectMenu from "../../../components/ui/SelectMenu";
import { Skeleton } from "../../../components/ui/States";
import Switch from "../../../components/ui/Switch";
import { useApiAction } from "../../../hooks/useApiAction";
import { useResetHomeLayoutMutation, useSaveHomeLayoutMutation } from "../../../redux/api/homeLayoutApi";
import { selectCurrentLocation, selectHid } from "../../../redux/slice/UserSlice";
import { isViewerSession } from "../../../utils/session";
import { timeAgo } from "../../../utils/formateDate";
import { HOME_BLOCKS, blockOf, canBeHeadline, isUsed, moveSection } from "../../Home/homeLayout";
import { useHomeLayout } from "../../Home/useHomeLayout";

const AUTO = "auto";

const sameDraft = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Settings › Home page: which blocks the home page of the selected property shows, in which
// order, and whose four numbers sit at the top. Saved per property on gian-new (home_layouts).
// Nothing saved: automatic, the blocks of the apps the hotel uses first.
export default function HomePageSettings() {
  const hid = useSelector(selectHid);
  const location = useSelector(selectCurrentLocation);
  const run = useApiAction();
  const home = useHomeLayout(hid, { withApps: true });
  const [save, { isLoading: saving }] = useSaveHomeLayoutMutation();
  const [reset, { isLoading: resetting }] = useResetHomeLayoutMutation();
  const readOnly = !home.canChange || isViewerSession();

  // what the screen starts from: the saved choice, or what automatic shows today
  const initial = useMemo(
    () => ({
      headline: home.saved?.saved ? home.saved.headline ?? null : null,
      sections: home.layout.sections,
    }),
    [home.saved, home.layout.sections],
  );
  const [draft, setDraft] = useState(initial);
  useEffect(() => setDraft(initial), [initial]);

  if (!home.ready) return <Skeleton className="h-96" />;

  const dirty = !sameDraft(draft, initial);
  const visibleCount = draft.sections.filter((s) => s.visible).length;
  const headlineOptions = [
    { value: AUTO, label: "Automatic (the first section shown)" },
    ...HOME_BLOCKS.filter((b) => b.headline).map((b) => ({ value: b.key, label: b.label })),
  ];

  const setVisible = (key, visible) =>
    setDraft((d) => ({ ...d, sections: d.sections.map((s) => (s.key === key ? { ...s, visible } : s)) }));
  const move = (key, step) => setDraft((d) => ({ ...d, sections: moveSection(d.sections, key, step) }));

  const onSave = async () => {
    const saved = await run(save({ hid, headline: draft.headline, sections: draft.sections }), {
      success: "Home page saved",
      error: "Could not save the home page.",
    });
    if (saved) setDraft({ headline: saved.headline ?? null, sections: saved.sections });
  };
  const onReset = () =>
    run(reset(hid), { success: "Home page set back to automatic", error: "Could not reset the home page." });

  const headlineHidden =
    draft.headline && !draft.sections.find((s) => s.key === draft.headline)?.visible;
  const savedBy = home.saved?.updatedBy;

  return (
    <div className="space-y-4">
      <Card
        title="Home page"
        description={`What the home page shows${location?.local ? ` for ${location.local}` : ""}. Each property has its own.`}
        actions={
          home.saved?.saved && !readOnly ? (
            <Button variant="secondary" size="sm" icon={RotateCcw} loading={resetting} onClick={onReset}>
              Back to automatic
            </Button>
          ) : null
        }
      >
        <div className="space-y-4">
          {home.saved?.saved ? (
            <Notice icon={LayoutDashboard}>
              Chosen here
              {savedBy?.email && ` by ${savedBy.staffEmail ? `${savedBy.staffEmail} (Eazotel)` : savedBy.email}`}
              {home.saved.updatedAt && `, ${timeAgo(home.saved.updatedAt)}`}.
            </Notice>
          ) : (
            <Notice icon={LayoutDashboard} title="Automatic">
              Nothing is chosen yet, so the home page shows the apps this property uses (the ones marked
              Connected) and hides the rest. Change anything below and save to choose it yourself.
            </Notice>
          )}
          {readOnly && (
            <Notice tone="warning">Only the owner or an admin of the account can change the home page.</Notice>
          )}

          <div className="max-w-md space-y-1.5">
            <p className="text-sm font-medium text-app-text">Top numbers</p>
            <p className="text-xs text-app-text-muted">The four numbers at the top of the home page.</p>
            <SelectMenu
              options={headlineOptions}
              value={draft.headline ?? AUTO}
              disabled={readOnly}
              onChange={(value) => setDraft((d) => ({ ...d, headline: value === AUTO ? null : value }))}
            />
            {headlineHidden && (
              <p className="text-xs text-app-warning">
                {blockOf(draft.headline)?.label} is switched off below; its four numbers still show at the top.
              </p>
            )}
          </div>
        </div>
      </Card>

      <Card title="Sections" description="Switch sections on or off and set their order: they show top to bottom on the home page, each with a link to its full page.">
        <ul className="divide-y divide-app-border! overflow-hidden rounded-lg border border-app-border!">
          {draft.sections.map((section, index) => {
            const block = blockOf(section.key);
            const used = isUsed(section.key, { apps: home.apps, hasLeads: home.hasLeads });
            return (
              <li key={section.key} className="flex items-center gap-3 px-3 py-3 sm:px-4">
                <div className="flex shrink-0 flex-col">
                  <IconButton
                    icon={ArrowUp}
                    size="sm"
                    label={`Move ${block.label} up`}
                    disabled={readOnly || index === 0}
                    onClick={() => move(section.key, -1)}
                  />
                  <IconButton
                    icon={ArrowDown}
                    size="sm"
                    label={`Move ${block.label} down`}
                    disabled={readOnly || index === draft.sections.length - 1}
                    onClick={() => move(section.key, 1)}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-app-text">
                    {block.label}
                    {home.apps && (used ? <Badge tone="green">Connected</Badge> : <Badge>Not connected</Badge>)}
                    {canBeHeadline(section.key) && draft.headline === section.key && <Badge tone="blue">Top numbers</Badge>}
                  </p>
                  <p className="mt-0.5 text-xs text-app-text-muted">{block.description}</p>
                </div>
                <Switch
                  checked={section.visible}
                  disabled={readOnly}
                  label={`Show ${block.label}`}
                  onChange={(visible) => setVisible(section.key, visible)}
                />
              </li>
            );
          })}
        </ul>
      </Card>

      <SaveBar
        show={!readOnly && dirty}
        message={visibleCount ? "You have unsaved changes." : "Switch on at least one section."}
        onSave={onSave}
        onDiscard={() => setDraft(initial)}
        saving={saving}
        disabled={!visibleCount}
      />
    </div>
  );
}
