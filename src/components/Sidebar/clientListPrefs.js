import { useEffect, useState } from "react";

/**
 * Which client lists the sidebar's account switcher shows (Active / Inactive / Test / All),
 * chosen per staff login in Settings > Client list. Kept in this browser only (no server
 * change): each browser that signs in to the same login starts from that login's default.
 *
 * Defaults: every list, except the logins in ACTIVE_ONLY_BY_DEFAULT, which start with Active
 * only (owner's choice, 2026-12-24, for the shared sachin@fielmente.com login).
 */
export class ClientListPrefs {
  static LISTS = [
    { value: "active", label: "Active", hint: "Services running" },
    { value: "inactive", label: "Inactive", hint: "Paused or subscription ended" },
    { value: "test", label: "Test", hint: "The Eazotel team's own test dashboards" },
    { value: "all", label: "All", hint: "Every client in one list, active and inactive" },
  ];

  static ACTIVE_ONLY_BY_DEFAULT = ["sachin@fielmente.com"];

  static EVENT = "eazotel:client-list-prefs";

  static #key(email) {
    return `eazotel_client_lists:${String(email || "").toLowerCase()}`;
  }

  static defaultsFor(email) {
    return ClientListPrefs.ACTIVE_ONLY_BY_DEFAULT.includes(String(email || "").toLowerCase())
      ? ["active"]
      : ClientListPrefs.LISTS.map((list) => list.value);
  }

  /** The lists this login shows, in the switcher's order; never empty. */
  static load(email) {
    const known = ClientListPrefs.LISTS.map((list) => list.value);
    try {
      const saved = JSON.parse(localStorage.getItem(ClientListPrefs.#key(email)));
      const lists = Array.isArray(saved) ? known.filter((value) => saved.includes(value)) : [];
      if (lists.length) return lists;
    } catch {
      // unreadable: fall back to the default
    }
    return ClientListPrefs.defaultsFor(email);
  }

  static save(email, lists) {
    if (!lists.length) return;
    localStorage.setItem(ClientListPrefs.#key(email), JSON.stringify(lists));
    window.dispatchEvent(new Event(ClientListPrefs.EVENT));
  }

  static reset(email) {
    localStorage.removeItem(ClientListPrefs.#key(email));
    window.dispatchEvent(new Event(ClientListPrefs.EVENT));
  }
}

/** The saved lists for one login, kept in step with Settings (this tab and others). */
export const useClientListPrefs = (email) => {
  const [lists, setLists] = useState(() => ClientListPrefs.load(email));

  useEffect(() => {
    const refresh = () => setLists(ClientListPrefs.load(email));
    refresh();
    window.addEventListener(ClientListPrefs.EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(ClientListPrefs.EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [email]);

  return lists;
};
