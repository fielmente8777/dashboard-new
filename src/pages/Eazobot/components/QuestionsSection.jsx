import { ChevronDown, Eye, EyeOff, MessageSquareText, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Field";
import Icon from "../../../components/ui/Icon";
import IconButton from "../../../components/ui/IconButton";
import { EmptyState } from "../../../components/ui/States";
import Switch from "../../../components/ui/Switch";
import { CHECK_IN, QuestionPresets } from "../eazbotQuestions";
import ChoiceMark from "../../../components/ui/ChoiceMark";

const isShown = (item) => item.active ?? true;
const CHOICE_TYPES = ["select", "radio", "checkbox"];

// the date question's choices, worded per kind of business
const DATE_MODES = {
  stay: { range: "Check-in & check-out dates", single: "One date" },
  travel: { range: "Start & end dates", single: "One date" },
  restaurant: { range: "Two dates", single: "One date" },
};

const isDateQuestion = (question) => question.key === CHECK_IN && question.type === "date";

const typeLabel = (question) => {
  if (!isDateQuestion(question)) return question.type;
  return question.date_mode === "single" ? "date" : "dates";
};

// The questions the bot asks, in order. The question text can be reworded,
// choice questions can have their options edited, and the date question asks
// for check-in & check-out together or for one date; the key and answer type
// are set by Eazotel.
const QuestionsSection = ({ flow, kind = "stay", setQuestion, setOption, addOption, removeOption }) => {
  const [open, setOpen] = useState(null);

  if (flow.length === 0) {
    return (
      <EmptyState
        icon={MessageSquareText}
        title="No questions yet"
        description="The questions your bot asks are set up by the Eazotel team. Contact support to add them."
      />
    );
  }

  return (
    <ol className="space-y-2">
      {flow.map((question, index) => {
        const shown = isShown(question);
        const options = question.options || [];
        const hasChoices = CHOICE_TYPES.includes(question.type) || options.length > 0;
        const expanded = open === index;
        const dateMode = question.date_mode === "single" ? "single" : "range";

        return (
          <li
            key={question.key || index}
            className={`rounded-lg border border-app-border! transition ${shown ? "" : "opacity-60"}`}
          >
            <div className="flex items-center gap-3 px-3 py-2.5">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-app-surface-secondary text-xs font-medium text-app-text-muted">
                {index + 1}
              </span>
              <Input
                aria-label={`Question ${index + 1}`}
                value={question.question || ""}
                onChange={(e) => setQuestion(index, { question: e.target.value })}
                className="flex-1"
              />
              <Badge className="hidden sm:inline-flex">{typeLabel(question)}</Badge>
              {hasChoices && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setOpen(expanded ? null : index)}
                  aria-expanded={expanded}
                >
                  {options.length} {options.length === 1 ? "option" : "options"}
                  <Icon
                    icon={ChevronDown}
                    size="sm"
                    className={`transition-transform ${expanded ? "rotate-180" : ""}`}
                  />
                </Button>
              )}
              <Switch
                label={shown ? "Ask this question" : "Question is skipped"}
                checked={shown}
                onChange={(value) => setQuestion(index, { active: value })}
              />
            </div>

            {isDateQuestion(question) && (
              <div className="flex flex-wrap items-center gap-2 border-t border-app-border! px-3 py-2 text-xs">
                <span className="text-app-text-muted">Ask for:</span>
                {["range", "single"].map((mode) => {
                  const active = dateMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={active}
                      // the question is reworded to match the choice
                      onClick={() =>
                        !active &&
                        setQuestion(index, {
                          date_mode: mode,
                          question: QuestionPresets.dateQuestion(kind, mode),
                        })
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full border py-1 pl-1.5 pr-3 transition ${
                        active
                          ? "border-app-accent! bg-app-accent-soft text-app-accent-text"
                          : "border-app-border! text-app-text-muted hover:text-app-text"
                      }`}
                    >
                      <ChoiceMark checked={active} size="sm" />
                      {(DATE_MODES[kind] || DATE_MODES.stay)[mode]}
                    </button>
                  );
                })}
              </div>
            )}

            {expanded && (
              <div className="space-y-2 border-t border-app-border! bg-app-surface-secondary/40 p-3">
                <div className="hidden grid-cols-[1fr_1fr_auto] gap-2 px-1 text-xs font-medium text-app-text-muted sm:grid">
                  <span>Shown to visitor</span>
                  <span>Saved as</span>
                  <span className="w-16" />
                </div>
                {options.map((option, optionIndex) => (
                  <div
                    key={optionIndex}
                    className={`grid gap-2 sm:grid-cols-[1fr_1fr_auto] ${isShown(option) ? "" : "opacity-60"}`}
                  >
                    <Input
                      aria-label="Option label"
                      placeholder="Type the option"
                      // a new, empty option is ready to type in
                      autoFocus={!option.label && !option.value}
                      value={option.label || ""}
                      onChange={(e) => setOption(index, optionIndex, { label: e.target.value })}
                    />
                    <Input
                      aria-label="Option value"
                      placeholder="Same as shown"
                      value={option.value || ""}
                      onChange={(e) => setOption(index, optionIndex, { value: e.target.value })}
                      className="font-mono text-xs"
                    />
                    <div className="flex w-16 justify-end">
                      <IconButton
                        icon={isShown(option) ? Eye : EyeOff}
                        label={isShown(option) ? "Hide this option" : "Show this option"}
                        onClick={() => setOption(index, optionIndex, { active: !isShown(option) })}
                      />
                      <IconButton
                        icon={Trash2}
                        label="Remove option"
                        tone="danger"
                        onClick={() => removeOption(index, optionIndex)}
                      />
                    </div>
                  </div>
                ))}
                <Button size="sm" variant="dashed" icon={Plus} onClick={() => addOption(index)}>
                  Add option
                </Button>
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
};

export default QuestionsSection;
