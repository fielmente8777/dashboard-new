import { CalendarDays, Headset, Mail, Phone, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import WebSocketClient from "../../config/websocketClient";
import { WEBSOCKET_EVENTS, WS_BASE_URL } from "../../data/constant";
import { useToast } from "../../context/ToastContext";
import { useTenant } from "../../hooks/useTenant";
import { useAcceptExecutiveRequestMutation } from "../../redux/api/eazbotExecutiveApi";
import { playNotificationSound } from "../Notifications/notificationAlert";
import Button from "../ui/Button";
import Dialog from "../ui/Dialog";
import Icon from "../ui/Icon";

// A visitor on the hotel's website pressed "Speak to our executive" in the
// chatbot. Every logged-in dashboard of the hotel rings for 15 s; the first
// Accept takes it and calls the visitor back. Nobody accepts -> gian closes it
// and the visitor reads "Our people might be busy".

// if the "closed" message is lost, the pop-up still goes away on its own
const LOCAL_TIMEOUT_MS = 20_000;
const RING_EVERY_MS = 3000;

const readableDate = (iso) => {
  const date = iso ? new Date(`${iso}T00:00:00`) : null;
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })
    : "";
};

// [ringing requests (oldest first), drop(requestId)]
const useExecutiveRequests = (ndid) => {
  const [requests, setRequests] = useState([]);

  const drop = useCallback(
    (requestId) => setRequests((prev) => prev.filter((r) => r.requestId !== requestId)),
    [],
  );

  useEffect(() => {
    if (!ndid) return;
    const client = new WebSocketClient(WS_BASE_URL);
    client.connect(({ event, data }) => {
      if (!data?.requestId || String(data.ndid) !== String(ndid)) return;
      if (event === WEBSOCKET_EVENTS.EAZBOT_EXECUTIVE_REQUEST) {
        setRequests((prev) =>
          prev.some((r) => r.requestId === data.requestId)
            ? prev
            : [...prev, { ...data, receivedAt: Date.now() }],
        );
      } else if (event === WEBSOCKET_EVENTS.EAZBOT_EXECUTIVE_CLOSED) {
        setRequests((prev) => prev.filter((r) => r.requestId !== data.requestId));
      }
    });
    return () => client.close();
  }, [ndid]);

  // the local fallback for a lost "closed" message
  useEffect(() => {
    if (requests.length === 0) return;
    const timer = setInterval(() => {
      const cutoff = Date.now() - LOCAL_TIMEOUT_MS;
      setRequests((prev) => {
        const next = prev.filter((r) => r.receivedAt > cutoff);
        return next.length === prev.length ? prev : next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [requests.length]);

  return [requests, drop];
};

const Detail = ({ icon, children }) => (
  <p className="flex items-center gap-2.5 text-sm text-app-text">
    <Icon icon={icon} size="sm" className="shrink-0 text-app-text-muted" />
    <span className="min-w-0 break-words">{children}</span>
  </p>
);

const VisitorDetails = ({ visitor = {}, showContact }) => {
  const dates = [readableDate(visitor.checkIn), readableDate(visitor.checkOut)].filter(Boolean);
  return (
    <div className="flex flex-col gap-2">
      {visitor.phone ? (
        <Detail icon={Phone}>
          {showContact ? (
            <a href={`tel:${visitor.phone.replace(/[^\d+]/g, "")}`} className="font-semibold text-primary dark:text-blue-400">
              {visitor.phone}
            </a>
          ) : (
            visitor.phone
          )}
        </Detail>
      ) : (
        <Detail icon={Phone}>No phone number given</Detail>
      )}
      {visitor.email && <Detail icon={Mail}>{visitor.email}</Detail>}
      {dates.length > 0 && <Detail icon={CalendarDays}>{dates.join(" → ")}</Detail>}
      {visitor.guests && <Detail icon={Users}>{visitor.guests} guests</Detail>}
    </div>
  );
};

const ExecutiveRequestPopup = () => {
  const { ndid } = useTenant();
  const { showToast } = useToast();
  const [requests, drop] = useExecutiveRequests(ndid);
  const [accept, { isLoading }] = useAcceptExecutiveRequestMutation();
  // the request this person accepted: shown until they close it, to call back
  const [accepted, setAccepted] = useState(null);
  const [now, setNow] = useState(Date.now());

  const ringing = accepted ? null : requests[0] ?? null;

  // ring again every few seconds while someone is waiting
  useEffect(() => {
    if (!ringing) return;
    playNotificationSound();
    const timer = setInterval(() => {
      playNotificationSound();
      setNow(Date.now());
    }, RING_EVERY_MS);
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(timer);
      clearInterval(tick);
    };
  }, [ringing?.requestId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleAccept = async () => {
    if (!ringing || isLoading) return;
    try {
      const result = await accept(ringing.requestId).unwrap();
      setAccepted({ ...ringing, visitor: result?.visitor || ringing.visitor });
      drop(ringing.requestId);
    } catch (error) {
      drop(ringing.requestId);
      showToast({
        message: error?.data?.message || "Could not take this chat. Please try again.",
        type: error?.status === 409 || error?.status === 410 ? "info" : "error",
      });
    }
  };

  const secondsLeft = ringing
    ? Math.max(0, Math.ceil((ringing.receivedAt + 15_000 - now) / 1000))
    : 0;
  const name = (accepted || ringing)?.visitor?.name || "A website visitor";

  const icon = (
    <span className="flex size-10 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
      <Icon icon={Headset} size="lg" className={ringing ? "animate-pulse" : ""} />
    </span>
  );

  if (accepted) {
    return (
      <Dialog
        open
        icon={icon}
        title={`Call ${name} back`}
        description="You took this chat. The visitor was told our executive will call them shortly."
        onClose={() => setAccepted(null)}
        footer={
          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => setAccepted(null)}>
              Done
            </Button>
          </div>
        }
      >
        <VisitorDetails visitor={accepted.visitor} showContact />
      </Dialog>
    );
  }

  return (
    <Dialog
      open={Boolean(ringing)}
      icon={icon}
      title={`${name} wants to speak to an executive`}
      description={`From your website chatbot. ${secondsLeft > 0 ? `${secondsLeft}s left to accept.` : "Waiting…"}`}
      onClose={() => ringing && drop(ringing.requestId)}
      footer={
        <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => ringing && drop(ringing.requestId)} disabled={isLoading}>
            Not now
          </Button>
          <Button onClick={handleAccept} loading={isLoading}>
            Accept
          </Button>
        </div>
      }
    >
      <VisitorDetails visitor={ringing?.visitor} />
      {requests.length > 1 && (
        <p className="mt-3 text-xs text-app-text-muted">{requests.length - 1} more waiting</p>
      )}
    </Dialog>
  );
};

export default ExecutiveRequestPopup;
