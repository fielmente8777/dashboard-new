// Which properties and areas a view-only login sees. `value` = { hids, areas }, where
// null means "all" (also properties and areas added later). onChange gets the same shape.

const Choice = ({ checked, onChange, label, hint, disabled }) => (
  <label
    className={`flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-app-surface-secondary ${disabled ? "opacity-60" : ""}`}
  >
    <input
      type="checkbox"
      className="mt-0.5 size-4 shrink-0 cursor-pointer accent-primary"
      checked={checked}
      disabled={disabled}
      onChange={(e) => onChange(e.target.checked)}
    />
    <span className="min-w-0">
      <span className="block text-app-text">{label}</span>
      {hint && <span className="block text-xs text-app-text-muted">{hint}</span>}
    </span>
  </label>
);

const Group = ({ title, allLabel, allHint, items, chosen, onChange }) => {
  const all = chosen === null;
  const toggle = (id, on) => {
    const current = chosen ?? items.map((i) => i.id);
    const next = on ? [...new Set([...current, id])] : current.filter((x) => x !== id);
    onChange(next.length === items.length ? null : next);
  };
  return (
    <fieldset className="rounded-xl border border-app-border! p-3">
      <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-app-text-muted">{title}</legend>
      <Choice checked={all} label={allLabel} hint={allHint} onChange={(on) => onChange(on ? null : [])} />
      <div className="mt-1 grid gap-0.5 border-t border-app-border! pt-1 sm:grid-cols-2">
        {items.map((item) => (
          <Choice
            key={item.id}
            label={item.label}
            checked={all || chosen.includes(item.id)}
            onChange={(on) => toggle(item.id, on)}
          />
        ))}
      </div>
    </fieldset>
  );
};

const ViewerAccessPicker = ({ value, onChange, properties = [], areas = [] }) => {
  const access = value || { hids: null, areas: null };
  const noneChosen = (access.hids && access.hids.length === 0) || (access.areas && access.areas.length === 0);
  return (
    <div className="space-y-3">
      <Group
        title="Properties"
        allLabel="All properties"
        allHint="Includes properties added later"
        items={properties.map((p) => ({ id: p.hid, label: p.name || p.hid }))}
        chosen={access.hids}
        onChange={(hids) => onChange({ ...access, hids })}
      />
      <Group
        title="What they can see"
        allLabel="Everything"
        allHint="Every area, except Team management (never shown to view-only logins)"
        items={areas.map((a) => ({ id: a.id, label: a.label }))}
        chosen={access.areas}
        onChange={(chosen) => onChange({ ...access, areas: chosen })}
      />
      {noneChosen && <p className="text-xs text-red-500">Pick at least one property and one area.</p>}
    </div>
  );
};

export default ViewerAccessPicker;
