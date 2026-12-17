import { CheckCircle2, ExternalLink, Play } from "lucide-react";
import { useState } from "react";
import { useSelector } from "react-redux";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import CodeBlock from "../../../components/ui/CodeBlock";
import Icon from "../../../components/ui/Icon";
import Notice from "../../../components/ui/Notice";
import { ErrorState } from "../../../components/ui/States";
import { API_URLS } from "../../../config/env";
import { getUserNdid, selectHid } from "../../../redux/slice/UserSlice";
import CopyUrl from "../../KnowledgeBase/components/CopyUrl";

// What a developer needs to show this hotel's content on their own website: the public, read-only
// gian-new API (no sign-in, no key; it only returns what the website shows anyway).
//   /api/v1/public/website-content   photos + FAQ + events + blogs + offers + policies + profile
//   /api/v1/public/property-photos    photos only
const SECTIONS = [
  ["photos", "Gallery by category, each room type's photos, booking engine banner"],
  ["faq", "Questions and answers"],
  ["events", "Title, text, photo, date, time, location, booking link"],
  ["blogs", "Title, text (HTML), cover photo, web address (slug), date"],
  ["offers", "Name, description, photo, valid till, inclusions, details"],
  ["policies", "Privacy, cancellation and terms (HTML)"],
  ["profile", "Contact details, logo, social links, review links, tracking codes"],
];

const countOf = (value) => (Array.isArray(value) ? `${value.length} item${value.length === 1 ? "" : "s"}` : "included");

const DeveloperApi = () => {
  const user = useSelector((state) => state.userProfile.user);
  const hid = useSelector(selectHid);
  const hotels = useSelector((state) => state.userProfile.user?.Profile?.hotels) ?? {};
  const ndid = getUserNdid(user);
  const [test, setTest] = useState(null); // { loading } | { data } | { error }

  const base = API_URLS.app;
  const query = `id=${encodeURIComponent(ndid ?? "")}&hid=${encodeURIComponent(hid ?? "")}`;
  const contentUrl = `${base}/api/v1/public/website-content?${query}`;
  const photosUrl = `${base}/api/v1/public/property-photos?${query}`;
  const properties = Object.entries(hotels);

  const tryIt = async () => {
    setTest({ loading: true });
    try {
      const res = await fetch(contentUrl);
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error?.message || `The API answered ${res.status}`);
      setTest({ data: body.data });
    } catch (error) {
      setTest({ error: error.message || "Could not reach the API" });
    }
  };

  if (!ndid || !hid) {
    return <ErrorState message="Pick a property first: the API needs the account and the property." />;
  }

  return (
    <div className="space-y-5">
      <Card
        title="Developer API"
        description="Show your website content (photos, FAQ, events, blog posts, offers, policies, contact details) on any website. Whatever you change in the dashboard appears here within a minute."
      >
        <Notice tone="info" title="Public and read-only">
          No login or key is needed: it only returns what your website already shows. It can't change anything.
        </Notice>
      </Card>

      <Card title="Your IDs" description="Every call needs the account ID and the property ID.">
        <div className="space-y-3 text-sm">
          <div>
            <p className="mb-1 text-xs font-medium text-app-text-muted">Account ID (id)</p>
            <CopyUrl url={ndid} />
          </div>
          <div>
            <p className="mb-1 text-xs font-medium text-app-text-muted">Property ID (hid)</p>
            {properties.length > 1 ? (
              <ul className="space-y-1.5">
                {properties.map(([id, h]) => (
                  <li key={id} className="flex items-center gap-3">
                    <span className={`w-48 shrink-0 truncate text-xs ${id === hid ? "font-semibold text-app-text" : "text-app-text-muted"}`}>
                      {h?.local || h?.name || id}
                      {id === hid ? " (selected)" : ""}
                    </span>
                    <CopyUrl url={id} className="flex-1" />
                  </li>
                ))}
              </ul>
            ) : (
              <CopyUrl url={hid} />
            )}
          </div>
        </div>
      </Card>

      <Card
        title="All website content"
        description="One call for everything. Links below are for the selected property."
        actions={
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" icon={ExternalLink} onClick={() => window.open(contentUrl, "_blank", "noopener")}>
              Open
            </Button>
            <Button size="sm" icon={Play} loading={test?.loading} onClick={tryIt}>
              Try it
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <CopyUrl url={contentUrl} />
          {test?.error && <ErrorState message={test.error} onRetry={tryIt} />}
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-xs text-app-text-muted">
                <th className="py-1.5 pr-3 font-medium">Field</th>
                <th className="py-1.5 pr-3 font-medium">What it holds</th>
                {test?.data && <th className="py-1.5 font-medium">Now</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-app-border">
              {SECTIONS.map(([key, what]) => (
                <tr key={key}>
                  <td className="py-2 pr-3 font-mono text-xs text-app-text">{key}</td>
                  <td className="py-2 pr-3 text-app-text-muted">{what}</td>
                  {test?.data && (
                    <td className="py-2 text-xs text-app-text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Icon icon={CheckCircle2} size="sm" className="text-green-600" /> {countOf(test.data[key])}
                      </span>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <CodeBlock
            title="JavaScript"
            code={`const res = await fetch("${contentUrl}");
const { data } = await res.json();
// data.photos.categories[0].images, data.faq, data.events, data.blogs,
// data.offers, data.policies.privacy, data.profile.footer.phone ...`}
          />
        </div>
      </Card>

      <Card title="Photos only" description="Gallery, room photos and the booking engine banner, when you only need pictures.">
        <CopyUrl url={photosUrl} />
      </Card>
    </div>
  );
};

export default DeveloperApi;
