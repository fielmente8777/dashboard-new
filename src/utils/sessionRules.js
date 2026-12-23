// Pure rules about a sign-in that ran out (tested by sessionRules.test.js).

// Does gian-new's answer to a refresh mean the sign-in is over? Only a clear "no" does
// (expired, signed out elsewhere, switched off). A server restarting, too many requests or
// no internet is not a sign-out: the person stays signed in and can try again.
export const isSignInOver = (status) => status === 401 || status === 403;

// Opening the client again for staff switched into it: refused for good, or just a bad moment?
export const isClientClosed = (status) => [401, 403, 404, 409].includes(status);

export const ENDED_PARAM = "ended";
export const ENDED_MESSAGE = "Your session has ended. Please sign in again to continue.";

export const endedLoginPath = (loginPath) => `${loginPath}?${ENDED_PARAM}=1`;
