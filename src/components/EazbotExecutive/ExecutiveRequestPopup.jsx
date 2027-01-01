import { CalendarDays, Headset, Mail, Phone, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useToast } from "../../context/ToastContext";
import { useTenant } from "../../hooks/useTenant";
import { getApiErrorMessage } from "../../redux/api/baseApi";
import { useAcceptExecutiveRequestMutation } from "../../redux/api/eazbotExecutiveApi";
import { playNotificationSound } from "../Notifications/notificationAlert";
import Button from "../ui/Button";
import Dialog from "../ui/Dialog";
import Icon from "../ui/Icon";
import ExecutiveChatPanel from "./ExecutiveChatPanel";
import { useExecutiveDesk } from "./useExecutiveDesk";
import { readableDate } from "./visitorDates";

// A visitor on the hotel's website pressed "Speak to our executive" in the
// chatbot. Every logged-in dashboard open on that hotel rings for 15 s; the first
// Accept takes it and a live chat opens here (ExecutiveChatPanel). Nobody
// accepts -> gian-new closes it and the visitor reads "Our people might be busy".

const RING_EVERY_MS = 3000;

const Detail = ({ icon, children }) => (
  <p className="flex items-center gap-2.5 text-sm text-app-text">
    <Icon icon={icon} size="sm" className="shrink-0 text-app-text-muted" />
    <span className="min-w-0 break-words">{children}</span>
  </p>
);

const VisitorDetails = ({ visitor = {} }) => {
  const dates = [readableDate(visitor.checkIn), readableDate(visitor.checkOut)].filter(Boolean);
  return (
    <div className="flex flex-col gap-2">
      <Detail icon={Phone}>{visitor.phone || "No phone number given"}</Detail>
      {visitor.email && <Detail icon={Mail}>{visitor.email}</Detail>}
      {dates.length > 0 && <Detail icon={CalendarDays}>{dates.join(" → ")}</Detail>}
      {visitor.guests && <Detail icon={Users}>{visitor.guests} guests</Detail>}
    </div>
  );
};

// visible: false while the page shows something else over an inline panel (History)
const ExecutiveRequestPopup = ({ inline = false, visible = true, onAccepted }) => {
  const { ndid, hid } = useTenant();
  const { showToast } = useToast();
  const { requests: accountRequests, dropRequest: drop, chats, loadChats, putChat, dropChat, refresh } =
    useExecutiveDesk(ndid);
  // an account can have several hotels: only the one open here rings
  const requests = accountRequests.filter((r) => String(r.hid) === hid);
  const [accept, { isLoading }] = useAcceptExecutiveRequestMutation();
  // the chat just accepted: the panel opens on it
  const [openRequest, setOpenRequest] = useState(null);
  const [now, setNow] = useState(Date.now());

  const ringing = requests[0] ?? null;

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
      const chat = await accept(ringing.requestId).unwrap();
      if (chat) {
        putChat(chat);
        setOpenRequest({ requestId: chat.requestId });
        onAccepted?.();
      }
      drop(ringing.requestId);
    } catch (error) {
      drop(ringing.requestId);
      // the answer may be lost although the chat is ours: show it if so
      if (error?.status !== 409 && error?.status !== 410) loadChats();
      showToast({
        message: getApiErrorMessage(error, "Could not take this chat. Please try again."),
        type: error?.status === 409 || error?.status === 410 ? "info" : "error",
      });
    }
  };

  const secondsLeft = ringing
    ? Math.max(0, Math.ceil((ringing.endsAt - now) / 1000))
    : 0;
  const name = ringing?.visitor?.name || "A website visitor";

  const icon = (
    <span className="flex size-10 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
      <Icon icon={Headset} size="lg" className={ringing ? "animate-pulse" : ""} />
    </span>
  );

  return (
    <>
      <ExecutiveChatPanel
        chats={chats}
        openRequest={openRequest}
        putChat={putChat}
        dropChat={dropChat}
        refresh={refresh}
        inline={inline}
        visible={visible}
      />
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
    </>
  );
};

export default ExecutiveRequestPopup;
