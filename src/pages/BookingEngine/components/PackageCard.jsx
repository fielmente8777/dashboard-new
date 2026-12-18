import { CalendarX2 } from "lucide-react";
import Badge from "../../../components/ui/Badge";
import Icon from "../../../components/ui/Icon";
import MediaCard from "../../../components/ui/MediaCard";
import { formatMoney } from "../../../utils/currency/CurrencyConverter.js";
import { packageStatus, PACKAGE_STATUSES } from "../constants";

// One package. An expired one gets a red "Expired" mark on its picture and its dimmed dates,
// so it is clear guests no longer see it. onEdit / onDelete add the pencil and bin buttons.
const PackageCard = ({
  title,
  images,
  description,
  price,
  start,
  end,
  onEdit,
  onDelete,
}) => {
  const statusKey = packageStatus(start, end);
  const status = PACKAGE_STATUSES[statusKey];
  const expired = statusKey === "expired";

  return (
    <MediaCard
      images={images || []}
      title={title}
      onEdit={onEdit}
      onDelete={onDelete}
      badge={
        expired ? (
          <span className="-mx-2.5 -my-0.5 flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5">
            <Icon icon={CalendarX2} size="xs" />
            Expired
          </span>
        ) : null
      }
    >
      <div>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>
      {description && <p className="line-clamp-3">{description}</p>}
      {(start || end) && (
        <p
          className={`flex items-center gap-1 text-xs ${expired ? "text-red-500" : ""}`}
          title={expired ? `Ended on ${end}` : undefined}
        >
          {expired && <Icon icon={CalendarX2} size="xs" />}
          {start} → {end}
        </p>
      )}
      <p className="mt-auto pt-2 text-base font-semibold text-app-text">
        {formatMoney(Number(price || 0))}
      </p>
    </MediaCard>
  );
};

export default PackageCard;
