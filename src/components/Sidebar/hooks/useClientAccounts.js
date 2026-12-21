import axios from "axios";
import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import useDebounce from "../../../hooks/useDebounce";
import { baseApi } from "../../../redux/api/baseApi";
import { setHid } from "../../../redux/slice/UserSlice";
import { ROUTES } from "../../../routes/paths";
import { SWITCH_URL, refreshSignedInToken } from "../../../utils/appAuth";
import { getSignedInToken, openClientSession } from "../../../utils/session";

// gian-new: staff in the admin console team with "Open client accounts" (replaces nexon's
// /admin/get-all-clients and /admin/switch-account, which let anyone in)
const STAFF_DOMAINS = ["eazotel.com", "fielmente.com"];

// always as the person signed in, never the account switched into; their token lasts
// 15 minutes, so an expired one is renewed once
const staffRequest = async (config) => {
  const send = () =>
    axios({ ...config, headers: { Authorization: `Bearer ${getSignedInToken()}` } });
  try {
    return await send();
  } catch (error) {
    if (error.response?.status !== 401 || !(await refreshSignedInToken())) throw error;
    return send();
  }
};

/** What the sign-in token says, read only to skip hotel logins and to explain a refusal. */
const signedInClaims = () => {
  try {
    return JSON.parse(atob(getSignedInToken().split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return {};
  }
};

const signedInEmail = () => {
  const claims = signedInClaims();
  return String(claims.Email || claims.email || "").toLowerCase();
};

/** gian-new's client summary in the shape the switcher shows (hotels keyed by hid). */
const toClient = (item) => ({
  ...item,
  hotels: Object.fromEntries(
    (item.properties || []).map((p) => [p.hid, { ...p, local: p.name }]),
  ),
});

const SEARCH_FIELDS = ["hotelName", "hotelEmail", "hotelPhone", "domain", "ndid"];

const PROPERTY_FIELDS = ["local", "name", "city", "state", "country", "pinCode"];

/** Everything about one client that the search box can match, lowercased. */
export const clientSearchText = (client) => {
  const properties = Object.entries(client?.hotels || {}).flatMap(
    ([hid, hotel]) => [hid, ...PROPERTY_FIELDS.map((field) => hotel?.[field])],
  );
  const values = [...SEARCH_FIELDS.map((field) => client?.[field]), ...properties]
    .filter((value) => typeof value === "string" || typeof value === "number")
    .map(String);
  // phone numbers also match without spaces, dashes or the plus
  const phones = [client?.hotelPhone]
    .filter(Boolean)
    .map((phone) => String(phone).replace(/[^\d]/g, ""));
  return [...values, ...phones].join(" ").toLowerCase();
};

// Staff only: the list of client accounts and switching into one.
export const useClientAccounts = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const maybeStaff = STAFF_DOMAINS.includes(signedInEmail().split("@")[1]);

  // the account being shown: the staff member's own, or the client switched into
  const accountName = useSelector(
    (state) => state.userProfile.user?.Profile?.hotelName,
  );
  const [clients, setClients] = useState([]);
  // shown only once gian-new says this person may switch
  const [isOwner, setIsOwner] = useState(false);
  // why an Eazotel / Fielmente login sees no list: "signin" (a sign-in that proved no mailbox) | "failed"
  const [problem, setProblem] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [switchingTo, setSwitchingTo] = useState(null);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search.toLowerCase(), 300);

  useEffect(() => {
    if (!maybeStaff) return;
    let cancelled = false;

    // every client this person may open, 100 at a time
    (async () => {
      const all = [];
      let after;
      for (let page = 0; page < 20; page += 1) {
        const { data } = await staffRequest({
          url: SWITCH_URL,
          params: { limit: 100, ...(after ? { after } : {}) },
        });
        all.push(...(data?.data?.items || []).map(toClient));
        after = data?.data?.nextCursor;
        if (!after) break;
      }
      if (cancelled) return;
      // active clients first, then by name
      all.sort(
        (a, b) =>
          Number(b.active !== false) - Number(a.active !== false) ||
          (a.hotelName || "").localeCompare(b.hotelName || ""),
      );
      setClients(all);
      setProblem(null);
      setIsOwner(true);
    })().catch((error) => {
      if (cancelled) return;
      setIsOwner(false);
      // 403: only Google or an emailed code counts as staff (gian-new). Refused with one too means not
      // in the admin team, or no "Open client accounts": no switcher, nothing to explain.
      if (error.response?.status !== 403) setProblem("failed");
      else setProblem(signedInClaims().staff === false ? "signin" : null);
    });

    return () => {
      cancelled = true;
    };
  }, [maybeStaff, attempt]);

  // every word typed must appear somewhere: name, email, phone, website, ndid,
  // or any property's name and place ("radiance gmail" finds it too)
  const filteredClients = useMemo(() => {
    const words = debouncedSearch.trim().split(/\s+/).filter(Boolean);
    if (!words.length) return clients;

    return clients.filter((client) => {
      const haystack = clientSearchText(client);
      return words.every((word) => haystack.includes(word));
    });
  }, [clients, debouncedSearch]);

  const isCurrentClient = (client) =>
    Boolean(accountName) && client?.hotelName === accountName;

  // true once the dashboard has moved to the client's account
  const switchClient = async (client) => {
    if (switchingTo || isCurrentClient(client)) return false;
    setSwitchingTo(client?.hotelName ?? null);

    try {
      setSearch("");
      localStorage.removeItem("SheetId");
      localStorage.removeItem("SheetName");

      const { data } = await staffRequest({
        method: "post",
        url: `${SWITCH_URL}/${encodeURIComponent(client.ndid)}/open`,
        data: {},
      });
      const opened = data?.data;

      if (opened?.token) {
        // the staff member's own sign-in is kept beside it (see utils/session.js)
        openClientSession(opened.token, opened.ndid);
        const hid = opened.hid || Object.keys(client.hotels || {})[0];
        if (hid) dispatch(setHid(hid));
        // nothing cached from the previous account may show in this one;
        // the route loader then loads the client's profile, plan and website
        dispatch(baseApi.util.resetApiState());
        navigate(ROUTES.ROOT);
        return true;
      }
      return false;
    } catch {
      // the list stays as it is; they can try again
      return false;
    } finally {
      setSwitchingTo(null);
    }
  };

  return {
    isOwner,
    problem: maybeStaff ? problem : null,
    retry: () => {
      setProblem(null);
      setAttempt((n) => n + 1);
    },
    clients: filteredClients,
    isCurrentClient,
    switchingTo,
    search,
    setSearch,
    switchClient,
  };
};
