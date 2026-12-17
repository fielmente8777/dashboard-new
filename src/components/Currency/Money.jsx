import { useCurrency } from "../../hooks/useCurrency";

// A price, in the currency picked in the top bar. Hover shows the saved amount:
// "₹1,999 = 21,50 € (rate of 16 Dec)".
//
//   <Money value={room.price} />
//   <Money value={spend} from="USD" compact />
export default function Money({ value, from = "INR", className = "", ...options }) {
  const { format, explain } = useCurrency();
  const title = explain(value, { from }) || undefined;
  return (
    <span className={className} title={title}>
      {format(value, { from, ...options })}
    </span>
  );
}
