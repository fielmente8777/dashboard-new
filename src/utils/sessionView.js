// Turns gian-new's GET /api/v1/session answer into the shapes the dashboard's pages already
// read (nexon's getuser / user-details and gian's subscription/my), so moving the start-up to
// one gian-new call changes no page. Pure: no imports, so `npm run test:session-view` runs it.
//
// As each page moves to gian-new it should read `state.userProfile.session` (the answer as
// gian-new sends it) instead, and these old shapes can go.

const scopeObject = (perms) => Object.fromEntries((perms ?? []).map((key) => [key, true]));

// nexon's Profile: the account and its properties keyed by hid, as `hotels.<hid>.local` etc.
// A team member gets only the properties they may open (gian-new answers only those).
const toProfile = (view) => {
  const account = view?.account;
  if (!account) return {};
  return {
    ndid: account.ndid,
    uId: account.ndid,
    hotelName: account.name,
    domain: account.domain,
    hotelEmail: account.email,
    hotelPhone: account.phone,
    currency: account.currency,
    hotels: Object.fromEntries(
      (view.properties ?? []).map((p) => [
        p.hid,
        { local: p.name, city: p.city, state: p.state, country: p.country, pinCode: p.pinCode, logoUrl: p.logoUrl ?? null },
      ]),
    ),
  };
};

// gian's subscription document: what the lock screen, the sidebar and the app checks read.
export const toLegacySubscription = (subscription) => {
  if (!subscription) return null;
  return {
    status: subscription.status,
    startDate: subscription.startDate,
    endDate: subscription.endDate,
    autoRenew: subscription.autoRenew,
    // staff paused or expired the hotel (console)
    staffStop: subscription.stopped
      ? { kind: subscription.stopped.kind, at: subscription.stopped.at, reason: subscription.stopped.reason }
      : null,
    planId: subscription.plan ? { _id: subscription.plan.id, planName: subscription.plan.name } : null,
    apps: (subscription.apps ?? []).map((app) => ({
      code: app.code,
      name: app.name,
      isTrial: app.isTrial,
      endDate: app.endDate,
    })),
    appAccess: { ...(subscription.appAccess ?? {}) },
    // gian-new's own words for the same thing: active | ending | ended | stopped
    state: subscription.state,
  };
};

// nexon's getuser answer: { Status, Data (links), Profile, SubscriptionDetails, Admin, Access }.
export const toLegacyProfile = (view) => {
  const account = view?.account;
  return {
    Status: true,
    Data: account
      ? {
          ndid: account.ndid,
          websiteLink: account.links?.website ?? null,
          bookingEngineLink: account.links?.bookingEngine ?? null,
        }
      : null,
    Profile: toProfile(view),
    SubscriptionDetails: toLegacySubscription(view?.subscription),
    Admin: Boolean(view?.user?.isOwner),
    Access: scopeObject(view?.perms),
  };
};

// nexon's user-details `User`: the signed-in person, with their access per property.
export const toLegacyAuthUser = (view) => {
  const user = view?.user;
  if (!user) return null;
  return {
    _id: user.id,
    emailId: user.email,
    email: user.email,
    userName: user.name,
    displayName: user.name,
    phone: user.phone,
    role: user.role,
    isAdmin: Boolean(user.isOwner),
    ndid: view.account?.ndid ?? null,
    accessScope: scopeObject(view.perms),
    // an owner sees every property; a member only these, with their own access at each
    assigned_location: user.isOwner
      ? []
      : (view.properties ?? []).map((p) => ({ hid: p.hid, accessScope: scopeObject(p.perms) })),
  };
};

// Everything the store needs from one answer.
export const fromSessionView = (view) => ({
  session: view ?? null,
  profile: toLegacyProfile(view),
  authUser: toLegacyAuthUser(view),
  subscription: toLegacySubscription(view?.subscription),
  needsOnboarding: Boolean(view?.needsOnboarding),
});
