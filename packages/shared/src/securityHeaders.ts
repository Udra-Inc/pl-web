/**
 * HTTP headers on every response (W5, D66). Only headers that can't break the app: a full Content-Security-Policy
 * needs every AppKit / WalletConnect / RPC host listed and is tested with real wallets, so it comes with the
 * production split (D66), not the demo.
 */
const TWO_YEARS_SECONDS = 63_072_000;

export const SECURITY_HEADERS = [
  // Nobody may load these pages inside a frame: stops clickjacking a signing screen (the modern and the old header).
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  // Browsers must use the declared content type (no guessing a script out of a text response).
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Other sites see only our origin, never a full URL (no proposal ids leaked in referrers).
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The app needs no camera, microphone or location; a wallet's QR code is shown, not scanned.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // HTTPS only, for this host (no includeSubDomains: the demo host is a subdomain of the hosting provider).
  { key: "Strict-Transport-Security", value: `max-age=${TWO_YEARS_SECONDS}` },
] as const;
