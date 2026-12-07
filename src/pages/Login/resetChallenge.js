// The forgot-password code belongs to one gian-new "challenge". Its id is kept for this tab, so
// "Already have a code? Enter it here" (no id in the link) can still check the code.
const KEY = "eazotel_reset_challenge";

export const rememberResetChallenge = (email, challengeId) => {
  if (!challengeId) return;
  sessionStorage.setItem(KEY, JSON.stringify({ email: String(email).trim().toLowerCase(), challengeId }));
};

export const resetChallengeFor = (email) => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) || "null");
    return saved && saved.email === String(email ?? "").trim().toLowerCase() ? saved.challengeId : null;
  } catch {
    return null;
  }
};

export const forgetResetChallenge = () => sessionStorage.removeItem(KEY);
