// Dev-only preview of Meta insights › Ads › "WhatsApp ads" (pages/Meta/components/ads): the real
// card and form with made-up answers instead of gian and Meta, so nothing is created anywhere.
//   ?theme=dark   ?empty=1 (no ads yet)   ?setup=1 (nothing connected)   ?refuse=1 (Meta says no)
// Never imported by the app.
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import "../src/index.css";
import "../src/App.css";
import { ConfirmProvider } from "../src/context/ConfirmContext";
import { ToastProvider } from "../src/context/ToastContext";
import WhatsAppAdsCard from "../src/pages/Meta/components/ads/WhatsAppAdsCard";
import store from "../src/redux/Store.js";
import { applyColorMode } from "../src/redux/slice/themeSlice.js";

const params = new URLSearchParams(location.search);
applyColorMode(params.get("theme") === "dark" ? "dark" : "light");

const DAY = 86_400_000;
const place = (key, type, name, country = "IN") => ({ key, type, name, country });
const PLACES = [
  place("1", "city", "New Delhi, Delhi, India"),
  place("2", "city", "Dehradun, Uttarakhand, India"),
  place("3", "region", "Delhi, India"),
  place("IN", "country", "India"),
];
const row = (id, name, status, on, more = {}) => ({
  id, name, status, on, dailyBudget: 500, currency: "INR", days: 7, endsAt: null, reason: null,
  phone: "+91 90000 00000", places: ["New Delhi, Delhi, India"], link: "https://adsmanager.facebook.com/", ...more,
});
let ads = params.get("empty")
  ? []
  : [
      row("a", "Weekend stay, January", "Active", true, { endsAt: new Date(Date.now() + 5 * DAY).toISOString() }),
      row("b", "Wedding lawns", "Rejected", false, { reason: "The picture shows before and after images.", days: null }),
      row("c", "Long weekend offer", "Paused", false, { places: PLACES.slice(0, 2).map((p) => p.name) }),
    ];
const setup = params.get("setup");
const options = {
  page: { id: "1", name: "Demo Hill Resort" },
  accounts: setup ? [] : [{ id: "act_1", name: "Demo Hill Resort Ads", currency: "INR", usable: true, minDailyBudget: 89, reason: null }],
  numbers: setup ? [] : [{ id: "5", display: "+91 90000 00000", name: "Demo Hill Resort" }],
  problem: setup ? "No ad account has advertised this property's Facebook page yet. Run the first ad from Ads Manager, then make the next ones here." : null,
};

const answer = async (request) => {
  const url = new URL(request.url);
  const path = url.pathname.split("/api/v1/meta-ads")[1];
  if (path === "/access") return { doc: { on: true, canManage: true } };
  if (path === "/options") return { doc: options };
  if (path === "/places") return { docs: PLACES.filter((p) => p.name.toLowerCase().includes(url.searchParams.get("q").toLowerCase())) };
  if (request.method === "GET") return { docs: ads };
  if (path === "/whatsapp-ads") {
    if (params.get("refuse")) return { message: "Meta said: This ad account has no payment method. Nothing was created." };
    const form = await request.formData();
    const ad = JSON.parse(form.get("ad"));
    window.sentAd = { ...ad, hid: form.get("hid"), pictureBytes: form.get("picture").size };
    ads = [row(`n${ads.length}`, ad.name, "Paused", false, { dailyBudget: ad.dailyBudget, days: ad.days, places: ad.places.map((p) => p.name) }), ...ads];
    return { doc: ads[0] };
  }
  const { on } = await request.json();
  const id = path.split("/")[2];
  ads = ads.map((a) => (a.id === id ? { ...a, on, status: on ? "In review" : "Paused", endsAt: on && a.days ? new Date(Date.now() + a.days * DAY).toISOString() : a.endsAt } : a));
  return { doc: { on } };
};
const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const request = new Request(input, init);
  if (!request.url.includes("/api/v1/meta-ads")) return realFetch(input, init);
  await new Promise((r) => setTimeout(r, 300));
  const result = await answer(request);
  return new Response(JSON.stringify(result.message ? { success: false, message: result.message } : { success: true, result }), {
    status: result.message ? 400 : 200,
    headers: { "Content-Type": "application/json" },
  });
};

createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <ToastProvider>
      <ConfirmProvider>
        <MemoryRouter>
          <div className="min-h-screen bg-app-bg p-4 text-app-text sm:p-6">
            <WhatsAppAdsCard hid="demo-hid" />
          </div>
        </MemoryRouter>
      </ConfirmProvider>
    </ToastProvider>
  </Provider>,
);
