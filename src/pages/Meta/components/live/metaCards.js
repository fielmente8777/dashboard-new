import { Banknote, MessageCircle, Target, Trophy, Users, Wallet } from "lucide-react";
import { compact, cost, count, enquiries, growth, money } from "./metaFormat";

const trendOf = (g) =>
  g == null ? {} : { growth: g, trend: g > 0 ? "up" : g < 0 ? "down" : "flat", caption: "vs period before" };

// The headline numbers of a snapshot (no ads in the dates: none). The home page shows the first four.
export const metaCards = (snapshot) => {
  const ads = snapshot.ads;
  const t = ads?.totals;
  const p = ads?.previousTotals;
  const currency = ads?.currency || "INR";
  const enq = t ? enquiries(t) : 0;
  const before = p ? enquiries(p) : 0;
  const won = snapshot.leads?.converted;

  return ads
    ? [
        { label: "Ad spend", icon: Wallet, value: money(t.spend, currency), ...trendOf(growth(t.spend, p?.spend)) },
        { label: "People reached", icon: Users, value: compact(t.reach), ...trendOf(growth(t.reach, p?.reach)) },
        { label: "Enquiries", icon: MessageCircle, value: count(enq), ...trendOf(p ? growth(enq, before) : null) },
        {
          label: "Cost per enquiry",
          icon: Target,
          value: enq ? cost(t.spend / enq, currency) : "—",
          lowerIsBetter: true,
          ...trendOf(enq && before ? growth(t.spend / enq, p.spend / before) : null),
        },
        {
          label: "Leads won",
          icon: Trophy,
          value: won == null ? "—" : count(won),
          caption: snapshot.leads ? `of ${count(snapshot.leads.total)} form leads` : "Mark leads as converted to see this",
        },
        {
          label: "Ad spend per booking",
          icon: Banknote,
          value: won ? cost(t.spend / won, currency) : "—",
          caption: won ? "Ad spend ÷ leads won" : "No lead marked converted yet",
        },
      ]
    : [];
};

