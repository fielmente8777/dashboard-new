import { ExternalLink, Globe, Send } from "lucide-react";
import { useEffect, useState } from "react";
import Badge from "../../../../components/ui/Badge";
import Button from "../../../../components/ui/Button";
import Card from "../../../../components/ui/Card";
import CodeBlock from "../../../../components/ui/CodeBlock";
import { Field, inputClassName } from "../../../../components/ui/Field";
import { useConfirm } from "../../../../context/ConfirmContext";
import { useToast } from "../../../../context/ToastContext";
import { getApiErrorMessage } from "../../../../redux/api/baseApi";
import { useSaveMetaSignalsMutation, useSendMetaTestEventMutation } from "../../../../redux/api/metaSignalsApi";
import { useGetWebsiteProfileQuery, useUpdateWebsiteProfileMutation } from "../../../../redux/api/websiteApi";
import { pixelIdFrom, pixelSnippet } from "./pixelCode";

const EVENTS_MANAGER = "https://business.facebook.com/events_manager2/";

// On the hotel's Eazotel website with one click, or as code for a website made elsewhere.
const PixelInstall = ({ hid, pixelId }) => {
  const { showToast } = useToast();
  const website = useGetWebsiteProfileQuery(hid, { skip: !hid });
  const [saveWebsite, { isLoading }] = useUpdateWebsiteProfileMutation();
  const [showCode, setShowCode] = useState(false);
  const onWebsite = pixelIdFrom(website.data?.tracking?.pixel) === pixelId;

  const add = async () => {
    try {
      await saveWebsite({ hid, tracking: { pixel: pixelId } }).unwrap();
      showToast({ message: "Pixel saved on your Eazotel website", type: "success" });
    } catch (error) {
      showToast({ message: getApiErrorMessage(error, "Could not save it on your website."), type: "error" });
    }
  };

  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold text-app-text">Put it on your website</p>
      <div className="flex flex-wrap items-center gap-2">
        {website.data &&
          (onWebsite ? (
            <Badge tone="green">Saved on your Eazotel website</Badge>
          ) : (
            <Button variant="secondary" icon={Globe} loading={isLoading} onClick={add}>
              Add to my Eazotel website
            </Button>
          ))}
        <Button variant="ghost" aria-expanded={showCode} onClick={() => setShowCode((v) => !v)}>
          {showCode ? "Hide the code" : "My website is made elsewhere"}
        </Button>
      </div>
      {showCode && (
        <>
          <p className="text-sm text-app-text-muted">
            Give this to whoever runs your website. It goes on every page, just before <code>&lt;/head&gt;</code>, or in Google Tag Manager as a Custom HTML tag. If guests visit from Europe, it must load only after they accept cookies.
          </p>
          <CodeBlock title="Meta Pixel code" code={pixelSnippet(pixelId)} />
        </>
      )}
    </div>
  );
};

const PixelTest = ({ hid }) => {
  const { showToast } = useToast();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [send, { isLoading }] = useSendMetaTestEventMutation();

  const submit = async (event) => {
    event.preventDefault();
    if (!/^TEST\d+$/i.test(code.trim())) return setError("Enter the code Events Manager shows, like TEST12345.");
    try {
      await send({ hid, testCode: code.trim() }).unwrap();
      showToast({ message: "Sent. It shows under Test events in a few seconds.", type: "success" });
    } catch (e) {
      setError(getApiErrorMessage(e, "Meta did not take the test event."));
    }
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      <p className="text-sm font-semibold text-app-text">Check that it works</p>
      <Field label="Test code from Events Manager › Test events" error={error}>
        <input
          className={`${inputClassName} max-w-xs`}
          value={code}
          placeholder="TEST12345"
          onChange={(e) => {
            setCode(e.target.value);
            setError("");
          }}
        />
      </Field>
      <Button type="submit" variant="secondary" icon={Send} loading={isLoading}>
        Send a test event
      </Button>
    </form>
  );
};

// The hotel's Pixel ID and its Conversions API token. The token is never shown again once saved.
const PixelCard = ({ hid, data }) => {
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const [save, { isLoading }] = useSaveMetaSignalsMutation();
  const [pixel, setPixel] = useState("");
  const [token, setToken] = useState("");
  const [error, setError] = useState({});

  useEffect(() => {
    setPixel(data.pixelId || "");
    setToken("");
    setError({});
  }, [data.pixelId, data.token.hint]);

  const id = pixelIdFrom(pixel);
  const changesPixel = id !== (data.pixelId || "") || Boolean(pixel.trim() && !id);
  const dirty = changesPixel || Boolean(token.trim());

  const submit = async (event) => {
    event.preventDefault();
    if (pixel.trim() && !id) return setError({ pixel: "Enter the Pixel ID: a number of 10 to 20 digits." });
    if (data.pixelId && changesPixel) {
      const ok = await confirm(
        data.token.set && !token.trim()
          ? "The saved access token belongs to the old Pixel, so it is removed and form leads stop going to Meta until you add a new one."
          : "Leads will go to the new Pixel from now on.",
        { title: id ? "Change the Pixel?" : "Remove the Pixel?", confirmText: id ? "Change" : "Remove", variant: id ? "primary" : "danger" },
      );
      if (!ok) return;
    }
    try {
      await save({ hid, ...(changesPixel && { pixelId: id }), ...(token.trim() && { token: token.trim() }) }).unwrap();
      showToast({ message: "Saved", type: "success" });
    } catch (e) {
      setError({ form: getApiErrorMessage(e, "Could not save. Try again.") });
    }
  };

  return (
    <Card
      title="Meta Pixel"
      description="Lets Meta see who visits your website from an ad, and show ads to them again"
      actions={
        <a href={EVENTS_MANAGER} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:underline dark:text-blue-400">
          Events Manager <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Pixel ID" hint="Events Manager › Data sources. You can also paste the whole Pixel code." error={error.pixel}>
            <input
              className={inputClassName}
              value={pixel}
              placeholder="304923922224821"
              autoComplete="off"
              onChange={(e) => {
                setPixel(e.target.value);
                setError({});
              }}
            />
          </Field>
          <Field label="Access token" hint="Events Manager › your Pixel › Settings › Conversions API › Generate access token.">
            <input
              className={inputClassName}
              type="password"
              value={token}
              autoComplete="new-password"
              placeholder={data.token.set ? `Saved, ends in ${data.token.hint}` : "Paste the whole token"}
              onChange={(e) => {
                setToken(e.target.value);
                setError({});
              }}
            />
          </Field>
        </div>
        {error.form && <p role="alert" className="text-sm text-red-500">{error.form}</p>}
        <Button type="submit" loading={isLoading} disabled={!dirty}>
          Save
        </Button>
      </form>

      {data.pixelId && (
        <div className="mt-6 grid gap-6 border-t border-app-border! pt-5 lg:grid-cols-2">
          <PixelInstall hid={hid} pixelId={data.pixelId} />
          {data.token.set && <PixelTest hid={hid} />}
        </div>
      )}
    </Card>
  );
};

export default PixelCard;
