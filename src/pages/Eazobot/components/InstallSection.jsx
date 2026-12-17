import { useState } from "react";
import CodeBlock from "../../../components/ui/CodeBlock";
import { Field, Input } from "../../../components/ui/Field";
import { installScripts, TRACKING_FIELDS } from "../eazbotUtils";

const STEPS = [
  "Copy the code for your kind of website.",
  "Paste it just before the closing </body> tag (or in your root layout for Next.js).",
  "Publish your website. The chat button appears in the bottom-right corner.",
];

const InstallSection = ({ tenant }) => {
  // only for the code below; not saved anywhere
  const [tracking, setTracking] = useState({ ga4Id: "", adsConversion: "" });
  const scripts = installScripts(tenant, tracking);

  return (
    <div className="space-y-5">
      <ol className="space-y-2">
        {STEPS.map((step, index) => (
          <li key={index} className="flex gap-3 text-sm text-app-text">
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-white dark:bg-blue-600">
              {index + 1}
            </span>
            {step}
          </li>
        ))}
      </ol>

      <div className="space-y-3">
        <div>
          <p className="text-sm font-medium text-app-text">Lead conversion tracking (optional)</p>
          <p className="text-xs text-app-text-muted">
            Add this website's IDs to count each chatbot lead as a conversion. They are added to the code below only.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {TRACKING_FIELDS.map(({ key, label, placeholder, pattern }) => {
            const value = tracking[key];
            return (
              <Field
                key={key}
                label={label}
                error={value && !pattern.test(value) ? `Use the format ${placeholder}` : ""}
              >
                <Input
                  value={value}
                  placeholder={placeholder}
                  spellCheck={false}
                  onChange={(e) => setTracking((prev) => ({ ...prev, [key]: e.target.value.trim() }))}
                />
              </Field>
            );
          })}
        </div>
      </div>

      <CodeBlock title="Any website (HTML, WordPress, Wix…)" code={scripts.html} />
      <CodeBlock title="Next.js" code={scripts.nextjs} />
    </div>
  );
};

export default InstallSection;
