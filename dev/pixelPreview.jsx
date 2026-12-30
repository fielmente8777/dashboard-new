// Dev-only preview of Meta insights › Pixel and CRM (pages/Meta/components/pixel): the real screen
// with made-up answers instead of gian and Meta, so nothing is saved or sent anywhere.
//   ?theme=dark   ?new=1 (nothing set up)   ?problem=1 (Meta refuses the token)
// Never imported by the app.
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import "../src/index.css";
import "../src/App.css";
import { ConfirmProvider } from "../src/context/ConfirmContext";
import { ToastProvider } from "../src/context/ToastContext";
import PixelCrmTab from "../src/pages/Meta/components/pixel/PixelCrmTab";
import store from "../src/redux/Store.js";
import { applyColorMode } from "../src/redux/slice/themeSlice.js";

const params = new URLSearchParams(location.search);
applyColorMode(params.get("theme") === "dark" ? "dark" : "light");

const count = (event, channel, n, state = "sent") => ({ event, channel, state, count: n });
let doc = params.get("new")
  ? { pixelId: null, token: { set: false, hint: null }, crmOn: false, whatsappOn: false, whatsappConnected: true, problem: null, last30Days: [] }
  : {
      pixelId: "100000000000001", token: { set: true, hint: "7890" }, crmOn: true, whatsappOn: true, whatsappConnected: true,
      problem: params.get("problem") ? { channel: "crm", message: "The access token has expired." } : null,
      last30Days: [count("Lead received", "crm", 84), count("LeadSubmitted", "whatsapp", 41), count("Contacted", "crm", 63), count("Qualified", "crm", 22), count("QualifiedLead", "whatsapp", 14), count("Quotation sent", "crm", 17), count("Booked", "crm", 6), count("Purchase", "whatsapp", 5), count("Contacted", "crm", 2, "refused")],
    };
let website = { tracking: { pixel: "" } };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const realFetch = window.fetch.bind(window);
window.calls = [];
window.fetch = async (input, init) => {
  const request = new Request(input, init);
  const { pathname } = new URL(request.url);
  if (!/\/api\/v1\/(meta-signals|website\/profile)/.test(pathname)) return realFetch(input, init);
  await new Promise((r) => setTimeout(r, 200));
  const body = request.method === "GET" ? null : await request.json();
  if (body) window.calls.push([request.method, pathname, body]);
  if (pathname.endsWith("/website/profile")) {
    if (body) website = { tracking: { pixel: body.tracking.pixel } };
    return json({ success: true, data: website });
  }
  if (pathname.endsWith("/test")) return json({ success: true, result: { doc: { sent: true } } });
  if (body) {
    const { token, ...rest } = body;
    doc = { ...doc, ...rest, ...(rest.pixelId !== undefined && { token: { set: false, hint: null }, crmOn: false }), ...(token && { token: { set: true, hint: token.slice(-4) } }) };
  }
  return json({ success: true, result: { doc } });
};

createRoot(document.getElementById("root")).render(
  <Provider store={store}>
    <ToastProvider>
      <ConfirmProvider>
        <MemoryRouter>
          <div className="min-h-screen bg-app-bg p-4 text-app-text sm:p-6">
            <PixelCrmTab hid="demo-hid" />
          </div>
        </MemoryRouter>
      </ConfirmProvider>
    </ToastProvider>
  </Provider>,
);
