import { GraduationCap } from "lucide-react";
import { useState } from "react";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import Dialog from "../../../components/ui/Dialog";
import { Field, Textarea } from "../../../components/ui/Field";
import Notice from "../../../components/ui/Notice";
import { useToast } from "../../../context/ToastContext";
import { useTenant } from "../../../hooks/useTenant";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { useImportKnowledgeDocumentsMutation } from "../../../redux/api/knowledgeBaseApi";
import { useChatLessons } from "../hooks/useChatLessons";
import { formatLabel, setValueAtPath } from "../utils/kbHelpers";
import { mergeDocumentAdditions } from "../utils/kbMerge";
import { LEARN_DAYS, answersDocuments, applyLessons, reviewItems } from "../utils/learnFromChats";

const MAX_QUESTIONS = 12;
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

const placeOf = (path) => path.filter((part) => typeof part !== "number").map(formatLabel).join(" › ");

const valueText = (value) => {
  if (typeof value === "string") return value;
  if (value?.question && value?.answer) return `${value.question} ${value.answer}`;
  if (value !== null && typeof value === "object")
    return Object.entries(value)
      .filter(([key, item]) => key !== "id" && item && typeof item !== "object")
      .map(([key, item]) => `${formatLabel(key)}: ${item}`)
      .join(" · ");
  return String(value);
};

const plural = (count, noun) => `${count} ${noun}${count === 1 ? "" : "s"}`;

