import {
  FACEBOOK_SDK_URL,
  META_APP_ID,
  META_GRAPH_VERSION,
} from "../config/env";

let sdkPromise = null;

// Loads and initialises the Facebook JS SDK once; resolves with window.FB, or
// null when the script can't load (ad blocker, offline). A failed load can be
// tried again.
export const loadFacebookSdk = () => {
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise((resolve) => {
    const init = () => {
      window.FB.init({
        appId: META_APP_ID,
        autoLogAppEvents: true,
        xfbml: false,
        version: META_GRAPH_VERSION,
      });
      resolve(window.FB);
    };

    if (window.FB) return init();

    window.fbAsyncInit = init;
    const script = document.createElement("script");
    script.src = FACEBOOK_SDK_URL;
    script.async = true;
    script.defer = true;
    script.crossOrigin = "anonymous";
    script.onerror = () => {
      sdkPromise = null;
      script.remove();
      resolve(null);
    };
    document.body.appendChild(script);
  });

  return sdkPromise;
};

// Messages from the signup popup come from facebook.com or one of its
// subdomains (www., web.)
export const isFacebookOrigin = (origin) => {
  try {
    const { protocol, hostname } = new URL(origin);
    return (
      protocol === "https:" &&
      (hostname === "facebook.com" || hostname.endsWith(".facebook.com"))
    );
  } catch {
    return false;
  }
};
