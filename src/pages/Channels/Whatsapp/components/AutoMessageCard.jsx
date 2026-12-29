import { Zap } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Badge from "../../../../components/ui/Badge";
import Button from "../../../../components/ui/Button";
import Card from "../../../../components/ui/Card";
import { Field, Textarea } from "../../../../components/ui/Field";
import Segmented from "../../../../components/ui/Segmented";
import SelectMenu from "../../../../components/ui/SelectMenu";
import Switch from "../../../../components/ui/Switch";
import { useToast } from "../../../../context/ToastContext";
import { autoReplyState } from "../../../Leads/leadChat";
import { updateAutoMessageConfig } from "../../../../redux/api/whatsappBusinessApi";
import { LEAD_SOURCES, MODULES, defaultConfig, isUsable, thanksNobody, toConfigs, toSaved } from "./autoReplies";
import PaymentNote from "./PaymentNote";
import TemplatePreview from "./TemplatePreview";

// Messages sent automatically to new leads, per lead source.
//   onSaved(autoMessage)
const AutoMessageCard = ({
  autoMessage,
  templates = [],
  templatesLoaded = true,
  phoneNumberId,
  notification,
  flows,
  onSaved,
}) => {
  const { showToast } = useToast();
  const [saved, setSaved] = useState(() => toConfigs(autoMessage));
  const [configs, setConfigs] = useState(saved);
  const [applyToAll, setApplyToAll] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const initial = toConfigs(autoMessage);
    setSaved(initial);
    setConfigs(initial);
  }, [autoMessage]);

  // the account has one flow; older data sends it as a single object
  const flowOptions = useMemo(() => {
    const list = Array.isArray(flows) ? flows : flows?._id ? [flows] : [];
    return list.map((f, index) => ({ value: f._id, label: f.flowName || f.name || `Chatbot flow ${index + 1}` }));
  }, [flows]);

  // one still waiting for WhatsApp's approval can be chosen: it starts by itself
  // once approved
  const usable = templates.filter(isUsable);
  const templateOptions = usable.map((t) => ({
    value: t.name,
    label: t.status === "PENDING" ? `${t.name} (waiting for approval)` : t.name,
  }));

  const isDirty = JSON.stringify(configs) !== JSON.stringify(saved);
  const anyEnabled = LEAD_SOURCES.some(({ key }) => configs[key].enabled);

  const update = (module, changes) =>
    setConfigs((prev) =>
      applyToAll && module !== "whatsapp"
        ? { ...prev, ...Object.fromEntries(LEAD_SOURCES.map(({ key }) => [key, { ...prev[key], ...changes }])) }
        : { ...prev, [module]: { ...prev[module], ...changes } },
    );

  // copies the first enabled lead source's message to the others. (Never the
  // WhatsApp one: its flow or text can't start a chat with a new lead.)
  const toggleApplyToAll = (on) => {
    setApplyToAll(on);
    if (!on) return;
    const from = LEAD_SOURCES.find(({ key }) => configs[key].enabled);
    const source = from ? configs[from.key] : defaultConfig;
    setConfigs((prev) => ({
      ...prev,
      ...Object.fromEntries(LEAD_SOURCES.map(({ key }) => [key, { ...source, enabled: true }])),
    }));
  };

  const problem = () => {
    for (const { key, label } of MODULES) {
      const c = configs[key];
      if (!c.enabled) continue;
      if (c.type === "template" && !c.templateName) return `Choose a template for ${label}.`;
      if (c.type === "text" && !c.message.trim()) return `Write the message for ${label}.`;
      if (c.type === "flow" && !c.flowId) return `Choose a flow for ${label}.`;
    }
    return null;
  };

  const save = async () => {
    const issue = problem();
    if (issue) {
      showToast({ message: issue, type: "error" });
      return;
    }

    setLoading(true);
    try {
      const formatted = toSaved(configs, templates);
      const res = await updateAutoMessageConfig({
        phoneNumberId,
        autoMessage: formatted,
        notification: { enable: notification?.enable ?? false },
      });
      if (!res?.success) throw new Error(res?.responseMessage);

      setSaved(configs);
      onSaved?.(formatted);
      showToast({ message: "Auto replies saved" });
    } catch (error) {
      showToast({ message: error?.message || "Could not save auto replies.", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <Zap className="size-4 text-app-text-muted" />
          Auto replies to new leads
        </span>
      }
      description="Thank every new lead on WhatsApp, from your own number, so the chat is started."
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3 rounded-lg bg-app-surface-secondary px-3 py-2.5">
          <div>
            <p className="text-sm font-medium text-app-text">Same message for every lead source</p>
            <p className="text-xs text-app-text-muted">Edit once, for Eazbot, website, Meta and Google leads.</p>
          </div>
          <Switch
            label="Same message for every lead source"
            checked={applyToAll}
            onChange={toggleApplyToAll}
            disabled={!anyEnabled && !applyToAll}
          />
        </div>

        <ul className="divide-y divide-app-border! rounded-lg border border-app-border!">
          {MODULES.map(({ key, label, description, first }) => {
            const c = configs[key];
            const tpl = templates.find((t) => t.name === c.templateName);
            const state = first ? autoReplyState(c, templates, templatesLoaded) : null;
            const types = [
              { value: "template", label: "Template" },
              { value: "text", label: "Text" },
              { value: "flow", label: "Flow" },
            ];

            return (
              <li key={key} className="space-y-3 p-3">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-app-text">{label}</p>
                    <p className="text-xs text-app-text-muted">{description}</p>
                    {c.enabled && state && (
                      <Badge tone={state.tone} className="mt-1.5">
                        {state.label}
                      </Badge>
                    )}
                  </div>
                  <Switch
                    label={`Auto reply to ${label}`}
                    checked={c.enabled}
                    onChange={(enabled) => update(key, { enabled })}
                  />
                </div>

                {c.enabled && (
                  <div className="space-y-3 rounded-lg bg-app-surface-secondary/50 p-3">
                    {!first && (
                      <Segmented
                        label="Message type"
                        options={types}
                        value={c.type}
                        onChange={(type) => update(key, { type })}
                      />
                    )}

                    {c.type === "template" && (
                      <>
                        <Field
                          as="div"
                          label="Template"
                          hint={usable.length ? undefined : "No templates yet. Turn on the thank-you above, or create a template."}
                        >
                          <SelectMenu
                            label="Template"
                            options={templateOptions}
                            value={c.templateName}
                            onChange={(templateName) => update(key, { templateName })}
                            placeholder="Choose a template"
                            disabled={!usable.length}
                            className="w-full"
                          />
                        </Field>
                        {tpl && <TemplatePreview components={tpl.components || []} />}
                      </>
                    )}

                    {c.type === "text" && (
                      <Field label="Message">
                        <Textarea
                          rows={3}
                          value={c.message}
                          onChange={(e) => update(key, { message: e.target.value })}
                          placeholder="Hi! Thanks for your enquiry. Our team will reply shortly."
                        />
                      </Field>
                    )}

                    {c.type === "flow" && (
                      <Field as="div" label="Flow" hint={flowOptions.length ? undefined : "Create a flow first."}>
                        <SelectMenu
                          label="Flow"
                          options={flowOptions}
                          value={c.flowId}
                          onChange={(flowId) => update(key, { flowId })}
                          placeholder="Choose a flow"
                          disabled={!flowOptions.length}
                          className="w-full"
                        />
                      </Field>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <ul className="list-disc space-y-1 pl-5 text-xs text-app-text-muted">
          <li>Each lead gets one message, and a guest at most one in 24 hours.</li>
          <li>{"{{1}}"} is the guest's first name, {"{{2}}"} your hotel's name.</li>
          <li>Only leads that come in after you switch it on. Imported and older leads are never messaged by themselves.</li>
          <li>Your lead forms should say that you will contact the guest.</li>
        </ul>

        {!thanksNobody(autoMessage) && <PaymentNote />}

        {isDirty && (
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfigs(saved)} disabled={loading}>
              Discard
            </Button>
            <Button onClick={save} loading={loading}>
              Save auto replies
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
};

export default AutoMessageCard;
