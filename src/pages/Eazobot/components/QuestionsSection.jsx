import { ArrowDown, ArrowUp, ChevronDown, Eye, EyeOff, MessageSquareText, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import { Input, Select } from "../../../components/ui/Field";
import Icon from "../../../components/ui/Icon";
import IconButton from "../../../components/ui/IconButton";
import { EmptyState } from "../../../components/ui/States";
import Switch from "../../../components/ui/Switch";
import { CHECK_IN, CUSTOM_TYPES, QuestionPresets } from "../eazbotQuestions";

const isShown = (item) => item.active ?? true;
const CHOICE_TYPES = ["select", "radio", "checkbox"];

const DATE_MODES = {
  stay: { range: "Check-in & check-out (one calendar)", single: "One date" },
  travel: { range: "Start & end dates (one calendar)", single: "One date" },
  restaurant: { range: "Two dates (one calendar)", single: "One date (booking date)" },
};

const typeLabel = (question) => {
  if (question.key === CHECK_IN && question.type === "date") {
    return question.date_mode === "single" ? "date" : "dates";
  }
  return CUSTOM_TYPES.find((t) => t.value === question.type)?.label.toLowerCase() || question.type;
};

// The questions the bot asks, in this order. Every question can be reworded,
// moved and switched off. The built-in ones fill the lead (name, phone,
// email, dates, guests); questions the client adds are saved in the lead's
// message and can be removed.
const QuestionsSection = ({
  flow,
  kind = "stay",
  setQuestion,
  setOption,
  addOption,
  removeOption,
  addQuestion,
  removeQuestion,
  moveQuestion,
}) => {
  const [open, setOpen] = useState(null);
  const [newType, setNewType] = useState("text");

  const add = () => {
    addQuestion(newType);
    setOpen(newType === "select" ? flow.length : null);
  };

  const remove = (index) => {
    removeQuestion(index);
    setOpen(null);
  };

  const move = (index, by) => {
    moveQuestion(index, by);
    if (open === index) setOpen(index + by);
  };

  const addBar = (
    <div className="flex flex-wrap items-center gap-2 border-t border-app-border! pt-3">
      <span className="text-xs text-app-text-muted">Add your own question:</span>
      <Select
        aria-label="Answer type"
        value={newType}
        onChange={(e) => setNewType(e.target.value)}
        options={CUSTOM_TYPES}
        className="w-40!"
      />
      <Button size="sm" variant="dashed" icon={Plus} onClick={add}>
        Add question
      </Button>
    </div>
  );

  if (flow.length === 0) {
    return (
      <div className="space-y-3">
        <EmptyState
          icon={MessageSquareText}
          title="No questions yet"
          description="Add the questions your bot should ask website visitors."
        />
        {addBar}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-app-text-muted">
        Asked in this order. Name, phone, email, dates and guests fill the lead; the answers to
        questions you add are saved in the lead&apos;s message.
      </p>
      <ol className="space-y-2">
        {flow.map((question, index) => {
          const shown = isShown(question);
          const options = question.options || [];
          const builtIn = QuestionPresets.isBuiltIn(question);
          const hasChoices = CHOICE_TYPES.includes(question.type) || options.length > 0;
          const isDates = question.key === CHECK_IN && question.type === "date";
          const expanded = open === index;

          return (
            <li
              key={question.key || index}
              className={`rounded-lg border border-app-border! transition ${shown ? "" : "opacity-60"}`}
            >
              <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 sm:flex-nowrap sm:gap-3">
                <div className="flex shrink-0 items-center">
                  <span className="flex size-6 items-center justify-center rounded-full bg-app-surface-secondary text-xs font-medium text-app-text-muted">
                    {index + 1}
                  </span>
                  <IconButton
                    icon={ArrowUp}
                    size="sm"
                    label="Move up"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  />
                  <IconButton
                    icon={ArrowDown}
                    size="sm"
                    label="Move down"
                    disabled={index === flow.length - 1}
                    onClick={() => move(index, 1)}
                  />
                </div>
                <Input
                  aria-label={`Question ${index + 1}`}
                  value={question.question || ""}
                  placeholder={builtIn ? "" : "Type your question"}
                  onChange={(e) => setQuestion(index, { question: e.target.value })}
                  className="min-w-0 flex-1"
                />
                {builtIn ? (
                  <Badge className="hidden sm:inline-flex">{typeLabel(question)}</Badge>
                ) : (
                  <Select
                    aria-label="Answer type"
                    value={question.type}
                    onChange={(e) => {
                      const type = e.target.value;
                      const changes = { type };
                      if (type === "select" && options.length === 0) {
                        changes.options = [
                          { label: "Option 1", value: "Option 1", active: true },
                          { label: "Option 2", value: "Option 2", active: true },
                        ];
                      }
                      setQuestion(index, changes);
                    }}
                    options={CUSTOM_TYPES}
                    className="w-36!"
                  />
                )}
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
                {!builtIn && (
                  <IconButton
                    icon={Trash2}
                    label="Remove question"
                    tone="danger"
                    onClick={() => remove(index)}
                  />
                )}
              </div>

              {isDates && (
                <div className="flex flex-wrap items-center gap-2 border-t border-app-border! px-3 py-2 text-xs">
                  <span className="text-app-text-muted">Visitor picks:</span>
                  {["range", "single"].map((mode) => {
                    const active = (question.date_mode || "range") === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setQuestion(index, { date_mode: mode })}
                        className={`rounded-full border px-3 py-1 transition ${
                          active
                            ? "border-app-accent! bg-app-accent-soft text-app-accent-text"
                            : "border-app-border! text-app-text-muted hover:text-app-text"
                        }`}
                      >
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
                        value={option.label || ""}
                        onChange={(e) => setOption(index, optionIndex, { label: e.target.value })}
                      />
                      <Input
                        aria-label="Option value"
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
      {addBar}
    </div>
  );
};

export default QuestionsSection;
