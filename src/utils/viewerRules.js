// Pure rules for view-only logins (no imports, so `node --test` can run them).
// npm run test:viewer

// A short view-only Login ID: two words joined by one dot, letters, digits and
// hyphens, no "@" (e.g. spectra.northwellness). The sign-in page sends these
// straight to gian-new instead of the email sign-in.
export const VIEWER_LOGIN_ID = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;

// A Login ID can also be an email (2026-12-02, Spectra: ashoo.bhatnaggar@spectrahospitality.com).
// Same rule as gian-new's LOGIN_EMAIL_PATTERN. Such an ID is never an Eazotel account (gian-new
// refuses one that is), so the sign-in page tries the normal sign-in first and then the
// view-only one (see shouldTryViewerAfter).
export const VIEWER_LOGIN_EMAIL =
  /^[a-z0-9_%+'-]+(?:\.[a-z0-9_%+'-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;
export const VIEWER_LOGIN_ID_MAX = 100;

export const isViewerLoginId = (value) => {
  const text = String(value ?? "").trim();
  return !text.includes("@") && VIEWER_LOGIN_ID.test(text);
};

// null when it can be a view-only Login ID (short ID or email), else what is wrong.
export const viewerLoginIdProblem = (value) => {
  const text = String(value ?? "").trim();
  if (!text) return "Type a login ID";
  if (text.length < 5 || text.length > VIEWER_LOGIN_ID_MAX) return `5 to ${VIEWER_LOGIN_ID_MAX} characters`;
  if (text.includes("@")) return VIEWER_LOGIN_EMAIL.test(text) ? null : "Not a valid email address";
  return VIEWER_LOGIN_ID.test(text) ? null : "Use an email, or two words joined by a dot (spectra.hotel)";
};

// The name gian-new gives a login made without one:
// "ashoo.bhatnaggar@spectrahospitality.com" -> "Ashoo Bhatnaggar", "spectra.hotel" -> "Spectra".
export const viewerNameFor = (loginId) => {
  const text = String(loginId ?? "").trim().toLowerCase();
  const head = text.includes("@") ? text.split("@")[0] : text.split(".")[0];
  const name = head
    .split(/[._+%'-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ")
    .slice(0, 60)
    .trim();
  return name.length >= 2 ? name : text.slice(0, 60);
};

// After the normal email sign-in failed: is it worth trying the same email as a view-only
// login? Only for a real email (a short ID went to gian-new already).
export const shouldTryViewerAfter = (value) => {
  const text = String(value ?? "").trim();
  return text.includes("@") && VIEWER_LOGIN_EMAIL.test(text);
};

// Lines pasted into "Add several": one login per line; cells split by tab, comma or semicolon.
// The cell that looks like a Login ID (an email or name.hotel) is the ID; of the others the first
// is the name and the second the password. A line of only emails split by spaces is one row each.
export const parseViewerRows = (text) =>
  String(text ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .flatMap((line) => {
      const words = line.split(/[\s,;]+/).filter(Boolean);
      if (words.length > 1 && words.every((w) => w.includes("@"))) return words.map((w) => [w]);
      return [line.split(/\t|,|;/).map((c) => c.trim()).filter(Boolean)];
    })
    .filter((cells) => !cells.some((c) => /^(name|login ?id|e-?mail|password)$/i.test(c)))
    .map((cells) => {
      const at = cells.findIndex((c) => c.includes("@") || VIEWER_LOGIN_ID.test(c));
      const loginId = at >= 0 ? cells[at].toLowerCase() : "";
      const rest = cells.filter((_, i) => i !== at);
      return { loginId, name: rest[0] || "", password: rest[1] || "" };
    })
    .filter((row) => row.loginId || row.name);

// Where a session whose account came back empty (no hotel) goes. An owner is
// new and onboards; a view-only login is never new (it can't make a hotel):
// the dashboard can't find its account, so it goes back to sign-in with a note.
export const VIEWER_UNAVAILABLE_PATH = "/login?viewer=unavailable";

export const emptyAccountDestination = ({ isViewer, onboardingPath }) =>
  isViewer ? VIEWER_UNAVAILABLE_PATH : onboardingPath;