// "Learn from chats": the AI reads what the team told guests, picks out the
// facts the knowledge base is missing, and lists the questions it could not
// answer. The hotel ticks what is right; nothing is live until Save changes.
const LearnFromChatsDialog = ({ open, onClose, kb, setKb, onSectionsChanged }) => {
  const { hid } = useTenant();
  const { showToast } = useToast();
  const lessons = useChatLessons({ hid, open });
  const [importDocuments] = useImportKnowledgeDocumentsMutation();

  const [step, setStep] = useState("start"); // start | reading | learning | review
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState("");
  const [found, setFound] = useState(null);
  const [picked, setPicked] = useState([]); // ids of the facts to add
  const [replace, setReplace] = useState([]); // indexes of conflicts where the team is right
  const [replies, setReplies] = useState({}); // question -> the answer typed here

  const learnedUntil = kb?.knowledge_base?.kb_meta?.learned_until;
  const busy = step === "reading" || step === "learning";

  const close = () => {
    if (busy) return;
    setStep("start");
    setError("");
    setFound(null);
    setPicked([]);
    setReplace([]);
    setReplies({});
    onClose();
  };

  const learn = async () => {
    setError("");
    setStep("reading");
    try {
      const chats = await lessons.read({ since: learnedUntil, faqs: kb?.knowledge_base?.faqs, onProgress: setProgress });
      let additions = {};
      if (chats.answers.length) {
        setStep("learning");
        const { texts, used } = answersDocuments(chats.answers);
        const files = texts.map((text, index) => new File([text], `team-answers-${index + 1}.txt`, { type: "text/plain" }));
        const data = await importDocuments({ files, knowledgeBase: kb?.knowledge_base }).unwrap();
        if (!data?.success) throw new Error(data?.error || data?.skipped?.[0]?.reason);
        additions = data.additions || {};
        // not everything was read: the next run goes over these chats again
        if (used < chats.answers.length || data.skipped?.length) chats.until = null;
      }
      const items = reviewItems(kb, additions);
      setFound({ ...chats, items, conflicts: mergeDocumentAdditions(kb, additions).conflicts });
      // prices, offers and refunds may be one guest's deal: those start unticked
      setPicked(items.filter((item) => !item.checkFirst).map((item) => item.id));
      setStep("review");
    } catch (err) {
      setError(getApiErrorMessage(err, err?.message || "Could not learn from your chats. Please try again."));
      setStep("start");
    }
  };

  const items = found?.items || [];
  const conflicts = found?.conflicts || [];
  const questions = (found?.unanswered || []).slice(0, MAX_QUESTIONS);
  const answered = questions.filter(({ question }) => replies[question]?.trim());
  const total = picked.length + replace.length + answered.length;
  const nothing = found && !items.length && !conflicts.length && !questions.length;

  const apply = () => {
    const chosen = items.filter((item) => picked.includes(item.id));
    let next = applyLessons(kb, {
      items: chosen,
      faqs: answered.map(({ question }) => ({ question, answer: replies[question] })),
      until: found.until,
    });
    replace.forEach((index) => {
      next = setValueAtPath(next, ["knowledge_base", ...conflicts[index].path], conflicts[index].incoming);
    });
    setKb(next);
    onSectionsChanged?.([...chosen.map((item) => item.path[0]), ...(answered.length ? ["faqs"] : [])]);
    if (total) showToast({ message: `${plural(total, "answer")} added. Press Save changes to teach every channel.` });
    close();
  };

  const toggle = (setList, value) =>
    setList((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]));

  const footer =
    step === "review" ? (
      <>
        <Button variant="secondary" onClick={close}>Cancel</Button>
        <Button onClick={apply} disabled={!total}>Add {plural(total, "answer")}</Button>
      </>
    ) : (
      <>
        <Button variant="secondary" onClick={close} disabled={busy}>Cancel</Button>
        <Button icon={GraduationCap} loading={busy} disabled={lessons.checking || !lessons.channels.length} onClick={learn}>
          {step === "reading" ? "Reading chats…" : step === "learning" ? "Learning…" : "Read recent chats"}
        </Button>
      </>
    );

  return (
    <Dialog
      open={open}
      onClose={close}
      size="lg"
      sheetOnPhone
      stickyFooter
      title="Learn from chats"
      description="The AI reads what your team told guests and picks out what it does not know yet. You choose what it keeps."
      footer={footer}
    >
      {step !== "review" && (
        <div className="space-y-3 text-sm text-app-text">
          {!lessons.checking && !lessons.channels.length ? (
            <Notice>Connect WhatsApp, Instagram or Messenger first, so there are chats to learn from.</Notice>
          ) : (
            <p>
              {learnedUntil
                ? `Reads chats since ${dateFormat.format(new Date(learnedUntil))}, when the AI last learned.`
                : `Reads the last ${LEARN_DAYS} days of chats.`}
              {lessons.channels.length > 0 && ` Channels: ${lessons.channels.join(", ")}.`}
            </p>
          )}
          {busy && (
            <p role="status" className="text-app-text-muted">
              {step === "reading"
                ? progress.total ? `Chat ${progress.done} of ${progress.total}` : "Finding chats"
                : "Comparing your team's answers with the knowledge base. This can take a minute."}
            </p>
          )}
          <p className="text-xs text-app-text-muted">
            Guests' names, numbers, emails and links are removed first. Uses AI credits when your team has new answers.
          </p>
        </div>
      )}

      {step === "review" && (
        <div className="space-y-5">
          <p className="text-sm text-app-text-muted">
            Read {plural(found.chats, "chat")}: {plural(found.answers.length, "answer")} from your team.
            {found.skipped > 0 && ` ${plural(found.skipped, "chat")} could not be read; the next run tries again.`}
          </p>

          {nothing && <Notice>Nothing new to learn: the knowledge base already covers these chats.</Notice>}

          {items.length > 0 && (
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold text-app-text">New from your team's answers</legend>
              <ul className="divide-y divide-app-border! rounded-lg border border-app-border!">
                {items.map((item) => (
                  <li key={item.id}>
                    <label className="flex cursor-pointer items-start gap-2.5 px-3 py-2.5 text-sm text-app-text hover:bg-app-surface-secondary">
                      <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-blue-600" checked={picked.includes(item.id)} onChange={() => toggle(setPicked, item.id)} />
                      <span className="min-w-0 flex-1">
                        <span className="break-words">{valueText(item.value)}</span>
                        <span className="mt-0.5 block text-xs text-app-text-muted">{placeOf(item.path)}</span>
                      </span>
                      {item.checkFirst && <Badge tone="amber">Check first</Badge>}
                    </label>
                  </li>
                ))}
              </ul>
              {items.some((item) => item.checkFirst) && (
                <p className="mt-1.5 text-xs text-app-text-muted">
                  Check first: prices, offers and refunds may have been for one guest. Tick them only if they are true for everyone.
                </p>
              )}
            </fieldset>
          )}

          {conflicts.length > 0 && (
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold text-app-text">Your team said something different</legend>
              <ul className="divide-y divide-app-border! rounded-lg border border-app-border!">
                {conflicts.map((conflict, index) => (
                  <li key={conflict.path.join(".")}>
                    <label className="flex cursor-pointer items-start gap-2.5 px-3 py-2.5 text-sm text-app-text hover:bg-app-surface-secondary">
                      <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-blue-600" checked={replace.includes(index)} onChange={() => toggle(setReplace, index)} />
                      <span className="min-w-0 flex-1 break-words">
                        Use “{valueText(conflict.incoming)}”
                        <span className="mt-0.5 block text-xs text-app-text-muted">
                          {placeOf(conflict.path)} now says “{valueText(conflict.existing)}”
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          )}

          {questions.length > 0 && (
            <section className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-app-text">Questions without a real answer</h3>
                <p className="text-xs text-app-text-muted">The AI passed these on or gave no facts, or nobody replied. Answer once and the AI answers it from then on. Questions you leave empty come back when a guest asks again.</p>
              </div>
              {questions.map(({ question, count }) => (
                <Field key={question} label={count > 1 ? `${question} (asked ${count} times)` : question}>
                  <Textarea rows={2} maxLength={600} value={replies[question] || ""} onChange={(e) => setReplies((current) => ({ ...current, [question]: e.target.value }))} />
                </Field>
              ))}
            </section>
          )}
        </div>
      )}

      {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
    </Dialog>
  );
};

export default LearnFromChatsDialog;
