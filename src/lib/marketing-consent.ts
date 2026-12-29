
const META_PIXEL_ID = "1958856898605934";
const ADSENSE_CLIENT_ID = "ca-pub-7863941287685630";

const CONSENT_STORAGE_KEY = "iag_cookie_consent";

export const MARKETING_CONSENT_EVENT =
  "iag:marketing-consent-granted";

export type ConsentChoice = "accepted" | "rejected";

type FbqFunction = ((...args: unknown[]) => void) & {
  queue: unknown[][];
  push: (...args: unknown[]) => void;
  loaded: boolean;
  version: string;
  callMethod?: (...args: unknown[]) => void;
};

type PixelWindow = Window & {
  fbq?: FbqFunction;
  _fbq?: FbqFunction;
};

let pixelInitialized = false;
let adsenseInitialized = false;

export function getCookieConsent(): ConsentChoice | null {
  try {
    const value = localStorage.getItem(CONSENT_STORAGE_KEY);

    if (value === "accepted" || value === "rejected") {
      return value;
    }
  } catch {
    // Sem armazenamento, não habilita rastreamento.
  }

  return null;
}

export function saveCookieConsent(choice: ConsentChoice): void {
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, choice);
  } catch {
    // Não persiste a preferência.
  }

  if (choice === "accepted") {
    window.dispatchEvent(
      new CustomEvent(MARKETING_CONSENT_EVENT),
    );
  } else {
    revokeMetaConsent();
  }
}

function initializeMetaPixel(): void {
  const pixelWindow = window as PixelWindow;

  if (!pixelWindow.fbq) {
    const fbq = function (...args: unknown[]) {
      if (fbq.callMethod) {
        fbq.callMethod.apply(fbq, args);
      } else {
        fbq.queue.push(args);
      }
    } as FbqFunction;

    fbq.queue = [];
    fbq.push = fbq;
    fbq.loaded = true;
    fbq.version = "2.0";

    pixelWindow.fbq = fbq;
    pixelWindow._fbq = fbq;
  }

  if (
    !document.querySelector(
      'script[src*="connect.facebook.net/en_US/fbevents.js"]',
    )
  ) {
    const script = document.createElement("script");

    script.async = true;
    script.src =
      "https://connect.facebook.net/en_US/fbevents.js";
    script.dataset.metaPixel = "true";

    document.head.appendChild(script);
  }

  if (!pixelInitialized) {
    pixelWindow.fbq("consent", "revoke");
    pixelWindow.fbq("init", META_PIXEL_ID);
    pixelWindow.fbq("consent", "grant");

    pixelInitialized = true;
  }
}

export function trackMetaEvent(
  event: string,
  parameters?: Record<string, string | number>,
): boolean {
  if (getCookieConsent() !== "accepted") {
    return false;
  }

  initializeMetaPixel();

  const pixelWindow = window as PixelWindow;

  if (parameters) {
    pixelWindow.fbq?.("track", event, parameters);
  } else {
    pixelWindow.fbq?.("track", event);
  }

  return true;
}

export function loadAdsense(): void {
  if (getCookieConsent() !== "accepted") {
    return;
  }

  if (adsenseInitialized) {
    return;
  }

  if (document.querySelector('script[data-adsense="true"]')) {
    adsenseInitialized = true;
    return;
  }

  const script = document.createElement("script");

  script.async = true;
  script.src =
    `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT_ID}`;
  script.crossOrigin = "anonymous";
  script.dataset.adsense = "true";

  document.head.appendChild(script);
  adsenseInitialized = true;
}

export function revokeMetaConsent(): void {
  const pixelWindow = window as PixelWindow;

  if (pixelWindow.fbq) {
    pixelWindow.fbq("consent", "revoke");
  }
}
