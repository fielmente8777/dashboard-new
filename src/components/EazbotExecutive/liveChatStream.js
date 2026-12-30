import { API_URLS } from "../../config/env";
import { refreshAccessToken } from "../../utils/appAuth";
import { getToken, isViewerSession } from "../../utils/session";
import { splitEvents } from "./streamEvents";

const URL = `${API_URLS.app}/api/v1/live-chat/stream`;
const RETRY_MS = 3000;
const MAX_RETRY_MS = 60_000;
// gian-new pings every 25 s: silent for longer means the connection is dead
const SILENT_MS = 60_000;

// gian-new's live chat updates (server-sent events). Read with fetch, because the
// browser's EventSource can't send the login. Connects again by itself, also when
// gian-new ends the stream after 10 minutes. Returns a function that stops it.
//   onEvent(name, { hid, requestId })   onOpen(): every (re)connect
export const openLiveChatStream = ({ onEvent, onOpen }) => {
  // a view-only login gets no live updates
  if (isViewerSession()) return () => {};
  let stopped = false;
  let controller = null;
  let retryTimer = 0;
  let failures = 0;

  const read = async () => {
    controller = new AbortController();
    let silence = 0;
    const heard = () => {
      clearTimeout(silence);
      silence = setTimeout(() => controller.abort(), SILENT_MS);
    };
    try {
      heard();
      const res = await fetch(URL, {
        headers: { Authorization: `Bearer ${getToken()}` },
        signal: controller.signal,
      });
      if (res.status === 401) await refreshAccessToken();
      if (!res.ok || !res.body) throw new Error(`live chat stream answered ${res.status}`);
      failures = 0;
      onOpen();
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) return;
        heard();
        const { events, rest } = splitEvents(buffer + value);
        buffer = rest;
        if (!stopped) events.forEach(({ name, data }) => onEvent(name, data));
      }
    } finally {
      clearTimeout(silence);
    }
  };

  const connect = async () => {
    try {
      await read();
    } catch {
      // offline, signed out or gian-new restarting: tried again below
      failures += 1;
    }
    if (stopped) return;
    // slower after each failure, and spread out so dashboards don't all return at once
    const wait = Math.min(RETRY_MS * 2 ** Math.max(0, failures - 1), MAX_RETRY_MS);
    retryTimer = setTimeout(connect, wait * (0.5 + Math.random() / 2));
  };
  connect();

  return () => {
    stopped = true;
    clearTimeout(retryTimer);
    controller?.abort();
  };
};
