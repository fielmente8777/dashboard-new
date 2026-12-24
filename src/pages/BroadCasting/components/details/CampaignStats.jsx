import { AlertTriangle, CheckCheck, ExternalLink, Eye, Link2, MessageSquareReply, MousePointerClick, RotateCw, Send, Users } from "lucide-react";
import Button from "../../../../components/ui/Button";
import Card from "../../../../components/ui/Card";
import StatCard from "../../../../components/ui/StatCard";
import { RECIPIENT_STATUS, formatNumber, percent } from "../../broadcastUtils";
import { metaHelpLink, recipientFailure } from "../../recipientFailure";

// Where everyone is now. With gian's `breakdown` (counted from the people themselves) the parts
// always add up to the audience. The campaign's counters can't be split like that: a message
// Meta fails after sending is in both "sent" and "failed", which made "Not sent yet" show 311
// people who had in fact failed (Corbett The Grand, 2026-12-23).
const numbersOf = (campaign, b) =>
  b
    ? {
        total: b.total,
        sent: b.everSent,
        delivered: b.everDelivered,
        read: b.everRead,
        failed: b.failed,
        replied: b.replied,
        tapped: b.tapped,
        clicked: b.clicked,
        segments: [
          { ...RECIPIENT_STATUS.read, value: b.read },
          { ...RECIPIENT_STATUS.delivered, label: "Delivered, not read", value: b.delivered },
          { ...RECIPIENT_STATUS.sent, label: "Sent, no report yet", value: b.sent },
          { ...RECIPIENT_STATUS.failed, label: "Failed after sending", value: b.failedAfterSend },
          { label: "Not sent (refused before sending)", value: b.failedBeforeSend, color: "var(--chart-5)" },
          { label: "Waiting to send", value: b.waiting, color: "var(--chart-other)" },
        ],
      }
    : {
        total: campaign.totalRecipients || 0,
        sent: campaign.sentCount || 0,
        delivered: campaign.deliveredCount || 0,
        read: campaign.readCount || 0,
        failed: campaign.failedCount || 0,
        replied: campaign.repliedCount || 0,
        tapped: campaign.tappedCount || 0,
        clicked: campaign.clickedCount || 0,
        segments: [
          { ...RECIPIENT_STATUS.read, value: campaign.readCount || 0 },
          { ...RECIPIENT_STATUS.delivered, label: "Delivered, not read", value: Math.max((campaign.deliveredCount || 0) - (campaign.readCount || 0), 0) },
          { ...RECIPIENT_STATUS.failed, value: campaign.failedCount || 0 },
        ],
      };

// "11" with "19% of 59 delivered" underneath: the share is always said with what it is of
const share = (part, whole, of) => (whole > 0 ? `${percent(part, whole)}% of ${formatNumber(whole)} ${of}` : undefined);

