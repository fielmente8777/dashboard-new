// What the Pixel tab reads and shows. No React here (node --test runs it).

// a Pixel ID typed alone, or inside the snippet Meta gives; "" when there is none
export const pixelIdFrom = (input) => {
  const text = String(input ?? "").trim();
  if (/^\d{10,20}$/.test(text)) return text;
  return /fbq\(\s*['"]init['"]\s*,\s*['"](\d{10,20})['"]/.exec(text)?.[1] ?? "";
};

// the code for a website Eazotel did not build. The ID is digits only, so nothing typed can
// become part of the script.
export const pixelSnippet = (pixelId) => {
  const id = pixelIdFrom(pixelId);
  if (!id) return "";
  return `<!-- Meta Pixel -->
<script>
!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
document,'script','https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '${id}');
fbq('track', 'PageView');
</script>`;
};

// Meta's names -> what a hotel calls them, in the order a lead moves
const STEPS = [
  { label: "Enquiries", events: ["Lead received", "LeadSubmitted"] },
  { label: "Contacted", events: ["Contacted"] },
  { label: "Qualified", events: ["Qualified", "QualifiedLead"] },
  { label: "Quotations sent", events: ["Quotation sent"] },
  { label: "Bookings", events: ["Booked", "Purchase"] },
];

// last30Days from gian -> [{ label, sent, notSent }]
export const stepCounts = (rows = []) =>
  STEPS.map(({ label, events }) => {
    const mine = rows.filter((r) => events.includes(r.event));
    const sum = (list) => list.reduce((n, r) => n + r.count, 0);
    return { label, sent: sum(mine.filter((r) => r.state === "sent")), notSent: sum(mine.filter((r) => r.state !== "sent" && r.state !== "sending")) };
  });
