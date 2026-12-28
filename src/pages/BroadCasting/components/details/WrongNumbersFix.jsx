import { AlertTriangle, ChevronDown, Pencil, Wrench } from "lucide-react";
import { useMemo, useState } from "react";
import Button from "../../../../components/ui/Button";
import { useToast } from "../../../../context/ToastContext";
import { getApiErrorMessage } from "../../../../redux/api/baseApi";
import { useFixCampaignWrongNumbersMutation, useGetCampaignWrongNumbersQuery } from "../../../../redux/api/broadcastApi";
import { formatNumber } from "../../broadcastUtils";

const plural = (n, one, many) => `${formatNumber(n)} ${n === 1 ? one : many}`;

// The toast after a fix: what changed where, and what to press next.
const fixedMessage = (r) => {
  const where = [
    r.updated.leads && plural(r.updated.leads, "lead", "leads"),
    r.updated.contacts && plural(r.updated.contacts, "contact", "contacts"),
    r.updated.groupMembers && plural(r.updated.groupMembers, "group number", "group numbers"),
  ].filter(Boolean);
  const parts = [
    `${plural(r.fixed, "number", "numbers")} fixed${where.length ? ` (${where.join(", ")} updated)` : ""}.`,
    r.added ? `${formatNumber(r.added)} added to this campaign as Not sent: press Resend all to send ${r.added === 1 ? "it" : "them"}.` : "",
    r.alreadyIn ? `${formatNumber(r.alreadyIn)} already in the campaign under the right number.` : "",
    r.refused.length ? `${formatNumber(r.refused.length)} not fixed: ${r.refused.map((x) => `${x.from} (${x.reason})`).join("; ")}` : "",
  ];
  return parts.filter(Boolean).join(" ");
};

/**
 * A sent campaign's wrong numbers (left out before sending), with the fix for each:
 *  - saved without a country code and valid in other countries: pick the country (the likeliest
 *    is preselected), tick, "Fix & add to campaign";
 *  - the rest (too short, placeholder, landline): type the right number if you know it.
 * A fix is saved in Leads, Contacts and groups (gian), so later campaigns have it right too.
 * Numbers left as they are are never sent or charged.
 */