// The headline numbers, why messages failed, and a bar showing where every message ended up.
const CampaignStats = ({ campaign, breakdown, onResendAll, resendingAll }) => {
  const n = numbersOf(campaign, breakdown);
  const tracked = Boolean(campaign.linkUrl);
  const failures = breakdown?.failures || [];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <StatCard label="Audience" value={formatNumber(n.total)} icon={Users} />
        <StatCard label="Sent" value={formatNumber(n.sent)} caption={share(n.sent, n.total, "people")} icon={Send} />
        <StatCard label="Delivered" value={formatNumber(n.delivered)} caption={share(n.delivered, n.sent, "sent")} icon={CheckCheck} />
        <StatCard label="Read" value={formatNumber(n.read)} caption={share(n.read, n.delivered, "delivered")} icon={Eye} />
        <StatCard label="Failed" value={formatNumber(n.failed)} caption={share(n.failed, n.total, "people")} icon={AlertTriangle} />
      </div>

      {failures.length > 0 && (
        <Card
          title="Why messages failed"
          description="Grouped by Meta's reason. Open Meta's link to see exactly what it means."
          actions={
            onResendAll && breakdown.resendable > 0 ? (
              <Button size="sm" icon={RotateCw} loading={resendingAll} onClick={onResendAll}>
                Resend all that can be fixed ({formatNumber(breakdown.resendable)})
              </Button>
            ) : null
          }
        >
          <ol className="space-y-2 text-sm">
            {failures.map((group, index) => {
              const row = { errorCode: group.code, error: group.reason };
              const explained = recipientFailure(row);
              const metaLink = metaHelpLink(row);
              return (
                <li key={`${group.code}-${group.reason}`} className="flex gap-3 rounded-lg border border-app-border! p-3">
                  <span className="w-6 shrink-0 text-right font-semibold tabular-nums text-app-text-muted">{index + 1}.</span>
                  <span className="w-16 shrink-0 font-semibold tabular-nums text-red-600 dark:text-red-400">{formatNumber(group.count)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-app-text">{explained.reason}</span>
                    <span className="block text-xs text-app-text-muted">
                      Meta said: "{group.reason}"{group.code ? ` (code ${group.code})` : ""}
                      {group.beforeSend === group.count
                        ? " · none of these went out"
                        : group.beforeSend > 0
                          ? ` · ${formatNumber(group.beforeSend)} of these never went out`
                          : " · sent, then failed by Meta"}
                    </span>
                    {explained.next && <span className="block text-xs text-blue-600 dark:text-blue-400">{explained.next}</span>}
                    <span className="mt-1 flex flex-wrap gap-3 text-xs">
                      {explained.link && (
                        <a href={explained.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-blue-600 underline dark:text-blue-400">
                          {explained.linkLabel || "Open"} <ExternalLink size={12} aria-hidden />
                        </a>
                      )}
                      {metaLink && (
                        <a href={metaLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-blue-600 underline dark:text-blue-400">
                          Meta's explanation of this error <ExternalLink size={12} aria-hidden />
                        </a>
                      )}
                      {explained.final && <span className="text-app-text-faint">Not sent again: sending again can't fix this.</span>}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        </Card>
      )}

      {/* what people did after reading it: each person counted once */}
      <Card
        title="Responses"
        description="Each person is counted once. Replies are matched for 72 hours after the message."
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard label="Replied" value={formatNumber(n.replied)} caption={share(n.replied, n.delivered, "delivered")} icon={MessageSquareReply} />
          <StatCard label="Tapped a quick reply" value={formatNumber(n.tapped)} caption={share(n.tapped, n.delivered, "delivered")} icon={MousePointerClick} />
          <StatCard
            label="Opened the link"
            value={tracked ? formatNumber(n.clicked) : "Not tracked"}
            caption={tracked ? share(n.clicked, n.delivered, "delivered") : undefined}
            icon={Link2}
          />
        </div>
        {tracked ? (
          <p className="mt-3 truncate text-xs text-app-text-muted" title={campaign.linkUrl}>
            The button opened {campaign.linkUrl}
          </p>
        ) : (
          <p className="mt-3 text-xs text-app-text-muted">
            To see who opens your link, give the template a "Website, tracked" button (WhatsApp settings → Templates).
          </p>
        )}
      </Card>

      <Card title="Delivery" description={`${formatNumber(n.total)} people · every part below adds up to this`}>
        <div className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-app-surface-secondary">
          {n.segments.map(
            (segment) =>
              segment.value > 0 && (
                <div
                  key={segment.label}
                  title={`${segment.label}: ${formatNumber(segment.value)}`}
                  className="anim-grow-x h-full"
                  style={{ width: `${(segment.value / (n.total || 1)) * 100}%`, backgroundColor: segment.color }}
                />
              ),
          )}
        </div>

        <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs">
          {n.segments.map((segment) => (
            <li key={segment.label} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: segment.color }} />
              <span className="text-app-text-muted">{segment.label}</span>
              <span className="font-medium tabular-nums text-app-text">{formatNumber(segment.value)}</span>
              <span className="tabular-nums text-app-text-faint">({percent(segment.value, n.total)}%)</span>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
};

export default CampaignStats;
