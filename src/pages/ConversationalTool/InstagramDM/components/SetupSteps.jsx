const CallbackUrl = ({ path }) => (
  <code className="rounded bg-app-surface-secondary px-1">
    {"{BACKEND_URL}"}
    {path}
  </code>
);

const InstagramSteps = () => (
  <>
    <li>
      Meta App Dashboard → Webhooks → <b>Instagram</b>: callback URL{" "}
      <CallbackUrl path="/api/v1/instagram/webhook" />, subscribe to <b>messages</b>,{" "}
      <b>message_reactions</b>, <b>messaging_seen</b>.
    </li>
    <li>
      Reconnect Facebook here so the new <b>instagram_manage_messages</b>{" "}
      permission is granted (check <i>canMessage</i> below).
    </li>
    <li>Click "Subscribe Pages to DMs" (keeps your existing leadgen subscription).</li>
    <li>
      Instagram app → Settings → Messages → Connected tools →{" "}
      <b>Allow access to messages</b> must be on.
    </li>
  </>
);

const MessengerSteps = () => (
  <>
    <li>
      Meta App Dashboard → Webhooks → <b>Page</b>: callback URL <CallbackUrl path="/api/v1/webhook" />,
      subscribe to <b>messages</b>, <b>message_echoes</b>, <b>messaging_postbacks</b>,{" "}
      <b>message_reads</b>, <b>message_reactions</b>.
    </li>
    <li>
      Reconnect Facebook here so the <b>pages_messaging</b> permission is granted (check{" "}
      <i>canMessage</i> below).
    </li>
    <li>Click "Subscribe Pages to Messenger" (keeps your lead form and Instagram subscriptions).</li>
    <li>
      Facebook Page → Inbox → Automations: switch off instant replies and away messages. They count
      as a reply from your team, so the AI agent stays out of that chat.
    </li>
  </>
);

// What has to be right at Meta for messages to arrive, per inbox (the setup & debug window)
const SetupSteps = ({ channel }) => (
  <ol className="mb-4 list-decimal space-y-1 pl-5 text-sm text-app-text-muted">
    {channel === "messenger" ? <MessengerSteps /> : <InstagramSteps />}
  </ol>
);

export default SetupSteps;
