import { useEffect, useRef } from "react";

// "Undo" for WhatsApp campaigns: a new campaign waits a few minutes before the first message
// (gian campaignStartWait.ts). Undo can be pressed in the toast right after sending, on the
// campaign's row or on its page, so it is announced here and the campaigns page opens the
// "New WhatsApp campaign" pop-up again with what it held. When Undo is pressed on the details
// page, the campaigns page isn't mounted yet: it picks the pending one up when it mounts.
const EVENT = "eazotel:whatsapp-campaign-undone";
let pending = null;

export const announceUndone = (restore) => {
  pending = restore || {};
  window.dispatchEvent(new CustomEvent(EVENT));
};

// handler(restore): open the pop-up with it
export function useOnUndone(handler) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  }, [handler]);
  useEffect(() => {
    const take = () => {
      if (!pending) return;
      const restore = pending;
      pending = null;
      latest.current?.(restore);
    };
    take();
    window.addEventListener(EVENT, take);
    return () => window.removeEventListener(EVENT, take);
  }, []);
}

// "4:59"
export const countdown = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

// a typed number as gian wants it: digits with the country code. A 10-digit Indian mobile
// gets +91, "0" in front of one is dropped. null when it can't be a WhatsApp number.
export const toWhatsAppNumber = (value) => {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (/^0[6-9]\d{9}$/.test(digits)) digits = digits.slice(1);
  if (/^[6-9]\d{9}$/.test(digits)) digits = `91${digits}`;
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
};

// "+91 98765 43210" for an Indian number, else "+<digits>"
export const showNumber = (digits) =>
  /^91\d{10}$/.test(digits) ? `+91 ${digits.slice(2, 7)} ${digits.slice(7)}` : `+${digits}`;