const WrongNumbersFix = ({ hid, campaignId, wrong = 0, fixed = 0 }) => {
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const list = useGetCampaignWrongNumbersQuery({ hid, campaignId }, { skip: !open || !wrong });
  const [fix, { isLoading: fixing }] = useFixCampaignWrongNumbersMutation();
  // phone -> chosen fixed number (country rows); phone -> typed number (edit rows)
  const [picked, setPicked] = useState({});
  const [ticked, setTicked] = useState(() => new Set());
  const [editing, setEditing] = useState(null);
  const [typed, setTyped] = useState("");

  const rows = useMemo(() => list.data || [], [list.data]);
  const countryRows = rows.filter((r) => r.kind === "country");
  const editRows = rows.filter((r) => r.kind === "edit");
  const choiceOf = (row) => picked[row.phone] || row.suggestions[0]?.phone;
  const allTicked = countryRows.length > 0 && countryRows.every((r) => ticked.has(r.phone));

  const run = async (fixes) => {
    try {
      const result = await fix({ hid, campaignId, fixes }).unwrap();
      showToast({ message: fixedMessage(result), type: result.fixed ? "success" : "error" });
      setTicked(new Set());
      setEditing(null);
      setTyped("");
    } catch (error) {
      showToast({ message: getApiErrorMessage(error, "The numbers could not be fixed."), type: "error" });
    }
  };

  if (!wrong && !fixed) return null;

  return (
    <div className="space-y-2 text-xs">
      {wrong > 0 && (
        <div className="rounded-lg bg-amber-500/10 px-3 py-2.5 text-amber-800 dark:text-amber-300">
          <p className="flex items-start gap-2">
            <AlertTriangle className="mt-px size-4 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">
              <b>{formatNumber(wrong)}</b> {wrong === 1 ? "number" : "numbers"} can't get WhatsApp, so they were left out
              (never sent or charged). Numbers missing a country code can be fixed here; the rest need the right number.
            </span>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="inline-flex shrink-0 items-center gap-1 font-medium underline"
              aria-expanded={open}
            >
              {open ? "Hide" : "Show and fix"}
              <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
            </button>
          </p>

          {open && (
            <div className="mt-2 space-y-3 rounded-md bg-app-surface p-2 text-app-text">
              {list.isLoading && <p className="px-1 py-2 text-app-text-muted">Checking the numbers…</p>}
              {list.isError && (
                <p className="px-1 py-2 text-red-600 dark:text-red-400">
                  {getApiErrorMessage(list.error, "Could not load the numbers.")}{" "}
                  <button type="button" className="underline" onClick={list.refetch}>
                    Try again
                  </button>
                </p>
              )}

              {countryRows.length > 0 && (
                <section>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2 px-1">
                    <p className="font-semibold">
                      Missing a country code · {formatNumber(countryRows.length)}
                      <span className="ml-1 font-normal text-app-text-muted">pick the country, tick, then fix</span>
                    </p>
                    <Button
                      size="sm"
                      icon={Wrench}
                      loading={fixing}
                      disabled={!ticked.size}
                      onClick={() => run(countryRows.filter((r) => ticked.has(r.phone)).map((r) => ({ from: r.phone, to: choiceOf(r) })))}
                    >
                      Fix {ticked.size ? formatNumber(ticked.size) : ""} &amp; add to campaign
                    </Button>
                  </div>
                  <ul className="max-h-60 space-y-1 overflow-y-auto">
                    <li className="flex items-center gap-2 px-1 text-app-text-faint">
                      <input
                        type="checkbox"
                        className="size-4 accent-ternary"
                        aria-label="Tick every number missing a country code"
                        checked={allTicked}
                        onChange={() => setTicked(allTicked ? new Set() : new Set(countryRows.map((r) => r.phone)))}
                      />
                      Tick all
                    </li>
                    {countryRows.map((row) => (
                      <li key={row.phone} className="flex flex-wrap items-center gap-2 rounded px-1 py-0.5 hover:bg-app-surface-secondary">
                        <input
                          type="checkbox"
                          className="size-4 accent-ternary"
                          aria-label={`Tick ${row.name || row.phone}`}
                          checked={ticked.has(row.phone)}
                          onChange={() =>
                            setTicked((prev) => {
                              const next = new Set(prev);
                              if (next.has(row.phone)) next.delete(row.phone);
                              else next.add(row.phone);
                              return next;
                            })
                          }
                        />
                        <span className="w-28 shrink-0 font-mono">{row.phone}</span>
                        <span className="w-32 min-w-0 shrink-0 truncate text-app-text-muted" title={row.name}>
                          {row.name || "—"}
                        </span>
                        <select
                          aria-label={`Country for ${row.phone}`}
                          className="h-7 rounded-md border border-app-border! bg-app-surface px-1.5 text-xs text-app-text"
                          value={choiceOf(row)}
                          onChange={(e) => setPicked((p) => ({ ...p, [row.phone]: e.target.value }))}
                        >
                          {row.suggestions.map((s) => (
                            <option key={s.code} value={s.phone}>
                              {s.country} (+{s.code})
                            </option>
                          ))}
                        </select>
                        <span className="font-mono text-emerald-700 dark:text-emerald-400">→ {choiceOf(row)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {editRows.length > 0 && (
                <section>
                  <p className="mb-1 px-1 font-semibold">
                    Can't be fixed automatically · {formatNumber(editRows.length)}
                    <span className="ml-1 font-normal text-app-text-muted">
                      too short, placeholder digits or a landline: left out of every campaign. Type the right number if you know it.
                    </span>
                  </p>
                  <ul className="max-h-60 space-y-1 overflow-y-auto">
                    {editRows.map((row) => (
                      <li key={row.phone} className="flex flex-wrap items-center gap-2 rounded px-1 py-0.5 hover:bg-app-surface-secondary">
                        <span className="w-28 shrink-0 font-mono">{row.phone || "(empty)"}</span>
                        <span className="w-32 min-w-0 shrink-0 truncate text-app-text-muted" title={row.name}>
                          {row.name || "—"}
                        </span>
                        {editing === row.phone ? (
                          <form
                            className="flex flex-wrap items-center gap-1.5"
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (typed.trim()) run([{ from: row.phone, to: typed.trim() }]);
                            }}
                          >
                            <input
                              autoFocus
                              aria-label={`Right number for ${row.name || row.phone}`}
                              placeholder="+91 98765 43210"
                              className="h-7 w-40 rounded-md border border-app-border! bg-app-surface px-2 font-mono text-xs text-app-text"
                              value={typed}
                              onChange={(e) => setTyped(e.target.value)}
                            />
                            <Button size="sm" type="submit" loading={fixing} disabled={!typed.trim()}>
                              Save
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>
                              Cancel
                            </Button>
                          </form>
                        ) : (
                          <>
                            <span className="min-w-0 flex-1 text-app-text-muted">{row.reason}</span>
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 font-medium text-blue-600 underline dark:text-blue-400"
                              onClick={() => {
                                setEditing(row.phone);
                                setTyped("");
                              }}
                            >
                              <Pencil size={11} aria-hidden /> Type the right number
                            </button>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {!list.isLoading && !list.isError && rows.length < wrong && (
                <p className="px-1 text-app-text-faint">
                  {formatNumber(wrong - rows.length)} more {wrong - rows.length === 1 ? "number is" : "numbers are"} left out but not
                  listed here: fix them in Leads or Contacts.
                </p>
              )}
            </div>
          )}
        </div>
      )}
      {fixed > 0 && (
        <p className="flex items-start gap-2 rounded-lg bg-blue-500/10 px-3 py-2 text-blue-800 dark:text-blue-300">
          <Wrench className="mt-px size-3.5 shrink-0" aria-hidden />
          <span>
            <b>{formatNumber(fixed)}</b> {fixed === 1 ? "number was" : "numbers were"} fixed before sending: +91 added to
            Indian mobiles saved without it, or an Indian mobile saved with another country's code.
          </span>
        </p>
      )}
    </div>
  );
};

export default WrongNumbersFix;
