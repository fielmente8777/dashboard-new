import { AlertTriangle, Ban, CheckCheck, ExternalLink, Eye, Link2, MessageSquareReply, MousePointerClick, RotateCw, Send, Users } from "lucide-react";
import Button from "../../../../components/ui/Button";
import Card from "../../../../components/ui/Card";
import StatCard from "../../../../components/ui/StatCard";
import { RECIPIENT_STATUS, formatNumber, percent } from "../../broadcastUtils";
import { metaHelpLink, recipientFailure } from "../../recipientFailure";
import MetaText from "./MetaText";

// Where everyone is now, from WhatsApp's own reports (the owner's team, 2026-12-25): Sent =
// WhatsApp said sent (or delivered / read), Failed = WhatsApp reported it failed, Not sent = it
// never reached WhatsApp (the campaign stopped first, a wrong number). The parts of the bar add
// up to everyone: read + delivered + sent + waiting + failed + not sent = people. Before, "Sent"
// counted what our side handed to Meta, so 925 "sent" sat next to 1,174 "failed" (Corbett).
const numbersOf = (campaign, b) =>
  b
    ? {
        total: b.total,
        sent: b.waSent ?? b.everSent,
        delivered: b.everDelivered,
        read: b.everRead,
        failed: b.waFailed ?? b.failedAfterSend,
        notSent: b.notSent ?? b.failedBeforeSend,
        wrong: b.wrong || 0,
        waiting: (b.waiting || 0) + (b.noReport ?? b.sent ?? 0),
        replied: b.replied,
        tapped: b.tapped,
        clicked: b.clicked,
        segments: [
          { ...RECIPIENT_STATUS.read, value: b.read },
          { ...RECIPIENT_STATUS.delivered, label: "Delivered, not read", value: b.delivered },
          ...(b.sentOnly != null ? [{ ...RECIPIENT_STATUS.sent, label: "Sent, not delivered yet", value: b.sentOnly }] : []),
          { label: "Waiting for WhatsApp", value: (b.waiting || 0) + (b.noReport ?? b.sent ?? 0), color: "var(--chart-other)" },
          { ...RECIPIENT_STATUS.failed, label: "Failed (WhatsApp)", value: b.waFailed ?? b.failedAfterSend },
          { label: "Not sent", value: b.notSent ?? b.failedBeforeSend, color: "var(--chart-5)" },
          { label: "Wrong number", value: b.wrong || 0, color: "var(--chart-2)" },
        ],
      }
    : {
        total: campaign.totalRecipients || 0,
        sent: campaign.sentCount || 0,
        delivered: campaign.deliveredCount || 0,
        read: campaign.readCount || 0,
        failed: campaign.failedCount || 0,
        notSent: 0,
        wrong: 0,
        waiting: 0,
        replied: campaign.repliedCount || 0,
        tapped: campaign.tappedCount || 0,
        clicked: campaign.clickedCount || 0,
        segments: [
          { ...RECIPIENT_STATUS.read, value: campaign.readCount || 0 },
          { ...RECIPIENT_STATUS.delivered, label: "Delivered, not read", value: Math.max((campaign.deliveredCount || 0) - (campaign.readCount || 0), 0) },
          { ...RECIPIENT_STATUS.failed, value: campaign.failedCount || 0 },
        ],
      };

// the same numbers as one sentence anyone can read
const inWords = (n) =>
  [
    `Of ${formatNumber(n.total)} people, ${formatNumber(n.delivered)} got the message`,
    n.read ? ` (${formatNumber(n.read)} read it)` : "",
    n.failed ? `, WhatsApp could not deliver to ${formatNumber(n.failed)}` : "",
    n.notSent ? `, ${formatNumber(n.notSent)} were never sent` : "",
    n.wrong ? `, ${formatNumber(n.wrong)} had a wrong number` : "",
    n.waiting ? `, ${formatNumber(n.waiting)} are waiting for WhatsApp's report` : "",
    ".",
  ].join("");

// "11" with "19% of 59 delivered" underneath: the share is always said with what it is of
const share = (part, whole, of) => (whole > 0 ? `${percent(part, whole)}% of ${formatNumber(whole)} ${of}` : undefined);

// The headline numbers, why messages failed, and a bar showing where every message ended up.
const CampaignStats = ({ campaign, breakdown, onResendAll, resendingAll }) => {
  const n = numbersOf(campaign, breakdown);
  const tracked = Boolean(campaign.linkUrl);
  const failures = breakdown?.failures || [];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="People" value={formatNumber(n.total)} caption="In this campaign" icon={Users} />
        <StatCard label="Sent" value={formatNumber(n.sent)} caption={share(n.sent, n.total, "people") || "WhatsApp said sent"} icon={Send} />
        <StatCard label="Delivered" value={formatNumber(n.delivered)} caption={share(n.delivered, n.total, "people")} icon={CheckCheck} />
        <StatCard label="Read" value={formatNumber(n.read)} caption={share(n.read, n.delivered, "delivered")} icon={Eye} />
        <StatCard label="Failed" value={formatNumber(n.failed)} caption="WhatsApp could not deliver" icon={AlertTriangle} />
        <StatCard
          label="Not sent"
          value={formatNumber(n.notSent)}
          caption={n.wrong ? `Never reached WhatsApp · plus ${formatNumber(n.wrong)} wrong numbers` : "Never reached WhatsApp"}
          icon={Ban}
        />
      </div>
      {breakdown && (
        <p className="rounded-lg bg-app-surface-secondary px-3 py-2 text-sm text-app-text">
          {inWords(n)} <span className="text-app-text-muted">These numbers come from WhatsApp's own reports.</span>
        </p>
      )}

      {failures.length > 0 && (
        <Card
          title="Why people didn't get it"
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
              const row = { errorCode: group.code, error: group.reason, errorLink: group.link };
              const explained = recipientFailure(row);
              const metaLink = metaHelpLink(row);
              return (
                <li key={`${group.code}-${group.reason}`} className="flex gap-3 rounded-lg border border-app-border! p-3">
                  <span className="w-6 shrink-0 text-right font-semibold tabular-nums text-app-text-muted">{index + 1}.</span>
                  <span className="w-16 shrink-0 font-semibold tabular-nums text-red-600 dark:text-red-400">{formatNumber(group.count)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-app-text">{explained.reason}</span>
                    <span className="block text-xs text-app-text-muted">
                      {/^\d+$/.test(String(group.code || "")) ? `Meta said: "${group.reason}" (code ${group.code})` : `Reason saved: "${group.reason}"`}
                      {group.beforeSend === group.count
                        ? " · none of these went out"
                        : group.beforeSend > 0
                          ? ` · ${formatNumber(group.beforeSend)} of these never went out`
                          : " · sent, then failed by Meta"}
                    </span>
                    {/* Meta's own words for this group, with its link ("currency is not configured. Visit …") */}
                    {group.details && (
                      <span className="block text-xs text-app-text-muted">
                        Meta's details: <MetaText text={group.details} />
                      </span>
                    )}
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
