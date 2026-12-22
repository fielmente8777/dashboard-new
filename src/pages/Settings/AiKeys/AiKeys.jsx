import { CheckCircle2, KeyRound, RefreshCw, Sparkles, Trash2, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import Dialog from "../../../components/ui/Dialog";
import { Field, Input } from "../../../components/ui/Field";
import Notice from "../../../components/ui/Notice";
import Segmented from "../../../components/ui/Segmented";
import SelectMenu from "../../../components/ui/SelectMenu";
import { ErrorState, Skeleton } from "../../../components/ui/States";
import { useApiAction } from "../../../hooks/useApiAction";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import {
  useCheckAiKeyMutation,
  useChooseAiKeyMutation,
  useGetAiKeysQuery,
  useRemoveAiKeyMutation,
  useSaveAiKeyMutation,
  useTestAiKeyMutation,
} from "../../../redux/api/aiKeysApi";
import { timeAgo } from "../../../utils/formateDate";

const PROVIDERS = {
  openai: {
    label: "OpenAI",
    where: "platform.openai.com → API keys",
    starts: "sk-",
  },
  anthropic: {
    label: "Claude (Anthropic)",
    where: "console.anthropic.com → API keys",
    starts: "sk-ant-",
  },
};

/** Paste a key (or keep the saved one), check it, pick the model, save. */
function KeyDialog({ provider, saved, onClose }) {
  const run = useApiAction();
  const [apiKey, setApiKey] = useState("");
  const [models, setModels] = useState(null);
  const [model, setModel] = useState("");
  const [checkError, setCheckError] = useState("");
  const [check, { isLoading: checking }] = useCheckAiKeyMutation();
  const [save, { isLoading: saving }] = useSaveAiKeyMutation();
  const info = PROVIDERS[provider] || {};

  useEffect(() => {
    setApiKey("");
    setModels(null);
    setModel(saved?.model || "");
    setCheckError("");
  }, [provider, saved?.model]);

  const runCheck = async () => {
    setCheckError("");
    try {
      const res = await check({ provider, ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}) }).unwrap();
      setModels(res.models);
      if (!res.models.includes(model)) setModel(res.models[0] || "");
    } catch (error) {
      setModels(null);
      setCheckError(getApiErrorMessage(error, "The key was not accepted."));
    }
  };

  const submit = async () => {
    const done = await run(save({ provider, model, ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}) }), {
      success: `${info.label} key saved`,
    });
    if (done) onClose();
  };

  return (
    <Dialog
      open={Boolean(provider)}
      onClose={onClose}
      size="md"
      title={saved ? `${info.label}: change key or model` : `Add your ${info.label} key`}
      description={`Find it at ${info.where}. It is stored encrypted and never shown again, only its last 4 characters.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          {models ? (
            <Button icon={CheckCircle2} loading={saving} disabled={!model} onClick={submit}>
              Save
            </Button>
          ) : (
            <Button icon={KeyRound} loading={checking} disabled={!saved && !apiKey.trim()} onClick={runCheck}>
              Check key
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <Field
          label="API key"
          hint={saved ? `Leave empty to keep the saved key (…${saved.last4}).` : `Starts with "${info.starts}".`}
        >
          <Input
            type="password"
            autoComplete="off"
            spellCheck={false}
            value={apiKey}
            onChange={(e) => {
              setApiKey(e.target.value);
              setModels(null);
            }}
            placeholder={saved ? `…${saved.last4}` : `${info.starts}…`}
            autoFocus
          />
        </Field>
        {checkError && (
          <p className="flex items-start gap-2 rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-400">
            <TriangleAlert className="mt-px size-4 shrink-0" aria-hidden />
            {checkError}
          </p>
        )}
        {models && (
          <Field label="Model" hint="Saving makes one tiny test call with it (a fraction of a cent, on your key).">
            <SelectMenu
              label="Model"
              options={models.map((m) => ({ value: m, label: m }))}
              value={model}
              onChange={setModel}
              className="w-full"
            />
          </Field>
        )}
      </div>
    </Dialog>
  );
}

/**
 * Settings → AI keys: the client's own OpenAI or Claude key. While one is in use, the AI
 * features run on it and no Eazotel AI credits are charged for them (gian services/aiKeys).
 */
export default function AiKeys() {
  const run = useApiAction();
  const query = useGetAiKeysQuery();
  const [choose, { isLoading: choosing }] = useChooseAiKeyMutation();
  const [test, { isLoading: testing, originalArgs: testingWhich }] = useTestAiKeyMutation();
  const [remove, { isLoading: removing }] = useRemoveAiKeyMutation();
  const [editing, setEditing] = useState(null); // provider being added / changed
  const [removeOf, setRemoveOf] = useState(null);

  if (query.isError) return <ErrorState message={getApiErrorMessage(query.error, "Could not load your AI keys.")} onRetry={query.refetch} />;
  if (query.isLoading) return <Skeleton className="h-72" />;

  const data = query.data || { keys: [], inUse: null, ready: false };
  const keyOf = (p) => data.keys.find((k) => k.provider === p) || null;
  const inUseKey = data.inUse ? keyOf(data.inUse) : null;

  const switchTo = (value) =>
    run(choose(value === "eazotel" ? null : value), {
      success: value === "eazotel" ? "AI now runs on Eazotel AI (credits)" : `AI now runs on your ${PROVIDERS[value].label} key`,
    });

  const confirmRemove = async () => {
    const done = await run(remove(removeOf), { success: `${PROVIDERS[removeOf].label} key removed` });
    if (done) setRemoveOf(null);
  };

  return (
    <div className="space-y-5">
      <Card
        title="Your own AI key"
        description="Use your own OpenAI or Claude account for your AI instead of Eazotel AI credits."
      >
        <div className="space-y-4">
          <p className="text-sm text-app-text-muted">
            While your key is in use, your WhatsApp, Instagram and website bot replies, email writing and templates, and
            Google review replies run on it, and no Eazotel AI credits are charged for them. Your OpenAI or Claude
            account pays for them instead. Knowledge-base imports, photo reading and voice notes still use Eazotel
            credits.
          </p>

          {!data.ready && (
            <Notice tone="warning" title="Not switched on yet">
              Own AI keys are not switched on for this server yet. Please contact Eazotel support.
            </Notice>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium text-app-text">AI runs on</span>
            <Segmented
              label="AI runs on"
              value={data.inUse || "eazotel"}
              onChange={switchTo}
              disabled={choosing || !data.ready}
              options={[
                { value: "eazotel", label: "Eazotel AI (credits)" },
                ...Object.keys(PROVIDERS)
                  .filter((p) => keyOf(p))
                  .map((p) => ({ value: p, label: `My ${PROVIDERS[p].label} key` })),
              ]}
            />
          </div>

          {inUseKey?.status === "failing" && (
            <Notice tone="warning" title={`Your ${inUseKey.label} key is not working`}>
              {inUseKey.lastError || "The provider refused it."} Until you fix it (or switch back to Eazotel AI), the
              AI features above stop answering.
            </Notice>
          )}
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {Object.entries(PROVIDERS).map(([provider, info]) => {
          const k = keyOf(provider);
          return (
            <Card
              key={provider}
              title={info.label}
              description={k ? `Key …${k.last4} · model ${k.model}` : "No key added"}
              actions={
                k?.inUse ? (
                  <Badge tone="green">In use</Badge>
                ) : k ? (
                  <Badge tone="gray">Saved</Badge>
                ) : null
              }
            >
              {k ? (
                <div className="space-y-3">
                  <p className="flex items-center gap-2 text-sm">
                    {k.status === "working" ? (
                      <Badge tone="green">Working</Badge>
                    ) : (
                      <Badge tone="red">Not working</Badge>
                    )}
                    <span className="text-xs text-app-text-muted">
                      {k.checkedAt ? `checked ${timeAgo(k.checkedAt)}` : ""}
                      {k.addedBy ? ` · added by ${k.addedBy}` : ""}
                    </span>
                  </p>
                  {k.status === "failing" && k.lastError && <p className="text-xs text-red-600 dark:text-red-400">{k.lastError}</p>}
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="secondary" icon={KeyRound} disabled={!data.ready} onClick={() => setEditing(provider)}>
                      Change key or model
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={RefreshCw}
                      disabled={!data.ready}
                      loading={testing && testingWhich === provider}
                      onClick={() => run(test(provider), { success: "Checked" })}
                    >
                      Check again
                    </Button>
                    {!k.inUse && (
                      <Button size="sm" icon={Sparkles} disabled={!data.ready || choosing} onClick={() => switchTo(provider)}>
                        Use this key
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" icon={Trash2} onClick={() => setRemoveOf(provider)}>
                      Remove
                    </Button>
                  </div>
                </div>
              ) : (
                <Button icon={KeyRound} disabled={!data.ready} onClick={() => setEditing(provider)}>
                  Add {info.label} key
                </Button>
              )}
            </Card>
          );
        })}
      </div>

      <KeyDialog provider={editing} saved={editing ? keyOf(editing) : null} onClose={() => setEditing(null)} />

      <Dialog
        open={Boolean(removeOf)}
        title={`Remove your ${removeOf ? PROVIDERS[removeOf].label : ""} key?`}
        description={
          removeOf && keyOf(removeOf)?.inUse
            ? "It is in use now: your AI goes back to Eazotel AI and is charged in AI credits again."
            : "It is deleted from Eazotel. You can add it again any time."
        }
        onClose={() => setRemoveOf(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRemoveOf(null)}>
              Cancel
            </Button>
            <Button variant="danger" icon={Trash2} loading={removing} onClick={confirmRemove}>
              Remove key
            </Button>
          </>
        }
      />
    </div>
  );
}
