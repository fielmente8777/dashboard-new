import { ExternalLink } from "lucide-react";

// Meta's own words with its links made clickable ("… currency is not configured. Visit
// https://business.facebook.com/billing_hub/… to resolve this issue."). Only Meta's own sites
// become links; any other address stays plain text.
const URL = /(https:\/\/[^\s)]+)/g;
const META_SITE = /^https:\/\/([a-z0-9-]+\.)*(facebook|meta|whatsapp)\.com\//i;

const MetaText = ({ text, className = "" }) => {
  if (!text) return null;
  const parts = String(text).split(URL);
  return (
    <span className={className}>
      {parts.map((part, i) =>
        META_SITE.test(part) ? (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noreferrer"
            onClick={(event) => event.stopPropagation()}
            className="inline-flex items-center gap-0.5 font-medium text-blue-600 underline dark:text-blue-400"
          >
            Open the page in Meta <ExternalLink size={11} aria-hidden />
          </a>
        ) : (
          <span key={i}>{part.replace(/\s*Visit\s*$/i, " ")}</span>
        ),
      )}
    </span>
  );
};

export default MetaText;
