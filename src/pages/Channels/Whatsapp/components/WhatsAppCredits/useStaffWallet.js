import { useCallback, useEffect, useState } from "react";
import { API_URLS } from "../../../../../config/env";
import { selectedHid } from "../../../../../redux/request";
import { isSwitchedAccount } from "../../../../../utils/session";
import { staffRequest } from "../../../../../utils/staffRequest";

export const staffWalletUrl = (ndid) =>
  `${API_URLS.app}/api/v1/admin/dashboard-switch/clients/${encodeURIComponent(ndid)}/whatsapp-wallet`;

// Meta's Billing & payments for the business: WhatsApp messages are billed there, to the payment
// method of the WhatsApp Business Account. Meta has no API to add money, so staff check it here.
export const META_BILLING_URL = "https://business.facebook.com/billing_hub/accounts";

export const roundRupees = (n) => Math.round(n * 100) / 100;

// exact rupees, never the dashboard's "Show prices in" currency: the wallet is in ₹
export const formatRupees = (n = 0) => {
  const value = Number(n) || 0;
  return `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
};

// The WhatsApp number of the property picked in the dashboard, as Eazotel staff switched into
// this client see it (needs "WhatsApp balance" in the admin console). `account` stays null for
// hotels and for staff without the permission: the call is made with the staff member's own sign-in.
export const useStaffWallet = () => {
  const [account, setAccount] = useState(null);
  const ndid = localStorage.getItem("ndid");
  const switched = isSwitchedAccount();

  const reload = useCallback(async () => {
    if (!switched || !ndid) return;
    try {
      const { data } = await staffRequest({ url: staffWalletUrl(ndid) });
      const accounts = data?.data?.accounts || [];
      setAccount(accounts.find((a) => a.hid === String(selectedHid())) || accounts[0] || null);
    } catch {
      // not staff with the permission, or gian-new can't be reached: show nothing
      setAccount(null);
    }
  }, [switched, ndid]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { account, ndid, reload };
};
