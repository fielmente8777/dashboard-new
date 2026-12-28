import { formatTime } from "../../pages/ConversationalTool/WhatsApp/chatUtils";

// What the guest tapped (an ad, a post) to start the conversation.
const AdCard = ({ ad }) => (
  <div className="mb-3 w-72 max-w-full space-y-2 rounded-2xl rounded-bl-md border border-app-border! bg-app-surface p-3 shadow-sm">
    {ad.mediaType === "image" && ad.imageUrl && (
      <img src={ad.imageUrl} alt="" className="w-full rounded-lg" />
    )}
    {ad.mediaType === "video" && ad.videoUrl && (
      <video
        src={ad.videoUrl}
        className="w-full rounded-lg"
        autoPlay
        muted
        loop
        playsInline
      />
    )}
    {ad.headline && (
      <p className="text-sm font-medium text-app-text">{ad.headline}</p>
    )}
    {ad.body && <p className="text-sm text-app-text-muted">{ad.body}</p>}
    <p className="flex items-center justify-between gap-2 text-[11px] text-app-text-muted">
      <span className="rounded bg-app-surface-secondary px-2 py-0.5 capitalize">
        Came from {ad.sourceType || "an ad"}
      </span>
      {ad.receivedAt && formatTime(ad.receivedAt)}
    </p>
  </div>
);

export default AdCard;
