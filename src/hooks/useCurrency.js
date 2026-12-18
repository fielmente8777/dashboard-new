import { useEffect, useSyncExternalStore } from "react";
import { useSelector } from "react-redux";
import { currency } from "../utils/currency/CurrencyConverter.js";

// The currency prices are shown in. A component that shows money calls this so it
// re-renders when the hotel switches currency (or fresh rates arrive):
//
//   const { format } = useCurrency();
//   <span>{format(room.price)}</span>
export function useCurrency() {
  useSyncExternalStore(currency.subscribe, currency.getVersion, currency.getVersion);
  return {
    code: currency.code,
    info: currency.info(),
    setCode: (code) => currency.setCode(code),
    format: (amount, options) => currency.format(amount, options),
    convert: (amount, options) => currency.convert(amount, options),
    explain: (amount, options) => currency.explain(amount, options),
    isConverted: (from) => currency.isConverted(from),
    rateLine: (code) => currency.rateLine(code),
    // changes with the currency and with new rates: the layout keys the page on it, so
    // every price on the page (tables, charts, memoized columns) is drawn again
    viewKey: `${currency.code}:${currency.ratesAt}`,
  };
}

// Once, near the top of the app: the hotel's own currency (profile) until someone picks
// one here, and today's rates when a non-rupee currency is in use.
export function useCurrencyBootstrap() {
  const profileCurrency = useSelector((state) => state.userProfile?.user?.Profile?.currency);
  useEffect(() => {
    if (profileCurrency) currency.useDefault(profileCurrency);
  }, [profileCurrency]);
  useEffect(() => {
    if (currency.code !== "INR") currency.loadRates();
  }, []);
}
