// Pure rules for view-only logins (no imports, so `node --test` can run them).
// npm run test:viewer

// A view-only Login ID: two words joined by one dot, letters, digits and
// hyphens, no "@" (e.g. spectra.northwellness). The sign-in page sends these
// to gian-new instead of the email sign-in.
export const VIEWER_LOGIN_ID = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;

export const isViewerLoginId = (value) => {
  const text = String(value ?? "").trim();
  return !text.includes("@") && VIEWER_LOGIN_ID.test(text);
};

// Where a session whose account came back empty (no hotel) goes. An owner is
// new and onboards; a view-only login is never new (it can't make a hotel):
// the dashboard can't find its account, so it goes back to sign-in with a note.
export const VIEWER_UNAVAILABLE_PATH = "/login?viewer=unavailable";

export const emptyAccountDestination = ({ isViewer, onboardingPath }) =>
  isViewer ? VIEWER_UNAVAILABLE_PATH : onboardingPath;
