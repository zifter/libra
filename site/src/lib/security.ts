// Browser security headers for every Worker response (pure, unit-tested).

const PERMISSIONS_POLICY = [
  "camera=()",
  "microphone=()",
  "geolocation=()",
  "payment=()",
  "usb=()",
  "interest-cohort=()",
  "browsing-topics=()",
].join(", ");

export const HSTS = "max-age=31536000; includeSubDomains";

/** Origin of an absolute http(s) media base URL; undefined for a same-origin path. */
export function mediaOrigin(mediaBaseUrl: string | undefined): string | undefined {
  if (!mediaBaseUrl) return undefined;
  try {
    const url = new URL(mediaBaseUrl);
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : undefined;
  } catch {
    return undefined;
  }
}

/** Content-Security-Policy for pages: no inline script or style, images from the site and media only. */
export function contentSecurityPolicy(mediaBaseUrl: string | undefined): string {
  const media = mediaOrigin(mediaBaseUrl);
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    `img-src 'self'${media ? ` ${media}` : ""}`,
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

export function securityHeaders(requestUrl: URL, mediaBaseUrl: string | undefined): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Security-Policy": contentSecurityPolicy(mediaBaseUrl),
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "DENY",
    "Permissions-Policy": PERMISSIONS_POLICY,
    "Cross-Origin-Opener-Policy": "same-origin",
  };
  if (requestUrl.protocol === "https:") headers["Strict-Transport-Security"] = HSTS;
  return headers;
}
