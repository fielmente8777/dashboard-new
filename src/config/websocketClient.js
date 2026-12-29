import { getAccountToken, isViewerSession } from "../utils/session";

// A view-only login gets no live updates or notifications: no socket is opened.
class WebSocketClient {
  socket = null;
  reconnectInterval = 3000;
  shouldReconnect = true;

  constructor(url) {
    this.url = url;
  }

  // onOpen (optional) runs on every connect, reconnects included: the place
  // to (re)send subscriptions, since send() drops messages while closed.
  connect(onMessage, onOpen) {
    if (isViewerSession()) return;
    this.socket = new WebSocket(this.url);

    this.socket.onopen = () => {
      // gian sends live chats, leads and calls only to connections signed in for
      // their account. Sent on every connect, with the token as it is then.
      const token = getAccountToken();
      if (token) this.send({ event: "LIVE_SUBSCRIBE", data: { token } });
      onOpen?.();
    };

    this.socket.onmessage = (event) => {
      try {
        const parsed =
          typeof event.data === "string" ? JSON.parse(event.data) : event.data;

        onMessage(parsed);
      } catch (error) {
        console.error("Invalid WS JSON:", error);
      }
    };

    this.socket.onclose = () => {
      // console.log("WebSocket closed");
      if (this.shouldReconnect) {
        setTimeout(() => {
          // console.log("Reconnecting WebSocket...");
          this.connect(onMessage, onOpen);
        }, this.reconnectInterval);
      }
    };

    this.socket.onerror = (err) => {
      console.error("WebSocket error:", err);
    };
  }

  send(payload) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(payload));
    } else {
      console.warn("WebSocket not connected — cannot send");
    }
  }

  close() {
    this.shouldReconnect = false;
    if (this.socket) {
      this.socket.close();
    }
  }
}

export default WebSocketClient;
