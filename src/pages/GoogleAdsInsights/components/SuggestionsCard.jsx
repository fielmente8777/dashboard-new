import { CheckCircle2, Lightbulb } from "lucide-react";
import Badge from "../../../components/ui/Badge";
import Card from "../../../components/ui/Card";
import Icon from "../../../components/ui/Icon";

const TONE_LABEL = { red: "Fix", amber: "Improve", green: "Opportunity", blue: "Tip" };

const SuggestionsCard = ({ suggestions, onOpen }) => (
  <Card title="What to improve" description="From your own numbers for these dates">
    {suggestions.length ? (
      <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {suggestions.map((s) => (
          <li key={s.id} className="flex gap-3 rounded-lg border border-app-border! p-3">
            <Icon icon={Lightbulb} className="mt-0.5 shrink-0" tone="muted" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={s.tone}>{TONE_LABEL[s.tone]}</Badge>
                <p className="text-sm font-medium text-app-text">{s.title}</p>
              </div>
              <p className="mt-1 text-xs text-app-text-muted">{s.text}</p>
              {s.tab && (
                <button type="button" onClick={() => onOpen(s.tab)} className="mt-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
                  Show me
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    ) : (
      <p className="flex items-center gap-2 text-sm text-app-text-muted">
        <Icon icon={CheckCircle2} tone="muted" /> Nothing stands out for these dates.
      </p>
    )}
  </Card>
);

export default SuggestionsCard;
